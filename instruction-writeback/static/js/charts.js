/* Quantitative Charts:
   1. Sequential-reveal Paired Color Steering (Table 2, inits 60-69) — WriteBack revealed LAST
   2. LIBERO-CF Three Suites (Table 3) — Success / Grounding toggle, y-axis from 0
   3. Standard LIBERO-4 Side Effect (Table 6) — honest -4.05 pp cost
*/
(function () {
  'use strict';

  var REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { node.setAttribute(k, String(attrs[k])); });
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  /* ------------------------------------------------------------------------
     1. Sequential-Reveal Paired Color Steering Chart (Table 2, inits 60-69)
     Grouped into 4 narrative stages (~2s per stage, ~8s total; Ours LAST)
     ------------------------------------------------------------------------ */
  function mountPairedChart(mountId, bars) {
    var root = document.getElementById(mountId);
    if (!root || !bars || !bars.length) return;

    var stages = [
      { id: 'controls', label: '1. Controls (50.0%)', indices: [0, 1, 2], note: 'Unsteered, neutral prompt, and RMS-matched random writes all stay at 50.0% chance.' },
      { id: 'cfg', label: "2. Action Guidance / CFG (CoRL'26 · 51.7–74.2%)", indices: [3, 4, 5, 7], note: "Action-space CFG (CoRL'26) needs extra expert rollouts and a competing prompt to reach 74.2%." },
      { id: 'psg', label: "3. PSG (arXiv'26 · 70.8–74.2%)", indices: [6, 8], note: "Pathway-Separated Guidance (arXiv'26) uses noun-phrase masks and peaks at 74.2% (dev-tuned a=10)." },
      { id: 'ours', label: '4. WriteBack (Ours · 91.7%)', indices: [9], isOurs: true, note: 'WriteBack acts upstream in image K/V (no mask, no competing prompt), beating both by +17.5 pp (91.7% paired; 94.2% on fresh inits 70–79).' }
    ];

    root.innerHTML =
      '<div class="card-head">' +
        '<div>' +
          '<h3 class="card-title">Paired Color Steering on Frozen &pi;<sub>0.5</sub> (Table 2, inits 60&ndash;69, 120 eps)</h3>' +
          '<p class="card-sub">Sequential reveal (~2 s per group, ours last). Non-active groups are dimmed; axis starts at 0%.</p>' +
        '</div>' +
        '<div class="chart-toolbar">' +
          '<button type="button" class="btn btn-sm" id="paired-replay">&#x21BB; Replay</button>' +
        '</div>' +
      '</div>' +
      '<div class="reveal-pills" id="paired-pills"></div>' +
      '<div class="svg-chart-wrap" id="paired-svg-wrap"></div>' +
      '<p class="table-note" id="paired-stage-note"></p>';

    var pillsWrap = root.querySelector('#paired-pills');
    var svgWrap = root.querySelector('#paired-svg-wrap');
    var noteEl = root.querySelector('#paired-stage-note');
    var replayBtn = root.querySelector('#paired-replay');

    var pillBtns = stages.map(function (st, sIdx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'reveal-pill' + (st.isOurs ? ' is-ours' : '');
      b.textContent = st.label;
      b.addEventListener('click', function () {
        hasPlayed = true;
        stopAnim();
        renderUpTo(sIdx, 1.0);
      });
      pillsWrap.appendChild(b);
      return b;
    });

    var W = 900;
    var rowH = 34;
    var topPad = 14;
    var botPad = 34;
    var leftPad = 260;
    var rightPad = 95;
    var chartW = W - leftPad - rightPad;
    var H = topPad + bars.length * rowH + botPad;

    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Paired color steering bar chart' }, svgWrap);

    /* Gridlines 0% .. 100% */
    [0, 25, 50, 75, 100].forEach(function (tick) {
      var x = leftPad + (tick / 100) * chartW;
      el('line', {
        x1: x, y1: topPad, x2: x, y2: H - botPad,
        stroke: tick === 50 ? 'var(--amber)' : 'var(--border-strong)',
        'stroke-width': tick === 50 ? '1.5' : '1',
        'stroke-dasharray': tick === 50 ? '5,4' : (tick === 0 ? 'none' : '3,3')
      }, svg);
      var lbl = el('text', {
        x: x, y: H - 10, 'text-anchor': 'middle',
        fill: tick === 50 ? 'var(--amber)' : 'var(--text-soft)',
        'font-size': '12', 'font-family': 'var(--font-mono)',
        'font-weight': tick === 50 ? '700' : '400'
      }, svg);
      lbl.textContent = tick === 50 ? '50% (chance)' : tick + '%';
    });

    /* Row elements */
    var barNodes = bars.map(function (b, idx) {
      var y = topPad + idx * rowH;
      var g = el('g', {}, svg);
      var isOurs = b.group === 'ours';
      var isCtrl = b.group === 'control';

      var nameText = el('text', {
        x: leftPad - 12, y: y + 20, 'text-anchor': 'end',
        fill: isOurs ? 'var(--accent-strong)' : 'var(--text)',
        'font-size': isOurs ? '13.5' : '12.5',
        'font-weight': isOurs ? '700' : '500',
        'font-family': 'var(--font-sans)'
      }, g);
      nameText.textContent = b.label;

      el('rect', {
        x: leftPad, y: y + 6, width: chartW, height: 20, rx: 5,
        fill: 'var(--bg-subtle)'
      }, g);

      var rect = el('rect', {
        x: leftPad, y: y + 6, width: 0, height: 20, rx: 5,
        fill: isOurs ? 'var(--accent)' : (isCtrl ? 'var(--gray-bar)' : 'var(--blue)')
      }, g);

      var valText = el('text', {
        x: leftPad + 8, y: y + 20, 'text-anchor': 'start',
        fill: isOurs ? 'var(--accent-strong)' : 'var(--text)',
        'font-size': isOurs ? '13.5' : '12.5',
        'font-weight': isOurs ? '700' : '600',
        'font-family': 'var(--font-mono)',
        opacity: '0'
      }, g);
      valText.textContent = b.val.toFixed(1) + '%';

      return { g: g, rect: rect, valText: valText, val: b.val, isOurs: isOurs };
    });

    /* Map bar index -> stage index */
    var barToStage = {};
    stages.forEach(function (st, sIdx) {
      st.indices.forEach(function (bi) { barToStage[bi] = sIdx; });
    });

    function renderUpTo(activeStage, stageFrac) {
      pillBtns.forEach(function (btn, sIdx) {
        btn.classList.toggle('is-active', sIdx === activeStage);
        btn.classList.toggle('is-dimmed', sIdx !== activeStage);
      });
      noteEl.textContent = stages[activeStage].note;

      barNodes.forEach(function (node, bIdx) {
        var st = barToStage[bIdx];
        var frac = st < activeStage ? 1 : (st === activeStage ? stageFrac : 0);
        var w = (node.val / 100) * chartW * frac;
        node.rect.setAttribute('width', w.toFixed(1));
        node.valText.setAttribute('x', (leftPad + w + 8).toFixed(1));
        node.valText.setAttribute('opacity', frac > 0.15 ? '1' : '0');

        /* Subtle highlight for currently revealing stage while keeping revealed bars crisp */
        if (st > activeStage) {
          node.g.setAttribute('opacity', '0.28');
        } else if (st === activeStage || (activeStage === stages.length - 1 && node.isOurs)) {
          node.g.setAttribute('opacity', '1');
        } else {
          node.g.setAttribute('opacity', activeStage === stages.length - 1 ? '0.78' : '0.68');
        }
      });
    }

    var rafId = null;
    var hasPlayed = false;

    function stopAnim() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function playAnim() {
      stopAnim();
      if (REDUCED_MOTION) {
        renderUpTo(stages.length - 1, 1.0);
        return;
      }
      var perStageMs = 2000;
      var totalMs = perStageMs * stages.length;
      var t0 = performance.now();

      function tick(now) {
        var elapsed = Math.max(0, now - t0);
        if (elapsed >= totalMs) {
          renderUpTo(stages.length - 1, 1.0);
          rafId = null;
          return;
        }
        var sIdx = Math.max(0, Math.min(stages.length - 1, Math.floor(elapsed / perStageMs)));
        var localP = (elapsed - sIdx * perStageMs) / (perStageMs * 0.68);
        var clamped = Math.max(0, Math.min(1, localP));
        var ease = 1 - Math.pow(1 - clamped, 3);
        renderUpTo(sIdx, ease);
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    }

    replayBtn.addEventListener('click', playAnim);

    if (REDUCED_MOTION || typeof IntersectionObserver === 'undefined') {
      renderUpTo(stages.length - 1, 1.0);
    } else {
      renderUpTo(0, 0);
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !hasPlayed) {
            hasPlayed = true;
            obs.unobserve(root);
            playAnim();
          }
        });
      }, { threshold: 0.25 });
      obs.observe(root);
    }
  }

  /* ------------------------------------------------------------------------
     2. LIBERO-CF Three Suites Grouped Bar Chart (Table 3)
     ------------------------------------------------------------------------ */
  function mountLiberoCfChart(mountId, suites) {
    var root = document.getElementById(mountId);
    if (!root || !suites || !suites.length) return;

    var metric = 'success';

    root.innerHTML =
      '<div class="card-head">' +
        '<div>' +
          '<h3 class="card-title">LIBERO-CF Transfer (Table 3 · Untuned <em>r</em> = 0.45)</h3>' +
          '<p class="card-sub">40 tasks, 2,000 eps/cond. Toggle Success vs. Grounding (y-axis from 0%).</p>' +
        '</div>' +
        '<div class="seg-group" role="group" aria-label="LIBERO-CF metric">' +
          '<button type="button" class="seg-btn active" data-m="success">Success (%)</button>' +
          '<button type="button" class="seg-btn" data-m="grounding">Grounding (%)</button>' +
        '</div>' +
      '</div>' +
      '<div class="svg-chart-wrap" id="cf-svg-wrap"></div>' +
      '<div class="demo-legend" style="margin-top:8px;">' +
        '<span class="legend-item"><span class="legend-swatch" style="background:var(--gray-bar);"></span><span>Unsteered (repr.)</span></span>' +
        '<span class="legend-item"><span class="legend-swatch" style="background:var(--accent);"></span><span>WriteBack (<em>r</em> = 0.45)</span></span>' +
      '</div>';

    var wrap = root.querySelector('#cf-svg-wrap');
    var btns = root.querySelectorAll('.seg-btn');

    function draw() {
      wrap.innerHTML = '';
      var isSuccess = metric === 'success';
      var maxY = isSuccess ? 40 : 60;
      var W = 520, H = 260;
      var padL = 44, padR = 16, padT = 22, padB = 46;
      var cW = W - padL - padR, cH = H - padT - padB;
      var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'LIBERO-CF suite comparison' }, wrap);

      var ticks = isSuccess ? [0, 10, 20, 30, 40] : [0, 15, 30, 45, 60];
      ticks.forEach(function (t) {
        var y = padT + cH - (t / maxY) * cH;
        el('line', { x1: padL, y1: y, x2: W - padR, y2: y, stroke: 'var(--border-strong)', 'stroke-dasharray': t === 0 ? 'none' : '3,3' }, svg);
        var txt = el('text', { x: padL - 8, y: y + 4, 'text-anchor': 'end', fill: 'var(--text-soft)', 'font-size': '11', 'font-family': 'var(--font-mono)' }, svg);
        txt.textContent = t + '%';
      });

      var groupW = cW / suites.length;
      var barW = Math.min(34, groupW * 0.30);

      suites.forEach(function (s, i) {
        var vUn = isSuccess ? s.unsteered : s.grd_un;
        var vOurs = isSuccess ? s.ours : s.grd_ours;
        var cx = padL + i * groupW + groupW / 2;

        var h1 = (vUn / maxY) * cH;
        var h2 = (vOurs / maxY) * cH;

        el('rect', { x: cx - barW - 3, y: padT + cH - h1, width: barW, height: h1, rx: 4, fill: 'var(--gray-bar)' }, svg);
        el('rect', { x: cx + 3, y: padT + cH - h2, width: barW, height: h2, rx: 4, fill: 'var(--accent)' }, svg);

        var t1 = el('text', { x: cx - barW / 2 - 3, y: padT + cH - h1 - 5, 'text-anchor': 'middle', fill: 'var(--text-muted)', 'font-size': '11', 'font-family': 'var(--font-mono)' }, svg);
        t1.textContent = vUn.toFixed(1);

        var t2 = el('text', { x: cx + barW / 2 + 3, y: padT + cH - h2 - 5, 'text-anchor': 'middle', fill: 'var(--accent-strong)', 'font-size': '11.5', 'font-weight': '700', 'font-family': 'var(--font-mono)' }, svg);
        t2.textContent = vOurs.toFixed(1);

        var shortLbl = s.suite.replace(' (15 tasks)', '').replace(' (10 tasks)', '').replace(' (40 tasks)', '');
        var xl = el('text', { x: cx, y: H - 22, 'text-anchor': 'middle', fill: 'var(--text)', 'font-size': '12', 'font-weight': i === 3 ? '700' : '500' }, svg);
        xl.textContent = shortLbl;

        var deltaStr = (vOurs - vUn >= 0 ? '+' : '') + (vOurs - vUn).toFixed(1) + ' pp';
        var dl = el('text', { x: cx, y: H - 6, 'text-anchor': 'middle', fill: 'var(--green)', 'font-size': '10.5', 'font-weight': '700', 'font-family': 'var(--font-mono)' }, svg);
        dl.textContent = deltaStr;
      });
    }

    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        metric = b.getAttribute('data-m');
        btns.forEach(function (x) { x.classList.toggle('active', x === b); });
        draw();
      });
    });

    draw();
  }

  /* ------------------------------------------------------------------------
     3. Standard LIBERO-4 Side Effect Panel (Table 6 — Honest Cost)
     ------------------------------------------------------------------------ */
  function mountLibero4Chart(mountId, rows) {
    var root = document.getElementById(mountId);
    if (!root || !rows || !rows.length) return;

    root.innerHTML =
      '<div class="card-head">' +
        '<div>' +
          '<h3 class="card-title">Cost on Standard LIBERO-4 (Table 6 · 2,000 eps/cond.)</h3>' +
          '<p class="card-sub">Honest trade-off: &minus;4.05 pp overall (&minus;2.54 pp on 37 untouched tasks), largest on LIBERO-10.</p>' +
        '</div>' +
        '<span class="badge badge-warn">&minus;4.05 pp cost</span>' +
      '</div>' +
      '<div class="svg-chart-wrap" id="l4-svg-wrap"></div>' +
      '<div class="honest-callout">' +
        '<strong>Negative result (soft gating):</strong> Attenuating <em>r</em> via velocity gating (&tau; = 0.60) scored <strong>92.75%</strong> overall vs. <strong>92.60%</strong> fixed <em>r</em> = 0.45 (CI crosses zero) while dropping fresh color picks from 94.2% to 90.0%.' +
      '</div>';

    var wrap = root.querySelector('#l4-svg-wrap');
    var W = 520, rowH = 34, padT = 10, padB = 26, padL = 138, padR = 112;
    var cW = W - padL - padR;
    var H = padT + rows.length * rowH + padB;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Standard LIBERO-4 side effect chart' }, wrap);

    [0, 25, 50, 75, 100].forEach(function (t) {
      var x = padL + (t / 100) * cW;
      el('line', { x1: x, y1: padT, x2: x, y2: H - padB, stroke: 'var(--border-strong)', 'stroke-dasharray': t === 0 ? 'none' : '3,3' }, svg);
      var lbl = el('text', { x: x, y: H - 8, 'text-anchor': 'middle', fill: 'var(--text-soft)', 'font-size': '10.5', 'font-family': 'var(--font-mono)' }, svg);
      lbl.textContent = t + '%';
    });

    rows.forEach(function (r, i) {
      var y = padT + i * rowH;
      var name = el('text', {
        x: padL - 8, y: y + 19, 'text-anchor': 'end',
        fill: r.bold ? 'var(--text)' : 'var(--text-muted)',
        'font-size': '11.5', 'font-weight': r.bold ? '700' : '500'
      }, svg);
      name.textContent = r.suite.replace(' (long-horizon)', '');

      /* Unsteered bar (top thin) */
      el('rect', { x: padL, y: y + 4, width: (r.unsteered / 100) * cW, height: 9, rx: 3, fill: 'var(--gray-bar)' }, svg);
      /* WriteBack bar (bottom thin) */
      el('rect', { x: padL, y: y + 15, width: (r.ours / 100) * cW, height: 9, rx: 3, fill: r.suite.indexOf('LIBERO-10') >= 0 ? 'var(--red)' : 'var(--amber)' }, svg);

      var shortDelta = r.delta.split(' ')[0];
      var txt = el('text', {
        x: padL + cW + 8, y: y + 18, 'text-anchor': 'start',
        fill: r.suite.indexOf('LIBERO-10') >= 0 ? 'var(--red)' : 'var(--text)',
        'font-size': '11', 'font-weight': '600', 'font-family': 'var(--font-mono)'
      }, svg);
      txt.textContent = r.ours.toFixed(1) + '% (' + shortDelta + ')';
    });
  }

  function mount(tables) {
    if (!tables) return;
    mountPairedChart('paired-chart-mount', tables.paired_bars);
    mountLiberoCfChart('liberocf-chart-mount', tables.liberocf_bars);
    mountLibero4Chart('libero4-chart-mount', tables.libero4_rows);
  }

  window.IW_Charts = { mount: mount };
})();
