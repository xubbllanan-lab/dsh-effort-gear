/* EFFORT_GEAR_V2 :: replacement for dsh-claude-style's effort popover slider.
   Round-dot matrix (small circles, 6 rows) clipped continuously to the LEFT of the lever
   via clip-path (zero grey gap next to the lever, atomic with knob translate).
   Dots spawn at the lever (right edge, 100% survival) and scroll continuously right -> left;
   each dot carries a fixed survival threshold T = hash(row, beltColumn): it stays alive while
   the local survival probability p(x) >= T and dies once the belt carries it far enough left.
   p(x) ramps linearly 100% at the lever -> 0% at the strip's left end, so at every frame the
   visible density is the same 0% -> 100% ramp; higher tier = faster belt; solid tier color;
   no left-flying rocket / squares / trail.
   Lever landing uses the same zero-gravity impact sparks + echo rings as Context Gear. */
function M1(e){
  /* EFFORT_GEAR_PLUGIN_REV 1.3.13 */
  var win = window;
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
  var DESG_UI_REV = '1.3.13';
  // Custom 32x32 SVG cursors with a thick black outline so the hand is clearly visible on light backgrounds.
  var DESG_CURSOR_GRAB = "url(\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2232%22%20height%3D%2232%22%20viewBox%3D%220%200%2032%2032%22%3E%3Cpath%20d%3D%22M11.5%2014.5%20L10.4%208.4%20C10.1%206.6%2012.5%206.2%2012.9%207.9%20L13.5%2011.2%20L13.3%205.6%20C13.25%203.8%2015.65%203.8%2015.7%205.6%20L15.8%2010.8%20L16.2%205.2%20C16.3%203.5%2018.6%203.7%2018.5%205.4%20L18.3%2011.2%20L19.1%207.2%20C19.45%205.6%2021.65%206.05%2021.3%207.7%20L20.4%2014.8%20L22.3%2013.2%20C23.4%2012.25%2024.8%2013.65%2023.8%2014.7%20L20.6%2018.8%20C19.1%2020.9%2017.1%2022.3%2014.2%2022.3%20C11.1%2022.3%209.0%2020.4%208.6%2017.6%20L8.1%2013.8%20C7.9%2012.2%2010.1%2012.0%2010.5%2013.5%20Z%22%20fill%3D%22%23ffffff%22%20stroke%3D%22%23000000%22%20stroke-width%3D%222.2%22%20stroke-linejoin%3D%22round%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M13.5%2011.2%20L13.7%2014.2%20M15.8%2010.8%20L15.9%2014.0%20M18.3%2011.2%20L18.0%2014.2%22%20fill%3D%22none%22%20stroke%3D%22%23000000%22%20stroke-width%3D%221.5%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E\") 16 12, grab";
  var DESG_CURSOR_GRABBING = "url(\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2232%22%20height%3D%2232%22%20viewBox%3D%220%200%2032%2032%22%3E%3Cpath%20d%3D%22M10.2%2015.2%20C9.6%2013.5%209.8%2010.8%2011.2%209.8%20C12.0%208.5%2013.2%208.0%2014.6%208.0%20L18.8%208.2%20C20.6%208.3%2021.9%209.7%2022.1%2011.4%20L22.5%2016.5%20C22.3%2020.3%2019.7%2022.8%2015.5%2022.8%20C11.8%2022.8%208.6%2020.6%207.8%2017.5%20C7.3%2015.5%207.7%2013.2%208.8%2012.6%20C9.5%2012.2%2010.2%2012.7%2010.2%2013.6%20Z%22%20fill%3D%22%23ffffff%22%20stroke%3D%22%23000000%22%20stroke-width%3D%222.2%22%20stroke-linejoin%3D%22round%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M12.4%2011.5%20L12.6%2015.6%20M15.4%2011.2%20L15.5%2015.6%20M18.4%2011.4%20L18.4%2015.6%22%20fill%3D%22none%22%20stroke%3D%22%23000000%22%20stroke-width%3D%221.5%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E\") 16 12, grabbing";
  function clearGlobalGrabbingCursor(){
    try { if (doc.documentElement) doc.documentElement.removeAttribute('data-dsh-effort-grabbing'); } catch (err) {}
  }
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('blur', clearGlobalGrabbingCursor);
  function ensureStyle(){
    var existing = doc.getElementById('dsh-effort-gear-style');
    if (existing && existing.getAttribute('data-rev') === DESG_UI_REV) return;
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    var st = doc.createElement('style');
    st.id = 'dsh-effort-gear-style';
    st.setAttribute('data-rev', DESG_UI_REV);
    st.textContent = [
      'body[data-dsh-claude-style] .dsh-claude-effort.dsh-effort-gear{gap:4px}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-head{align-items:center}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-value{opacity:1!important;transform:none!important;filter:none!important;color:var(--desg-accent,#4d6bfe)!important;font-weight:500}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-value-preview{display:none!important}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-default{margin-left:auto!important}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-ends{margin-top:0}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-track{position:relative;height:34px;margin-top:2px;touch-action:none}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-track,body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-track *{cursor:' + DESG_CURSOR_GRAB + ' !important}',
      'html[data-dsh-effort-grabbing="1"],html[data-dsh-effort-grabbing="1"] body,html[data-dsh-effort-grabbing="1"] body *{cursor:' + DESG_CURSOR_GRABBING + ' !important}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-track:before{top:50%;height:26px;margin-top:-13px;background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.08))}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-fill,body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-ticks{display:none!important}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-matrix{display:block!important;position:absolute;left:0;right:0;top:2px;height:30px;margin-top:0;border-radius:8px;overflow:hidden;background:transparent;pointer-events:none;z-index:1;clip-path:inset(0px 0px 0px 0px);will-change:clip-path}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-effort-gear-canvas{display:block;position:absolute;left:0;top:0;width:100%;height:100%}',
      'body[data-dsh-claude-style] .dsh-effort-gear .desg-impact-canvas{display:block;position:absolute;left:-24px;top:-44px;width:calc(100% + 48px);height:132px;pointer-events:none;z-index:0}',
      'body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-knob{z-index:2;left:0;width:16px;height:30px;margin-top:-15px;top:50%;border-radius:5px;background-color:var(--dsw-static-neutral-bluish-00,#fff);box-shadow:0 1px 4px rgba(20,20,19,.30),0 0 0 1px color-mix(in srgb,var(--desg-accent,#4d6bfe) 40%,transparent),0 0 10px color-mix(in srgb,var(--desg-accent,#4d6bfe) 18%,transparent)!important;will-change:translate,scale;transition:scale 120ms ease,box-shadow 160ms ease}',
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
  var defaultBtn = ce('button', 'dsh-claude-effort-default');
  defaultBtn.type = 'button';
  defaultBtn.hidden = true;
  head.appendChild(labelEl); head.appendChild(valueEl); head.appendChild(previewEl); head.appendChild(defaultBtn);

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
  // Dot belt speed ladder (px/s): lowest active tier slow -> top tier fast.
  function stripSpeedForTier(n, i){
    var t = n <= 1 ? 0 : clampN(i/(n-1), 0, 1);
    return 16 + 104 * Math.pow(t, 1.35);
  }
  // Lever landing burst — EXACT Context Gear v0.2.12 IMPACT_BURST_SPEC anchors:
  // 300K (12 sparks, 10–20px, 13–52px/s) / 600K (32, 20–36, 24–92) / 1M (64, 34–52, 35–130),
  // with the exact same 4-color spark palettes. Effort Gear has NO Auto tier (unlike Context Gear),
  // so EVERY tier including the lowest one lands with a burst: lowest tier = 300K anchor,
  // highest tier = 1M anchor, intermediate tiers linearly interpolated (3 档 -> 300K / 600K / 1M).
  var BURST_ANCHORS = [
    { count:12, distMin:10, distSpan:10, vMin:13, vMax:52, colors:[[34,197,94],[16,185,129],[5,150,105],[74,222,128]] },
    { count:32, distMin:20, distSpan:16, vMin:24, vMax:92, colors:[[6,182,212],[14,165,233],[20,184,166],[8,145,178]] },
    { count:64, distMin:34, distSpan:18, vMin:35, vMax:130, colors:[[37,99,235],[29,78,216],[59,130,246],[30,64,175]] }
  ];
  function burstSpecFor(n, i){
    if (n <= 1 || i <= 0) { var a0 = BURST_ANCHORS[0]; return { count:a0.count, distMin:a0.distMin, distSpan:a0.distSpan, vMin:a0.vMin, vMax:a0.vMax, colors:a0.colors }; }
    var u = clampN(i / (n - 1), 0, 1) * 2;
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
    return { lut:lut, color:accent, accent:accent, dark:dark, speed:stripSpeedForTier(n, idx), burst:burst };
  }

  /* ---------- round-dot matrix (6 rows, small crisp circles, strictly left of the lever) ---------- */
  var ctx = canvas.getContext ? canvas.getContext('2d') : null;
  var TAU = Math.PI * 2;
  function dragDetentIndex(clientX, trackLeft, trackWidth, maxIdx){
    if (maxIdx <= 0) return 0;
    var sp = Math.max(1, trackWidth - 16);
    var rel = clientX - trackLeft - 8;
    if (rel <= 0) return 0;
    if (rel >= sp) return maxIdx;
    return Math.max(0, Math.min(maxIdx, Math.round(rel / sp * maxIdx)));
  }
  var COL_STEP = 5.5, ROW_STEP = 4.0, CELL = 3.1, DOT_R = 1.55, ROWS = 6;
  var cssW = 0, cssH = 0, lastDpr = 0, startX = 1.55, startY = 3.5, cols = 47, blocks = [];
  var curStyle = null, prevStyle = null, activeTier = 0, fadeStart = -1e9, lastDrawSig = '';
  var lastFrame = 0;
  var scrollPx = 0, scrollLast = 0;
  var raf = 0, running = false;
  var dotMask = null, dotMaskW = 0, dotMaskH = 0;
  var mqReduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduced = !!(mqReduced && mqReduced.matches);

  // Pure strip math (unit-tested by extracting these exact function bodies from this file):
  // Local survival probability at horizontal position x ramps linearly from 0 at leftCx to 1 at rightCx (lever left edge).
  function stripDotProb(x, leftCx, rightCx){
    var span = rightCx - leftCx;
    if (span <= 0) return x >= rightCx ? 1 : 0;
    return clampN((x - leftCx) / span, 0, 1);
  }
  // Each dot owns a fixed survival threshold T = hash01(row, beltColumn) in [0,1).
  // A dot at position x survives iff T < p(x): p=1 (at the lever) every dot survives = 100% spawn rate;
  // as the dot scrolls left and p(x) drops, dots with T >= p(x) die off. At any instant the surviving
  // fraction at position x is exactly p(x), giving the 0% (left) -> 100% (right) survival ramp.
  // Pure spatial in dot identity: the result never flips while the dot keeps the same belt column.
  function stripCellOn(r, c, p){
    if (p <= 0) return false;
    if (p >= 1) return true;
    var x = (Math.imul(r + 1, 374761393) + Math.imul(c + 1, 668265263) + Math.imul(132, 2147483647)) | 0;
    x = Math.imul(x ^ (x >>> 13), 1274126177);
    x ^= x >>> 16;
    return ((x >>> 0) / 4294967296) < p;
  }
  // Right edge of the visible strip (track-local px, identical to knob left edge; full track when native Default hides knob).
  function stripClipRight(knobX, cssW, isDefault){
    var w = Math.max(0, cssW);
    if (isDefault) return w;
    return clampN(knobX, 0, w);
  }

  function measureCanvas(){
    if (!ctx) return;
    var w = matrix.clientWidth || 236;
    var h = matrix.clientHeight || 30;
    // Force at least 2x backing store so the Ø3.1px dots stay visibly ROUND on 1x displays.
    var dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    syncStripClip();
    if (w === cssW && h === cssH && dpr === lastDpr && blocks.length) return;
    cssW = w; cssH = h; lastDpr = dpr; lastDrawSig = '';
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var rowSpan = (ROWS - 1) * ROW_STEP + CELL;
    startY = Math.max(0, (h - rowSpan) / 2);
    cols = Math.max(4, Math.floor((w - CELL) / COL_STEP) + 1);
    var totalW = (cols - 1) * COL_STEP + CELL;
    startX = Math.max(0, (w - totalW) / 2);
    blocks = [];
    for (var r=0; r<ROWS; r++){
      for (var c=0; c<cols; c++){
        blocks.push({ r:r, c:c, x:startX + c*COL_STEP, y:startY + r*ROW_STEP });
      }
    }
    syncStripClip();
  }

  // Single source of truth for strip clipping: right edge of visible dots == exact knob left edge
  // (same formula as knob.style.translate, called atomically wherever knobX changes -> zero grey seam, zero 1-frame lag).
  function syncStripClip(){
    if (!matrix || !cssW) return stripClipRight(knobX, cssW || matrix.clientWidth || 0, N);
    var cr = stripClipRight(knobX, cssW, N);
    var clipCss = 'inset(0px ' + Math.max(0, cssW - cr).toFixed(2) + 'px 0px 0px)';
    if (matrix.style.clipPath !== clipCss) matrix.style.clipPath = clipCss;
    return cr;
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
    if (instant || !old || (old && old.dark !== next.dark)) { prevStyle = null; fadeStart = -1e9; }
    else fadeStart = performance.now();
    lastDrawSig = '';
    root.style.setProperty('--desg-accent', rgbS(next.accent));
    drawFrame(performance.now());
  }

  function drawFrame(now){
    if (!ctx || !cssW) return;
    if (curStyle && curStyle.dark !== isDark()){
      curStyle = styleForTier(activeTier, isDark()); prevStyle = null; fadeStart = -1e9;
      root.style.setProperty('--desg-accent', rgbS(curStyle.accent));
    }
    if (!curStyle) { curStyle = styleForTier(activeTier, isDark()); root.style.setProperty('--desg-accent', rgbS(curStyle.accent)); }
    var clipRight = syncStripClip();
    // Tier change transition (320ms smoothstep): color blends old->new AND belt speed eases old->new,
    // so switching detents never snaps the dot motion or color; position stays continuous (scrollPx is integrated).
    var STRIP_TRANSITION_MS = 320;
    var fadeP = reduced ? 1 : clampN((now - fadeStart) / STRIP_TRANSITION_MS, 0, 1);
    var fadeE = fadeP * fadeP * (3 - 2 * fadeP);
    var toSt = curStyle, fromSt = (fadeP < 1 && prevStyle) ? prevStyle : null;
    if (fadeP >= 1) prevStyle = null;
    var colCss = fromSt ? rgbS(mixC(fromSt.color, toSt.color, fadeE)) : rgbS(toSt.color);
    // Survival-belt clock: scroll from right (lever) to left at the current tier's px/s speed.
    // The speed itself eases from the previous tier's speed to the new tier's speed over the transition window.
    // Reduced-motion: belt is frozen (static spatial survival frame); no scrolling or transitions.
    var scrollSpeed = fromSt ? (fromSt.speed + (toSt.speed - fromSt.speed) * fadeE) : toSt.speed;
    if (reduced){ scrollLast = 0; }
    else {
      if (scrollLast > 0) scrollPx += clampN((now - scrollLast) / 1000, 0, 0.05) * scrollSpeed;
      scrollLast = now;
      if (scrollPx > 1e6) scrollPx -= 1e6;
    }
    if (reduced){
      var sig = String(k) + ':' + String(N) + '|' + cssW + 'x' + cssH + '|' + clipRight.toFixed(2) + '|' + colCss;
      if (sig === lastDrawSig) return;
      lastDrawSig = sig;
    }
    ctx.clearRect(0, 0, cssW, cssH);
    // Visible-dot occupancy mask (same transparency rule as Context Gear: impact sparks never draw on visible dot pixels).
    var mw = Math.max(1, Math.ceil(cssW)), mh = Math.max(1, Math.ceil(cssH));
    if (!dotMask || dotMask.length !== mw * mh) { dotMask = new Uint8Array(mw * mh); dotMaskW = mw; dotMaskH = mh; }
    else dotMask.fill(0);
    // Strip is clipped continuously by CSS clip-path right at clipRight (the lever's left edge).
    // Dots intersecting [0, clipRight) are drawn; clip-path cuts cleanly at clipRight underneath the opaque knob (zero grey seam).
    if (clipRight < 0.5) { ctx.globalAlpha = 1; return; }
    // Survival probability p ramps linearly from 0% at track-left first column center to 100% at the lever left edge (lastCx = clipRight).
    var firstCx = startX + CELL / 2, lastCx = clipRight;
    var dots = [];
    // Infinite belt grid anchored to matrix coordinates, scrolling left by scrollPx:
    // dot x = startX + k*COL_STEP - scrollPx. New columns enter from the right, so dots are born at the
    // lever edge at p=1 (100% survival) and then drift left while their survival probability drops to 0.
    var kMin = Math.floor((scrollPx - startX - DOT_R) / COL_STEP);
    var kMax = Math.ceil((scrollPx + cssW + DOT_R - startX) / COL_STEP);
    for (var r=0; r<ROWS; r++){
      var cy = startY + r*ROW_STEP + CELL / 2;
      for (var k=kMin; k<=kMax; k++){
        var bx = startX + k*COL_STEP - scrollPx;
        var bcx = bx + CELL / 2;
        if (bcx - DOT_R >= clipRight) continue;
        if (bcx + DOT_R <= 0) continue;
        var p = stripDotProb(bcx, firstCx, lastCx);
        // Fixed per-dot survival threshold T=hash(row,k): alive while p(x) > T; dies as the belt carries it left.
        if (!stripCellOn(r, k, p)) continue;
        dots.push(bcx, cy);
      }
    }
    var reach = DOT_R + 0.9, reach2 = reach * reach;
    ctx.globalAlpha = 1;
    ctx.fillStyle = colCss;
    for (var di=0; di<dots.length; di+=2){
      var dx0 = dots[di], dy0 = dots[di+1];
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(dx0, dy0, DOT_R, 0, TAU);
      ctx.fill();
      var mx0 = Math.max(0, Math.floor(dx0 - reach)), mx1 = Math.min(mw - 1, Math.ceil(dx0 + reach) - 1);
      var my0 = Math.max(0, Math.floor(dy0 - reach)), my1 = Math.min(mh - 1, Math.ceil(dy0 + reach) - 1);
      for (var my = my0; my <= my1; my++){
        var mdy = (my + 0.5) - dy0, mrow = my * mw;
        for (var mx = mx0; mx <= mx1; mx++){
          if ((mx + 0.5) >= clipRight) continue;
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
      // Spark coords are impact-canvas local (track-local + PAD); the matrix mask is matrix-local,
      // so subtract the canvas padding before sampling the 3x3 mask block (same as Context Gear).
      var hxI = Math.round(s.x - 1.5), oyI = Math.round(s.y - 1.5);
      if (dotMask && dotMaskW){
        var lx0 = hxI - IMPACT_PAD_X, ly0 = oyI - IMPACT_PAD_TOP, onDot = false;
        for (var dyM = 0; dyM < 3 && !onDot; dyM += 1){
          var yy = ly0 + dyM;
          if (yy < 0 || yy >= dotMaskH) continue;
          var rowOff = yy * dotMaskW;
          for (var dxM = 0; dxM < 3; dxM += 1){
            var xx = lx0 + dxM;
            if (xx < 0 || xx >= dotMaskW) continue;
            if (dotMask[rowOff + xx] === 1){ onDot = true; break; }
          }
        }
        if (onDot) continue;
      }
      iCtx.globalAlpha = alpha;
      iCtx.fillStyle = rgbS(s.rgb);
      iCtx.beginPath();
      iCtx.arc(hxI + 1.5, oyI + 1.5, IMPACT_DOT_R, 0, TAU);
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
    if (tier < 0 || reduced){ clearImpact(); return; }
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
    if (reduced) { clearImpact(); return; }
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
    running = true; lastFrame = 0; lastDrawSig = '';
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
  var dragging = false, pointerId = null, dragMoved = false, dragTarget = -1, dragState = null, downOnKnob = false, trackLeft = 0, knobX = 0;
  var glideRaf = 0, glide = null;
  var pendingIdx = -1, pendingDefault = false, pendingUntil = 0, pendingTimer = 0;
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
  var popEl = null, popObs = null, resizeObs = null, popOpen = false;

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
    knob.style.translate = knobX.toFixed(2) + 'px'; syncStripClip();
    if (reduced) drawFrame(performance.now());
  }
  // Context Gear v0.2.12 magnetic pull-in glide: wall-clock convex ease (far = slow, near detent = fast),
  // duration 140 + dist*0.5 clamped 150–255ms; the lever landing burst fires when the knob locks into the detent.
  function glideKnobTo(targetX, tier, pulse){
    targetX = clampN(targetX, 0, spread());
    if (glide && Math.abs(glide.targetX - targetX) < 0.15) return;
    cancelGlide();
    var fromX = knobX;
    var dist = Math.abs(targetX - fromX);
    if (reduced){
      knobX = targetX; knob.style.translate = knobX.toFixed(2) + 'px'; syncStripClip(); drawFrame(performance.now());
      if (pulse) fireLeverBurstNow(tier);
      return;
    }
    if (dist < 0.15){
      knobX = targetX; knob.style.translate = knobX.toFixed(2) + 'px'; syncStripClip();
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
    knob.style.translate = knobX.toFixed(2) + 'px'; syncStripClip();
    if (reduced) drawFrame(now);
    if (prog >= 1){
      glide = null;
      knobX = g.targetX;
      knob.style.translate = knobX.toFixed(2) + 'px'; syncStripClip();
      if (g.pulse && !g.pulsed){ g.pulsed = true; fireLeverBurstNow(g.tier); }
      return;
    }
    glideRaf = requestAnimationFrame(glideStep);
  }

  function nearestIndex(x){
    if (!E.length) return -1;
    if (E.length === 1) return 0;
    var span = spread(); if (span <= 0) return 0;
    return Math.max(0, Math.min(E.length - 1, Math.round(x / span * (E.length - 1))));
  }
  function updatePressed(){
    for (var i=0; i<stepBtns.length; i++){
      stepBtns[i].setAttribute('aria-pressed', (!N && i === k) ? 'true' : 'false');
    }
  }
  function layoutSteps(){
    var w = track.clientWidth || 236, n = E.length;
    for (var i=0; i<stepBtns.length; i++){
      var b = stepBtns[i];
      // Center every step label on its exact lever detent center (knob left + half knob width = posForIndex(i) + 8).
      var cx = n > 1 ? posForIndex(i) + 8 : w / 2;
      b.style.left = cx.toFixed(2) + 'px'; b.style.right = 'auto'; b.style.transform = 'translateX(-50%)';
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
    labelEl.textContent = labels.label || '';
    fasterEl.textContent = labels.faster || '';
    smarterEl.textContent = labels.smarter || '';
    defaultBtn.textContent = labels.defaultLabel || 'Default';
    defaultBtn.hidden = !L;
    defaultBtn.setAttribute('aria-pressed', (L && N && E.length > 0) ? 'true' : 'false');
    var curText = null;
    if (!dragging && E.length > 0){
      var cur = E.length === 0 ? (labels.none || '—') : (N ? (labels.defaultLabel || 'Default') : (E[k] ? (E[k].name || E[k].id) : (labels.none || '—')));
      valueEl.textContent = cur;
      curText = cur;
    }
    try {
      var trig = doc.querySelector('.dsh-claude-effort-btn');
      if (trig && curText) trig.setAttribute('aria-label', (labels.label || '推理等级') + ' ' + curText);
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
      track.setAttribute('aria-valuetext', N ? (labels.defaultLabel || 'Default') : (E[k] ? (E[k].name || E[k].id) : ''));
    } else {
      track.removeAttribute('aria-valuemin'); track.removeAttribute('aria-valuemax'); track.removeAttribute('aria-valuenow'); track.removeAttribute('aria-valuetext');
    }
  }
  function applyTier(idx, instant){
    engineSetTier(idx < 0 ? 0 : idx, !!instant, false);
  }
  function pickStep(i, fromDrag){
    if (disabled || i < 0 || i >= E.length) return;
    var changed = (i !== k) || N;
    k = i; N = false;
    root.removeAttribute('data-default');
    if (fromDrag) setKnob(posForIndex(k));
    else glideKnobTo(posForIndex(k), k, changed);
    if (changed) markPending(k, false);
    updateHeader(); updatePressed(); applyTier(k, false);
    if (changed) e.onPick(E[i].id);
  }
  function pickDefault(){
    if (disabled || !L) return;
    if (N) return;
    N = true; k = -1;
    glideKnobTo(0, 0, false);
    markPending(0, true);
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
  function dragIndexAt(clientX){
    var rect = track.getBoundingClientRect();
    trackLeft = rect.left;
    return dragDetentIndex(clientX, trackLeft, rect.width || track.clientWidth || 236, E.length - 1);
  }
  function onPointerMove(ev){
    if (!dragging || ev.pointerId !== pointerId || !dragState) return;
    var prevIdx = dragState.idx;
    var next = dragIndexAt(ev.clientX);
    if (Math.abs(ev.clientX - dragState.startX) >= 5 || next !== prevIdx) dragState.moved = true;
    dragState.idx = next;
    dragMoved = dragState.moved;
    dragTarget = next;
    if (next !== prevIdx){
      applyTier(next, false);
      previewHeader(next);
      glideKnobTo(posForIndex(next), next, true);
    }
  }
  function finishDrag(ev, cancelled){
    if (!dragging || (ev && ev.pointerId !== undefined && ev.pointerId !== pointerId)) return;
    try { if (track.hasPointerCapture && track.hasPointerCapture(pointerId)) track.releasePointerCapture(pointerId); } catch (err) {}
    track.removeEventListener('pointermove', onPointerMove);
    doc.removeEventListener('pointerup', onPointerUp, true);
    doc.removeEventListener('pointercancel', onPointerCancel, true);
    var st = dragState;
    var target = st ? st.idx : (k >= 0 ? k : 0);
    if (!cancelled && ev && ev.type === 'pointerup' && typeof ev.clientX === 'number' && isFinite(ev.clientX)) target = dragIndexAt(ev.clientX);
    dragging = false; pointerId = null; dragState = null;
    root.removeAttribute('data-dragging');
    clearGlobalGrabbingCursor();
    if (!cancelled && target >= 0 && target < E.length){
      if (target !== k || N){
        pickStep(target, false);
      } else {
        glideKnobTo(posForIndex(target), target, false);
        updateHeader(); updatePressed(); applyTier(target, false);
      }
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
    trackLeft = track.getBoundingClientRect().left;
    downOnKnob = !!(ev.target && ev.target.closest && ev.target.closest('.dsh-claude-effort-knob'));
    var baseIdx = (k >= 0 && k < E.length) ? k : 0;
    dragging = true; pointerId = ev.pointerId; dragMoved = false; dragTarget = baseIdx;
    dragState = { startX: ev.clientX, idx: baseIdx, moved: false };
    root.setAttribute('data-dragging', '');
    try { doc.documentElement.setAttribute('data-dsh-effort-grabbing', '1'); } catch (err) {}
    glideKnobTo(posForIndex(baseIdx), baseIdx, false);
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
  // Context Gear hover-parity: the instant the popover opens (hover on the bottom-bar effort button),
  // the lever bursts sparks — same trio as a detent landing (recoil + echo rings + zero-gravity sparks).
  function syncOpen(){
    var open = !!(popEl && popEl.getAttribute('data-open') === 'true');
    var wasOpen = popOpen;
    popOpen = open;
    if (open){
      measure();
      startLoop();
      if (!wasOpen && !reduced) fireLeverBurstNow(k < 0 ? 0 : k);
    } else stopLoop();
  }
  function bindPop(){
    var p = root.closest ? root.closest('.dsh-claude-effort-popover') : null;
    if (p === popEl && popObs) return;
    if (popObs){ popObs.disconnect(); popObs = null; }
    if (p !== popEl) popOpen = false;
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
    applyTier(dragging && dragTarget >= 0 ? dragTarget : (k < 0 ? 0 : k), firstRun);
    if (curStyle && curStyle.dark !== isDark()) applyTier(k < 0 ? 0 : k, true);
    drawFrame(performance.now());
    bindPop();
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
    clearImpact();
  }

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
