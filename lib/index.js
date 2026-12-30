/**
 * dsh-effort-gear — DSH host half.
 *
 * On DSH startup, patches the sibling dsh-claude-style web client bundle in the
 * same profile to replace its effort slider with the Effort Gear round-dot UI.
 * Idempotent; never touches profile package manifests or other plugins.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchClientFile } from './patch.js';

export const name = 'dsh-effort-gear';

function log(ctx, level, message) {
  try {
    const logger = typeof ctx?.logger === 'function' ? ctx.logger('dsh-effort-gear') : ctx?.logger;
    if (logger && typeof logger[level] === 'function') logger[level](message);
  } catch {
    /* logging is best effort */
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
  const replacementFile = path.join(pluginDir, 'effort-gear-ui.js');

  try {
    const result = patchClientFile({ target, backup, replacementFile });
    if (result.status === 'patched') {
      log(ctx, 'info', `patched dsh-claude-style (${result.flavor}) rev ${result.revision}: ${result.target}`);
    } else if (result.status === 'skipped') {
      log(ctx, 'info', `skipped: ${result.reason} (${result.target})`);
    } else {
      log(ctx, 'info', `dsh-claude-style already carries Effort Gear rev ${result.revision}`);
    }
  } catch (err) {
    log(ctx, 'warn', `failed to patch dsh-claude-style: ${err?.message || err}`);
  }
}
