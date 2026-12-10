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
    Agents: ['AI agents', 'Business agents from NetCommAI and network agents from Zhone XtremeAI.'],
    Community: ['Community', 'Where operators talk today, a community board the group could host, and every team helping customers.'],
    Academy: ['Academy', 'Learning paths across NetComm, Zhone and Tellabs, plus proposed NetCommAI tracks for sales, customers and new hires.'],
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
    mcss.href = 'mobile.css?v=20261208b';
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

/* NetCommAI voice guide: browser speech (no AI engine), captions on screen.
   - Mic button or the ▶ button: the page greets the visitor and explains what is on it.
   - Once the guide is on, key buttons and links get a short spoken line.
   - Voice on/off is remembered between pages (where the browser allows). */
(function () {
  'use strict';
  const synth = window.speechSynthesis;
  const page = (location.pathname.split('/').pop() || 'index.html').replace('.dc.html', '').replace('.html', '') || 'Main';

  const INTRO = {
    Main: 'Hi there. One question, three companies, one answer. What are you looking for today? Products, a full solution, or a place to try things out?',
    index: 'Hi, welcome to NetCommAI, the front door for NetComm, Zhone and Tellabs. How can we help you today?',
    Products: 'Fixed wireless, Wi-Fi 7, fibre, Optical LAN and orchestration, all here. Click a product to see it, or ask me which one fits your project.',
    Builder: 'Most projects need more than one product. Tell me your goal and I\'ll show you how the pieces fit together.',
    Map: 'Welcome to the Playground, where you can try before you buy. Build a network, break something on purpose and watch an AI agent find the fix, or set up a sales funnel and build your own agent. Pick a playground, or tap a prompt to get started.',
    Services: 'Every business should be using some AI. Most don\'t know where to start. Here\'s where: services built on the network we already support.',
    Handoff: 'No cold start. Everything you\'ve told me goes straight to the right person. Pick how you\'d like to talk.',
    Teams: 'Welcome to the team side. Here\'s what customers asked this week, and the agents ready to help you act on it.',
    Tech: 'Hands busy? Just talk. Snap a screenshot, tell me what you see, and I\'ll write the job report for you.',
    Prompts: 'This is the prompt library. Every prompt here has been tried by our teams. Copy one, change the details, and run it.',
    Agents: 'These are the AI agents: business agents on the left, and Zhone XtremeAI for the network on the right.',
    Community: 'This is the community page: where operators talk today, and a board the group could host for its customers.',
    Academy: 'Welcome to the Academy. Pick your role, then follow a track: product courses from each company, and new paths for selling the whole group and putting AI to work.',
    Today: 'Here\'s the difference. On the left, the site as it is today. On the right, the same visit with NetCommAI answering, recommending and handing off at any hour.'
  };
  const GO = {
    Main: 'Back to the front door.', Products: 'Opening products across the group.', Builder: 'Let\'s build your solution.',
    Map: 'Taking you to the Playground. Enjoy!', Services: 'Here are our AI services.', Handoff: 'Connecting you with the right specialist.',
    Teams: 'Opening the teams\' workspace.', Tech: 'Opening the field assistant.', Prompts: 'Opening the prompt library.', Community: 'Opening the community page.', Academy: 'Opening the Academy.', Agents: 'Opening the AI agents.', Today: 'Here\'s the site today, and with NetCommAI.'
  };
  const store = {
    get() { try { return localStorage.getItem('ncVoice') !== 'off'; } catch (e) { return true; } },
    set(v) { try { localStorage.setItem('ncVoice', v ? 'on' : 'off'); } catch (e) { /* storage blocked */ } }
  };
  let on = true; // speaker always starts green on every page
  let voice = null;
  function pickVoice() {
    if (!synth) return;
    const vs = synth.getVoices().filter((v) => /^en/i.test(v.lang));
    const pref = [/(Guy|Andrew|Christopher|Davis|Eric|Brian).*Natural/i, /Natural.*(Guy|Andrew|Christopher|Davis|Eric|Brian)/i, /Google UK English Male/i, /Daniel|Alex|Fred|Aaron/i, /Microsoft (David|Mark)/i, /Natural/i, /en-US/i];
    for (const re of pref) { const v = vs.find((x) => re.test(x.name) || re.test(x.lang)); if (v) { voice = v; return; } }
    voice = vs[0] || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }

  const css = document.createElement('style');
  css.textContent = [
    '.nc-vg{position:fixed;left:12px;bottom:6px;z-index:10002;display:flex;align-items:center;gap:8px;max-width:min(450px,70vw);background:rgba(11,33,72,0.94);border:1px solid rgba(79,216,245,0.55);border-radius:999px;padding:7px 8px 7px 14px;color:#E2EAF6;font:500 13px/1.35 Inter,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,0.45),0 0 18px rgba(25,195,230,0.25);backdrop-filter:blur(6px)}',
    '.nc-vg.big{border-radius:16px;bottom:44px}',
    '.nc-vg.min{padding:3px 6px 3px 10px}.nc-vg.min button{padding:3px 9px}',
    '.nc-vg-bars{display:flex;align-items:center;gap:2px;height:16px;flex-shrink:0}',
    '.nc-vg-bars i{display:block;width:3px;height:4px;border-radius:2px;background:#19C3E6}',
    '.nc-vg.talk .nc-vg-bars i{animation:ncvg .9s ease-in-out infinite}',
    '.nc-vg.talk .nc-vg-bars i:nth-child(2){animation-delay:.15s}.nc-vg.talk .nc-vg-bars i:nth-child(3){animation-delay:.3s}.nc-vg.talk .nc-vg-bars i:nth-child(4){animation-delay:.45s}',
    '@keyframes ncvg{0%,100%{height:4px}50%{height:16px}}',
    '.nc-vg-t{flex:1;min-width:0}',
    '.nc-vg button{flex-shrink:0;border:1px solid rgba(79,216,245,0.5);background:rgba(25,195,230,0.12);color:#FFFFFF;border-radius:999px;padding:5px 11px;font:600 12px Inter,Arial,sans-serif;cursor:pointer}',
    '.nc-vg button.nc-vg-x{border:none;background:none;color:#8FA3C2;padding:4px 6px;font-size:15px}',
    '.nc-vg.min .nc-vg-t{display:none}',
    '.nc-vg.ask .nc-vg-play{animation:ncask 1.2s ease-in-out infinite;background:#19C3E6;color:#06142B}',
    '@keyframes ncask{0%,100%{box-shadow:0 0 0 0 rgba(25,195,230,0.7)}50%{box-shadow:0 0 0 8px rgba(25,195,230,0)}}',
    '@media (max-width:767px){.nc-vg,.nc-vg.big{bottom:12px;left:12px;max-width:calc(100vw - 24px);font-size:12px;border-radius:999px}.nc-vg .nc-vg-t{display:none}}'
  ].join('');
  document.head.appendChild(css);

  const box = document.createElement('div');
  box.className = 'nc-vg';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'polite');
  box.innerHTML = '<span class="nc-vg-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="nc-vg-t"></span>' +
    '<button type="button" class="nc-vg-play" aria-label="Hear about this page">▶ Hear</button>' +
    '<button type="button" class="nc-vg-tog" aria-label="Voice guide on or off"></button>' +
    '<button type="button" class="nc-vg-x" aria-label="Hide the voice guide">✕</button>';
  const txt = box.querySelector('.nc-vg-t');
  const tog = box.querySelector('.nc-vg-tog');
  function paintTog() { tog.textContent = on ? '🔊 Voice on' : '🔇 Voice off'; syncSpk(20); }
  paintTog();

  function caption(t, big) { txt.textContent = t; box.classList.remove('min'); box.classList.toggle('big', !!big); }
  let gen = 0;
  let audio = null;
  let pendingIntro = false;
  const CLIPS = ['vg-main', 'vg-products', 'vg-builder', 'vg-map', 'vg-services', 'vg-handoff', 'vg-teams', 'vg-tech',
    'go-main', 'go-products', 'go-builder', 'go-map', 'go-services', 'go-handoff', 'go-teams', 'go-tech', 'go-pdf', 'voice-on', 'br-netcomm', 'br-zhone', 'br-tellabs', 'fund-ca', 'vg-index'];
  function stopAll() { if (synth) synth.cancel(); if (audio) { try { audio.pause(); } catch (e) { /* ignore */ } audio = null; } }
  function say(t, done, clip) {
    const my = ++gen;
    const parts = (t.match(/[^.!?]+[.!?]*/g) || [t]).map((p) => p.trim()).filter(Boolean);
    let finished = false;
    const end = () => { if (finished) return; finished = true; box.classList.remove('talk'); if (done) done(); };
    const settle = () => setTimeout(() => { if (my === gen && !box.classList.contains('talk')) box.classList.add('min'); }, 6000);
    stopAll();
    if (!on) { caption(t, true); box.classList.remove('talk'); if (done) setTimeout(done, 400); return; }
    const speakSynth = () => {
      // No recorded Brian clip for this line: show the words, stay silent (no robot voice).
      if (my !== gen) return;
      caption(t, true); box.classList.remove('talk'); end(); settle();
    };
    if (clip && CLIPS.indexOf(clip) >= 0) {
      const a = new Audio('assets/voice/' + clip + '.mp3?v=20261207h');
      audio = a;
      let fell = false;
      const fallback = (err) => {
        if (fell || my !== gen) return; fell = true; audio = null;
        if (err && err.name === 'NotAllowedError') {
          // Browser blocked autoplay (page just opened): show the line and invite a tap, no robot voice.
          caption(t, true); box.classList.remove('talk'); box.classList.add('ask'); pendingIntro = true; plays = Math.max(0, plays - 1); try { sessionStorage.removeItem('ncHeard_' + page); } catch (e2) { /* storage blocked */ }
          if (done) done();
          return;
        }
        speakSynth();
      };
      caption(parts[0], true);
      a.addEventListener('loadedmetadata', () => {
        if (my !== gen) return;
        const total = parts.reduce((n, p) => n + p.length, 0) || 1;
        let at = 0;
        parts.forEach((p, k) => { const when = at; setTimeout(() => { if (my === gen && !finished) caption(p, true); }, when * 1000); at += a.duration * (p.length / total); if (k === 0) { /* first already shown */ } });
      });
      a.onplay = () => box.classList.add('talk');
      a.onended = () => { if (my === gen) { end(); settle(); } };
      a.onerror = () => fallback();
      const pr = a.play();
      if (pr && pr.catch) pr.catch(fallback);
    } else {
      speakSynth();
    }
    if (done) setTimeout(end, Math.min(4500, 900 + t.length * 55));
  }
  let plays = 0;
  const PLAY_LIMIT = 2;
  function spkState() { try { const c = window.ncComp; if (c && c.state) { if ('spkOff' in c.state) return !c.state.spkOff; if ('rd' in c.state) return !!c.state.rd; } } catch (e) { /* none */ } return null; }
  function syncSpk(n) { try { const c = window.ncComp; if (c && c.state) { if ('spkOff' in c.state) { if (!!c.state.spkOff === on) c.setState({ spkOff: !on }); return; } if ('rd' in c.state) { if (!!c.state.rd !== on) c.setState({ rd: on }); return; } } } catch (e) { /* none */ } if ((n || 0) < 20) setTimeout(() => syncSpk((n || 0) + 1), 150); }
  // Show the page's sound wave while Brian is talking.
  try { new MutationObserver(() => { const c = window.ncComp; const t = box.classList.contains('talk'); if (c && c.state && ('micOn' in c.state) && !!c.state.talking !== t) c.setState({ talking: t }); }).observe(box, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* no observer */ }
  // The mic only does dictation: green = listening and typing into the page's text box, red = off.
  let rec = null;
  function dictBox() {
    const all = [...document.querySelectorAll('input[type=text],textarea')].filter((f) => !f.closest('.nc-shot,.nc-vg') && f.offsetParent);
    return all[0] || null;
  }
  function micRed() { try { const c = window.ncComp; if (c && c.state && c.state.micOn) c.setState({ micOn: false }); } catch (e) { /* none */ } }
  function dictate(start) {
    if (!start) { if (rec) { try { rec.stop(); } catch (e) { /* ignore */ } } rec = null; return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { caption('Speech-to-text needs Chrome, Edge or Safari. You can still type.'); return; }
    gen++; stopAll(); box.classList.remove('talk');
    const field = dictBox();
    const base = field && field.value ? field.value.trim() + ' ' : '';
    const r = new SR(); r.lang = navigator.language || 'en-CA'; r.interimResults = true; r.continuous = true;
    r.onresult = (e) => { let t = ''; for (const res of e.results) t += res[0].transcript; if (field) { field.value = base + t; field.dispatchEvent(new Event('input', { bubbles: true })); } else caption('You said: ' + t, true); };
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') caption('Allow the microphone in your browser to speak instead of typing.'); };
    r.onend = () => { if (rec === r) { rec = null; micRed(); } };
    rec = r;
    if (field) { try { field.focus(); } catch (e) { /* ignore */ } } else caption('Listening…', true);
    try { r.start(); } catch (e) { rec = null; micRed(); }
  }
  function micGreen() { try { const c = window.ncComp; if (c && c.state && ('micOn' in c.state)) return !!c.state.micOn; } catch (e) { /* no mic */ } return true; }
  function intro(fromMic) {
    if (fromMic && !micGreen()) { gen++; stopAll(); box.classList.remove('talk'); caption('The mic is off. Tap it to turn the voice back on.'); return; }
    if (plays >= PLAY_LIMIT) { caption('You\'ve heard this page\'s intro twice. Refresh the page to hear it again.'); box.classList.remove('talk'); return; }
    plays += 1;
    pendingIntro = false;
    try { sessionStorage.setItem('ncHeard_' + page, '1'); } catch (e) { /* storage blocked */ }
    box.classList.remove('ask'); on = true; store.set(true); paintTog(); say(INTRO[page] || INTRO.Main, null, 'vg-' + (INTRO[page] ? page : 'Main').toLowerCase());
  }

  box.querySelector('.nc-vg-play').addEventListener('click', (e) => { e.stopPropagation(); intro(); });
  tog.addEventListener('click', (e) => {
    e.stopPropagation(); on = !on; store.set(on); paintTog();
    if (on) say('Voice guide on. Tap the mic any time and I\'ll talk you through the page.', null, 'voice-on'); else { gen++; stopAll(); box.classList.remove('talk'); caption('Voice guide off.'); }
  });
  box.querySelector('.nc-vg-x').addEventListener('click', (e) => { e.stopPropagation(); stopAll(); box.remove(); });

  function mount() {
    document.body.appendChild(box);
    caption(on ? 'Voice guide is on. Tap ▶ to hear about this page.' : 'Hi, I\'m the NetCommAI voice guide. Tap ▶ or the mic to hear about this page.');
    setTimeout(() => { if (!box.classList.contains('talk')) box.classList.add('min'); }, 9000);
    let arrived = false;
    try { arrived = sessionStorage.getItem('ncVoiceNav') === '1'; sessionStorage.removeItem('ncVoiceNav'); } catch (e) { /* storage blocked */ }
    syncSpk(0);
    let heard = false;
    try { heard = sessionStorage.getItem('ncHeard_' + page) === '1'; } catch (e) { /* storage blocked */ }
    if (on && heard) caption('Welcome back. Tap ▶ to hear about this page again.');
    if (on && !heard) setTimeout(() => { if (!box.classList.contains('talk')) intro(); }, arrived ? 700 : 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();

  // Clicks anywhere on the page (capture, so page handlers can't hide them from us).
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('a,button,[role=button]');
    if (!box.contains(e.target)) box.classList.add('min'); // a click anywhere tucks the caption away
    if (!el && pendingIntro && !box.contains(e.target)) { intro(); return; }
    if (!el || box.contains(el)) return;
    const label = (el.getAttribute('aria-label') || '').toLowerCase();
    if (label === 'microphone on or off') { if (page !== 'Tech') setTimeout(() => dictate(micGreen()), 80); return; }
    if (label === 'voice mode on or off') {
      // Let the page flip its own speaker icon first, then follow it: green = voice on, red = off.
      setTimeout(() => {
        const st = spkState(); on = st === null ? !on : st; store.set(on); paintTog();
        if (on) say('Voice guide on. Tap the mic any time and I\'ll talk you through the page.', null, 'voice-on'); else { gen++; stopAll(); box.classList.remove('talk'); caption('Voice guide off.'); }
      }, 60);
      return;
    }
    if (!on) return;
    if (el.classList.contains('nc-shot-btn')) { say('Preparing your PDF.', null, 'go-pdf'); return; }
    if (/make pdf/i.test(el.textContent || '')) { say('Your PDF is on its way.'); return; }
    const brand = el.querySelector && el.querySelector('img[alt="NetComm"],img[alt="Zhone"],img[alt="Tellabs"]');
    if (brand) {
      const BR = {
        NetComm: 'Here is NetComm. NetComm products: AurusPRO 5G fixed wireless, the NF71 Wi-Fi 7 gateway, and G.fast to carry fibre speeds over existing copper.',
        Zhone: 'Here is Zhone. Zhone products: Velocity OLTs, Helix Wi-Fi 7 ONTs, and Xtreme orchestration to run the whole fibre network.',
        Tellabs: 'Here is Tellabs. Tellabs products: Optical LAN, with OLTs in the core, ONT 180C terminals at the desk, and the Panorama manager to run it all.'
      };
      say(BR[brand.alt] || ('Here is ' + brand.alt + '.'), null, 'br-' + brand.alt.toLowerCase()); return;
    }
    if (/^(ubf|bead|bcp)/i.test((el.textContent || '').trim())) { const tx = (el.textContent || '').trim(); const c = /^ubf/i.test(tx) ? 'ca' : /^bcp/i.test(tx) ? 'au' : 'us'; say('Here is the broadband funding your customers can tap in ' + ({ ca: 'Canada', us: 'the United States', au: 'Australia' })[c] + '.', null, 'fund-' + c); return; }
    const href = el.tagName === 'A' ? (el.getAttribute('href') || '') : '';
    if (pendingIntro && !/\.dc\.html/.test(href)) { intro(); return; }
    const m = href.match(/^([A-Za-z]+)\.dc\.html/);
    if (m && GO[m[1]] && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault(); e.stopPropagation();
      try { sessionStorage.setItem('ncVoiceNav', '1'); } catch (err) { /* storage blocked */ }
      say(GO[m[1]], () => { location.href = href; }, 'go-' + m[1].toLowerCase());
    }
  }, true);
})();
