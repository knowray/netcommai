/* NetCommAI concept demo: small standalone renderer for the concept screens.
   Renders <x-dc> templates with {{holes}}, <sc-if>, <sc-for> and event bindings. */
(function () {
  'use strict';

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) {
      const next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
      this.state = Object.assign({}, this.state, next || {});
      schedule();
    }
    forceUpdate() { schedule(); }
  }
  window.DCLogic = DCLogic;

  let comp = null, tpl = null, root = null, pending = false, vals = {};

  function schedule() {
    if (pending) return;
    pending = true;
    Promise.resolve().then(() => { pending = false; render(); });
  }

  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  const WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    const parts = path.split('.');
    let cur = (parts[0] in scope) ? scope[parts[0]] : vals[parts[0]];
    for (let i = 1; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function interp(str, scope) {
    return str.replace(HOLE, (_, p) => {
      const v = lookup(p, scope);
      return v == null || v === false ? '' : String(v);
    });
  }

  function renderChildren(src, parent, scope) {
    for (const child of Array.from(src.childNodes)) renderNode(child, parent, scope);
  }

  function renderNode(node, parent, scope) {
    if (node.nodeType === 3) {
      const t = node.nodeValue;
      parent.appendChild(document.createTextNode(t.indexOf('{{') >= 0 ? interp(t, scope) : t));
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.localName;
    if (tag === 'sc-if') {
      const m = (node.getAttribute('value') || '').match(WHOLE);
      const v = m ? lookup(m[1], scope) : node.getAttribute('value');
      if (v) renderChildren(node, parent, scope);
      return;
    }
    if (tag === 'sc-for') {
      const m = (node.getAttribute('list') || '').match(WHOLE);
      const list = m ? lookup(m[1], scope) : [];
      const as = node.getAttribute('as') || 'item';
      (Array.isArray(list) ? list : []).forEach((item, i) => {
        const s = Object.assign({}, scope, { [as]: item, $index: i });
        renderChildren(node, parent, s);
      });
      return;
    }
    const el = node.cloneNode(false);
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name, val = attr.value;
      if (name.startsWith('hint-')) { el.removeAttribute(name); continue; }
      if (/^on[a-z]+$/.test(name)) {
        el.removeAttribute(name);
        const m = val.match(WHOLE);
        if (m) {
          const fn = lookup(m[1], scope);
          if (typeof fn === 'function') el.addEventListener(name.slice(2), fn);
        }
        continue;
      }
      if (val.indexOf('{{') < 0) continue;
      const m = val.match(WHOLE);
      if (m) {
        const v = lookup(m[1], scope);
        if (v == null || v === false) el.removeAttribute(name);
        else el.setAttribute(name, v === true ? '' : String(v));
      } else {
        el.setAttribute(name, interp(val, scope));
      }
    }
    renderChildren(node, el, scope);
    parent.appendChild(el);
  }

  function render() {
    vals = comp.renderVals ? (comp.renderVals() || {}) : {};
    const frag = document.createDocumentFragment();
    renderChildren(tpl.content, frag, {});
    root.replaceChildren(frag);
    if (document.documentElement.classList.contains('nc-m')) sizeBand();
  }

  function isLight(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let t;
    while ((t = w.nextNode())) {
      if (!t.nodeValue.trim()) continue;
      const m = getComputedStyle(t.parentElement).color.match(/\d+(\.\d+)?/g);
      if (!m) return false;
      return (+m[0] + +m[1] + +m[2]) / 3 > 160;
    }
    return false;
  }

  function sizeBand() {
    const art = root.firstElementChild;
    if (!art) return;
    let band = null;
    const flow = [];
    for (const c of Array.from(art.children)) {
      const st = c.getAttribute('style') || '';
      if (c.classList.contains('nc-band') || (st.indexOf('z-index:-1') >= 0 && st.indexOf('position:absolute') >= 0)) { band = c; c.classList.add('nc-band'); continue; }
      if (getComputedStyle(c).position === 'absolute') continue;
      flow.push(c);
    }
    if (!band) return;
    if (!band.dataset.h) band.dataset.h = band.style.height;
    if (!document.documentElement.classList.contains('nc-m')) { band.style.height = band.dataset.h; return; }
    let bottom = 0;
    for (const c of flow) {
      if (!isLight(c)) break;
      bottom = c.getBoundingClientRect().bottom - art.getBoundingClientRect().top;
    }
    if (bottom) band.style.height = Math.ceil(bottom + 16) + 'px';
  }

  function fit() {
    const mobile = window.matchMedia('(max-width: 899px)').matches || (window.screen && window.screen.width < 900);
    document.documentElement.classList.toggle('nc-m', mobile);
    if (mobile) { root.style.zoom = ''; sizeBand(); return; }
    const first = root.firstElementChild;
    const w = first ? (first.offsetWidth || 1440) : 1440;
    const z = Math.min(1, window.innerWidth / w);
    root.style.zoom = z;
    sizeBand();
  }

  function banner() {
    const b = document.createElement('div');
    b.setAttribute('role', 'note');
    b.className = 'nc-note';
    b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9999;background:rgba(6,20,43,0.94);color:#E2EAF6;font:13px/1.4 Inter,Arial,sans-serif;padding:8px 16px;text-align:center;border-top:1px solid rgba(79,216,245,0.4)';
    b.innerHTML = 'Concept demo by Raymond Letourneau · illustrative only, with sample data · not affiliated with or endorsed by NetComm, Zhone or Tellabs · <a href="Main.dc.html" style="color:#7FE3F7">Home</a>';
    document.body.appendChild(b);
    document.body.style.paddingBottom = '40px';
    document.documentElement.style.background = '#06142B';
  }

  function boot() {
    const xdc = document.querySelector('x-dc');
    const script = document.querySelector('script[data-dc-script]');
    if (!xdc || !script) return;
    const html = xdc.innerHTML;
    xdc.remove();
    tpl = document.createElement('template');
    tpl.innerHTML = html;
    const helmet = tpl.content.querySelector('helmet');
    if (helmet) {
      for (const c of Array.from(helmet.childNodes)) {
        if (c.nodeType !== 1) continue;
        const n = document.createElement(c.localName);
        for (const a of Array.from(c.attributes)) n.setAttribute(a.name, a.value);
        n.textContent = c.textContent;
        document.head.appendChild(n);
      }
      helmet.remove();
    }
    let Component;
    try {
      Component = new Function('DCLogic', script.textContent + '\n;return Component;')(DCLogic);
    } catch (e) { console.error(e); return; }
    let props = {};
    try {
      const spec = JSON.parse(script.getAttribute('data-props') || '{}');
      for (const k in spec) if (k[0] !== '$' && spec[k] && 'default' in spec[k]) props[k] = spec[k].default;
    } catch (e) { /* ignore */ }
    const mcss = document.createElement('link');
    mcss.rel = 'stylesheet';
    mcss.href = 'mobile.css';
    mcss.onload = function () { if (root) fit(); };
    document.head.appendChild(mcss);
    root = document.createElement('div');
    root.id = 'dc-root';
    root.style.cssText = 'margin:0 auto;width:max-content';
    document.body.appendChild(root);
    comp = new Component(props);
    render();
    if (comp.componentDidMount) comp.componentDidMount();
    fit();
    window.addEventListener('resize', fit);
    banner();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
