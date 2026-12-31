/* EFFORT_GEAR_V2 :: replacement for dsh-claude-style's effort popover slider.
   Round-dot matrix (small circles, 5 rows) clipped strictly to the LEFT of the lever,
   dot probability ramping 0% -> 100% from the left edge to the lever, pulsing in the selected tier's color;
   no left-flying rocket / squares / trail.
   Lever landing uses the same zero-gravity impact sparks + echo rings as Context Gear. */
function M1(e){
  /* EFFORT_GEAR_PLUGIN_REV 1.2.1 */
  var doc = document;
  function ce(tag, cls){ var n = doc.createElement(tag); if (cls) n.className = cls; return n; }
  function clampN(v,a,b){ return v<a?a:v>b?b:v; }
  function mixC(a,b,t){ return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]; }
  function rgbS(c){ return 'rgb('+Math.round(c[0])+','+Math.round(c[1])+','+Math.round(c[2])+')'; }
  function hash01(a,b,s){
    var n = (Math.imul(a+1,374761393) + Math.imul(b+1,668265263) + Math.imul(s+1,1274126177)) >>> 0;
    n ^= n >>> 15; n = Math.imul(n,2246822519) >>> 0;
    n ^= n >>> 13; n = Math.imul(n,3266489917) >>> 0;
    n ^= n >>> 16; return (n >>> 0) / 4294967296;
  }
  function isDark(){
    var b = doc.body, h = doc.documentElement;
    return !!(b && (b.hasAttribute('data-ds-dark-theme') || (h && h.getAttribute('data-ds-theme-source') === 'dark')));
  }

  /* ---------- style injection ---------- */
  function ensureStyle(){
    if (doc.getElementById('dsh-effort-gear-style')) return;
    var st = doc.createElement('style');
    st.id = 'dsh-effort-gear-style';
    st.textContent = [
      'body[data-dsh-claude-style] .dsh-claude-effort.dsh-effort-gear{gap:4px}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-head{align-items:center}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-value{opacity:1!important;transform:none!important;filter:none!important;color:var(--desg-accent,#4d6bfe)!important;font-weight:500}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-value-preview{display:none!important}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-auto{margin-left:auto!important;flex:none;display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1,#e9e9e9);background:transparent;color:var(--dsw-alias-label-secondary,#70686a);font:inherit;font-size:11px;line-height:15px;cursor:pointer;transition:background-color 120ms ease,color 120ms ease,border-color 120ms ease}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-auto[hidden]{display:none!important}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-auto:before{content:"";width:6px;height:6px;border-radius:50%;background:#94a3b8;flex:none}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-auto:hover{background:var(--dsh-claude-hover-bg,rgba(0,0,0,.06));color:var(--dsw-alias-label-primary,#161616)}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-auto[aria-pressed=true]{color:#15803d;background:rgba(34,197,94,.12);border-color:rgba(34,197,94,.45);font-weight:600}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-auto[aria-pressed=true]:before{background:#22c55e;box-shadow:0 0 6px rgba(34,197,94,.65)}',
      'body[data-dsh-claude-style][data-ds-dark-theme] .dsh-effort-gear .desg-auto[aria-pressed=true]{color:#4ade80;background:rgba(34,197,94,.16);border-color:rgba(74,222,128,.42)}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-auto:not([hidden])+.dsh-claude-effort-default{margin-left:0!important}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-auto[hidden]+.dsh-claude-effort-default{margin-left:auto!important}',
      'body[data-dsh-claude-style][data-desg-auto] .dsh-claude-effort-btn .dsh-claude-effort-btn-label{font-size:0!important;color:transparent!important}',
      'body[data-dsh-claude-style][data-desg-auto] .dsh-claude-effort-btn .dsh-claude-effort-btn-label::after{content:"Auto";font-size:13px;font-weight:600;color:#15803d}',
      'body[data-dsh-claude-style][data-ds-dark-theme][data-desg-auto] .dsh-claude-effort-btn .dsh-claude-effort-btn-label::after{color:#4ade80}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-ends{margin-top:0}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-track{position:relative;height:34px;margin-top:2px;cursor:pointer}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-track:before{top:50%;height:26px;margin-top:-13px;background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.08))}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-fill,body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-ticks{display:none!important}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-matrix{display:block!important;position:absolute;left:0;right:0;top:2px;height:30px;margin-top:0;border-radius:8px;overflow:hidden;background:transparent;pointer-events:none;z-index:1}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-effort-gear-canvas{display:block;position:absolute;left:0;top:0;width:100%;height:100%}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-impact-canvas{display:block;position:absolute;left:-24px;top:-44px;width:calc(100% + 48px);height:132px;pointer-events:none;z-index:0}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-knob{z-index:2;width:16px;height:30px;margin-top:-15px;top:50%;border-radius:5px;background-color:var(--dsw-static-neutral-bluish-00,#fff);box-shadow:0 1px 4px rgba(20,20,19,.30),0 0 0 1px color-mix(in srgb,var(--desg-accent,#4d6bfe) 40%,transparent),0 0 10px color-mix(in srgb,var(--desg-accent,#4d6bfe) 18%,transparent)!important;transition:scale 120ms ease,box-shadow 160ms ease}',
      'body[data-dsh-claude-style][data-ds-dark-theme] .dsh-effort-gear .dsh-claude-effort-knob{background-color:#f7f8fb;box-shadow:0 1px 5px rgba(0,0,0,.5),0 0 0 1px color-mix(in srgb,var(--desg-accent,#8ea2ff) 48%,transparent),0 0 12px color-mix(in srgb,var(--desg-accent,#8ea2ff) 26%,transparent)!important}',
      'body[data-dsh-claude-style] .dsh-effort-gear[data-dragging] .dsh-claude-effort-knob{scale:1.1;transition:scale 120ms ease,box-shadow 160ms ease}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-snap-ring{position:absolute;left:50%;top:50%;width:22px;height:34px;margin-left:-11px;margin-top:-17px;border-radius:9px;box-sizing:border-box;pointer-events:none;opacity:0;border:2px solid transparent}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-echo-0{animation:desg-echo-ripple-0 .30s cubic-bezier(.16,.84,.3,1) 0s both}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-echo-1{border-width:1.7px;animation:desg-echo-ripple-1 .34s cubic-bezier(.16,.84,.3,1) .06s both}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-echo-2{border-width:1.3px;animation:desg-echo-ripple-2 .38s cubic-bezier(.16,.84,.3,1) .12s both}',
      '@keyframes desg-echo-ripple-0{0%{opacity:0;transform:scale(.88)}12%{opacity:.95}100%{opacity:0;transform:scale(1.16)}}',
      '@keyframes desg-echo-ripple-1{0%{opacity:0;transform:scale(.9)}14%{opacity:.6}100%{opacity:0;transform:scale(1.24)}}',
      '@keyframes desg-echo-ripple-2{0%{opacity:0;transform:scale(.92)}16%{opacity:.34}100%{opacity:0;transform:scale(1.32)}}',
      '@media (prefers-reduced-motion: reduce){body[data-dsh-claude-style] .dsh-effort-gear .desg-snap-ring{display:none}}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-steps{position:relative;z-index:2;height:18px;margin-top:1px}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-step{position:absolute;top:0;height:18px;padding:1px 4px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary,#848892);font:inherit;font-size:11px;line-height:16px;white-space:nowrap;cursor:pointer;transition:background-color 120ms ease,color 120ms ease;max-width:112px;overflow:hidden;text-overflow:ellipsis}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-step:hover{background:var(--dsh-claude-hover-bg,rgba(0,0,0,.06));color:var(--dsw-alias-label-primary,#161616)}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-step[aria-pressed=true]{color:var(--desg-accent,#4d6bfe);background:color-mix(in srgb,var(--desg-accent,#4d6bfe) 11%,transparent);font-weight:600}',
      'body[data-dsh-claude-style][data-ds-dark-theme] .dsh-effort-gear .desg-step[aria-pressed=true]{background:color-mix(in srgb,var(--desg-accent,#8ea2ff) 18%,transparent)}',
      'body[data-dsh-claude-style] .dsh-effort-gear[data-desg-many="1"] .desg-step{padding:1px 2px;font-size:10.5px}',
      'body[data-dsh-claude-style] .dsh-effort-gear[data-empty] .desg-steps{opacity:.5}'
    ].join('\n');
    (doc.head || doc.documentElement).appendChild(st);
  }
  ensureStyle();

  /* ---------- DOM ---------- */
  var root = ce('div', 'dsh-claude-effort dsh-effort-gear');
  root.style.setProperty('--dsh-claude-effort-swap-progress', '0');
  root.style.setProperty('--dsh-claude-effort-swap-rest', '1');
  root.style.setProperty('--dsh-claude-effort-swap-dir', '1');

  var head = ce('div', 'dsh-claude-effort-head');
  var labelEl = ce('span', 'dsh-claude-effort-label');
  var valueEl = ce('span', 'dsh-claude-effort-value');
  var previewEl = ce('span', 'dsh-claude-effort-value-preview');
  var autoBtn = ce('button', 'desg-auto');
  autoBtn.type = 'button';
  autoBtn.hidden = true;
  autoBtn.textContent = 'Auto';
  autoBtn.setAttribute('aria-pressed', 'false');
  autoBtn.title = '开启 Auto：按提问复杂度自动选择思考强度（代码/数学/深入任务更高，短闲聊更低）';
  var defaultBtn = ce('button', 'dsh-claude-effort-default');
  defaultBtn.type = 'button';
  defaultBtn.hidden = true;
  head.appendChild(labelEl); head.appendChild(valueEl); head.appendChild(previewEl); head.appendChild(autoBtn); head.appendChild(defaultBtn);

  var ends = ce('div', 'dsh-claude-effort-ends');
  var fasterEl = ce('span', 'dsh-claude-effort-end');
  var smarterEl = ce('span', 'dsh-claude-effort-end');
  ends.appendChild(fasterEl); ends.appendChild(smarterEl);

  var track = ce('div', 'dsh-claude-effort-track');
  track.tabIndex = 0;
  track.setAttribute('role', 'slider');
  var fill = ce('div', 'dsh-claude-effort-fill');
  var ticks = ce('div', 'dsh-claude-effort-ticks');
  var matrix = ce('div', 'dsh-claude-effort-matrix');
  var canvas = ce('canvas', 'dsh-claude-effort-matrix-canvas dsh-effort-gear-canvas');
  matrix.appendChild(canvas);
  var impactCanvas = ce('canvas', 'desg-impact-canvas');
  impactCanvas.setAttribute('aria-hidden', 'true');
  var knob = ce('div', 'dsh-claude-effort-knob');
  track.appendChild(fill); track.appendChild(ticks); track.appendChild(matrix); track.appendChild(impactCanvas); track.appendChild(knob);

  var stepsRow = ce('div', 'desg-steps');
  stepsRow.setAttribute('role', 'group');

  root.appendChild(head); root.appendChild(ends); root.appendChild(track); root.appendChild(stepsRow);

  /* ---------- palette / specs ---------- */
  var STOP_G = { deep:[11,152,110], mid:[18,222,161] };
  var STOP_C = { deep:[7,142,176], mid:[13,196,242] };
  var STOP_B = { deep:[9,50,165], mid:[15,72,230] };
  function paletteStops(n){
    if (n === 3) return [STOP_G, STOP_C, STOP_B];
    if (n <= 1) return [STOP_G];
    var out = [];
    for (var i=0; i<n; i++){
      var t = n === 2 ? (i === 0 ? 0 : 2) : (i/(n-1)) * 2;
      if (t <= 1) out.push({ deep: mixC(STOP_G.deep, STOP_C.deep, t), mid: mixC(STOP_G.mid, STOP_C.mid, t) });
      else { var u = t - 1; out.push({ deep: mixC(STOP_C.deep, STOP_B.deep, u), mid: mixC(STOP_C.mid, STOP_B.mid, u) }); }
    }
    return out;
  }
  // Blink frequency ladder (cycles/sec): lowest active tier slow -> top tier fastest (8.4Hz, same as Context Gear 1M).
  function freqForTier(n, i){
    var t = n <= 1 ? 0 : clampN(i/(n-1), 0, 1);
    return 1.0 + 7.4 * Math.pow(t, 1.35);
  }
  // Lever landing burst — EXACT Context Gear v0.2.12 IMPACT_BURST_SPEC anchors:
  // 300K (12 sparks, 10–20px, 13–52px/s) / 600K (32, 20–36, 24–92) / 1M (64, 34–52, 35–130),
  // with the exact same 4-color spark palettes. Active tiers map evenly onto these 3 anchors:
  // e.g. 6 档 Kimi: Low=300K, High=600K, Max=1M; 4 档: Low=300K, High=600K, Max=1M.
  var BURST_ANCHORS = [
    { count:12, distMin:10, distSpan:10, vMin:13, vMax:52, colors:[[34,197,94],[16,185,129],[5,150,105],[74,222,128]] },
    { count:32, distMin:20, distSpan:16, vMin:24, vMax:92, colors:[[6,182,212],[14,165,233],[20,184,166],[8,145,178]] },
    { count:64, distMin:34, distSpan:18, vMin:35, vMax:130, colors:[[37,99,235],[29,78,216],[59,130,246],[30,64,175]] }
  ];
  function burstSpecFor(n, i){
    if (i <= 0) return null;
    if (n <= 2) { var a2 = BURST_ANCHORS[2]; return { count:a2.count, distMin:a2.distMin, distSpan:a2.distSpan, vMin:a2.vMin, vMax:a2.vMax, colors:a2.colors }; }
    var u = clampN((i - 1) / (n - 2), 0, 1) * 2;
    var i0 = u <= 1 ? 0 : 1, i1 = i0 + 1, w = u - i0;
    var A = BURST_ANCHORS[i0], B = BURST_ANCHORS[i1];
    var colors = [];
    for (var c=0; c<4; c++) colors.push(mixC(A.colors[c], B.colors[c], w));
    return {
      count: Math.round(A.count + (B.count - A.count) * w),
      distMin: A.distMin + (B.distMin - A.distMin) * w,
      distSpan: A.distSpan + (B.distSpan - A.distSpan) * w,
      vMin: A.vMin + (B.vMin - A.vMin) * w,
      vMax: A.vMax + (B.vMax - A.vMax) * w,
      colors: colors
    };
  }
  function styleForTier(tier, dark){
    var n = Math.max(1, E.length);
    var stops = paletteStops(n);
    var idx = clampN(tier, 0, stops.length-1);
    var st = stops[idx] || stops[0];
    var deep = st.deep.slice(), mid = st.mid.slice();
    if (dark) { deep = mixC(deep, [255,255,255], 0.34); mid = mixC(mid, [255,255,255], 0.18); }
    var lut = [];
    for (var i=0; i<128; i++) lut.push(mixC(mid, deep, i/127));
    var accent = dark ? mixC(deep, [255,255,255], 0.12) : deep;
    var burst = burstSpecFor(n, idx);
    if (burst && dark){
      var bcols = [];
      for (var j=0; j<burst.colors.length; j++) bcols.push(mixC(burst.colors[j], [255,255,255], 0.16));
      burst = { count:burst.count, distMin:burst.distMin, distSpan:burst.distSpan, vMin:burst.vMin, vMax:burst.vMax, colors:bcols };
    }
    return { lut:lut, accent:accent, dark:dark, freq:freqForTier(n, idx), burst:burst };
  }

  /* ---------- round-dot matrix (5 rows, small crisp circles, strictly left of the lever) ---------- */
  var ctx = canvas.getContext ? canvas.getContext('2d') : null;
  var TAU = Math.PI * 2;
  var COL_STEP = 5.5, ROW_STEP = 5.0, CELL = 3, DOT_R = 1.9, ROWS = 5;
  var cssW = 0, cssH = 0, lastDpr = 0, startX = 1.5, startY = 4.5, cols = 47, blocks = [];
  var curStyle = null, prevStyle = null, activeTier = 0, fadeStart = -1e9;
  var curFreq = 1.0, targetFreq = 1.0, lastFrame = 0;
  var raf = 0, running = false;
  var dotMask = null, dotMaskW = 0, dotMaskH = 0;
  var mqReduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduced = !!(mqReduced && mqReduced.matches);

  // Pure strip math (unit-tested by extracting these exact function bodies from this file):
  // Probability of a dot existing at horizontal position x goes linearly from 0 at leftCx to 1 at rightCx.
  function stripDotProb(x, leftCx, rightCx){
    var span = rightCx - leftCx;
    if (span <= 0) return x >= rightCx ? 1 : 0;
    return clampN((x - leftCx) / span, 0, 1);
  }
  // Binary on/off state for a cell with probability p and phase ph in [0,1).
  // d = distance to 0.25 is uniform on [0, 0.5], so d < 0.5*p holds with exact probability p.
  // On returns 1 (drawn fully opaque at tier color depth), off returns -1 (not drawn, zero ghost alpha).
  function dotPulseOn(ph, p){
    if (p <= 0) return -1;
    if (p >= 1) return 1;
    var d = Math.abs(ph - 0.25);
    if (d > 0.5) d = 1 - d;
    return d < 0.5 * p ? 1 : -1;
  }

  function measureCanvas(){
    if (!ctx) return;
    var w = matrix.clientWidth || 236;
    var h = matrix.clientHeight || 30;
    // Force at least 2x backing store so the Ø2.9px dots stay visibly ROUND on 1x displays.
    var dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    if (w === cssW && h === cssH && dpr === lastDpr && blocks.length) return;
    cssW = w; cssH = h; lastDpr = dpr;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var rowSpan = (ROWS - 1) * ROW_STEP + CELL;
    startY = Math.max(0, (h - rowSpan) / 2);
    cols = Math.max(4, Math.floor((w - CELL) / COL_STEP) + 1);
    var totalW = (cols - 1) * COL_STEP + CELL;
    startX = Math.max(0, (w - totalW) / 2);
    var prev = blocks; blocks = []; var bi = 0;
    for (var r=0; r<ROWS; r++){
      for (var c=0; c<cols; c++){
        var p0 = prev[bi];
        blocks.push({
          r:r, c:c, x:startX + c*COL_STEP, y:startY + r*ROW_STEP,
          ph: p0 ? p0.ph : hash01(r, c, 51),
          depth: 0.78 + 0.22 * hash01(r, c, 77),
          fj: 0.9 + 0.2 * hash01(r, c, 52)
        });
        bi++;
      }
    }
  }

  function engineSetTier(tier, instant, force){
    var n = Math.max(1, E.length);
    tier = clampN(tier, 0, n - 1);
    var dark = isDark();
    if (!force && curStyle && tier === activeTier && dark === curStyle.dark) return;
    var old = curStyle;
    activeTier = tier;
    var next = styleForTier(tier, dark);
    prevStyle = old || null;
    curStyle = next;
    targetFreq = next.freq;
    if (instant || !old || (old && old.dark !== next.dark)) { prevStyle = null; fadeStart = -1e9; curFreq = targetFreq; }
    else fadeStart = performance.now();
    root.style.setProperty('--desg-accent', rgbS(next.accent));
    if (reduced) drawFrame(performance.now());
  }

  function drawFrame(now){
    if (!ctx || !cssW) return;
    if (curStyle && curStyle.dark !== isDark()){
      curStyle = styleForTier(activeTier, isDark()); prevStyle = curStyle;
      fadeStart = -1e9; targetFreq = curStyle.freq; curFreq = targetFreq;
      root.style.setProperty('--desg-accent', rgbS(curStyle.accent));
    }
    if (!curStyle) engineSetTier(activeTier, true, true);
    var dt = lastFrame ? Math.min(0.08, Math.max(0, (now - lastFrame) / 1000)) : 0.016;
    lastFrame = now;
    if (reduced) curFreq = targetFreq;
    else curFreq += (targetFreq - curFreq) * Math.min(1, dt * 12);
    var fadeP = reduced ? 1 : clampN((now - fadeStart) / 220, 0, 1);
    var toSt = curStyle, fromSt = (fadeP < 1 && prevStyle) ? prevStyle : null;
    if (fadeP >= 1) prevStyle = null;
    ctx.clearRect(0, 0, cssW, cssH);
    // Visible-dot occupancy mask (same transparency rule as Context Gear: impact sparks never draw on dot pixels).
    var mw = Math.max(1, Math.ceil(cssW)), mh = Math.max(1, Math.ceil(cssH));
    if (!dotMask || dotMask.length !== mw * mh) { dotMask = new Uint8Array(mw * mh); dotMaskW = mw; dotMaskH = mh; }
    else dotMask.fill(0);
    // Strip exists ONLY left of the lever: every dot (center + radius) must end before knobX.
    var maxX = Math.max(0, knobX - 2);
    if (maxX < 4) { ctx.globalAlpha = 1; return; }
    // Strip spans first visible column center -> last visible column center right next to lever,
    // with per-slot dot probability p(x) ramping linearly from 0 (0%) to 1 (100%).
    var firstCx = startX + 1.5, lastCx = firstCx;
    for (var lc = cols - 1; lc >= 0; lc--){
      var cxTry = startX + 1.5 + lc * COL_STEP;
      if (cxTry + DOT_R <= maxX) { lastCx = cxTry; break; }
    }
    var stepT = reduced ? 0 : dt;
    var dots = [];
    for (var bi=0; bi<blocks.length; bi++){
      var b = blocks[bi];
      b.ph = (b.ph + curFreq * b.fj * stepT) % 1;
      var bcx = b.x + 1.5;
      if (bcx + DOT_R > maxX) continue;
      var p = stripDotProb(bcx, firstCx, lastCx);
      var m = dotPulseOn(b.ph, p);
      if (m < 0) continue;
      var intensity = m * b.depth;
      var alpha = clampN(intensity / 0.22, 0, 1);
      if (alpha <= 0.01) continue;
      var ci = Math.max(0, Math.min(127, Math.round(intensity * 127)));
      var col = toSt.lut[ci];
      if (fromSt) col = mixC(fromSt.lut[ci], toSt.lut[ci], fadeP);
      dots.push(bcx, b.y + 1.5, alpha, rgbS(col));
    }
    var reach = DOT_R + 0.9, reach2 = reach * reach;
    for (var di=0; di<dots.length; di+=4){
      var dx0 = dots[di], dy0 = dots[di+1];
      ctx.globalAlpha = dots[di+2];
      ctx.fillStyle = dots[di+3];
      ctx.beginPath();
      ctx.arc(dx0, dy0, DOT_R, 0, TAU);
      ctx.fill();
      var mx0 = Math.max(0, Math.floor(dx0 - reach)), mx1 = Math.min(mw - 1, Math.ceil(dx0 + reach) - 1);
      var my0 = Math.max(0, Math.floor(dy0 - reach)), my1 = Math.min(mh - 1, Math.ceil(dy0 + reach) - 1);
      for (var my = my0; my <= my1; my++){
        var mdy = (my + 0.5) - dy0, mrow = my * mw;
        for (var mx = mx0; mx <= mx1; mx++){
          var mdx = (mx + 0.5) - dx0;
          if (mdx * mdx + mdy * mdy <= reach2) dotMask[mrow + mx] = 1;
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- lever landing impact sparks (ported from Context Gear v0.2.12 ImpactSparks) ---------- */
  var iCtx = impactCanvas.getContext ? impactCanvas.getContext('2d') : null;
  var IMPACT_PAD_X = 24, IMPACT_PAD_TOP = 44, IMPACT_H = 132, IMPACT_DOT_R = 1.7;
  var iCssW = 0, iCssH = 0, iDpr = 0;
  var impactSparks = [], impactRaf = 0, impactLast = 0;

  function measureImpact(){
    if (!iCtx) return;
    var w = track.clientWidth || 236;
    var cw = w + IMPACT_PAD_X * 2;
    var h = IMPACT_H;
    var dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    if (cw === iCssW && h === iCssH && dpr === iDpr) return;
    iCssW = cw; iCssH = h; iDpr = dpr;
    impactCanvas.width = Math.max(1, Math.round(cw * dpr));
    impactCanvas.height = Math.max(1, Math.round(h * dpr));
    iCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function clearImpact(){
    impactSparks = [];
    if (impactRaf){ cancelAnimationFrame(impactRaf); impactRaf = 0; }
    impactLast = 0;
    if (iCtx && iCssW) { iCtx.clearRect(0, 0, iCssW, iCssH); }
  }
  function kickImpact(){
    if (!impactRaf && impactSparks.length > 0 && !doc.hidden){
      impactRaf = requestAnimationFrame(stepImpact);
    }
  }
  function stepImpact(now){
    impactRaf = 0;
    if (!iCtx || doc.hidden) return;
    measureImpact();
    var dtSec = impactLast ? Math.min(0.04, Math.max(0.001, (now - impactLast) / 1000)) : 0.016;
    impactLast = now;
    iCtx.clearRect(0, 0, iCssW, iCssH);
    for (var i = impactSparks.length - 1; i >= 0; i -= 1){
      var s = impactSparks[i];
      s.age += dtSec;
      if (s.age >= s.life){ impactSparks.splice(i, 1); continue; }
      // zero gravity: vx/vy never change -> straight outward rays, no curve, no sag
      s.x += s.vx * dtSec;
      s.y += s.vy * dtSec;
      var u = clampN(s.age / s.life, 0, 1);
      var alpha = 1 - (u * u * (3 - 2 * u));
      if (alpha <= 0.008) continue;
      // Context Gear rule: wherever a visible matrix dot exists, its burst spark is fully transparent.
      if (dotMask && dotMaskW){
        var cxI = Math.round(s.x), cyI = Math.round(s.y), onDot = false;
        for (var oy = -1; oy <= 1 && !onDot; oy += 1){
          var yy = cyI + oy;
          if (yy < 0 || yy >= dotMaskH) continue;
          var rowOff = yy * dotMaskW;
          for (var ox = -1; ox <= 1; ox += 1){
            var xx = cxI + ox;
            if (xx < 0 || xx >= dotMaskW) continue;
            if (dotMask[rowOff + xx] === 1){ onDot = true; break; }
          }
        }
        if (onDot) continue;
      }
      iCtx.globalAlpha = alpha;
      iCtx.fillStyle = rgbS(s.rgb);
      iCtx.beginPath();
      iCtx.arc(s.x, s.y, IMPACT_DOT_R, 0, TAU);
      iCtx.fill();
    }
    iCtx.globalAlpha = 1;
    if (impactSparks.length > 0) impactRaf = requestAnimationFrame(stepImpact);
    else impactLast = 0;
  }
  function shuffledSlots(n){
    var arr = [];
    for (var i=0; i<n; i++) arr.push(i);
    for (var j=n-1; j>0; j--){
      var r = Math.floor(Math.random() * (j + 1));
      var tmp = arr[j]; arr[j] = arr[r]; arr[r] = tmp;
    }
    return arr;
  }
  function spawnImpact(tier){
    if (!iCtx) return;
    if (tier <= 0 || reduced){ clearImpact(); return; }
    var st = styleForTier(tier, isDark());
    var spec = st.burst;
    if (!spec) return;
    var W = track.clientWidth || 236;
    measureImpact();
    var knobSpan = Math.max(1, W - 16);
    var knobLeft = (E.length > 1 ? clampN(tier, 0, E.length - 1) / (E.length - 1) : 0) * knobSpan;
    // canvas-local coordinates: track-local + (24, 44); knob is 16x30 centered vertically (top 2 -> cy 17)
    var knobCx = knobLeft + 8 + IMPACT_PAD_X;
    var knobCy = 17 + IMPACT_PAD_TOP;
    var halfKnobW = 8, halfKnobH = 15;
    var bx0 = 2, bx1 = iCssW - 2, by0 = 2, by1 = iCssH - 2;
    var rayBoxDist = function(x, y, ux, uy){
      var t = 1e9;
      if (ux > 1e-6) t = Math.min(t, (bx1 - x) / ux);
      else if (ux < -1e-6) t = Math.min(t, (bx0 - x) / ux);
      if (uy > 1e-6) t = Math.min(t, (by1 - y) / uy);
      else if (uy < -1e-6) t = Math.min(t, (by0 - y) / uy);
      return Math.max(0, t);
    };
    var MAX_BURST_ACTIVE = 360;
    while (impactSparks.length + spec.count > MAX_BURST_ACTIVE && impactSparks.length > 0) impactSparks.shift();
    var nSparks = spec.count;
    var distSlots = shuffledSlots(nSparks);
    var speedSlots = shuffledSlots(nSparks);
    var slotStep = TAU / nSparks;
    for (var i = 0; i < nSparks; i += 1){
      // stratified 360° directions around the lever, born on the lever contour (+0..3px jitter)
      var ang = -Math.PI + (i + 0.5 + (Math.random() - 0.5) * 0.6) * slotStep;
      var ux = Math.cos(ang);
      var uy = Math.sin(ang);
      var tX = Math.abs(ux) > 1e-6 ? halfKnobW / Math.abs(ux) : 1e9;
      var tY = Math.abs(uy) > 1e-6 ? halfKnobH / Math.abs(uy) : 1e9;
      var tEdge = Math.min(tX, tY) + Math.random() * 3;
      var xL = knobCx + ux * tEdge;
      var yL = knobCy + uy * tEdge;
      var tBox = rayBoxDist(xL, yL, ux, uy);
      var distRaw = spec.distMin + ((distSlots[i] + 0.5 + (Math.random() - 0.5) * 0.5) / nSparks) * spec.distSpan;
      var speedU = clampN((speedSlots[i] + 0.5 + (Math.random() - 0.5) * 0.5) / nSparks, 0, 1);
      var vWanted = spec.vMin + speedU * (spec.vMax - spec.vMin);
      var dist = Math.min(distRaw, tBox);
      var life = Math.max(0.08, dist / vWanted);
      var v = dist / life;
      impactSparks.push({
        x: xL, y: yL,
        vx: ux * v, vy: uy * v,
        age: 0, life: life,
        rgb: spec.colors[Math.floor(Math.random() * spec.colors.length)]
      });
    }
    kickImpact();
  }
  function wobbleKnob(){
    if (reduced || !knob || typeof knob.animate !== 'function') return;
    try {
      knob.animate([
        { scale: '1.24 0.85', rotate: '-3.5deg', offset: 0 },
        { scale: '0.9 1.1', rotate: '2.6deg', offset: 0.16 },
        { scale: '1.12 0.94', rotate: '-1.6deg', offset: 0.34 },
        { scale: '0.98 1.02', rotate: '0.9deg', offset: 0.53 },
        { scale: '1.04 0.98', rotate: '-0.35deg', offset: 0.74 },
        { scale: '1 1', rotate: '0deg', offset: 1 }
      ], { duration: 370, easing: 'cubic-bezier(0.22, 0.8, 0.32, 1)' });
    } catch (err) {}
  }
  function flashSnapRings(tier){
    if (reduced) return;
    var old = knob.querySelectorAll('.desg-snap-ring');
    for (var i=0; i<old.length; i++) old[i].parentNode.removeChild(old[i]);
    var st = styleForTier(tier, isDark());
    var color = rgbS(st.accent);
    var rings = [];
    for (var j=0; j<3; j++){
      var ring = ce('span', 'desg-snap-ring desg-echo-' + j);
      ring.setAttribute('aria-hidden', 'true');
      ring.style.borderColor = color;
      knob.appendChild(ring);
      rings.push(ring);
    }
    setTimeout(function(){
      for (var k=0; k<rings.length; k++){ if (rings[k].parentNode) rings[k].parentNode.removeChild(rings[k]); }
    }, 520);
  }
  // Fired exactly when the lever locks into a new detent — same trio as Context Gear:
  // knob recoil wobble + 3 echo rings + zero-gravity outline sparks.
  function fireLeverBurstNow(tier){
    if (reduced || tier <= 0) { clearImpact(); return; }
    if (!running || doc.hidden) return;
    wobbleKnob();
    flashSnapRings(tier);
    spawnImpact(tier);
  }

  function tick(now){
    raf = 0;
    if (!running) return;
    if (doc.hidden){ return; }
    drawFrame(now);
    if (running && !reduced && !doc.hidden) raf = requestAnimationFrame(tick);
  }
  function startLoop(){
    if (running) return;
    running = true; lastFrame = 0;
    if (reduced){ drawFrame(performance.now()); return; }
    if (!raf && !doc.hidden) raf = requestAnimationFrame(tick);
  }
  function stopLoop(){
    running = false;
    if (raf){ cancelAnimationFrame(raf); raf = 0; }
    cancelGlide();
    clearImpact();
    var oldRings = knob.querySelectorAll('.desg-snap-ring');
    for (var i=0; i<oldRings.length; i++) oldRings[i].parentNode.removeChild(oldRings[i]);
  }
  function onVisibility(){
    if (!running) return;
    if (doc.hidden){ if (raf){ cancelAnimationFrame(raf); raf = 0; } }
    else if (!reduced && !raf) raf = requestAnimationFrame(tick);
    if (!doc.hidden) kickImpact();
  }
  doc.addEventListener('visibilitychange', onVisibility);
  if (mqReduced){
    var onReduced = function(){
      reduced = mqReduced.matches;
      if (running){
        if (reduced){ if (raf){ cancelAnimationFrame(raf); raf = 0; } clearImpact(); drawFrame(performance.now()); }
        else if (!raf) raf = requestAnimationFrame(tick);
      }
    };
    if (mqReduced.addEventListener) mqReduced.addEventListener('change', onReduced);
    else if (mqReduced.addListener) mqReduced.addListener(onReduced);
  }

  /* ---------- state ---------- */
  var E = [], k = -1, N = false, L = false, identity = '', disabled = false;
  var labels = { label:'', faster:'', smarter:'', defaultLabel:'Default', none:'—' };
  var stepBtns = [];
  var dragging = false, pointerId = null, startClientX = 0, dragMoved = false, dragTarget = -1, trackLeft = 0, knobX = 0;
  var glideRaf = 0, glide = null;
  var pendingIdx = -1, pendingDefault = false, pendingUntil = 0, pendingTimer = 0;
  var autoOn = false, autoApi = false, autoLast = null, autoReady = false, autoFetchAt = 0, autoBusy = false, autoSeq = 0;
  var AUTO_API = '/dsh-effort-gear/api';

  function desgAutoActive(){ return !!(autoApi && autoOn); }
  function desgAutoLabel(){
    if (!desgAutoActive()) return '';
    var last = autoLast;
    if (last && last.effortName && last.provider && last.model && identity === (last.provider + '/' + last.model)){
      return 'Auto · ' + last.effortName;
    }
    return 'Auto';
  }
  function desgRefreshAuto(force){
    if (autoBusy) return;
    var now = performance.now ? performance.now() : Date.now();
    if (!force && now - autoFetchAt < 1200) return;
    autoFetchAt = now;
    var seq = autoSeq;
    try {
      fetch(AUTO_API + '/state', { method:'GET', credentials:'same-origin', cache:'no-store', headers:{ accept:'application/json' } })
        .then(function(r){ if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function(data){
          if (seq !== autoSeq) return;
          if (!data || data.ok !== true) throw new Error('bad state');
          autoApi = true; autoOn = data.auto === true; autoLast = data.lastChoice || null;
          updateHeader(); updatePressed();
        })
        .catch(function(){
          if (seq !== autoSeq) return;
          autoApi = false; autoOn = false; autoLast = null;
          updateHeader(); updatePressed();
        });
    } catch (err) {
      if (seq !== autoSeq) return;
      autoApi = false; autoOn = false; updateHeader(); updatePressed();
    }
  }
  function desgPostAuto(next){
    autoBusy = true;
    var seq = ++autoSeq;
    try {
      fetch(AUTO_API + '/set', {
        method:'POST', credentials:'same-origin', headers:{ 'content-type':'application/json', accept:'application/json' },
        body:JSON.stringify({ auto:!!next })
      })
        .then(function(r){ if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function(data){
          if (seq !== autoSeq) return;
          autoBusy = false;
          if (!data || data.ok !== true) throw new Error('bad state');
          autoApi = true; autoOn = data.auto === true; autoLast = data.lastChoice || autoLast;
          updateHeader(); updatePressed();
        })
        .catch(function(){
          if (seq !== autoSeq) return;
          autoBusy = false;
          desgRefreshAuto(true);
        });
    } catch (err) {
      if (seq !== autoSeq) return;
      autoBusy = false;
      desgRefreshAuto(true);
    }
  }
  function desgExitAutoForManual(){
    if (!autoOn) return;
    autoOn = false; autoLast = null;
    updateHeader(); updatePressed();
    desgPostAuto(false);
  }
  function desgToggleAuto(){
    if (!autoApi || disabled) return;
    var next = !autoOn;
    autoOn = next; if (next) autoLast = null;
    updateHeader(); updatePressed();
    desgPostAuto(next);
  }
  autoBtn.addEventListener('click', function(ev){
    ev.preventDefault(); ev.stopPropagation(); desgToggleAuto();
  });
  function clearPending(){
    pendingIdx = -1; pendingDefault = false; pendingUntil = 0;
    if (pendingTimer){ clearTimeout(pendingTimer); pendingTimer = 0; }
  }
  function markPending(idx, isDefault){
    clearPending();
    pendingIdx = idx; pendingDefault = !!isDefault;
    pendingUntil = performance.now() + 800;
    pendingTimer = setTimeout(function(){
      pendingTimer = 0; pendingIdx = -1; pendingUntil = 0;
      try { update(); } catch (err) {}
    }, 820);
  }
  var popEl = null, popObs = null, resizeObs = null;

  function spread(){ var w = track.clientWidth || 236; return Math.max(0, w - 16); }
  function posForIndex(i){
    if (i < 0 || E.length <= 1) return 0;
    return (i / (E.length - 1)) * spread();
  }
  function cancelGlide(){
    if (glideRaf){ cancelAnimationFrame(glideRaf); glideRaf = 0; }
    glide = null;
  }
  function setKnob(x){
    cancelGlide();
    knobX = clampN(x, 0, spread());
    knob.style.translate = knobX.toFixed(2) + 'px';
    if (reduced) drawFrame(performance.now());
  }
  // Context Gear v0.2.12 magnetic pull-in glide: wall-clock convex ease (far = slow, near detent = fast),
  // duration 140 + dist*0.5 clamped 150–255ms; the lever landing burst fires when the knob locks into the detent.
  function glideKnobTo(targetX, tier, pulse){
    cancelGlide();
    targetX = clampN(targetX, 0, spread());
    var fromX = knobX;
    var dist = Math.abs(targetX - fromX);
    if (reduced){
      knobX = targetX; knob.style.translate = knobX.toFixed(2) + 'px'; drawFrame(performance.now());
      if (pulse) fireLeverBurstNow(tier);
      return;
    }
    if (dist < 0.15){
      knobX = targetX; knob.style.translate = knobX.toFixed(2) + 'px';
      if (pulse) fireLeverBurstNow(tier);
      return;
    }
    glide = {
      fromX: fromX, targetX: targetX, tier: tier, pulse: !!pulse,
      startTs: performance.now(), durMs: clampN(140 + dist * 0.50, 150, 255), pulsed: false
    };
    glideRaf = requestAnimationFrame(glideStep);
  }
  function glideStep(now){
    glideRaf = 0;
    var g = glide; if (!g) return;
    var prog = clampN((now - g.startTs) / g.durMs, 0, 1);
    var eased = 0.28 * prog + 0.72 * prog * prog;
    knobX = g.fromX + (g.targetX - g.fromX) * eased;
    knob.style.translate = knobX.toFixed(2) + 'px';
    if (reduced) drawFrame(now);
    if (prog >= 1){
      glide = null;
      knobX = g.targetX;
      knob.style.translate = knobX.toFixed(2) + 'px';
      if (g.pulse && !g.pulsed){ g.pulsed = true; fireLeverBurstNow(g.tier); }
      return;
    }
    glideRaf = requestAnimationFrame(glideStep);
  }
  function snapPos(x){
    if (E.length <= 1) return 0;
    var span = spread(); if (span <= 0) return 0;
    var step = span / (E.length - 1);
    var seg = Math.floor(x / step);
    if (seg >= E.length - 1) return span;
    var f = (x - seg * step) / step;
    var le = 0.8;
    return (seg + f - le * Math.sin(TAU * f) / TAU) * step;
  }
  function nearestIndex(x){
    if (!E.length) return -1;
    if (E.length === 1) return 0;
    var span = spread(); if (span <= 0) return 0;
    return Math.max(0, Math.min(E.length - 1, Math.round(x / span * (E.length - 1))));
  }
  function updatePressed(){
    var manual = !desgAutoActive();
    for (var i=0; i<stepBtns.length; i++){
      stepBtns[i].setAttribute('aria-pressed', (manual && !N && i === k) ? 'true' : 'false');
    }
  }
  function layoutSteps(){
    var w = track.clientWidth || 236, span = Math.max(0, w - 16), n = E.length;
    for (var i=0; i<stepBtns.length; i++){
      var b = stepBtns[i];
      if (i === 0 && n > 1){ b.style.left = '0px'; b.style.right = 'auto'; b.style.transform = 'none'; }
      else if (i === n - 1 && n > 1){ b.style.left = 'auto'; b.style.right = '0px'; b.style.transform = 'none'; }
      else { var cx = 8 + (n > 1 ? i / (n - 1) * span : span / 2); b.style.left = cx + 'px'; b.style.right = 'auto'; b.style.transform = 'translateX(-50%)'; }
    }
  }
  function renderSteps(){
    stepsRow.textContent = '';
    stepBtns = [];
    if (!E.length) return;
    for (var i=0; i<E.length; i++){
      (function(idx){
        var b = ce('button', 'desg-step');
        b.type = 'button';
        b.textContent = E[idx].name || E[idx].id;
        b.title = E[idx].name || E[idx].id;
        b.addEventListener('click', function(ev){
          ev.preventDefault(); ev.stopPropagation();
          if (disabled) return;
          pickStep(idx, false);
        });
        stepsRow.appendChild(b); stepBtns.push(b);
      })(i);
    }
    layoutSteps();
  }
  function updateHeader(){
    var autoActive = desgAutoActive();
    labelEl.textContent = labels.label || '';
    fasterEl.textContent = labels.faster || '';
    smarterEl.textContent = labels.smarter || '';
    defaultBtn.textContent = labels.defaultLabel || 'Default';
    defaultBtn.hidden = !L;
    defaultBtn.setAttribute('aria-pressed', (L && N && E.length > 0 && !autoActive) ? 'true' : 'false');
    autoBtn.hidden = !autoApi;
    autoBtn.disabled = disabled;
    autoBtn.setAttribute('aria-pressed', autoActive ? 'true' : 'false');
    autoBtn.title = autoActive
      ? 'Auto 已开启：按当前提问自动选择思考强度；点击关闭，或点任意手动档位/拖动杠杆直接退出 Auto'
      : '开启 Auto：按提问复杂度自动选择思考强度（代码/数学/深入任务更高，短闲聊更低）';
    var curText = null;
    if (!dragging && (E.length > 0 || autoActive)){
      var cur;
      if (autoActive) cur = desgAutoLabel();
      else cur = E.length === 0 ? (labels.none || '—') : (N ? (labels.defaultLabel || 'Default') : (E[k] ? (E[k].name || E[k].id) : (labels.none || '—')));
      valueEl.textContent = cur;
      curText = cur;
    }
    root.toggleAttribute('data-auto', autoActive);
    try { doc.body.toggleAttribute('data-desg-auto', autoActive); } catch (err) {}
    try {
      var trig = doc.querySelector('.dsh-claude-effort-btn');
      if (trig){
        if (autoActive) trig.setAttribute('aria-label', '推理等级 Auto');
        else if (curText) trig.setAttribute('aria-label', (labels.label || '推理等级') + ' ' + curText);
      }
    } catch (err) {}
    root.toggleAttribute('data-default', !!(N && E.length > 0));
    root.toggleAttribute('data-empty', E.length === 0);
    root.toggleAttribute('data-disabled', disabled);
    root.setAttribute('data-desg-many', E.length >= 5 ? '1' : '0');
    track.setAttribute('aria-label', labels.label || '');
    track.setAttribute('aria-disabled', (disabled || E.length === 0) ? 'true' : 'false');
    if (E.length > 0){
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', String(E.length - 1));
      track.setAttribute('aria-valuenow', String(Math.max(0, k)));
      track.setAttribute('aria-valuetext', autoActive ? desgAutoLabel() : (N ? (labels.defaultLabel || 'Default') : (E[k] ? (E[k].name || E[k].id) : '')));
    } else {
      track.removeAttribute('aria-valuemin'); track.removeAttribute('aria-valuemax'); track.removeAttribute('aria-valuenow'); track.removeAttribute('aria-valuetext');
    }
  }
  function applyTier(idx, instant){
    engineSetTier(idx < 0 ? 0 : idx, !!instant, false);
  }
  function pickStep(i, fromDrag){
    if (disabled || i < 0 || i >= E.length) return;
    var wasAuto = autoOn;
    if (wasAuto){ autoOn = false; autoLast = null; }
    var changed = (i !== k) || N || wasAuto;
    k = i; N = false;
    root.removeAttribute('data-default');
    if (fromDrag) setKnob(posForIndex(k));
    else glideKnobTo(posForIndex(k), k, changed);
    if (changed) markPending(k, false);
    if (wasAuto) desgPostAuto(false);
    updateHeader(); updatePressed(); applyTier(k, !fromDrag);
    if (changed) e.onPick(E[i].id);
  }
  function pickDefault(){
    if (disabled || !L) return;
    var wasAuto = autoOn;
    if (wasAuto){ autoOn = false; autoLast = null; }
    if (N && !wasAuto) return;
    N = true; k = -1;
    glideKnobTo(0, 0, false);
    markPending(0, true);
    if (wasAuto) desgPostAuto(false);
    updateHeader(); updatePressed(); applyTier(0, false);
    e.onPick(undefined);
  }
  defaultBtn.addEventListener('click', function(ev){
    ev.preventDefault(); ev.stopPropagation(); pickDefault();
  });

  /* ---------- drag / pointer ---------- */
  function previewHeader(i){
    if (dragging && i >= 0 && E[i]) valueEl.textContent = E[i].name || E[i].id;
  }
  function onPointerMove(ev){
    if (!dragging || ev.pointerId !== pointerId) return;
    if (!dragMoved && Math.abs(ev.clientX - startClientX) >= 3) dragMoved = true;
    var raw = clampN(ev.clientX - trackLeft - 8, 0, spread());
    var ti = nearestIndex(raw), snapped = snapPos(raw);
    if (ti !== dragTarget){
      dragTarget = ti;
      applyTier(ti, false);
    }
    setKnob(snapped);
    previewHeader(dragTarget);
  }
  function finishDrag(ev, cancelled){
    if (!dragging || (ev && ev.pointerId !== undefined && ev.pointerId !== pointerId)) return;
    try { if (track.hasPointerCapture && track.hasPointerCapture(pointerId)) track.releasePointerCapture(pointerId); } catch (err) {}
    track.removeEventListener('pointermove', onPointerMove);
    doc.removeEventListener('pointerup', onPointerUp, true);
    doc.removeEventListener('pointercancel', onPointerCancel, true);
    var target = dragTarget;
    dragging = false; pointerId = null;
    root.removeAttribute('data-dragging');
    if (!cancelled && target >= 0 && target < E.length && (target !== k || N)){
      pickStep(target, false);
    } else {
      glideKnobTo(posForIndex(k), k < 0 ? 0 : k, false);
      updateHeader(); updatePressed(); applyTier(k < 0 ? 0 : k, false);
    }
    if (ev && e.onDragEnd) { try { e.onDragEnd(ev); } catch (err) {} }
  }
  function onPointerUp(ev){ finishDrag(ev, false); }
  function onPointerCancel(ev){ finishDrag(ev, true); }
  function onPointerDown(ev){
    if (disabled || !E.length || dragging) return;
    if (ev.button !== undefined && ev.button !== 0) return;
    ev.preventDefault(); ev.stopPropagation();
    measure();
    if (autoOn) desgExitAutoForManual();
    dragging = true; pointerId = ev.pointerId; startClientX = ev.clientX; dragMoved = false;
    root.setAttribute('data-dragging', '');
    trackLeft = track.getBoundingClientRect().left;
    var raw = clampN(ev.clientX - trackLeft - 8, 0, spread());
    dragTarget = nearestIndex(raw);
    setKnob(snapPos(raw));
    previewHeader(dragTarget);
    applyTier(dragTarget, false);
    try { track.setPointerCapture(ev.pointerId); } catch (err) {}
    track.addEventListener('pointermove', onPointerMove);
    doc.addEventListener('pointerup', onPointerUp, true);
    doc.addEventListener('pointercancel', onPointerCancel, true);
  }
  track.addEventListener('pointerdown', onPointerDown);

  track.addEventListener('keydown', function(ev){
    if (disabled || !E.length) return;
    var key = ev.key, next = null;
    if (key === 'ArrowLeft' || key === 'ArrowDown' || key === 'Left' || key === 'Down') next = Math.max(0, (N ? 0 : k) - 1);
    else if (key === 'ArrowRight' || key === 'ArrowUp' || key === 'Right' || key === 'Up') next = Math.min(E.length - 1, (N ? -1 : k) + 1);
    else if (key === 'Home') next = 0;
    else if (key === 'End') next = E.length - 1;
    else return;
    ev.preventDefault(); ev.stopPropagation();
    pickStep(next, false);
  });

  /* ---------- popover visibility ---------- */
  function syncOpen(){
    var open = !!(popEl && popEl.getAttribute('data-open') === 'true');
    if (open){ measure(); startLoop(); desgRefreshAuto(false); }
    else stopLoop();
  }
  function bindPop(){
    var p = root.closest ? root.closest('.dsh-claude-effort-popover') : null;
    if (p === popEl && popObs) return;
    if (popObs){ popObs.disconnect(); popObs = null; }
    popEl = p;
    if (!p){ stopLoop(); return; }
    popObs = new MutationObserver(function(){ syncOpen(); });
    popObs.observe(p, { attributes: true, attributeFilter: ['data-open'] });
    syncOpen();
  }
  function measure(){
    measureCanvas();
    measureImpact();
    layoutSteps();
    if (!dragging && !glide) setKnob(posForIndex(k));
  }
  if (window.ResizeObserver){
    resizeObs = new ResizeObserver(function(){ measure(); });
    resizeObs.observe(track);
  }

  /* ---------- public controller ---------- */
  function update(){
    var raw = null;
    try { raw = e.read(); } catch (err) { raw = null; }
    var info = raw ? x1(raw) : { steps:[], index:-1, hasDefaultChoice:false, isDefault:false, identity:'' };
    labels = {
      label: xl('effortLabel'),
      faster: xl('effortFaster'),
      smarter: xl('effortSmarter'),
      defaultLabel: b1,
      none: bS
    };
    var newSteps = info.steps || [];
    var newIdentity = info.identity || '';
    var changed = newSteps.length !== E.length || newIdentity !== identity;
    if (!changed){
      for (var i=0; i<newSteps.length; i++){
        if (!E[i] || E[i].id !== newSteps[i].id || E[i].name !== newSteps[i].name){ changed = true; break; }
      }
    }
    if (changed) clearPending();
    if (pendingIdx >= 0 && !changed){
      var pendingMatch = pendingDefault ? !!info.isDefault : (!info.isDefault && info.index === pendingIdx);
      if (pendingMatch) clearPending();
      else if (performance.now() < pendingUntil){
        return;
      }
      else clearPending();
    }
    var firstRun = (E.length === 0 && newSteps.length > 0);
    E = newSteps.slice(); k = info.index; N = info.isDefault; L = info.hasDefaultChoice; identity = newIdentity;
    disabled = !!e.disabled;
    if (changed) renderSteps();
    measure();
    var targetPos = posForIndex(k);
    if (!dragging){
      if (glide && Math.abs(glide.targetX - targetPos) < 0.6){ /* keep in-flight magnetic snap */ }
      else setKnob(targetPos);
    }
    updateHeader(); updatePressed();
    applyTier(k < 0 ? 0 : k, !dragging && !firstRun);
    if (curStyle && curStyle.dark !== isDark()) applyTier(k < 0 ? 0 : k, true);
    bindPop();
    if (!autoReady){ autoReady = true; desgRefreshAuto(true); }
    if (root.isConnected) { setTimeout(bindPop, 0); }
  }

  function dispose(){
    stopLoop();
    if (popObs){ popObs.disconnect(); popObs = null; }
    if (resizeObs){ try { resizeObs.disconnect(); } catch (err) {} resizeObs = null; }
    doc.removeEventListener('visibilitychange', onVisibility);
    doc.removeEventListener('pointerup', onPointerUp, true);
    doc.removeEventListener('pointercancel', onPointerCancel, true);
    track.removeEventListener('pointermove', onPointerMove);
    try { doc.body.removeAttribute('data-desg-auto'); } catch (err) {}
    clearImpact();
  }

  /* Fetch profile Auto state as soon as the control mounts, so the composer
     trigger shows Auto without requiring the popover to be opened first. */
  desgRefreshAuto(true);

  return {
    el: root,
    update: update,
    measure: measure,
    wake: function(){ measure(); bindPop(); syncOpen(); if (running) { lastFrame = 0; if (!reduced && !raf) raf = requestAnimationFrame(tick); } },
    isHeld: function(){ return dragging; },
    dispose: dispose
  };
}
/* EFFORT_GEAR_V1_END */
