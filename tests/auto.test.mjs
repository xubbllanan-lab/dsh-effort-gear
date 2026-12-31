import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import {
  classifyPrompt,
  promptStats,
  pickEffortForTier,
  promptPreview,
} from '../lib/auto.js';
import {
  apply,
  isTrustedRequest,
  readStoredAuto,
  PLUGIN_VERSION,
} from '../lib/index.js';

const userMsg = (text) => [{ role: 'user', content: [{ type: 'text', text }] }];
const userBlocks = (blocks) => [{ role: 'user', content: blocks }];

test('classifier: casual short prompts are light, ordinary tasks balanced, code/math deep, explicit rigor max', () => {
  assert.equal(classifyPrompt(userMsg('你好')).tier, 'light');
  assert.equal(classifyPrompt(userMsg('继续')).tier, 'light');
  assert.equal(classifyPrompt(userMsg('今天天气怎么样')).tier, 'balanced');
  assert.equal(classifyPrompt(userMsg('帮我写一封英文邮件，商务语气，介绍新产品')).tier, 'balanced');
  assert.equal(classifyPrompt(userMsg('分析一下这段代码为什么报错：```js\nconst a = ;\n```')).tier, 'deep');
  assert.equal(classifyPrompt(userMsg('请仔细、严谨、全面地分析这个架构方案的利弊，给出完整的优化建议和风险对比，并一步一步推导结论。')).tier, 'max');
  assert.equal(classifyPrompt(userMsg('证明勾股定理，详细推导，一步一步来')).tier, 'max');
});

test('classifier: empty messages return null; attachments count as a signal', () => {
  assert.equal(classifyPrompt([]), null);
  assert.equal(classifyPrompt(userMsg('   ')), null);
  const withImage = userBlocks([{ type: 'image' }, { type: 'text', text: '看看这张图' }]);
  const stats = promptStats(withImage);
  assert.equal(stats.images, 1);
  assert.equal(classifyPrompt(withImage).tier, 'balanced');
  assert.match(promptPreview(userMsg('a'.repeat(120)), 20), /…$/);
});

test('effort picker: never selects off when thinking efforts exist; respects model ladder', () => {
  const kimi = { efforts: [
    { id: 'low', name: 'Low' }, { id: 'medium', name: 'Medium' }, { id: 'high', name: 'High' },
    { id: 'xhigh', name: 'XHigh' }, { id: 'max', name: 'Max' },
  ] };
  assert.equal(pickEffortForTier(kimi, 'light').id, 'low');
  assert.equal(pickEffortForTier(kimi, 'balanced').id, 'medium');
  assert.equal(pickEffortForTier(kimi, 'deep').id, 'xhigh');
  assert.equal(pickEffortForTier(kimi, 'max').id, 'max');

  const deepseek = { efforts: [
    { id: 'off', name: 'Off' }, { id: 'low', name: 'Low' }, { id: 'high', name: 'High' }, { id: 'max', name: 'Max' },
  ] };
  assert.equal(pickEffortForTier(deepseek, 'light').id, 'low');
  assert.equal(pickEffortForTier(deepseek, 'balanced').id, 'high');
  assert.equal(pickEffortForTier(deepseek, 'deep').id, 'high');
  assert.equal(pickEffortForTier(deepseek, 'max').id, 'max');

  const seven = { efforts: [{ id: 'off' }, { id: 'minimal' }, { id: 'low' }, { id: 'medium' }, { id: 'high' }, { id: 'xhigh' }, { id: 'max' }] };
  assert.equal(pickEffortForTier(seven, 'light').id, 'minimal');
  assert.equal(pickEffortForTier(seven, 'balanced').id, 'medium');
  assert.equal(pickEffortForTier(seven, 'deep').id, 'xhigh');

  const onlyOne = { efforts: [{ id: 'off' }, { id: 'high', name: 'High' }] };
  assert.equal(pickEffortForTier(onlyOne, 'light').id, 'high');
  const offOnly = { efforts: [{ id: 'off' }] };
  assert.equal(pickEffortForTier(offOnly, 'balanced'), undefined);
  assert.equal(pickEffortForTier({ efforts: [] }, 'max'), undefined);
  assert.equal(pickEffortForTier(null, 'max'), undefined);
});

// ---------------------------------------------------------------- host harness

function makeMockReqRes(method, url, body, headers = {}) {
  const payload = body !== undefined ? [Buffer.from(JSON.stringify(body))] : [];
  const req = Readable.from(payload);
  req.method = method;
  req.url = url;
  req.headers = { host: '127.0.0.1:6866', origin: 'dsh-app://app', ...headers };
  req.socket = { remoteAddress: '127.0.0.1' };
  const done = new Promise((resolve) => {
    const res = {
      statusCode: 200,
      headers: {},
      bodyText: '',
      writableEnded: false,
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      end(text) {
        if (this.writableEnded) return;
        this.writableEnded = true;
        this.bodyText = text ?? '';
        resolve({ status: this.statusCode, body: this.bodyText ? JSON.parse(this.bodyText) : null });
      },
    };
    req._res = res;
  });
  return { req, res: req._res, done };
}

function createHarness({ info, prepareImpl, autoByDefault = false } = {}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'effort-gear-test-'));
  const target = path.join(tempDir, 'client.js');
  const backup = path.join(tempDir, '.dsh-effort-gear', 'client.orig.js');
  const stateFile = path.join(tempDir, '.dsh-effort-gear', 'auto-state.json');
  fs.writeFileSync(target, 'function M1(e){return "old";}\nfunction jS(e){return "next";}\n', 'utf8');

  const routes = new Map();
  const listeners = new Map();
  const disposers = [];
  const calls = [];
  let currentInitiator = { session: { id: 'sess-1' } };

  class MockLlm {
    constructor() {
      this.info = info === undefined
        ? { reasoning: { efforts: [{ id: 'off' }, { id: 'low', name: 'Low' }, { id: 'high', name: 'High' }, { id: 'max', name: 'Max' }], defaultEffort: 'high' } }
        : info;
    }
    async resolveModelInfo(provider, model) {
      return { id: model, provider, ...this.info };
    }
    async prepareCall(config) {
      calls.push({ ...config });
      if (typeof prepareImpl === 'function') return prepareImpl(config, calls.length);
      return { config };
    }
  }

  const llm = new MockLlm();
  const ctx = {
    llm,
    webRuntime: { trustedHosts: [] },
    agents: { currentInitiator: () => currentInitiator },
    effect(fn) {
      const dispose = fn();
      if (typeof dispose === 'function') disposers.push(dispose);
      return dispose;
    },
    on(event, listener) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(listener);
      return () => {
        const arr = listeners.get(event) || [];
        const i = arr.indexOf(listener);
        if (i >= 0) arr.splice(i, 1);
      };
    },
    inject(_deps, callback) {
      const scope = {
        webServer: {
          register(route) {
            routes.set(route.path, route.handler);
            return () => routes.delete(route.path);
          },
        },
        effect(fn) { return ctx.effect(fn); },
      };
      callback(scope);
    },
    logger() { return { info() {}, warn() {} }; },
  };

  apply(ctx, { target, backup, stateFile, autoByDefault });

  async function callRoute(method, url, body, headers) {
    const handler = routes.get(url.split('?')[0]);
    assert.ok(handler, `route missing: ${url}`);
    const { req, res, done } = makeMockReqRes(method, url, body, headers);
    await handler(req, res);
    return done;
  }

  function runPreStep(messages) {
    const list = listeners.get('agent/pre-step') || [];
    assert.ok(list.length > 0, 'pre-step listener missing');
    const payload = { messages, turn: 1, step: 1 };
    // Replicate the waterfall chain in registration order.
    const next = () => {};
    for (const listener of list) listener(payload, next);
  }

  async function dispose() {
    for (const fn of disposers.splice(0).reverse()) {
      try { fn(); } catch { /* ignore */ }
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  return { ctx, llm, calls, routes, listeners, runPreStep, callRoute, dispose, tempDir, stateFile, target, backup, setInitiator(v) { currentInitiator = v; } };
}

test('host Auto API: default off, toggle on persists, trust fence rejects hostile origins', async () => {
  const h = createHarness();
  try {
    let r = await h.callRoute('GET', '/dsh-effort-gear/api/state');
    assert.equal(r.status, 200);
    assert.equal(r.body.ok, true);
    assert.equal(r.body.version, PLUGIN_VERSION);
    assert.equal(r.body.auto, false);
    assert.equal(r.body.lastChoice, null);

    r = await h.callRoute('POST', '/dsh-effort-gear/api/set', { auto: true });
    assert.equal(r.status, 200);
    assert.equal(r.body.auto, true);
    assert.equal(readStoredAuto(h.stateFile), true);

    r = await h.callRoute('GET', '/dsh-effort-gear/api/state');
    assert.equal(r.body.auto, true);

    r = await h.callRoute('POST', '/dsh-effort-gear/api/set', { auto: 'yes' });
    assert.equal(r.status, 400);

    r = await h.callRoute('GET', '/dsh-effort-gear/api/state', undefined, { host: 'evil.example' });
    assert.equal(r.status, 403);
    r = await h.callRoute('GET', '/dsh-effort-gear/api/state', undefined, { origin: 'https://evil.example' });
    assert.equal(r.status, 403);
    r = await h.callRoute('GET', '/dsh-effort-gear/api/state', undefined, { 'sec-fetch-site': 'cross-site' });
    assert.equal(r.status, 403);
    assert.equal(isTrustedRequest({ headers: { host: '127.0.0.1:6866' }, socket: { remoteAddress: '127.0.0.1' } }), true);
  } finally {
    await h.dispose();
  }
});

test('host Auto seam: chooses legal effort per prompt, continues on tool step, records lastChoice, and leaves manual mode alone', async () => {
  const h = createHarness({ autoByDefault: true });
  try {
    h.runPreStep(userMsg('你好'));
    let prepared = await h.llm.prepareCall({ provider: 'p', model: 'm', reasoningEffort: 'max' });
    assert.equal(h.calls.at(-1).reasoningEffort, 'low');
    assert.equal(prepared.config.reasoningEffort, 'low');

    let state = await h.callRoute('GET', '/dsh-effort-gear/api/state');
    assert.equal(state.body.auto, true);
    assert.equal(state.body.lastChoice.effortId, 'low');
    assert.equal(state.body.lastChoice.tier, 'light');

    // Tool-continuation step (no new user messages) keeps the previous tier.
    h.runPreStep([]);
    await h.llm.prepareCall({ provider: 'p', model: 'm', reasoningEffort: 'max' });
    assert.equal(h.calls.at(-1).reasoningEffort, 'low');

    // A new complex prompt is reclassified.
    h.runPreStep(userMsg('请仔细、严谨、全面地分析这个架构方案的利弊，给出完整的优化建议和风险对比，并一步一步推导结论。'));
    await h.llm.prepareCall({ provider: 'p', model: 'm', reasoningEffort: 'low' });
    assert.equal(h.calls.at(-1).reasoningEffort, 'max');

    // Balanced prompt on DeepSeek ladder (off/low/high/max) maps Medium->High.
    h.runPreStep(userMsg('帮我写一封英文邮件，商务语气，介绍新产品'));
    await h.llm.prepareCall({ provider: 'p', model: 'm', reasoningEffort: 'low' });
    assert.equal(h.calls.at(-1).reasoningEffort, 'high');

    // Turning Auto off returns control to the manual selection.
    const off = await h.callRoute('POST', '/dsh-effort-gear/api/set', { auto: false });
    assert.equal(off.body.auto, false);
    await h.llm.prepareCall({ provider: 'p', model: 'm', reasoningEffort: 'low' });
    assert.equal(h.calls.at(-1).reasoningEffort, 'low');
  } finally {
    await h.dispose();
  }
});

test('host Auto seam: ignores auxiliary title-generation calls and keeps the main call lastChoice', async () => {
  const h = createHarness({ autoByDefault: true });
  try {
    h.runPreStep(userMsg('你好'));
    await h.llm.prepareCall({ provider: 'p', model: 'm', reasoningEffort: 'max' });
    assert.equal(h.calls.at(-1).reasoningEffort, 'low');
    const stateBefore = await h.callRoute('GET', '/dsh-effort-gear/api/state');
    assert.equal(stateBefore.body.lastChoice.model, 'm');

    // Real DSH session-title call shape observed live: small maxTokens and no
    // reasoningEffort field, plus no messages array on the call config.
    const titleConfig = { provider: 'p', model: 'm', maxTokens: 64 };
    const prepared = await h.llm.prepareCall(titleConfig);
    assert.equal(h.calls.at(-1).reasoningEffort, undefined);
    assert.equal(h.calls.at(-1).maxTokens, 64);
    const stateAfter = await h.callRoute('GET', '/dsh-effort-gear/api/state');
    assert.equal(stateAfter.body.lastChoice.model, 'm');
    assert.equal(stateAfter.body.lastChoice.effortId, 'low');

    // Title call variant that carries messages/source metadata is also skipped.
    const titledConfig = {
      provider: 'p',
      model: 'm',
      reasoningEffort: 'off',
      maxTokens: 64,
      messages: [{
        role: 'user',
        content: [{ type: 'text', text: 'Generate the session title from this JSON array of human messages:\n[{"seq":1,"text":"你好"}]' }],
        source: { kind: 'dsh-session-title-llm' },
      }],
    };
    await h.llm.prepareCall(titledConfig);
    assert.equal(h.calls.at(-1).reasoningEffort, 'off');
    assert.equal((await h.callRoute('GET', '/dsh-effort-gear/api/state')).body.lastChoice.model, 'm');
  } finally {
    await h.dispose();
  }
});

test('host Auto seam: resolve failure leaves request untouched; override failure falls back to original config', async () => {
  const h1 = createHarness({ autoByDefault: true, info: { reasoning: undefined } });
  try {
    h1.runPreStep(userMsg('你好'));
    await h1.llm.prepareCall({ provider: 'p', model: 'm', reasoningEffort: 'max' });
    assert.equal(h1.calls.at(-1).reasoningEffort, 'max');
  } finally {
    await h1.dispose();
  }

  const h2 = createHarness({
    autoByDefault: true,
    prepareImpl(config) {
      if (config.reasoningEffort === 'low') throw new Error('unsupported effort');
      return { config };
    },
  });
  try {
    h2.runPreStep(userMsg('你好'));
    const prepared = await h2.llm.prepareCall({ provider: 'p', model: 'm', reasoningEffort: 'max' });
    assert.equal(prepared.config.reasoningEffort, 'max');
    assert.equal(h2.calls.length, 2);
    assert.equal(h2.calls[0].reasoningEffort, 'low');
    assert.equal(h2.calls[1].reasoningEffort, 'max');
    const health = await h2.callRoute('GET', '/dsh-effort-gear/api/health');
    assert.equal(health.body.diagnostics.fallbacks, 1);
  } finally {
    await h2.dispose();
  }
});

test('host patch: creates backup, injects Auto UI and round-dot rev ' + (await import('../lib/patch.js')).PATCH_REV + ', is idempotent', async () => {
  const h = createHarness();
  const { PATCH_REV } = await import('../lib/patch.js');
  try {
    const patched = fs.readFileSync(h.target, 'utf8');
    const revRe = new RegExp('EFFORT_GEAR_PLUGIN_REV ' + PATCH_REV.replace(/\./g, '\\.'));
    assert.match(patched, revRe);
    assert.match(patched, /desg-auto/);
    assert.match(patched, /dsh-effort-gear\/api/);
    assert.ok(fs.existsSync(h.backup));
    const before = fs.readFileSync(h.target, 'utf8');
    const { patchClientFile } = await import('../lib/patch.js');
    const again = patchClientFile({
      target: h.target,
      backup: h.backup,
      replacementFile: path.resolve('effort-gear-ui.js'),
    });
    assert.equal(again.status, 'up-to-date');
    assert.equal(fs.readFileSync(h.target, 'utf8'), before);
  } finally {
    await h.dispose();
  }
});
