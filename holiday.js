(function () {
  'use strict';

  var PRESETS = {
    christmas: { target: '2026-12-25T00:00:00', title: 'UNTIL CHRISTMAS 2026', done: 'MERRY CHRISTMAS' },
    newyear: { target: '2027-01-01T00:00:00', title: 'UNTIL NEW YEAR 2027', done: 'HAPPY NEW YEAR' },
  };

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else {
      fn();
    }
  }

  function reducedMotion() {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      return false;
    }
  }

  function makeSnow() {
    var layer = document.querySelector('[data-snow-layer]');
    if (!layer || reducedMotion()) return;
    var count = window.innerWidth < 768 ? 24 : 42;
    var fragment = document.createDocumentFragment();
    for (var i = 0; i < count; i++) {
      var flake = document.createElement('span');
      flake.className = 'snow-layer__flake';
      var size = (Math.random() * 2.6 + 1.2).toFixed(2);
      var x = (Math.random() * 100).toFixed(2);
      var opacity = (Math.random() * 0.35 + 0.25).toFixed(2);
      var duration = (Math.random() * 8 + 9).toFixed(2);
      var delay = (Math.random() * 10).toFixed(2);
      var drift = (Math.random() * 30 - 15).toFixed(2);
      var blur = Math.random() < 0.25 ? '0.6px' : '0px';
      flake.style.setProperty('--x', x + '%');
      flake.style.setProperty('--s', size + 'px');
      flake.style.setProperty('--o', opacity);
      flake.style.setProperty('--d', duration + 's');
      flake.style.setProperty('--delay', '-' + delay + 's');
      flake.style.setProperty('--drift', drift + 'px');
      flake.style.setProperty('--b', blur);
      fragment.appendChild(flake);
    }
    layer.appendChild(fragment);
  }

  function resolvePreset(name) {
    if (!name) return null;
    var key = String(name).toLowerCase();
    return PRESETS[key] || null;
  }

  function targetFromRoot(root) {
    // 1. explicit global override
    var globalTarget = window.KYROlll_HOLIDAY_TARGET;
    if (globalTarget && typeof globalTarget === 'string') {
      var p = resolvePreset(globalTarget);
      if (p) return { target: new Date(p.target), title: p.title, done: p.done, preset: globalTarget.toLowerCase() };
      var d = new Date(globalTarget);
      if (!isNaN(d.getTime())) return { target: d, title: root.getAttribute('data-title') || 'HOLIDAY COUNTDOWN', done: root.getAttribute('data-done-text') || 'HAPPY HOLIDAYS', preset: null };
    }
    // 2. query param (supports preset name or ISO date)
    var param = null;
    try { param = new URLSearchParams(window.location.search).get('holiday'); } catch (e) {}
    if (param) {
      var pp = resolvePreset(param);
      if (pp) return { target: new Date(pp.target), title: pp.title, done: pp.done, preset: param.toLowerCase() };
      var pd = new Date(param);
      if (!isNaN(pd.getTime())) return { target: pd, title: root.getAttribute('data-title') || 'HOLIDAY COUNTDOWN', done: root.getAttribute('data-done-text') || 'HAPPY HOLIDAYS', preset: null };
    }
    // 3. data-preset attribute
    var presetAttr = root.getAttribute('data-preset');
    if (presetAttr) {
      var pa = resolvePreset(presetAttr);
      if (pa) return { target: new Date(pa.target), title: pa.title, done: pa.done, preset: presetAttr.toLowerCase() };
    }
    // 4. data-target attribute
    var attr = root.getAttribute('data-target');
    if (attr) {
      var ap = resolvePreset(attr);
      if (ap) return { target: new Date(ap.target), title: ap.title, done: ap.done, preset: attr.toLowerCase() };
      var ad = new Date(attr);
      if (!isNaN(ad.getTime())) return { target: ad, title: root.getAttribute('data-title') || 'HOLIDAY COUNTDOWN', done: root.getAttribute('data-done-text') || 'HAPPY HOLIDAYS', preset: null };
    }
    // 5. default
    var def = PRESETS.christmas;
    return { target: new Date(def.target), title: def.title, done: def.done, preset: 'christmas' };
  }

  function pad(n) {
    n = Math.max(0, Math.floor(n));
    return n < 10 ? '0' + n : String(n);
  }

  function render(root, state) {
    var target = state.target;
    var now = Date.now();
    var diff = target.getTime() - now;
    var done = root.querySelector('[data-holiday-done]');
    var grid = root.querySelector('[data-holiday-grid]');
    var title = root.querySelector('[data-holiday-title]');
    if (title) title.textContent = state.title;
    if (diff <= 0) {
      if (grid) grid.hidden = true;
      if (done) {
        done.hidden = false;
        done.textContent = state.done || 'HAPPY HOLIDAYS';
      }
      return;
    }
    if (done) done.hidden = true;
    if (grid) grid.hidden = false;
    var totalSeconds = Math.floor(diff / 1000);
    var days = Math.floor(totalSeconds / 86400);
    var hours = Math.floor((totalSeconds % 86400) / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    var d = root.querySelector('[data-holiday-days]');
    var h = root.querySelector('[data-holiday-hours]');
    var m = root.querySelector('[data-holiday-minutes]');
    var s = root.querySelector('[data-holiday-seconds]');
    if (d) d.textContent = pad(days);
    if (h) h.textContent = pad(hours);
    if (m) m.textContent = pad(minutes);
    if (s) s.textContent = pad(seconds);
  }

  function bindPresets(root, setState) {
    var buttons = root.querySelectorAll('[data-holiday-preset]');
    if (!buttons.length) return;
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var name = btn.getAttribute('data-holiday-preset');
        var preset = resolvePreset(name);
        if (!preset) return;
        setState({ target: new Date(preset.target), title: preset.title, done: preset.done, preset: name.toLowerCase() });
        buttons.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      });
    });
  }

  function makeCountdown() {
    var roots = document.querySelectorAll('[data-holiday-countdown]');
    roots.forEach(function (root) {
      var state = targetFromRoot(root);
      var timer = null;
      function setState(next) {
        state = next;
        render(root, state);
      }
      // mark active preset button
      var buttons = root.querySelectorAll('[data-holiday-preset]');
      buttons.forEach(function (b) {
        if (state.preset && b.getAttribute('data-holiday-preset') === state.preset) b.classList.add('is-active');
      });
      bindPresets(root, setState);
      render(root, state);
      if (!reducedMotion()) {
        timer = window.setInterval(function () { render(root, state); }, 1000);
      }
    });
  }

  ready(function () {
    makeSnow();
    makeCountdown();
  });
})();
