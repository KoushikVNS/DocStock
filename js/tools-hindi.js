/* Hindi & Indian-language tools. */
'use strict';

/* ── Phonetic Hindi typing (Hinglish / ITRANS-style) ── */
const HV = [['aa', 'आ', 'ा'], ['A', 'आ', 'ा'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ee', 'ई', 'ी'], ['ii', 'ई', 'ी'], ['I', 'ई', 'ी'], ['oo', 'ऊ', 'ू'], ['uu', 'ऊ', 'ू'], ['U', 'ऊ', 'ू'], ['RRi', 'ऋ', 'ृ'], ['RR', 'ऋ', 'ृ'], ['a', 'अ', ''], ['i', 'इ', 'ि'], ['u', 'उ', 'ु'], ['e', 'ए', 'े'], ['o', 'ओ', 'ो']];
const HC = [['ksh', 'क्ष'], ['x', 'क्ष'], ['jn', 'ज्ञ'], ['GY', 'ज्ञ'], ['kh', 'ख'], ['gh', 'घ'], ['chh', 'छ'], ['Ch', 'छ'], ['ch', 'च'], ['jh', 'झ'], ['Th', 'ठ'], ['Dh', 'ढ'], ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'], ['Sh', 'ष'], ['sh', 'श'], ['NG', 'ङ'], ['NY', 'ञ'], ['Rh', 'ढ़'],
  ['k', 'क'], ['g', 'ग'], ['c', 'क'], ['j', 'ज'], ['T', 'ट'], ['D', 'ड'], ['N', 'ण'], ['t', 'त'], ['d', 'द'], ['n', 'न'], ['p', 'प'], ['f', 'फ़'], ['b', 'ब'], ['m', 'म'], ['y', 'य'], ['r', 'र'], ['l', 'ल'], ['v', 'व'], ['w', 'व'], ['s', 'स'], ['S', 'श'], ['h', 'ह'], ['q', 'क़'], ['z', 'ज़'], ['R', 'ड़'], ['K', 'ख़'], ['G', 'ग़'], ['L', 'ळ']];
const HO = [['OM', 'ॐ'], ['MN', 'ँ'], ['.N', 'ँ'], ['.n', 'ं'], ['M', 'ं'], ['H', 'ः'], ['||', '॥'], ['|', '।'], ['_', '्']];
const HTOK = [...HO.map(x => [x[0], 'o', x[1]]), ...HC.map(x => [x[0], 'c', x[1]]), ['ei', 'v', 'ए', 'े'], ...HV.map(x => [x[0], 'v', x[1], x[2]])].sort((a, b) => b[0].length - a[0].length);
/* Consonant pairs that Hindi normally writes as joined letters. In smart mode other pairs keep the
   inherent "a" between them, so Hinglish like "milte" gives मिलते while "namaste" still gives नमस्ते. */
const CLUSTERS = new Set(('s.t s.th s.tr s.p s.ph s.v s.w s.y s.r s.m s.k_ n.d n.dh n.t n.th n.k n.kh n.g n.gh n.ch n.chh n.j n.jh n.y n.n n.h m.b m.bh m.p m.m m.y m.h m.r t.t t.th t.y t.r t.v t.m t.s t.n_ d.d d.dh d.y d.r d.v d.m d.g d.bh ' +
  'k.k k.y k.r k.t k.l k.v k.s k.sh k.Sh g.y g.r g.l g.n g.dh p.p p.y p.r p.l p.t b.r b.l b.d b.dh b.y bh.r bh.y dh.r dh.y dh.v ch.ch ch.chh ch.y j.j j.y j.v j.r ' +
  'sh.r sh.v sh.y sh.ch sh.n sh.m sh.l l.l l.y l.h l.k l.p v.y y.y h.y h.m h.n h.r h.v h.l r.y r.m r.g r.v r.sh r.th r.k r.p r.dh r.d r.j r.b r.bh r.ch r.Sh r.N ' +
  'T.T T.Th T.y D.D D.Dh D.y N.T N.Th N.D N.Dh N.y Sh.T Sh.Th Sh.N Sh.k Sh.p Sh.m ksh.m ksh.y ksh.v x.m x.y ph.r ph.l f.r f.l z.y q.t').split(' ').filter(x => !x.endsWith('_')));
const LONG_NASAL = new Set(['ai', 'e', 'ei', 'ee', 'ii', 'I', 'o', 'oo', 'uu', 'U', 'au', 'i']);
function hindiTranslit(src, o = {}) {
  const toks = []; let i = 0;
  while (i < src.length) {
    if (src[i] === '{') { const j = src.indexOf('}', i); toks.push({ t: 'lit', s: src.slice(i + 1, j < 0 ? undefined : j) }); i = j < 0 ? src.length : j + 1; continue; }
    let tok = null; for (const t of HTOK) if (src.startsWith(t[0], i)) { tok = t; break; }
    if (!tok) { toks.push({ t: 'x', s: src[i], prev: src[i - 1], next: src[i + 1] }); i++; continue; }
    toks.push({ t: tok[1], k: tok[0], g: tok[2], m: tok[3] }); i += tok[0].length;
  }
  const end = j => j >= toks.length || toks[j].t === 'x' && !/[A-Za-z]/.test(toks[j].s) || toks[j].t === 'lit';
  let out = '', prev = null;
  for (let j = 0; j < toks.length; j++) {
    const k = toks[j], pc = prev && prev.t === 'c';
    if (k.t === 'c') {
      if (pc && (!o.smart || CLUSTERS.has(prev.k + '.' + k.k))) out += '्';
      out += k.g;
    } else if (k.t === 'v') {
      const nk = toks[j + 1];
      if (o.smart && nk && nk.t === 'c' && nk.k === 'n' && end(j + 2) && LONG_NASAL.has(k.k) && pc) { out += (k.k === 'i' ? 'ी' : k.m) + 'ं'; prev = { t: 'v' }; j++; continue; }
      if (o.smart && k.k === 'a' && pc && end(j + 1) && prev.k !== 'h') out += 'ा';
      else if (o.smart && k.k === 'i' && pc && end(j + 1)) out += 'ी';
      else out += pc ? k.m : k.g;
    } else if (k.t === 'o') { if (k.k === '_') { if (pc) out += '्'; } else out += k.g; }
    else if (k.t === 'lit') out += k.s;
    else {
      let c = k.s;
      if (o.digits && /\d/.test(c)) c = '०१२३४५६७८९'[c];
      else if (o.danda && c === '.' && !/\d/.test(k.prev || '') && k.next !== '.' && k.prev !== '.') c = '।';
      out += c;
    }
    prev = k;
  }
  return out;
}

tool({
  id: 'hindi-typing', cat: 'hindi', name: 'Hindi Typing', icon: 'type', pop: true,
  desc: 'Type Hindi with an English keyboard — "namaste" becomes नमस्ते — or tap letters on the Hindi keypad.', kw: 'hindi typing transliteration hinglish devanagari keyboard unicode type in hindi',
  mount(root, T) {
    const inp = UI.textarea('in', { rows: 7, mono: false, value: 'namaste! mera naam raadhaa hai. aap kaise hain?\nkal subah 10 baje {DocStock} par milte hain.', placeholder: 'Type in English letters, e.g. "dhanyavaad"' });
    const out = UI.textarea('out', { rows: 7, mono: false, spell: true });
    out.style.fontSize = '20px'; out.style.fontFamily = '"Noto Sans Devanagari", var(--f-body)';
    const smart = UI.check('smart', 'Smart Hinglish spelling', true), dig = UI.check('dig', 'Hindi digits (१२३)', false), dan = UI.check('dan', 'Full stop becomes । (danda)', true);
    const upd = () => { out.value = hindiTranslit(inp.value, { smart: smart.checked, digits: dig.checked, danda: dan.checked }); cnt.textContent = `${graphemes(out.value)} characters`; };
    const cnt = h('span', { class: 'hint', css: 'margin-left:auto' });
    inp.addEventListener('input', upd); [smart, dig, dan].forEach(c => c.input.addEventListener('change', upd));
    const insert = t => { const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? a; inp.value = inp.value.slice(0, a) + t + inp.value.slice(b); inp.setSelectionRange(a + t.length, a + t.length); inp.focus(); upd(); };
    const keys = (label, arr) => h('div', { class: 'stack', css: 'gap:6px' }, h('span', { class: 'cap' }, label), h('div', { class: 'hkeys' }, arr.map(k => h('button', { type: 'button', onclick: () => insert(k) }, k))));
    const pad = h('div', { class: 'stack' },
      keys('Vowels', 'अ आ इ ई उ ऊ ऋ ए ऐ ओ औ अं अः'.split(' ')),
      keys('Signs (after a letter)', 'ा ि ी ु ू ृ े ै ो ौ ं ँ ः ् ़'.split(' ')),
      keys('Consonants', 'क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह क्ष त्र ज्ञ श्र ड़ ढ़'.split(' ')),
      keys('Numbers & marks', '० १ २ ३ ४ ५ ६ ७ ८ ९ । ॥ ₹ ॐ'.split(' ')));
    const guide = UI.table(['Type', 'Get', 'Type', 'Get', 'Type', 'Get'], [
      ['aa / A', 'आ ा', 'kh', 'ख', 'sh', 'श'], ['i', 'इ ि', 'gh', 'घ', 'Sh', 'ष'], ['ee / I', 'ई ी', 'ch', 'च', 'ksh / x', 'क्ष'], ['u', 'उ ु', 'chh', 'छ', 'jn', 'ज्ञ'],
      ['oo / U', 'ऊ ू', 'T / Th', 'ट ठ', 'R / Rh', 'ड़ ढ़'], ['e / ai', 'ए ै', 'D / Dh', 'ड ढ', 'M', 'ं'], ['o / au', 'ओ ौ', 'N', 'ण', 'MN', 'ँ'], ['RRi', 'ऋ ृ', 'f / z / q', 'फ़ ज़ क़', '_', '् (halant)']]);
    root.append(h('div', { class: 'split' },
      UI.panel(h('span', null, 'Type in English letters'), h('div', { class: 'stack' }, inp, h('div', { class: 'row' }, smart, dig, dan), h('p', { class: 'hint' }, 'Smart spelling reads everyday Hinglish: "mera" → मेरा, "milte hain" → मिलते हैं. Turn it off to control joined letters exactly (type _ for a halant). Put English words in {curly braces} to keep them.'))),
      UI.panel(h('span', null, 'Hindi (Devanagari)'), h('div', { class: 'stack' }, out, h('div', { class: 'row' }, UI.copyBtn(() => out.value), UI.btn('Download', { kind: 'ghost', small: true, icon: 'download', onClick: () => saveText(out.value, 'hindi-text.txt') }), UI.btn('Make PDF', { kind: 'ghost', small: true, icon: 'pdf', onClick: () => { FS.pending = [new File([out.value], 'hindi-text.txt', { type: 'text/plain' })]; location.hash = 'text-to-pdf'; } }), cnt)))),
      h('div', { class: 'split', css: 'margin-top:14px' }, UI.panel('Hindi keypad', pad), UI.panel('Typing guide', guide)));
    T.acceptDrop = async f => { if (f[0]) { inp.value = await f[0].text(); upd(); } };
    upd();
  },
});

/* ── Number to words: Hindi, Indian English and international English ── */
const HI_NUM = ('शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरेसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे').split(' ');
const EN1 = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const EN10 = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const en99 = n => n < 20 ? EN1[n] : EN10[Math.floor(n / 10)] + (n % 10 ? '-' + EN1[n % 10] : '');
const en999 = n => n >= 100 ? EN1[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + en99(n % 100) : '') : en99(n);
function hiWords(n) {
  if (n === 0) return HI_NUM[0];
  const parts = [];
  for (const [v, w] of [[1e11, 'खरब'], [1e9, 'अरब'], [1e7, 'करोड़'], [1e5, 'लाख'], [1e3, 'हज़ार'], [100, 'सौ']]) if (n >= v) { parts.push(hiWords(Math.floor(n / v)) + ' ' + w); n %= v; }
  if (n) parts.push(HI_NUM[n]);
  return parts.join(' ');
}
function enIndian(n) {
  if (n === 0) return 'zero';
  const parts = [];
  for (const [v, w] of [[1e7, 'crore'], [1e5, 'lakh'], [1e3, 'thousand']]) if (n >= v) { const q = Math.floor(n / v); parts.push((q >= 1000 ? enIndian(q) : en999(q)) + ' ' + w); n %= v; }
  if (n) parts.push(en999(n));
  return parts.join(' ');
}
function enIntl(n) {
  if (n === 0) return 'zero';
  const parts = [];
  for (const [v, w] of [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (n >= v) { parts.push(en999(Math.floor(n / v)) + ' ' + w); n %= v; }
  if (n) parts.push(en999(n));
  return parts.join(' ');
}
const titleCase = s => s.replace(/(^|[\s-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
tool({
  id: 'number-to-words', cat: 'hindi', name: 'Number to Words', icon: 'numbers', pop: true,
  desc: 'Write any amount in words — Hindi, Indian English (lakh, crore) or international — ready for cheques and invoices.', kw: 'amount in words rupees cheque number spelling hindi lakh crore invoice',
  mount(root, T) {
    const num = UI.input('n', { value: '2169650.50', inputmode: 'decimal', mono: true });
    const cur = UI.seg('cur', [['inr', '₹ Rupees'], ['plain', 'Plain number']], 'inr');
    const err = h('div', { class: 'err-box', hidden: true }), out = h('div', { class: 'stack' });
    const run = () => {
      out.textContent = ''; const raw = num.value.replace(/[,\s₹]/g, '');
      if (!/^\d+(\.\d{1,2})?$/.test(raw) || +raw >= 1e15) { err.hidden = !raw; err.textContent = 'Enter a positive number below 10,00,00,00,00,00,000, with up to two decimals.'; return; } err.hidden = true;
      const [ip, fp = ''] = raw.split('.'), n = +ip, paise = +(fp.padEnd(2, '0') || 0), inr = cur.value === 'inr';
      const rows = inr ? [
        ['Cheque (English)', `Rupees ${titleCase(enIndian(n))}${paise ? ` and ${titleCase(en99(paise))} Paise` : ''} Only`],
        ['हिंदी में', `${hiWords(n)} रुपये${paise ? ` और ${HI_NUM[paise]} पैसे` : ''} मात्र`],
        ['International English', `${titleCase(enIntl(n))}${paise ? ` and ${paise}/100` : ''}`],
      ] : [
        ['Indian English', enIndian(n) + (fp ? ` point ${[...fp].map(d => EN1[d]).join(' ')}` : '')],
        ['हिंदी में', hiWords(n) + (fp ? ` दशमलव ${[...fp].map(d => HI_NUM[d]).join(' ')}` : '')],
        ['International English', enIntl(n) + (fp ? ` point ${[...fp].map(d => EN1[d]).join(' ')}` : '')],
      ];
      const fmtIN = Number(raw).toLocaleString('en-IN', { minimumFractionDigits: fp ? 2 : 0, maximumFractionDigits: 2 });
      rows.push(['Indian digits', (inr ? '₹' : '') + fmtIN], ['Devanagari digits', (inr ? '₹' : '') + toDevaDigits(fmtIN)], ['International digits', Number(raw).toLocaleString('en-US', { minimumFractionDigits: fp ? 2 : 0, maximumFractionDigits: 2 })]);
      const kv = h('div', { class: 'kv' }); rows.forEach(([k, v]) => kv.append(h('div', { class: 'k' }, k), h('div', { class: 'v', css: 'font-family:var(--f-body),"Noto Sans Devanagari";font-size:15px' }, v), UI.copyBtn(v, '')));
      out.append(kv);
    };
    num.addEventListener('input', run); cur.addEventListener('change', run);
    root.append(h('div', { class: 'bench inputs-first' }, h('div', { class: 'bench-main' }, UI.panel('In words', out)), h('aside', { class: 'bench-side' }, UI.field('Number or amount', num), err, UI.field('Write as', cur), h('p', { class: 'hint' }, 'Indian style groups digits in lakhs and crores: 21,69,650. Up to 99 lakh crore.'))));
    run();
  },
});
