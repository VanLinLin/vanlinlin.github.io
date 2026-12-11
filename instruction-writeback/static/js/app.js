/* Main bootstrap: theme toggle, counters, lightbox, BibTeX copy, mounts */
(function () {
  'use strict';

  var REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. Theme toggle — default LIGHT regardless of OS preference; persisted via localStorage */
  function initTheme() {
    var root = document.documentElement;
    var btn = document.getElementById('theme-toggle');
    var icon = document.getElementById('theme-icon');
    var label = document.getElementById('theme-label');
    var saved = 'light';
    try {
      var v = window.localStorage.getItem('iw_theme');
      if (v === 'dark' || v === 'light') saved = v;
    } catch (e) {}

    function apply(theme) {
      root.setAttribute('data-theme', theme);
      if (icon) icon.innerHTML = theme === 'dark' ? '&#9728;' : '&#9790;';
      if (label) label.textContent = theme === 'dark' ? 'Light' : 'Dark';
      try {
        window.localStorage.setItem('iw_theme', theme);
      } catch (e) {}
    }

    apply(saved);
    if (btn) {
      btn.addEventListener('click', function () {
        var cur = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        apply(cur);
      });
    }
  }

  /* 2. Time-based counter animation for spotlight KPIs */
  function initCounters() {
    var els = document.querySelectorAll('.count-num');
    if (!els.length) return;

    function setFinal(el) {
      var target = parseFloat(el.getAttribute('data-target') || '0');
      var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
      var suffix = el.getAttribute('data-suffix') || '';
      el.textContent = target.toFixed(dec) + suffix;
    }

    if (REDUCED_MOTION || typeof IntersectionObserver === 'undefined') {
      els.forEach(setFinal);
      return;
    }

    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        obs.unobserve(el);
        var target = parseFloat(el.getAttribute('data-target') || '0');
        var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
        var suffix = el.getAttribute('data-suffix') || '';
        var dur = 900;
        var t0 = performance.now();

        function tick(now) {
          var p = Math.max(0, Math.min(1, (now - t0) / dur));
          var ease = 1 - Math.pow(1 - p, 3);
          el.textContent = (target * ease).toFixed(dec) + suffix;
          if (p < 1) requestAnimationFrame(tick);
          else setFinal(el);
        }
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.35 });

    els.forEach(function (el) { obs.observe(el); });
  }

  /* 3. Copy BibTeX */
  function initBibtex() {
    var btn = document.getElementById('copy-bibtex');
    var pre = document.getElementById('bibtex-code');
    if (!btn || !pre) return;
    btn.addEventListener('click', function () {
      var text = pre.textContent || '';
      function ok() {
        btn.textContent = 'Copied!';
        setTimeout(function () { btn.textContent = 'Copy BibTeX'; }, 1800);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(ok, fallbackCopy);
      } else {
        fallbackCopy();
      }
      function fallbackCopy() {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); ok(); } catch (e) {}
        document.body.removeChild(ta);
      }
    });
  }

  /* 4. Lightbox for full-size figure inspection */
  function initLightbox() {
    var lb = document.getElementById('fig-lightbox');
    var lbImg = document.getElementById('lightbox-img');
    var lbClose = document.getElementById('lightbox-close');
    if (!lb || !lbImg) return;

    function close() {
      lb.classList.remove('open');
      lbImg.removeAttribute('src');
    }

    document.querySelectorAll('img[data-lightbox="true"]').forEach(function (img) {
      img.addEventListener('click', function () {
        lbImg.src = img.src;
        lbImg.alt = img.alt || '';
        lb.classList.add('open');
      });
    });

    if (lbClose) lbClose.addEventListener('click', close);
    lb.addEventListener('click', function (e) {
      if (e.target === lb) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && lb.classList.contains('open')) close();
    });
  }

  /* 5. Active nav link tracking */
  function initNavHighlight() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
    var sections = links.map(function (a) {
      var id = (a.getAttribute('href') || '').replace('#', '');
      return { link: a, el: document.getElementById(id) };
    }).filter(function (item) { return item.el; });

    if (!sections.length || typeof IntersectionObserver === 'undefined') return;
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        sections.forEach(function (s) {
          s.link.classList.toggle('active', s.el === entry.target);
        });
      });
    }, { rootMargin: '-25% 0px -65% 0px' });

    sections.forEach(function (s) { obs.observe(s.el); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initTheme();
    initCounters();
    initBibtex();
    initLightbox();
    initNavHighlight();

    var data = window.IW_DATA;
    if (!data) return;

    if (window.IW_HeroDemo) window.IW_HeroDemo.mount('hero-demo-mount', data.videos);
    if (window.IW_Charts) window.IW_Charts.mount(data.tables);
    if (window.IW_RolloutExplorer) window.IW_RolloutExplorer.mount('rollout-explorer-mount', data.x33);
    if (window.IW_DoseExplorer) window.IW_DoseExplorer.mount('dose-explorer-mount', data.x20);
  });
})();
