import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildPatched, patchClientFile, PATCH_REV, REV_MARK } from '../lib/patch.js';
import { apply, PLUGIN_VERSION, archiveLegacyAutoState, API_BASE } from '../lib/index.js';

function makeTempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'effort-gear-manual-test-'));
  t.after(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } });
  return dir;
}

test('versions aligned at 1.3.20 and Auto source files are removed from repository', () => {
  assert.equal(PLUGIN_VERSION, '1.3.20');
  assert.equal(PATCH_REV, '1.3.20');
  assert.equal(REV_MARK, 'EFFORT_GEAR_PLUGIN_REV 1.3.20');
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
  assert.equal(pkg.version, '1.3.20');
  assert.ok(!pkg.keywords.includes('auto'));
  assert.ok(!JSON.stringify(pkg.scripts).includes('auto.js'));
  assert.ok(!JSON.stringify(pkg.scripts).includes('auto.test'));
  assert.equal(fs.existsSync(path.resolve('lib/auto.js')), false);
  assert.equal(fs.existsSync(path.resolve('tests/auto.test.mjs')), false);
});

test('host source has no Auto classifier, no model-call seam, no pre-step listener, no set/state routes', () => {
  const src = fs.readFileSync(path.resolve('lib/index.js'), 'utf8');
  for (const forbidden of [
    './auto.js', 'classifyPrompt', 'pickEffortForTier', 'AUTO_TIER',
    'prepareCall', 'agent/pre-step', 'AsyncLocalStorage', 'autoByDefault',
    'reasoningEffort', 'SIMPLE_RE', 'API_BASE}/set', 'API_BASE}/state', '/dsh-effort-gear/api/set', '/dsh-effort-gear/api/state',
  ]) {
    assert.ok(!src.includes(forbidden), `lib/index.js must not contain ${forbidden}`);
  }
});

test('UI source has zero Auto controls and makes zero network requests', () => {
  const ui = fs.readFileSync(path.resolve('effort-gear-ui.js'), 'utf8');
  for (const forbidden of [
    'desg-auto', 'autoBtn', 'desgAuto', 'autoOn', 'autoApi', 'autoLast', 'autoReady', 'autoBusy',
    'data-auto', 'data-desg-auto', 'fetch(', 'XMLHttpRequest', '/dsh-effort-gear/api',
  ]) {
    assert.ok(!ui.includes(forbidden), `effort-gear-ui.js must not contain ${forbidden}`);
  }
  // Default button keeps right alignment after removing the Auto pill.
  assert.ok(ui.includes('.dsh-effort-gear .dsh-claude-effort-default{margin-left:auto!important}'));
  assert.ok(ui.includes('function stripDotProb('));
});

test('real apply() touches neither model service nor step events, retires legacy auto:true state, serves truthful health', (t) => {
  const dir = makeTempDir(t);
  const target = path.join(dir, 'node_modules', 'dsh-claude-style', 'lib', 'client.js');
  const backup = path.join(dir, '.dsh-effort-gear', 'dsh-claude-style-client.orig.js');
  const stateFile = path.join(dir, '.dsh-effort-gear', 'auto-state.json');
  const bootFile = path.join(dir, 'boot.json');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  const pristine = 'function M1(e){return "orig-effort";}\nfunction jS(e){return "orig-next";}\n';
  fs.writeFileSync(target, pristine, 'utf8');
  // Simulate a user upgrading from v1.2.x who still had Auto enabled on disk.
  const legacyContent = JSON.stringify({ auto: true, updatedAt: '2026-12-31T00:00:00.000Z' });
  fs.writeFileSync(stateFile, legacyContent, 'utf8');

  const onEvents = [];
  const routes = new Map();
  const effects = [];
  const ctx = {
    logger: () => ({ info() {}, warn() {}, error() {} }),
    webRuntime: { trustedHosts: [] },
    on(name) { onEvents.push(name); return () => {}; },
    effect(fn) { const cleanup = fn(); if (typeof cleanup === 'function') effects.push(cleanup); },
    inject(deps, cb) {
      assert.deepEqual(deps, ['webServer']);
      cb({
        webServer: {
          register(def) {
            assert.equal(def.path, `${API_BASE}/health`);
            assert.ok(!routes.has(def.path), 'duplicate route registration');
            routes.set(def.path, def.handler);
            return () => { routes.delete(def.path); };
          },
        },
        effect(fn) { const cleanup = fn(); if (typeof cleanup === 'function') effects.push(cleanup); },
      });
    },
  };
  // Hard tripwire: if host code even READS ctx.llm or ctx.agents, fail immediately.
  Object.defineProperty(ctx, 'llm', { get() { throw new Error('manual-only must never access ctx.llm'); } });
  Object.defineProperty(ctx, 'agents', { get() { throw new Error('manual-only must never access ctx.agents'); } });

  apply(ctx, { target, backup, stateFile, bootFile, profileDir: dir });

  assert.deepEqual(onEvents, [], 'must not subscribe to agent/pre-step or any event');
  assert.equal(fs.existsSync(stateFile), false, 'legacy auto-state.json must no longer sit at active path');
  const retired = fs.readdirSync(path.join(dir, '.dsh-effort-gear')).filter((n) => n.startsWith('auto-state.retired-'));
  assert.equal(retired.length, 1, 'legacy auto-state must be archived, not deleted');
  assert.equal(fs.readFileSync(path.join(dir, '.dsh-effort-gear', retired[0]), 'utf8'), legacyContent);
  assert.equal(fs.readFileSync(target, 'utf8').includes(REV_MARK), true, 'client.js patched to rev 1.3.0');

  assert.equal(routes.size, 1, 'only /health route is registered');
  assert.ok(routes.has(`${API_BASE}/health`));
  assert.ok(!routes.has(`${API_BASE}/set`));
  assert.ok(!routes.has(`${API_BASE}/state`));

  // Invoke health handler over loopback
  let statusCode = 0;
  let payload = null;
  routes.get(`${API_BASE}/health`)(
    { method: 'GET', headers: { host: '127.0.0.1:8080' }, socket: { remoteAddress: '127.0.0.1' } },
    {
      setHeader() {},
      end(body) { payload = JSON.parse(body); },
      set statusCode(v) { statusCode = v; },
      get statusCode() { return statusCode; },
      writableEnded: false,
      headersSent: false,
    },
  );
  assert.equal(statusCode, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.version, '1.3.20');
  assert.equal(payload.mode, 'manual-only');
  assert.equal(payload.auto, false);
  assert.equal(payload.autoSupported, false);

  // Cross-site probe must be rejected by trust fence
  let crossStatus = 0;
  routes.get(`${API_BASE}/health`)(
    { method: 'GET', headers: { host: '127.0.0.1:8080', 'sec-fetch-site': 'cross-site' }, socket: { remoteAddress: '127.0.0.1' } },
    { setHeader() {}, end() {}, set statusCode(v) { crossStatus = v; }, get statusCode() { return crossStatus; }, writableEnded: false, headersSent: false },
  );
  assert.equal(crossStatus, 403);

  for (const cleanup of effects) {
    if (typeof cleanup === 'function') cleanup();
  }
});

test('archiveLegacyAutoState is idempotent and non-destructive when state file is absent or invalid JSON', (t) => {
  const dir = makeTempDir(t);
  const absent = path.join(dir, 'auto-state.json');
  assert.equal(archiveLegacyAutoState(absent).archived, false);

  const broken = path.join(dir, 'auto-state.json');
  fs.writeFileSync(broken, '{not valid json', 'utf8');
  const r1 = archiveLegacyAutoState(broken);
  assert.equal(r1.archived, true);
  assert.equal(fs.existsSync(broken), false);
  assert.equal(fs.readFileSync(r1.to, 'utf8'), '{not valid json');
  assert.equal(archiveLegacyAutoState(broken).archived, false, 'second run on already-retired path is a no-op');
});

test('patchClientFile upgrades rev 1.2.1 build from pristine backup and is idempotent on rev 1.3.20', (t) => {
  const dir = makeTempDir(t);
  const target = path.join(dir, 'client.js');
  const backup = path.join(dir, 'orig.js');
  const pristine = 'function M1(e){return "orig";}\nfunction jS(e){return "next";}\n';
  fs.writeFileSync(target, pristine, 'utf8');
  // 1st run patches from pristine
  const r1 = patchClientFile({ target, backup, replacementFile: path.resolve('effort-gear-ui.js') });
  assert.equal(r1.status, 'patched');
  assert.equal(r1.revision, '1.3.20');
  // Simulate a stale 1.2.1-style patched target without REV 1.3.20 mark
  const stale = fs.readFileSync(target, 'utf8').replace(/EFFORT_GEAR_PLUGIN_REV 1\.3\.\d+/g, 'EFFORT_GEAR_PLUGIN_REV 1.2.1');
  assert.ok(!stale.includes(REV_MARK));
  fs.writeFileSync(target, stale, 'utf8');
  const r2 = patchClientFile({ target, backup, replacementFile: path.resolve('effort-gear-ui.js') });
  assert.equal(r2.status, 'patched');
  assert.equal(r2.revision, '1.3.20');
  assert.ok(fs.readFileSync(target, 'utf8').includes(REV_MARK));
  // 3rd run is idempotent
  const r3 = patchClientFile({ target, backup, replacementFile: path.resolve('effort-gear-ui.js') });
  assert.equal(r3.status, 'up-to-date');
  // Content-driven idempotency: changing UI source WITHOUT bumping version must still re-patch.
  const tmpUi = path.join(path.dirname(target), 'ui-modified.js');
  fs.writeFileSync(tmpUi, fs.readFileSync(path.resolve('effort-gear-ui.js'), 'utf8').replace('function M1(e){', 'function M1(e){/* local tweak test */'), 'utf8');
  const r4 = patchClientFile({ target, backup, replacementFile: tmpUi });
  assert.equal(r4.status, 'patched', 'UI content change without version bump must still apply');
  assert.ok(fs.readFileSync(target, 'utf8').includes('/* local tweak test */'));
  const r5 = patchClientFile({ target, backup, replacementFile: tmpUi });
  assert.equal(r5.status, 'up-to-date', 'same content stays up-to-date without rewriting');
});

test('buildPatched supports both 0.25 and 0.24 skin layouts without Auto UI', () => {
  const ui = fs.readFileSync(path.resolve('effort-gear-ui.js'), 'utf8');
  const p25 = buildPatched('function M1(e){}\nfunction jS(e){}', ui);
  assert.equal(p25.flavor, '025');
  assert.ok(p25.patched.includes(REV_MARK));
  assert.ok(!p25.patched.includes('desg-auto'));

  const p24 = buildPatched('function z1(e){}\nfunction rk(e){}', ui);
  assert.equal(p24.flavor, '024');
  assert.ok(p24.patched.includes('function z1(e){'));
  assert.ok(p24.patched.includes(REV_MARK));
  assert.ok(!p24.patched.includes('desg-auto'));
});

test('buildPatched gates the hidden model popover rebuild (L-gate, v1.3.20)', () => {
  const ui = fs.readFileSync(path.resolve('effort-gear-ui.js'), 'utf8');
  const bundle = 'function M1(e){}\nfunction jS(e){} function L(){let M=p.body();if(!M)return!1;let m=s.snapshot(),y=m?m.status:"idle";} function x(){return"obj",{layout(n){let r=e.footer();if(!r)return;;let s=[];}}}';
  const p = buildPatched(bundle, ui);
  assert.equal(p.lGateTuned, true);
  assert.equal(p.patched.split('if(!p.mainOpen())').length - 1, 1);
  assert.ok(p.patched.includes('dsh-claude-model-popover[data-open="true"]'));
  // Already gated content stays gated (idempotent).
  const p2 = buildPatched(p.patched.replace(REV_MARK, ''), ui);
  assert.equal(p2.lGateTuned, true);
  assert.equal(p2.patched.split('if(!p.mainOpen())').length - 1, 1);
  // Bundles without the anchors still build and simply skip the gate.
  const p3 = buildPatched('function M1(e){}\nfunction jS(e){}', ui);
  assert.equal(p3.lGateTuned, false);
});

test('buildPatched tunes the effort popover hover timers: opens immediately (0ms) and closes at 280ms like Context Gear', () => {
  const ui = fs.readFileSync(path.resolve('effort-gear-ui.js'), 'utf8');
  const bundle = 'var c=Ot(()=>{E()},()=>{S()},Ht,la);\nfunction M1(e){}\nfunction jS(e){}\n';
  const p = buildPatched(bundle, ui);
  assert.equal(p.hoverTuned, true);
  assert.ok(p.patched.includes('c=Ot(()=>{E()},()=>{S()},0,280)'), 'effort popover hover timer must be tuned');
  assert.ok(!p.patched.includes('c=Ot(()=>{E()},()=>{S()},Ht,la)'), 'old 100ms/100ms timer must be gone');
  // Idempotent if the tune was already applied to the source text
  const p2 = buildPatched(p.patched.replace(REV_MARK, ''), ui);
  assert.equal(p2.hoverTuned, true);
  // Old bundles without the anchor still build (hover tune simply skipped)
  const p3 = buildPatched('function M1(e){}\nfunction jS(e){}', ui);
  assert.equal(p3.hoverTuned, false);
  // UI fires the lever burst when the popover transitions closed -> open
  assert.ok(ui.includes('if (!wasOpen && !reduced) fireLeverBurstNow(k < 0 ? 0 : k)'));
});


test('patch guard self-heals external overwrite and preserves pristine backup (v1.3.20)', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'effort-guard-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const fixture = 'function M1(e){return 2;} var pre=1; function jS(e){return 1;} function after(){return 3;}';
  const target = path.join(dir, 'node_modules/dsh-claude-style/lib/client.js');
  const backup = path.join(dir, '.dsh-effort-gear/dsh-claude-style-client.orig.js');
  const stateFile = path.join(dir, 'auto-state.json');
  const bootFile = path.join(dir, 'boot.json');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, fixture, 'utf8');
  const effects = [];
  const ctx = { logger: () => ({ info() {}, warn() {} }), effect(fn) { const d = fn(); if (typeof d === 'function') effects.push(d); }, on() {} };
  apply(ctx, { target, backup, stateFile, bootFile, profileDir: dir });
  assert.equal(fs.readFileSync(target, 'utf8').includes(REV_MARK), true);
  fs.writeFileSync(target, fixture, 'utf8');
  await new Promise((r) => setTimeout(r, 700));
  assert.equal(fs.readFileSync(target, 'utf8').includes(REV_MARK), true, 'guard restored REV_MARK after overwrite');
  assert.equal(fs.readFileSync(backup, 'utf8'), fixture, 'pristine backup kept intact');
  // Half-written pristine (missing end anchor) must not overwrite backup or corrupt target
  fs.writeFileSync(target, 'function M1(e){return 2; // partial write', 'utf8');
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(fs.readFileSync(backup, 'utf8'), fixture, 'pristine backup not polluted by half-write');
  fs.writeFileSync(target, fixture, 'utf8');
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(fs.readFileSync(target, 'utf8').includes(REV_MARK), true, 'guard recovers after half-write finishes');
  for (const dispose of effects) dispose();
  fs.writeFileSync(target, fixture, 'utf8');
  await new Promise((r) => setTimeout(r, 2300));
  assert.equal(fs.readFileSync(target, 'utf8').includes(REV_MARK), false, 'disposed guard stops patching');
});
