(function () {
  'use strict';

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

  function targetDate(root) {
    var globalTarget = window.KYROlll_HOLIDAY_TARGET;
    if (globalTarget) return new Date(globalTarget);
    var param = null;
    try {
      param = new URLSearchParams(window.location.search).get('holiday');
    } catch (e) {}
    if (param) return new Date(param);
    var attr = root.getAttribute('data-target');
    if (attr) return new Date(attr);
    return new Date('2026-12-25T00:00:00');
  }

  function pad(n) {
    n = Math.max(0, Math.floor(n));
    return n < 10 ? '0' + n : String(n);
  }

  function updateCountdown(root, target) {
    var now = Date.now();
    var diff = target.getTime() - now;
    var done = root.querySelector('[data-holiday-done]');
    var grid = root.querySelector('[data-holiday-grid]');
    if (diff <= 0) {
      if (grid) grid.hidden = true;
      if (done) {
        done.hidden = false;
        done.textContent = root.getAttribute('data-done-text') || 'HAPPY HOLIDAYS';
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

  function makeCountdown() {
    var roots = document.querySelectorAll('[data-holiday-countdown]');
    roots.forEach(function (root) {
      var target = targetDate(root);
      if (isNaN(target.getTime())) return;
      updateCountdown(root, target);
      if (!reducedMotion()) {
        window.setInterval(function () {
          updateCountdown(root, target);
        }, 1000);
      } else {
        updateCountdown(root, target);
      }
    });
  }

  ready(function () {
    makeSnow();
    makeCountdown();
  });
})();
