(function () {
  'use strict';
  var BRANDS = ['fun', 'girly', 'wraith', 'professional', 'casual', 'retro', 'golden', 'unicorn', 'athletic', 'space', 'pine', 'maple', 'night', 'heritage'], DEFAULT_BRAND = 'wraith', TEXT = ['normal', 'large', 'xl'];
  try {
    var raw = localStorage.getItem('ap_prefs'), fresh = !raw && !localStorage.getItem('ap_state');
    var p = JSON.parse(raw);
    if (!p || typeof p !== 'object' || Array.isArray(p)) p = {};
    var t = p.theme || (fresh ? 'light' : 'dark'), el = document.documentElement;
    var dark = t === 'system' ? !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) : t !== 'light';
    el.setAttribute('data-theme', dark ? 'dark' : 'light');
    el.setAttribute('data-brand', BRANDS.indexOf(p.brand) >= 0 ? p.brand : fresh ? 'casual' : DEFAULT_BRAND);
    el.setAttribute('data-text', TEXT.indexOf(p.textSize) >= 0 ? p.textSize : 'normal');
    if (p.alley === true) el.setAttribute('data-alley', '1'); else el.removeAttribute('data-alley');   // v128 Alley mode, same prefs store as Text size
    var m = document.querySelector('meta[name=theme-color]'), bg = getComputedStyle(el).getPropertyValue('--bg').trim();
    if (m && bg) m.setAttribute('content', bg);
  } catch (e) { /* storage blocked (private mode) or bad JSON: main.js applies the defaults as before */ }
})();
