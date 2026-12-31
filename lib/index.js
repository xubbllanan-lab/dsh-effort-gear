/**
 * dsh-effort-gear — DSH host half (manual-only since v1.3.0).
 *
 * 1. On DSH startup, patches the sibling dsh-claude-style web client bundle in
 *    the same profile to replace its effort slider with the Effort Gear
 *    round-dot UI. Idempotent; never touches profile package manifests or
 *    other plugins.
 *
 * 2. Manual-only by design: Auto effort selection was removed in v1.3.0 because
 *    changing the reasoning effort parameter mid-conversation alters the prompt prefix and
 *    invalidates prompt/KV cache (raising input billing on pay-per-token APIs
 *    and recompute/latency on subscription plans). This host half never wraps
 *    or overrides model calls, never subscribes to agent step events, and
 *    never reads an Auto toggle. Any leftover legacy `auto-state.json` from an
 *    older install is retired (renamed aside, never deleted) so an upgrade can
 *    never leave Auto active.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchClientFile } from './patch.js';

export const name = 'dsh-effort-gear';
export const inject = [];
export const PLUGIN_VERSION = '1.3.10';
export const API_BASE = '/dsh-effort-gear/api';

function log(ctx, level, message) {
  try {
    const logger = typeof ctx?.logger === 'function' ? ctx.logger(name) : ctx?.logger;
    if (logger && typeof logger[level] === 'function') logger[level](message);
  } catch {
    /* logging is best effort */
  }
}

/**
 * Retire a leftover legacy Auto state file without deleting it.
 * Never parses or honours its contents.
 * @returns {{ archived: boolean, from: string, to?: string, reason?: string, error?: string }}
 */
export function archiveLegacyAutoState(stateFile) {
  if (!stateFile) return { archived: false, from: '', reason: 'no stateFile' };
  try {
    if (!fs.existsSync(stateFile)) return { archived: false, from: stateFile, reason: 'absent' };
    const dir = path.dirname(stateFile);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    let target = path.join(dir, `auto-state.retired-${stamp}.json`);
    let n = 1;
    while (fs.existsSync(target)) {
      target = path.join(dir, `auto-state.retired-${stamp}-${n}.json`);
      n += 1;
    }
    fs.renameSync(stateFile, target);
    return { archived: true, from: stateFile, to: target };
  } catch (error) {
    return { archived: false, from: stateFile, error: String(error?.message ?? error) };
  }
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
  const bootFile = config?.bootFile
    || path.join(os.tmpdir(), 'dsh-effort-gear-host-boot.json');
  const replacementFile = path.join(pluginDir, 'effort-gear-ui.js');
  const bootStages = [];

  function bootStage(stage, extra = {}) {
    try {
      bootStages.push({ stage, at: new Date().toISOString(), ...extra });
      fs.writeFileSync(bootFile, JSON.stringify({
        plugin: name,
        version: PLUGIN_VERSION,
        mode: 'manual-only',
        pid: process.pid,
        profileDir: config?.profileDir || profileDir,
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

  const legacy = archiveLegacyAutoState(stateFile);
  if (legacy.archived) {
    log(ctx, 'info', `legacy Auto state retired to ${legacy.to} (Auto removed in ${PLUGIN_VERSION})`);
  } else if (legacy.error) {
    log(ctx, 'warn', `could not retire legacy Auto state file: ${legacy.error}`);
  }
  bootStage('legacy-auto-state-checked', { archived: legacy.archived });

  const diagnostics = {
    version: PLUGIN_VERSION,
    mode: 'manual-only',
    auto: false,
    autoSupported: false,
    routes: 'inactive',
    lastError: null,
  };

  bootStage('routes-before', { hasInject: typeof ctx.inject === 'function' });

  function handleHealth(req, res) {
    if (!trusted(req)) return writeJson(res, 403, { ok: false, error: 'forbidden' });
    return writeJson(res, 200, {
      ok: true,
      plugin: name,
      version: PLUGIN_VERSION,
      mode: 'manual-only',
      auto: false,
      autoSupported: false,
      seam: 'manual-only',
      routes: diagnostics.routes,
      diagnostics,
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
          const routePath = `${API_BASE}/health`;
          scope.effect(
            () => {
              const dispose = scope.webServer.register({
                kind: 'exact',
                path: routePath,
                handler: (req, res) => {
                  try {
                    handleHealth(req, res);
                  } catch (error) {
                    diagnostics.lastError = `route ${routePath}: ${String(error?.message ?? error)}`;
                    log(ctx, 'warn', diagnostics.lastError);
                    if (!res.headersSent && !res.writableEnded) {
                      writeJson(res, 500, { ok: false, error: 'internal error' });
                    } else {
                      try { res.end(); } catch { /* ignore */ }
                    }
                  }
                },
              });
              diagnostics.routes = 'active';
              return typeof dispose === 'function' ? dispose : () => {};
            },
            `dsh-effort-gear: route ${routePath}`,
          );
          bootStage('route-registered', { routePath });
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

  log(ctx, 'info', `dsh-effort-gear host ${PLUGIN_VERSION} applied (manual-only, Auto removed)`);
  bootStage('apply-done', { mode: 'manual-only', routes: diagnostics.routes });
}

function writeJson(res, status, body) {
  if (res.writableEnded) return;
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
}

// Trust fence for the local health endpoint:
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
