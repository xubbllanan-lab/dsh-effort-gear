#!/usr/bin/env node
/**
 * Applies the Effort Gear UI (round-dot matrix effort slider) to an installed
 * dsh-claude-style bundle. Idempotent: always rebuilds from a pristine backup.
 * Supports dsh-claude-style 0.25.x (M1 -> jS) and 0.24.x (z1 -> rk).
 *
 * Usage:
 *   node apply-effort-gear.mjs [--target <path-to-client.js>] [--backup <path>]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const defaultTarget = path.join(os.homedir(), '.dsh', 'profiles', 'desktop', 'node_modules', 'dsh-claude-style', 'lib', 'client.js');
const target = arg('--target', process.env.DSH_CLAUDE_STYLE_CLIENT || defaultTarget);
const backup = arg('--backup', path.join(here, 'orig-client.js.backup'));
const replacementFile = path.join(here, 'effort-gear-ui.js');

if (!fs.existsSync(target)) {
  console.error('target not found:', target);
  process.exit(1);
}
if (!fs.existsSync(backup)) {
  fs.copyFileSync(target, backup);
  console.log('saved pristine backup:', backup);
}

const original = fs.readFileSync(backup, 'utf8');
const rawReplacement = fs.readFileSync(replacementFile, 'utf8');
const repStart = rawReplacement.indexOf('function M1(e){');
const repEnd = rawReplacement.indexOf('/* EFFORT_GEAR_V1_END */');
if (repStart < 0 || repEnd < 0) {
  console.error('replacement file markers missing');
  process.exit(1);
}
let replacement = rawReplacement.slice(repStart, repEnd).trim();

let flavor = null;
let startMark = null, endMark = null;
if (original.includes('function M1(e){') && original.includes('function jS(e){')) {
  flavor = '025'; startMark = 'function M1(e){'; endMark = 'function jS(e){';
} else if (original.includes('function z1(e){') && original.includes('function rk(e){')) {
  flavor = '024'; startMark = 'function z1(e){'; endMark = 'function rk(e){';
}
if (!flavor) {
  console.error('unknown dsh-claude-style bundle layout; no matching slider boundaries');
  process.exit(1);
}

if (flavor === '024') {
  replacement = replacement
    .replace(/\bx1\(raw\)/g, 'M1(raw)')
    .replace(/xl\('effortLabel'\)/g, "Sl('effortLabel')")
    .replace(/xl\('effortFaster'\)/g, "Sl('effortFaster')")
    .replace(/xl\('effortSmarter'\)/g, "Sl('effortSmarter')")
    .replace(/\bb1\b/g, 'k1')
    .replace(/\bbS\b/g, 'AS')
    // 0.24.0 already has a top-level `function M1(e)` (the effort parser).
    // The slider itself must take the replaced component's name `z1`, otherwise
    // our `M1` shadows the parser and breaks the skin's effort button.
    .replace(/^function M1\(e\)\{/, 'function z1(e){');
}
const start = original.indexOf(startMark);
const end = original.indexOf(endMark);
if (start < 0 || end < 0 || end <= start) {
  console.error('slider function boundaries not found in pristine backup; bundle changed?');
  process.exit(1);
}
if (original.indexOf(startMark, start + 1) !== -1) {
  console.error('multiple slider definitions found; refusing to patch');
  process.exit(1);
}
const patched = original.slice(0, start) + replacement + '\n' + original.slice(end);
fs.writeFileSync(target, patched, 'utf8');

const nodeBin = process.execPath;
try {
  execFileSync(nodeBin, ['--check', target], { stdio: 'pipe' });
} catch (err) {
  console.error('syntax check failed:', err.stderr?.toString() || err.message);
  process.exit(1);
}
const hash = crypto.createHash('sha256').update(patched).digest('hex').toUpperCase();
console.log('flavor:', flavor);
console.log('patched:', target);
console.log('bytes:', Buffer.byteLength(patched), 'sha256:', hash);
console.log('replaced range:', start, '->', end, 'with', replacement.length, 'chars');
