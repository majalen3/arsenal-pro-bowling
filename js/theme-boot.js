(function () {
  'use strict';
  var BRANDS = ['wraith', 'pine', 'maple', 'night', 'heritage'], DEFAULT_BRAND = 'wraith', TEXT = ['normal', 'large', 'xl'];
  try {
    var raw = localStorage.getItem('ap_prefs'), fresh = !raw && !localStorage.getItem('ap_state');
    var p = JSON.parse(raw);
    if (!p || typeof p !== 'object' || Array.isArray(p)) p = {};
    var t = p.theme || (fresh ? 'light' : 'dark'), el = document.documentElement;
    var dark = t === 'system' ? !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) : t !== 'light';
    el.setAttribute('data-theme', dark ? 'dark' : 'light');
    el.setAttribute('data-brand', BRANDS.indexOf(p.brand) >= 0 ? p.brand : fresh ? 'heritage' : DEFAULT_BRAND);
    el.setAttribute('data-text', TEXT.indexOf(p.textSize) >= 0 ? p.textSize : 'normal');
    var m = document.querySelector('meta[name=theme-color]'), bg = getComputedStyle(el).getPropertyValue('--bg').trim();
    if (m && bg) m.setAttribute('content', bg);
  } catch (e) { /* storage blocked (private mode) or bad JSON: main.js applies the defaults as before */ }
})();
