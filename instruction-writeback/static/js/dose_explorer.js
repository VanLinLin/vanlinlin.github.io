/* Interactive Fixed-Knob Dose Window Explorer (Paper Fig. 4 — 6 discrete points, no interpolation) */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, String(attrs[k])); });
    if (parent) parent.appendChild(n);
    return n;
  }

  function mount(containerId, x20) {
    var root = document.getElementById(containerId);
    if (!root || !x20 || !x20.points || !x20.points.length) return;

    var curIdx = 3; /* Default: r = 0.45 (Ours) */

    root.innerHTML =
      '<div class="card-head">' +
        '<div>' +
          '<h3 class="card-title">Discrete Dose Knob: <em>r</em> &isin; {0, 0.25, 0.33, 0.45, 0.55, 0.65}</h3>' +
          '<p class="card-sub">' + x20.split + ' &middot; <em>n</em> = ' + x20.n_per_pt + ' eps/point &middot; 95% Wilson CI bands (strictly discrete, no interpolation).</p>' +
        '</div>' +
        '<span class="badge badge-neutral">Paper Fig. 4</span>' +
      '</div>' +
      '<div id="dose-knobs" class="knob-row" role="group" aria-label="Measured dose values"></div>' +
      '<div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;">' +
        '<span style="font-size:0.8rem;color:var(--text-soft);white-space:nowrap;">Step knob:</span>' +
        '<input type="range" id="dose-slider" class="rollout-slider" min="0" max="' + (x20.points.length - 1) + '" step="1" value="' + curIdx + '" aria-label="Discrete dose step">' +
        '<span id="dose-cur-lbl" class="mono" style="font-size:0.85rem;font-weight:700;min-width:96px;text-align:right;"></span>' +
      '</div>' +
      '<div class="dose-grid">' +
        '<div>' +
          '<div class="svg-chart-wrap" id="dose-svg-wrap"></div>' +
          '<div class="demo-legend" style="margin-top:8px;">' +
            '<span class="legend-item"><span class="legend-swatch" style="background:var(--green);"></span><span>Target (Named mug)</span></span>' +
            '<span class="legend-item"><span class="legend-swatch" style="background:var(--red);"></span><span>Wrong mug (Prior)</span></span>' +
            '<span class="legend-item"><span class="legend-swatch" style="background:var(--gray-bar);"></span><span>No pick (Stall / Empty)</span></span>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<div class="dose-kpi-strip" id="dose-kpis"></div>' +
          '<div id="dose-callout" style="margin-bottom:14px;"></div>' +
          '<div style="font-size:0.82rem;font-weight:700;margin-bottom:8px;color:var(--text);">Per-Scene Breakdown (40 eps each)</div>' +
          '<div id="dose-scenes" class="scene-bar-list"></div>' +
        '</div>' +
      '</div>';

    var knobRow = root.querySelector('#dose-knobs');
    var slider = root.querySelector('#dose-slider');
    var curLbl = root.querySelector('#dose-cur-lbl');
    var svgWrap = root.querySelector('#dose-svg-wrap');
    var kpiWrap = root.querySelector('#dose-kpis');
    var calloutWrap = root.querySelector('#dose-callout');
    var sceneWrap = root.querySelector('#dose-scenes');

    var knobBtns = x20.points.map(function (pt, idx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'knob-btn' + (idx === curIdx ? ' active' : '');
      b.textContent = pt.label;
      b.addEventListener('click', function () { selectIdx(idx); });
      knobRow.appendChild(b);
      return b;
    });

    function drawCurve() {
      svgWrap.innerHTML = '';
      var pts = x20.points;
      var W = 540, H = 290, padL = 46, padR = 20, padT = 18, padB = 42;
      var cW = W - padL - padR, cH = H - padT - padB;
      var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Dose window curve with 95% Wilson CI' }, svgWrap);

      function mapX(i) { return padL + (i / (pts.length - 1)) * cW; }
      function mapY(pct) { return padT + cH - (pct / 100) * cH; }

      [0, 25, 50, 75, 100].forEach(function (t) {
        var y = mapY(t);
        svgEl('line', { x1: padL, y1: y, x2: W - padR, y2: y, stroke: 'var(--border-strong)', 'stroke-dasharray': t === 0 ? 'none' : '3,3' }, svg);
        var txt = svgEl('text', { x: padL - 8, y: y + 4, 'text-anchor': 'end', fill: 'var(--text-soft)', 'font-size': '11', 'font-family': 'var(--font-mono)' }, svg);
        txt.textContent = t + '%';
      });

      /* Highlight vertical line at active discrete point */
      var ax = mapX(curIdx);
      svgEl('rect', { x: ax - 18, y: padT, width: 36, height: cH, fill: 'var(--accent)', opacity: '0.10', rx: 6 }, svg);
      svgEl('line', { x1: ax, y1: padT, x2: ax, y2: padT + cH, stroke: 'var(--accent)', 'stroke-width': '1.6', 'stroke-dasharray': '4,3' }, svg);

      var series = [
        { key: 'target_pct', ci: 'target_ci', color: 'var(--green)' },
        { key: 'wrong_pct', ci: 'wrong_ci', color: 'var(--red)' },
        { key: 'nopick_pct', ci: 'nopick_ci', color: 'var(--gray-bar)' }
      ];

      series.forEach(function (s) {
        /* 95% Wilson CI polygon */
        var upper = [], lower = [];
        pts.forEach(function (p, i) {
          upper.push(mapX(i).toFixed(1) + ',' + mapY(p[s.ci][1]).toFixed(1));
          lower.unshift(mapX(i).toFixed(1) + ',' + mapY(p[s.ci][0]).toFixed(1));
        });
        svgEl('polygon', { points: upper.concat(lower).join(' '), fill: s.color, opacity: '0.15' }, svg);

        var linePts = pts.map(function (p, i) { return mapX(i).toFixed(1) + ',' + mapY(p[s.key]).toFixed(1); }).join(' ');
        svgEl('polyline', { points: linePts, fill: 'none', stroke: s.color, 'stroke-width': '2.6' }, svg);

        pts.forEach(function (p, i) {
          var isAct = i === curIdx;
          var c = svgEl('circle', {
            cx: mapX(i), cy: mapY(p[s.key]),
            r: isAct ? '6.2' : '4.2',
            fill: s.color,
            stroke: '#ffffff',
            'stroke-width': isAct ? '2.2' : '1.4',
            style: 'cursor:pointer;'
          }, svg);
          c.addEventListener('click', function () { selectIdx(i); });
        });
      });

      /* X labels */
      pts.forEach(function (p, i) {
        var lbl = svgEl('text', {
          x: mapX(i), y: H - 14, 'text-anchor': 'middle',
          fill: i === curIdx ? 'var(--accent-strong)' : 'var(--text-soft)',
          'font-size': i === curIdx ? '12' : '11',
          'font-weight': i === curIdx ? '700' : '500',
          'font-family': 'var(--font-mono)',
          style: 'cursor:pointer;'
        }, svg);
        lbl.textContent = p.r === 0 ? '0' : p.r.toFixed(2);
        lbl.addEventListener('click', function () { selectIdx(i); });
      });
    }

    function selectIdx(idx) {
      curIdx = idx;
      var pt = x20.points[idx];
      slider.value = String(idx);
      curLbl.textContent = pt.r === 0 ? 'r = 0 (Unsteered)' : 'r = ' + pt.r.toFixed(2);
      knobBtns.forEach(function (b, i) { b.classList.toggle('active', i === idx); });

      kpiWrap.innerHTML =
        '<div class="dose-kpi"><div class="dose-kpi-val" style="color:var(--green);">' + pt.target_pct.toFixed(1) + '%</div><div class="dose-kpi-lbl">Target (' + pt.target_k + '/' + pt.n + ')</div></div>' +
        '<div class="dose-kpi"><div class="dose-kpi-val" style="color:var(--red);">' + pt.wrong_pct.toFixed(1) + '%</div><div class="dose-kpi-lbl">Wrong (' + pt.wrong_k + '/' + pt.n + ')</div></div>' +
        '<div class="dose-kpi"><div class="dose-kpi-val" style="color:var(--text-muted);">' + pt.nopick_pct.toFixed(1) + '%</div><div class="dose-kpi-lbl">No Pick (' + pt.nopick_k + '/' + pt.n + ')</div></div>' +
        '<div class="dose-kpi"><div class="dose-kpi-val">' + pt.median_steps + '</div><div class="dose-kpi-lbl">Median steps</div></div>';

      if (pt.r === 0) {
        calloutWrap.innerHTML = '<div class="honest-callout info-callout"><strong>Unsteered baseline (<em>r</em> = 0):</strong> Picks the positional prior on half of prompts (49.6% wrong, 0.0% empty, 60 median steps).</div>';
      } else if (pt.r < 0.45) {
        calloutWrap.innerHTML = '<div class="honest-callout info-callout"><strong>Under-steered (<em>r</em> = ' + pt.r.toFixed(2) + '):</strong> Gains rise (' + pt.target_pct.toFixed(1) + '%), but the positional prior still wins ' + pt.wrong_pct.toFixed(1) + '% of episodes.</div>';
      } else if (pt.r === 0.45) {
        calloutWrap.innerHTML = '<div class="honest-callout" style="background:var(--green-soft);border-color:rgba(5,150,105,0.35);"><strong style="color:var(--green);">Peak window (<em>r</em> = 0.45, dev-chosen):</strong> Peaks at 92.1% target picks (95% CI [88.0, 94.9]) with only 0.8% wrong and 7.1% empty. Transfers unchanged to LIBERO-CF.</div>';
      } else {
        calloutWrap.innerHTML = '<div class="honest-callout danger-callout"><strong>Overdose degradation (<em>r</em> = ' + pt.r.toFixed(2) + '):</strong> Wrong picks stay at 0.0%, but excessive writes halt grasping&mdash;<strong>No pick jumps to ' + pt.nopick_pct.toFixed(1) + '%</strong> and median episode length stretches to <strong>' + pt.median_steps + ' steps</strong>.</div>';
      }

      sceneWrap.innerHTML = '';
      pt.per_scene.forEach(function (sc) {
        var hitPct = (sc.hit / sc.n) * 100;
        var wrongPct = (sc.wrong / sc.n) * 100;
        var npPct = (sc.nopick / sc.n) * 100;
        var row = document.createElement('div');
        row.className = 'scene-bar-row';
        row.innerHTML =
          '<span style="color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + sc.label + '">' + sc.label + '</span>' +
          '<div class="scene-bar-track">' +
            '<div class="seg-hit" style="width:' + hitPct.toFixed(1) + '%;"></div>' +
            '<div class="seg-wrong" style="width:' + wrongPct.toFixed(1) + '%;"></div>' +
            '<div class="seg-nopick" style="width:' + npPct.toFixed(1) + '%;"></div>' +
          '</div>' +
          '<span class="mono" style="text-align:right;color:var(--text);">' + sc.hit + '/' + sc.n + '</span>';
        sceneWrap.appendChild(row);
      });

      drawCurve();
    }

    slider.addEventListener('input', function () {
      selectIdx(parseInt(slider.value, 10));
    });

    selectIdx(curIdx);
  }

  window.IW_DoseExplorer = { mount: mount };
})();
