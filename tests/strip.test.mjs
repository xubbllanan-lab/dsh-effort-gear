import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PATCH_REV, REV_MARK } from '../lib/patch.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const uiSource = fs.readFileSync(path.join(root, 'effort-gear-ui.js'), 'utf8');

function extractFn(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `function ${name} not found`);
  const brace = source.indexOf('{', start);
  let depth = 0;
  for (let i = brace; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unclosed function ${name}`);
}

test('stripDotProb ramps linearly from 0% to 100% along strip, and stripClipRight equals lever left edge', () => {
  const fnBody = extractFn(uiSource, 'stripDotProb') + '\n' + extractFn(uiSource, 'stripClipRight');
  const { stripDotProb, stripClipRight } = new Function(
    'clampN',
    `${fnBody}; return { stripDotProb, stripClipRight };`
  )((v, lo, hi) => Math.min(hi, Math.max(lo, v)));

  // Left endpoint -> 0, right endpoint -> 1, exact linear interpolation in between
  assert.equal(stripDotProb(5, 5, 200), 0);
  assert.equal(stripDotProb(200, 5, 200), 1);
  assert.equal(stripDotProb(200, 5, 200), 1);
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const x = 5 + (200 - 5) * t;
    assert.ok(Math.abs(stripDotProb(x, 5, 200) - t) < 1e-12);
  }
  // Monotonic non-decreasing from left to right
  let prev = -1;
  for (let x = 0; x <= 236; x += 0.5) {
    const p = stripDotProb(x, 2.5, 220);
    assert.ok(p >= prev - 1e-15, `not monotonic at x=${x}`);
    assert.ok(p >= 0 && p <= 1);
    prev = p;
  }
  // Out-of-range clamped, degenerate span handled safely
  assert.equal(stripDotProb(0, 2.5, 220), 0);
  assert.equal(stripDotProb(500, 2.5, 220), 1);
  assert.equal(stripDotProb(50, 10, 10), 1);
  assert.equal(stripDotProb(5, 10, 10), 0);

  // stripClipRight: strip ends at exact knob left edge, or full track width when native Default hides knob
  assert.equal(stripClipRight(220, 236, false), 220);
  assert.equal(stripClipRight(44, 236, false), 44);
  assert.equal(stripClipRight(-5, 236, false), 0);
  assert.equal(stripClipRight(999, 236, false), 236);
  assert.equal(stripClipRight(88, 236, true), 236);
});

test('stripCellOn uses fixed spatial hash: exact occupancy probability p in space, zero temporal blinking', () => {
  const cellFn = extractFn(uiSource, 'stripCellOn');
  const stripCellOn = new Function(`${cellFn}; return stripCellOn;`)();

  // Source must not depend on time, phase, or Math.random (Context Gear spatial-occupancy rule)
  assert.ok(!/Math\.random|performance|Date\.now|\bph\b|\btime\b|\bnow\b/i.test(cellFn), `stripCellOn must be pure spatial: ${cellFn}`);

  // Extremes: p=0 never occupies, p=1 always occupies (solid fill right next to lever)
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5000; c++) {
      assert.equal(stripCellOn(r, c, 0), false);
      assert.equal(stripCellOn(r, c, 1), true);
    }
  }

  // Empirical spatial density converges to p across 50,000 cells per p
  for (const p of [0.05, 0.15, 0.3, 0.5, 0.7, 0.85, 0.95]) {
    let hit = 0, total = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 10000; c++) {
        total++;
        if (stripCellOn(r, c, p)) hit++;
      }
    }
    const rate = hit / total;
    assert.ok(Math.abs(rate - p) < 0.012, `p=${p} observed spatial rate ${rate}`);
  }

  // Deterministic over repeated evaluations (time passing does NOT flip any cell on/off) and monotone in p
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 200; c++) {
      const first = stripCellOn(r, c, 0.5);
      for (let k = 0; k < 500; k++) {
        assert.equal(stripCellOn(r, c, 0.5), first, `cell (${r},${c}) changed over repeated evaluation`);
      }
      if (stripCellOn(r, c, 0.2)) assert.ok(stripCellOn(r, c, 0.8), 'nested occupancy monotonicity violated');
    }
  }
});

test('stripDotProb integrated over a strip matches target spatial density for simulated strip columns', () => {
  const { stripDotProb, stripCellOn } = new Function(
    'clampN',
    extractFn(uiSource, 'stripDotProb') + '\n' + extractFn(uiSource, 'stripCellOn') + '; return { stripDotProb, stripCellOn };'
  )((v, lo, hi) => Math.min(hi, Math.max(lo, v)));

  // Simulate the real 5-row column grid (COL_STEP=5.5, cssW=236) across many lever positions.
  // Empirical occupancy rate must match the theoretical average p of those exact cells.
  let totalOcc = 0, totalSlots = 0, sumTheoP = 0;
  let nearLeverOn = 0, nearLeverTotal = 0, nearLeverSumP = 0;
  const startX = 1, firstCx = startX + 1.5;
  for (const knobX of [44, 72.8, 101.6, 130.4, 159.2, 188, 220]) {
    const lastCx = knobX;
    for (let c = 0; c < 43; c++) {
      const bcx = startX + 1.5 + c * 5.5;
      if (bcx - 1.9 >= knobX) continue;
      const p = stripDotProb(bcx, firstCx, lastCx);
      for (let r = 0; r < 5; r++) {
        totalSlots++; sumTheoP += p;
        if (stripCellOn(r, c, p)) totalOcc++;
        // Columns whose centers sit within 4px of the lever left edge must be essentially 100% occupied
        if (bcx >= lastCx - 4) { nearLeverTotal++; nearLeverSumP += p; if (stripCellOn(r, c, p)) nearLeverOn++; }
      }
    }
  }
  const theoMean = sumTheoP / totalSlots, empMean = totalOcc / totalSlots;
  assert.ok(Math.abs(empMean - theoMean) < 0.03, `empirical mean density ${empMean} should match theoretical mean p ${theoMean}`);
  assert.ok(nearLeverSumP / Math.max(1, nearLeverTotal) >= 0.98, 'near-lever theoretical p should be >= 0.98');
  assert.ok(nearLeverOn / Math.max(1, nearLeverTotal) >= 0.95, `near-lever occupied rate should be ~1, got ${nearLeverOn / nearLeverTotal}`);
});

test('UI source draws crisp circles only, solid tier color, per-dot blink with duty=p, continuous clip-path flush to lever, centered labels, rev 1.3.4', () => {
  assert.equal(PATCH_REV, '1.3.4');
  assert.ok(REV_MARK.includes('1.3.4'));
  assert.ok(uiSource.includes('EFFORT_GEAR_PLUGIN_REV 1.3.4'));

  const drawStart = uiSource.indexOf('function drawFrame(');
  const drawEnd = uiSource.indexOf('function spawnImpact', drawStart);
  assert.ok(drawStart >= 0 && drawEnd > drawStart);
  const drawSrc = uiSource.slice(drawStart, drawEnd);

  assert.ok(drawSrc.includes('ctx.arc(dx0, dy0, DOT_R, 0, TAU)'), 'must draw arc() circles');
  assert.ok(!drawSrc.includes('ctx.fillRect('), 'must not draw fillRect squares');
  assert.ok(!drawSrc.includes('ctx.rect('), 'must not draw rect() squares');
  assert.ok(drawSrc.includes('stripDotProb(bcx, firstCx, lastCx)'), 'must compute per-slot probability from position');
  assert.ok(drawSrc.includes('lastCx = clipRight'), 'probability ramp must reach 100% right at clipRight (lever left edge)');
  assert.ok(drawSrc.includes('stripCellOn(b.r, b.c, p)'), 'reduced-motion static occupancy must stay spatial-probability based');
  assert.ok(drawSrc.includes('stripBlinkOn(b.r, b.c, blinkPhase, p)'), 'blinking dots must take their own probability p as pulse-width');
  assert.ok(drawSrc.includes('reduced ? !stripCellOn(b.r, b.c, p) : !stripBlinkOn(b.r, b.c, blinkPhase, p)'), 'normal mode must use duty=p blink instead of fixed spatial mask');
  assert.ok(drawSrc.includes('blinkPhase += clampN((now - blinkLast) / 1000, 0, 0.05) * blinkHz'), 'blink clock must accumulate tier Hz * dt for phase continuity');
  assert.ok(drawSrc.includes('toSt.freq'), 'blink Hz must come from the active tier style');
  assert.ok(drawSrc.includes('if (reduced){'), 'reduced-motion branch present');
  assert.ok(!drawSrc.includes('globalAlpha = dots') && !drawSrc.includes('b.depth'), 'must not draw ghost-alpha depth shading');

  // Continuous clip-path synced with knob translate (zero grey seam)
  const clipFn = extractFn(uiSource, 'syncStripClip');
  assert.ok(clipFn.includes('stripClipRight(knobX, cssW, N)') && clipFn.includes('matrix.style.clipPath'));
  const setKnobFn = extractFn(uiSource, 'setKnob');
  assert.ok(setKnobFn.includes('syncStripClip()'), 'setKnob must sync clip-path');
  const glideSrc = extractFn(uiSource, 'glideStep');
  assert.ok(glideSrc.split('syncStripClip()').length >= 3, 'glideStep must sync clip-path at every glide frame');

  // Labels centered under their exact lever detent positions
  const layoutFn = extractFn(uiSource, 'layoutSteps');
  assert.ok(layoutFn.includes('posForIndex(i) + 8') && layoutFn.includes("b.style.transform = 'translateX(-50%)'"), 'labels must center on knob detent centers');

  // No left-flying rocket / trail / flight remnants in UI code
  for (const bad of ['flyOff', 'endFlight', 'startTrail', 'spawnTrailDot', 'desg-flyer', 'desg-trail-canvas', 'flashRockets']) {
    assert.ok(!uiSource.includes(bad), `forbidden left-fly/trail token present: ${bad}`);
  }
  // Pure manual: no client-side network or Auto pill
  assert.ok(!uiSource.includes('fetch(') && !uiSource.includes('XMLHttpRequest'), 'UI must make zero network calls');
  assert.ok(!uiSource.includes('desg-auto'), 'Auto pill must not exist');
});

test('freqForTier: blink Hz rises strictly with tier and matches the ladder (1.0Hz lowest -> 8.4Hz top)', () => {
  const freqForTier = new Function(
    'clampN',
    extractFn(uiSource, 'freqForTier') + '; return freqForTier;'
  )((v, lo, hi) => Math.min(hi, Math.max(lo, v)));

  for (const n of [2, 3, 4, 5, 6, 7]) {
    let prev = -1;
    for (let i = 0; i < n; i++) {
      const f = freqForTier(n, i);
      assert.ok(f > prev, `n=${n} tier ${i} Hz=${f} must be strictly greater than previous ${prev}`);
      prev = f;
    }
    assert.equal(freqForTier(n, 0), 1.0, `n=${n} lowest tier must be 1.0Hz`);
    assert.ok(Math.abs(freqForTier(n, n - 1) - 8.4) < 1e-9, `n=${n} top tier must be 8.4Hz`);
  }
  // 6-tier ladder numbers (rounded)
  const six = [0, 1, 2, 3, 4, 5].map((i) => +freqForTier(6, i).toFixed(2));
  assert.deepEqual(six, [1, 1.84, 3.15, 4.71, 6.48, 8.4]);
});

test('stripBlinkOn: blink duty equals generation probability p (0->100%), per-dot phase spread, frequency scales with tier Hz', () => {
  const stripBlinkOn = new Function(extractFn(uiSource, 'stripBlinkOn') + '; return stripBlinkOn;')();
  assert.ok(!/Math\.random|performance|Date\.now/.test(extractFn(uiSource, 'stripBlinkOn')), 'blink wave must be deterministic in cycle count');

  // p boundary: 0% never lights, 100% always solid
  for (let s = 0; s < 100; s++) {
    assert.equal(stripBlinkOn(2, 7, s / 100, 0), false, 'p=0 must never light');
    assert.equal(stripBlinkOn(2, 7, s / 100, 1), true, 'p=1 must always be lit');
  }
  // Intermediate p: on fraction over a whole cycle equals p
  for (const p of [0.1, 0.2, 0.25, 0.5, 0.75, 0.9]) {
    for (const [r, c] of [[0, 0], [2, 7], [4, 40]]) {
      let on = 0;
      const steps = 2000;
      for (let s = 0; s < steps; s++) if (stripBlinkOn(r, c, s / steps, p)) on++;
      assert.ok(Math.abs(on / steps - p) < 0.002, `cell (${r},${c}) p=${p}: duty ${on / steps} must equal p`);
    }
  }

  // Instantaneous (single-frame) spatial density must follow p: cells with blended phases ~ p at any cycle
  const cycles = [0, 0.13, 0.37, 0.51, 0.79, 0.94];
  for (const cyc of cycles) {
    let on = 0, sumP = 0;
    const COLS = 240;
    for (let r = 0; r < 5; r++) for (let c = 0; c < COLS; c++) {
      const p = (c + 0.5) / COLS;
      sumP += p;
      if (stripBlinkOn(r, c, cyc, p)) on++;
    }
    const N = 5 * COLS;
    const meanP = sumP / N, meanOn = on / N;
    assert.ok(Math.abs(meanOn - meanP) < 0.045, `cycle ${cyc}: single-frame mean density ${meanOn} should match mean p ${meanP}`);
    // left-most column band (p<=0.05) nearly dark, right-most band (p>=0.95) nearly full
    let leftOn = 0, rightOn = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 12; c++) { if (stripBlinkOn(r, c, cyc, (c + 0.5) / COLS)) leftOn++; if (stripBlinkOn(r, COLS - 1 - c, cyc, (COLS - 1 - c + 0.5) / COLS)) rightOn++; }
    }
    assert.ok(leftOn <= 8, `cycle ${cyc}: left 5% band should be almost dark, got ${leftOn}/60`);
    assert.ok(rightOn >= 52, `cycle ${cyc}: right 5% band should be almost full, got ${rightOn}/60`);
  }

  // Higher tier Hz => more on/off transitions per second: count transitions over 1s at each ladder Hz (p=0.5 cell)
  const transitions = (hz) => {
    let t = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 10; c++) {
        let prev = stripBlinkOn(r, c, 0, 0.5);
        for (let s = 1; s < 1000; s++) {
          const cur = stripBlinkOn(r, c, (s / 1000) * hz, 0.5);
          if (cur !== prev) t++;
          prev = cur;
        }
      }
    }
    return t / 50;
  };
  const t1 = transitions(1), t2 = transitions(3.15), t3 = transitions(8.4);
  assert.ok(t1 < t2 && t2 < t3, `transitions/sec must grow with tier Hz: ${t1}, ${t2}, ${t3}`);
  for (const [hz, t] of [[1, t1], [3.15, t2], [8.4, t3]]) {
    assert.ok(Math.abs(t - 2 * hz) < 0.35, `Hz=${hz}: expected ~${2 * hz} transitions/s, got ${t}`);
  }
});

test('burstSpecFor: every tier including the lowest lands with sparks, speed spread widens with tier (差速火星子)', () => {
  // Extract the real BURST_ANCHORS literal + burstSpecFor body from the UI source.
  const aStart = uiSource.indexOf('var BURST_ANCHORS = [');
  assert.ok(aStart >= 0);
  const aEnd = uiSource.indexOf('];', aStart) + 2;
  const anchors = new Function(`${uiSource.slice(aStart, aEnd)}; return BURST_ANCHORS;`)();
  const burstSpecFor = new Function('clampN', 'BURST_ANCHORS', 'mixC', extractFn(uiSource, 'burstSpecFor') + '; return burstSpecFor;')(
    (v, lo, hi) => Math.min(hi, Math.max(lo, v)), anchors, (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
  for (const n of [1, 2, 3, 4, 5, 6, 7]) {
    let prevVMax = -Infinity, prevCount = -Infinity;
    for (let i = 0; i < n; i++) {
      const s = burstSpecFor(n, i);
      assert.ok(s, `n=${n} tier ${i} must have a burst spec (lowest tier included)`);
      assert.ok(s.count >= 12, `n=${n} tier ${i} count too small`);
      assert.ok(s.vMax / s.vMin >= 3.7, `n=${n} tier ${i} must keep differential spark speeds (~4x): ${s.vMin}..${s.vMax}`);
      assert.ok(s.vMax >= prevVMax && s.count >= prevCount, `n=${n} tier ${i} burst must not weaken vs lower tiers`);
      prevVMax = s.vMax; prevCount = s.count;
    }
  }
  // 3-tier mapping lands exactly on the Context Gear anchors 300K / 600K / 1M
  assert.deepEqual([0, 1, 2].map((i) => burstSpecFor(3, i).count), [12, 32, 64]);
  // 6-tier: lowest = 300K anchor, highest = 1M anchor
  assert.equal(burstSpecFor(6, 0).count, 12);
  assert.equal(burstSpecFor(6, 5).count, 64);
  // No tier is rejected by the burst entry points anymore
  assert.ok(!uiSource.includes('function burstSpecFor(n, i){\n    if (i <= 0) return null;'));
  assert.ok(!uiSource.includes('if (tier <= 0 || reduced){ clearImpact(); return; }'));
  assert.ok(!uiSource.includes('if (reduced || tier <= 0) { clearImpact(); return; }'));
});
