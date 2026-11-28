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
      if (gray) grayCanvas(c);
      const img = await out.embedJpg(await (await toBlob(c, 'image/jpeg', quality)).arrayBuffer());
      out.addPage([vp.width, vp.height]).drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      c.width = c.height = 0; await tick();
    }
  } finally { pdf.destroy(); }
  return out.save();
}
function grayCanvas(c) { const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) a[i] = a[i + 1] = a[i + 2] = a[i] * .299 + a[i + 1] * .587 + a[i + 2] * .114; x.putImageData(d, 0, 0); }
function colorComponents(ctx, cs) {
  const PL = PDFLib, N = n => PL.PDFName.of(n); cs = ctx.lookup(cs);
  if (cs === N('DeviceRGB') || cs === N('CalRGB')) return 3; if (cs === N('DeviceGray') || cs === N('CalGray')) return 1; if (cs === N('DeviceCMYK')) return 4;
  if (cs instanceof PL.PDFArray) { const t = ctx.lookup(cs.get(0)); if (t === N('ICCBased')) { const st = ctx.lookup(cs.get(1)); const n = st && st.dict && ctx.lookup(st.dict.get(N('N'))); return n ? n.asNumber() : 0; } if (t === N('CalRGB')) return 3; if (t === N('CalGray')) return 1; }
  return 0;
}
/* Shrink the photos inside a PDF and keep everything else (text stays selectable). */
async function recompressPdfImages(file, { maxDim, quality, gray }, progress) {
  const PL = await lib('pdflib'); const N = n => PL.PDFName.of(n);
  const doc = await pdfLibLoad(file); const ctx = doc.context;
  const imgs = ctx.enumerateIndirectObjects().filter(([, o]) => o instanceof PL.PDFRawStream && o.dict.get(N('Subtype')) === N('Image'));
  let count = 0;
  for (let i = 0; i < imgs.length; i++) {
    const [ref, s] = imgs[i]; progress && progress(i / Math.max(1, imgs.length), `Image ${i + 1} of ${imgs.length}`);
    try {
      const d = s.dict, look = k => ctx.lookup(d.get(N(k)));
      if (look('ImageMask') === PL.PDFBool.True || d.get(N('Decode')) || look('Mask') instanceof PL.PDFArray) continue;
      const w = look('Width').asNumber(), hgt = look('Height').asNumber(); if (w * hgt < 40000) continue;
      let filt = look('Filter'); if (filt instanceof PL.PDFArray) filt = filt.size() === 1 ? ctx.lookup(filt.get(0)) : null;
      const comps = colorComponents(ctx, d.get(N('ColorSpace'))), bpc = look('BitsPerComponent');
      let src;
      if (filt === N('DCTDecode') && (comps === 1 || comps === 3)) src = await createImageBitmap(new Blob([s.contents], { type: 'image/jpeg' }));
      else if (filt === N('FlateDecode') && !d.get(N('DecodeParms')) && bpc && bpc.asNumber() === 8 && (comps === 1 || comps === 3)) {
        const raw = await inflateZ(s.contents); if (raw.length < w * hgt * comps) continue;
        const rgba = new Uint8ClampedArray(w * hgt * 4);
        for (let p = 0, q = 0; p < w * hgt; p++, q += comps) { const o = p * 4; if (comps === 3) { rgba[o] = raw[q]; rgba[o + 1] = raw[q + 1]; rgba[o + 2] = raw[q + 2]; } else rgba[o] = rgba[o + 1] = rgba[o + 2] = raw[q]; rgba[o + 3] = 255; }
        src = makeCanvas(w, hgt); src.getContext('2d').putImageData(new ImageData(rgba, w, hgt), 0, 0);
      } else continue;
      const k = Math.min(1, maxDim / Math.max(w, hgt)); const c = resizeCanvas(src, Math.round(w * k), Math.round(hgt * k), '#ffffff');
      if (gray) grayCanvas(c);
      const jpg = new Uint8Array(await (await toBlob(c, 'image/jpeg', quality)).arrayBuffer());
      if (jpg.length >= s.contents.length * .92) continue;
      const nd = ctx.obj({ Type: 'XObject', Subtype: 'Image', Width: c.width, Height: c.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode', Length: jpg.length });
      for (const key of ['SMask', 'Interpolate', 'Intent', 'Metadata', 'OC']) { const v = d.get(N(key)); if (v) nd.set(N(key), v); }
      ctx.assign(ref, PL.PDFRawStream.of(nd, jpg)); count++;
    } catch { /* leave this image as it was */ }
    if (i % 3 === 0) await tick();
  }
  return { bytes: await doc.save({ useObjectStreams: true }), count };
}

tool({
  id: 'compress-pdf', cat: 'pdf', name: 'Compress PDF', icon: 'compress', pop: true,
  desc: 'Shrink PDF file size for email and uploads while keeping text selectable.', kw: 'reduce smaller optimize size shrink email upload',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, multiple: true, action: 'Compress', actionIcon: 'compress', sample: () => Samples.pdf(3, true), zipName: 'compressed-pdfs.zip',
      options(box) {
        const H = { smart: 'Shrinks the photos and scans inside the PDF. Text, links and forms stay as they are.', flat: 'Turns every page into an image. Smallest files, but text can no longer be selected or searched.' };
        const hint = h('p', { class: 'hint' }, H.smart);
        const mode = UI.seg('mode', [['smart', 'Keep text'], ['flat', 'Flatten pages']], 'smart', v => hint.textContent = H[v]);
        const lvl = UI.seg('lvl', [['light', 'Light'], ['medium', 'Medium'], ['strong', 'Strong']], 'medium');
        const gray = UI.check('gray', 'Also convert to black & white', false);
        box.append(UI.field('Method', mode), hint, UI.field('Strength', lvl, 'Light keeps print quality. Strong is for reading on screen.'), gray);
        return () => ({ mode: mode.value, lvl: lvl.value, gray: gray.checked });
      },
      async run({ files, opts, progress, out }) {
        const L = { light: [2400, .82, 150, .8], medium: [1600, .66, 110, .62], strong: [1100, .5, 72, .42] }[opts.lvl];
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; const step = (a, t) => progress((i + a) / files.length, `${f.name}: ${t}`);
          const cands = [];
          if (opts.mode === 'smart') {
            const r = await recompressPdfImages(f, { maxDim: L[0], quality: L[1], gray: opts.gray }, (a, t) => step(a * .9, t));
            cands.push({ blob: pdfBlob(r.bytes), note: r.count ? `${r.count} image${r.count > 1 ? 's' : ''} shrunk · text kept` : 'no photos inside · text kept' });
          } else cands.push({ blob: pdfBlob(await rasterizePdf(f, { dpi: L[2], quality: L[3], gray: opts.gray, progress: (a, t) => step(a * .9, t) })), note: 'pages flattened' });
          cands.sort((a, b) => a.blob.size - b.blob.size);
          let best = cands[0];
          if (best.blob.size >= f.size) best = { blob: f, note: 'already optimized · kept original' };
          out.add({ name: baseName(f.name) + '-compressed.pdf', blob: best.blob, orig: f.size, note: best.note });
        }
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

/* Draw text that may be Hindi or any Indian script; falls back to a picture of the text when offline. */
async function drawTextSmart(doc, page, text, o) {
  const kit = doc.__kit || (doc.__kit = await pdfTextKit(doc));
  try { await kit.prepare(text); if (kit.covered(text)) return kit.draw(page, text, o); } catch { }
  const PL = await lib('pdflib'), S = 4, c = makeCanvas(10, 10), cx = c.getContext('2d'), font = `${o.bold ? 700 : 400} ${o.size * S}px "Noto Sans Devanagari", system-ui, sans-serif`;
  cx.font = font; const w = Math.ceil(cx.measureText(text).width) + 4; c.width = w; c.height = Math.ceil(o.size * S * 1.4);
  cx.font = font; cx.fillStyle = o.hex || '#000'; cx.textBaseline = 'alphabetic'; cx.fillText(text, 2, o.size * S * 1.05);
  const png = await doc.embedPng(await (await toBlob(c, 'image/png')).arrayBuffer());
  page.drawImage(png, { x: o.x, y: o.y - o.size * .35, width: w / S, height: c.height / S, opacity: o.opacity, rotate: PL.degrees(o.rotate || 0) });
  return w / S;
}
async function textWidthSmart(doc, text, size, bold = true) {
  const kit = doc.__kit || (doc.__kit = await pdfTextKit(doc));
  try { await kit.prepare(text); if (kit.covered(text)) return kit.width(text, size, bold); } catch { }
  const cx = makeCanvas(1, 1).getContext('2d'); cx.font = `${bold ? 700 : 400} ${size}px "Noto Sans Devanagari", system-ui, sans-serif`; return cx.measureText(text).width;
}
const toDevaDigits = s => String(s).replace(/\d/g, d => '०१२३४५६७८९'[d]);
function hexToRgb01(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

tool({
  id: 'pdf-watermark', cat: 'pdf', name: 'Watermark PDF', icon: 'droplet', hi: true,
  desc: 'Stamp text in Hindi or English, or your logo, across pages — centered or tiled.', kw: 'stamp confidential draft overlay text logo hindi',
  mount(root, T) {
    preload('pdflib');
    let logo = null;
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Add watermark', actionIcon: 'droplet', sample: () => Samples.pdf(3),
      options(box) {
        const kind = UI.seg('kind', [['text', 'Text'], ['logo', 'Logo image']], 'text', v => { tf.hidden = v !== 'text'; lf.hidden = v !== 'logo'; });
        const text = UI.input('text', { value: 'CONFIDENTIAL · गोपनीय' });
        const col = UI.color('col', '#D0352E');
        const tf = h('div', { class: 'stack' }, UI.field('Text', text, 'Hindi and other Indian languages work.'), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Color'), col));
        const lin = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { logo = lin.files[0] || null; lbtn.querySelector('span').textContent = logo ? logo.name : 'Choose logo'; } });
        const lbtn = UI.btn('Choose logo', { kind: 'ghost', small: true, icon: 'upload', onClick: () => lin.click() });
        const lf = h('div', { class: 'row' }, lbtn, lin); lf.hidden = true;
        const layout = UI.seg('layout', [['center', 'Center'], ['tile', 'Tiled'], ['bottom', 'Footer']], 'center');
        const size = UI.range('size', { min: 10, max: 120, value: 54, fmt: v => v + ' pt' });
        const op = UI.range('op', { min: 5, max: 100, value: 22, fmt: v => v + '%' });
        const rot = UI.range('rot', { min: -90, max: 90, value: -40, step: 5, fmt: v => v + '°' });
        const pages = UI.input('pages', { placeholder: 'All pages, or e.g. 1-3' });
        box.append(UI.field('Watermark', kind), tf, lf, UI.field('Layout', layout), UI.field('Size', size, 'For a logo, the width is four times this.'), UI.field('Opacity', op), UI.field('Angle', rot), UI.field('Pages', pages));
        return () => ({ kind: kind.value, text: text.value || 'CONFIDENTIAL', layout: layout.value, size: +size.value, op: +op.value / 100, rot: +rot.value, col: col.value, pages: pages.value.trim() });
      },
      async run({ files, opts, progress, out }) {
        const PL = await lib('pdflib');
        if (opts.kind === 'logo' && !logo) throw new Error('Choose a logo image first.');
        const d = await pdfLibLoad(files[0]); const [r, g, b] = hexToRgb01(opts.col); const color = PL.rgb(r, g, b);
        const pages = d.getPages(); const list = opts.pages ? parseRanges(opts.pages, pages.length) : pages.map((_, i) => i);
        const img = opts.kind === 'logo' ? await embedImageAny(d, logo) : null;
        if (opts.kind === 'logo' && !img) throw new Error('That logo image couldn\'t be read.');
        const tw0 = img ? 0 : await textWidthSmart(d, opts.text, opts.size);
        for (let n = 0; n < list.length; n++) {
          const p = pages[list[n]]; const { width: W, height: H } = p.getSize();
          const foot = opts.layout === 'bottom';
          const sz = foot && !img ? Math.min(opts.size, 18) : opts.size;
          const w = img ? opts.size * 4 : tw0 * sz / opts.size, hh = img ? w * img.height / img.width : sz;
          const ang = foot ? 0 : opts.rot, t = ang * Math.PI / 180, cos = Math.cos(t), sin = Math.sin(t), off = img ? .5 : .35;
          const at = (cx, cy) => ({ x: cx - w / 2 * cos + hh * off * sin, y: cy - w / 2 * sin - hh * off * cos });
          const spots = [];
          if (opts.layout === 'center') spots.push(at(W / 2, H / 2));
          else if (foot) spots.push({ x: (W - w) / 2, y: 26 });
          else { const sx = w * Math.abs(cos) + hh * 2.2 + 30, sy = hh * 3.6 + 24; for (let yy = sy / 2, row = 0; yy < H + sy; yy += sy, row++) for (let xx = (row % 2) * sx / 2; xx < W + sx; xx += sx) spots.push(at(xx, yy)); }
          for (const s of spots) {
            if (img) p.drawImage(img, { x: s.x, y: s.y, width: w, height: hh, opacity: opts.op, rotate: PL.degrees(ang) });
            else await drawTextSmart(d, p, opts.text, { x: s.x, y: s.y, size: sz, bold: true, color, opacity: opts.op, rotate: ang, hex: opts.col });
          }
          progress((n + 1) / list.length, `Page ${list[n] + 1}`);
        }
        out.add({ name: baseName(files[0].name) + '-watermarked.pdf', blob: pdfBlob(await d.save()) });
      },
    });
  },
});

tool({
  id: 'page-numbers', cat: 'pdf', name: 'Add Page Numbers', icon: 'numbers', hi: true,
  desc: 'Number pages with English or Hindi numerals, in the position and style you choose.', kw: 'paginate footer header numbering hindi',
  mount(root, T) {
    preload('pdflib');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Add numbers', actionIcon: 'numbers', sample: () => Samples.pdf(5),
      options(box) {
        const pos = UI.select('pos', [['bc', 'Bottom center'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tc', 'Top center'], ['tr', 'Top right'], ['tl', 'Top left']], 'bc');
        const fmt = UI.select('fmt', [['{n}', '1'], ['Page {n}', 'Page 1'], ['Page {n} of {total}', 'Page 1 of 9'], ['{n} / {total}', '1 / 9'], ['- {n} -', '- 1 -'], ['पृष्ठ {n}', 'पृष्ठ 1'], ['पृष्ठ {n} / {total}', 'पृष्ठ 1 / 9']], 'Page {n} of {total}');
        const digits = UI.seg('dig', [['latin', '1 2 3'], ['deva', '१ २ ३']], 'latin');
        const start = UI.num('start', 1, { min: 0 });
        const size = UI.range('size', { min: 7, max: 24, value: 10, fmt: v => v + ' pt' });
        const skip = UI.check('skip', 'Skip the first page (cover)', false);
        box.append(UI.field('Position', pos), UI.field('Style', fmt), UI.field('Numerals', digits), h('div', { class: 'split' }, UI.field('Start at', start), UI.field('Size', size)), skip);
        return () => ({ pos: pos.value, fmt: fmt.value, deva: digits.value === 'deva', start: +start.value || 1, size: +size.value, skip: skip.checked });
      },
      async run({ files, opts, out }) {
        const PL = await lib('pdflib');
        const d = await pdfLibLoad(files[0]); const color = PL.rgb(.2, .22, .26);
        const pages = d.getPages(); const first = opts.skip ? 1 : 0, total = pages.length - first + opts.start - 1;
        for (let i = first; i < pages.length; i++) {
          let txt = opts.fmt.replace('{n}', i - first + opts.start).replace('{total}', total); if (opts.deva) txt = toDevaDigits(txt);
          const p = pages[i]; const { width: W, height: H } = p.getSize(); const w = await textWidthSmart(d, txt, opts.size, false), m = 28;
          const x = opts.pos[1] === 'c' ? (W - w) / 2 : opts.pos[1] === 'r' ? W - m - w : m;
          const y = opts.pos[0] === 'b' ? m - opts.size * .2 : H - m - opts.size * .8;
          await drawTextSmart(d, p, txt, { x, y, size: opts.size, color, hex: '#33383f' });
        }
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
        const pages = d.getPages(); const targets = opts.all ? pages.map((_, i) => i) : [pageNo - 1];
        for (const i of targets) {
          const pg = await pdf.getPage(i + 1); const v = pg.getViewport({ scale: 1.6, rotation: pg.rotate });
          const [px, py] = v.convertToPdfPoint(bx, by + bh);
          const w = bw / 1.6, hh = bh / 1.6, rot = pg.rotate || 0;
          pages[i].drawImage(png, { x: px, y: py, width: w, height: hh, rotate: PL.degrees(rot) });
          if (opts.date) { const [dx, dy] = v.convertToPdfPoint(bx, by + bh + 14 * 1.6); await drawTextSmart(d, pages[i], new Date().toLocaleDateString(), { x: dx, y: dy, size: 10, color: PL.rgb(.25, .27, .3), hex: '#40454d', rotate: rot }); }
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

/* Text lines of a page, with their height and position. */
async function pdfLines(pdf, n) {
  const tc = await (await pdf.getPage(n)).getTextContent(); const lines = []; let cur = null;
  for (const it of tc.items) {
    if (!cur) cur = { text: '', y: it.transform ? it.transform[5] : 0, h: 0 };
    cur.text += it.str; cur.h = Math.max(cur.h, Math.abs(it.transform ? it.transform[3] : 0) || it.height || 0);
    if (it.hasEOL) { lines.push(cur); cur = null; }
  }
  if (cur) lines.push(cur);
  return lines.map(l => Object.assign(l, { text: l.text.replace(/[ \t]+/g, ' ').trim() })).filter(l => l.text);
}
function scannedNote(getFile) {
  const el = h('div', { class: 'note', hidden: true }, h('b', null, 'No text found. '), 'This looks like a scanned PDF, which needs OCR to read. ',
    h('button', { type: 'button', class: 'btn btn-primary btn-sm', css: 'margin-top:8px', onclick: () => { FS.pending = [getFile()]; location.hash = 'ocr-pdf'; } }, ic('scan', 16), h('span', null, 'Read it with OCR (Hindi + English)')));
  return el;
}

tool({
  id: 'pdf-to-text', cat: 'pdf', name: 'PDF to Text', icon: 'text', hi: true,
  desc: 'Pull all readable text out of a PDF — Hindi included — to copy or save as .txt.', kw: 'extract text copy content txt hindi',
  mount(root, T) {
    preload('pdfjs');
    let file = null;
    const ta = UI.textarea('txt', { rows: 16, mono: false, readonly: true });
    const panel = UI.panel(h('span', null, 'Extracted text'), h('div', { class: 'stack' }, ta, h('div', { class: 'row' }, UI.copyBtn(() => ta.value))));
    const note = scannedNote(() => file); panel.hidden = true;
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Extract text', actionIcon: 'text', sample: () => Samples.pdf(2),
      main(extra) { extra.append(note, panel); },
      onFiles(files) { file = files[0]; note.hidden = true; panel.hidden = true; },
      options(box) { const sep = UI.check('sep', 'Mark where each page starts', true), fix = UI.check('fix', 'Fix Hindi letter order (ि and joined letters)', true); box.append(sep, fix); return () => ({ sep: sep.checked, fix: fix.checked }); },
      async run({ files, opts, progress, out }) {
        const pdf = await pdfjsDoc(files[0]); let txt = '';
        try {
          for (let n = 1; n <= pdf.numPages; n++) {
            progress(n / pdf.numPages, `Reading page ${n}`);
            if (opts.sep) txt += `${n > 1 ? '\n\n' : ''}──── Page ${n} ────\n`;
            txt += (await pdfLines(pdf, n)).map(l => l.text).join('\n');
          }
        } finally { pdf.destroy(); }
        if (opts.fix) txt = fixIndicExtraction(txt);
        const clean = txt.replace(/\n{4,}/g, '\n\n\n').trim();
        if (!clean.replace(/──── Page \d+ ────/g, '').trim()) { note.hidden = false; panel.hidden = true; return; }
        ta.value = clean; panel.hidden = false;
        out.add({ name: baseName(files[0].name) + '.txt', blob: new Blob([clean], { type: 'text/plain' }), note: `${clean.split(/\s+/).length.toLocaleString()} words` });
      },
    });
  },
});

tool({
  id: 'pdf-to-word', cat: 'pdf', name: 'PDF to Word', icon: 'word', pop: true, hi: true,
  desc: 'Convert PDF text into an editable Word document (.docx), keeping headings and paragraphs.', kw: 'pdf to docx doc editable convert word hindi',
  mount(root, T) {
    preload('pdfjs', 'jszip');
    let file = null; const note = scannedNote(() => file);
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Convert to Word', actionIcon: 'word', sample: () => Samples.pdf(2),
      note: 'Text, paragraphs and headings carry over. Images, tables and exact layout are not reproduced. For scanned PDFs, use OCR.',
      main(extra) { extra.append(note); }, onFiles(files) { file = files[0]; note.hidden = true; },
      options(box) { const fix = UI.check('fix', 'Fix Hindi letter order (ि and joined letters)', true); box.append(fix); return () => ({ fix: fix.checked }); },
      async run({ files, opts, progress, out }) {
        const pdf = await pdfjsDoc(files[0]); const pages = [];
        try { for (let n = 1; n <= pdf.numPages; n++) { progress(n / pdf.numPages * .9, `Reading page ${n}`); pages.push(await pdfLines(pdf, n)); } } finally { pdf.destroy(); }
        const heights = pages.flat().map(l => l.h).filter(Boolean).sort((a, b) => a - b);
        if (!heights.length) { note.hidden = false; return; }
        const med = heights[heights.length >> 1] || 11, paras = [];
        pages.forEach((lines, pi) => {
          let cur = null;
          for (const l of lines) {
            const t = opts.fix ? fixIndicExtraction(l.text) : l.text, head = l.h > med * 1.25;
            const join = cur && !head && !cur.head && Math.abs(cur.h - l.h) < med * .3 && cur.y - l.y > 0 && cur.y - l.y < cur.h * 1.8;
            if (join) { cur.text = /[A-Za-z]-$/.test(cur.text) ? cur.text.slice(0, -1) + t : cur.text + ' ' + t; cur.y = l.y; }
            else { if (cur) paras.push(cur); cur = { text: t, y: l.y, h: l.h, head }; }
          }
          if (cur) paras.push(cur);
          if (pi < pages.length - 1) paras.push({ pb: true });
        });
        const doc = paras.map(p => p.pb ? p : p.head ? { text: p.text, bold: true, size: Math.min(28, Math.round(p.h)) } : { text: p.text });
        progress(.95, 'Writing .docx');
        out.add({ name: baseName(files[0].name) + '.docx', blob: await makeDocx(doc), note: `${paras.filter(p => !p.pb).length} paragraphs` });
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

tool({
  id: 'protect-pdf', cat: 'pdf', name: 'Protect PDF', icon: 'lock', pop: true,
  desc: 'Add a password to a PDF with AES-256 encryption, and choose what others may do with it.', kw: 'password encrypt lock secure protect',
  mount(root, T) {
    preload('pdflib', 'md5');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Protect PDF', actionIcon: 'lock', sample: () => Samples.pdf(2),
      options(box) {
        const p1 = UI.input('pw', { type: 'password', placeholder: 'Password' }), p2 = UI.input('pw2', { type: 'password', placeholder: 'Type it again' });
        const show = UI.check('show', 'Show password', false, () => { p1.type = p2.type = show.checked ? 'text' : 'password'; });
        const own = UI.input('owner', { type: 'password', placeholder: 'Optional' });
        const pr = UI.check('print', 'Allow printing', true), cp = UI.check('copy', 'Allow copying text', true), md = UI.check('modify', 'Allow editing pages', true), an = UI.check('annot', 'Allow comments and form filling', true);
        box.append(UI.field('Password to open the PDF', p1), p2, show, UI.field('Owner password', own, 'Lets you change these permissions later. Leave empty to use the same password.'), h('span', { class: 'lbl' }, 'Permissions'), pr, cp, md, an, h('p', { class: 'hint' }, 'AES-256 is the strongest standard PDF encryption. A lost password can\'t be recovered.'));
        return () => ({ pw: p1.value, pw2: p2.value, owner: own.value, perms: { print: pr.checked, copy: cp.checked, modify: md.checked, annotate: an.checked } });
      },
      async run({ files, opts, progress, out }) {
        if (!opts.pw) throw new Error('Enter a password.');
        if (opts.pw !== opts.pw2) throw new Error('The two passwords don\'t match.');
        const d = await pdfLibLoad(files[0]); progress(.35, 'Encrypting with AES-256…');
        const bytes = await encryptPdfDoc(d, opts.pw, opts.owner || opts.pw, opts.perms);
        progress(.85, 'Checking the password works…');
        const chk = await (await lib('pdfjs')).getDocument({ data: bytes.slice(), password: opts.pw, isEvalSupported: false }).promise; const n = chk.numPages; chk.destroy();
        out.add({ name: baseName(files[0].name) + '-protected.pdf', blob: pdfBlob(bytes), note: `AES-256 · ${n} page${n > 1 ? 's' : ''}` });
      },
    });
  },
});

tool({
  id: 'unlock-pdf', cat: 'pdf', name: 'Unlock PDF', icon: 'unlock', pop: true,
  desc: 'Remove the password from a PDF you can open — e-Aadhaar, bank statements, tax forms and more.', kw: 'remove password decrypt unprotect aadhaar bank statement salary slip itr',
  mount(root, T) {
    preload('pdflib', 'pdfjs', 'md5');
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, multiple: true, action: 'Unlock', actionIcon: 'unlock', zipName: 'unlocked-pdfs.zip',
      sample: async () => { const d = await pdfLibLoad(await Samples.pdf(2)); return new File([await encryptPdfDoc(d, '1234', '1234')], 'sample-locked-password-1234.pdf', { type: 'application/pdf' }); },
      options(box) { const pw = UI.input('pw', { type: 'password', placeholder: 'Asked for if needed' }); box.append(UI.field('Current password', pw, 'You need the password that opens the file. This tool removes it; it can\'t guess unknown passwords. For e-Aadhaar the password is the first 4 letters of your name in capitals plus your birth year.')); return () => ({ pw: pw.value }); },
      async run({ files, opts, progress, out }) {
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; const step = (a, t) => progress((i + a) / files.length, `${f.name}: ${t}`);
          if (!(await isPdfEncrypted(f))) { out.add({ name: f.name, blob: f, note: 'had no password' }); continue; }
          if (opts.pw && !pdfPasswords.get(f)) pdfPasswords.set(f, opts.pw);
          step(.1, 'decrypting');
          let blob = null, note = 'password removed';
          try {
            const doc = await unlockPdfDoc(await f.arrayBuffer(), f);
            const bytes = await doc.save({ useObjectStreams: true });
            const pdfjs = await lib('pdfjs'); const a = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
            const b = await pdfjsDoc(f); const ok = a.numPages === b.numPages; await a.getPage(1); a.destroy(); b.destroy();
            if (ok) blob = pdfBlob(bytes);
          } catch (e) { if (/Cancelled/.test(e.message)) throw e; }
          if (!blob) { step(.3, 'rebuilding pages'); blob = pdfBlob(await rasterizePdf(f, { dpi: 170, quality: .85, progress: (a, t) => step(.3 + a * .7, t) })); note = 'password removed · pages rebuilt as images'; }
          out.add({ name: baseName(f.name).replace(/-?locked.*$/i, '') + '-unlocked.pdf', blob, note });
        }
      },
    });
  },
});

tool({
  id: 'fill-pdf-form', cat: 'pdf', name: 'Fill PDF Form', icon: 'form', hi: true,
  desc: 'Type into a PDF\'s form fields in Hindi or English, then save it filled or flattened.', kw: 'fill form fields acroform application hindi type',
  mount(root, T) {
    preload('pdflib');
    const list = h('div', { class: 'stack' }); const panel = UI.panel('Form fields', list); panel.hidden = true;
    let controls = [];
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Save filled PDF', actionIcon: 'check', sample: () => Samples.formPdf(),
      main(extra) { extra.append(panel); },
      async onFiles(files) {
        list.textContent = ''; controls = []; panel.hidden = !files.length; if (!files.length) return;
        const PL = await lib('pdflib');
        let form; try { form = (await pdfLibLoad(files[0])).getForm(); } catch (e) { list.append(h('div', { class: 'err-box' }, errMsg(e))); return; }
        const fields = form.getFields();
        if (!fields.length) { list.append(h('div', { class: 'note' }, 'This PDF has no fillable fields. Use ', h('a', { href: '#add-text-pdf' }, 'Add Text to PDF'), ' to type anywhere on the page instead.')); return; }
        fields.forEach((f, i) => {
          const name = f.getName(), label = name.split('.').pop().replace(/[_-]+/g, ' ');
          let el = null, get = null;
          if (f instanceof PL.PDFTextField) { el = f.isMultiline() ? UI.textarea('f' + i, { rows: 3, value: f.getText() || '', spell: true }) : UI.input('f' + i, { value: f.getText() || '', spell: true }); get = () => el.value; }
          else if (f instanceof PL.PDFCheckBox) { el = UI.check('f' + i, label, f.isChecked()); get = () => el.checked; }
          else if (f instanceof PL.PDFDropdown || f instanceof PL.PDFRadioGroup) { const opts = f.getOptions(); const sel = f.getSelected(); el = UI.select('f' + i, [['', '—'], ...opts.map(o => [o, o])], Array.isArray(sel) ? sel[0] || '' : sel || ''); get = () => el.value; }
          else if (f instanceof PL.PDFOptionList) { const opts = f.getOptions(); const sel = new Set(f.getSelected()); el = h('div', { class: 'stack', css: 'gap:4px' }, opts.map((o, k) => UI.check(`f${i}o${k}`, o, sel.has(o)))); get = () => opts.filter((o, k) => el.children[k].checked); }
          else return;
          if (f.isReadOnly && f.isReadOnly()) { const inp = el.querySelector ? el.querySelector('input,select,textarea') || el : el; inp.disabled = true; }
          controls.push({ name, get });
          list.append(f instanceof PL.PDFCheckBox ? el : UI.field(label, el));
        });
      },
      options(box) { const flat = UI.check('flat', 'Flatten (fields can no longer be edited)', false); box.append(flat, h('p', { class: 'hint' }, 'Hindi and other Indian languages are supported in text fields.')); return () => ({ flat: flat.checked }); },
      async run({ files, opts, out }) {
        if (!controls.length) throw new Error('There are no fields to fill in this PDF.');
        const PL = await lib('pdflib'); const d = await pdfLibLoad(files[0]); const form = d.getForm();
        const kit = await pdfTextKit(d); const textVals = [];
        for (const c of controls) {
          const f = form.getField(c.name), v = c.get();
          if (f instanceof PL.PDFTextField) { f.setText(v || undefined); if (v) textVals.push([f, v]); }
          else if (f instanceof PL.PDFCheckBox) v ? f.check() : f.uncheck();
          else if (f instanceof PL.PDFDropdown) v ? f.select(v) : f.clear();
          else if (f instanceof PL.PDFRadioGroup) v ? f.select(v) : f.clear();
          else if (f instanceof PL.PDFOptionList) f.select(v);
        }
        const indic = textVals.filter(([, v]) => hasIndic(v));
        if (indic.length) {
          try { await kit.prepare(indic.map(x => x[1]).join(' '), false); } catch (e) { throw new Error('Couldn\'t download the Hindi font needed for these fields. Check your connection.'); }
          for (const [f, v] of indic) { const sc = SCRIPTS.find(s => s.re.test(v)); f.updateAppearances(kit.fonts[sc.id + '0']); }
        }
        if (opts.flat) form.flatten();
        out.add({ name: baseName(files[0].name) + '-filled.pdf', blob: pdfBlob(await d.save()), note: opts.flat ? 'flattened' : 'still editable' });
      },
    });
  },
});

tool({
  id: 'add-text-pdf', cat: 'pdf', name: 'Add Text to PDF', icon: 'type', hi: true,
  desc: 'Click anywhere on a page and type — fill non-fillable forms in Hindi or English.', kw: 'type on pdf write edit text annotate fill hindi',
  mount(root, T) {
    preload('pdflib', 'pdfjs');
    let pdf = null, pageNo = 1; const items = [];
    T.onCleanup(() => pdf && pdf.destroy());
    const R = 1.5;
    const stage = h('div', { class: 'stage', css: 'cursor:text' });
    const pageSel = UI.select('page', [['1', 'Page 1']], '1', () => { pageNo = +pageSel.value; showPage(); });
    const panel = UI.panel(h('span', null, 'Click the page to add text'), pageSel); panel.append(h('div', { css: 'display:grid;place-items:center' }, stage)); panel.hidden = true;
    let sizeEl, colEl;
    const scale = () => { const c = stage.querySelector('canvas'); return c ? c.clientWidth / c.width : 1; };
    function place(it) {
      const k = scale();
      Object.assign(it.el.style, { left: it.x * k + 'px', top: it.y * k + 'px', fontSize: it.size * R * k + 'px', color: it.color });
    }
    function addItem(x, y, text = '') {
      const it = { page: pageNo, x, y, size: +sizeEl.value, color: colEl.value, text };
      const ed = h('div', { class: 'tx-edit', contenteditable: 'true', spellcheck: 'true' }, text);
      const grip = h('span', { class: 'tx-grip', title: 'Drag to move' }, ic('grip', 14));
      const del = h('button', { type: 'button', class: 'tx-del', 'aria-label': 'Remove text' }, ic('x', 12));
      it.el = h('div', { class: 'tx-item' }, grip, ed, del); it.ed = ed;
      ed.addEventListener('input', () => { it.text = ed.innerText; });
      ed.addEventListener('pointerdown', e => e.stopPropagation());
      del.addEventListener('click', e => { e.stopPropagation(); it.el.remove(); items.splice(items.indexOf(it), 1); });
      let sx, sy, ox, oy, dragging = false;
      grip.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); grip.setPointerCapture(e.pointerId); dragging = true; sx = e.clientX; sy = e.clientY; ox = it.x; oy = it.y; });
      grip.addEventListener('pointermove', e => { if (!dragging) return; const k = scale(); it.x = ox + (e.clientX - sx) / k; it.y = oy + (e.clientY - sy) / k; place(it); });
      grip.addEventListener('pointerup', () => { dragging = false; });
      items.push(it); stage.append(it.el); place(it); setTimeout(() => ed.focus(), 20);
      return it;
    }
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('.tx-item')) return;
      const r = stage.getBoundingClientRect(), k = scale();
      const it = addItem((e.clientX - r.left) / k, (e.clientY - r.top) / k - +sizeEl.value * R * .6);
      e.preventDefault();
    });
    async function showPage() {
      const c = await renderPage(pdf, pageNo, R); c.style.cssText = 'max-width:100%;display:block';
      stage.textContent = ''; stage.append(c);
      items.forEach(it => { if (it.page === pageNo) { stage.append(it.el); requestAnimationFrame(() => place(it)); } });
    }
    const onResize = () => items.forEach(it => it.page === pageNo && place(it)); window.addEventListener('resize', onResize); T.onCleanup(() => window.removeEventListener('resize', onResize));
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Save PDF', actionIcon: 'check', sample: () => Samples.pdf(2),
      main(extra) { extra.append(panel); },
      async onFiles(files) {
        if (pdf) { pdf.destroy(); pdf = null; } items.splice(0).forEach(it => it.el.remove()); panel.hidden = !files.length; if (!files.length) return;
        pdf = await pdfjsDoc(files[0]); pageNo = 1; pageSel.textContent = '';
        for (let i = 1; i <= pdf.numPages; i++) pageSel.append(h('option', { value: String(i) }, `Page ${i}`));
        await showPage();
        if (files[0].name.startsWith('sample-')) { addItem(70, 640, 'आवेदक: राधा शर्मा'); addItem(70, 680, 'Approved — 28/11/2026'); }
      },
      options(box) {
        sizeEl = UI.range('size', { min: 6, max: 48, value: 14, fmt: v => v + ' pt', onInput: () => items.forEach(it => { it.size = +sizeEl.value; place(it); }) });
        colEl = UI.color('col', '#1a2a6c', () => items.forEach(it => { it.color = colEl.value; place(it); }));
        box.append(UI.field('Text size', sizeEl), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Color'), colEl), h('p', { class: 'hint' }, 'Click the page to add a text box, type in it, and drag the handle to move it. Hindi and other Indian languages work.'));
        return () => ({});
      },
      async run({ files, out }) {
        const live = items.filter(it => (it.text || '').trim()); if (!live.length) throw new Error('Click the page and type some text first.');
        const PL = await lib('pdflib'); const d = await pdfLibLoad(files[0]); const pages = d.getPages();
        for (const it of live) {
          const pg = await pdf.getPage(it.page); const v = pg.getViewport({ scale: R, rotation: pg.rotate }); const [r, g, b] = hexToRgb01(it.color);
          it.text.split('\n').forEach((ln, li) => {
            const [px, py] = v.convertToPdfPoint(it.x + 4, it.y + it.size * R * (1.0 + li * 1.25));
            pages[it.page - 1].__q = (pages[it.page - 1].__q || []).concat([[ln, px, py, it.size, PL.rgb(r, g, b), it.color, pg.rotate || 0]]);
          });
        }
        for (const p of pages) for (const [ln, x, y, size, color, hex, rot] of (p.__q || [])) if (ln.trim()) await drawTextSmart(d, p, ln, { x, y, size, color, hex, rotate: rot });
        out.add({ name: baseName(files[0].name) + '-edited.pdf', blob: pdfBlob(await d.save()), note: `${live.length} text box${live.length > 1 ? 'es' : ''}` });
      },
    });
  },
});

/* OCR pipeline shared by the PDF and image OCR tools. */
async function ocrToOutputs(count, getSource, opts, progress, out, base) {
  const texts = [], paras = [], keep = [];
  for (let i = 0; i < count; i++) {
    const src = await getSource(i);
    const r = await ocrImage(src.canvas, opts.langs, m => progress((i + (m.status === 'recognizing text' ? m.progress || 0 : 0)) / count, `${src.label}: ${ocrLogText(m)}`));
    texts.push(count > 1 ? `──── ${src.label} ────\n${r.text}` : r.text);
    r.text.split(/\n{2,}/).forEach(p => p.trim() && paras.push({ text: p.replace(/\n/g, ' ') })); if (i < count - 1) paras.push({ pb: true });
    if (opts.out === 'pdf') keep.push({ src, r }); else src.canvas.width = src.canvas.height = 0;
  }
  const all = texts.join('\n\n');
  if (!all.replace(/──── .* ────/g, '').trim()) throw new Error('No text was recognised. Try a sharper scan, or choose the right language.');
  if (opts.out === 'pdf') {
    progress(.97, 'Building searchable PDF');
    const PL = await lib('pdflib'); const pdf = await PL.PDFDocument.create(); pdf.setCreator('DocStock');
    const kit = await pdfTextKit(pdf); try { await kit.prepare(all, false); } catch { }
    for (const { src, r } of keep) {
      const page = pdf.addPage([src.wPt, src.hPt]);
      const jpg = await pdf.embedJpg(await (await toBlob(src.canvas, 'image/jpeg', .8)).arrayBuffer());
      page.drawImage(jpg, { x: 0, y: 0, width: src.wPt, height: src.hPt });
      const k = src.wPt / src.canvas.width;
      page.pushOperators(PL.PDFOperator.of('Tr', [PL.PDFNumber.of(3)]));
      for (const ln of r.lines) {
        const bh = (ln.bbox.y1 - ln.bbox.y0) * k, bw = (ln.bbox.x1 - ln.bbox.x0) * k; if (bh <= 0 || bw <= 0) continue;
        try {
          const size = bh * .8, mw = kit.width(ln.text, size); if (!mw) continue;
          page.pushOperators(PL.PDFOperator.of('Tz', [PL.PDFNumber.of(clamp(bw / mw * 100, 10, 1000))]));
          kit.draw(page, ln.text, { x: ln.bbox.x0 * k, y: src.hPt - ln.bbox.y1 * k + bh * .22, size });
        } catch { /* skip characters this font can't encode */ }
      }
      page.pushOperators(PL.PDFOperator.of('Tz', [PL.PDFNumber.of(100)]), PL.PDFOperator.of('Tr', [PL.PDFNumber.of(0)]));
      src.canvas.width = src.canvas.height = 0;
    }
    out.add({ name: base + '-searchable.pdf', blob: pdfBlob(await pdf.save()), note: `${count} page${count > 1 ? 's' : ''} · selectable text added` });
  }
  if (opts.out === 'docx') out.add({ name: base + '-ocr.docx', blob: await makeDocx(paras) });
  out.add({ name: base + '-ocr.txt', blob: new Blob([all], { type: 'text/plain' }), note: `${all.split(/\s+/).filter(Boolean).length.toLocaleString()} words` });
  return all;
}
function ocrTextPanel() {
  const ta = UI.textarea('ocrtxt', { rows: 14, readonly: true, spell: false });
  const panel = UI.panel(h('span', null, 'Recognised text'), h('div', { class: 'stack' }, ta, h('div', { class: 'row' }, UI.copyBtn(() => ta.value))));
  panel.hidden = true; return { panel, show(t) { ta.value = t; panel.hidden = false; } };
}
function ocrOptions(box, withPages) {
  const langs = UI.langPicker('langs'), outF = UI.seg('out', [['txt', 'Text'], ['docx', 'Word'], ['pdf', 'Searchable PDF']], 'txt');
  const pages = withPages && UI.input('pages', { placeholder: 'All pages, or e.g. 1-3' });
  box.append(UI.field('Languages in the document', langs, 'Pick only the languages that appear: fewer languages read faster and more accurately.'), UI.field('Output', outF), pages && UI.field('Pages', pages));
  return () => ({ langs: langs.value, out: outF.value, pages: pages ? pages.value.trim() : '' });
}
tool({
  id: 'ocr-pdf', cat: 'pdf', name: 'Scanned PDF to Text (OCR)', icon: 'scan', hi: true,
  desc: 'Read scanned PDFs in Hindi, English and 12 more Indian languages — get text, Word or a searchable PDF.', kw: 'ocr scan recognise recognize extract hindi text searchable image to text',
  mount(root, T) {
    preload('pdfjs', 'tesseract');
    const res = ocrTextPanel();
    UI.fileTool(root, T, {
      accept: PDF_ACCEPT, action: 'Read text', actionIcon: 'scan', sample: () => Samples.scannedPdf(),
      note: 'The first run downloads the OCR engine and language data (about 2–15 MB per language). Later runs start quickly.',
      main(extra) { extra.append(res.panel); },
      options: box => ocrOptions(box, true),
      async run({ files, opts, progress, out }) {
        const pdf = await pdfjsDoc(files[0]);
        try {
          const list = opts.pages ? parseRanges(opts.pages, pdf.numPages) : [...Array(pdf.numPages).keys()];
          const txt = await ocrToOutputs(list.length, async i => { const n = list[i] + 1, pg = await pdf.getPage(n), vp = pg.getViewport({ scale: 1, rotation: pg.rotate }); return { canvas: await renderPage(pdf, n, 2.8), wPt: vp.width, hPt: vp.height, label: `Page ${n}` }; }, opts, progress, out, baseName(files[0].name));
          res.show(txt);
        } finally { pdf.destroy(); }
      },
    });
  },
});
