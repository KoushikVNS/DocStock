/* DocStock app shell: home, router, search palette, smart drop, theme. */
'use strict';
(function () {
  const view = $('#view');
  const TOP = ['compress-pdf', 'merge-pdf', 'pdf-to-word', 'unlock-pdf', 'jpg-to-pdf', 'compress-image', 'ocr-image', 'hindi-typing', 'word-to-pdf', 'heic-to-jpg', 'qr-generator', 'emi-calculator'];
  const byId = Object.fromEntries(FS.tools.map(t => [t.id, t]));
  FS.tools.forEach(t => { t.top = TOP.includes(t.id); });
  const HINDI_ORDER = ['hindi-typing', 'ocr-image', 'ocr-pdf', 'text-to-pdf', 'number-to-words', 'word-to-pdf', 'fill-pdf-form', 'add-text-pdf', 'pdf-to-text', 'pdf-to-word'];
  const inCat = id => id !== 'hindi' ? FS.tools.filter(t => t.cat === id) : FS.tools.filter(t => t.cat === 'hindi' || t.hi).sort((a, b) => ((HINDI_ORDER.indexOf(a.id) + 1) || 99) - ((HINDI_ORDER.indexOf(b.id) + 1) || 99));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  $('#kbdHint').textContent = isMac ? '⌘ K' : 'Ctrl K';
  $('#searchHint').textContent = `Search ${FS.tools.length} tools…`;

  /* ── Theme ── */
  const themeBtn = $('#themeBtn');
  const applyTheme = t => { if (t) document.documentElement.setAttribute('data-theme', t); paintThemeIcon(); };
  const isDark = () => { const a = document.documentElement.getAttribute('data-theme'); return a ? a === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  function paintThemeIcon() { themeBtn.textContent = ''; themeBtn.append(ic(isDark() ? 'sun' : 'moon', 19)); }
  themeBtn.addEventListener('click', () => { const t = isDark() ? 'light' : 'dark'; const go = () => applyTheme(t); if (document.startViewTransition && !reduced) document.startViewTransition(go); else go(); store.set('fs-theme', t); });
  applyTheme(store.get('fs-theme', null));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintThemeIcon);

  /* ── Cards ── */
  function card(t, i = 0) {
    const a = h('a', { class: 'card', href: '#' + t.id, css: `--cat:var(--c-${t.cat});--i:${Math.min(i, 18)}` },
      h('span', { class: 'ico' }, ic(t.icon, 21)),
      h('span', { class: 'card-t' }, t.name, t.top && h('span', { class: 'tag' }, 'Popular')),
      h('span', { class: 'card-d' }, t.desc));
    a.addEventListener('pointermove', e => { const r = a.getBoundingClientRect(); a.style.setProperty('--mx', (e.clientX - r.left) + 'px'); a.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
    a.addEventListener('click', () => { $$('.ico', view).forEach(x => x.style.viewTransitionName = ''); a.querySelector('.ico').style.viewTransitionName = 'tool-ico'; });
    return a;
  }

  /* ── Smart drop: file kinds → suggested tools ── */
  const SUGGEST = {
    pdf: ['compress-pdf', 'merge-pdf', 'unlock-pdf', 'protect-pdf', 'split-pdf', 'pdf-to-word', 'ocr-pdf', 'fill-pdf-form', 'add-text-pdf', 'pdf-to-jpg', 'organize-pdf', 'sign-pdf', 'pdf-watermark', 'page-numbers', 'rotate-pdf', 'delete-pages', 'extract-pages', 'pdf-to-text', 'grayscale-pdf', 'crop-pdf', 'pdf-metadata'],
    image: ['compress-image', 'image-converter', 'ocr-image', 'resize-image', 'crop-image', 'jpg-to-pdf', 'photo-editor', 'remove-exif', 'rotate-image', 'image-watermark', 'blur-area', 'meme-maker', 'round-image', 'color-picker', 'favicon-generator', 'image-base64', 'qr-scanner'],
    heic: ['heic-to-jpg', 'jpg-to-pdf', 'compress-image', 'remove-exif'],
    svg: ['svg-to-png', 'favicon-generator', 'image-converter'],
    audio: ['audio-converter', 'audio-cutter', 'file-hash'],
    video: ['video-to-audio', 'video-to-gif', 'trim-video', 'video-compress', 'video-frames', 'mute-video', 'audio-cutter'],
    xlsx: ['excel-to-csv'], csv: ['csv-to-json', 'csv-to-excel'], json: ['json-formatter', 'json-to-csv', 'json-yaml', 'xml-json', 'csv-to-excel'], xml: ['xml-json'], yaml: ['json-yaml'],
    md: ['markdown-to-pdf', 'markdown-to-html', 'word-counter'], html: ['html-to-markdown', 'text-cleaner'], docx: ['word-to-pdf', 'word-to-text'], zip: ['zip-extract'],
    txt: ['text-to-pdf', 'hindi-typing', 'word-counter', 'text-cleaner', 'line-tools', 'case-converter', 'find-replace'],
    any: ['zip-create', 'file-hash', 'file-base64'],
  };
  function kindOf(f) {
    const e = extOf(f.name), t = f.type || '';
    if (e === 'pdf' || t === 'application/pdf') return 'pdf';
    if (/^(heic|heif)$/.test(e) || /hei[cf]/.test(t)) return 'heic';
    if (e === 'svg' || t === 'image/svg+xml') return 'svg';
    if (t.startsWith('image/') || /^(jpe?g|png|webp|gif|bmp|avif|tiff?)$/.test(e)) return 'image';
    if (t.startsWith('audio/') || /^(mp3|wav|m4a|aac|ogg|oga|flac|opus|amr)$/.test(e)) return 'audio';
    if (t.startsWith('video/') || /^(mp4|mov|webm|mkv|m4v|ogv)$/.test(e)) return 'video';
    if (/^(xlsx|xls|ods|xlsm)$/.test(e)) return 'xlsx';
    if (e === 'csv' || e === 'tsv') return 'csv';
    if (e === 'json') return 'json'; if (e === 'xml' || e === 'rss') return 'xml'; if (/^ya?ml$/.test(e)) return 'yaml';
    if (/^(md|markdown)$/.test(e)) return 'md'; if (/^html?$/.test(e)) return 'html'; if (e === 'docx') return 'docx'; if (e === 'zip') return 'zip';
    if (e === 'txt' || e === 'log' || t.startsWith('text/')) return 'txt';
    return 'any';
  }
  function suggestions(files) {
    const kinds = [...new Set(files.map(kindOf))]; let ids = [];
    if (files.length > 1 && kinds.length === 1 && kinds[0] === 'pdf') ids.push('merge-pdf');
    if (files.length > 1 && kinds.every(k => k === 'image' || k === 'heic')) ids.push('jpg-to-pdf', 'gif-maker', 'merge-images');
    kinds.forEach(k => ids.push(...(SUGGEST[k] || [])));
    if (files.length > 1) ids.push('zip-create');
    ids.push(...SUGGEST.any);
    return [...new Set(ids)].map(id => byId[id]).filter(Boolean);
  }

  /* ── Home ── */
  let homeScroll = 0;
  const PAIRS = [['PDF', 'JPG', 'pdf-to-jpg'], ['JPG', 'PDF', 'jpg-to-pdf'], ['HEIC', 'JPG', 'heic-to-jpg'], ['PNG', 'WEBP', 'image-converter'], ['MP4', 'GIF', 'video-to-gif'], ['MP4', 'MP3', 'video-to-audio'], ['WAV', 'MP3', 'audio-converter'], ['DOCX', 'PDF', 'word-to-pdf'], ['PDF', 'DOCX', 'pdf-to-word'], ['CSV', 'JSON', 'csv-to-json'], ['XLSX', 'CSV', 'excel-to-csv'], ['JSON', 'YAML', 'json-yaml'], ['MD', 'PDF', 'markdown-to-pdf'], ['SVG', 'PNG', 'svg-to-png'], ['XML', 'JSON', 'xml-json'], ['TEXT', 'QR', 'qr-generator'], ['PNG', 'ICO', 'favicon-generator'], ['HTML', 'MD', 'html-to-markdown']];
  function renderHome(anchor) {
    document.title = 'DocStock';
    const tray = buildTray();
    const pairs = PAIRS.map(([a, b, id]) => h('a', { class: 'pair', href: '#' + id, css: `--cat:var(--c-${byId[id].cat})` }, a, ic('arrow', 14), h('em', null, b)));
    const hero = h('section', { class: 'hero' },
      h('div', { class: 'wrap hero-grid' },
        h('div', null,
          h('span', { class: 'eyebrow' }, h('i'), 'Private by design · nothing is uploaded'),
          h('h1', null, 'Every file job, on one ', h('span', { class: 'tape' }, 'workbench'), '.'),
          h('p', { class: 'lede' }, `${FS.tools.length} tools to convert, compress, protect and edit PDFs, images, audio, video, spreadsheets and text — in English, हिंदी and other Indian languages, all inside this browser tab.`),
          h('div', { class: 'hero-stats' }, h('span', null, h('b', null, FS.tools.length), ' tools'), h('span', null, h('b', null, CATS.length), ' categories'), h('span', null, h('b', null, '0'), ' uploads'), h('span', null, h('b', null, '0'), ' sign-ups'))),
        tray),
      h('div', { class: 'conveyor', 'aria-label': 'Popular conversions' }, h('div', { class: 'belt' }, pairs, pairs.map(p => { const c = p.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; return c; }))));
    const chips = [h('button', { type: 'button', class: 'chip', 'data-sec': 'top', css: '--cat:var(--accent-line)' }, h('i'), 'Popular', h('small', null, TOP.length))]
      .concat(CATS.map(c => h('button', { type: 'button', class: 'chip', 'data-sec': c.id, css: `--cat:var(--c-${c.id})` }, h('i'), c.name, h('small', null, inCat(c.id).length))));
    chips.forEach(ch => ch.addEventListener('click', () => { const s = $('#sec-' + ch.dataset.sec); if (!s) return; const g = s.querySelector('.grid.clamp'); if (g) { g.classList.remove('clamp'); const m = s.querySelector('.more-btn'); if (m) m.remove(); } s.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); }));
    const rail = h('nav', { class: 'rail', 'aria-label': 'Tool categories' }, h('div', { class: 'wrap' }, chips));
    const recentIds = store.get('fs-recent', []).filter(id => byId[id]);
    const recent = recentIds.length ? h('section', { class: 'wrap recent' }, h('div', { class: 'sec-head' }, h('h2', { css: 'font-size:20px' }, 'Recently used')), h('div', { class: 'grid' }, recentIds.slice(0, 4).map((id, i) => card(byId[id], i)))) : null;
    /* On phones each section shows 6 tools, with a button for the rest. */
    const clampGrid = cards => { const g = h('div', { class: 'grid' + (cards.length > 6 ? ' clamp' : '') }, cards); if (cards.length <= 6) return [g]; const more = h('button', { type: 'button', class: 'btn btn-ghost more-btn', onclick: () => { g.classList.remove('clamp'); more.remove(); } }, h('span', null, `Show all ${cards.length}`), ic('down', 16)); return [g, more]; };
    const secs = [h('section', { class: 'wrap sec', id: 'sec-top', css: '--cat:var(--accent-line)' }, h('div', { class: 'sec-head' }, h('div', null, h('h2', null, h('span', { class: 'sq' }), 'Popular right now'), h('p', null, 'The jobs people reach for most: shrinking PDFs for email, iPhone photos to JPG, and documents to Word or PDF.'))), clampGrid(TOP.map((id, i) => card(byId[id], i))))]
      .concat(CATS.map(c => {
        const list = inCat(c.id);
        return h('section', { class: 'wrap sec', id: 'sec-' + c.id, css: `--cat:var(--c-${c.id})` },
          h('div', { class: 'sec-head' }, h('div', null, h('h2', null, h('span', { class: 'sq' }), c.title), h('p', null, c.blurb)), h('span', { class: 'count' }, `${list.length} tools`)),
          clampGrid(list.map((t, i) => card(t, i))));
      }));
    append(view, [hero, rail, recent, secs]);
    const io = new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting) { const id = e.target.id.slice(4); chips.forEach(ch => ch.setAttribute('aria-current', String(ch.dataset.sec === id))); const act = chips.find(ch => ch.dataset.sec === id); if (act) { const w = rail.firstChild, wr = w.getBoundingClientRect(), ar = act.getBoundingClientRect(); if (ar.left < wr.left + 8 || ar.right > wr.right - 8) w.scrollBy({ left: ar.left - wr.left - 16, behavior: reduced ? 'auto' : 'smooth' }); } } }); }, { rootMargin: '-45% 0px -50% 0px' });
    secs.forEach(s => io.observe(s)); cleanups.push(() => io.disconnect());
    if (anchor && $('#sec-' + anchor)) requestAnimationFrame(() => $('#sec-' + anchor).scrollIntoView());
    else requestAnimationFrame(() => window.scrollTo(0, homeScroll));
  }
  let trayRef = null;
  function buildTray() {
    const input = h('input', { type: 'file', multiple: true, hidden: true, id: 'app-smartdrop' });
    const inner = h('div', { class: 'tray-in', role: 'button', tabindex: '0', 'aria-label': 'Choose files to find the right tool' },
      h('div', { class: 'tray-ico' }, ic('upload', 30, 2)),
      h('div', { class: 'tray-t' }, IS_TOUCH ? 'Choose a file to see what you can do' : 'Drop any file to see what you can do'),
      h('div', { class: 'tray-s' }, IS_TOUCH ? 'Photos, PDFs, videos or documents — we\'ll suggest the right tools' : 'or click to choose — we\'ll suggest the right tools'),
      h('div', { class: 'tray-fmts' }, ['PDF', 'JPG', 'PNG', 'HEIC', 'MP4', 'MP3', 'DOCX', 'XLSX', 'CSV', 'JSON', 'ZIP'].map(x => h('span', null, x))));
    const tray = h('div', { class: 'tray' }, inner, input);
    inner.addEventListener('click', () => input.click());
    inner.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => { if (input.files.length) showSuggest([...input.files]); input.value = ''; });
    tray.addEventListener('dragover', e => { e.preventDefault(); tray.classList.add('over'); });
    tray.addEventListener('dragleave', e => { if (!tray.contains(e.relatedTarget)) tray.classList.remove('over'); });
    tray.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); tray.classList.remove('over'); hideOverlay(); const f = [...e.dataTransfer.files]; if (f.length) showSuggest(f); });
    function showSuggest(files) {
      const list = suggestions(files), f = files[0];
      const thumb = h('div', { class: 'fthumb' }, (extOf(f.name) || '?').toUpperCase().slice(0, 4));
      if (/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(f.type)) { thumb.textContent = ''; const u = URL.createObjectURL(f); cleanups.push(() => URL.revokeObjectURL(u)); thumb.append(h('img', { src: u, alt: '' })); }
      const box = h('div', { class: 'suggest' },
        h('div', { class: 'suggest-head' }, thumb, h('div', { css: 'min-width:0;flex:1' }, h('b', null, files.length > 1 ? `${files.length} files` : f.name), h('small', null, files.length > 1 ? `${fmtBytes(files.reduce((a, x) => a + x.size, 0))} · pick a tool` : `${fmtBytes(f.size)} · pick a tool`)), UI.iconBtn('x', 'Choose a different file', () => { tray.replaceChildren(inner, input); })),
        h('div', { class: 'suggest-list' }, list.map((t, i) => { const a = h('a', { class: 'sug', href: '#' + t.id, css: `--cat:var(--c-${t.cat});animation-delay:${i * 28}ms` }, h('span', { class: 'ico' }, ic(t.icon, 16)), t.name); a.addEventListener('click', () => { FS.pending = files; }); return a; })));
      tray.replaceChildren(box, input);
    }
    trayRef = { el: tray, showSuggest };
    return tray;
  }

  /* ── Tool page ── */
  function renderTool(t) {
    const c = CAT[t.cat];
    document.title = `${t.name} · DocStock`;
    FS.cur = { id: t.id, urls: [], cleanups: [] }; FS.ctr = 0;
    const T = { tool: t, pending: FS.pending, acceptDrop: null, onCleanup(fn) { FS.cur.cleanups.push(fn); } };
    FS.pending = null; FS.T = T;
    const ws = h('div', { class: 'ws' });
    const related = FS.tools.filter(x => x.cat === t.cat && x.id !== t.id).slice(0, 8);
    const page = h('div', { class: 'wrap tool-page', css: `--cat:var(--c-${t.cat})` },
      h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }, h('a', { href: '#' }, 'All tools'), ic('right', 14), h('a', { href: '#' + t.cat }, c.title), ic('right', 14), h('span', { 'aria-current': 'page' }, t.name)),
      h('header', { class: 'tool-head' }, h('span', { class: 'ico', css: 'view-transition-name:tool-ico' }, ic(t.icon, 30)),
        h('div', { css: 'min-width:0' }, h('h1', null, t.name), h('p', null, t.desc), h('div', { class: 'badges' }, h('span', { class: 'pill' }, ic('shield', 15, 2), 'Runs on your device'), h('span', { class: 'pill' }, ic('bolt', 15, 2), 'No sign-up or watermark')))),
      ws,
      related.length && h('section', { class: 'related' }, h('h2', null, `More in ${c.title}`), h('div', { class: 'grid' }, related.map((x, i) => card(x, i)))));
    view.append(page);
    try { const r = t.mount(ws, T); if (r && r.catch) r.catch(fail); } catch (e) { fail(e); }
    function fail(e) { console.error(e); ws.append(h('div', { class: 'err-box' }, 'This tool hit a problem while opening: ' + errMsg(e))); }
    if (T.pending && T.acceptDrop) { const p = T.pending; T.pending = null; T.acceptDrop(p); }
    const rec = store.get('fs-recent', []).filter(id => id !== t.id); rec.unshift(t.id); store.set('fs-recent', rec.slice(0, 8));
    window.scrollTo(0, 0);
  }

  /* ── Router ── */
  let cleanups = [];
  function teardown() {
    cleanups.forEach(f => { try { f(); } catch { } }); cleanups = [];
    if (FS.cur) { FS.cur.cleanups.forEach(f => { try { f(); } catch { } }); FS.cur.urls.forEach(u => URL.revokeObjectURL(u)); }
    FS.cur = null; FS.T = null; view.textContent = '';
  }
  let onHome = false;
  function route() {
    const id = decodeURIComponent(location.hash.slice(1));
    const t = byId[id];
    if (onHome) homeScroll = window.scrollY;
    let ran = false;
    const render = () => { if (ran) return; ran = true; teardown(); onHome = !t; if (t) renderTool(t); else renderHome(id); };
    if (document.startViewTransition && !reduced && view.childElementCount && document.visibilityState === 'visible') {
      try { document.startViewTransition(render).ready.catch(() => {}); } catch { render(); }
      setTimeout(render, 350); // never wait on a paint that may not come
    } else render();
  }
  window.addEventListener('hashchange', route);

  /* ── Command palette ── */
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function score(t, q) {
    const n = t.name.toLowerCase(), d = `${t.desc} ${t.kw || ''} ${CAT[t.cat].name} ${CAT[t.cat].title}${t.hi ? ' hindi हिंदी indian' : ''}`.toLowerCase(); let s = 0;
    for (const w of q.split(/\s+/).filter(Boolean)) {
      const re = new RegExp('\\b' + escRe(w));
      if (n.startsWith(w)) s += 30; else if (re.test(n)) s += 20; else if (n.includes(w)) s += 12; else if (re.test(d)) s += 6; else if (d.includes(w)) s += 3; else return 0;
    }
    return s + (t.top ? 2 : 0);
  }
  let pal = null;
  function openPalette(q0 = '') {
    if (pal) return;
    const input = h('input', { type: 'search', id: 'app-search', placeholder: 'Search tools — try “compress”, “heic”, “emi” or “qr”', 'aria-label': 'Search tools', autocomplete: 'off', spellcheck: 'false', value: q0, role: 'combobox', 'aria-controls': 'app-plist', 'aria-expanded': 'true' });
    const list = h('div', { class: 'plist', role: 'listbox', id: 'app-plist' });
    const bg = h('div', { class: 'palette-bg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Search tools' }, h('div', { class: 'palette' }, h('div', { class: 'p-top' }, input, h('button', { type: 'button', class: 'p-cancel', onclick: () => close() }, 'Cancel')), list, h('div', { class: 'pfoot' }, h('span', null, h('kbd', null, '↑'), ' ', h('kbd', null, '↓'), ' move'), h('span', null, h('kbd', null, 'Enter'), ' open'), h('span', null, h('kbd', null, 'Esc'), ' close'))));
    let items = [], sel = 0;
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      const rec = store.get('fs-recent', []);
      items = q ? FS.tools.map(t => [t, score(t, q)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x[0]) : [...new Set([...rec, ...TOP])].map(id => byId[id]).filter(Boolean).slice(0, 12);
      sel = 0; list.textContent = '';
      if (!items.length) list.append(h('div', { class: 'empty', css: 'margin:8px' }, `No tool matches “${input.value}”. Try a file type like PDF, PNG or MP3.`));
      items.forEach((t, i) => list.append(h('a', { class: 'pitem', href: '#' + t.id, role: 'option', 'aria-selected': String(i === 0), id: 'app-opt-' + i, css: `--cat:var(--c-${t.cat})`, onclick: close, onmousemove: () => mark(i) }, h('span', { class: 'ico' }, ic(t.icon, 17)), h('div', null, h('b', null, t.name), h('small', null, t.desc)), h('span', { class: 'cat-lbl' }, CAT[t.cat].name))));
    };
    const mark = i => { sel = i; [...list.children].forEach((el, k) => el.setAttribute && el.setAttribute('aria-selected', String(k === i))); const el = list.children[i]; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', 'app-opt-' + i); };
    input.addEventListener('input', draw);
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(items.length - 1, sel + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, sel - 1)); }
      else if (e.key === 'Enter') { e.preventDefault(); if (items[sel]) { close(); location.hash = items[sel].id; } }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
    function close() { if (!pal) return; pal.remove(); pal = null; $('#openSearch').focus({ preventScroll: true }); }
    document.body.append(bg); pal = bg; draw(); input.focus();
  }
  $('#openSearch').addEventListener('click', () => openPalette());
  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); pal ? pal.remove() || (pal = null) : openPalette(); }
    else if (e.key === '/' && !typing && !pal) { e.preventDefault(); openPalette(); }
  });

  /* ── Drop anywhere & paste ── */
  let overlay = null, depth = 0;
  const hasFiles = e => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  function showOverlay() {
    if (overlay) return;
    const msg = FS.T ? (FS.T.acceptDrop ? `Drop to add to ${FS.T.tool.name}` : null) : 'Drop to find the right tool';
    if (!msg) return;
    overlay = h('div', { class: 'drop-overlay' }, h('div', null, msg, h('small', null, 'Your files stay on this device'))); document.body.append(overlay);
  }
  function hideOverlay() { depth = 0; if (overlay) { overlay.remove(); overlay = null; } }
  window.addEventListener('dragenter', e => { if (!hasFiles(e)) return; depth++; showOverlay(); });
  window.addEventListener('dragleave', e => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) hideOverlay(); });
  window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', e => {
    if (!hasFiles(e)) return; e.preventDefault(); hideOverlay();
    const files = [...e.dataTransfer.files]; if (!files.length) return;
    if (FS.T && FS.T.acceptDrop) FS.T.acceptDrop(files);
    else if (!FS.T && trayRef) { trayRef.showSuggest(files); window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); }
  });
  document.addEventListener('paste', e => {
    const files = [...((e.clipboardData && e.clipboardData.files) || [])]; if (!files.length) return;
    const t = e.target; if (/^(INPUT|TEXTAREA)$/.test(t.tagName) && t.type !== 'file') return;
    e.preventDefault();
    const named = files.map(f => f.name && f.name !== 'image.png' ? f : new File([f], `pasted-${Date.now()}.${(f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`, { type: f.type }));
    if (FS.T && FS.T.acceptDrop) { FS.T.acceptDrop(named); toast('Pasted ' + (named.length > 1 ? named.length + ' files' : named[0].name), 'ok', 2000); }
    else if (!FS.T && trayRef) trayRef.showSuggest(named);
  });

  /* Phones: tuck the header away while scrolling down, bring it back on the way up. */
  const small = matchMedia('(max-width: 640px)'); let lastY = window.scrollY, ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY, d = y - lastY;
      if (small.matches && !pal && y > 140 && d > 8) document.body.classList.add('hdr-hidden');
      else if (d < -8 || y < 80 || !small.matches) document.body.classList.remove('hdr-hidden');
      if (Math.abs(d) > 8 || y < 80) lastY = y;
      ticking = false;
    });
  }, { passive: true });

  /* Installable app + offline use (only where service workers are allowed). */
  let installEvt = null;
  const installBtn = $('#installBtn');
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (installBtn) installBtn.hidden = false; });
  if (installBtn) installBtn.addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch { } installEvt = null; installBtn.hidden = true; });
  window.addEventListener('appinstalled', () => { if (installBtn) installBtn.hidden = true; toast('DocStock is installed. Open it from your home screen or apps.', 'ok'); });
  if ('serviceWorker' in navigator && !window.__hostSave && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
  }
  if (/[?&]selftest\b/.test(location.search)) { const sc = document.createElement('script'); sc.src = 'tests/selftest.js'; document.body.append(sc); }

  route();
})();
