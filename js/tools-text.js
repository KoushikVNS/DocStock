/* Text and developer tools. */
'use strict';
const SAMPLE_TEXT = `DocStock keeps everyday file jobs in one place. Drop a PDF to merge or compress it, convert photos between formats, or turn a spreadsheet into JSON.

Everything runs inside your browser tab, so private documents never travel to a server. That also makes most tools fast: a ten-page merge finishes in well under a second.

हिंदी में लिखा पाठ भी सही गिना जाता है — शब्द, अक्षर और वाक्य। यह अनुच्छेद नमूने के लिए है।

This paragraph is sample text. Replace it with your own to see live counts.`;
const STOP = new Set('a an and are as at be but by for from has have he her his i in is it its me my of on or our she so that the their them they this to was we were what when which who will with you your not can do if no yes than then there these those into also been just more most over such only very का के की है में और से को पर यह था थी थे हैं एक भी तो ही नहीं लिए गया गई किया कर हो रहा रही'.split(' '));
const graphemeSeg = window.Intl && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = s => graphemeSeg ? [...graphemeSeg.segment(s)].length : [...s].length;

tool({
  id: 'word-counter', cat: 'text', name: 'Word & Character Counter', icon: 'type', pop: true, hi: true,
  desc: 'Count words, characters, sentences and reading time, with keyword density.', kw: 'count words characters letters essay length reading time',
  mount(root, T) {
    const ta = UI.textarea('txt', { value: SAMPLE_TEXT, rows: 14, spell: true, placeholder: 'Type or paste your text…' });
    const stats = h('div'), kws = h('div'), limits = h('div', { class: 'stack' });
    const upd = () => {
      const t = ta.value, words = (t.match(/[\p{L}\p{N}\p{M}][\p{L}\p{N}\p{M}'’-]*/gu) || []);
      const sent = (t.match(/[^.!?…।॥]+[.!?…।॥]+/g) || []).length || (t.trim() ? 1 : 0), paras = t.split(/\n\s*\n/).filter(p => p.trim()).length;
      const chars = graphemes(t), noSp = graphemes(t.replace(/\s/g, '')), mins = words.length / 238;
      stats.textContent = '';
      stats.append(UI.stats([['Words', words.length.toLocaleString(), null, 'hero-stat'], ['Characters', chars.toLocaleString(), `${noSp.toLocaleString()} without spaces`], ['Sentences', sent.toLocaleString()], ['Paragraphs', paras.toLocaleString()], ['Reading time', mins < 1 ? Math.ceil(mins * 60) + ' sec' : Math.round(mins) + ' min', 'at 238 words/min'], ['Speaking time', Math.max(1, Math.round(words.length / 150)) + ' min', 'at 150 words/min']]));
      const freq = {}; words.forEach(w => { w = w.toLowerCase(); if (w.length > 2 && !STOP.has(w)) freq[w] = (freq[w] || 0) + 1; });
      const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 10);
      kws.textContent = ''; kws.append(top.length ? UI.table(['Keyword', 'Count', 'Density'], top.map(([w, c]) => [w, c, (c / words.length * 100).toFixed(1) + '%']), [1, 2]) : h('div', { class: 'empty' }, 'Keywords appear once you add text.'));
      limits.textContent = '';
      [['X post', 280], ['SMS', 160], ['Meta description', 160], ['Instagram caption', 2200]].forEach(([n, max]) => { const p = Math.min(1, chars / max); limits.append(h('div', null, h('div', { class: 'row between' }, h('span', { class: 'lbl' }, n), h('span', { class: 'rv' }, `${chars} / ${max}`)), h('div', { class: 'meter', css: 'margin-top:6px' }, h('i', { css: `width:${p * 100}%;background:${chars > max ? 'var(--bad)' : p > .85 ? 'var(--warn)' : 'var(--ok)'}` })))); });
    };
    ta.addEventListener('input', upd);
    root.append(h('div', { class: 'bench' }, h('div', { class: 'bench-main' }, UI.panel(h('span', null, 'Your text'), h('div', { class: 'stack' }, ta, h('div', { class: 'row' }, UI.copyBtn(() => ta.value), UI.btn('Clear', { kind: 'ghost', small: true, icon: 'x', onClick: () => { ta.value = ''; upd(); ta.focus(); } })))), stats), h('aside', { class: 'bench-side' }, h('div', { class: 'panel-t' }, 'Top keywords'), kws, h('div', { class: 'panel-t', css: 'margin-top:6px' }, 'Length limits'), limits)));
    T.acceptDrop = async f => { if (f[0]) { ta.value = await f[0].text(); upd(); } };
    upd();
  },
});

const words = s => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_\-./]+/g, ' ').trim().split(/\s+/).filter(Boolean);
const CASES = [
  ['upper', 'UPPERCASE', s => s.toUpperCase()], ['lower', 'lowercase', s => s.toLowerCase()],
  ['title', 'Title Case', s => s.toLowerCase().replace(/(^|[\s\-(“"'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())],
  ['sentence', 'Sentence case', s => s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase())],
  ['camel', 'camelCase', s => s.split('\n').map(l => words(l).map((w, i) => i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()).join('')).join('\n')],
  ['pascal', 'PascalCase', s => s.split('\n').map(l => words(l).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join('')).join('\n')],
  ['snake', 'snake_case', s => s.split('\n').map(l => words(l).map(w => w.toLowerCase()).join('_')).join('\n')],
  ['kebab', 'kebab-case', s => s.split('\n').map(l => words(l).map(w => w.toLowerCase()).join('-')).join('\n')],
  ['const', 'CONSTANT_CASE', s => s.split('\n').map(l => words(l).map(w => w.toUpperCase()).join('_')).join('\n')],
  ['slug', 'url-slug', s => s.split('\n').map(l => l.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).join('\n')],
  ['alt', 'aLtErNaTiNg', s => [...s].map((c, i) => i % 2 ? c.toUpperCase() : c.toLowerCase()).join('')],
  ['inverse', 'iNVERSE', s => [...s].map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join('')],
];
tool({
  id: 'case-converter', cat: 'text', name: 'Case Converter', icon: 'type',
  desc: 'Switch text between UPPER, lower, Title, Sentence, camelCase, snake_case and more.', kw: 'uppercase lowercase title case capitalize camel snake kebab slug',
  mount(root, T) {
    let mode = 'title';
    const io = UI.io(root, T, {
      sample: 'the quick brown fox jumps over the lazy dog\nmonthly sales report final v2', rows: 9, inLabel: 'Text', outLabel: 'Converted', mono: false, swap: true, outName: 'converted.txt',
      options(box) { const seg = UI.seg('case', CASES.map(c => [c[0], c[1]]), mode, v => { mode = v; io && io.update(); }); seg.style.width = '100%'; box.append(seg); return () => ({ mode }); },
      compute: (t, o) => CASES.find(c => c[0] === o.mode)[2](t),
    });
  },
});

function diffLines(a, b) {
  const n = a.length, m = b.length, max = n + m, v = new Int32Array(2 * max + 2), trace = [];
  for (let d = 0; d <= max; d++) {
    trace.push({ off: d, arr: v.slice(max - d, max + d + 1) });
    for (let k = -d; k <= d; k += 2) {
      let x = (k === -d || (k !== d && v[k - 1 + max] < v[k + 1 + max])) ? v[k + 1 + max] : v[k - 1 + max] + 1;
      let y = x - k; while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[k + max] = x;
      if (x >= n && y >= m) return back(trace, n, m, d);
    }
  }
  function back(trace, x, y, D) {
    const out = [], get = (t, k) => t.arr[k + t.off];
    for (let d = D; d > 0; d--) {
      const t = trace[d], k = x - y;
      const pk = (k === -d || (k !== d && get(t, k - 1) < get(t, k + 1))) ? k + 1 : k - 1;
      const px = get(t, pk), py = px - pk;
      while (x > px && y > py) { out.push(['=', x - 1, y - 1]); x--; y--; }
      if (x === px) out.push(['+', -1, y - 1]); else out.push(['-', x - 1, -1]);
      x = px; y = py;
    }
    while (x > 0 && y > 0) { out.push(['=', x - 1, y - 1]); x--; y--; }
    return out.reverse();
  }
  return [];
}
function wordDiff(x, y) {
  const tok = s => s.split(/(\s+|[^\p{L}\p{N}\p{M}\s])/u).filter(Boolean);
  const A = tok(x), B = tok(y), ops = diffLines(A, B); let dh = '', ah = '';
  for (const [t, i, j] of ops) {
    if (t === '=') { dh += esc(A[i]); ah += esc(B[j]); }
    else if (t === '-') dh += /^\s+$/.test(A[i]) ? esc(A[i]) : `<mark class="wdd">${esc(A[i])}</mark>`;
    else ah += /^\s+$/.test(B[j]) ? esc(B[j]) : `<mark class="wda">${esc(B[j])}</mark>`;
  }
  return [dh, ah];
}
tool({
  id: 'text-diff', cat: 'text', name: 'Text Diff Checker', icon: 'diff', pop: true,
  desc: 'Compare two versions of text and see exactly which lines were added or removed.', kw: 'compare difference changes versions diff checker',
  mount(root, T) {
    const A = UI.textarea('a', { rows: 10, mono: true, value: 'Shipping: 3-5 business days\nReturns accepted within 14 days\nSupport: Mon–Fri, 9am–5pm\nFree delivery over $50' });
    const B = UI.textarea('b', { rows: 10, mono: true, value: 'Shipping: 2-4 business days\nReturns accepted within 30 days\nSupport: Mon–Fri, 9am–5pm\nWeekend support by email\nFree delivery over $50' });
    const wd = UI.check('wd', 'Highlight changed words', true), ws = UI.check('ws', 'Ignore spacing', false), cs = UI.check('cs', 'Ignore case', false), only = UI.check('only', 'Show changes only', false);
    const out = h('div', { class: 'outbox', css: 'padding:6px 0;white-space:normal' }), sum = h('div', { class: 'row' });
    const run = () => {
      const norm = s => { if (ws.checked) s = s.replace(/\s+/g, ' ').trim(); if (cs.checked) s = s.toLowerCase(); return s; };
      const a = A.value.split('\n'), b = B.value.split('\n');
      if (a.length + b.length > 40000) { out.textContent = 'These texts are too long to compare here (over 40,000 lines).'; return; }
      const ops = diffLines(a.map(norm), b.map(norm));
      let add = 0, del = 0; out.textContent = '';
      const marked = new Map();
      if (wd.checked) for (let k = 0; k < ops.length;) {
        if (ops[k][0] !== '-') { k++; continue; }
        const d0 = k; while (k < ops.length && ops[k][0] === '-') k++; const a0 = k; while (k < ops.length && ops[k][0] === '+') k++;
        for (let q = 0; q < Math.min(a0 - d0, k - a0); q++) { const [dh, ah] = wordDiff(a[ops[d0 + q][1]], b[ops[a0 + q][2]]); marked.set(d0 + q, dh); marked.set(a0 + q, ah); }
      }
      for (const [k, [t, i, j]] of ops.entries()) {
        if (t === '+') add++; if (t === '-') del++;
        if (only.checked && t === '=') continue;
        out.append(h('div', { class: 'diff-line ' + (t === '+' ? 'diff-add' : t === '-' ? 'diff-del' : '') }, h('span', { class: 'ln' }, i >= 0 ? i + 1 : ''), h('span', { class: 'ln' }, j >= 0 ? j + 1 : ''), h('span', { class: 'sg' }, t === '=' ? ' ' : t), marked.has(k) ? h('span', { html: marked.get(k) }) : h('span', null, t === '+' ? b[j] : a[i])));
      }
      sum.textContent = ''; sum.append(h('span', { class: 'pill' }, h('b', { css: 'color:var(--ok)' }, '+' + add), ' added'), h('span', { class: 'pill' }, h('b', { css: 'color:var(--bad)' }, '−' + del), ' removed'), h('span', { class: 'pill' }, add + del === 0 ? 'Texts are identical' : `${ops.length - add - del} unchanged`));
    };
    let to; [A, B].forEach(x => x.addEventListener('input', () => { clearTimeout(to); to = setTimeout(run, 200); })); [wd, ws, cs, only].forEach(c => c.input.addEventListener('change', run));
    root.append(h('div', { class: 'split' }, UI.panel('Original', A), UI.panel('Changed', B)), h('div', { class: 'panel', css: 'margin-top:14px' }, h('div', { class: 'row between', css: 'margin-bottom:12px' }, sum, h('div', { class: 'row', css: 'gap:14px' }, wd, ws, cs, only)), out));
    run();
  },
});

tool({
  id: 'line-tools', cat: 'text', name: 'Sort & Dedupe Lines', icon: 'list',
  desc: 'Sort lines, remove duplicates or blanks, shuffle, number, and add prefixes.', kw: 'sort alphabetical remove duplicate lines unique shuffle reverse number list',
  mount(root, T) {
    UI.io(root, T, {
      sample: 'banana\napple\ncherry\napple\n\nmango\nBanana\nkiwi', rows: 12, mono: true, swap: true, outName: 'lines.txt',
      options(box) {
        const op = UI.select('op', [['az', 'Sort A → Z'], ['za', 'Sort Z → A'], ['num', 'Sort by number'], ['len', 'Sort by length'], ['rev', 'Reverse order'], ['shuf', 'Shuffle'], ['dedupe', 'Remove duplicates'], ['blank', 'Remove empty lines'], ['trim', 'Trim spaces'], ['number', 'Number lines'], ['wrap', 'Add prefix / suffix']], 'dedupe');
        const ci = UI.check('ci', 'Ignore case', true), dd = UI.check('dd', 'Also remove duplicates', false), bl = UI.check('bl', 'Drop empty lines', true);
        const pre = UI.input('pre', { placeholder: 'Prefix', value: '- ' }), suf = UI.input('suf', { placeholder: 'Suffix' });
        box.append(op, ci, dd, bl, h('div', { css: 'width:120px' }, pre), h('div', { css: 'width:120px' }, suf));
        return () => ({ op: op.value, ci: ci.checked, dd: dd.checked, bl: bl.checked, pre: pre.value, suf: suf.value });
      },
      status: (i, o) => `${i.split('\n').length} → ${o.split('\n').length} lines`,
      compute(t, o) {
        let L = t.split(/\r?\n/); const key = s => o.ci ? s.toLowerCase() : s;
        if (o.bl) L = L.filter(l => l.trim());
        const coll = new Intl.Collator(undefined, { sensitivity: o.ci ? 'base' : 'variant', numeric: true });
        const dedupe = a => { const s = new Set(); return a.filter(l => { const k = key(l.trim()); if (s.has(k)) return false; s.add(k); return true; }); };
        switch (o.op) {
          case 'az': L.sort(coll.compare); break; case 'za': L.sort((a, b) => coll.compare(b, a)); break;
          case 'num': L.sort((a, b) => (parseFloat(a.replace(/[^\d.-]/g, '')) || 0) - (parseFloat(b.replace(/[^\d.-]/g, '')) || 0)); break;
          case 'len': L.sort((a, b) => a.length - b.length); break; case 'rev': L.reverse(); break;
          case 'shuf': for (let i = L.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [L[i], L[j]] = [L[j], L[i]]; } break;
          case 'dedupe': L = dedupe(L); break; case 'blank': L = L.filter(l => l.trim()); break; case 'trim': L = L.map(l => l.trim()); break;
          case 'number': L = L.map((l, i) => `${String(i + 1).padStart(String(L.length).length, ' ')}. ${l}`); break;
          case 'wrap': L = L.map(l => o.pre + l + o.suf); break;
        }
        if (o.dd && o.op !== 'dedupe') L = dedupe(L);
        return L.join('\n');
      },
    });
  },
});

tool({
  id: 'find-replace', cat: 'text', name: 'Find & Replace', icon: 'replace',
  desc: 'Replace words or patterns across a whole text, with regex and match counting.', kw: 'search replace regex substitute bulk edit',
  mount(root, T) {
    UI.io(root, T, {
      sample: 'Invoice #1041 for ACME Ltd. Contact: billing@acme.example\nInvoice #1042 for ACME Ltd. Contact: billing@acme.example', rows: 10, swap: true, outName: 'replaced.txt', mono: false,
      options(box) {
        const f = UI.input('find', { value: 'ACME Ltd.', placeholder: 'Find' }), r = UI.input('rep', { value: 'Northwind Traders', placeholder: 'Replace with' });
        const re = UI.check('re', 'Regular expression', false), cs = UI.check('cs', 'Match case', false), ww = UI.check('ww', 'Whole words', false);
        box.append(h('div', { css: 'flex:1;min-width:160px' }, f), h('div', { css: 'flex:1;min-width:160px' }, r), re, cs, ww);
        return () => ({ f: f.value, r: r.value, re: re.checked, cs: cs.checked, ww: ww.checked });
      },
      status: (i, o, opt) => opt.f ? `${(window.__frCount || 0)} replaced` : '',
      compute(t, o) {
        if (!o.f) { window.__frCount = 0; return t; }
        let src = o.re ? o.f : o.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (o.ww) src = `\\b${src}\\b`;
        const rx = new RegExp(src, 'g' + (o.cs ? '' : 'i') + 'u');
        window.__frCount = (t.match(rx) || []).length;
        return t.replace(rx, o.re ? o.r : () => o.r);
      },
    });
  },
});

const HINDI_WORDS = 'यह एक नमूना पाठ है जिसका उपयोग डिज़ाइन और लेआउट को परखने के लिए किया जाता हम सभी अपने काम में समय पर ध्यान देते हैं नई योजना शहर के लोग बाज़ार सुबह शाम पानी रास्ता किताब विद्यालय परिवार मौसम सुंदर बड़ा छोटा आज कल साथ सरल जानकारी सेवा ग्राहक समाचार विकास भारत भाषा संख्या रंग चित्र पत्र संदेश उत्तर प्रश्न विचार अनुभव'.split(' ');
const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in culpa qui officia deserunt mollit anim id est laborum'.split(' ');
tool({
  id: 'lorem-ipsum', cat: 'text', name: 'Lorem Ipsum Generator', icon: 'text',
  desc: 'Generate placeholder text in English (Lorem ipsum) or Hindi for mockups.', kw: 'placeholder dummy text filler mockup hindi', hi: true,
  mount(root, T) {
    const lang = UI.seg('lang', [['en', 'Lorem ipsum'], ['hi', 'हिंदी']], 'en'); const n = UI.num('n', 3, { min: 1, max: 200 }); const unit = UI.seg('unit', [['p', 'Paragraphs'], ['s', 'Sentences'], ['w', 'Words']], 'p');
    const start = UI.check('start', 'Start with "Lorem ipsum dolor sit amet"', true), html = UI.check('html', 'Wrap paragraphs in <p>', false);
    const out = UI.textarea('out', { rows: 14, readonly: true });
    const rnd = k => Math.floor(Math.random() * k);
    const W = () => lang.value === 'hi' ? HINDI_WORDS : LOREM;
    const sentence = () => { const L = W(), len = 8 + rnd(10); const w = Array.from({ length: len }, () => L[rnd(L.length)]); let s = w.join(' '); if (len > 10) s = s.replace(/ (\S+) /, ' $1, '); return lang.value === 'hi' ? s + '।' : s[0].toUpperCase() + s.slice(1) + '.'; };
    const para = () => Array.from({ length: 4 + rnd(4) }, sentence).join(' ');
    const gen = () => {
      const k = clamp(+n.value || 1, 1, 200); let r;
      if (unit.value === 'w') { const L = W(); r = Array.from({ length: k }, (_, i) => L[(start.checked ? i : rnd(L.length)) % L.length]).join(' '); }
      else if (unit.value === 's') r = Array.from({ length: k }, sentence).join(' ');
      else r = Array.from({ length: k }, para).map(p => html.checked ? `<p>${p}</p>` : p).join('\n\n');
      if (start.checked && unit.value !== 'w' && lang.value === 'en') r = r.replace(/^(<p>)?\S+ \S+ \S+ \S+ \S+/, '$1Lorem ipsum dolor sit amet');
      out.value = r;
    };
    root.append(h('div', { class: 'bench' }, UI.panel(h('span', null, 'Generated text'), h('div', { class: 'stack' }, out, h('div', { class: 'row' }, UI.copyBtn(() => out.value), UI.btn('Download', { kind: 'ghost', small: true, icon: 'download', onClick: () => saveText(out.value, 'lorem-ipsum.txt') })))),
      h('aside', { class: 'bench-side' }, UI.field('Language', lang), UI.field('How many', n), UI.field('Of', unit), start, html, UI.btn('Generate', { icon: 'sparkle', block: true, onClick: gen }))));
    [lang, n, unit, start.input, html.input].forEach(e => e.addEventListener('change', gen)); gen();
  },
});

tool({
  id: 'text-cleaner', cat: 'text', name: 'Text Cleaner', icon: 'eraser',
  desc: 'Remove extra spaces, line breaks, HTML tags and emojis; fix curly quotes.', kw: 'clean whitespace remove line breaks strip html emoji tidy format',
  mount(root, T) {
    UI.io(root, T, {
      sample: 'This   text was   copied\nfrom a PDF and has\nbroken   lines.  \n\n\n<b>It also</b> has “smart quotes” 🎉 and  tabs\t\there.', rows: 12, swap: true, outName: 'clean.txt', mono: false,
      options(box) {
        const C = { sp: ['Collapse repeated spaces', true], trim: ['Trim each line', true], join: ['Join broken lines into paragraphs', true], blank: ['Remove extra blank lines', true], html: ['Strip HTML tags', true], emoji: ['Remove emojis', false], quotes: ['Straighten curly quotes', true], ascii: ['Remove non-ASCII characters', false] };
        const els = Object.fromEntries(Object.entries(C).map(([k, [l, v]]) => [k, UI.check(k, l, v)]));
        box.append(...Object.values(els));
        return () => Object.fromEntries(Object.entries(els).map(([k, e]) => [k, e.checked]));
      },
      status: (i, o) => `${i.length.toLocaleString()} → ${o.length.toLocaleString()} characters`,
      compute(t, o) {
        if (o.html) t = new DOMParser().parseFromString(t, 'text/html').body.textContent || '';
        if (o.quotes) t = t.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...');
        if (o.emoji) t = t.replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}‍️]/gu, '');
        if (o.ascii) t = t.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '');
        if (o.sp) t = t.replace(/[ \t ]+/g, ' ');
        if (o.trim) t = t.split('\n').map(l => l.trim()).join('\n');
        if (o.join) t = t.split(/\n{2,}/).map(p => p.replace(/\n/g, ' ')).join('\n\n');
        if (o.blank) t = t.replace(/\n{3,}/g, '\n\n');
        return t.trim();
      },
    });
  },
});

/* ── Developer ───────────────────────────────────── */
tool({
  id: 'json-formatter', cat: 'dev', name: 'JSON Formatter', icon: 'braces', pop: true,
  desc: 'Pretty-print, validate, minify and sort JSON, with clear error positions.', kw: 'json beautify prettify validate lint minify viewer',
  mount(root, T) {
    UI.io(root, T, {
      sample: '{"user":{"id":7,"name":"Ana Sousa","roles":["editor","billing"],"active":true},"lastLogin":"2026-11-27T08:15:00Z","limits":{"uploads":50,"storageGb":10}}',
      mono: true, rows: 16, inLabel: 'JSON', outLabel: 'Formatted', swap: true, fileAccept: '.json,.txt', outName: 'formatted.json', outType: 'application/json',
      options(box) { const ind = UI.seg('ind', [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab'], ['0', 'Minify']], '2'); const sort = UI.check('sort', 'Sort keys A → Z', false); box.append(ind, sort); return () => ({ ind: ind.value, sort: sort.checked }); },
      status: (i, o) => o ? `Valid JSON · ${fmtBytes(new Blob([o]).size)}` : '',
      compute(t, o) {
        if (!t.trim()) return '';
        let v; try { v = JSON.parse(t); } catch (e) {
          const m = /position (\d+)/.exec(e.message); if (m) { const p = +m[1], pre = t.slice(0, p), ln = pre.split('\n').length, col = p - pre.lastIndexOf('\n'); throw new Error(`${e.message.replace(/ in JSON at position \d+.*/, '')} — line ${ln}, column ${col}: “${t.slice(Math.max(0, p - 20), p + 20).replace(/\n/g, '↵')}”`); }
          throw e;
        }
        const sortK = x => Array.isArray(x) ? x.map(sortK) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sortK(x[k])])) : x;
        if (o.sort) v = sortK(v);
        return JSON.stringify(v, null, o.ind === 'tab' ? '\t' : +o.ind);
      },
    });
  },
});

const b64enc = (s, url) => { const b = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000)); let r = btoa(bin); if (url) r = r.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return r; };
const b64dec = s => { s = s.trim().replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); };
tool({
  id: 'base64-text', cat: 'dev', name: 'Base64 Encode / Decode', icon: 'code',
  desc: 'Encode text to Base64 or decode it back, with full Unicode and URL-safe mode.', kw: 'base64 encode decode text string btoa atob',
  mount(root, T) {
    let dir; const io = UI.io(root, T, {
      sample: 'Hello, DocStock! Unicode works too: नमस्ते · こんにちは · 🎉', rows: 10, mono: true, swap: true, outName: 'base64.txt',
      onSwap: () => { dir.value = dir.value === 'enc' ? 'dec' : 'enc'; },
      options(box) { dir = UI.seg('dir', [['enc', 'Encode'], ['dec', 'Decode']], 'enc'); const url = UI.check('url', 'URL-safe alphabet', false); box.append(dir, url); return () => ({ dir: dir.value, url: url.checked }); },
      compute: (t, o) => { if (!t) return ''; try { return o.dir === 'enc' ? b64enc(t, o.url) : b64dec(t); } catch { throw new Error('That input isn\'t valid Base64.'); } },
    });
  },
});

tool({
  id: 'url-encode', cat: 'dev', name: 'URL Encode / Decode', icon: 'link',
  desc: 'Percent-encode or decode text for URLs, and break a URL into its parts.', kw: 'url encode decode percent escape query string parse',
  mount(root, T) {
    const parts = h('div'); let dir;
    UI.io(root, T, {
      sample: 'https://shop.example.com/search?q=red shoes&size=42&sort=price asc#results', rows: 6, mono: true, swap: true,
      onSwap: () => { dir.value = dir.value === 'enc' ? 'dec' : 'enc'; },
      options(box) { dir = UI.seg('dir', [['enc', 'Encode'], ['dec', 'Decode']], 'enc'); const mode = UI.seg('mode', [['comp', 'Component'], ['full', 'Whole URL']], 'full'); box.append(dir, mode); return () => ({ dir: dir.value, mode: mode.value }); },
      compute(t, o) {
        const r = o.dir === 'enc' ? (o.mode === 'comp' ? encodeURIComponent(t) : encodeURI(t)) : (o.mode === 'comp' ? decodeURIComponent(t.replace(/\+/g, ' ')) : decodeURI(t));
        parts.textContent = '';
        try {
          const u = new URL(o.dir === 'enc' ? encodeURI(t.trim()) : r.trim());
          const kv = h('div', { class: 'kv' });
          [['Protocol', u.protocol], ['Host', u.host], ['Path', decodeURIComponent(u.pathname)], ['Hash', u.hash]].filter(x => x[1]).forEach(([k, v]) => kv.append(h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), UI.copyBtn(v, '')));
          const q = [...u.searchParams]; parts.append(UI.panel('URL parts', kv, q.length ? h('div', { css: 'margin-top:12px' }, UI.table(['Parameter', 'Value'], q)) : null));
        } catch { /* not a URL */ }
        return r;
      },
    });
    root.append(h('div', { css: 'margin-top:14px' }, parts));
  },
});

tool({
  id: 'hash-text', cat: 'dev', name: 'Hash Generator', icon: 'hash',
  desc: 'MD5, SHA-1, SHA-256, SHA-384 and SHA-512 of any text, plus HMAC with a key.', kw: 'md5 sha256 sha1 sha512 hmac hash digest checksum text',
  mount(root, T) {
    preload('md5');
    const ta = UI.textarea('t', { rows: 7, mono: true, value: 'The quick brown fox jumps over the lazy dog' });
    const key = UI.input('key', { mono: true, placeholder: 'Optional secret key for HMAC' });
    const upper = UI.check('up', 'Uppercase hex', false);
    const kv = h('div', { class: 'kv' });
    const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    const run = async () => {
      const t = ta.value, data = new TextEncoder().encode(t), k = key.value, res = [];
      if (!k) res.push(['MD5', (await lib('md5')).hash(t)]);
      for (const a of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) {
        if (!crypto.subtle) break;
        if (k) { const ck = await crypto.subtle.importKey('raw', new TextEncoder().encode(k), { name: 'HMAC', hash: a }, false, ['sign']); res.push(['HMAC-' + a, hex(await crypto.subtle.sign('HMAC', ck, data))]); }
        else res.push([a, hex(await crypto.subtle.digest(a, data))]);
      }
      kv.textContent = ''; res.forEach(([n, v]) => { v = upper.checked ? v.toUpperCase() : v; kv.append(h('div', { class: 'k' }, n), h('div', { class: 'v' }, v), UI.copyBtn(v, '')); });
    };
    [ta, key].forEach(e => e.addEventListener('input', run)); upper.input.addEventListener('change', run);
    root.append(UI.panel('Text to hash', h('div', { class: 'stack' }, ta, h('div', { class: 'row' }, h('div', { css: 'flex:1;min-width:200px' }, key), upper))), h('div', { css: 'margin-top:14px' }, UI.panel('Hashes', kv)));
    run();
  },
});

function uuidv7() { const b = crypto.getRandomValues(new Uint8Array(16)); const ts = BigInt(Date.now()); for (let i = 0; i < 6; i++) b[i] = Number((ts >> BigInt(8 * (5 - i))) & 255n); b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80; const x = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`; }
function uuidv4() { if (crypto.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const x = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`; }
tool({
  id: 'uuid-generator', cat: 'dev', name: 'UUID Generator', icon: 'key',
  desc: 'Create random v4 or time-ordered v7 UUIDs, one or thousands at a time.', kw: 'guid uuid unique id generator random v4 v7',
  mount(root, T) {
    const ver = UI.seg('v', [['4', 'Version 4 · random'], ['7', 'Version 7 · time-ordered']], '4');
    const n = UI.num('n', 10, { min: 1, max: 10000 }); const up = UI.check('up', 'Uppercase', false), hy = UI.check('hy', 'Hyphens', true), br = UI.check('br', 'Wrap in {braces}', false);
    const out = UI.textarea('out', { rows: 14, mono: true, readonly: true });
    const gen = () => { const k = clamp(+n.value || 1, 1, 10000); out.value = Array.from({ length: k }, () => { let u = ver.value === '7' ? uuidv7() : uuidv4(); if (!hy.checked) u = u.replace(/-/g, ''); if (up.checked) u = u.toUpperCase(); return br.checked ? `{${u}}` : u; }).join('\n'); };
    root.append(h('div', { class: 'bench' }, UI.panel(h('span', null, 'UUIDs'), h('div', { class: 'stack' }, out, h('div', { class: 'row' }, UI.copyBtn(() => out.value), UI.btn('Download', { kind: 'ghost', small: true, icon: 'download', onClick: () => saveText(out.value, 'uuids.txt') })))),
      h('aside', { class: 'bench-side' }, UI.field('Type', ver), UI.field('How many', n), up, hy, br, UI.btn('Generate', { icon: 'sparkle', block: true, onClick: gen }))));
    [ver, n, up.input, hy.input, br.input].forEach(e => e.addEventListener('change', gen)); gen();
  },
});

tool({
  id: 'password-generator', cat: 'dev', name: 'Password Generator', icon: 'lock', pop: true,
  desc: 'Strong random passwords with the characters you choose and a strength meter.', kw: 'secure random password strong generator passphrase',
  mount(root, T) {
    const len = UI.range('len', { min: 6, max: 64, value: 18, fmt: v => v + ' characters' });
    const sets = { up: ['A–Z', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], lo: ['a–z', 'abcdefghijklmnopqrstuvwxyz'], di: ['0–9', '0123456789'], sy: ['Symbols', '!@#$%^&*()-_=+[]{};:,.?/~'] };
    const C = Object.fromEntries(Object.entries(sets).map(([k, [l]]) => [k, UI.check(k, l, true)]));
    const amb = UI.check('amb', 'Avoid look-alikes (O 0 l 1 I)', true);
    const count = UI.num('count', 5, { min: 1, max: 50 });
    const big = h('div', { class: 'big-out mono', css: 'font-size:clamp(20px,3.4vw,34px);font-family:var(--f-mono);letter-spacing:0' });
    const meter = h('i'), mtxt = h('span', { class: 'rv' }), list = h('div', { class: 'kv' });
    const rand = k => { const lim = Math.floor(2 ** 32 / k) * k; let x; do x = crypto.getRandomValues(new Uint32Array(1))[0]; while (x >= lim); return x % k; };
    const gen = () => {
      const chosen = Object.entries(C).filter(([, c]) => c.checked).map(([k]) => sets[k][1].split('').filter(ch => !amb.checked || !'O0l1I|'.includes(ch)).join(''));
      if (!chosen.length) { big.textContent = 'Pick at least one character set'; return; }
      const pool = chosen.join(''), L = +len.value;
      const one = () => { const a = chosen.map(s => s[rand(s.length)]); while (a.length < L) a.push(pool[rand(pool.length)]); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a.join(''); };
      const pw = one(); big.textContent = pw;
      const bits = L * Math.log2(pool.length), lvl = bits < 40 ? ['Weak', 'var(--bad)', .25] : bits < 64 ? ['Fair', 'var(--warn)', .5] : bits < 90 ? ['Strong', 'var(--ok)', .78] : ['Very strong', 'var(--ok)', 1];
      meter.style.width = lvl[2] * 100 + '%'; meter.style.background = lvl[1]; mtxt.textContent = `${lvl[0]} · ${Math.round(bits)} bits`;
      list.textContent = ''; Array.from({ length: clamp(+count.value || 1, 1, 50) }, one).forEach((p, i) => list.append(h('div', { class: 'k' }, '#' + (i + 1)), h('div', { class: 'v' }, p), UI.copyBtn(p, '')));
    };
    root.append(h('div', { class: 'bench' }, h('div', { class: 'bench-main' }, UI.panel(h('span', null, 'Your password'), big, h('div', { class: 'row between' }, h('div', { class: 'meter', css: 'flex:1;min-width:120px' }, meter), mtxt), h('div', { class: 'row', css: 'margin-top:12px' }, UI.btn('Copy password', { icon: 'copy', onClick: () => copyText(big.textContent) }), UI.btn('New password', { kind: 'ghost', icon: 'reset', onClick: gen }))), UI.panel('More options', list)),
      h('aside', { class: 'bench-side' }, UI.field('Length', len), ...Object.values(C), amb, UI.field('Extra passwords', count), h('p', { class: 'hint' }, 'Generated with your browser\'s cryptographic random source. Nothing is stored or sent.'))));
    [len, count, amb.input, ...Object.values(C).map(c => c.input)].forEach(e => e.addEventListener('input', gen)); gen();
  },
});

tool({
  id: 'qr-generator', cat: 'dev', name: 'QR Code Generator', icon: 'qr', pop: true, hi: true,
  desc: 'QR codes for links, Wi-Fi, contacts, email, phone and SMS — download PNG or SVG.', kw: 'qr code create wifi vcard link barcode scan',
  mount(root, T) {
    preload('qrcode');
    const F = {}; const forms = {};
    const mk = (type, fields) => { forms[type] = h('div', { class: 'stack' }, fields.map(([k, l, v, ph]) => { F[k] = k === 'text' ? UI.textarea(k, { rows: 3, value: v, placeholder: ph }) : UI.input(k, { value: v, placeholder: ph }); return UI.field(l, F[k]); })); };
    mk('url', [['text', 'Link or text', 'https://example.com/menu', '']]);
    mk('wifi', [['ssid', 'Network name (SSID)', 'Cafe Guest', ''], ['wpass', 'Password', 'espresso2026', ''], ['wsec', 'Security (WPA, WEP or none)', 'WPA', '']]);
    mk('vcard', [['fn', 'Full name', 'Priya Nair', ''], ['org', 'Company', 'Northwind Studio', ''], ['tel', 'Phone', '+44 20 7946 0123', ''], ['mail', 'Email', 'priya@example.com', ''], ['web', 'Website', 'https://example.com', '']]);
    mk('email', [['to', 'To', 'hello@example.com', ''], ['sub', 'Subject', 'Order question', ''], ['body', 'Message', 'Hi, I have a question about order #1042.', '']]);
    mk('tel', [['phone', 'Phone number', '+1 555 010 4477', '']]);
    mk('sms', [['sphone', 'Phone number', '+1 555 010 4477', ''], ['smsg', 'Message', 'Running 10 minutes late', '']]);
    const type = UI.seg('type', [['url', 'Link / Text'], ['wifi', 'Wi-Fi'], ['vcard', 'Contact'], ['email', 'Email'], ['tel', 'Phone'], ['sms', 'SMS']], 'url', v => { Object.entries(forms).forEach(([k, f]) => f.hidden = k !== v); draw(); });
    const fg = UI.color('fg', '#111921'), bg = UI.color('bg', '#ffffff');
    const ec = UI.seg('ec', [['L', 'L'], ['M', 'M'], ['Q', 'Q'], ['H', 'H']], 'M');
    const size = UI.range('size', { min: 128, max: 2048, value: 768, step: 64, fmt: v => v + ' px' });
    const margin = UI.range('mg', { min: 0, max: 8, value: 3, fmt: v => v + ' modules' });
    const round = UI.check('round', 'Rounded dots', false);
    const out = h('div', { class: 'qr-out' }); const payloadEl = h('div', { class: 'outbox', css: 'max-height:120px' });
    const esc2 = s => String(s).replace(/([\\;,:"])/g, '\\$1');
    const payload = () => {
      const v = k => F[k].value.trim();
      switch (type.value) {
        case 'wifi': return `WIFI:T:${/none|nopass/i.test(v('wsec')) ? 'nopass' : v('wsec').toUpperCase() || 'WPA'};S:${esc2(v('ssid'))};P:${esc2(v('wpass'))};;`;
        case 'vcard': return `BEGIN:VCARD\nVERSION:3.0\nFN:${v('fn')}\nN:${v('fn').split(' ').reverse().join(';')}\nORG:${v('org')}\nTEL:${v('tel')}\nEMAIL:${v('mail')}\nURL:${v('web')}\nEND:VCARD`;
        case 'email': return `mailto:${v('to')}?subject=${encodeURIComponent(v('sub'))}&body=${encodeURIComponent(v('body'))}`;
        case 'tel': return `tel:${v('phone').replace(/\s/g, '')}`;
        case 'sms': return `SMSTO:${v('sphone').replace(/\s/g, '')}:${v('smsg')}`;
        default: return F.text.value;
      }
    };
    let qr = null, svgStr = '';
    async function draw() {
      const Q = await lib('qrcode'); const p = payload(); payloadEl.textContent = p;
      if (!p) { out.textContent = 'Enter something to encode.'; return; }
      try { qr = Q(0, ec.value); qr.addData(p); qr.make(); } catch { out.textContent = 'That is too much data for one QR code. Shorten it or lower the error correction.'; return; }
      const n = qr.getModuleCount(), m = +margin.value, tot = n + m * 2, S = +size.value, cell = S / tot;
      const c = makeCanvas(S, S), x = c.getContext('2d'); x.fillStyle = bg.value; x.fillRect(0, 0, S, S); x.fillStyle = fg.value;
      let path = '';
      for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) {
        const px = (col + m) * cell, py = (r + m) * cell;
        if (round.checked) { x.beginPath(); x.arc(px + cell / 2, py + cell / 2, cell * .46, 0, 7); x.fill(); path += `<circle cx="${col + m + .5}" cy="${r + m + .5}" r=".46"/>`; }
        else { x.fillRect(Math.floor(px), Math.floor(py), Math.ceil(cell), Math.ceil(cell)); path += `M${col + m} ${r + m}h1v1h-1z`; }
      }
      svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tot} ${tot}" width="${S}" height="${S}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${bg.value}"/>${round.checked ? `<g fill="${fg.value}">${path}</g>` : `<path fill="${fg.value}" d="${path}"/>`}</svg>`;
      c.style.cssText = 'width:min(320px,100%);height:auto;image-rendering:pixelated'; out.textContent = ''; out.append(c); out._c = c;
    }
    const side = h('aside', { class: 'bench-side' }, UI.field('Foreground', fg), UI.field('Background', bg), UI.field('Error correction', ec, 'Higher levels survive damage but hold less data.'), UI.field('Download size', size), UI.field('Quiet zone', margin), round);
    root.append(UI.panel('Content', h('div', { class: 'stack' }, type, ...Object.values(forms))), h('div', { class: 'bench', css: 'margin-top:14px' },
      h('div', { class: 'bench-main' }, UI.panel(h('span', null, 'Your QR code'), h('div', { class: 'stack' }, out, h('div', { class: 'row' }, UI.btn('Download PNG', { icon: 'download', onClick: async () => out._c && saveBlob(await toBlob(out._c, 'image/png'), 'qr-code.png') }), UI.btn('Download SVG', { kind: 'ghost', icon: 'download', onClick: () => svgStr && saveText(svgStr, 'qr-code.svg', 'image/svg+xml') })), h('div', { class: 'cap' }, 'Encoded data'), payloadEl))), side));
    Object.entries(forms).forEach(([k, f]) => f.hidden = k !== 'url');
    let to; root.addEventListener('input', () => { clearTimeout(to); to = setTimeout(draw, 80); }); root.addEventListener('change', () => { clearTimeout(to); to = setTimeout(draw, 30); });
    draw();
  },
});

tool({
  id: 'qr-scanner', cat: 'dev', name: 'QR Code Reader', icon: 'scan',
  desc: 'Read QR codes with your camera, or from a screenshot or photo.', kw: 'scan decode qr reader image screenshot camera upi',
  mount(root, T) {
    preload('jsqr');
    const res = h('div', { class: 'stack' });
    const prev = h('div', { class: 'qr-out', hidden: true });
    const scan = async files => {
      const f = files[0]; if (!f) return; const J = await lib('jsqr'); const img = await loadImg(f);
      prev.hidden = false; prev.textContent = ''; prev.append(h('img', { src: img.src, alt: 'Image being scanned', css: 'max-height:320px' }));
      let code = null; const { w, h: hh } = imgSize(img);
      for (const mx of [1600, 900, 2600, 500]) { const k = Math.min(1, mx / Math.max(w, hh)); const c = resizeCanvas(img, Math.max(1, Math.round(w * k)), Math.max(1, Math.round(hh * k))); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); code = J(d.data, c.width, c.height, { inversionAttempts: 'attemptBoth' }); if (code) break; }
      res.textContent = '';
      if (!code) { res.append(h('div', { class: 'err-box' }, 'No QR code found. Try a sharper image, or crop closer to the code.')); return; }
      showResult(code.data);
    };
    const showResult = t => {
      res.textContent = ''; const isUrl = /^https:\/\//i.test(t);
      res.append(h('div', { class: 'ok-box' }, 'QR code found'), h('div', { class: 'outbox' }, t), h('div', { class: 'row' }, UI.copyBtn(t, 'Copy text'), isUrl && h('a', { class: 'btn btn-ghost btn-sm', href: t, target: '_blank', rel: 'noopener noreferrer' }, ic('link', 16), h('span', null, 'Open link'))),
        /^WIFI:/i.test(t) && h('p', { class: 'hint' }, 'This is a Wi-Fi login. Network: ' + ((t.match(/S:((?:\\.|[^;])*)/) || [])[1] || '?') + ' · Password: ' + ((t.match(/P:((?:\\.|[^;])*)/) || [])[1] || 'none')));
    };
    const sample = async () => { await lib('qrcode'); const q = qrcode(0, 'M'); q.addData('https://example.com/sample-qr'); q.make(); const n = q.getModuleCount(), c = makeCanvas((n + 8) * 10, (n + 8) * 10), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + 4) * 10, (r + 4) * 10, 10, 10); return new File([await toBlob(c, 'image/png')], 'sample-qr.png', { type: 'image/png' }); };
    const dz = UI.drop({ accept: 'image/*', title: 'Drop a QR code image', hint: 'Screenshots work well. You can also paste an image.', sample, onFiles: scan });
    const video = h('video', { playsinline: true, muted: true, autoplay: true, css: 'width:100%;border-radius:10px;background:#000;display:block' });
    let stream = null, timer = 0;
    const stopCam = () => { clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; camPanel.hidden = true; dz.hidden = false; camBtn.hidden = false; };
    const camPanel = UI.panel(h('span', null, 'Point the camera at a QR code'), h('div', { class: 'stack' }, video, UI.btn('Stop camera', { kind: 'ghost', small: true, icon: 'x', onClick: stopCam }))); camPanel.hidden = true;
    const camBtn = UI.btn('Scan with camera', { icon: 'camera', block: true, onClick: async () => {
      if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) throw new Error('Camera access isn\'t available here. Upload a photo of the code instead.');
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); }
      catch (e) { throw new Error(e && e.name === 'NotAllowedError' ? 'Camera permission was refused. Allow camera access, or upload a photo of the code.' : 'Couldn\'t start the camera here. Upload a photo of the code instead.'); }
      video.srcObject = stream; await video.play().catch(() => {}); camPanel.hidden = false; dz.hidden = true; camBtn.hidden = true;
      const J = await lib('jsqr'), c = makeCanvas(1, 1), x = c.getContext('2d', { willReadFrequently: true });
      const loop = () => {
        if (!stream) return;
        if (video.videoWidth) { const k = Math.min(1, 800 / video.videoWidth); c.width = video.videoWidth * k; c.height = video.videoHeight * k; x.drawImage(video, 0, 0, c.width, c.height); const code = J(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); if (code && code.data) { showResult(code.data); stopCam(); if (navigator.vibrate) navigator.vibrate(60); return; } }
        timer = setTimeout(loop, 160);
      };
      loop();
    } });
    T.onCleanup(stopCam);
    T.acceptDrop = scan; if (T.pending) { scan(T.pending); T.pending = null; }
    root.append(h('div', { class: 'split' }, h('div', { class: 'stack' }, camBtn, camPanel, dz, prev), UI.panel('Result', res)));
    res.append(h('div', { class: 'empty' }, 'Decoded text appears here.'));
  },
});

tool({
  id: 'regex-tester', cat: 'dev', name: 'Regex Tester', icon: 'search',
  desc: 'Test regular expressions live with highlighted matches, groups and replace preview.', kw: 'regular expression regexp pattern match test javascript',
  mount(root, T) {
    const pat = UI.input('pat', { mono: true, value: '(\\w+)@([\\w.-]+\\.\\w+)' }), flags = UI.input('flags', { mono: true, value: 'g' });
    const txt = UI.textarea('txt', { rows: 8, mono: true, value: 'Contact sales@northwind.example or support@help.northwind.example.\nOld address: info@legacy-mail.example' });
    const rep = UI.input('rep', { mono: true, value: '$1 [at] $2' });
    const hl = h('div', { class: 'outbox' }), groups = h('div'), repOut = h('div', { class: 'outbox' }), err = h('div', { class: 'err-box', hidden: true }), cnt = h('span', { class: 'pill' });
    const run = () => {
      let rx; try { rx = new RegExp(pat.value, flags.value.includes('g') ? flags.value : flags.value + 'g'); err.hidden = true; } catch (e) { err.hidden = false; err.textContent = e.message; return; }
      const t = txt.value; let html = '', last = 0, rows = [], i = 0;
      if (pat.value) for (const m of t.matchAll(rx)) { if (m[0] === '' && i++ > 5000) break; html += esc(t.slice(last, m.index)) + `<mark>${esc(m[0]) || '​'}</mark>`; last = m.index + m[0].length; rows.push([rows.length + 1, m.index, m[0], ...m.slice(1).map(g => g ?? '—')]); if (rows.length > 1000) break; }
      html += esc(t.slice(last)); hl.innerHTML = html; cnt.textContent = `${rows.length} match${rows.length === 1 ? '' : 'es'}`;
      groups.textContent = ''; if (rows.length) { const ng = rows[0].length - 3; groups.append(UI.table(['#', 'Index', 'Match', ...Array.from({ length: ng }, (_, k) => 'Group ' + (k + 1))], rows.slice(0, 200).map(r => r.map(String)), [0, 1])); }
      try { repOut.textContent = pat.value ? t.replace(new RegExp(pat.value, flags.value), rep.value) : t; } catch { }
    };
    [pat, flags, txt, rep].forEach(e => e.addEventListener('input', run));
    root.append(UI.panel('Pattern', h('div', { class: 'row' }, h('span', { class: 'mono' }, '/'), h('div', { css: 'flex:1;min-width:180px' }, pat), h('span', { class: 'mono' }, '/'), h('div', { css: 'width:90px' }, flags)), err, h('p', { class: 'hint', css: 'margin-top:8px' }, 'Flags: g global · i ignore case · m multiline · s dot-all · u unicode')),
      h('div', { class: 'split', css: 'margin-top:14px' }, UI.panel('Test text', txt), UI.panel(h('span', null, 'Matches'), cnt, h('div', { css: 'margin-top:10px' }, hl))),
      h('div', { css: 'margin-top:14px' }, UI.panel('Groups', groups)), h('div', { css: 'margin-top:14px' }, UI.panel('Replace preview', h('div', { class: 'stack' }, UI.field('Replace with', rep, '$1, $2… insert groups; $& inserts the whole match.'), repOut))));
    run();
  },
});

tool({
  id: 'jwt-decoder', cat: 'dev', name: 'JWT Decoder', icon: 'key',
  desc: 'Decode a JSON Web Token, read its expiry times, and verify its signature.', kw: 'jwt token decode verify signature json web token claims bearer auth',
  mount(root, T) {
    const demoBody = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' + b64enc(JSON.stringify({ sub: 'user_8241', name: 'Sample User', role: 'editor', iat: Math.floor(Date.now() / 1000) - 86400, exp: Math.floor(Date.now() / 1000) + 86400 * 30 }), true);
    const ta = UI.textarea('jwt', { rows: 5, mono: true, value: demoBody + '.' });
    const keyIn = UI.textarea('key', { rows: 3, mono: true, value: 'docstock-sample-secret', placeholder: 'HMAC secret, or a public key (PEM or JWK) for RS/PS/ES tokens' });
    const ver = h('div');
    const hd = h('pre', { class: 'outbox' }), pl = h('pre', { class: 'outbox' }), claims = h('div', { class: 'stack' }), err = h('div', { class: 'err-box', hidden: true });
    const run = () => {
      const p = ta.value.trim().replace(/^Bearer\s+/i, '').split('.');
      try {
        if (p.length < 2) throw new Error('A JWT has three parts separated by dots.');
        const H = JSON.parse(b64dec(p[0])), P = JSON.parse(b64dec(p[1])); err.hidden = true;
        hd.textContent = JSON.stringify(H, null, 2); pl.textContent = JSON.stringify(P, null, 2); claims.textContent = '';
        const now = Date.now() / 1000;
        [['exp', 'Expires'], ['iat', 'Issued'], ['nbf', 'Not before']].forEach(([k, l]) => { if (typeof P[k] === 'number') { const d = new Date(P[k] * 1000); const state = k === 'exp' ? (P[k] < now ? ['Expired', 'err-box'] : ['Valid', 'ok-box']) : null; claims.append(h('div', { class: state ? state[1] : 'note' }, h('b', null, `${l}: `), d.toLocaleString(), ` (${relTime(P[k] * 1000)})`, state ? ` · ${state[0]}` : '')); } });
        claims.append(h('p', { class: 'hint' }, 'Decoding and verification happen on your device only.'));
        verify();
      } catch (e) { err.hidden = false; err.textContent = e.message.includes('JSON') ? 'This token\'s parts aren\'t valid Base64-encoded JSON.' : e.message; }
    };
    let vt = 0; const verify = () => { clearTimeout(vt); vt = setTimeout(async () => { ver.textContent = ''; if (!keyIn.value.trim()) { ver.append(h('p', { class: 'hint' }, 'Add the secret or public key to check the signature.')); return; } try { const ok = await verifyJwt(ta.value.trim().replace(/^Bearer\s+/i, ''), keyIn.value.trim()); ver.append(h('div', { class: ok ? 'ok-box' : 'err-box' }, ok ? 'Signature verified: this token was signed with that key.' : 'Signature does not match this key.')); } catch (e) { ver.append(h('div', { class: 'err-box' }, e.message)); } }, 150); };
    ta.addEventListener('input', run); keyIn.addEventListener('input', verify);
    root.append(UI.panel('Token', ta, err), h('div', { class: 'split', css: 'margin-top:14px' }, UI.panel('Header', hd), UI.panel('Payload', pl)), h('div', { class: 'split', css: 'margin-top:14px' }, UI.panel('Times', claims), UI.panel('Verify signature', h('div', { class: 'stack' }, keyIn, ver))));
    (async () => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('docstock-sample-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(demoBody))); let bin = ''; sig.forEach(c => bin += String.fromCharCode(c)); if (ta.value === demoBody + '.') { ta.value = demoBody + '.' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); run(); } })();
    run();
  },
});
async function verifyJwt(token, key) {
  const [h64, p64, s64] = token.split('.'); if (!s64) throw new Error('This token has no signature part.');
  const alg = JSON.parse(b64dec(h64)).alg || '', bits = alg.slice(2), hash = { 256: 'SHA-256', 384: 'SHA-384', 512: 'SHA-512' }[bits];
  if (!hash) throw new Error(`Verifying "${alg}" tokens isn't supported.`);
  const data = new TextEncoder().encode(h64 + '.' + p64), sig = Uint8Array.from(atob(s64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s64.length + 3) % 4)), c => c.charCodeAt(0));
  if (alg.startsWith('HS')) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash }, false, ['verify']); return crypto.subtle.verify('HMAC', k, sig, data); }
  const algo = alg.startsWith('RS') ? { name: 'RSASSA-PKCS1-v1_5', hash } : alg.startsWith('PS') ? { name: 'RSA-PSS', hash } : alg.startsWith('ES') ? { name: 'ECDSA', namedCurve: { 256: 'P-256', 384: 'P-384', 512: 'P-521' }[bits] } : null;
  if (!algo) throw new Error(`Verifying "${alg}" tokens isn't supported.`);
  let k;
  try {
    if (key.startsWith('{')) k = await crypto.subtle.importKey('jwk', JSON.parse(key), algo, false, ['verify']);
    else { const der = Uint8Array.from(atob(key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0)); k = await crypto.subtle.importKey('spki', der, algo, false, ['verify']); }
  } catch { throw new Error('That key couldn\'t be read. Paste a public key in PEM ("BEGIN PUBLIC KEY") or JWK format.'); }
  const params = algo.name === 'RSA-PSS' ? { name: 'RSA-PSS', saltLength: +bits / 8 } : algo.name === 'ECDSA' ? { name: 'ECDSA', hash } : algo.name;
  return crypto.subtle.verify(params, k, sig, data);
}
function relTime(ms) { const d = (ms - Date.now()) / 1000, a = Math.abs(d); const r = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }); const [v, u] = a < 60 ? [d, 'second'] : a < 3600 ? [d / 60, 'minute'] : a < 86400 ? [d / 3600, 'hour'] : a < 2592000 ? [d / 86400, 'day'] : a < 31536000 ? [d / 2592000, 'month'] : [d / 31536000, 'year']; return r.format(Math.round(v), u); }

function parseColor(s) { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#010203'; c.fillStyle = s.trim(); const v = c.fillStyle; if (v === '#010203' && !/^#?010203$/i.test(s.trim())) return null; if (v[0] === '#') return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)]; const m = v.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : null; }
const lum = (r, g, b) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
const contrast = (a, b) => { const x = lum(...a), y = lum(...b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
tool({
  id: 'color-converter', cat: 'dev', name: 'Color Converter', icon: 'palette',
  desc: 'Convert HEX, RGB, HSL, HSV and CMYK, check contrast, and get tints and shades.', kw: 'hex rgb hsl cmyk color picker contrast wcag shades tints',
  mount(root, T) {
    const inp = UI.input('c', { mono: true, value: '#0C9A89' }); const pick = UI.color('pick', '#0c9a89');
    const sw = h('div', { css: 'height:120px;border-radius:12px;border:1px solid var(--line);transition:background .25s' });
    const kv = h('div', { class: 'kv' }), con = h('div', { class: 'stack' }), shades = h('div', { class: 'swatches' }), err = h('div', { class: 'err-box', hidden: true });
    const run = () => {
      const rgb = parseColor(inp.value); if (!rgb) { err.hidden = false; err.textContent = 'Use a format like #1a2b3c, rgb(26 43 60), hsl(210 40% 17%) or a name like teal.'; return; } err.hidden = true;
      const [r, g, b] = rgb, hex = rgbHex(r, g, b), [hh, s, l] = rgbToHsl(r, g, b);
      const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, hsv = [hh, mx ? Math.round((mx - mn) / mx * 100) : 0, Math.round(mx * 100)];
      const k = 1 - mx, cmyk = k === 1 ? [0, 0, 0, 100] : [r, g, b].map(v => Math.round((1 - v / 255 - k) / (1 - k) * 100)).concat(Math.round(k * 100));
      sw.style.background = hex; pick.value = hex;
      kv.textContent = ''; [['HEX', hex.toUpperCase()], ['RGB', `rgb(${r}, ${g}, ${b})`], ['HSL', `hsl(${hh}, ${s}%, ${l}%)`], ['HSV', `hsv(${hsv[0]}, ${hsv[1]}%, ${hsv[2]}%)`], ['CMYK', `cmyk(${cmyk.join('%, ')}%)`], ['CSS var', `--brand: ${hex};`]].forEach(([n, v]) => kv.append(h('div', { class: 'k' }, n), h('div', { class: 'v' }, v), UI.copyBtn(v, '')));
      con.textContent = '';
      [['On white', [255, 255, 255]], ['On black', [0, 0, 0]]].forEach(([n, bgc]) => { const cr = contrast(rgb, bgc); const pass = cr >= 7 ? 'AAA' : cr >= 4.5 ? 'AA' : cr >= 3 ? 'AA large text' : 'Fails'; con.append(h('div', { class: 'row', css: `padding:12px;border-radius:8px;background:rgb(${bgc});color:${hex};font-weight:700;justify-content:space-between` }, h('span', null, `${n} · Sample text`), h('span', { css: `font:600 12px var(--f-mono);padding:3px 7px;border-radius:5px;background:${cr >= 4.5 ? '#16804A' : cr >= 3 ? '#A86300' : '#C62F2F'};color:#fff` }, `${cr.toFixed(2)}:1 · ${pass}`))); });
      shades.textContent = ''; [95, 85, 72, 60, l, 40, 30, 20, 10].forEach(L => { const c = `hsl(${hh} ${s}% ${L}%)`; const x = parseColor(c); const hx = rgbHex(...x); shades.append(h('button', { type: 'button', class: 'sw', title: 'Use ' + hx, onclick: () => { inp.value = hx; run(); } }, h('i', { css: `background:${hx}` }), hx)); });
    };
    inp.addEventListener('input', run); pick.addEventListener('input', () => { inp.value = pick.value; run(); });
    root.append(h('div', { class: 'bench' }, h('div', { class: 'bench-main' }, UI.panel('Color', h('div', { class: 'stack' }, h('div', { class: 'row' }, h('div', { css: 'flex:1;min-width:200px' }, inp), pick), err, sw)), UI.panel('Formats', kv), UI.panel('Tints & shades · click to use', shades)), h('aside', { class: 'bench-side' }, h('div', { class: 'panel-t' }, 'Contrast (WCAG)'), con, h('p', { class: 'hint' }, 'AA needs 4.5:1 for body text; AAA needs 7:1.'))));
    run();
  },
});

tool({
  id: 'timestamp', cat: 'dev', name: 'Unix Timestamp Converter', icon: 'clock',
  desc: 'Convert epoch seconds or milliseconds to dates and back, with a live clock.', kw: 'epoch unix time timestamp convert date utc iso',
  mount(root, T) {
    const nowS = h('div', { class: 'v mono', css: 'font:700 28px var(--f-mono)' }), nowMs = h('div', { class: 'hint mono' });
    const tick1 = () => { const n = Date.now(); nowS.textContent = Math.floor(n / 1000); nowMs.textContent = n + ' ms'; };
    const iv = setInterval(tick1, 250); T.onCleanup(() => clearInterval(iv)); tick1();
    const ep = UI.input('ep', { mono: true, value: String(Math.floor(Date.now() / 1000) - 86400 * 3) }); const kv = h('div', { class: 'kv' });
    const dt = UI.input('dt', { type: 'datetime-local', value: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) }); const kv2 = h('div', { class: 'kv' });
    const row = (box, k, v) => box.append(h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), UI.copyBtn(String(v), ''));
    const fromEp = () => { kv.textContent = ''; const raw = ep.value.trim(); if (!/^-?\d+(\.\d+)?$/.test(raw)) return; let n = +raw; const unit = Math.abs(n) > 1e11 ? 'milliseconds' : 'seconds'; const ms = unit === 'seconds' ? n * 1000 : n; const d = new Date(ms); if (isNaN(d)) return; row(kv, 'Read as', unit); row(kv, 'Local', d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })); row(kv, 'UTC', d.toUTCString()); row(kv, 'ISO 8601', d.toISOString()); row(kv, 'Relative', relTime(ms)); };
    const fromDt = () => { kv2.textContent = ''; const d = new Date(dt.value); if (isNaN(d)) return; row(kv2, 'Seconds', Math.floor(d / 1000)); row(kv2, 'Milliseconds', +d); row(kv2, 'ISO 8601', d.toISOString()); };
    ep.addEventListener('input', fromEp); dt.addEventListener('input', fromDt);
    root.append(UI.panel('Current Unix time', h('div', { class: 'row between' }, h('div', null, nowS, nowMs), h('div', { class: 'row' }, UI.copyBtn(() => nowS.textContent, 'Copy seconds'), UI.btn('Use it', { kind: 'ghost', small: true, onClick: () => { ep.value = nowS.textContent; fromEp(); } })))),
      h('div', { class: 'split', css: 'margin-top:14px' }, UI.panel('Timestamp → date', h('div', { class: 'stack' }, UI.field('Unix timestamp (s or ms)', ep), kv)), UI.panel('Date → timestamp', h('div', { class: 'stack' }, UI.field('Date and time (your time zone)', dt), kv2))));
    fromEp(); fromDt();
  },
});

tool({
  id: 'number-base', cat: 'dev', name: 'Number Base Converter', icon: 'hash',
  desc: 'Convert between binary, octal, decimal, hexadecimal and any base up to 36.', kw: 'binary hex octal decimal base convert radix',
  mount(root, T) {
    const bases = [['bin', 'Binary (2)', 2], ['oct', 'Octal (8)', 8], ['dec', 'Decimal (10)', 10], ['hex', 'Hexadecimal (16)', 16]];
    const F = {}; const cb = UI.num('cb', 36, { min: 2, max: 36 }); const cv = UI.input('cv', { mono: true });
    const DIG = '0123456789abcdefghijklmnopqrstuvwxyz';
    const parse = (s, b) => { s = s.trim().toLowerCase().replace(/[\s_]/g, '').replace(/^0[xbo]/, ''); if (!s) return null; let neg = s[0] === '-'; if (neg) s = s.slice(1); let n = 0n; for (const ch of s) { const d = DIG.indexOf(ch); if (d < 0 || d >= b) throw new Error(`"${ch}" isn't a valid digit in base ${b}.`); n = n * BigInt(b) + BigInt(d); } return neg ? -n : n; };
    const err = h('div', { class: 'err-box', hidden: true });
    const set = (src, n) => { bases.forEach(([k, , b]) => { if (k !== src) F[k].value = n == null ? '' : n.toString(b); }); if (src !== 'custom') cv.value = n == null ? '' : n.toString(clamp(+cb.value || 36, 2, 36)); };
    bases.forEach(([k, , b]) => { F[k] = UI.input(k, { mono: true }); F[k].addEventListener('input', () => { try { set(k, parse(F[k].value, b)); err.hidden = true; } catch (e) { err.hidden = false; err.textContent = e.message; } }); });
    cv.addEventListener('input', () => { try { set('custom', parse(cv.value, clamp(+cb.value || 36, 2, 36))); err.hidden = true; } catch (e) { err.hidden = false; err.textContent = e.message; } });
    cb.addEventListener('input', () => { try { set('dec', parse(F.dec.value, 10)); } catch {} });
    root.append(UI.panel('Type in any box', h('div', { class: 'stack' }, err, ...bases.map(([k, l]) => UI.field(l, F[k])), h('div', { class: 'row', css: 'align-items:flex-end' }, h('div', { css: 'width:110px' }, UI.field('Custom base', cb)), h('div', { css: 'flex:1;min-width:200px' }, UI.field('Value', cv))))));
    F.dec.value = '2026'; set('dec', 2026n);
  },
});

tool({
  id: 'barcode-generator', cat: 'dev', name: 'Barcode Generator', icon: 'barcode',
  desc: 'Make Code 128, EAN-13, UPC, Code 39 and ITF-14 barcodes as PNG or SVG.', kw: 'barcode ean upc code128 code39 product label generator',
  mount(root, T) {
    preload('barcode');
    const val = UI.input('val', { mono: true, value: 'FS-2026-00142' });
    const fmt = UI.select('fmt', [['CODE128', 'Code 128 · any text'], ['EAN13', 'EAN-13 · retail (12–13 digits)'], ['EAN8', 'EAN-8'], ['UPC', 'UPC-A (11–12 digits)'], ['CODE39', 'Code 39'], ['ITF14', 'ITF-14 · cartons'], ['codabar', 'Codabar'], ['MSI', 'MSI']], 'CODE128', () => { const ex = { EAN13: '590123412345', EAN8: '9638507', UPC: '04210000526', ITF14: '1540014128876', CODE39: 'FS-2026', codabar: 'A40156B', MSI: '1234567' }[fmt.value]; if (ex) val.value = ex; draw(); });
    const bw = UI.range('bw', { min: 1, max: 5, value: 2, step: .5, fmt: v => v + ' px' }), bh = UI.range('bh', { min: 30, max: 200, value: 90, fmt: v => v + ' px' });
    const text = UI.check('txt', 'Show the value under the bars', true); const fg = UI.color('fg', '#000000'), bg = UI.color('bg', '#ffffff');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); const out = h('div', { class: 'qr-out' }, svg); const err = h('div', { class: 'err-box', hidden: true });
    async function draw() { const JB = await lib('barcode'); try { JB(svg, val.value, { format: fmt.value, width: +bw.value, height: +bh.value, displayValue: text.checked, lineColor: fg.value, background: bg.value, margin: 12, font: 'monospace', fontSize: 16 }); err.hidden = true; svg.style.display = ''; } catch (e) { err.hidden = false; err.textContent = `“${val.value}” isn't valid for ${fmt.value}. ${fmt.value.startsWith('EAN') || fmt.value === 'UPC' ? 'Use digits only.' : ''}`; svg.style.display = 'none'; } }
    const svgText = () => new XMLSerializer().serializeToString(svg);
    root.append(h('div', { class: 'bench' }, h('div', { class: 'bench-main' }, UI.panel('Value', val), UI.panel(h('span', null, 'Barcode'), h('div', { class: 'stack' }, out, err, h('div', { class: 'row' },
      UI.btn('Download PNG', { icon: 'download', onClick: async () => { const img = await loadImg(new Blob([svgText()], { type: 'image/svg+xml' })); const { w, h: hh } = imgSize(img); const c = drawToCanvas(img, w * 3, hh * 3, bg.value); return saveBlob(await toBlob(c, 'image/png'), `barcode-${val.value.replace(/\W+/g, '-')}.png`); } }),
      UI.btn('Download SVG', { kind: 'ghost', icon: 'download', onClick: () => saveText(svgText(), 'barcode.svg', 'image/svg+xml') }))))),
      h('aside', { class: 'bench-side' }, UI.field('Type', fmt), UI.field('Bar width', bw), UI.field('Height', bh), text, h('div', { class: 'row', css: 'gap:14px' }, h('span', { class: 'lbl' }, 'Bars'), fg, h('span', { class: 'lbl' }, 'Background'), bg))));
    root.addEventListener('input', draw); root.addEventListener('change', draw); draw();
  },
});
