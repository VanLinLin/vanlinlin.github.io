/* Hero interactive 3-scenario synchronized dynamic ||ΔK|| heatmap closed-loop video switcher */
(function () {
  'use strict';

  var REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function cleanCaption(text) {
    if (!text) return '';
    return text.replace(/\(paired start,\s*img0_maxdiff\s*=\s*0\)/i, '(identical initial frame)');
  }

  function mount(containerId, videos) {
    var root = document.getElementById(containerId);
    if (!root || !videos || !videos.length) return;

    var curIdx = 0;
    var speed = 1.0;

    root.innerHTML =
      '<div class="demo-tabs" role="tablist" aria-label="Synchronized video scenarios"></div>' +
      '<div class="demo-stage">' +
        '<video id="hero-video" playsinline muted loop preload="metadata"></video>' +
      '</div>' +
      '<div class="demo-controls">' +
        '<button type="button" class="btn btn-sm" id="hero-play-btn">Pause</button>' +
        '<button type="button" class="btn btn-sm" id="hero-replay-btn">&#x21BB; Replay</button>' +
        '<button type="button" class="btn btn-sm" id="hero-speed-btn">1&times;</button>' +
        '<input type="range" id="hero-scrubber" class="demo-scrubber" min="0" max="1000" value="0" aria-label="Video timeline">' +
        '<span id="hero-time" class="demo-time">0.0s / 0.0s</span>' +
      '</div>' +
      '<div class="demo-meta">' +
        '<div class="demo-prompts">' +
          '<div class="prompt-pill"><strong>Instruction (<em>l</em>)</strong><span id="hero-prompt"></span></div>' +
          '<div class="prompt-pill"><strong>Neutral Prompt (<em>l</em><sub>0</sub>)</strong><span id="hero-neutral"></span></div>' +
        '</div>' +
        '<p id="hero-caption" class="demo-caption"></p>' +
        '<div class="demo-legend">' +
          '<span class="legend-item"><span class="colorbar-inferno"></span><span>||&Delta;<em>K</em>|| heatmap (0 &rarr; p99.5, recomputed every 5 steps)</span></span>' +
          '<span class="legend-item"><span class="legend-swatch" style="background:#dc2626;"></span><span>Top: Unsteered (FAIL)</span></span>' +
          '<span class="legend-item"><span class="legend-swatch" style="background:#059669;"></span><span>Bottom: WriteBack <em>r</em> = 0.45 (SUCCESS)</span></span>' +
        '</div>' +
      '</div>';

    var tabBar = root.querySelector('.demo-tabs');
    var video = root.querySelector('#hero-video');
    var playBtn = root.querySelector('#hero-play-btn');
    var replayBtn = root.querySelector('#hero-replay-btn');
    var speedBtn = root.querySelector('#hero-speed-btn');
    var scrubber = root.querySelector('#hero-scrubber');
    var timeEl = root.querySelector('#hero-time');
    var promptEl = root.querySelector('#hero-prompt');
    var neutralEl = root.querySelector('#hero-neutral');
    var captionEl = root.querySelector('#hero-caption');

    var tabBtns = videos.map(function (v, idx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'demo-tab' + (idx === 0 ? ' active' : '');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      b.textContent = v.tab_label;
      b.addEventListener('click', function () { selectScenario(idx, true); });
      tabBar.appendChild(b);
      return b;
    });

    function updateTime() {
      var d = video.duration || 0;
      var t = video.currentTime || 0;
      if (d > 0) {
        scrubber.value = String(Math.round((t / d) * 1000));
        timeEl.textContent = t.toFixed(1) + 's / ' + d.toFixed(1) + 's';
      } else {
        scrubber.value = '0';
        timeEl.textContent = '0.0s / 0.0s';
      }
    }

    function selectScenario(idx, userTriggered) {
      curIdx = idx;
      var v = videos[idx];
      tabBtns.forEach(function (b, i) {
        b.classList.toggle('active', i === idx);
        b.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      });

      video.poster = v.poster;
      video.src = v.video;
      video.playbackRate = speed;
      promptEl.textContent = '\u201c' + v.prompt + '\u201d';
      neutralEl.textContent = '\u201c' + v.neutral + '\u201d';
      captionEl.textContent = cleanCaption(v.caption);
      scrubber.value = '0';

      if (!REDUCED_MOTION || userTriggered) {
        var p = video.play();
        if (p && typeof p.catch === 'function') {
          p.catch(function () {
            playBtn.textContent = 'Play';
          });
        }
        playBtn.textContent = 'Pause';
      } else {
        video.pause();
        playBtn.textContent = 'Play';
      }
    }

    video.addEventListener('timeupdate', updateTime);
    video.addEventListener('loadedmetadata', updateTime);
    video.addEventListener('play', function () { playBtn.textContent = 'Pause'; });
    video.addEventListener('pause', function () { playBtn.textContent = 'Play'; });

    playBtn.addEventListener('click', function () {
      if (video.paused) {
        video.play().catch(function () {});
      } else {
        video.pause();
      }
    });

    replayBtn.addEventListener('click', function () {
      video.currentTime = 0;
      video.play().catch(function () {});
    });

    speedBtn.addEventListener('click', function () {
      speed = speed === 1.0 ? 0.5 : 1.0;
      video.playbackRate = speed;
      speedBtn.innerHTML = speed === 1.0 ? '1&times;' : '0.5&times;';
    });

    scrubber.addEventListener('input', function () {
      if (video.duration > 0) {
        video.currentTime = (parseFloat(scrubber.value) / 1000) * video.duration;
      }
    });

    selectScenario(0, false);
  }

  window.IW_HeroDemo = { mount: mount };
})();
