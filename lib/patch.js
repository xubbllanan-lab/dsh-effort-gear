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

export const PATCH_REV = '1.3.20';
export const REV_MARK = `EFFORT_GEAR_PLUGIN_REV ${PATCH_REV}`;
export const UI_MARK = 'dsh-effort-gear';
export const END_MARK = '/* EFFORT_GEAR_V1_END */';
// v1.3.4: effort popover hover parity with Context Gear — open immediately on hover (was 100ms),
// close delay 280ms (was 100ms). Anchored on the effort popover's own timer instance only.
export const HOVER_TUNE_FROM = 'c=Ot(()=>{E()},()=>{S()},Ht,la)';
export const HOVER_TUNE_TO = 'c=Ot(()=>{E()},()=>{S()},0,280)';
// R8 quiet-window patch on the skin's Y1 effort-popover scheduler module (t.effort):
// 1) d.update(i): skipped during the ~650ms label-glide window marked by UI (window.__desgAnimUntil),
//    so Q5 never touches slider state mid-animation. Runs normally outside the window.
// 2) k() (Lt popover reposition): skipped during the window, AND outside the window only runs when
//    the model identity b.identity changed since the last time k() actually ran (l.__desgLastId is a
//    plain JS property on the popover node, NOT a DOM attribute -> zero MutationObserver records).
//    Pure effort switches never reposition; popover open (E()) and resize/scroll (reposition()->k())
//    still reposition via their own paths. Bottom-bar label text/aria updates in g() stay untouched.
export const Q5_QUIET_MEASURE_FROM = 't.effort={measure(){i=d===null||!f()?null:d.measure()},sync:g,';
export const Q5_QUIET_MEASURE_TO = 't.effort={measure(){i=(window.__desgAnimUntil&&performance.now()<window.__desgAnimUntil)?i:(d===null||!f()?null:d.measure())},sync:g,';
export const Q5_QUIET_SYNC_FROM = 'd!==null&&f()&&d.update(i),k()}function O(M)';
export const Q5_QUIET_SYNC_TO = '(window.__desgAnimUntil&&performance.now()<window.__desgAnimUntil)||(d!==null&&f()&&d.update(i)),l&&(window.__desgAnimUntil&&performance.now()<window.__desgAnimUntil||l.__desgLastId===b.identity||(l.__desgLastId=b.identity,k()))}function O(M)';
// Hidden model popover rebuild gate (L-gate, v1.3.20): when the model popover is closed the
// host still rebuilds its ~109-node body + footer on every state change, causing full-page
// style recalc storms. Skip the rebuild while closed; resume normally as soon as it opens.
export const L_GATE_L_FROM = 'function L(){let M=p.body();if(!M)return!1;let m=s.snapshot()';
export const L_GATE_L_TO = 'function L(){let M=p.body();if(!M)return!1;if(!p.mainOpen()){try{globalThis.__Lskip=(globalThis.__Lskip||0)+1}catch(e){}return!1}let m=s.snapshot()';
export const L_GATE_LAYOUT_FROM = 'layout(n){let r=e.footer();if(!r)return;';
export const L_GATE_LAYOUT_TO = 'layout(n){let r=e.footer();if(!r)return;if(r.closest&&!r.closest(\'.dsh-claude-model-popover[data-open="true"]\')){try{globalThis.__Lskip=(globalThis.__Lskip||0)+1}catch(e){}return;}';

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

  const basePatched = tuned.slice(0, start) + replacement + '\n' + tuned.slice(end);
  // Quiet the skin's effort module inside Q5 sync during the label-glide animation window.
  // Only apply when both Y1 anchors appear exactly once; minimal test fixtures or other flavors safely skip.
  let patched = basePatched;
  let q5QuietTuned = false;
  if (
    patched.split(Q5_QUIET_MEASURE_FROM).length - 1 === 1 &&
    patched.split(Q5_QUIET_SYNC_FROM).length - 1 === 1
  ) {
    patched = patched
      .replace(Q5_QUIET_MEASURE_FROM, Q5_QUIET_MEASURE_TO)
      .replace(Q5_QUIET_SYNC_FROM, Q5_QUIET_SYNC_TO);
    q5QuietTuned = true;
  }
  // L-gate: skip rebuilding the hidden model popover body/footer while it is closed.
  // Applied only when both anchors occur exactly once (older bundles simply skip).
  let lGateTuned = false;
  const gateL = patched.includes(L_GATE_L_TO) || patched.split(L_GATE_L_FROM).length - 1 === 1;
  const gateLayout = patched.includes(L_GATE_LAYOUT_TO) || patched.split(L_GATE_LAYOUT_FROM).length - 1 === 1;
  if (gateL && gateLayout) {
    patched = patched
      .replace(L_GATE_L_FROM, L_GATE_L_TO)
      .replace(L_GATE_LAYOUT_FROM, L_GATE_LAYOUT_TO);
    lGateTuned = true;
  }

  return { patched, flavor, start, end, hoverTuned, q5QuietTuned, lGateTuned };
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
