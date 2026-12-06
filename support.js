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
  Object.defineProperty(window, 'ncComp', { get: () => comp });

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
    if (document.querySelector('.nc-note')) return;
    const b = document.createElement('div');
    b.setAttribute('role', 'note');
    b.className = 'nc-note';
    b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9999;background:rgba(6,20,43,0.94);color:#E2EAF6;font:13px/1.4 Inter,Arial,sans-serif;padding:8px 16px;text-align:center;border-top:1px solid rgba(79,216,245,0.4)';
    b.innerHTML = 'Concept demo by Raymond Letourneau · illustrative only, with sample data · not affiliated with or endorsed by NetComm, Zhone or Tellabs · <a href="Main.dc.html" style="color:#7FE3F7">Home</a> · <a href="Tech.dc.html" style="color:#7FE3F7">Field assistant</a>';
    const narrow = window.matchMedia('(max-width: 767px)').matches;
    if (narrow) b.style.position = 'static';
    document.body.appendChild(b);
    if (!narrow) document.body.style.paddingBottom = '40px';
    document.documentElement.style.background = '#06142B';
  }

  /* ---------- Screenshot to PDF ---------- */
  const PAGE_INFO = {
    Main: ['Home', 'One front door for NetComm, Zhone and Tellabs. The circle answers by voice or text, 24/7, from approved material.'],
    Products: ['Products across the group', 'Products from all three companies in one place, each with a datasheet visitors can ask questions of.'],
    Services: ['AI services', 'AI services for customers already running NetComm, Zhone or Tellabs equipment.'],
    Handoff: ['Talk to the right specialist', 'The visitor\'s question, the suggested solution and the request go to the right person in the group.'],
    Today: ['Same sites, working harder', 'How NetCommAI adds to the group\'s existing websites without replacing anything.'],
    Teams: ['For our teams', 'Agents each team can switch on, and what the front door saw this week.'],
    Prompts: ['Prompt library', 'Prompts shared by teams across the group; each team decides what it shares.'],
    Builder: ['Solutions', 'Solutions built from the visitor\'s network and goal, across NetComm, Zhone and Tellabs.'],
    Map: ['Network Playground', 'Try campaigns, funnels, agents and a simulated network built from the group\'s products.'],
    Tech: ['Field assistant', 'A technician\'s screenshots and spoken notes, turned into a report with the assistant\'s questions.']
  };
  function pageKey() { const m = location.pathname.match(/([A-Za-z]+)\.dc\.html$/); return m ? m[1] : 'Main'; }

  const libs = {};
  function loadScript(src) {
    if (!libs[src]) libs[src] = new Promise((ok, bad) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = bad; document.head.appendChild(sc); });
    return libs[src];
  }
  function loadPdfLibs() { return Promise.all([loadScript('assets/vendor/html2canvas.min.js'), loadScript('assets/vendor/jspdf.umd.min.js')]); }
  window.ncLoadPdfLibs = loadPdfLibs;

  function stamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return { text: d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), file: d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) };
  }

  // html2canvas fails on gradients drawn on boxes with no width or height; drop those in the copy it renders.
  function safeClone(doc) {
    const win = doc.defaultView;
    const st = doc.createElement('style');
    st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
    doc.head.appendChild(st);
    doc.documentElement.className = document.documentElement.className.replace('nc-shooting', '');
    // The copy rewrites style attributes (adds spaces), which breaks the phone layout's selectors: put the originals back.
    const liveRoot = document.getElementById('dc-root'), copyRoot = doc.getElementById('dc-root');
    if (liveRoot && copyRoot) {
      const a = liveRoot.querySelectorAll('*'), b = copyRoot.querySelectorAll('*');
      if (a.length === b.length) for (let i = 0; i < a.length; i++) { const v = a[i].getAttribute('style'); if (v != null) b[i].setAttribute('style', v); }
    }
    doc.querySelectorAll('*').forEach((n) => {
      const cs = win.getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage.indexOf('gradient') >= 0) {
        const r = n.getBoundingClientRect();
        if (!(r.width >= 1 && r.height >= 1)) n.style.backgroundImage = 'none';
      }
    });
  }
  window.ncSafeClone = safeClone;

  async function captureEl(el) {
    const zoomed = root && root.style.zoom;
    if (zoomed) root.style.zoom = '';
    try {
      const w = Math.max(el.scrollWidth, el.offsetWidth);
      return await window.html2canvas(el, { backgroundColor: '#06142B', scale: Math.min(2, window.devicePixelRatio || 1) , useCORS: true, logging: false, onclone: safeClone, windowWidth: Math.max(w, document.documentElement.clientWidth) });
    } finally { if (zoomed) fit(); }
  }

  // Adds an image to the PDF, fitted to the page width and split over pages if tall.
  function addImagePaged(pdf, canvas, top) {
    const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), m = 36;
    let w = pw - 2 * m, scale = w / canvas.width;
    const fitScale = (ph - m - top) / canvas.height;
    if (canvas.width > canvas.height && fitScale < scale) { scale = fitScale; w = canvas.width * scale; }
    let y = top, srcY = 0;
    while (srcY < canvas.height) {
      const room = ph - m - y;
      const slice = Math.min(canvas.height - srcY, Math.floor(room / scale));
      if (slice < 40 && slice < canvas.height - srcY && y > m) { pdf.addPage(); y = m; continue; }
      const c = document.createElement('canvas'); c.width = canvas.width; c.height = slice;
      c.getContext('2d').drawImage(canvas, 0, srcY, canvas.width, slice, 0, 0, canvas.width, slice);
      pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', m, y, w, slice * scale);
      srcY += slice;
      if (srcY < canvas.height) { pdf.addPage(); y = m; }
    }
  }
  window.ncAddImagePaged = addImagePaged;

  function pdfHeader(pdf, title, lines) {
    const m = 36, pw = pdf.internal.pageSize.getWidth();
    pdf.setFillColor(6, 20, 43); pdf.rect(0, 0, pw, 54, 'F');
    pdf.setTextColor(255, 255, 255); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(15);
    pdf.text('NetComm', m, 33); pdf.setTextColor(25, 195, 230); pdf.text('AI', m + pdf.getTextWidth('NetComm'), 33);
    pdf.setTextColor(201, 214, 234); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9);
    pdf.text('Concept demo · sample data', pw - m, 33, { align: 'right' });
    let y = 80;
    pdf.setTextColor(6, 20, 43); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14); pdf.text(title, m, y); y += 18;
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10); pdf.setTextColor(60, 72, 90);
    for (const l of lines) { const wrapped = pdf.splitTextToSize(l, pw - 2 * m); pdf.text(wrapped, m, y); y += wrapped.length * 13 + 3; }
    return y + 6;
  }
  window.ncPdfHeader = pdfHeader;

  async function shotToPdf(note) {
    await loadPdfLibs();
    const key = pageKey(), info = PAGE_INFO[key] || [document.title, ''], st = stamp();
    const target = (root && root.firstElementChild) || document.querySelector('[data-shot-root]') || document.body;
    document.documentElement.classList.add('nc-shooting');
    let canvas;
    try { canvas = await captureEl(target); } finally { document.documentElement.classList.remove('nc-shooting'); }
    const land = canvas.width > canvas.height;
    const pdf = new window.jspdf.jsPDF({ orientation: land ? 'landscape' : 'portrait', unit: 'pt', format: 'letter' });
    const lines = ['Screen: ' + info[0] + '   ·   Captured: ' + st.text, 'Page: ' + location.href, 'Summary: ' + info[1]];
    if (note) lines.push('Note: ' + note);
    const y = pdfHeader(pdf, 'Screenshot: ' + info[0], lines);
    addImagePaged(pdf, canvas, y);
    pdf.save('NetCommAI ' + info[0] + ' ' + st.file + '.pdf');
  }

  function listen(btn, field) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { btn.title = 'Voice notes need Chrome, Edge or Safari'; btn.disabled = true; btn.style.opacity = '0.4'; return; }
    btn.addEventListener('click', () => {
      if (btn._rec) { btn._rec.stop(); return; }
      const r = new SR(); r.lang = navigator.language || 'en-CA'; r.interimResults = true; r.continuous = false;
      const base = field.value ? field.value.trim() + ' ' : '';
      r.onresult = (e) => { let t = ''; for (const res of e.results) t += res[0].transcript; field.value = base + t; };
      r.onend = () => { btn._rec = null; btn.classList.remove('on'); btn.textContent = '🎙 Speak'; };
      btn._rec = r; btn.classList.add('on'); btn.textContent = '■ Stop'; r.start();
    });
  }
  window.ncListen = listen;

  function shotTool() {
    if (document.querySelector('.nc-shot')) return;
    const css = document.createElement('style');
    css.textContent = [
      '.nc-shot{position:fixed;right:16px;bottom:52px;z-index:10000;font:600 13px/1 Inter,Arial,sans-serif}',
      '@media (max-width:767px){.nc-shot{bottom:12px;right:12px}.nc-shot-btn{padding:8px 12px}}',
      '.nc-shot-btn{display:flex;align-items:center;gap:8px;background:#19C3E6;color:#06142B;border:none;border-radius:999px;padding:10px 16px;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,0.35);font:inherit}',
      '.nc-shot-panel{position:absolute;right:0;bottom:48px;width:300px;max-width:calc(100vw - 32px);background:#0B2148;color:#E2EAF6;border:1px solid rgba(79,216,245,0.5);border-radius:16px;padding:14px;box-shadow:0 12px 34px rgba(0,0,0,0.5);font-weight:400;line-height:1.4;display:none}',
      '.nc-shot.open .nc-shot-panel{display:block}',
      '.nc-shot-panel b{display:block;font-size:14px;margin-bottom:4px;color:#fff}',
      '.nc-shot-panel textarea{width:100%;box-sizing:border-box;min-height:64px;margin:8px 0;border-radius:10px;border:1px solid rgba(255,255,255,0.25);background:#06142B;color:#fff;padding:8px;font:13px/1.4 Inter,Arial,sans-serif;resize:vertical}',
      '.nc-shot-row{display:flex;gap:8px;justify-content:flex-end}',
      '.nc-shot-row button{border-radius:999px;padding:8px 12px;font:600 12.5px Inter,Arial,sans-serif;cursor:pointer;border:1px solid rgba(127,227,247,0.5);background:transparent;color:#E2EAF6}',
      '.nc-shot-row button.go{background:#19C3E6;color:#06142B;border-color:#19C3E6}',
      '.nc-shot-row button.on{background:#2BD47D;color:#06142B}',
      'html.nc-shooting .nc-shot,html.nc-shooting .nc-note{visibility:hidden}',
      '@media (min-width:900px){.nc-shot{right:12px;bottom:5px;z-index:10001}.nc-shot-btn{padding:6px 12px;font-size:12px;box-shadow:none}.nc-shot-panel{bottom:40px}.nc-note{padding-right:200px!important;padding-left:200px!important}}',
      '@media (max-width:899px){.nc-shot{right:10px;bottom:64px}.nc-shot-btn{padding:9px 13px;font-size:12px}}'
    ].join('\n');
    document.head.appendChild(css);
    const w = document.createElement('div');
    w.className = 'nc-shot';
    w.innerHTML = '<div class="nc-shot-panel" role="dialog" aria-label="Screenshot to PDF"><b>Screenshot to PDF</b><span style="font-size:12.5px;color:#C9D6EA">The PDF gets the screen, the date, the page and a short summary. Add a note by typing or speaking, if you like.</span><textarea placeholder="Optional note, e.g. what you want the team to look at"></textarea><div class="nc-shot-row"><button type="button" class="mic">🎙 Speak</button><button type="button" class="cancel">Cancel</button><button type="button" class="go">Make PDF</button></div></div><button type="button" class="nc-shot-btn" aria-label="Screenshot to PDF"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Screenshot to PDF</button>';
    document.body.appendChild(w);
    const field = w.querySelector('textarea'), go = w.querySelector('.go');
    w.querySelector('.nc-shot-btn').addEventListener('click', (e) => { e.stopPropagation(); w.classList.toggle('open'); });
    w.querySelector('.nc-shot-panel').addEventListener('click', (e) => e.stopPropagation());
    w.querySelector('.cancel').addEventListener('click', () => w.classList.remove('open'));
    listen(w.querySelector('.mic'), field);
    go.addEventListener('click', async () => {
      go.disabled = true; go.textContent = 'Making…';
      w.classList.remove('open');
      try { await shotToPdf(field.value.trim()); field.value = ''; }
      catch (e) { console.error(e); alert('Sorry, the PDF could not be made on this browser.'); }
      finally { go.disabled = false; go.textContent = 'Make PDF'; }
    });
  }

  /* ---------- Close pop-ups by tapping outside them, or with Escape ---------- */
  const POPUP_KEYS = { brand: null, banner: false, pmenu: false };
  function popupOpen() {
    if (!comp || !comp.state) return false;
    return Object.keys(POPUP_KEYS).some((k) => comp.state[k]);
  }
  function closePopups() {
    const shot = document.querySelector('.nc-shot.open');
    if (shot) shot.classList.remove('open');
    if (popupOpen()) {
      const patch = {};
      for (const k of Object.keys(POPUP_KEYS)) if (k in comp.state) patch[k] = POPUP_KEYS[k];
      comp.setState(patch);
    }
  }
  // A pop-up here is a floating panel: absolutely placed, raised, with a shadow (brand panel, Prompts menu, product captions).
  function insidePopup(el) {
    for (let n = el, i = 0; n && n !== document.body && i < 14; n = n.parentElement, i++) {
      if (n.classList && (n.classList.contains('nc-shot'))) return true;
      if (n.id === 'dc-root') return false;
      const cs = getComputedStyle(n);
      if (cs.position === 'absolute' && (cs.boxShadow !== 'none' || (parseInt(cs.zIndex, 10) || 0) >= 7)) return true;
    }
    return false;
  }
  function interactive(el) {
    if (el.closest('a,button,input,textarea,select,label,[role="button"]')) return true;
    for (let n = el, i = 0; n && n !== document.body && i < 5; n = n.parentElement, i++) if (getComputedStyle(n).cursor === 'pointer') return true;
    return false;
  }
  function outsideClose() {
    document.addEventListener('pointerdown', (e) => {
      const shot = document.querySelector('.nc-shot.open');
      if (!popupOpen() && !shot) return;
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (insidePopup(t)) {
        // A tap on a pop-up's own text must not close it.
        if (comp) { comp.skipClose = true; setTimeout(() => { comp.skipClose = false; }, 700); }
        return;
      }
      if (interactive(t)) { if (shot && !t.closest('.nc-shot')) shot.classList.remove('open'); return; }
      closePopups();
      if (comp) { comp.skipClose = true; setTimeout(() => { comp.skipClose = false; }, 700); }
    }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePopups(); });
  }

  function tools() { banner(); shotTool(); if (!window.__ncOutside) { window.__ncOutside = true; outsideClose(); } }

  function boot() {
    const xdc = document.querySelector('x-dc');
    const script = document.querySelector('script[data-dc-script]');
    if (!xdc || !script) { tools(); return; }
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
    tools();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
