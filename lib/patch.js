/**
 * Pure file patcher shared by the DSH host plugin.
 *
 * The target is the web client bundle of dsh-claude-style:
 *   <profile>/node_modules/dsh-claude-style/lib/client.js
 *
 * The pristine original is backed up inside the profile:
 *   <profile>/.dsh-effort-gear/dsh-claude-style-client.orig.js
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const PATCH_REV = '1.3.18';
export const REV_MARK = `EFFORT_GEAR_PLUGIN_REV ${PATCH_REV}`;
export const UI_MARK = 'dsh-effort-gear';
export const END_MARK = '/* EFFORT_GEAR_V1_END */';
// v1.3.4: effort popover hover parity with Context Gear — open immediately on hover (was 100ms),
// close delay 280ms (was 100ms). Anchored on the effort popover's own timer instance only.
export const HOVER_TUNE_FROM = 'c=Ot(()=>{E()},()=>{S()},Ht,la)';
export const HOVER_TUNE_TO = 'c=Ot(()=>{E()},()=>{S()},0,280)';

function looksPatched(text) {
  return text.includes(UI_MARK) || text.includes(END_MARK);
}

export function buildPatched(original, rawReplacement) {
  const repStart = rawReplacement.indexOf('function M1(e){');
  const repEnd = rawReplacement.indexOf(END_MARK);
  if (repStart < 0 || repEnd < 0) {
    throw new Error('replacement file markers missing');
  }
  let replacement = rawReplacement.slice(repStart, repEnd).trim();
  // Embed the rev marker INSIDE the patched block (was previously outside repStart and missing from client.js).
  const revMatch = rawReplacement.match(/EFFORT_GEAR_PLUGIN_REV \d+\.\d+\.\d+/);
  if (revMatch && !replacement.includes(revMatch[0])) {
    replacement = `/* ${revMatch[0]} */\n` + replacement;
  }

  let flavor = null;
  let startMark = null;
  let endMark = null;
  if (original.includes('function M1(e){') && original.includes('function jS(e){')) {
    flavor = '025';
    startMark = 'function M1(e){';
    endMark = 'function jS(e){';
  } else if (original.includes('function z1(e){') && original.includes('function rk(e){')) {
    flavor = '024';
    startMark = 'function z1(e){';
    endMark = 'function rk(e){';
  }
  if (!flavor) {
    throw new Error('unknown dsh-claude-style bundle layout; no matching slider boundaries');
  }

  if (flavor === '024') {
    replacement = replacement
      .replace(/\bx1\(raw\)/g, 'M1(raw)')
      .replace(/xl\('effortLabel'\)/g, "Sl('effortLabel')")
      .replace(/xl\('effortFaster'\)/g, "Sl('effortFaster')")
      .replace(/xl\('effortSmarter'\)/g, "Sl('effortSmarter')")
      .replace(/\bb1\b/g, 'k1')
      .replace(/\bbS\b/g, 'AS')
      .replace(/^function M1\(e\)\{/, 'function z1(e){');
  }

  // Tune the native effort-popover hover timers in the pristine bundle (outside the replaced slider block).
  let tuned = original;
  let hoverTuned = false;
  if (tuned.includes(HOVER_TUNE_FROM)) {
    tuned = tuned.replace(HOVER_TUNE_FROM, HOVER_TUNE_TO);
    hoverTuned = true;
  } else if (tuned.includes(HOVER_TUNE_TO)) {
    hoverTuned = true;
  }

  const start = tuned.indexOf(startMark);
  const end = tuned.indexOf(endMark);
  if (start < 0 || end < 0 || end <= start) {
    throw new Error('slider function boundaries not found in pristine bundle');
  }
  if (tuned.indexOf(startMark, start + 1) !== -1) {
    throw new Error('multiple slider definitions found; refusing to patch');
  }

  const patched = tuned.slice(0, start) + replacement + '\n' + tuned.slice(end);
  return { patched, flavor, start, end, hoverTuned };
}

export function patchClientFile({ target, backup, replacementFile }) {
  if (!fs.existsSync(target)) {
    return { status: 'skipped', reason: 'dsh-claude-style client.js not found', target };
  }

  const rawReplacement = fs.readFileSync(replacementFile, 'utf8');
  const targetText = fs.readFileSync(target, 'utf8');
  const targetPatched = looksPatched(targetText);

  let pristine;
  if (targetPatched) {
    if (!fs.existsSync(backup)) {
      return {
        status: 'skipped',
        reason: 'target was patched by an older Effort Gear build and no pristine backup exists; restore dsh-claude-style first',
        target,
        backup,
      };
    }
    pristine = fs.readFileSync(backup, 'utf8');
    if (looksPatched(pristine)) {
      throw new Error('pristine backup itself contains a patched effort slider');
    }
  } else {
    pristine = targetText;
    // Validate pristine structure BEFORE writing the backup (guards against half-written host sync files).
    buildPatched(pristine, rawReplacement);
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    if (!fs.existsSync(backup) || fs.readFileSync(backup, 'utf8') !== pristine) {
      fs.copyFileSync(target, backup);
    }
  }

  // Idempotency by CONTENT, not by version string: editing UI code without bumping a version
  // still updates the bundle; unchanged content is never rewritten.
  const { patched, flavor, start, end } = buildPatched(pristine, rawReplacement);
  if (patched === targetText) {
    return { status: 'up-to-date', target, backup, flavor, revision: PATCH_REV };
  }

  const tmp = `${target}.effort-gear.tmp`;
  fs.writeFileSync(tmp, patched, 'utf8');
  try {
    fs.renameSync(tmp, target);
  } catch {
    fs.copyFileSync(tmp, target);
    try { fs.unlinkSync(tmp); } catch { /* ignore */ }
  }

  return {
    status: 'patched',
    target,
    backup,
    flavor,
    revision: PATCH_REV,
    replacedStart: start,
    replacedEnd: end,
    bytes: Buffer.byteLength(patched),
    sha256: crypto.createHash('sha256').update(patched).digest('hex').toUpperCase(),
  };
}
