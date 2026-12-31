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
  const startX = 1, firstCx = startX + 1.55;
  for (const knobX of [44, 72.8, 101.6, 130.4, 159.2, 188, 220]) {
    const lastCx = knobX;
    for (let c = 0; c < 43; c++) {
      const bcx = startX + 1.55 + c * 5.5;
      if (bcx - 1.55 >= knobX) continue;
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

test('UI source draws crisp circles only, solid tier color, right->left survival belt clipped flush to lever, centered labels, rev 1.3.14', () => {
  assert.equal(PATCH_REV, '1.3.14');
  assert.ok(REV_MARK.includes('1.3.14'));
  assert.ok(uiSource.includes('EFFORT_GEAR_PLUGIN_REV 1.3.14'));
  assert.ok(uiSource.includes('ROW_STEP = 4.0, CELL = 3.1, DOT_R = 1.55, ROWS = 6'), 'must use 6-row compact round-dot geometry');
  assert.ok(uiSource.includes('function dragDetentIndex(clientX, trackLeft, trackWidth, maxIdx)'), 'drag must map pointer position to exact detent index');
  assert.ok(!uiSource.includes('dragAnchorX +='), 'no residual-debt anchor stepping allowed');
  assert.ok(!uiSource.includes('startClientX'), 'old unlatched startClientX state must be removed');
  assert.ok(uiSource.includes('glideKnobTo(posForIndex(next), next, true)'), 'each drag step must smoothly glide to the adjacent detent');
  assert.ok(!uiSource.includes('setKnob(snapPos(raw))'), 'knob must not follow the pointer continuously during drag');

  const drawStart = uiSource.indexOf('function drawFrame(');
  const drawEnd = uiSource.indexOf('function spawnImpact', drawStart);
  assert.ok(drawStart >= 0 && drawEnd > drawStart);
  const drawSrc = uiSource.slice(drawStart, drawEnd);

  assert.ok(drawSrc.includes('ctx.arc(dx0, dy0, DOT_R, 0, TAU)'), 'must draw arc() circles');
  assert.ok(!drawSrc.includes('ctx.fillRect('), 'must not draw fillRect squares');
  assert.ok(!drawSrc.includes('ctx.rect('), 'must not draw rect() squares');
  assert.ok(drawSrc.includes('stripDotProb(bcx, firstCx, lastCx)'), 'must compute per-slot survival probability from position');
  assert.ok(drawSrc.includes('lastCx = clipRight'), 'survival ramp must reach 100% right at clipRight (lever left edge)');
  assert.ok(drawSrc.includes('startX + k*COL_STEP - scrollPx'), 'belt dot x must move left as scrollPx grows (right -> left)');
  assert.ok(drawSrc.includes('stripCellOn(r, k, p)'), 'each moving dot keeps identity k and dies when p(x) falls below its fixed threshold');
  assert.ok(drawSrc.includes('scrollPx += clampN((now - scrollLast) / 1000, 0, 0.05) * scrollSpeed'), 'belt clock must accumulate tier px/s * dt');
  assert.ok(drawSrc.includes('STRIP_TRANSITION_MS = 320'), 'tier switch transition must be 320ms');
  assert.ok(drawSrc.includes('fromSt.speed + (toSt.speed - fromSt.speed) * fadeE'), 'belt speed must ease from previous tier speed to new tier speed');
  assert.ok(drawSrc.includes('mixC(fromSt.color, toSt.color, fadeE)'), 'color must blend with the same eased transition progress as speed');
  assert.ok(drawSrc.includes('var fadeE = fadeP * fadeP * (3 - 2 * fadeP)'), 'transition must use smoothstep easing');
  assert.ok(drawSrc.includes('toSt.speed'), 'belt speed must come from the active tier style');
  assert.ok(uiSource.includes('updateHeader(); updatePressed(); applyTier(k, false);'), 'clicking a tier step must animate, not instant-snap');
  assert.ok(uiSource.includes('applyTier(dragging && dragTarget >= 0 ? dragTarget : (k < 0 ? 0 : k), firstRun);'), 'host-synced tier changes must animate after first run and respect drag target, not instant-snap');
  assert.ok(drawSrc.includes('if (reduced){'), 'reduced-motion branch present');
  assert.ok(!drawSrc.includes('globalAlpha = dots') && !drawSrc.includes('b.depth'), 'must not draw ghost-alpha depth shading');
  assert.ok(!uiSource.includes('stripBlinkOn'), 'old in-place blink must be fully removed');
  assert.ok(!uiSource.includes('blinkPhase') && !uiSource.includes('blinkLast'), 'old blink clock must be removed');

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

test('stripSpeedForTier: belt speed rises strictly with tier (lowest 16px/s -> top 120px/s)', () => {
  const stripSpeedForTier = new Function(
    'clampN',
    extractFn(uiSource, 'stripSpeedForTier') + '; return stripSpeedForTier;'
  )((v, lo, hi) => Math.min(hi, Math.max(lo, v)));
  for (const n of [2, 3, 4, 5, 6, 7]) {
    let prev = -1;
    for (let i = 0; i < n; i++) {
      const s = stripSpeedForTier(n, i);
      assert.ok(s > prev, `n=${n} tier ${i} speed=${s} must be strictly greater than previous ${prev}`);
      prev = s;
    }
    assert.equal(stripSpeedForTier(n, 0), 16, `n=${n} lowest tier must be 16px/s`);
    assert.ok(Math.abs(stripSpeedForTier(n, n - 1) - 120) < 1e-9, `n=${n} top tier must be 120px/s`);
  }
});

test('survival belt: dots move right->left from the lever, 100% alive at lever, dying by fixed threshold as p(x) falls to 0', () => {
  const { stripDotProb, stripCellOn } = new Function(
    'clampN',
    extractFn(uiSource, 'stripDotProb') + '\n' + extractFn(uiSource, 'stripCellOn') + '; return { stripDotProb, stripCellOn };'
  )((v, lo, hi) => Math.min(hi, Math.max(lo, v)));

  const COL_STEP = 5.5, ROW_STEP = 4.0, ROWS = 6, startX = 1, startY = 3.5, cssW = 236;
  const firstCx = startX + 1.55, clipRight = 236;
  const beltX = (k, scrollPx) => startX + k * COL_STEP - scrollPx;

  // Direction: fixed dot identity k moves strictly LEFT as scrollPx grows.
  for (let s = 0; s <= 200; s += 20) {
    assert.ok(Math.abs((beltX(50, s + 10) - beltX(50, s)) + 10) < 1e-9, 'increasing scrollPx must shift dots left');
  }

  // Sweep many scroll phases: surviving rate in each horizontal band must follow p(x) (0% left -> 100% lever).
  const phases = [0, 7, 19, 33, 58, 91, 127, 166, 211, 263, 319, 401];
  const bands = 8;
  const bandAlive = new Array(bands).fill(0), bandTotal = new Array(bands).fill(0);
  for (const scrollPx of phases) {
    const kMin = Math.floor((scrollPx - startX - 2) / COL_STEP);
    const kMax = Math.ceil((scrollPx + cssW + 2 - startX) / COL_STEP);
    for (let r = 0; r < ROWS; r++) {
      for (let k = kMin; k <= kMax; k++) {
        const bx = beltX(k, scrollPx);
        const bcx = bx + 1.55;
        if (bcx - 1.55 >= clipRight || bcx + 1.55 <= 0) continue;
        const p = stripDotProb(bcx, firstCx, clipRight);
        const b = Math.min(bands - 1, Math.floor((bcx / clipRight) * bands));
        bandTotal[b]++;
        if (stripCellOn(r, k, p)) bandAlive[b]++;
      }
    }
  }
  for (let b = 0; b < bands; b++) {
    const center = (b + 0.5) / bands;
    const rate = bandAlive[b] / Math.max(1, bandTotal[b]);
    assert.ok(Math.abs(rate - center) < 0.07, `band ${b} (p≈${center.toFixed(3)}): survival rate ${rate.toFixed(3)}`);
  }
  assert.ok(bandAlive[0] / Math.max(1, bandTotal[0]) <= 0.1, 'leftmost band near p=0 must be nearly empty');
  assert.ok(bandAlive[bands - 1] / Math.max(1, bandTotal[bands - 1]) >= 0.88, 'rightmost band at lever must be ~94% full (mean p there ≈ 0.94)');

  // Per-dot death is monotone along its leftward path: once p(x) drops below its fixed threshold T,
  // it stays dead forever (the same identity k never resurrects while moving left).
  for (const r of [0, 2, 4]) {
    for (let k = 0; k < 300; k += 7) {
      let wasAlive = true;
      for (let step = 0; step <= 100; step++) {
        const scrollPx = step * 2; // moves the dot left by 2px per step
        const bcx = beltX(k, scrollPx) + 1.55;
        const p = stripDotProb(bcx, firstCx, clipRight);
        const alive = stripCellOn(r, k, p);
        if (!wasAlive) assert.equal(alive, false, `dot (${r},${k}) resurrected after death`);
        wasAlive = alive;
      }
    }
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

test('dragDetentIndex: mouse points to a detent -> returns THAT integer detent (bidirectional follow, no latch, no dead zone)', () => {
  const fnSrc = extractFn(uiSource, 'dragDetentIndex');
  const dragDetentIndex = new Function(fnSrc + '\nreturn dragDetentIndex;')();
  const trackLeft = 963, trackW = 236, maxIdx = 3; // 4-detent model Off/Low/High/Max, span = 220
  const span = trackW - 16;
  const centerX = (i) => trackLeft + 8 + (i / maxIdx) * span;

  // 1) Exact centers & +/- 1/3 detent spacing around each center map to that exact detent
  const stepPx = span / maxIdx;
  for (let i = 0; i <= maxIdx; i++) {
    assert.equal(dragDetentIndex(centerX(i), trackLeft, trackW, maxIdx), i, 'detent ' + i + ' center');
    assert.equal(dragDetentIndex(centerX(i) - stepPx / 3, trackLeft, trackW, maxIdx), i, 'detent ' + i + ' left third');
    assert.equal(dragDetentIndex(centerX(i) + stepPx / 3, trackLeft, trackW, maxIdx), i, 'detent ' + i + ' right third');
  }

  // 2) Continuous scan: moving mouse right walks Low -> High -> Max step by step (never stuck at first detent, never overshoots to Max early);
  //    moving mouse left walks back Max -> High -> Low; pointer position determines result purely (bidirectional, no hysteresis latch).
  const forward = [];
  let prev = 0;
  for (let x = trackLeft - 20; x <= trackLeft + trackW + 20; x += 1) {
    const idx = dragDetentIndex(x, trackLeft, trackW, maxIdx);
    assert.ok(Number.isInteger(idx) && idx >= 0 && idx <= maxIdx, 'always integer detent');
    assert.ok(idx >= prev && idx <= prev + 1, 'monotonic non-skipping walk as pointer sweeps 1px');
    forward.push(idx);
    prev = idx;
  }
  assert.equal(forward[0], 0);
  assert.equal(forward[forward.length - 1], maxIdx);
  for (let i = 0; i <= maxIdx; i++) {
    assert.ok(forward.includes(i), 'every detent including middle ones is visited during sweep: ' + i);
  }

  // 3) User scenario: from Low center press, keep dragging right across two midpoints -> reaches adjacent detents in sequence (not stuck at first, not jumping 2 at once on small steps)
  const xLow = centerX(1);
  const seq = [];
  for (let dx = 0; dx <= 150; dx += 5) {
    const v = dragDetentIndex(xLow + dx, trackLeft, trackW, maxIdx);
    if (seq[seq.length - 1] !== v) seq.push(v);
  }
  assert.deepEqual(seq, [1, 2, 3], 'smooth rightward drag follows Low -> High -> Max as pointer crosses each detent region');
  // Move back left: follows back Max -> High -> Low
  const backSeq = [];
  for (let dx = 150; dx >= 0; dx -= 5) {
    const v = dragDetentIndex(xLow + dx, trackLeft, trackW, maxIdx);
    if (backSeq[backSeq.length - 1] !== v) backSeq.push(v);
  }
  assert.deepEqual(backSeq, [3, 2, 1], 'moving pointer back left follows back down without latch');

  // 4) Small nudge within same detent region never runs away (no event-count accumulation like v1.3.10)
  assert.equal(dragDetentIndex(xLow + 25, trackLeft, trackW, maxIdx), 1);
  assert.equal(dragDetentIndex(xLow + 35, trackLeft, trackW, maxIdx), 1);
  // 6-detent geometry check (span=220, n=6): centers 0,44,88,132,176,220 (relative to trackLeft+8)
  for (let i = 0; i < 6; i++) {
    const cx = trackLeft + 8 + i * 44;
    assert.equal(dragDetentIndex(cx, trackLeft, trackW, 5), i, '6-detent center ' + i);
  }
});

test('drag handlers only glide to integer detent positions (never park between detents, no lock-latch residue)', () => {
  const moveStart = uiSource.indexOf('function onPointerMove(ev){');
  const moveEnd = uiSource.indexOf('function onPointerUp(ev){', moveStart);
  assert.ok(moveStart >= 0 && moveEnd > moveStart);
  const moveBody = uiSource.slice(moveStart, moveEnd);
  assert.ok(!moveBody.includes('setKnob('), 'onPointerMove must not setKnob to raw pointer pixel position');
  assert.ok(moveBody.includes('glideKnobTo(posForIndex(next)'), 'onPointerMove glides to exact detent posForIndex(next)');
  assert.ok(!uiSource.includes('dragStepTick') && !uiSource.includes('DRAG_REARM_PX') && !uiSource.includes('locked:'), 'old lock-latch removed');
  assert.ok(uiSource.includes('knobX = g.targetX;'), 'glide completion assigns exact targetX (zero residual offset)');
});


test('custom slim-outlined Phosphor grab/grabbing cursors are wired in v1.3.14 UI', () => {
  assert.equal(uiSource.includes('DESG_CURSOR_GRAB'), true);
  assert.equal(uiSource.includes('DESG_CURSOR_GRABBING'), true);
  assert.equal(uiSource.includes('dsh-claude-effort-track *{cursor:'), true);
  assert.equal(uiSource.includes('clearGlobalGrabbingCursor'), true);
  const grabLine = uiSource.split('\n').find(l => l.trim().startsWith('var DESG_CURSOR_GRAB = '));
  const pressLine = uiSource.split('\n').find(l => l.trim().startsWith('var DESG_CURSOR_GRABBING = '));
  const decodeCur = (line) => {
    const expr = line.trim().replace(/^var DESG_CURSOR_[A-Z]+ = /, '').replace(/;$/, '');
    const css = JSON.parse(expr);
    const m = css.match(/url\("([^"]+)"\) (\d+) (\d+), (grabbing|grab)/);
    assert.ok(m, 'cursor value format valid');
    return { svg: decodeURIComponent(m[1].replace(/^data:image\/svg\+xml;charset=utf-8,/, '')), hx: Number(m[2]), hy: Number(m[3]), kind: m[4] };
  };
  for (const [line, kind] of [[grabLine, 'grab'], [pressLine, 'grabbing']]) {
    const c = decodeCur(line);
    assert.equal(c.kind, kind);
    assert.ok(c.hx >= 10 && c.hx <= 20 && c.hy >= 10 && c.hy <= 20, 'hotspot sits inside palm');
    assert.ok(c.svg.includes('fill="#ffffff"'), 'white palm fill');
    assert.ok(c.svg.includes('stroke="#000000" stroke-width="9"'), 'slim 1.125px stroke (sw=9 on 256 viewBox)');
    assert.ok(!c.svg.includes('stroke-width="2.2"') && !c.svg.includes('stroke-width="1.5"'), 'no thick outline or thick inner finger lines');
    assert.ok((c.svg.match(/<path /g) || []).length === 1, 'single clean bezier hand path, no internal black clutter');
  }
  const g = decodeCur(grabLine), p = decodeCur(pressLine);
  assert.notEqual(g.svg, p.svg, 'grabbing SVG path must differ from open-hand grab SVG');
  assert.ok(p.svg.includes('M216,104v48'), 'grabbing uses closed fist path');
  assert.ok(uiSource.includes('html[data-dsh-effort-grabbing="1"] body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-track *{cursor:'), 'grabbing rule must outrank track grab selector');
});
