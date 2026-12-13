/* Motor común: modo claro/oscuro + idioma ES/EN. Sin dependencias. */
(function () {
  'use strict';
  var D = document, H = D.documentElement;
  var page = H.getAttribute('data-page') || 'index';
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var norm = function (s) { return String(s).replace(/\s+/g, ' ').trim(); };
  var dict = (window.I18N && window.I18N[page]) || null;
  var lang = 'es';
  if (dict) {
    var sv = LS.get('lang');
    if (sv === 'en' || sv === 'es') lang = sv;
    else lang = /^es/i.test(navigator.language || 'es') ? 'es' : 'en';
  }
  var listeners = [];
  var pats = [];
  if (dict) Object.keys(dict).forEach(function (k) {
    if (k.indexOf('re:') === 0) { try { pats.push({ re: new RegExp(k.slice(3)), en: dict[k] }); } catch (e) {} }
  });
  function lookup(k) {
    var v = dict[k];
    if (v !== undefined && k.indexOf('re:') !== 0) return v;
    for (var i = 0; i < pats.length; i++) {
      var m = pats[i].re.exec(k);
      if (m) return pats[i].en.replace(/\$(\d)/g, function (x, n) { return m[n] !== undefined ? m[n] : ''; });
    }
    return undefined;
  }

  /* ---------- textos propios de los controles ---------- */
  var UI = {
    es: { toLight: 'Cambiar a modo claro', toDark: 'Cambiar a modo oscuro', lang: 'Idioma', ctl: 'Preferencias' },
    en: { toLight: 'Switch to light mode', toDark: 'Switch to dark mode', lang: 'Language', ctl: 'Preferences' }
  };

  /* ---------- tema ---------- */
  function theme() { return H.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function applyThemeMeta() {
    var m = D.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', theme() === 'light' ? '#f4f6fa' : '#05080d');
  }
  function setTheme(t) {
    H.setAttribute('data-theme', t);
    LS.set('theme', t);
    applyThemeMeta();
    paintCtl();
  }

  /* ---------- traducción ---------- */
  var BLOCK = /^(DIV|P|H[1-6]|UL|OL|LI|SECTION|ARTICLE|TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|BUTTON|HEADER|FOOTER|NAV|ASIDE|FORM|SELECT|OPTION|INPUT|TEXTAREA|LABEL|FIGURE|FIGCAPTION|CANVAS|SVG|MAIN|DL|DT|DD|DETAILS|SUMMARY|PRE|BLOCKQUOTE)$/;
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|SVG|CANVAS|TEXTAREA|INPUT|SELECT)$/;
  var units = [], attrUnits = [];

  function hasLetters(s) { return /[A-Za-zÁ-ú¿¡]/.test(s); }
  function inlineOnly(el) {
    var all = el.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) if (BLOCK.test(all[i].tagName)) return false;
    return true;
  }
  function skipEl(el) {
    return SKIP.test(el.tagName) || el.hasAttribute('data-noi18n') || el.closest('[data-noi18n]') || el.closest('.sitectl');
  }
  function walk(el, out) {
    if (skipEl(el)) return;
    if (hasLetters(el.textContent) && inlineOnly(el) && !el.querySelector('[data-dyn]')) { out.push(el); return; }
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) walk(c, out);
  }
  function collect() {
    units = units.filter(function (u) { return u.el.isConnected; });
    var fresh = [];
    walk(D.body, fresh);
    fresh.forEach(function (el) {
      if (!el.__u) { el.__u = 1; units.push({ el: el, es: el.innerHTML, key: norm(el.innerHTML), cur: el.innerHTML }); }
    });
    D.querySelectorAll('[aria-label],[placeholder],[title],[alt]').forEach(function (el) {
      if (el.closest('.sitectl')) return;
      ['aria-label', 'placeholder', 'title', 'alt'].forEach(function (a) {
        if (el.hasAttribute(a) && !el.hasAttribute('data-noi18n')) {
          var found = attrUnits.some(function (u) { return u.el === el && u.attr === a; });
          if (!found) attrUnits.push({ el: el, attr: a, es: el.getAttribute(a), cur: el.getAttribute(a) });
        }
      });
    });
    attrUnits = attrUnits.filter(function (a) { return a.el.isConnected; });
  }
  function refreshChanged() {
    units.forEach(function (u) {
      if (u.el.isConnected && u.el.innerHTML !== u.cur) { u.es = u.el.innerHTML; u.key = norm(u.es); u.cur = u.es; }
    });
    attrUnits.forEach(function (a) {
      if (a.el.isConnected && a.el.getAttribute(a.attr) !== a.cur) { a.es = a.el.getAttribute(a.attr); a.cur = a.es; }
    });
  }
  function t(es) {
    if (lang === 'en' && dict) {
      var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(es);
      var v = lookup(norm(m[2]));
      if (v !== undefined) return m[1] + v + m[3];
    }
    return es;
  }
  var metaOrig = null;
  function metas() {
    if (!metaOrig) {
      metaOrig = { title: D.title, items: [] };
      D.querySelectorAll('meta[name=description],meta[property="og:title"],meta[property="og:description"]').forEach(function (m) {
        metaOrig.items.push({ el: m, es: m.getAttribute('content') });
      });
    }
    return metaOrig;
  }
  function apply() {
    H.setAttribute('lang', lang);
    if (!dict) return;
    refreshChanged();
    collect();
    units.forEach(function (u) {
      if (!u.el.isConnected) return;
      var en = lang === 'en' ? lookup(u.key) : undefined;
      u.el.innerHTML = en !== undefined ? en : u.es;
      u.cur = u.el.innerHTML;
    });
    attrUnits.forEach(function (a) {
      var en = lang === 'en' ? lookup(norm(a.es)) : undefined;
      a.el.setAttribute(a.attr, en !== undefined ? en : a.es);
      a.cur = a.el.getAttribute(a.attr);
    });
    var m = metas();
    var tt = lang === 'en' ? lookup(norm(m.title)) : undefined;
    D.title = tt !== undefined ? tt : m.title;
    m.items.forEach(function (it) {
      var en = lang === 'en' ? lookup(norm(it.es)) : undefined;
      it.el.setAttribute('content', en !== undefined ? en : it.es);
    });
    watch();
  }
  /* Contenido que el JS de la página genera después de cargar */
  var obs = null, timer = 0;
  function sync() {
    timer = 0;
    if (lang !== 'en' || !dict) return;
    refreshChanged();
    collect();
    units.forEach(function (u) {
      if (!u.el.isConnected) return;
      var en = lookup(u.key);
      if (en !== undefined && u.el.innerHTML === u.es) { u.el.innerHTML = en; u.cur = u.el.innerHTML; }
    });
    attrUnits.forEach(function (a) {
      var en = lookup(norm(a.es));
      if (en !== undefined && a.el.getAttribute(a.attr) === a.es) { a.el.setAttribute(a.attr, en); a.cur = en; }
    });
    if (obs) obs.takeRecords();
  }
  function watch() {
    if (!dict || typeof MutationObserver === 'undefined') return;
    if (lang !== 'en') { if (obs) { obs.disconnect(); obs = null; } return; }
    if (obs) return;
    obs = new MutationObserver(function (recs) {
      var real = recs.some(function (r) { var n = r.target.nodeType === 1 ? r.target : r.target.parentNode; return n && !n.closest('.sitectl'); });
      /* Se traduce en el mismo microtarea de la mutación: así no llega a pintarse el español */
      if (real) { if (timer) { clearTimeout(timer); timer = 0; } sync(); }
    });
    obs.observe(D.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'placeholder', 'title', 'alt'] });
  }
  function setLang(l) {
    if (!dict || l === lang) return;
    lang = l;
    LS.set('lang', l);
    apply();
    paintCtl();
    listeners.forEach(function (f) { try { f(lang); } catch (e) {} });
  }

  /* ---------- controles en la barra ---------- */
  var ctl = null;
  var SUN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  function buildCtl() {
    var nav = D.querySelector('nav.nav');
    if (!nav || nav.querySelector('.sitectl')) return;
    ctl = D.createElement('div');
    ctl.className = 'sitectl';
    ctl.setAttribute('role', 'group');
    var h = '<button type="button" class="sthm"></button>';
    if (dict) h += '<div class="slang" role="group"><button type="button" data-l="es">ES</button><button type="button" data-l="en">EN</button></div>';
    ctl.innerHTML = h;
    nav.appendChild(ctl);
    ctl.querySelector('.sthm').addEventListener('click', function () { setTheme(theme() === 'light' ? 'dark' : 'light'); });
    ctl.querySelectorAll('.slang button').forEach(function (b) {
      b.addEventListener('click', function () { setLang(b.getAttribute('data-l')); });
    });
    paintCtl();
  }
  function paintCtl() {
    if (!ctl) return;
    var ui = UI[lang] || UI.es, light = theme() === 'light';
    var b = ctl.querySelector('.sthm');
    b.innerHTML = light ? MOON : SUN;
    b.setAttribute('aria-label', light ? ui.toDark : ui.toLight);
    b.setAttribute('title', light ? ui.toDark : ui.toLight);
    ctl.setAttribute('aria-label', ui.ctl);
    var g = ctl.querySelector('.slang');
    if (g) {
      g.setAttribute('aria-label', ui.lang);
      g.querySelectorAll('button').forEach(function (x) {
        x.setAttribute('aria-pressed', x.getAttribute('data-l') === lang ? 'true' : 'false');
      });
    }
  }

  function init() {
    buildCtl();
    applyThemeMeta();
    apply();
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();

  window.SITE = {
    t: t,
    lang: function () { return lang; },
    theme: theme,
    onLang: function (f) { listeners.push(f); },
    refresh: apply,
    setLang: setLang,
    units: function () { refreshChanged(); collect(); return units.map(function (u) { return u.key; }); },
    attrs: function () { refreshChanged(); collect(); return attrUnits.map(function (a) { return norm(a.es); }); }
  };
})();
