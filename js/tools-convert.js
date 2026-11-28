/* File & data converters. */
'use strict';
const xe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

tool({
  id: 'csv-to-json', cat: 'convert', name: 'CSV to JSON', icon: 'braces', pop: true,
  desc: 'Turn spreadsheet rows into JSON objects, with headers and number detection.', kw: 'csv json convert table data',
  mount(root, T) {
    UI.io(root, T, {
      sample: SAMPLE_CSV, mono: true, inLabel: 'CSV', outLabel: 'JSON', fileAccept: '.csv,.tsv,.txt', outName: 'data.json', outType: 'application/json',
      options(box) {
        const delim = UI.select('d', [['auto', 'Detect delimiter'], [',', 'Comma ,'], [';', 'Semicolon ;'], ['\t', 'Tab'], ['|', 'Pipe |']], 'auto');
        const head = UI.check('head', 'First row is headers', true), types = UI.check('types', 'Detect numbers & true/false', true), pretty = UI.check('pretty', 'Pretty print', true);
        box.append(delim, head, types, pretty);
        return () => ({ d: delim.value, head: head.checked, types: types.checked, pretty: pretty.checked });
      },
      status: (i, o) => { try { const n = JSON.parse(o).length; return `${n} rows`; } catch { return ''; } },
      compute(txt, o) {
        if (!txt.trim()) return '';
        const rows = parseCSV(txt, o.d === 'auto' ? null : o.d); const val = v => o.types ? autoType(v) : v;
        let data;
        if (o.head) { const hd = rows[0].map((x, i) => x.trim() || 'column' + (i + 1)); data = rows.slice(1).map(r => Object.fromEntries(hd.map((k, i) => [k, val(r[i] ?? '')]))); }
        else data = rows.map(r => r.map(val));
        return JSON.stringify(data, null, o.pretty ? 2 : 0);
      },
    });
  },
});

tool({
  id: 'json-to-csv', cat: 'convert', name: 'JSON to CSV', icon: 'table',
  desc: 'Flatten a JSON array into CSV rows that open in Excel or Google Sheets.', kw: 'json csv export flatten table spreadsheet',
  mount(root, T) {
    UI.io(root, T, {
      sample: JSON.stringify(SAMPLE_JSON, null, 2), mono: true, inLabel: 'JSON', outLabel: 'CSV', fileAccept: '.json,.txt', outName: 'data.csv', outType: 'text/csv',
      options(box) { const d = UI.select('d', [[',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab']], ','); const flat = UI.check('flat', 'Flatten nested objects (address.city)', true); box.append(d, flat); return () => ({ d: d.value, flat: flat.checked }); },
      compute(txt, o) {
        if (!txt.trim()) return '';
        let data = JSON.parse(txt); if (!Array.isArray(data)) data = Array.isArray(Object.values(data)[0]) && Object.keys(data).length === 1 ? Object.values(data)[0] : [data];
        const objs = data.map(r => o.flat ? flatten(r) : (r && typeof r === 'object' ? Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v && typeof v === 'object' ? JSON.stringify(v) : v])) : { value: r }));
        const keys = [...new Set(objs.flatMap(Object.keys))];
        return toCSV([keys, ...objs.map(r => keys.map(k => r[k]))], o.d);
      },
    });
  },
});

tool({
  id: 'excel-to-csv', cat: 'convert', name: 'Excel to CSV / JSON', icon: 'table', pop: true,
  desc: 'Export every sheet of an .xlsx, .xls or .ods workbook to CSV or JSON.', kw: 'xlsx xls spreadsheet export sheets ods',
  mount(root, T) {
    preload('xlsx');
    const prev = h('div'); const panel = UI.panel('Preview of first sheet', prev); panel.hidden = true;
    UI.fileTool(root, T, {
      accept: '.xlsx,.xls,.xlsm,.ods,.csv', action: 'Convert sheets', actionIcon: 'swap', zipName: 'sheets.zip',
      sample: async () => { const X = await lib('xlsx'); const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(parseCSV(SAMPLE_CSV).map(r => r.map(autoType))), 'Orders'); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['city', 'orders'], ['Pune', 1], ['Madrid', 1], ['Singapore', 1]]), 'By city'); return new File([X.write(wb, { type: 'array', bookType: 'xlsx' })], 'sample-orders.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); },
      main(extra) { extra.append(panel); },
      async onFiles(files) {
        panel.hidden = !files.length; if (!files.length) return;
        const X = await lib('xlsx'); const wb = X.read(await files[0].arrayBuffer());
        const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }).slice(0, 12);
        prev.textContent = ''; prev.append(h('p', { class: 'hint', css: 'margin-bottom:8px' }, `Sheets: ${wb.SheetNames.join(', ')}`), rows.length ? UI.table(rows[0].map(String), rows.slice(1).map(r => r.map(String))) : h('div', { class: 'empty' }, 'This sheet is empty.'));
      },
      options(box) { const fmt = UI.seg('fmt', [['csv', 'CSV'], ['json', 'JSON']], 'csv'); box.append(UI.field('Export as', fmt), h('p', { class: 'hint' }, 'Each sheet becomes its own file.')); return () => ({ fmt: fmt.value }); },
      async run({ files, opts, out }) {
        const X = await lib('xlsx'); const wb = X.read(await files[0].arrayBuffer(), { cellDates: true }); const base = baseName(files[0].name);
        for (const n of wb.SheetNames) {
          const ws = wb.Sheets[n]; const safe = n.replace(/[\\/:*?"<>|]/g, '_');
          const txt = opts.fmt === 'csv' ? X.utils.sheet_to_csv(ws) : JSON.stringify(X.utils.sheet_to_json(ws, { defval: null }), null, 2);
          out.add({ name: `${base}-${safe}.${opts.fmt}`, blob: new Blob([opts.fmt === 'csv' ? '﻿' + txt : txt], { type: opts.fmt === 'csv' ? 'text/csv' : 'application/json' }), note: `sheet "${n}"` });
        }
      },
    });
  },
});

tool({
  id: 'csv-to-excel', cat: 'convert', name: 'CSV / JSON to Excel', icon: 'table',
  desc: 'Build an .xlsx workbook from CSV or JSON files — one sheet per file.', kw: 'xlsx create spreadsheet csv to xlsx json to excel',
  mount(root, T) {
    preload('xlsx');
    UI.fileTool(root, T, {
      accept: '.csv,.tsv,.json,.txt', multiple: true, action: 'Create workbook', actionIcon: 'table', sample: () => [Samples.csv(), Samples.json()],
      options(box) { const name = UI.input('name', { value: 'workbook.xlsx' }); const types = UI.check('types', 'Store numbers as numbers', true); box.append(UI.field('File name', name), types); return () => ({ name: ensureExt(name.value.trim() || 'workbook', 'xlsx'), types: types.checked }); },
      async run({ files, opts, out }) {
        const X = await lib('xlsx'); const wb = X.utils.book_new(); const used = new Set();
        for (const f of files) {
          const txt = await f.text(); let ws;
          if (/\.json$/i.test(f.name) || /^\s*[[{]/.test(txt)) { let d = JSON.parse(txt); if (!Array.isArray(d)) d = [d]; ws = X.utils.json_to_sheet(d.map(r => flatten(r))); }
          else ws = X.utils.aoa_to_sheet(parseCSV(txt).map(r => r.map(v => opts.types ? autoType(v) : v)));
          let n = baseName(f.name).slice(0, 28).replace(/[\\/:*?[\]]/g, '_') || 'Sheet'; let k = 2; while (used.has(n)) n = n.slice(0, 26) + ' ' + k++; used.add(n);
          X.utils.book_append_sheet(wb, ws, n);
        }
        out.add({ name: opts.name, blob: new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), note: `${files.length} sheet${files.length > 1 ? 's' : ''}` });
      },
    });
  },
});

tool({
  id: 'json-yaml', cat: 'convert', name: 'JSON ↔ YAML', icon: 'swap',
  desc: 'Convert config files between JSON and YAML in either direction.', kw: 'yml yaml json config convert kubernetes docker',
  mount(root, T) {
    preload('yaml');
    let dir;
    const io = UI.io(root, T, {
      sample: JSON.stringify({ service: 'web', replicas: 3, ports: [80, 443], env: { NODE_ENV: 'production', LOG_LEVEL: 'info' } }, null, 2), mono: true, inLabel: 'Input', outLabel: 'Output', swap: true, fileAccept: '.json,.yaml,.yml,.txt',
      outName: o => o.dir === 'j2y' ? 'data.yaml' : 'data.json',
      onSwap: () => { dir.value = dir.value === 'j2y' ? 'y2j' : 'j2y'; },
      options(box) { dir = UI.seg('dir', [['j2y', 'JSON → YAML'], ['y2j', 'YAML → JSON']], 'j2y'); dir.addEventListener('change', () => io && io.update()); box.append(dir); return () => ({ dir: dir.value }); },
      async compute(txt, o) { const Y = await lib('yaml'); if (!txt.trim()) return ''; return o.dir === 'j2y' ? Y.dump(JSON.parse(txt), { lineWidth: 120 }) : JSON.stringify(Y.load(txt), null, 2); },
    });
  },
});

function xmlToObj(node) {
  const obj = {};
  if (node.attributes) for (const a of node.attributes) obj['@' + a.name] = autoType(a.value);
  let text = '';
  for (const c of node.childNodes) {
    if (c.nodeType === 3 || c.nodeType === 4) text += c.nodeValue;
    else if (c.nodeType === 1) { const v = xmlToObj(c); if (c.nodeName in obj) { if (!Array.isArray(obj[c.nodeName])) obj[c.nodeName] = [obj[c.nodeName]]; obj[c.nodeName].push(v); } else obj[c.nodeName] = v; }
  }
  text = text.trim();
  if (!Object.keys(obj).length) return text === '' ? null : autoType(text);
  if (text) obj['#text'] = autoType(text);
  return obj;
}
function objToXml(name, v, ind, lvl) {
  const pad = ind.repeat(lvl), nm = String(name).replace(/[^\w.-]/g, '_').replace(/^(\d)/, '_$1') || 'item';
  if (Array.isArray(v)) return v.map(x => objToXml(nm, x, ind, lvl)).join('');
  if (v === null || typeof v !== 'object') return `${pad}<${nm}>${xe(v == null ? '' : v)}</${nm}>\n`;
  const attrs = Object.entries(v).filter(([k]) => k.startsWith('@')).map(([k, x]) => ` ${k.slice(1)}="${xe(x)}"`).join('');
  const kids = Object.entries(v).filter(([k]) => !k.startsWith('@') && k !== '#text'), text = v['#text'];
  if (!kids.length) return `${pad}<${nm}${attrs}>${text != null ? xe(text) : ''}</${nm}>\n`;
  return `${pad}<${nm}${attrs}>\n${text != null ? pad + ind + xe(text) + '\n' : ''}${kids.map(([k, x]) => objToXml(k, x, ind, lvl + 1)).join('')}${pad}</${nm}>\n`;
}
tool({
  id: 'xml-json', cat: 'convert', name: 'XML ↔ JSON', icon: 'code',
  desc: 'Convert XML feeds and configs to JSON, or JSON back to XML.', kw: 'xml json rss feed convert soap',
  mount(root, T) {
    let dir;
    const io = UI.io(root, T, {
      sample: `<?xml version="1.0" encoding="UTF-8"?>\n<library city="Lisbon">\n  <book id="1" available="true">\n    <title>The Pragmatic Programmer</title>\n    <year>1999</year>\n  </book>\n  <book id="2" available="false">\n    <title>Designing Data-Intensive Applications</title>\n    <year>2017</year>\n  </book>\n</library>`,
      mono: true, swap: true, fileAccept: '.xml,.json,.txt,.rss,.svg', outName: o => o.dir === 'x2j' ? 'data.json' : 'data.xml',
      onSwap: () => { dir.value = dir.value === 'x2j' ? 'j2x' : 'x2j'; },
      options(box) { dir = UI.seg('dir', [['x2j', 'XML → JSON'], ['j2x', 'JSON → XML']], 'x2j'); dir.addEventListener('change', () => io && io.update()); box.append(dir); return () => ({ dir: dir.value }); },
      compute(txt, o) {
        if (!txt.trim()) return '';
        if (o.dir === 'x2j') {
          const doc = new DOMParser().parseFromString(txt, 'application/xml');
          const err = doc.getElementsByTagName('parsererror')[0]; if (err) throw new Error('XML error: ' + err.textContent.split('\n')[0].slice(0, 200));
          return JSON.stringify({ [doc.documentElement.nodeName]: xmlToObj(doc.documentElement) }, null, 2);
        }
        const d = JSON.parse(txt); const keys = d && typeof d === 'object' && !Array.isArray(d) ? Object.keys(d) : [];
        const body = keys.length === 1 && !Array.isArray(d[keys[0]]) ? objToXml(keys[0], d[keys[0]], '  ', 0) : objToXml('root', Array.isArray(d) ? { item: d } : d, '  ', 0);
        return '<?xml version="1.0" encoding="UTF-8"?>\n' + body;
      },
    });
  },
});

const SAMPLE_MD = `# Weekly team notes

A short **sample** document written in *Markdown*.

## Wins
- Shipped the new onboarding flow
- Cut page load time by 38%
- Closed 42 support tickets

## Next steps
1. Review the pricing page copy
2. Plan the March release

> Keep the changelog current — customers read it.

## हिंदी सारांश
इस सप्ताह **नया ऑनबोर्डिंग** शुरू हुआ और पेज पहले से तेज़ खुलते हैं।

| Team | Owner | Status |
| --- | --- | --- |
| Design | Asha | Done |
| Support | Ravi | In progress |

\`\`\`
npm run build && npm test
\`\`\`
`;
tool({
  id: 'markdown-to-html', cat: 'convert', name: 'Markdown to HTML', icon: 'code',
  desc: 'Render Markdown into clean HTML with a live preview.', kw: 'md html render convert readme github',
  mount(root, T) {
    preload('marked');
    const preview = h('div', { css: 'line-height:1.6;max-width:70ch' });
    let full;
    UI.io(root, T, {
      sample: SAMPLE_MD, mono: true, inLabel: 'Markdown', outLabel: 'HTML source', fileAccept: '.md,.markdown,.txt', outName: 'document.html', outType: 'text/html',
      options(box) { full = UI.check('full', 'Wrap in a full HTML document', false); box.append(full); return () => ({ full: full.checked }); },
      async compute(txt, o) {
        const M = await lib('marked'); const html = M.parse(txt, { gfm: true, breaks: false });
        const tmp = new DOMParser().parseFromString(html, 'text/html'); tmp.querySelectorAll('script,iframe,object,embed').forEach(e => e.remove()); tmp.querySelectorAll('*').forEach(e => [...e.attributes].forEach(a => { if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name); }));
        preview.innerHTML = tmp.body.innerHTML;
        return o.full ? `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Document</title>\n</head>\n<body>\n${html}</body>\n</html>\n` : html;
      },
    });
    root.append(h('div', { css: 'margin-top:14px' }, UI.panel('Rendered preview', preview)));
  },
});

tool({
  id: 'html-to-markdown', cat: 'convert', name: 'HTML to Markdown', icon: 'text',
  desc: 'Convert web page HTML into tidy Markdown for docs, notes or READMEs.', kw: 'html md convert clean markup',
  mount(root, T) {
    preload('turndown');
    UI.io(root, T, {
      sample: `<h1>Release notes</h1>\n<p>Version <strong>2.4</strong> adds <a href="https://example.com/docs">offline mode</a> and fixes sync.</p>\n<ul>\n  <li>Faster search</li>\n  <li>Dark theme for charts</li>\n</ul>\n<blockquote>Update before Friday.</blockquote>`,
      mono: true, inLabel: 'HTML', outLabel: 'Markdown', fileAccept: '.html,.htm,.txt', outName: 'document.md', outType: 'text/markdown',
      options(box) { const hs = UI.seg('hs', [['atx', '# Headings'], ['setext', 'Underlined']], 'atx'); const bl = UI.seg('bl', [['-', '- bullets'], ['*', '* bullets']], '-'); box.append(hs, bl); return () => ({ hs: hs.value, bl: bl.value }); },
      async compute(txt, o) { const TD = await lib('turndown'); const td = new TD({ headingStyle: o.hs, bulletListMarker: o.bl, codeBlockStyle: 'fenced' }); return td.turndown(txt); },
    });
  },
});

function mdBlocks(md) {
  const strip = s => String(s || '').replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(\*\*|__)(.*?)\1/g, '$2').replace(/(\*|_)(.*?)\1/g, '$2').replace(/`([^`]+)`/g, '$1').replace(/~~(.*?)~~/g, '$1').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const out = [];
  for (const t of marked.lexer(md)) {
    if (t.type === 'heading') out.push({ t: 'h' + Math.min(3, t.depth), text: strip(t.text) });
    else if (t.type === 'paragraph') out.push({ t: 'p', text: strip(t.text) });
    else if (t.type === 'list') t.items.forEach((it, i) => out.push({ t: 'li', text: (t.ordered ? ((t.start || 1) + i) + '.  ' : '') + strip(it.text), num: t.ordered }));
    else if (t.type === 'code') out.push({ t: 'code', text: t.text });
    else if (t.type === 'blockquote') out.push({ t: 'quote', text: strip(t.text) });
    else if (t.type === 'hr') out.push({ t: 'hr' });
    else if (t.type === 'table') out.push({ t: 'table', head: true, rows: [t.header.map(c => strip(c.text)), ...t.rows.map(r => r.map(c => strip(c.text)))] });
    else if (t.type !== 'space' && t.text) out.push({ t: 'p', text: strip(t.text) });
  }
  return out;
}
function htmlBlocks(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'), out = [];
  const T = s => s.replace(/\s+/g, ' ').trim();
  const walk = el => {
    for (const n of el.children) {
      const tag = n.tagName.toLowerCase(), txt = T(n.textContent);
      if (/^h[1-6]$/.test(tag)) out.push({ t: 'h' + Math.min(3, +tag[1]), text: txt });
      else if (tag === 'p') { n.querySelectorAll('img').forEach(im => im.getAttribute('src') && out.push({ t: 'img', src: im.getAttribute('src') })); if (txt) out.push({ t: 'p', text: txt }); }
      else if (tag === 'img') { if (n.getAttribute('src')) out.push({ t: 'img', src: n.getAttribute('src') }); }
      else if (tag === 'ul' || tag === 'ol') [...n.children].forEach((li, i) => out.push({ t: 'li', text: (tag === 'ol' ? (i + 1) + '.  ' : '') + T(li.textContent), num: tag === 'ol' }));
      else if (tag === 'table') { const trs = [...n.querySelectorAll('tr')]; const first = trs[0] ? [...trs[0].children] : []; out.push({ t: 'table', head: !!n.querySelector('th') || (first.length > 0 && first.every(td => td.querySelector('strong,b'))), rows: trs.map(tr => [...tr.children].map(td => T(td.textContent))) }); }
      else if (tag === 'blockquote') out.push({ t: 'quote', text: txt });
      else if (tag === 'pre') out.push({ t: 'code', text: n.textContent });
      else if (tag === 'hr') out.push({ t: 'hr' });
      else if (n.children.length) walk(n);
      else if (txt) out.push({ t: 'p', text: txt });
    }
  };
  walk(doc.body); return out;
}
function pdfLayoutOptions(box) {
  const page = UI.select('page', [['a4', 'A4'], ['letter', 'US Letter'], ['legal', 'US Legal']], 'a4');
  const land = UI.check('land', 'Landscape', false);
  const font = UI.seg('font', [['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Mono']], 'sans');
  const size = UI.range('size', { min: 8, max: 16, value: 11, step: .5, fmt: v => v + ' pt' });
  const margin = UI.range('margin', { min: 8, max: 40, value: 20, fmt: v => v + ' mm' });
  box.append(UI.field('Page size', page), land, UI.field('Font', font), UI.field('Text size', size), UI.field('Margins', margin));
  return () => ({ page: page.value, landscape: land.checked, font: font.value, fontSize: +size.value, margin: +margin.value });
}
/* Text editor + PDF layout options + result. */
function textToPdfTool(root, T, cfg) {
  const ta = UI.textarea('src', { value: cfg.sample, rows: 18, mono: cfg.mono, spell: true });
  const file = h('input', { type: 'file', accept: cfg.accept, hidden: true, onchange: async () => { if (file.files[0]) { ta.value = await file.files[0].text(); name.value = baseName(file.files[0].name) + '.pdf'; } file.value = ''; } });
  const opts = h('div', { class: 'opts' }); const getO = pdfLayoutOptions(opts);
  const name = UI.input('name', { value: cfg.outName }); opts.append(UI.field('File name', name));
  const res = UI.results(), prog = UI.progress();
  const go = UI.btn('Create PDF', { icon: 'pdf', block: true, onClick: async () => {
    if (!ta.value.trim()) return toast('Add some text first.', 'warn');
    res.clear(); prog.set(.3, 'Laying out pages…');
    const blocks = await cfg.parse(ta.value); const o = getO();
    const bytes = await blocksToPdf(blocks, Object.assign(o, { title: baseName(name.value) }));
    res.add({ name: ensureExt(name.value.trim() || 'document', 'pdf'), blob: pdfBlob(bytes) }); prog.done('Ready'); res.reveal();
  } });
  root.append(h('div', { class: 'bench ft' },
    h('div', { class: 'bench-main' }, UI.panel(h('span', null, cfg.label), h('div', { class: 'stack' }, ta, h('div', { class: 'row' }, UI.btn('Open file', { kind: 'ghost', small: true, icon: 'upload', onClick: () => file.click() }), file, h('span', { class: 'hint' }, cfg.hint)))), res.el),
    h('aside', { class: 'bench-side' }, opts, h('div', { class: 'dock' }, prog.el, go))));
  T.acceptDrop = async files => { if (files[0]) { ta.value = await files[0].text(); name.value = baseName(files[0].name) + '.pdf'; } };
  if (T.pending && T.pending[0]) { T.acceptDrop(T.pending); T.pending = null; }
}
tool({
  id: 'markdown-to-pdf', cat: 'convert', name: 'Markdown to PDF', icon: 'pdf', hi: true,
  desc: 'Write or paste Markdown — Hindi included — and get a clean, paginated PDF with tables.', kw: 'md pdf export notes readme document hindi',
  mount(root, T) { preload('marked', 'pdflib'); textToPdfTool(root, T, { sample: SAMPLE_MD, mono: true, label: 'Markdown', accept: '.md,.markdown,.txt', outName: 'notes.pdf', hint: 'Headings, lists, quotes and code blocks are styled.', parse: async md => { await lib('marked'); return mdBlocks(md); } }); },
});
tool({
  id: 'text-to-pdf', cat: 'convert', name: 'Text to PDF', icon: 'pdf', pop: true, hi: true,
  desc: 'Turn plain text in Hindi, English or any Indian language into a PDF with real, selectable text.', kw: 'txt to pdf notes letter print hindi pdf unicode',
  mount(root, T) {
    preload('pdflib');
    textToPdfTool(root, T, { sample: 'नमूना पत्र\n\nप्रिय श्रीमती शर्मा,\n\nमंगलवार को मिलने के लिए धन्यवाद। जैसा तय हुआ था, नई डिलीवरी 3 मार्च से हर सोमवार सुबह होगी।\n\nSample letter\n\nDear Ms. Okafor,\n\nThank you for meeting with us on Tuesday. As discussed, the revised delivery schedule starts on 3 March, with weekly drops every Monday morning.\n\nPlease reach out if anything changes on your side.\n\nKind regards,\nDaniel', label: 'Text', accept: '.txt,.text,.log,.csv,.md', outName: 'document.pdf', hint: 'Line breaks are kept. Any language works.', parse: txt => txt.split(/\n/).map(l => ({ t: 'p', text: l || ' ' })) });
  },
});

tool({
  id: 'word-to-pdf', cat: 'convert', name: 'Word to PDF', icon: 'word', pop: true, hi: true,
  desc: 'Convert .docx documents to PDF with headings, lists, tables and images — Hindi included.', kw: 'docx to pdf doc convert word document hindi',
  mount(root, T) {
    preload('mammoth', 'pdflib');
    UI.fileTool(root, T, {
      accept: '.docx', multiple: true, action: 'Convert to PDF', actionIcon: 'pdf', sample: () => Samples.docx(), zipName: 'word-pdfs.zip',
      note: 'Text structure carries over. Images, columns and exact Word styling are simplified.',
      options: box => pdfLayoutOptions(box),
      async run({ files, opts, progress, out }) {
        const M = await lib('mammoth');
        for (let i = 0; i < files.length; i++) {
          progress(i / files.length, `Reading ${files[i].name}`);
          const r = await M.convertToHtml({ arrayBuffer: await files[i].arrayBuffer() });
          const blocks = htmlBlocks(r.value); if (!blocks.length) throw new Error(`${files[i].name} has no readable text.`);
          out.add({ name: withExt(files[i].name, 'pdf'), blob: pdfBlob(await blocksToPdf(blocks, Object.assign({}, opts, { title: baseName(files[i].name) }))), note: `${blocks.length} blocks` });
        }
      },
    });
  },
});

tool({
  id: 'word-to-text', cat: 'convert', name: 'Word to Text / HTML', icon: 'word',
  desc: 'Pull the content of a .docx file out as plain text, HTML or Markdown.', kw: 'docx extract text html markdown convert',
  mount(root, T) {
    preload('mammoth');
    const ta = UI.textarea('out', { rows: 14, mono: true, readonly: true });
    const panel = UI.panel(h('span', null, 'Converted content'), h('div', { class: 'stack' }, ta, h('div', { class: 'row' }, UI.copyBtn(() => ta.value)))); panel.hidden = true;
    UI.fileTool(root, T, {
      accept: '.docx', action: 'Convert', actionIcon: 'swap', sample: () => Samples.docx(),
      main(extra) { extra.append(panel); },
      options(box) { const fmt = UI.seg('fmt', [['txt', 'Text'], ['html', 'HTML'], ['md', 'Markdown']], 'txt'); box.append(UI.field('Output', fmt)); return () => ({ fmt: fmt.value }); },
      async run({ files, opts, out }) {
        const M = await lib('mammoth'); const ab = await files[0].arrayBuffer(); let txt;
        if (opts.fmt === 'txt') txt = (await M.extractRawText({ arrayBuffer: ab })).value;
        else { const html = (await M.convertToHtml({ arrayBuffer: ab })).value; txt = opts.fmt === 'html' ? html.replace(/></g, '>\n<') : new (await lib('turndown'))({ headingStyle: 'atx' }).turndown(html); }
        ta.value = txt.trim(); panel.hidden = false;
        out.add({ name: withExt(files[0].name, opts.fmt), blob: new Blob([txt], { type: opts.fmt === 'html' ? 'text/html' : 'text/plain' }) });
      },
    });
  },
});

tool({
  id: 'zip-create', cat: 'convert', name: 'Create ZIP', icon: 'zip',
  desc: 'Bundle any files into one .zip archive, with an optional AES-256 password.', kw: 'compress archive bundle zip files folder password encrypt',
  mount(root, T) {
    preload('jszip');
    UI.fileTool(root, T, {
      accept: '*', multiple: true, action: 'Create ZIP', actionIcon: 'zip', hint: 'Any file type', sample: async () => [Samples.csv(), Samples.json(), await Samples.image('png')],
      options(box) { const name = UI.input('name', { value: 'archive.zip' }); const lvl = UI.seg('lvl', [['0', 'Store'], ['6', 'Normal'], ['9', 'Maximum']], '6'); const pw = UI.input('pw', { type: 'password', placeholder: 'Optional' }); box.append(UI.field('Archive name', name), UI.field('Compression', lvl), UI.field('Password', pw, 'Adds AES-256 encryption. Opens in 7-Zip, WinRAR, Keka and this site; Windows Explorer can\'t open AES zips.')); return () => ({ name: ensureExt(name.value.trim() || 'archive', 'zip'), lvl: +lvl.value, pw: pw.value }); },
      async run({ files, opts, progress, out }) {
        if (opts.pw) {
          const Z = await lib('zipjs'); const w = new Z.ZipWriter(new Z.BlobWriter('application/zip'), { password: opts.pw, encryptionStrength: 3 }); const used = new Set();
          for (let i = 0; i < files.length; i++) { const f = files[i]; let n = f.name, k = 1; while (used.has(n)) n = `${baseName(f.name)} (${k++})${extOf(f.name) ? '.' + extOf(f.name) : ''}`; used.add(n); progress(i / files.length, 'Encrypting ' + n); await w.add(n, new Z.BlobReader(f), { level: opts.lvl }); }
          out.add({ name: opts.name, blob: await w.close(), orig: files.reduce((a, f) => a + f.size, 0), note: `${files.length} files · AES-256` }); return;
        }
        const Z = await lib('jszip'); const z = new Z(); const used = new Set();
        files.forEach(f => { let n = f.name, i = 1; while (used.has(n)) n = `${baseName(f.name)} (${i++})${extOf(f.name) ? '.' + extOf(f.name) : ''}`; used.add(n); z.file(n, f); });
        const blob = await z.generateAsync({ type: 'blob', compression: opts.lvl ? 'DEFLATE' : 'STORE', compressionOptions: { level: opts.lvl || 1 } }, m => progress(m.percent / 100, 'Compressing'));
        out.add({ name: opts.name, blob, orig: files.reduce((a, f) => a + f.size, 0), note: `${files.length} files` });
      },
    });
  },
});

const ZIP_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', pdf: 'application/pdf', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4', txt: 'text/plain', csv: 'text/csv', json: 'application/json' };
async function extractEncryptedZip(file, progress, out) {
  const Z = await lib('zipjs'); const reader = new Z.ZipReader(new Z.BlobReader(file)); const entries = (await reader.getEntries()).filter(e => !e.directory);
  let pw = '';
  for (let tries = 0; ; tries++) {
    pw = await askPassword(file.name, tries > 0);
    try { await entries.find(e => e.encrypted).getData(new Z.Uint8ArrayWriter(), { password: pw, checkPasswordOnly: true }); break; }
    catch (e) { if (!/password/i.test(e.message)) throw e; }
  }
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]; progress(i / entries.length, e.filename);
    const blob = await e.getData(new Z.BlobWriter(ZIP_TYPES[extOf(e.filename)] || 'application/octet-stream'), { password: pw });
    out.add({ name: e.filename.split('/').pop(), blob, note: e.filename.includes('/') ? e.filename.slice(0, e.filename.lastIndexOf('/') + 1) : 'decrypted', preview: entries.length <= 60 });
  }
  await reader.close();
}
tool({
  id: 'zip-extract', cat: 'convert', name: 'Extract ZIP', icon: 'unzip', pop: true,
  desc: 'Open a .zip archive — password-protected ones too — and save files one by one.', kw: 'unzip open archive extract decompress password',
  mount(root, T) {
    preload('jszip');
    UI.fileTool(root, T, {
      accept: '.zip,application/zip,application/x-zip-compressed', action: 'Extract files', actionIcon: 'unzip',
      sample: async () => { const Z = await lib('jszip'); const z = new Z(); z.file('readme.txt', 'Sample archive made by DocStock.'); z.file('data/orders.csv', SAMPLE_CSV); z.file('images/landscape.jpg', await Samples.image('jpg')); return new File([await z.generateAsync({ type: 'blob' })], 'sample-archive.zip', { type: 'application/zip' }); },
      async run({ files, progress, out }) {
        const TYPES0 = 0; let z, entries;
        try { const Z = await lib('jszip'); z = await Z.loadAsync(files[0]); entries = Object.values(z.files).filter(e => !e.dir); }
        catch (err) { if (!/encrypt/i.test(err.message)) throw err; return extractEncryptedZip(files[0], progress, out); }
        if (!entries.length) throw new Error('This archive is empty.');
        const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', pdf: 'application/pdf', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4', txt: 'text/plain', csv: 'text/csv', json: 'application/json' };
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i]; progress(i / entries.length, e.name);
          const b = await e.async('blob'); const typed = new Blob([b], { type: TYPES[extOf(e.name)] || 'application/octet-stream' });
          out.add({ name: e.name.split('/').pop(), blob: typed, note: e.name.includes('/') ? e.name.slice(0, e.name.lastIndexOf('/') + 1) : null, preview: entries.length <= 60 });
        }
      },
    });
  },
});

tool({
  id: 'file-base64', cat: 'convert', name: 'File ↔ Base64', icon: 'code',
  desc: 'Encode any file to Base64 text, or decode Base64 back into a downloadable file.', kw: 'encode decode base64 binary attachment',
  mount(root, T) {
    const enc = h('div', { class: 'stack' }), dec = h('div', { class: 'stack' });
    root.append(UI.tabs([['enc', 'File → Base64', enc], ['dec', 'Base64 → File', dec]]).el);
    const outT = UI.textarea('b64out', { rows: 10, mono: true, readonly: true }); const info = h('span', { class: 'hint' });
    const wrapD = UI.check('uri', 'Include data URI prefix', false); let lastUrl = '';
    const render = () => { outT.value = wrapD.checked ? lastUrl : lastUrl.split(',')[1] || ''; };
    wrapD.input.addEventListener('change', render);
    const encode = async ([f]) => { if (!f) return; lastUrl = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); }); render(); info.textContent = `${f.name} · ${fmtBytes(f.size)} → ${outT.value.length.toLocaleString()} characters`; };
    const dz = UI.drop({ accept: '*', compact: true, title: 'Drop any file to encode', onFiles: encode });
    T.acceptDrop = encode; if (T.pending) { encode(T.pending); T.pending = null; }
    enc.append(dz, UI.panel(h('span', null, 'Base64'), h('div', { class: 'stack' }, outT, h('div', { class: 'row' }, wrapD, UI.copyBtn(() => outT.value), info))));
    const inT = UI.textarea('b64in', { rows: 10, mono: true, placeholder: 'Paste Base64 or a data: URI' }); const nm = UI.input('fname', { value: 'decoded.bin' });
    inT.addEventListener('input', () => { const m = inT.value.match(/^data:([^;,]+)/); if (m) { const e = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'text/plain': 'txt', 'application/json': 'json', 'application/zip': 'zip' }[m[1]]; if (e) nm.value = 'decoded.' + e; } });
    dec.append(UI.panel('Base64 input', inT), UI.panel('Save', h('div', { class: 'row' }, h('div', { css: 'flex:1;min-width:180px' }, UI.field('File name', nm)), UI.btn('Decode & download', { icon: 'download', onClick: () => {
      const s = inT.value.trim().replace(/^data:[^,]*,/, '').replace(/\s/g, ''); if (!s) return toast('Paste Base64 data first.', 'warn');
      let bin; try { bin = atob(s.replace(/-/g, '+').replace(/_/g, '/')); } catch { return toast('That isn\'t valid Base64.', 'bad'); }
      const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return saveBlob(new Blob([u]), nm.value || 'decoded.bin');
    } }))));
  },
});

tool({
  id: 'file-hash', cat: 'convert', name: 'File Checksum', icon: 'hash',
  desc: 'Get MD5, SHA-1, SHA-256 and SHA-512 checksums and verify a download.', kw: 'md5 sha256 sha1 checksum verify integrity hash file',
  mount(root, T) {
    preload('md5');
    const host = h('div', { class: 'stack' }); const panel = UI.panel('Checksums', host); panel.hidden = true;
    let expect;
    const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    UI.fileTool(root, T, {
      accept: '*', multiple: true, action: 'Calculate checksums', actionIcon: 'hash', hint: 'Any file type', sample: () => Samples.csv(),
      main(extra) { extra.append(panel); },
      options(box) { expect = UI.input('exp', { mono: true, placeholder: 'Paste the expected hash (optional)' }); box.append(UI.field('Verify against', expect, 'Matches are highlighted in green.')); return () => ({ exp: expect.value.trim().toLowerCase() }); },
      async run({ files, opts, progress }) {
        const S = await lib('md5'); host.textContent = ''; panel.hidden = false; let matched = false;
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; progress(i / files.length, `Hashing ${f.name}`);
          const ab = await f.arrayBuffer(); const spark = new S.ArrayBuffer();
          for (let o = 0; o < ab.byteLength; o += 8 << 20) { spark.append(ab.slice(o, o + (8 << 20))); await tick(); }
          const H = { 'MD5': spark.end() };
          if (crypto.subtle) for (const a of ['SHA-1', 'SHA-256', 'SHA-512']) H[a] = hex(await crypto.subtle.digest(a, ab));
          const kv = h('div', { class: 'kv' });
          for (const [k, v] of Object.entries(H)) { const ok = opts.exp && v === opts.exp; if (ok) matched = true; kv.append(h('div', { class: 'k' }, k), h('div', { class: 'v', css: ok ? 'border-color:var(--ok);background:color-mix(in oklab, var(--ok) 12%, var(--surface))' : '' }, v), UI.copyBtn(v, '')); }
          host.append(h('div', { class: 'stack' }, h('b', null, `${f.name} · ${fmtBytes(f.size)}`), kv));
        }
        if (opts.exp) host.prepend(h('div', { class: matched ? 'ok-box' : 'err-box' }, matched ? 'Match: the expected hash equals one of the results.' : 'No match: none of these checksums equals the expected hash.'));
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      },
    });
  },
});
