/* PDF tools — pdf-lib writes, pdf.js reads and renders. */
'use strict';
const PDF_ACCEPT = '.pdf,application/pdf';
const renamed = (f, name) => new File([f], name, { type: f.type });
const ensureExt = (n, e) => (n.toLowerCase().endsWith('.' + e) ? n : n + '.' + e);
function toRanges(idx) {
  const s = [...new Set(idx)].sort((a, b) => a - b); const out = [];
  for (let i = 0; i < s.length; i++) { let j = i; while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++; out.push(j > i ? `${s[i] + 1}-${s[j] + 1}` : `${s[i] + 1}`); i = j; }
  return out.join(', ');
}

/* Visual page grid: select, rotate, pick or reorder pages. */
async function pageGrid(host, file, o = {}) {
  const pdf = await pdfjsDoc(file);
  const N = pdf.numPages, items = [];
  const grid = h('div', { class: 'pgrid', role: o.mode === 'organize' ? 'list' : null });
  host.textContent = ''; host.append(grid);
  const changed = (p) => o.onChange && o.onChange(p);
  for (let i = 0; i < N; i++) {
    const p = { i, rot: 0, sel: false, del: false };
    const pc = h('div', { class: 'pc' });
    const el = h('div', { class: 'pg', tabindex: '0', role: o.mode === 'organize' ? 'listitem' : 'button', 'aria-label': `Page ${i + 1}`, css: `animation-delay:${Math.min(i, 30) * 22}ms` },
      pc, h('div', { class: 'pn' }, `Page ${i + 1}`), h('span', { class: 'tick' }, ic('check', 14, 3)));
    p.el = el; p.pc = pc; el._p = p;
    if (o.mode === 'organize') {
      el.append(h('div', { class: 'pact' },
        UI.iconBtn('left', 'Move page earlier', e => { e.stopPropagation(); moveBy(el, -1); }),
        UI.iconBtn('rotate', 'Rotate page', e => { e.stopPropagation(); rotate(p, 90); }),
        UI.iconBtn('trash', 'Delete or restore page', e => { e.stopPropagation(); p.del = !p.del; el.classList.toggle('del', p.del); changed(); }),
        UI.iconBtn('right', 'Move page later', e => { e.stopPropagation(); moveBy(el, 1); })));
      el.draggable = true; dnd(el);
    }
    el.addEventListener('click', () => {
      if (o.mode === 'rotate') rotate(p, 90);
      else if (o.mode === 'select' || o.mode === 'delete') toggle(p);
      else if (o.mode === 'pick') pick(p);
    });
    el.addEventListener('keydown', e => {
      if (e.target !== el) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
      if (o.mode === 'organize' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); moveBy(el, e.key === 'ArrowLeft' ? -1 : 1); el.focus(); }
    });
    grid.append(el); items.push(p);
  }
  function applyRot(p) { const c = p.pc.firstChild; if (c) c.style.transform = `rotate(${p.rot}deg)${p.rot % 180 ? ` scale(${p.landscape ? 1.25 : .75})` : ''}`; }
  function rotate(p, d) { p.rot = (p.rot + d + 360) % 360; applyRot(p); changed(); }
  function toggle(p, v) { p.sel = v == null ? !p.sel : v; p.el.classList.toggle('sel', p.sel); if (o.mode === 'delete') p.el.classList.toggle('del', p.sel); changed(); }
  function pick(p) { items.forEach(q => { q.sel = q === p; q.el.classList.toggle('sel', q.sel); }); changed(p); }
  let dragEl = null;
  function dnd(el) {
    el.addEventListener('dragstart', e => { dragEl = el; el.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); });
    el.addEventListener('dragend', () => { el.classList.remove('dragging'); dragEl = null; $$('.drop-target', grid).forEach(x => x.classList.remove('drop-target')); });
    el.addEventListener('dragover', e => { if (!dragEl || dragEl === el) return; e.preventDefault(); e.stopPropagation(); el.classList.add('drop-target'); });
    el.addEventListener('dragleave', () => el.classList.remove('drop-target'));
    el.addEventListener('drop', e => {
      if (!dragEl) return; e.preventDefault(); e.stopPropagation(); el.classList.remove('drop-target');
      const kids = [...grid.children], from = kids.indexOf(dragEl), to = kids.indexOf(el), d = dragEl;
      flip(() => { if (from < to) el.after(d); else el.before(d); }); changed();
    });
  }
  function moveBy(el, d) { const kids = [...grid.children], i = kids.indexOf(el), j = i + d; if (j < 0 || j >= kids.length) return; flip(() => { if (d > 0) kids[j].after(el); else kids[j].before(el); }); changed(); }
  function flip(mutate) {
    const kids = [...grid.children], r0 = new Map(kids.map(k => [k, k.getBoundingClientRect()]));
    mutate();
    for (const k of kids) { const a = r0.get(k), b = k.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (dx || dy) k.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  }
  let alive = true;
  (async () => {
    for (const p of items) {
      if (!alive) break;
      try { const page = await pdf.getPage(p.i + 1); const vp = page.getViewport({ scale: 1, rotation: page.rotate }); const c = await renderPage(pdf, p.i + 1, Math.min(2, 180 / vp.width)); p.landscape = c.width > c.height; p.pc.append(c); applyRot(p); } catch { /* skip broken page */ }
      await tick();
    }
  })();
  return {
    pdf, N, items, grid,
    get order() { return [...grid.children].map(el => el._p); },
    get selected() { return items.filter(p => p.sel).map(p => p.i); },
    rotate, toggle, pick,
    rotateAll(d) { items.forEach(p => { p.rot = (p.rot + d + 360) % 360; applyRot(p); }); changed(); },
    selectSet(set) { items.forEach(p => { p.sel = set.has(p.i); p.el.classList.toggle('sel', p.sel); if (o.mode === 'delete') p.el.classList.toggle('del', p.sel); }); },
    destroy() { alive = false; pdf.destroy(); },
  };
}

/* Mount a single-PDF tool that shows a page grid. */
function gridTool(root, T, cfg) {
  let g = null;
  const gridHost = h('div', { class: 'panel' });
  T.onCleanup(() => g && g.destroy());
  const api = UI.fileTool(root, T, Object.assign({
    accept: PDF_ACCEPT, sample: () => Samples.pdf(6),
    main(extra) { extra.append(gridHost); },
    async onFiles(files) {
      if (g) { g.destroy(); g = null; }
      gridHost.hidden = !files.length; if (!files.length) return;
      gridHost.textContent = ''; gridHost.append(h('div', { class: 'hint' }, 'Reading pages…'));
      try {
        const box = h('div');
        gridHost.textContent = '';
        gridHost.append(h('div', { class: 'panel-t' }, h('span', null, cfg.gridTitle || 'Pages'), cfg.gridTools ? cfg.gridTools(() => g) : null), cfg.gridHint && h('p', { class: 'hint', css: 'margin-bottom:12px' }, cfg.gridHint), box);
        g = await pageGrid(box, files[0], { mode: cfg.mode, onChange: p => cfg.onGrid && cfg.onGrid(g, p) });
        cfg.onGridReady && cfg.onGridReady(g);
      } catch (e) { gridHost.textContent = ''; gridHost.append(h('div', { class: 'err-box' }, errMsg(e))); }
    },
  }, cfg, { run: (ctx) => { if (!g) throw new Error('The pages are still loading. Try again in a moment.'); return cfg.run(Object.assign(ctx, { g })); } }));
  return api;
}

tool({
  id: 'merge-pdf', cat: 'pdf', name: 'Merge PDF', icon: 'merge', pop: true,
  desc: 'Combine several PDFs into one file, in the order you choose.', kw: 'join combine append bind',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, multiple: true, sortable: true, min: 2, minMsg: 'Add at least two PDFs to merge.',
      action: 'Merge PDFs', actionIcon: 'merge', zipName: 'merged.zip',
      sample: async () => [renamed(await Samples.pdf(2), 'sample-part-a.pdf'), renamed(await Samples.pdf(3), 'sample-part-b.pdf')],
      options(box) {
        const name = UI.input('name', { value: 'merged.pdf' });
        box.append(UI.field('Output file name', name), h('p', { class: 'hint' }, 'Drag files in the list, or use the arrows, to set the order.'));
        return () => ({ name: ensureExt(name.value.trim() || 'merged', 'pdf') });
      },
      async run({ files, opts, progress, out }) {
        const { PDFDocument } = await lib('pdflib');
        const doc = await PDFDocument.create();
        for (let i = 0; i < files.length; i++) {
          progress(i / files.length, `Adding ${files[i].name}`);
          const src = await pdfLibLoad(files[i]);
          (await doc.copyPages(src, src.getPageIndices())).forEach(p => doc.addPage(p));
          await tick();
        }
        progress(.96, 'Saving…');
        out.add({ name: opts.name, blob: pdfBlob(await doc.save()), note: `${doc.getPageCount()} pages` });
      },
    });
  },
});

tool({
  id: 'split-pdf', cat: 'pdf', name: 'Split PDF', icon: 'split', pop: true,
  desc: 'Cut a PDF into parts by page ranges, every few pages, or one file per page.', kw: 'separate divide break',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Split PDF', actionIcon: 'split', sample: () => Samples.pdf(6),
      options(box) {
        const mode = UI.seg('mode', [['ranges', 'Ranges'], ['every', 'Every N pages'], ['all', 'Each page']], 'ranges', v => { rf.hidden = v !== 'ranges'; nf.hidden = v !== 'every'; });
        const ranges = UI.input('ranges', { value: '1-2, 3-4, 5-', placeholder: '1-3, 4-6, 7-' });
        const n = UI.num('n', 2, { min: 1 });
        const rf = UI.field('Ranges (one file per range)', ranges, 'Example: 1-3, 4, 5- makes three files. "5-" means page 5 to the end.');
        const nf = UI.field('Pages per file', n); nf.hidden = true;
        box.append(UI.field('Split by', mode), rf, nf);
        return () => ({ mode: mode.value, ranges: ranges.value, n: Math.max(1, +n.value || 1) });
      },
      async run({ files, opts, progress, out }) {
        const { PDFDocument } = await lib('pdflib');
        const src = await pdfLibLoad(files[0]); const total = src.getPageCount(); const base = baseName(files[0].name);
        let groups = [];
        if (opts.mode === 'ranges') groups = opts.ranges.split(',').map(s => s.trim()).filter(Boolean).map(s => parseRanges(s, total)).filter(g => g.length);
        else if (opts.mode === 'every') for (let i = 0; i < total; i += opts.n) groups.push(Array.from({ length: Math.min(opts.n, total - i) }, (_, k) => i + k));
        else groups = Array.from({ length: total }, (_, i) => [i]);
        if (!groups.length) throw new Error(`No pages matched. This PDF has ${total} pages.`);
        for (let k = 0; k < groups.length; k++) {
          progress(k / groups.length, `Writing part ${k + 1} of ${groups.length}`);
          const d = await PDFDocument.create();
          (await d.copyPages(src, groups[k])).forEach(p => d.addPage(p));
          const g = groups[k], label = g.length > 1 ? `p${g[0] + 1}-${g[g.length - 1] + 1}` : `p${g[0] + 1}`;
          out.add({ name: `${base}-${label}.pdf`, blob: pdfBlob(await d.save()), note: `${g.length} page${g.length > 1 ? 's' : ''}` });
          await tick();
        }
      },
    });
  },
});

async function rasterizePdf(file, { dpi = 110, quality = .65, gray = false, progress }) {
  const { PDFDocument } = await lib('pdflib');
  const pdf = await pdfjsDoc(file); const out = await PDFDocument.create();
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      progress && progress((n - 1) / pdf.numPages, `Page ${n} of ${pdf.numPages}`);
      const page = await pdf.getPage(n); const vp = page.getViewport({ scale: 1, rotation: page.rotate });
      const c = await renderPage(pdf, n, dpi / 72, { intent: 'print' });
      if (gray) { const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height); const a = d.data; for (let i = 0; i < a.length; i += 4) { const y = a[i] * .299 + a[i + 1] * .587 + a[i + 2] * .114; a[i] = a[i + 1] = a[i + 2] = y; } x.putImageData(d, 0, 0); }
      const jpg = await toBlob(c, 'image/jpeg', quality);
      const img = await out.embedJpg(await jpg.arrayBuffer());
      out.addPage([vp.width, vp.height]).drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      c.width = c.height = 0; await tick();
    }
  } finally { pdf.destroy(); }
  return out.save();
}

tool({
  id: 'compress-pdf', cat: 'pdf', name: 'Compress PDF', icon: 'compress', pop: true,
  desc: 'Shrink PDF file size for email and uploads, with a choice of quality.', kw: 'reduce smaller optimize size shrink',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, multiple: true, action: 'Compress', actionIcon: 'compress', sample: () => Samples.pdf(4), zipName: 'compressed-pdfs.zip',
      options(box) {
        const lvl = UI.seg('lvl', [['lossless', 'Lossless'], ['light', 'Light'], ['medium', 'Medium'], ['strong', 'Strong']], 'medium', v => hint.textContent = HINTS[v]);
        const HINTS = { lossless: 'Rewrites the file structure only. Text stays selectable; savings are usually small.', light: '150 DPI pages at high quality. Good for printing.', medium: '110 DPI pages. Best balance for email and forms.', strong: '72 DPI pages at low quality. Smallest files, for on-screen reading.' };
        const hint = h('p', { class: 'hint' }, HINTS.medium);
        const gray = UI.check('gray', 'Also convert to black & white', false);
        box.append(UI.field('Compression', lvl), hint, gray, h('p', { class: 'note' }, 'Light, Medium and Strong turn each page into an image, so text can no longer be selected or searched.'));
        return () => ({ lvl: lvl.value, gray: gray.checked });
      },
      async run({ files, opts, progress, out }) {
        const P = { light: [150, .8], medium: [110, .62], strong: [72, .42] }[opts.lvl];
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; const step = (a, t) => progress((i + a) / files.length, `${f.name}: ${t}`);
          let blob, note = null;
          if (opts.lvl !== 'lossless') blob = pdfBlob(await rasterizePdf(f, { dpi: P[0], quality: P[1], gray: opts.gray, progress: (a, t) => step(a, t) }));
          if (!blob || blob.size >= f.size) {
            step(.95, 'trying lossless');
            const d = await pdfLibLoad(f); const lossless = pdfBlob(await d.save({ useObjectStreams: true }));
            if (blob && blob.size < f.size) { /* raster won */ }
            else if (lossless.size < f.size) { blob = lossless; note = opts.lvl === 'lossless' ? 'text still selectable' : 'kept text — pages were already compact'; }
            else { blob = f; note = 'already optimized · kept original'; }
          }
          out.add({ name: baseName(f.name) + '-compressed.pdf', blob, orig: f.size, note });
        }
        if (out.items.some((it, k) => it.blob === files[k])) toast('Some files were already as small as they can get.', 'info');
      },
    });
  },
});

tool({
  id: 'organize-pdf', cat: 'pdf', name: 'Organize PDF', icon: 'grid', pop: true,
  desc: 'Reorder, rotate and remove pages visually with drag and drop.', kw: 'reorder rearrange sort pages move',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    gridTool(root, T, {
      mode: 'organize', action: 'Save new PDF', actionIcon: 'check', gridTitle: 'Drag pages to reorder',
      gridHint: 'Hover a page to rotate or delete it. With the keyboard, focus a page and use the left and right arrow keys to move it.',
      gridTools: getG => h('div', { class: 'row' }, UI.btn('Rotate all', { kind: 'ghost', small: true, icon: 'rotate', onClick: () => getG() && getG().rotateAll(90) })),
      async run({ files, g, progress, out }) {
        const { PDFDocument, degrees } = await lib('pdflib');
        const src = await pdfLibLoad(files[0]); const d = await PDFDocument.create();
        const order = g.order.filter(p => !p.del);
        if (!order.length) throw new Error('Every page is marked for deletion. Keep at least one.');
        const pages = await d.copyPages(src, order.map(p => p.i));
        pages.forEach((pg, k) => { const r = order[k].rot; if (r) pg.setRotation(degrees((pg.getRotation().angle + r) % 360)); d.addPage(pg); });
        progress(.9, 'Saving…');
        out.add({ name: baseName(files[0].name) + '-organized.pdf', blob: pdfBlob(await d.save()), note: `${order.length} pages` });
      },
    });
  },
});

tool({
  id: 'rotate-pdf', cat: 'pdf', name: 'Rotate PDF', icon: 'rotate',
  desc: 'Turn every page, or only the pages you click, by 90° steps.', kw: 'turn orientation landscape portrait',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    gridTool(root, T, {
      mode: 'rotate', action: 'Apply rotation', actionIcon: 'rotate', gridTitle: 'Click a page to turn it 90°',
      gridTools: getG => h('div', { class: 'row' },
        UI.btn('All left', { kind: 'ghost', small: true, onClick: () => getG() && getG().rotateAll(-90) }),
        UI.btn('All right', { kind: 'ghost', small: true, onClick: () => getG() && getG().rotateAll(90) })),
      async run({ files, g, out }) {
        const { degrees } = await lib('pdflib');
        const d = await pdfLibLoad(files[0]); const pages = d.getPages();
        g.items.forEach(p => { if (p.rot) pages[p.i].setRotation(degrees((pages[p.i].getRotation().angle + p.rot) % 360)); });
        out.add({ name: baseName(files[0].name) + '-rotated.pdf', blob: pdfBlob(await d.save()) });
      },
    });
  },
});

function rangeSync(box, getG, label) {
  const inp = UI.input('pages', { placeholder: 'e.g. 2, 5-7' });
  inp.addEventListener('input', () => { const g = getG(); if (!g) return; try { g.selectSet(new Set(parseRanges(inp.value, g.N))); inp.classList.remove('bad'); } catch { /* typing */ } });
  box.append(UI.field(label, inp, 'Click pages on the left, or type page numbers here.'));
  return inp;
}

tool({
  id: 'delete-pages', cat: 'pdf', name: 'Delete PDF Pages', icon: 'trash',
  desc: 'Remove blank, duplicate or unwanted pages from a PDF.', kw: 'remove pages cut drop',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    let g = null, inp;
    gridTool(root, T, {
      mode: 'delete', action: 'Delete selected pages', actionIcon: 'trash', gridTitle: 'Click pages to remove',
      onGridReady: x => g = x, onGrid: x => { inp.value = toRanges(x.selected); },
      options(box) { inp = rangeSync(box, () => g, 'Pages to delete'); return () => ({}); },
      async run({ files, g, out }) {
        const del = new Set(g.selected);
        if (!del.size) throw new Error('Select at least one page to delete.');
        if (del.size >= g.N) throw new Error('You can\'t delete every page. Keep at least one.');
        const d = await pdfLibLoad(files[0]);
        [...del].sort((a, b) => b - a).forEach(i => d.removePage(i));
        out.add({ name: baseName(files[0].name) + '-edited.pdf', blob: pdfBlob(await d.save()), note: `${g.N - del.size} pages left` });
      },
    });
  },
});

tool({
  id: 'extract-pages', cat: 'pdf', name: 'Extract PDF Pages', icon: 'extract',
  desc: 'Pull selected pages into a new PDF, together or one file each.', kw: 'select pages save subset',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    let g = null, inp;
    gridTool(root, T, {
      mode: 'select', action: 'Extract pages', actionIcon: 'extract', gridTitle: 'Click pages to keep',
      onGridReady: x => g = x, onGrid: x => { inp.value = toRanges(x.selected); },
      options(box) {
        inp = rangeSync(box, () => g, 'Pages to extract');
        const sep = UI.seg('sep', [['one', 'One PDF'], ['each', 'One PDF per page']], 'one');
        box.append(UI.field('Output', sep));
        return () => ({ sep: sep.value });
      },
      async run({ files, g, opts, out }) {
        const { PDFDocument } = await lib('pdflib');
        const sel = g.selected; if (!sel.length) throw new Error('Select at least one page to extract.');
        const src = await pdfLibLoad(files[0]); const base = baseName(files[0].name);
        const groups = opts.sep === 'each' ? sel.map(i => [i]) : [sel];
        for (const grp of groups) {
          const d = await PDFDocument.create(); (await d.copyPages(src, grp)).forEach(p => d.addPage(p));
          out.add({ name: grp.length === 1 ? `${base}-page-${grp[0] + 1}.pdf` : `${base}-extract.pdf`, blob: pdfBlob(await d.save()), note: `${grp.length} page${grp.length > 1 ? 's' : ''}` });
        }
      },
    });
  },
});

tool({
  id: 'pdf-to-jpg', cat: 'pdf', name: 'PDF to JPG', icon: 'image', pop: true,
  desc: 'Turn each PDF page into a JPG, PNG or WebP image at the resolution you need.', kw: 'pdf to image png convert pages pictures',
  mount(root, T) {
    preload('pdfjs');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Convert pages', actionIcon: 'image', sample: () => Samples.pdf(3), zipName: 'pdf-images.zip',
      options(box) {
        const fmt = UI.seg('fmt', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], 'jpg');
        const dpi = UI.select('dpi', [['72', '72 DPI · screen'], ['150', '150 DPI · standard'], ['200', '200 DPI · sharp'], ['300', '300 DPI · print']], '150');
        const q = UI.range('q', { min: 40, max: 100, value: 88, fmt: v => v + '%' });
        const pages = UI.input('pages', { placeholder: 'All pages, or e.g. 1-3, 6' });
        box.append(UI.field('Format', fmt), UI.field('Resolution', dpi), UI.field('Quality (JPG/WebP)', q), UI.field('Pages', pages));
        return () => ({ fmt: fmt.value, dpi: +dpi.value, q: +q.value / 100, pages: pages.value.trim() });
      },
      async run({ files, opts, progress, out }) {
        const pdf = await pdfjsDoc(files[0]); const base = baseName(files[0].name);
        try {
          const list = opts.pages ? parseRanges(opts.pages, pdf.numPages) : [...Array(pdf.numPages).keys()];
          if (!list.length) throw new Error(`No pages matched. This PDF has ${pdf.numPages} pages.`);
          for (let k = 0; k < list.length; k++) {
            progress(k / list.length, `Rendering page ${list[k] + 1}`);
            const c = await renderPage(pdf, list[k] + 1, opts.dpi / 72, { intent: 'print' });
            const b = await encodeCanvas(c, opts.fmt, opts.q);
            out.add({ name: `${base}-page-${String(list[k] + 1).padStart(2, '0')}.${opts.fmt}`, blob: b, note: `${c.width}×${c.height}` });
            c.width = c.height = 0; await tick();
          }
        } finally { pdf.destroy(); }
      },
    });
  },
});

tool({
  id: 'jpg-to-pdf', cat: 'pdf', name: 'Images to PDF', icon: 'images', pop: true,
  desc: 'Put JPG, PNG, WebP or HEIC photos into one PDF, with page size and margins.', kw: 'jpg to pdf png to pdf photo scan combine pictures',
  mount(root, T) {
    preload('pdflib');
    UI.fileTool(root, T, {
      accept: 'image/*,.heic,.heif', multiple: true, sortable: true, action: 'Create PDF', actionIcon: 'pdf', sample: () => Samples.images(),
      options(box) {
        const size = UI.select('size', [['fit', 'Same as image'], ['a4', 'A4'], ['letter', 'US Letter'], ['legal', 'US Legal']], 'a4');
        const orient = UI.seg('or', [['auto', 'Auto'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], 'auto');
        const margin = UI.seg('m', [['0', 'None'], ['20', 'Small'], ['44', 'Large']], '20');
        const name = UI.input('name', { value: 'images.pdf' });
        box.append(UI.field('Page size', size), UI.field('Orientation', orient), UI.field('Margin', margin), UI.field('File name', name));
        return () => ({ size: size.value, orient: orient.value, margin: +margin.value, name: ensureExt(name.value.trim() || 'images', 'pdf') });
      },
      async run({ files, opts, progress, out }) {
        const { PDFDocument } = await lib('pdflib');
        const d = await PDFDocument.create();
        const SZ = { a4: [595.28, 841.89], letter: [612, 792], legal: [612, 1008] };
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; progress(i / files.length, `Placing ${f.name}`);
          let img;
          if (/jpe?g$/i.test(f.type) || /\.jpe?g$/i.test(f.name)) { try { img = await d.embedJpg(await f.arrayBuffer()); } catch { img = null; } }
          else if (f.type === 'image/png') { try { img = await d.embedPng(await f.arrayBuffer()); } catch { img = null; } }
          if (!img) { const el = await loadImg(f); const { w, h: hh } = imgSize(el); const c = drawToCanvas(el, w, hh, '#ffffff'); img = await d.embedJpg(await (await toBlob(c, 'image/jpeg', .92)).arrayBuffer()); }
          const iw = img.width, ih = img.height, m = opts.margin;
          let pw, ph;
          if (opts.size === 'fit') { const k = Math.min(1, 14000 / Math.max(iw, ih)) * .75; pw = iw * k + 2 * m; ph = ih * k + 2 * m; }
          else { [pw, ph] = SZ[opts.size]; const land = opts.orient === 'landscape' || (opts.orient === 'auto' && iw > ih); if (land) [pw, ph] = [ph, pw]; }
          const k = Math.min((pw - 2 * m) / iw, (ph - 2 * m) / ih);
          const w = iw * k, hh = ih * k;
          d.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - hh) / 2, width: w, height: hh });
          await tick();
        }
        progress(.95, 'Saving…');
        out.add({ name: opts.name, blob: pdfBlob(await d.save()), note: `${files.length} page${files.length > 1 ? 's' : ''}` });
      },
    });
  },
});

/* Draw text that may fall outside WinAnsi: falls back to a PNG of the text. */
async function drawAnyText(doc, page, text, { x, y, size, font, color, opacity = 1, rotate = 0, rgbHex = '#000000' }) {
  const PL = await lib('pdflib');
  try {
    font.encodeText(text);
    page.drawText(text, { x, y, size, font, color, opacity, rotate: PL.degrees(rotate) });
    return font.widthOfTextAtSize(text, size);
  } catch {
    const S = 4, c = makeCanvas(10, 10), cx = c.getContext('2d');
    cx.font = `700 ${size * S}px system-ui, "Noto Sans", sans-serif`;
    const w = Math.ceil(cx.measureText(text).width) + 4; c.width = w; c.height = Math.ceil(size * S * 1.3);
    cx.font = `700 ${size * S}px system-ui, "Noto Sans", sans-serif`; cx.fillStyle = rgbHex; cx.textBaseline = 'alphabetic'; cx.fillText(text, 2, size * S * 1.0);
    const png = await doc.embedPng(await (await toBlob(c, 'image/png')).arrayBuffer());
    page.drawImage(png, { x, y: y - size * .3, width: w / S, height: c.height / S, opacity, rotate: PL.degrees(rotate) });
    return w / S;
  }
}
function hexToRgb01(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

tool({
  id: 'pdf-watermark', cat: 'pdf', name: 'Watermark PDF', icon: 'droplet',
  desc: 'Stamp text like CONFIDENTIAL or DRAFT across pages, centered or tiled.', kw: 'stamp confidential draft overlay text',
  mount(root, T) {
    preload('pdflib');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Add watermark', actionIcon: 'droplet', sample: () => Samples.pdf(3),
      options(box) {
        const text = UI.input('text', { value: 'CONFIDENTIAL' });
        const layout = UI.seg('layout', [['center', 'Center'], ['tile', 'Tiled'], ['bottom', 'Footer']], 'center');
        const size = UI.range('size', { min: 12, max: 120, value: 64, fmt: v => v + ' pt' });
        const op = UI.range('op', { min: 5, max: 100, value: 22, fmt: v => v + '%' });
        const rot = UI.range('rot', { min: -90, max: 90, value: -40, step: 5, fmt: v => v + '°' });
        const col = UI.color('col', '#D0352E');
        const pages = UI.input('pages', { placeholder: 'All pages, or e.g. 1-3' });
        box.append(UI.field('Text', text), UI.field('Layout', layout), UI.field('Size', size), UI.field('Opacity', op), UI.field('Angle', rot), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Color'), col), UI.field('Pages', pages));
        return () => ({ text: text.value || 'CONFIDENTIAL', layout: layout.value, size: +size.value, op: +op.value / 100, rot: +rot.value, col: col.value, pages: pages.value.trim() });
      },
      async run({ files, opts, progress, out }) {
        const PL = await lib('pdflib');
        const d = await pdfLibLoad(files[0]); const font = await d.embedFont(PL.StandardFonts.HelveticaBold);
        const [r, g, b] = hexToRgb01(opts.col); const color = PL.rgb(r, g, b);
        const pages = d.getPages(); const list = opts.pages ? parseRanges(opts.pages, pages.length) : pages.map((_, i) => i);
        let tw; try { tw = font.widthOfTextAtSize(opts.text, opts.size); } catch { tw = opts.text.length * opts.size * .6; }
        for (const i of list) {
          const p = pages[i]; const { width: W, height: H } = p.getSize();
          const th = Math.PI * opts.rot / 180, cos = Math.cos(th), sin = Math.sin(th);
          const at = (cx, cy) => ({ x: cx - tw / 2 * cos + opts.size * .35 * sin, y: cy - tw / 2 * sin - opts.size * .35 * cos });
          const spots = [];
          if (opts.layout === 'center') spots.push(at(W / 2, H / 2));
          else if (opts.layout === 'bottom') spots.push({ x: (W - tw) / 2, y: 28, flat: true });
          else { const sx = tw * Math.abs(cos) + opts.size * 2.2, sy = opts.size * 4; for (let yy = sy / 2; yy < H + sy; yy += sy) for (let xx = ((yy / sy) % 2) * sx / 2; xx < W + sx; xx += sx) spots.push(at(xx, yy)); }
          for (const s of spots) await drawAnyText(d, p, opts.text, { x: s.x, y: s.y, size: opts.layout === 'bottom' ? Math.min(opts.size, 18) : opts.size, font, color, opacity: opts.op, rotate: s.flat ? 0 : opts.rot, rgbHex: opts.col });
          progress(list.indexOf(i) / list.length, `Page ${i + 1}`);
        }
        out.add({ name: baseName(files[0].name) + '-watermarked.pdf', blob: pdfBlob(await d.save()) });
      },
    });
  },
});

tool({
  id: 'page-numbers', cat: 'pdf', name: 'Add Page Numbers', icon: 'numbers',
  desc: 'Number pages with your choice of position, style and starting number.', kw: 'paginate footer header numbering',
  mount(root, T) {
    preload('pdflib');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Add numbers', actionIcon: 'numbers', sample: () => Samples.pdf(5),
      options(box) {
        const pos = UI.select('pos', [['bc', 'Bottom center'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tc', 'Top center'], ['tr', 'Top right'], ['tl', 'Top left']], 'bc');
        const fmt = UI.select('fmt', [['{n}', '1'], ['Page {n}', 'Page 1'], ['Page {n} of {total}', 'Page 1 of 9'], ['{n} / {total}', '1 / 9'], ['- {n} -', '- 1 -']], 'Page {n} of {total}');
        const start = UI.num('start', 1, { min: 0 });
        const size = UI.range('size', { min: 7, max: 24, value: 10, fmt: v => v + ' pt' });
        const skip = UI.check('skip', 'Skip the first page (cover)', false);
        box.append(UI.field('Position', pos), UI.field('Style', fmt), h('div', { class: 'split' }, UI.field('Start at', start), UI.field('Size', size)), skip);
        return () => ({ pos: pos.value, fmt: fmt.value, start: +start.value || 1, size: +size.value, skip: skip.checked });
      },
      async run({ files, opts, out }) {
        const PL = await lib('pdflib');
        const d = await pdfLibLoad(files[0]); const font = await d.embedFont(PL.StandardFonts.Helvetica);
        const pages = d.getPages(); const first = opts.skip ? 1 : 0, total = pages.length - first + opts.start - 1;
        pages.forEach((p, i) => {
          if (i < first) return;
          const txt = opts.fmt.replace('{n}', i - first + opts.start).replace('{total}', total);
          const { width: W, height: H } = p.getSize(); const w = font.widthOfTextAtSize(txt, opts.size), m = 28;
          const x = opts.pos[1] === 'c' ? (W - w) / 2 : opts.pos[1] === 'r' ? W - m - w : m;
          const y = opts.pos[0] === 'b' ? m - opts.size * .2 : H - m - opts.size * .8;
          p.drawText(txt, { x, y, size: opts.size, font, color: PL.rgb(.2, .22, .26) });
        });
        out.add({ name: baseName(files[0].name) + '-numbered.pdf', blob: pdfBlob(await d.save()) });
      },
    });
  },
});

/* Signature pad + placement on a page preview. */
tool({
  id: 'sign-pdf', cat: 'pdf', name: 'Sign PDF', icon: 'pen', pop: true,
  desc: 'Draw, type or upload a signature and place it on any page.', kw: 'signature esign autograph initials fill',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    let pdf = null, pageNo = 1, vp = null, sigURL = null, sigCanvas = null;
    T.onCleanup(() => pdf && pdf.destroy());
    const stageHost = h('div', { class: 'panel' });
    const box = h('div', { class: 'sel-box', css: 'left:55%;top:78%;width:32%;height:10%;box-shadow:none;outline:2px dashed var(--accent-line);border:0;background-size:contain;background-repeat:no-repeat;background-position:center' },
      ...['nw', 'ne', 'sw', 'se'].map(c => h('span', { class: 'hd ' + c, 'data-h': c })));
    const stage = h('div', { class: 'stage' });
    const pageSel = UI.select('page', [['1', 'Page 1']], '1', () => { pageNo = +pageSel.value; showPage(); });
    stageHost.append(h('div', { class: 'panel-t' }, h('span', null, 'Drag the signature into place'), pageSel), stage);
    dragBox(box, stage);
    async function showPage() {
      const c = await renderPage(pdf, pageNo, 1.6); const page = await pdf.getPage(pageNo); vp = page.getViewport({ scale: 1.6, rotation: page.rotate });
      stage.textContent = ''; stage.append(c, box); updateSig();
    }
    // signature sources
    const pad = h('canvas', { class: 'sig-pad', 'aria-label': 'Signature drawing area' });
    const penCol = UI.color('pen', '#1a2a6c', () => {});
    const penW = UI.range('pw', { min: 1, max: 8, value: 3, step: .5, fmt: v => v + ' px' });
    let drawing = false, strokes = 0;
    function padCtx() { const x = pad.getContext('2d'); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = penCol.value; x.lineWidth = +penW.value * (pad.width / pad.clientWidth); return x; }
    function sizePad() { const r = pad.getBoundingClientRect(); if (r.width && pad.width !== Math.round(r.width * 2)) { pad.width = Math.round(r.width * 2); pad.height = Math.round(r.height * 2); strokes = 0; } }
    const pt = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; };
    pad.addEventListener('pointerdown', e => { sizePad(); drawing = true; pad.setPointerCapture(e.pointerId); const x = padCtx(); x.beginPath(); x.moveTo(...pt(e)); x.lineTo(...pt(e)); x.stroke(); strokes++; });
    pad.addEventListener('pointermove', e => { if (!drawing) return; const x = padCtx(); x.lineTo(...pt(e)); x.stroke(); });
    pad.addEventListener('pointerup', () => { drawing = false; fromPad(); });
    function fromPad() { if (!strokes) return; sigCanvas = trimCanvas(pad); updateSig(); }
    const typed = UI.input('typed', { value: '', placeholder: 'Type your name' });
    const fontSel = UI.seg('font', [['Caveat', 'Casual'], ['Dancing Script', 'Script'], ['Georgia', 'Serif']], 'Dancing Script', () => fromType());
    typed.addEventListener('input', () => fromType());
    async function fromType() {
      const t = typed.value.trim(); if (!t) return;
      const fam = fontSel.value; try { await document.fonts.load(`600 80px "${fam}"`); } catch {}
      const c = makeCanvas(1200, 260), x = c.getContext('2d'); x.font = `600 140px "${fam}", cursive`; x.fillStyle = penCol.value; x.textBaseline = 'middle'; x.fillText(t, 20, 135);
      sigCanvas = trimCanvas(c); updateSig();
    }
    const up = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const f = up.files[0]; if (!f) return; const img = await loadImg(f); const { w, h: hh } = imgSize(img); const c = drawToCanvas(img, w, hh); if (knock.checked) knockWhite(c); sigCanvas = trimCanvas(c); updateSig(); up.value = ''; } });
    const knock = UI.check('knock', 'Make white background transparent', true);
    const tabs = UI.tabs([
      ['draw', 'Draw', h('div', { class: 'stack' }, pad, h('div', { class: 'row between' }, h('div', { class: 'row' }, penCol, h('div', { css: 'width:120px' }, penW)), UI.btn('Clear', { kind: 'ghost', small: true, icon: 'eraser', onClick: () => { sizePad(); pad.getContext('2d').clearRect(0, 0, pad.width, pad.height); strokes = 0; } })))],
      ['type', 'Type', h('div', { class: 'stack' }, typed, fontSel)],
      ['upload', 'Upload', h('div', { class: 'stack' }, UI.btn('Choose signature image', { kind: 'ghost', icon: 'upload', onClick: () => up.click() }), knock, up)],
    ], () => requestAnimationFrame(sizePad));
    function updateSig() { if (!sigCanvas) return; sigURL = sigCanvas.toDataURL('image/png'); box.style.backgroundImage = `url(${sigURL})`; const r = sigCanvas.width / sigCanvas.height; const bw = box.offsetWidth || 160; box.style.height = (bw / r) + 'px'; }
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Sign & save PDF', actionIcon: 'pen', sample: () => Samples.pdf(2),
      main(extra) { extra.append(stageHost); },
      async onFiles(files) {
        if (pdf) { pdf.destroy(); pdf = null; }
        if (!files.length) return;
        pdf = await pdfjsDoc(files[0]); pageNo = 1;
        pageSel.textContent = ''; for (let i = 1; i <= pdf.numPages; i++) pageSel.append(h('option', { value: String(i) }, `Page ${i}`));
        await showPage(); requestAnimationFrame(sizePad);
      },
      options(o) {
        const date = UI.check('date', 'Add today\'s date under the signature', false);
        const all = UI.check('all', 'Place on every page', false);
        o.append(h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Signature'), tabs.el), date, all);
        return () => ({ date: date.checked, all: all.checked });
      },
      async run({ files, opts, out }) {
        if (!sigCanvas) throw new Error('Create a signature first: draw it, type it, or upload an image.');
        const PL = await lib('pdflib');
        const d = await pdfLibLoad(files[0]); const png = await d.embedPng(sigURL);
        const c = stage.querySelector('canvas'); const k = c.width / c.clientWidth;
        const bx = box.offsetLeft * k, by = box.offsetTop * k, bw = box.offsetWidth * k, bh = box.offsetHeight * k;
        const font = await d.embedFont(PL.StandardFonts.Helvetica);
        const pages = d.getPages(); const targets = opts.all ? pages.map((_, i) => i) : [pageNo - 1];
        for (const i of targets) {
          const pg = await pdf.getPage(i + 1); const v = pg.getViewport({ scale: 1.6, rotation: pg.rotate });
          const [px, py] = v.convertToPdfPoint(bx, by + bh);
          const w = bw / 1.6, hh = bh / 1.6, rot = pg.rotate || 0;
          pages[i].drawImage(png, { x: px, y: py, width: w, height: hh, rotate: PL.degrees(rot) });
          if (opts.date) { const [dx, dy] = v.convertToPdfPoint(bx, by + bh + 14 * 1.6); pages[i].drawText(new Date().toLocaleDateString(), { x: dx, y: dy, size: 10, font, color: PL.rgb(.25, .27, .3), rotate: PL.degrees(rot) }); }
        }
        out.add({ name: baseName(files[0].name) + '-signed.pdf', blob: pdfBlob(await d.save()) });
      },
    });
  },
});
function trimCanvas(src) {
  const x = src.getContext('2d'); const { width: w, height: hh } = src; const d = x.getImageData(0, 0, w, hh).data;
  let x0 = w, y0 = hh, x1 = 0, y1 = 0;
  for (let y = 0; y < hh; y++) for (let xx = 0; xx < w; xx++) if (d[(y * w + xx) * 4 + 3] > 10) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) return src;
  const pad = 6, c = makeCanvas(x1 - x0 + pad * 2, y1 - y0 + pad * 2); c.getContext('2d').drawImage(src, x0 - pad, y0 - pad, c.width, c.height, 0, 0, c.width, c.height);
  return c;
}
function knockWhite(c) { const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height); const a = d.data; for (let i = 0; i < a.length; i += 4) { const l = Math.min(a[i], a[i + 1], a[i + 2]); if (l > 200) a[i + 3] = Math.max(0, 255 - (l - 200) * 4.6); } x.putImageData(d, 0, 0); }
/* Draggable + resizable box inside a stage (percent-free, pixel based). */
function dragBox(box, stage, o = {}) {
  let mode = null, sx, sy, start;
  box.addEventListener('pointerdown', e => {
    e.preventDefault(); box.setPointerCapture(e.pointerId);
    mode = e.target.dataset.h || 'move'; sx = e.clientX; sy = e.clientY;
    start = { l: box.offsetLeft, t: box.offsetTop, w: box.offsetWidth, h: box.offsetHeight };
  });
  box.addEventListener('pointermove', e => {
    if (!mode) return;
    const W = stage.clientWidth, H = stage.clientHeight, dx = e.clientX - sx, dy = e.clientY - sy;
    let { l, t, w, h: hh } = start; const ar = o.aspect ? o.aspect() : (box.dataset.free ? 0 : start.w / start.h);
    if (mode === 'move') { l = clamp(l + dx, 0, W - w); t = clamp(t + dy, 0, H - hh); }
    else {
      if (mode.includes('e')) w = clamp(start.w + dx, 16, W - l);
      if (mode.includes('w')) { w = clamp(start.w - dx, 16, start.l + start.w); l = start.l + start.w - w; }
      if (mode.includes('s')) hh = clamp(start.h + dy, 16, H - t);
      if (mode.includes('n')) { hh = clamp(start.h - dy, 16, start.t + start.h); t = start.t + start.h - hh; }
      if (ar) { hh = w / ar; if (mode.includes('n')) t = start.t + start.h - hh; if (t + hh > H) { hh = H - t; w = hh * ar; } }
    }
    Object.assign(box.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: hh + 'px' });
    o.onChange && o.onChange();
  });
  const end = () => { if (mode) { mode = null; o.onChange && o.onChange(true); } };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
}

tool({
  id: 'pdf-to-text', cat: 'pdf', name: 'PDF to Text', icon: 'text',
  desc: 'Pull all readable text out of a PDF to copy or save as .txt.', kw: 'extract text copy content txt',
  mount(root, T) {
    preload('pdfjs');
    const ta = UI.textarea('txt', { rows: 16, mono: false, readonly: true });
    const panel = UI.panel(h('span', null, 'Extracted text'), h('div', { class: 'stack' }, ta, h('div', { class: 'row' }, UI.copyBtn(() => ta.value))));
    panel.hidden = true;
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Extract text', actionIcon: 'text', sample: () => Samples.pdf(2),
      main(extra) { extra.append(panel); },
      options(box) { const sep = UI.check('sep', 'Mark where each page starts', true); box.append(sep); return () => ({ sep: sep.checked }); },
      async run({ files, opts, progress, out }) {
        const pdf = await pdfjsDoc(files[0]); let txt = '';
        try {
          for (let n = 1; n <= pdf.numPages; n++) {
            progress(n / pdf.numPages, `Reading page ${n}`);
            const tc = await (await pdf.getPage(n)).getTextContent();
            if (opts.sep) txt += `${n > 1 ? '\n\n' : ''}──── Page ${n} ────\n`;
            for (const it of tc.items) { txt += it.str; if (it.hasEOL) txt += '\n'; }
          }
        } finally { pdf.destroy(); }
        const clean = txt.replace(/[ \t]+\n/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim();
        if (!clean.replace(/──── Page \d+ ────/g, '').trim()) throw new Error('No text found. This PDF is probably scanned images, which needs OCR.');
        ta.value = clean; panel.hidden = false;
        out.add({ name: baseName(files[0].name) + '.txt', blob: new Blob([clean], { type: 'text/plain' }), note: `${clean.split(/\s+/).length.toLocaleString()} words` });
      },
    });
  },
});

tool({
  id: 'pdf-to-word', cat: 'pdf', name: 'PDF to Word', icon: 'word', pop: true,
  desc: 'Convert PDF text into an editable Word document (.docx), keeping headings.', kw: 'pdf to docx doc editable convert word',
  mount(root, T) {
    preload('pdfjs', 'jszip');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Convert to Word', actionIcon: 'word', sample: () => Samples.pdf(2),
      note: 'Text, line breaks and headings carry over. Images, tables and exact layout are not reproduced.',
      async run({ files, progress, out }) {
        const pdf = await pdfjsDoc(files[0]); const paras = []; const heights = [];
        try {
          for (let n = 1; n <= pdf.numPages; n++) {
            progress(n / pdf.numPages * .9, `Reading page ${n}`);
            const tc = await (await pdf.getPage(n)).getTextContent();
            let line = '', hgt = 0;
            const push = () => { const t = line.replace(/\s+/g, ' ').trim(); if (t) { paras.push({ text: t, h: hgt }); heights.push(hgt); } line = ''; hgt = 0; };
            for (const it of tc.items) { line += it.str; hgt = Math.max(hgt, Math.abs(it.transform[3]) || it.height || 0); if (it.hasEOL) push(); }
            push();
            if (n < pdf.numPages) paras.push({ pb: true });
          }
        } finally { pdf.destroy(); }
        if (!heights.length) throw new Error('No text found. This PDF is probably scanned images, which needs OCR.');
        const med = heights.slice().sort((a, b) => a - b)[heights.length >> 1] || 11;
        const doc = paras.map(p => p.pb ? p : p.h > med * 1.25 ? { text: p.text, bold: true, size: Math.min(28, Math.round(p.h)) } : { text: p.text });
        progress(.95, 'Writing .docx');
        out.add({ name: baseName(files[0].name) + '.docx', blob: await makeDocx(doc), note: `${heights.length} paragraphs` });
      },
    });
  },
});

tool({
  id: 'pdf-metadata', cat: 'pdf', name: 'Edit PDF Metadata', icon: 'tag',
  desc: 'View and change title, author, subject and keywords, or strip them all.', kw: 'properties info author title clean',
  mount(root, T) {
    preload('pdflib');
    const F = {};
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Save metadata', actionIcon: 'tag', sample: () => Samples.pdf(1),
      options(box) {
        ['title', 'author', 'subject', 'keywords', 'creator', 'producer'].forEach(k => { F[k] = UI.input(k); box.append(UI.field(k[0].toUpperCase() + k.slice(1), F[k])); });
        F.strip = UI.check('strip', 'Remove all metadata instead', false); box.append(F.strip);
        return () => Object.fromEntries(Object.entries(F).map(([k, v]) => [k, k === 'strip' ? v.checked : v.value]));
      },
      async onFiles(files) {
        if (!files.length) return;
        try { const d = await pdfLibLoad(files[0]); F.title.value = d.getTitle() || ''; F.author.value = d.getAuthor() || ''; F.subject.value = d.getSubject() || ''; F.keywords.value = d.getKeywords() || ''; F.creator.value = d.getCreator() || ''; F.producer.value = d.getProducer() || ''; }
        catch (e) { toast(errMsg(e), 'bad'); }
      },
      async run({ files, opts, out }) {
        const d = await pdfLibLoad(files[0]);
        if (opts.strip) { d.setTitle(''); d.setAuthor(''); d.setSubject(''); d.setKeywords([]); d.setCreator(''); d.setProducer(''); }
        else { d.setTitle(opts.title); d.setAuthor(opts.author); d.setSubject(opts.subject); d.setKeywords(opts.keywords.split(/[,;]\s*/).filter(Boolean)); d.setCreator(opts.creator); d.setProducer(opts.producer); d.setModificationDate(new Date()); }
        out.add({ name: files[0].name.replace(/\.pdf$/i, '') + '-meta.pdf', blob: pdfBlob(await d.save()) });
      },
    });
  },
});

tool({
  id: 'grayscale-pdf', cat: 'pdf', name: 'Grayscale PDF', icon: 'droplet',
  desc: 'Convert a color PDF to black and white to save ink when printing.', kw: 'black white monochrome print ink gray',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Convert to grayscale', actionIcon: 'droplet', sample: () => Samples.pdf(3),
      options(box) { const dpi = UI.select('dpi', [['100', '100 DPI · small file'], ['150', '150 DPI · balanced'], ['220', '220 DPI · sharp print']], '150'); box.append(UI.field('Quality', dpi), h('p', { class: 'hint' }, 'Pages are re-rendered in gray, so text becomes part of the image.')); return () => ({ dpi: +dpi.value }); },
      async run({ files, opts, progress, out }) {
        const bytes = await rasterizePdf(files[0], { dpi: opts.dpi, quality: .78, gray: true, progress });
        out.add({ name: baseName(files[0].name) + '-grayscale.pdf', blob: pdfBlob(bytes), orig: files[0].size });
      },
    });
  },
});

tool({
  id: 'crop-pdf', cat: 'pdf', name: 'Crop PDF Margins', icon: 'crop',
  desc: 'Trim white margins from every page, with a live preview.', kw: 'trim margins cut edges',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    const prev = h('div', { class: 'stage' }); const shade = h('div', { class: 'sel-box', css: 'pointer-events:none' });
    const panel = UI.panel('Preview of page 1', prev); panel.hidden = true;
    let M, pw = 595, ph = 842;
    const upd = () => { if (!M) return; const v = Object.fromEntries(Object.entries(M).map(([k, el]) => [k, (+el.value || 0) * 2.835])); Object.assign(shade.style, { left: v.l / pw * 100 + '%', top: v.t / ph * 100 + '%', width: Math.max(0, 100 - (v.l + v.r) / pw * 100) + '%', height: Math.max(0, 100 - (v.t + v.b) / ph * 100) + '%' }); };
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Crop pages', actionIcon: 'crop', sample: () => Samples.pdf(2),
      main(extra) { extra.append(panel); },
      async onFiles(files) {
        if (!files.length) return;
        const pdf = await pdfjsDoc(files[0]); try { const p = await pdf.getPage(1); const vp = p.getViewport({ scale: 1 }); pw = vp.width; ph = vp.height; const c = await renderPage(pdf, 1, 1.2); prev.textContent = ''; prev.append(c, shade); panel.hidden = false; upd(); } finally { pdf.destroy(); }
      },
      options(box) {
        M = { t: UI.num('t', 15, { min: 0, onInput: () => upd() }), r: UI.num('r', 15, { min: 0, onInput: () => upd() }), b: UI.num('b', 15, { min: 0, onInput: () => upd() }), l: UI.num('l', 15, { min: 0, onInput: () => upd() }) };
        box.append(h('div', { class: 'split' }, UI.field('Top (mm)', M.t), UI.field('Bottom (mm)', M.b), UI.field('Left (mm)', M.l), UI.field('Right (mm)', M.r)));
        return () => Object.fromEntries(Object.entries(M).map(([k, el]) => [k, (+el.value || 0) * 2.835]));
      },
      async run({ files, opts, out }) {
        const d = await pdfLibLoad(files[0]);
        for (const p of d.getPages()) {
          const mb = p.getMediaBox(); const w = mb.width - opts.l - opts.r, hh = mb.height - opts.t - opts.b;
          if (w < 20 || hh < 20) throw new Error('Those margins are larger than the page.');
          p.setMediaBox(mb.x + opts.l, mb.y + opts.b, w, hh); p.setCropBox(mb.x + opts.l, mb.y + opts.b, w, hh);
        }
        out.add({ name: baseName(files[0].name) + '-cropped.pdf', blob: pdfBlob(await d.save()) });
      },
    });
  },
});
