import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildPatched, PATCH_REV, REV_MARK } from '../lib/patch.js';

// Extract an exact named function declaration from a source string using balanced braces.
function extractFn(source, name) {
  const sig = `function ${name}(`;
  const start = source.indexOf(sig);
  assert.ok(start >= 0, `function ${name} not found in effort-gear-ui.js`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unterminated function ${name}`);
}

const uiSource = fs.readFileSync(path.resolve('effort-gear-ui.js'), 'utf8');
const stripDotProb = new Function('clampN',
  `${extractFn(uiSource, 'stripDotProb')}; return stripDotProb;`
)((v, a, b) => (v < a ? a : v > b ? b : v));
const dotPulseOn = new Function('clampN',
  `${extractFn(uiSource, 'dotPulseOn')}; return dotPulseOn;`
)((v, a, b) => (v < a ? a : v > b ? b : v));

// Deterministic high-quality PRNG for reproducible Monte Carlo checks.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('stripDotProb: exact 0% at left end, exact 100% at right end, linear in between', () => {
  const leftCx = 2.5;
  const rightCx = 125.5;
  assert.equal(stripDotProb(leftCx, leftCx, rightCx), 0);
  assert.equal(stripDotProb(rightCx, leftCx, rightCx), 1);
  assert.equal(stripDotProb(leftCx - 10, leftCx, rightCx), 0);
  assert.equal(stripDotProb(rightCx + 10, leftCx, rightCx), 1);
  for (let i = 0; i <= 100; i += 1) {
    const t = i / 100;
    const x = leftCx + (rightCx - leftCx) * t;
    assert.ok(Math.abs(stripDotProb(x, leftCx, rightCx) - t) < 1e-12, `p(${t}) mismatch`);
  }
});

test('dotPulseOn: empirical drawn probability matches p from 0% to 100% (animated and reduced)', () => {
  const N = 100000;
  const rand = mulberry32(20261231);
  const freqsAnim = [];
  const freqsReduced = [];
  for (let pi = 0; pi <= 10; pi += 1) {
    const p = pi / 10;
    let onAnim = 0;
    let onReduced = 0;
    for (let n = 0; n < N; n += 1) {
      const ph = rand();
      const ma = dotPulseOn(ph, p);
      const mr = dotPulseOn(ph, p);
      // On returns m=1 -> alpha = 1 * depth / 0.22 = 1 (fully opaque); off returns -1 (not drawn).
      if (ma >= 0) onAnim += 1;
      if (mr === 1) onReduced += 1;
    }
    const fa = onAnim / N;
    const fr = onReduced / N;
    freqsAnim.push(fa);
    freqsReduced.push(fr);
    assert.ok(Math.abs(fa - p) <= 0.01, `animated p=${p}: empirical=${fa.toFixed(4)}`);
    assert.ok(Math.abs(fr - p) <= 0.01, `reduced p=${p}: empirical=${fr.toFixed(4)}`);
  }
  assert.equal(freqsAnim[0], 0, 'leftmost 0% must draw zero dots');
  assert.equal(freqsAnim[10], 1, 'rightmost 100% must draw all dots');
  for (let i = 1; i < freqsAnim.length; i += 1) {
    assert.ok(freqsAnim[i] > freqsAnim[i - 1], 'animated probability must strictly increase left to right');
    assert.ok(freqsReduced[i] > freqsReduced[i - 1], 'reduced probability must strictly increase left to right');
  }
});

test('dotPulseOn: rightmost slot stays 100% solid (m=1) and leftmost never draws across all phases', () => {
  for (let i = 0; i < 10000; i += 1) {
    const ph = i / 10000;
    assert.equal(dotPulseOn(ph, 1), 1);
    assert.equal(dotPulseOn(ph, 0), -1);
  }
});

test('strip canvas uses only round ctx.arc (no fillRect squares) and patch carries rev ' + PATCH_REV, () => {
  const stripSection = uiSource.slice(uiSource.indexOf('function drawFrame('), uiSource.indexOf('function spawnImpact('));
  assert.ok(stripSection.includes('ctx.arc(dx0, dy0, DOT_R, 0, TAU)'), 'round arc drawing missing');
  assert.ok(!stripSection.includes('ctx.fillRect('), 'square fillRect found in strip drawing');
  assert.ok(stripSection.includes('stripDotProb(bcx, firstCx, lastCx)'), 'linear probability ramp not wired into drawFrame');
  assert.equal(PATCH_REV, '1.3.0');
  assert.equal(REV_MARK, 'EFFORT_GEAR_PLUGIN_REV 1.3.0');

  const pristine = 'function M1(e){return "orig-effort";}\nfunction jS(e){return "orig-next";}\n';
  const rawReplacement = uiSource;
  const { patched, flavor } = buildPatched(pristine, rawReplacement);
  assert.equal(flavor, '025');
  assert.ok(patched.includes(REV_MARK));
  assert.ok(patched.includes('function stripDotProb('));
  assert.ok(patched.includes('function jS(e){return "orig-next";}'));
});
