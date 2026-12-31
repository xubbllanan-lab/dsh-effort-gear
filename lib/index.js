/**
 * dsh-effort-gear — DSH host half.
 *
 * 1. On DSH startup, patches the sibling dsh-claude-style web client bundle in
 *    the same profile to replace its effort slider with the Effort Gear
 *    round-dot UI. Idempotent; never touches profile package manifests or
 *    other plugins.
 *
 * 2. Provides the optional Auto mode: a profile-level toggle persisted in
 *    <profile>/.dsh-effort-gear/auto-state.json, an HTTP API for the injected
 *    UI, and a host seam around llm.prepareCall that picks a legal reasoning
 *    effort for the selected model from a deterministic prompt classifier.
 *    Auto is heuristic, never claims model-level capability guarantees, and
 *    falls back to the original request config if the override fails.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { fileURLToPath } from 'node:url';
import { patchClientFile } from './patch.js';
import {
  AUTO_TIER_LABELS,
  classifyPrompt,
  pickEffortForTier,
  promptPreview,
} from './auto.js';

export const name = 'dsh-effort-gear';
export const inject = ['llm', 'agents'];
export const PLUGIN_VERSION = '1.2.1';
export const API_BASE = '/dsh-effort-gear/api';

const MAX_BODY_BYTES = 64 * 1024;
const MAX_SESSIONS = 200;
const REASONING_CACHE_TTL_MS = 5 * 60 * 1000;

function log(ctx, level, message) {
  try {
    const logger = typeof ctx?.logger === 'function' ? ctx.logger(name) : ctx?.logger;
    if (logger && typeof logger[level] === 'function') logger[level](message);
  } catch {
    /* logging is best effort */
  }
}

export function readStoredAuto(stateFile, fallback = false) {
  try {
    if (!stateFile || !fs.existsSync(stateFile)) return fallback === true;
    const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    return parsed?.auto === true;
  } catch {
    return fallback === true;
  }
}

export function writeStoredAuto(stateFile, auto) {
  if (!stateFile) return false;
  try {
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    const tmp = `${stateFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ auto: auto === true, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
    try { fs.renameSync(tmp, stateFile); } catch {
      fs.writeFileSync(stateFile, JSON.stringify({ auto: auto === true, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
      try { fs.unlinkSync(tmp); } catch { /* ignore */ }
    }
    return true;
  } catch {
    return false;
  }
}

function findMethodOwner(instance, methodName) {
  if (instance === null || typeof instance !== 'object') return undefined;
  let proto;
  try { proto = Object.getPrototypeOf(instance); } catch { return undefined; }
  while (proto && proto !== Object.prototype) {
    try {
      const desc = Object.getOwnPropertyDescriptor(proto, methodName);
      if (desc && typeof desc.value === 'function') return { proto, desc };
    } catch {
      return undefined;
    }
    proto = Object.getPrototypeOf(proto);
  }
  return undefined;
}

function isOffEffortId(id) {
  return typeof id === 'string' && /^(?:off|none|disabled|no[-_ ]?think(?:ing)?)$/i.test(id.trim());
}

/**
 * DSH runs several auxiliary LLM calls inside the same agent initiator scope
 * (session title generation, compaction helpers, etc.). Auto must only steer
 * the user's main conversation call: auxiliary calls ask for their own
 * reasoning effort (the title call explicitly requests "off" and maxTokens 64)
 * and must not be rewritten or overwrite lastChoice.
 */
export function isAuxiliaryCall(callConfig) {
  if (!callConfig || typeof callConfig !== 'object') return false;
  // DSH's session-title generator calls prepareCall with a small maxTokens
  // budget and no reasoningEffort field at all; it must keep its own request.
  const maxTokens = callConfig.maxTokens;
  if (typeof maxTokens === 'number' && Number.isFinite(maxTokens) && maxTokens > 0 && maxTokens <= 256
    && !Object.prototype.hasOwnProperty.call(callConfig, 'reasoningEffort')) return true;
  const messages = Array.isArray(callConfig.messages) ? callConfig.messages : [];
  for (const message of messages) {
    const kind = message?.source?.kind;
    if (typeof kind === 'string' && /title.*llm|session-title|^dsh-session-title/i.test(kind)) return true;
    const blocks = Array.isArray(message?.content) ? message.content : [];
    for (const block of blocks) {
      const text = typeof block?.text === 'string' ? block.text : '';
      if (text.includes('Generate the session title from this JSON array')) return true;
      if (text.startsWith('Create a concise title for an AI coding-assistant session')) return true;
    }
  }
  const system = callConfig.system;
  if (typeof system === 'string' && system.startsWith('Create a concise title for an AI coding-assistant session')) return true;
  if (Array.isArray(system)) {
    for (const part of system) {
      const text = typeof part === 'string' ? part : (typeof part?.text === 'string' ? part.text : '');
      if (text.startsWith('Create a concise title for an AI coding-assistant session')) return true;
    }
  }
  return false;
}

export function apply(ctx, config = {}) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const pluginDir = path.resolve(here, '..');
  const profileDir = path.resolve(pluginDir, '..', '..');
  const target = config?.target
    || process.env.DSH_CLAUDE_STYLE_CLIENT
    || path.join(profileDir, 'node_modules', 'dsh-claude-style', 'lib', 'client.js');
  const backup = config?.backup
    || path.join(profileDir, '.dsh-effort-gear', 'dsh-claude-style-client.orig.js');
  const stateFile = config?.stateFile
    || path.join(profileDir, '.dsh-effort-gear', 'auto-state.json');
  const replacementFile = path.join(pluginDir, 'effort-gear-ui.js');
  const bootStages = [];
  function bootStage(stage, extra = {}) {
    try {
      bootStages.push({ stage, at: new Date().toISOString(), ...extra });
      fs.writeFileSync(path.join(os.tmpdir(), 'dsh-effort-gear-host-boot.json'), JSON.stringify({
        plugin: name,
        version: PLUGIN_VERSION,
        pid: process.pid,
        profileDir,
        stages: bootStages,
      }, null, 2), 'utf8');
    } catch { /* diagnostics only */ }
  }
  bootStage('apply-enter');

  try {
    const result = patchClientFile({ target, backup, replacementFile });
    bootStage('patch-done', { status: result.status, revision: result.revision });
    if (result.status === 'patched') {
      log(ctx, 'info', `patched dsh-claude-style (${result.flavor}) rev ${result.revision}: ${result.target}`);
    } else if (result.status === 'skipped') {
      log(ctx, 'info', `skipped: ${result.reason} (${result.target})`);
    } else {
      log(ctx, 'info', `dsh-claude-style already carries Effort Gear rev ${result.revision}`);
    }
  } catch (err) {
    bootStage('patch-error', { error: String(err?.stack || err) });
    log(ctx, 'warn', `failed to patch dsh-claude-style: ${err?.message || err}`);
  }

  // ------------------------------------------------------------ Auto state
  const control = {
    auto: readStoredAuto(stateFile, config?.autoByDefault === true),
  };
  /** sessionId -> { tier, preview, reasons, tierLabel, updatedAt } */
  const sessionStates = new Map();
  const sessionScope = new AsyncLocalStorage();
  const reasoningCache = new Map();
  const diagnostics = {
    version: PLUGIN_VERSION,
    overrides: 0,
    sameEffort: 0,
    resolveErrors: 0,
    fallbacks: 0,
    lastError: null,
    lastDecision: null,
    routes: 'inactive',
    seam: 'inactive',
  };
  let lastChoice = null;

  function currentInitiatorSessionId() {
    try {
      const id = ctx.agents?.currentInitiator?.()?.session?.id;
      return typeof id === 'string' && id !== '' ? id : undefined;
    } catch {
      return undefined;
    }
  }

  function activeSessionId() {
    const scoped = sessionScope.getStore()?.sessionId;
    if (typeof scoped === 'string' && scoped !== '') return scoped;
    return currentInitiatorSessionId();
  }

  function trimSessions() {
    if (sessionStates.size <= MAX_SESSIONS) return;
    const oldest = [...sessionStates.entries()]
      .sort((a, b) => (a[1]?.updatedAt ?? 0) - (b[1]?.updatedAt ?? 0))
      .slice(0, sessionStates.size - MAX_SESSIONS);
    for (const [id] of oldest) sessionStates.delete(id);
  }

  function touchSession(sessionId) {
    let state = sessionStates.get(sessionId);
    if (!state) {
      state = { tier: 'balanced', preview: '', reasons: [], tierLabel: AUTO_TIER_LABELS.balanced, updatedAt: Date.now() };
      sessionStates.set(sessionId, state);
      trimSessions();
    }
    return state;
  }

  function recordPrompt(sessionId, messages) {
    const decision = classifyPrompt(messages);
    if (!decision) return touchSession(sessionId);
    const state = touchSession(sessionId);
    state.tier = decision.tier;
    state.tierLabel = AUTO_TIER_LABELS[decision.tier] || decision.tier;
    state.reasons = decision.reasons;
    state.preview = promptPreview(messages);
    state.updatedAt = Date.now();
    diagnostics.lastDecision = {
      sessionId,
      tier: decision.tier,
      tierLabel: state.tierLabel,
      reasons: decision.reasons,
      score: decision.score,
      length: decision.length,
      preview: state.preview,
    };
    return state;
  }

  function describeState() {
    return {
      ok: true,
      plugin: name,
      version: PLUGIN_VERSION,
      auto: control.auto === true,
      lastChoice,
      diagnostics: {
        overrides: diagnostics.overrides,
        sameEffort: diagnostics.sameEffort,
        resolveErrors: diagnostics.resolveErrors,
        fallbacks: diagnostics.fallbacks,
        lastError: diagnostics.lastError,
      },
    };
  }

  // ------------------------------------------------------------ LLM seams
  const llm = ctx.llm ?? ctx.get?.('llm');
  bootStage('llm-resolved', { hasLlm: !!llm, hasPrepare: typeof llm?.prepareCall === 'function', hasResolve: typeof llm?.resolveModelInfo === 'function' });
  const prepareOwner = findMethodOwner(llm, 'prepareCall');
  let shippedPrepareCall = prepareOwner?.desc.value;
  let patchedPrepareCall;

  async function reasoningInfoFor(provider, model, signal) {
    const key = `${provider}\u0000${model}`;
    const cached = reasoningCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.info;
    if (!llm || typeof llm.resolveModelInfo !== 'function') return undefined;
    const info = await llm.resolveModelInfo(provider, model, signal);
    reasoningCache.set(key, { info, expiresAt: Date.now() + REASONING_CACHE_TTL_MS });
    if (reasoningCache.size > 100) {
      const oldest = reasoningCache.keys().next().value;
      reasoningCache.delete(oldest);
    }
    return info;
  }

  if (prepareOwner) {
    patchedPrepareCall = async function prepareCallWithEffortGear(callConfig, signal, configure) {
      const sessionId = activeSessionId();
      if (!control.auto || !sessionId) {
        return shippedPrepareCall.call(this, callConfig, signal, configure);
      }
      const provider = typeof callConfig?.provider === 'string' ? callConfig.provider : '';
      const model = typeof callConfig?.model === 'string' ? callConfig.model : '';
      if (!provider || !model || isAuxiliaryCall(callConfig)) {
        return shippedPrepareCall.call(this, callConfig, signal, configure);
      }
      const state = touchSession(sessionId);
      const tier = state.tier || 'balanced';
      let info;
      try {
        info = await reasoningInfoFor(provider, model, signal);
      } catch (error) {
        if (signal?.aborted) throw error;
        diagnostics.resolveErrors += 1;
        diagnostics.lastError = `resolveModelInfo: ${String(error?.message ?? error)}`;
        return shippedPrepareCall.call(this, callConfig, signal, configure);
      }
      let chosen;
      try {
        chosen = pickEffortForTier(info?.reasoning, tier);
      } catch (error) {
        diagnostics.lastError = `pickEffort: ${String(error?.message ?? error)}`;
        return shippedPrepareCall.call(this, callConfig, signal, configure);
      }
      if (!chosen || !chosen.id || isOffEffortId(chosen.id)) {
        diagnostics.sameEffort += 1;
        return shippedPrepareCall.call(this, callConfig, signal, configure);
      }
      lastChoice = {
        tier,
        tierLabel: AUTO_TIER_LABELS[tier] || tier,
        effortId: chosen.id,
        effortName: chosen.name || chosen.id,
        provider,
        model,
        at: Date.now(),
      };
      if (callConfig?.reasoningEffort === chosen.id) {
        diagnostics.sameEffort += 1;
        return shippedPrepareCall.call(this, callConfig, signal, configure);
      }
      const modified = { ...callConfig, reasoningEffort: chosen.id };
      try {
        const prepared = await shippedPrepareCall.call(this, modified, signal, configure);
        diagnostics.overrides += 1;
        return prepared;
      } catch (error) {
        if (signal?.aborted) throw error;
        diagnostics.fallbacks += 1;
        diagnostics.lastError = `override ${provider}/${model} -> ${chosen.id}: ${String(error?.message ?? error)}`;
        log(ctx, 'warn', `Auto effort override failed, falling back to manual selection: ${diagnostics.lastError}`);
        return shippedPrepareCall.call(this, callConfig, signal, configure);
      }
    };

    ctx.effect(() => {
      const nextDesc = { ...prepareOwner.desc, value: patchedPrepareCall };
      Object.defineProperty(prepareOwner.proto, 'prepareCall', nextDesc);
      diagnostics.seam = 'active';
      return () => {
        try {
          if (prepareOwner.proto.prepareCall === patchedPrepareCall) {
            Object.defineProperty(prepareOwner.proto, 'prepareCall', prepareOwner.desc);
          }
        } catch { /* restore best effort */ }
        diagnostics.seam = 'restored';
      };
    }, 'dsh-effort-gear: llm.prepareCall seam');
  } else {
    diagnostics.lastError = 'llm.prepareCall seam unavailable';
    log(ctx, 'warn', 'llm.prepareCall seam unavailable; Auto mode will not override reasoning effort');
  }

  // ------------------------------------------------------------ pre-step
  const callNext = (next) => (typeof next === 'function' ? next() : undefined);
  const disposePreStep = typeof ctx.on === 'function'
    ? ctx.on(
      'agent/pre-step',
      (payload, next) => {
        try {
          const sessionId = payload?.agent?.session?.id ?? currentInitiatorSessionId();
          if (typeof sessionId !== 'string' || sessionId === '') return callNext(next);
          if (Array.isArray(payload?.messages) && payload.messages.length > 0) {
            recordPrompt(sessionId, payload.messages);
          } else {
            touchSession(sessionId);
          }
          return sessionScope.run({ sessionId }, () => callNext(next));
        } catch (error) {
          diagnostics.lastError = `pre-step: ${String(error?.message ?? error)}`;
          return callNext(next);
        }
      },
      { prepend: true },
    )
    : undefined;

  // ------------------------------------------------------------ HTTP routes
  bootStage('routes-before', { hasInject: typeof ctx.inject === 'function' });
  async function handleState(req, res) {
    if (!trusted(req)) return writeJson(res, 403, { ok: false, error: 'forbidden' });
    if (req.method !== 'GET') return writeJson(res, 405, { ok: false, error: 'method not allowed' });
    return writeJson(res, 200, describeState());
  }

  async function handleSet(req, res) {
    if (!trusted(req)) return writeJson(res, 403, { ok: false, error: 'forbidden' });
    if (req.method !== 'POST') return writeJson(res, 405, { ok: false, error: 'method not allowed' });
    let body;
    try {
      body = await readJsonBody(req);
    } catch (error) {
      if (error?.code === 'BODY_TOO_LARGE') {
        try { res.setHeader('connection', 'close'); } catch { /* ignore */ }
      }
      return writeJson(res, error?.code === 'BODY_TOO_LARGE' ? 413 : 400, {
        ok: false,
        error: error?.code === 'BODY_TOO_LARGE' ? 'request body too large' : 'invalid JSON body',
      });
    }
    if (typeof body.auto !== 'boolean') {
      return writeJson(res, 400, { ok: false, error: 'auto must be a boolean' });
    }
    control.auto = body.auto;
    writeStoredAuto(stateFile, control.auto);
    if (!control.auto) {
      // Manual mode: future prepareCall calls use the skin's selected effort.
      diagnostics.lastError = null;
    }
    return writeJson(res, 200, describeState());
  }

  function handleHealth(req, res) {
    if (!trusted(req)) return writeJson(res, 403, { ok: false, error: 'forbidden' });
    return writeJson(res, 200, {
      ok: true,
      plugin: name,
      version: PLUGIN_VERSION,
      auto: control.auto === true,
      sessions: sessionStates.size,
      seam: diagnostics.seam,
      routes: diagnostics.routes,
      diagnostics,
      lastChoice,
      lastDecision: diagnostics.lastDecision,
    });
  }

  function trustedHosts() {
    try {
      const hosts = ctx.webRuntime?.trustedHosts;
      return Array.isArray(hosts) ? hosts : [];
    } catch {
      return [];
    }
  }

  function trusted(req) {
    return isTrustedRequest(req, trustedHosts());
  }

  if (typeof ctx.inject === 'function') {
    try {
      ctx.inject(['webServer'], (scope) => {
        try {
          bootStage('inject-callback', { hasWebServer: !!scope?.webServer, hasRegister: typeof scope?.webServer?.register === 'function' });
          const routes = [
            [`${API_BASE}/state`, handleState],
            [`${API_BASE}/set`, handleSet],
            [`${API_BASE}/health`, handleHealth],
          ];
          for (const [routePath, handler] of routes) {
            scope.effect(
              () => {
                const dispose = scope.webServer.register({
                  kind: 'exact',
                  path: routePath,
                  handler: (req, res) => {
                    Promise.resolve(handler(req, res)).catch((error) => {
                      diagnostics.lastError = `route ${routePath}: ${String(error?.message ?? error)}`;
                      log(ctx, 'warn', diagnostics.lastError);
                      if (res.headersSent) {
                        try { res.end(); } catch { /* ignore */ }
                        return;
                      }
                      writeJson(res, 500, { ok: false, error: 'internal error' });
                    });
                  },
                });
                diagnostics.routes = 'active';
                return typeof dispose === 'function' ? dispose : () => {};
              },
              `dsh-effort-gear: route ${routePath}`,
            );
            bootStage('route-registered', { routePath });
          }
        } catch (error) {
          bootStage('inject-error', { error: String(error?.stack || error) });
          log(ctx, 'warn', `failed to register web routes: ${error?.message || error}`);
        }
      });
    } catch (error) {
      bootStage('inject-throw', { error: String(error?.stack || error) });
      log(ctx, 'warn', `ctx.inject failed: ${error?.message || error}`);
    }
  }

  if (typeof ctx.effect === 'function') {
    ctx.effect(() => () => {
      try { disposePreStep?.(); } catch { /* ignore */ }
      sessionStates.clear();
      reasoningCache.clear();
    }, 'dsh-effort-gear: cleanup');
  }

  log(ctx, 'info', `dsh-effort-gear host ${PLUGIN_VERSION} applied (Auto ${control.auto ? 'on' : 'off'}, seam ${diagnostics.seam})`);
  bootStage('apply-done', { seam: diagnostics.seam, routes: diagnostics.routes });
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > MAX_BODY_BYTES) {
      const err = new Error('request body too large');
      err.code = 'BODY_TOO_LARGE';
      throw err;
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  let parsed;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const err = new Error('invalid JSON');
    err.code = 'BAD_JSON';
    throw err;
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('body must be an object');
    err.code = 'BAD_JSON';
    throw err;
  }
  return parsed;
}

function writeJson(res, status, body) {
  if (res.writableEnded) return;
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
}

// Trust fence copied from dsh-context-gear (same DSH host API semantics):
// loopback socket + loopback/trusted Host authority, same-origin http(s) or
// dsh-app://app origin, and cross-site fetch metadata rejected.
export function isTrustedRequest(req, trustedHosts = []) {
  try {
    const rawHost = req?.headers?.host;
    if (typeof rawHost !== 'string' || rawHost.trim() === '') return false;
    const url = new URL(`http://${rawHost.trim()}`);
    const authority = url.host.toLowerCase();
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    const loopbackHost = host === 'localhost' || host === '::1' || /^127(?:\.\d{1,3}){3}$/.test(host);
    let allowedHost = loopbackHost;
    if (!allowedHost && Array.isArray(trustedHosts)) {
      allowedHost = trustedHosts.some((entry) => {
        try {
          return new URL(`http://${String(entry).trim()}`).host.toLowerCase() === authority;
        } catch {
          return false;
        }
      });
    }
    if (!allowedHost) return false;

    const remote = req?.socket?.remoteAddress;
    if (typeof remote === 'string' && remote.trim() !== '') {
      let bare = remote.trim().toLowerCase().replace(/^\[|\]$/g, '');
      if (bare.startsWith('::ffff:')) bare = bare.slice(7);
      const remoteLoopback = bare === 'localhost' || bare === '::1' || /^127(?:\.\d{1,3}){3}$/.test(bare);
      if (loopbackHost && !remoteLoopback) return false;
    }

    const site = req?.headers?.['sec-fetch-site'];
    if (typeof site === 'string' && site.trim().toLowerCase() === 'cross-site') return false;

    const origin = req?.headers?.origin;
    if (typeof origin === 'string' && origin !== '') {
      if (origin === 'dsh-app://app') return true;
      const originUrl = new URL(origin);
      if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') return false;
      return originUrl.host.toLowerCase() === authority;
    }
    return true;
  } catch {
    return false;
  }
}
