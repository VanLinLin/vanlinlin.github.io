/* Interactive Paired LIBERO-CF Rollout Explorer — Live ||ΔK|| Heatmaps & Synchronized 2D Redirection */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function svgEl(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, String(attrs[k])); });
    if (parent) parent.appendChild(n);
    return n;
  }

  function outcomeBadge(outcome) {
    if (outcome === 'target') return '<span class="badge badge-success">Target (Success)</span>';
    if (outcome === 'nopick') return '<span class="badge badge-warn">No Pick / Stall</span>';
    return '<span class="badge badge-fail">Prior Distractor</span>';
  }

  function mount(containerId, rolloutData) {
    var root = document.getElementById(containerId);
    if (!root || !rolloutData || !rolloutData.selected || !rolloutData.selected.length) return;

    var episodes = rolloutData.selected;
    var curEpIdx = 0;
    var showHeatmap = true;
    var progress = 1.0; /* Static/reduced-motion starts at final frame showing full trajectory */
    var playing = false;
    var userInteracted = false;
    var autoPlayedOnce = false;
    var rafId = null;
    var lastTs = 0;

    root.innerHTML =
      '<div id="re-banner" class="pool-banner is-selected">' +
        '<strong>Qualitative redirection highlights</strong> &mdash; paired closed-loop episodes from the frozen &pi;<sub>0.5</sub> native engine (exact identical start state, live dual-camera <code>||&Delta;K||</code> recomputed every 5 steps, no approximation). Not typical across all tasks; see the benchmarks below (Tables 2&ndash;6) for full 40-task quantitative results.' +
      '</div>' +
      '<div class="rollout-layout">' +
        '<div id="re-ep-list" class="ep-list" role="listbox" aria-label="Qualitative highlight episodes"></div>' +
        '<div class="rollout-viewer">' +
          '<div class="card-head" style="margin-bottom:10px;">' +
            '<div>' +
              '<h3 id="re-ep-title" class="card-title"></h3>' +
              '<p id="re-ep-prompt" class="card-sub"></p>' +
            '</div>' +
            '<span class="badge badge-neutral">Exact Paired Start &middot; Live ||&Delta;K||</span>' +
          '</div>' +
          '<div class="hm-toolbar">' +
            '<label class="hm-toggle-label" for="re-hm-toggle">' +
              '<input type="checkbox" id="re-hm-toggle" checked>' +
              '<span class="hm-switch" aria-hidden="true"></span>' +
              '<span>Show <code>||&Delta;K||</code> Heatmap</span>' +
            '</label>' +
            '<div id="re-cb-wrap" class="hm-colorbar-wrap" aria-label="Shared inferno heatmap colorscale">' +
              '<span class="hm-cb-title">Shared <code>||&Delta;K||</code>:</span>' +
              '<span class="hm-cb-tick">0</span>' +
              '<span class="hm-colorbar-bar" aria-hidden="true"></span>' +
              '<span id="re-vmax-lbl" class="hm-cb-tick"></span>' +
              '<span class="hm-cb-note">(inferno, p99.5, quadratic &alpha;)</span>' +
            '</div>' +
          '</div>' +
          '<div class="rollout-frames-grid">' +
            '<div class="frame-box">' +
              '<div class="frame-box-head"><span id="re-none-head"></span><span id="re-none-badge"></span></div>' +
              '<div class="frame-viewport" role="img" aria-label="Unsteered rollout frame with optional live ||ΔK|| heatmap">' +
                '<div id="re-none-rgb" class="frame-layer is-rgb"></div>' +
                '<div id="re-none-hm" class="frame-layer is-hm"></div>' +
                '<div id="re-none-tele" class="frame-telemetry"></div>' +
              '</div>' +
            '</div>' +
            '<div class="frame-box">' +
              '<div class="frame-box-head"><span id="re-ours-head"></span><span id="re-ours-badge"></span></div>' +
              '<div class="frame-viewport" role="img" aria-label="WriteBack rollout frame with optional live ||ΔK|| heatmap">' +
                '<div id="re-ours-rgb" class="frame-layer is-rgb"></div>' +
                '<div id="re-ours-hm" class="frame-layer is-hm"></div>' +
                '<div id="re-ours-tele" class="frame-telemetry is-ours"></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="rollout-bottom-grid">' +
            '<div class="traj-box">' +
              '<div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;color:var(--text);">Synchronized Top-Down End-Effector Trajectory (<em>x, y</em>)</div>' +
              '<div id="re-traj-svg"></div>' +
            '</div>' +
            '<div>' +
              '<div class="demo-legend" style="border-top:none;padding-top:0;flex-direction:column;align-items:flex-start;gap:7px;">' +
                '<span class="legend-item"><span class="legend-swatch" style="background:var(--gray-bar);"></span><span>Dashed gray: Unsteered path (<span id="re-none-steps"></span> steps*)</span></span>' +
                '<span class="legend-item"><span class="legend-swatch" style="background:var(--accent);"></span><span>Solid orange: WriteBack path (<span id="re-ours-steps"></span> steps*)</span></span>' +
                '<span class="legend-item"><span class="legend-swatch" style="background:#059669;border-radius:50%;"></span><span>Green circle: Named target (<span id="re-target-lbl"></span>)</span></span>' +
                '<span class="legend-item"><span class="legend-swatch" style="background:#dc2626;border-radius:50%;"></span><span>Red cross: Prior distractor (<span id="re-prior-lbl"></span>)</span></span>' +
                '<span class="legend-item"><span class="legend-swatch" style="background:#2563eb;border-radius:50%;"></span><span>Blue square: Goal zone (<span id="re-goal-lbl"></span>)</span></span>' +
              '</div>' +
              '<p class="table-note" style="margin-top:10px;">* Per-episode closed-loop trajectories, step counts, and live <code>||&Delta;K||</code> telemetry from frozen &pi;<sub>0.5</sub> native-engine rollouts (same shared inferno scale on both panels); qualitative highlights only&mdash;see Tables 2&ndash;6 for full 40-task benchmarks.</p>' +
            '</div>' +
          '</div>' +
          '<div class="rollout-controls">' +
            '<button type="button" class="btn btn-sm" id="re-play">Play</button>' +
            '<button type="button" class="btn btn-sm" id="re-replay">&#x21BB; Replay</button>' +
            '<input type="range" id="re-slider" class="rollout-slider" min="0" max="100" value="100" aria-label="Rollout time progress">' +
            '<span id="re-step-lbl" class="demo-time"></span>' +
          '</div>' +
        '</div>' +
      '</div>';

    var listEl = root.querySelector('#re-ep-list');
    var titleEl = root.querySelector('#re-ep-title');
    var promptEl = root.querySelector('#re-ep-prompt');
    var hmToggle = root.querySelector('#re-hm-toggle');
    var cbWrap = root.querySelector('#re-cb-wrap');
    var vmaxLbl = root.querySelector('#re-vmax-lbl');
    var noneHead = root.querySelector('#re-none-head');
    var oursHead = root.querySelector('#re-ours-head');
    var noneBadge = root.querySelector('#re-none-badge');
    var oursBadge = root.querySelector('#re-ours-badge');
    var noneRgb = root.querySelector('#re-none-rgb');
    var noneHm = root.querySelector('#re-none-hm');
    var oursRgb = root.querySelector('#re-ours-rgb');
    var oursHm = root.querySelector('#re-ours-hm');
    var noneTele = root.querySelector('#re-none-tele');
    var oursTele = root.querySelector('#re-ours-tele');
    var trajWrap = root.querySelector('#re-traj-svg');
    var noneStepsEl = root.querySelector('#re-none-steps');
    var oursStepsEl = root.querySelector('#re-ours-steps');
    var targetLbl = root.querySelector('#re-target-lbl');
    var priorLbl = root.querySelector('#re-prior-lbl');
    var goalLbl = root.querySelector('#re-goal-lbl');
    var playBtn = root.querySelector('#re-play');
    var replayBtn = root.querySelector('#re-replay');
    var slider = root.querySelector('#re-slider');
    var stepLbl = root.querySelector('#re-step-lbl');

    function stopPlay() {
      playing = false;
      playBtn.textContent = 'Play';
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function startPlay(fromZero) {
      if (fromZero || progress >= 0.999) progress = 0;
      playing = true;
      playBtn.textContent = 'Pause';
      lastTs = performance.now();
      var durationMs = 6000;

      function tick(now) {
        if (!playing) return;
        var dt = Math.max(0, now - lastTs);
        lastTs = now;
        progress = Math.max(0, Math.min(1.0, progress + dt / durationMs));
        renderFrameAndTraj();
        if (progress < 1.0) {
          rafId = requestAnimationFrame(tick);
        } else {
          stopPlay();
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    function applyHeatmapVisibility() {
      noneHm.style.opacity = showHeatmap ? '1' : '0';
      oursHm.style.opacity = showHeatmap ? '1' : '0';
      cbWrap.classList.toggle('is-muted', !showHeatmap);
      noneHead.innerHTML = showHeatmap
        ? 'Unsteered (&pi;<sub>0.5</sub>) + Natural ||&Delta;K||'
        : 'Unsteered (&pi;<sub>0.5</sub>)';
      oursHead.innerHTML = showHeatmap
        ? 'WriteBack (<em>r</em> = 0.45) + Live ||&Delta;K||'
        : 'WriteBack (<em>r</em> = 0.45)';
    }

    function renderFrameAndTraj() {
      var ep = episodes[curEpIdx];
      if (!ep) return;

      var nSlots = ep.n_slots || 24;
      var cols = ep.grid_cols || 6;
      var rows = ep.grid_rows || 4;
      var slotIdx = Math.min(nSlots - 1, Math.round(progress * (nSlots - 1)));
      var tCur = ep.slot_t ? ep.slot_t[slotIdx] : Math.round(ep.t_start + progress * (ep.t_max - ep.t_start));

      slider.value = String(Math.round(progress * 100));
      stepLbl.textContent = 't = ' + tCur + ' / ' + ep.t_max;

      /* 2D Sprite Grid Position (cols x rows) */
      var col = slotIdx % cols;
      var row = Math.floor(slotIdx / cols);
      var posX = cols > 1 ? (col / (cols - 1)) * 100 : 0;
      var posY = rows > 1 ? (row / (rows - 1)) * 100 : 0;
      var bgPos = posX.toFixed(4) + '% ' + posY.toFixed(4) + '%';
      var bgSize = (cols * 100) + '% ' + (rows * 100) + '%';

      [noneRgb, noneHm, oursRgb, oursHm].forEach(function (el) {
        el.style.backgroundSize = bgSize;
        el.style.backgroundPosition = bgPos;
      });

      /* Live per-frame telemetry pill */
      var nt = ep.none_slot_t[slotIdx];
      var nmk = ep.none_slot_mk[slotIdx];
      var ot = ep.ours_slot_t[slotIdx];
      var omk = ep.ours_slot_mk[slotIdx];
      var osk = ep.ours_slot_sk[slotIdx];
      noneTele.textContent = showHeatmap
        ? 't=' + nt + ' · m=' + nmk.toFixed(3) + ' · s=1.0\u00d7'
        : 't=' + nt;
      oursTele.textContent = showHeatmap
        ? 't=' + ot + ' · m=' + omk.toFixed(3) + ' · s=' + osk.toFixed(1) + '\u00d7'
        : 't=' + ot;

      /* Inline SVG Top-Down (x, y) Trajectory synchronized to shared tCur */
      trajWrap.innerHTML = '';
      var ptsAll = [].concat(ep.none_xy, ep.ours_xy);
      if (ep.target_xy) ptsAll.push(ep.target_xy);
      if (ep.prior_xy) ptsAll.push(ep.prior_xy);
      if (ep.goal_xy) ptsAll.push(ep.goal_xy);

      var xs = ptsAll.map(function (p) { return p[0]; });
      var ys = ptsAll.map(function (p) { return p[1]; });
      var minX = Math.min.apply(null, xs) - 0.04;
      var maxX = Math.max.apply(null, xs) + 0.04;
      var minY = Math.min.apply(null, ys) - 0.04;
      var maxY = Math.max.apply(null, ys) + 0.04;
      var spanX = Math.max(0.15, maxX - minX);
      var spanY = Math.max(0.15, maxY - minY);

      var W = 340, H = 220, pad = 26;
      function mapX(x) { return pad + ((x - minX) / spanX) * (W - 2 * pad); }
      function mapY(y) { return H - pad - ((y - minY) / spanY) * (H - 2 * pad); }

      var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'End-effector 2D trajectory' }, trajWrap);
      svgEl('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 6, fill: 'var(--bg-alt)', stroke: 'var(--border)' }, svg);

      /* Goal zone */
      if (ep.goal_xy) {
        var gx = mapX(ep.goal_xy[0]), gy = mapY(ep.goal_xy[1]);
        svgEl('rect', { x: gx - 7, y: gy - 7, width: 14, height: 14, rx: 2, fill: '#2563eb', opacity: '0.88' }, svg);
        var gt = svgEl('text', { x: gx, y: gy - 11, 'text-anchor': 'middle', fill: '#2563eb', 'font-size': '10', 'font-weight': '700' }, svg);
        gt.textContent = ep.goal_label || 'goal';
      }

      /* Prior distractor */
      if (ep.prior_xy) {
        var px = mapX(ep.prior_xy[0]), py = mapY(ep.prior_xy[1]);
        svgEl('line', { x1: px - 6, y1: py - 6, x2: px + 6, y2: py + 6, stroke: '#dc2626', 'stroke-width': '2.5' }, svg);
        svgEl('line', { x1: px + 6, y1: py - 6, x2: px - 6, y2: py + 6, stroke: '#dc2626', 'stroke-width': '2.5' }, svg);
        var pt = svgEl('text', { x: px, y: py + 17, 'text-anchor': 'middle', fill: '#dc2626', 'font-size': '10', 'font-weight': '700' }, svg);
        pt.textContent = 'prior';
      }

      /* Target object */
      if (ep.target_xy) {
        var tx = mapX(ep.target_xy[0]), ty = mapY(ep.target_xy[1]);
        svgEl('circle', { cx: tx, cy: ty, r: 7, fill: '#059669', stroke: '#ffffff', 'stroke-width': '1.5' }, svg);
        var tt = svgEl('text', { x: tx, y: ty - 11, 'text-anchor': 'middle', fill: '#059669', 'font-size': '10', 'font-weight': '700' }, svg);
        tt.textContent = ep.target_label || 'target';
      }

      function polyByTime(arr, ts, tLimit) {
        var k = 0;
        if (ts && ts.length === arr.length) {
          for (var i = 0; i < ts.length; i++) {
            if (ts[i] <= tLimit) k = i;
            else break;
          }
        } else {
          k = Math.max(0, Math.round(progress * (arr.length - 1)));
        }
        var out = [];
        for (var j = 0; j <= k; j++) {
          out.push(mapX(arr[j][0]).toFixed(1) + ',' + mapY(arr[j][1]).toFixed(1));
        }
        return { str: out.join(' '), tip: arr[k] };
      }

      function polyFull(arr) {
        return arr.map(function (p) { return mapX(p[0]).toFixed(1) + ',' + mapY(p[1]).toFixed(1); }).join(' ');
      }

      /* Full faint guides */
      svgEl('polyline', { points: polyFull(ep.none_xy), fill: 'none', stroke: 'var(--gray-bar)', 'stroke-width': '1.5', 'stroke-dasharray': '4,4', opacity: '0.32' }, svg);
      svgEl('polyline', { points: polyFull(ep.ours_xy), fill: 'none', stroke: 'var(--accent)', 'stroke-width': '1.8', opacity: '0.28' }, svg);

      /* Active paths synchronized to shared tCur */
      var pNone = polyByTime(ep.none_xy, ep.none_xy_t, tCur);
      var pOurs = polyByTime(ep.ours_xy, ep.ours_xy_t, tCur);
      svgEl('polyline', { points: pNone.str, fill: 'none', stroke: 'var(--gray-bar)', 'stroke-width': '2.4', 'stroke-dasharray': '5,4' }, svg);
      svgEl('polyline', { points: pOurs.str, fill: 'none', stroke: 'var(--accent)', 'stroke-width': '3.0', 'stroke-linecap': 'round' }, svg);

      /* Start point */
      svgEl('circle', { cx: mapX(ep.start_xy[0]), cy: mapY(ep.start_xy[1]), r: 4.5, fill: 'var(--text)' }, svg);
      /* Current gripper tips */
      svgEl('circle', { cx: mapX(pNone.tip[0]), cy: mapY(pNone.tip[1]), r: 5, fill: 'var(--gray-bar)', stroke: '#ffffff', 'stroke-width': '1.5' }, svg);
      svgEl('circle', { cx: mapX(pOurs.tip[0]), cy: mapY(pOurs.tip[1]), r: 5.5, fill: 'var(--accent)', stroke: '#ffffff', 'stroke-width': '1.5' }, svg);
    }

    function selectEpisode(idx, autoPlay) {
      stopPlay();
      curEpIdx = idx;
      var ep = episodes[idx];
      if (!ep) return;

      Array.prototype.slice.call(listEl.children).forEach(function (c, i) {
        c.classList.toggle('active', i === idx);
        c.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      });

      titleEl.textContent = ep.title;
      promptEl.innerHTML = '<strong>Prompt:</strong> \u201c' + ep.prompt + '\u201d &nbsp;&middot;&nbsp; <strong>Neutral:</strong> \u201c' + ep.neutral + '\u201d';
      vmaxLbl.textContent = ep.vmax.toFixed(1);
      noneBadge.innerHTML = outcomeBadge(ep.none_outcome);
      oursBadge.innerHTML = outcomeBadge(ep.ours_outcome);
      noneStepsEl.textContent = String(ep.none_steps);
      oursStepsEl.textContent = String(ep.ours_steps);
      targetLbl.textContent = ep.target_label;
      priorLbl.textContent = ep.prior_label;
      goalLbl.textContent = ep.goal_label;

      /* Pre-bind both RGB & Heatmap sprite URLs so toggling is instant with zero flicker */
      noneRgb.style.backgroundImage = 'url("' + ep.none_rgb_strip + '")';
      noneHm.style.backgroundImage = 'url("' + ep.none_hm_strip + '")';
      oursRgb.style.backgroundImage = 'url("' + ep.ours_rgb_strip + '")';
      oursHm.style.backgroundImage = 'url("' + ep.ours_hm_strip + '")';

      applyHeatmapVisibility();

      if (autoPlay && !REDUCED_MOTION) {
        progress = 0;
        renderFrameAndTraj();
        startPlay(true);
      } else {
        progress = 1.0;
        renderFrameAndTraj();
      }
    }

    /* Render episode selector list */
    listEl.innerHTML = '';
    episodes.forEach(function (ep, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ep-card' + (idx === 0 ? ' active' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      btn.innerHTML =
        '<div class="ep-card-title">' + ep.title + '</div>' +
        '<div class="ep-card-sub">"' + ep.prompt + '"</div>' +
        '<div class="ep-card-meta">' +
          '<span class="badge badge-neutral">' + ep.suite_label + '</span>' +
          '<span class="badge badge-success">Flipped to Target</span>' +
          '<span class="badge badge-neutral">' + ep.none_steps + ' &rarr; ' + ep.ours_steps + ' steps*</span>' +
        '</div>';
      btn.addEventListener('click', function () {
        userInteracted = true;
        selectEpisode(idx, true);
      });
      listEl.appendChild(btn);
    });

    hmToggle.addEventListener('change', function () {
      userInteracted = true;
      showHeatmap = hmToggle.checked;
      applyHeatmapVisibility();
      renderFrameAndTraj();
    });

    playBtn.addEventListener('click', function () {
      userInteracted = true;
      if (playing) stopPlay();
      else startPlay(false);
    });

    replayBtn.addEventListener('click', function () {
      userInteracted = true;
      startPlay(true);
    });

    slider.addEventListener('input', function () {
      userInteracted = true;
      stopPlay();
      progress = parseFloat(slider.value) / 100;
      renderFrameAndTraj();
    });

    selectEpisode(0, false);

    /* Auto-play once when scrolled into view (disabled under prefers-reduced-motion or after manual interaction) */
    if (!REDUCED_MOTION && typeof IntersectionObserver !== 'undefined') {
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !autoPlayedOnce && !userInteracted) {
            autoPlayedOnce = true;
            obs.unobserve(root);
            startPlay(true);
          }
        });
      }, { threshold: 0.3 });
      obs.observe(root);
    }
  }

  window.IW_RolloutExplorer = { mount: mount };
})();
