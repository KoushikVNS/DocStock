/* Calculators & everyday tools. */
'use strict';
const LOCAL_CUR = (() => { const r = ((navigator.language || 'en-US').split('-')[1] || '').toUpperCase(); return { IN: 'INR', GB: 'GBP', US: 'USD', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', PT: 'EUR', JP: 'JPY', CN: 'CNY', AU: 'AUD', CA: 'CAD', BR: 'BRL', NG: 'NGN', ZA: 'ZAR', AE: 'AED', SG: 'SGD', MX: 'MXN', KE: 'KES', PK: 'PKR', BD: 'BDT', ID: 'IDR', PH: 'PHP' }[r] || 'USD'; })();
const CURS = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'AUD', 'CAD', 'SGD', 'AED', 'BRL', 'MXN', 'ZAR', 'NGN', 'KES', 'PKR', 'BDT', 'IDR', 'PHP'];
const curSel = () => UI.select('cur', CURS.map(c => [c, c]), LOCAL_CUR);
const money = (v, cur) => isFinite(v) ? new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: cur === 'JPY' ? 0 : 2 }).format(v) : '—';
/* Live form: fields on the side, results in main; recompute on any input. */
function liveCalc(root, side, main, compute) {
  root.append(h('div', { class: 'bench inputs-first' }, h('div', { class: 'bench-main' }, main), h('aside', { class: 'bench-side' }, side)));
  const run = () => { try { compute(); } catch (e) { console.error(e); } };
  root.addEventListener('input', run); root.addEventListener('change', run); run();
}
function donut(parts, size = 170) {
  const tot = parts.reduce((a, p) => a + p[1], 0) || 1, r = 60, C = 2 * Math.PI * r; let off = 0;
  const s = `<svg viewBox="0 0 160 160" width="${size}" height="${size}" role="img" aria-label="${parts.map(p => p[0] + ' ' + Math.round(p[1] / tot * 100) + '%').join(', ')}"><circle cx="80" cy="80" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="22"/>${parts.map(([, v, col]) => { const len = v / tot * C; const el = `<circle cx="80" cy="80" r="${r}" fill="none" stroke="${col}" stroke-width="22" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 80 80)" style="transition:stroke-dasharray .5s var(--ease),stroke-dashoffset .5s var(--ease)"/>`; off += len; return el; }).join('')}</svg>`;
  return h('div', { class: 'row', css: 'gap:18px' }, h('div', { html: s }), h('div', { class: 'stack', css: 'gap:6px' }, parts.map(([n, v, col]) => h('div', { class: 'row', css: 'gap:8px' }, h('i', { css: `width:12px;height:12px;border-radius:3px;background:${col}` }), h('span', null, n), h('b', { class: 'mono' }, Math.round(v / tot * 100) + '%')))));
}

const UNITS = {
  Length: { base: 'm', u: { Millimeter: .001, Centimeter: .01, Meter: 1, Kilometer: 1000, Inch: .0254, Foot: .3048, Yard: .9144, Mile: 1609.344, 'Nautical mile': 1852 } },
  Weight: { u: { Milligram: 1e-6, Gram: .001, Kilogram: 1, Tonne: 1000, Ounce: .028349523125, Pound: .45359237, Stone: 6.35029318 } },
  Temperature: { temp: true, u: { Celsius: 0, Fahrenheit: 0, Kelvin: 0 } },
  Area: { u: { 'Square mm': 1e-6, 'Square cm': 1e-4, 'Square meter': 1, Hectare: 1e4, 'Square km': 1e6, 'Square inch': .00064516, 'Square foot': .09290304, 'Square yard': .83612736, Acre: 4046.8564224, 'Square mile': 2589988.110336 } },
  Volume: { u: { Milliliter: .001, Liter: 1, 'Cubic meter': 1000, 'Teaspoon (US)': .00492892159, 'Tablespoon (US)': .0147867648, 'Cup (US)': .2365882365, 'Fluid ounce (US)': .0295735296, 'Pint (US)': .473176473, 'Gallon (US)': 3.785411784, 'Gallon (UK)': 4.54609 } },
  Speed: { u: { 'Meter/second': 1, 'Km/hour': 1 / 3.6, 'Miles/hour': .44704, Knot: .514444444, 'Foot/second': .3048 } },
  Time: { u: { Millisecond: .001, Second: 1, Minute: 60, Hour: 3600, Day: 86400, Week: 604800, 'Month (avg)': 2629746, 'Year (avg)': 31556952 } },
  Data: { u: { Bit: .125, Byte: 1, Kilobyte: 1e3, Megabyte: 1e6, Gigabyte: 1e9, Terabyte: 1e12, Kibibyte: 1024, Mebibyte: 1048576, Gibibyte: 1073741824, Tebibyte: 1099511627776 } },
  Pressure: { u: { Pascal: 1, Kilopascal: 1000, Bar: 1e5, Atmosphere: 101325, PSI: 6894.757293, 'mm of mercury': 133.322387 } },
  Energy: { u: { Joule: 1, Kilojoule: 1000, Calorie: 4.184, Kilocalorie: 4184, 'Watt-hour': 3600, 'Kilowatt-hour': 3.6e6, BTU: 1055.05585 } },
  Angle: { u: { Degree: Math.PI / 180, Radian: 1, Gradian: Math.PI / 200, 'Arc minute': Math.PI / 10800, Turn: 2 * Math.PI } },
};
const DEF_UNITS = { Length: ['Centimeter', 'Inch'], Weight: ['Kilogram', 'Pound'], Temperature: ['Celsius', 'Fahrenheit'], Area: ['Square meter', 'Square foot'], Volume: ['Liter', 'Gallon (US)'], Speed: ['Km/hour', 'Miles/hour'], Time: ['Hour', 'Minute'], Data: ['Gigabyte', 'Megabyte'], Pressure: ['Bar', 'PSI'], Energy: ['Kilocalorie', 'Kilojoule'], Angle: ['Degree', 'Radian'] };
function convUnit(cat, v, a, b) {
  if (UNITS[cat].temp) { const c = a === 'Celsius' ? v : a === 'Fahrenheit' ? (v - 32) * 5 / 9 : v - 273.15; return b === 'Celsius' ? c : b === 'Fahrenheit' ? c * 9 / 5 + 32 : c + 273.15; }
  return v * UNITS[cat].u[a] / UNITS[cat].u[b];
}
const sig = v => { if (!isFinite(v)) return '—'; const a = Math.abs(v); if (a !== 0 && (a < 1e-6 || a >= 1e15)) return v.toExponential(6); return Number(v.toPrecision(10)).toLocaleString(undefined, { maximumFractionDigits: 10 }); };
tool({
  id: 'unit-converter', cat: 'calc', name: 'Unit Converter', icon: 'ruler', pop: true,
  desc: 'Length, weight, temperature, area, volume, speed, time, data, pressure, energy and angles.', kw: 'convert units cm inch kg lb celsius fahrenheit km miles liters gallons',
  mount(root, T) {
    let cat = 'Length';
    const val = UI.num('v', 180); const from = UI.select('from', []), to = UI.select('to', []);
    const fill = () => { const opts = Object.keys(UNITS[cat].u); [from, to].forEach((s, i) => { s.textContent = ''; opts.forEach(o => s.append(h('option', { value: o }, o))); s.value = DEF_UNITS[cat][i]; }); };
    const catSeg = UI.seg('cat', Object.keys(UNITS).map(k => [k, k]), cat, v => { cat = v; fill(); run(); });
    const big = h('div', { class: 'big-out', css: 'font-size:clamp(30px,5vw,52px)' }), formula = h('p', { class: 'hint', css: 'text-align:center' }), all = h('div');
    const swap = UI.btn(null, { kind: 'ghost', icon: 'swap', title: 'Swap units', onClick: () => { const a = from.value; from.value = to.value; to.value = a; run(); } });
    const run = () => {
      const v = parseFloat(val.value); const r = convUnit(cat, v, from.value, to.value);
      big.textContent = `${sig(r)} ${to.value.toLowerCase()}${Math.abs(r) === 1 ? '' : ''}`; formula.textContent = isFinite(v) ? `${sig(v)} ${from.value} = ${sig(r)} ${to.value}` : 'Enter a number';
      all.textContent = ''; all.append(UI.table(['Unit', 'Value'], Object.keys(UNITS[cat].u).map(u => [u, sig(convUnit(cat, v, from.value, u))]), [1]));
    };
    fill();
    root.append(UI.panel('Category', catSeg), h('div', { class: 'bench inputs-first', css: 'margin-top:14px' }, h('div', { class: 'bench-main' }, UI.panel('Result', big, formula), UI.panel('In every unit', all)), h('aside', { class: 'bench-side' }, UI.field('Value', val), UI.field('From', from), h('div', { class: 'row', css: 'justify-content:center' }, swap), UI.field('To', to))));
    [val, from, to].forEach(e => e.addEventListener('input', run)); [from, to].forEach(e => e.addEventListener('change', run)); run();
  },
});

const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
function ymd(a, b) { let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate(); if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); } if (m < 0) { y--; m += 12; } return [y, m, d]; }
const DAY = 864e5;
tool({
  id: 'age-calculator', cat: 'calc', name: 'Age Calculator', icon: 'calendar', pop: true,
  desc: 'Exact age in years, months and days, plus the countdown to the next birthday.', kw: 'age birthday how old date of birth dob',
  mount(root, T) {
    const dob = UI.input('dob', { type: 'date', value: '1996-08-15' }), at = UI.input('at', { type: 'date', value: iso(new Date()) });
    const main = h('div', { class: 'stack' });
    liveCalc(root, h('div', { class: 'stack' }, UI.field('Date of birth', dob), UI.field('Age on', at)), main, () => {
      main.textContent = ''; if (!dob.value || !at.value) return;
      const a = parseD(dob.value), b = parseD(at.value); if (b < a) { main.append(h('div', { class: 'err-box' }, 'The "age on" date is before the date of birth.')); return; }
      const [y, m, d] = ymd(a, b), days = Math.round((b - a) / DAY);
      let next = new Date(b.getFullYear(), a.getMonth(), a.getDate()); if (next < b) next = new Date(b.getFullYear() + 1, a.getMonth(), a.getDate());
      const toNext = Math.round((next - b) / DAY);
      main.append(UI.panel('Age', h('div', { class: 'big-out' }, `${y} `, h('small', { css: 'font-size:.4em;color:var(--muted)' }, 'years'), ` ${m} `, h('small', { css: 'font-size:.4em;color:var(--muted)' }, 'months'), ` ${d} `, h('small', { css: 'font-size:.4em;color:var(--muted)' }, 'days'))),
        UI.stats([['Total months', (y * 12 + m).toLocaleString()], ['Total weeks', Math.floor(days / 7).toLocaleString(), `${days % 7} days extra`], ['Total days', days.toLocaleString()], ['Total hours', (days * 24).toLocaleString()], ['Next birthday', toNext === 0 ? 'Today! 🎂' : `in ${toNext} days`, next.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), 'hero-stat'], ['Born on a', a.toLocaleDateString(undefined, { weekday: 'long' })]]));
    });
  },
});

tool({
  id: 'date-calculator', cat: 'calc', name: 'Date Calculator', icon: 'calendar',
  desc: 'Days between two dates, working days, or a date plus or minus days, weeks and months.', kw: 'days between dates difference add days business days deadline countdown',
  mount(root, T) {
    const a = h('div', { class: 'stack' }), b = h('div', { class: 'stack' });
    const tabs = UI.tabs([['diff', 'Between two dates', a], ['add', 'Add or subtract', b]]);
    const wkend = UI.seg('wk', [['satsun', 'Sat & Sun off'], ['sun', 'Only Sunday off']], 'satsun');
    const holTa = UI.textarea('hol', { rows: 3, mono: true, placeholder: 'One date per line: 2026-01-26 or 26/01/2026' });
    const year = new Date().getFullYear();
    const addNat = UI.btn('Add 26 Jan, 15 Aug, 2 Oct', { kind: 'ghost', small: true, icon: 'plus', onClick: () => { const add = [`${year}-01-26`, `${year}-08-15`, `${year}-10-02`, `${year + 1}-01-26`]; holTa.value = [...new Set(holTa.value.split(/\s*\n\s*/).filter(Boolean).concat(add))].join('\n'); holTa.dispatchEvent(new Event('input', { bubbles: true })); } });
    const holidays = () => new Set(holTa.value.split(/[\n,;]+/).map(t => t.trim()).filter(Boolean).map(t => { const m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : t; }));
    const isWork = (d, hol) => { const wd = d.getDay(); if (wd === 0 || (wd === 6 && wkend.value === 'satsun')) return false; return !hol.has(iso(d)); };
    root.append(UI.panel('Working-day rules', h('div', { class: 'stack' }, wkend, UI.field('Holidays to skip', holTa), addNat)), h('div', { css: 'margin-top:14px' }, tabs.el));
    const s = UI.input('s', { type: 'date', value: iso(new Date()) }), e = UI.input('e', { type: 'date', value: iso(new Date(Date.now() + 90 * DAY)) }), inc = UI.check('inc', 'Include the end day', false);
    const outA = h('div');
    const runA = () => {
      outA.textContent = ''; if (!s.value || !e.value) return; let x = parseD(s.value), y = parseD(e.value), sign = 1; if (y < x) { [x, y] = [y, x]; sign = -1; }
      const days = Math.round((y - x) / DAY) + (inc.checked ? 1 : 0); let biz = 0; const hol = holidays(); for (let t = new Date(x), k = 0; (t < y || (inc.checked && +t === +y)) && k < 4e5; t.setDate(t.getDate() + 1), k++) if (isWork(t, hol)) biz++;
      const [yy, mm, dd] = ymd(x, y);
      outA.append(UI.stats([['Days', (sign * days).toLocaleString(), null, 'hero-stat'], ['Weeks', `${Math.floor(days / 7)} w ${days % 7} d`], ['Months', `${yy * 12 + mm} m ${dd} d`], ['Years', (days / 365.2425).toFixed(2)], ['Working days', biz.toLocaleString(), wkend.value === 'sun' ? 'Mon–Sat, minus holidays' : 'Mon–Fri, minus holidays'], ['Days off', (days - biz).toLocaleString(), 'weekends and holidays']]));
    };
    [s, e].forEach(x => x.addEventListener('input', runA)); inc.input.addEventListener('change', runA);
    a.append(h('div', { class: 'split' }, UI.panel('Dates', h('div', { class: 'stack' }, UI.field('Start date', s), UI.field('End date', e), inc)), outA));
    const d0 = UI.input('d0', { type: 'date', value: iso(new Date()) }), op = UI.seg('op', [['+', 'Add'], ['-', 'Subtract']], '+'), n = UI.num('n', 45, { min: 0 }), unit = UI.select('u', [['d', 'Days'], ['w', 'Weeks'], ['m', 'Months'], ['y', 'Years'], ['b', 'Working days']], 'd');
    const outB = h('div');
    const runB = () => {
      outB.textContent = ''; if (!d0.value) return; const k = (+n.value || 0) * (op.value === '-' ? -1 : 1); const r = parseD(d0.value);
      if (unit.value === 'd') r.setDate(r.getDate() + k); else if (unit.value === 'w') r.setDate(r.getDate() + 7 * k); else if (unit.value === 'm') r.setMonth(r.getMonth() + k); else if (unit.value === 'y') r.setFullYear(r.getFullYear() + k);
      else { const hol = holidays(); let left = Math.abs(k), guard = 0; const st = Math.sign(k) || 1; while (left > 0 && guard++ < 4e5) { r.setDate(r.getDate() + st); if (isWork(r, hol)) left--; } }
      outB.append(UI.panel('Result', h('div', { class: 'big-out', css: 'font-size:clamp(26px,4vw,44px)' }, r.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })), h('p', { class: 'hint', css: 'text-align:center' }, r.toLocaleDateString(undefined, { weekday: 'long' }) + ' · ' + iso(r))));
    };
    [d0, n, unit].forEach(x => x.addEventListener('input', runB)); op.addEventListener('change', runB); unit.addEventListener('change', runB);
    b.append(h('div', { class: 'split' }, UI.panel('Start', h('div', { class: 'stack' }, UI.field('Date', d0), op, h('div', { class: 'split' }, UI.field('Amount', n), UI.field('Unit', unit)))), outB));
    [wkend, holTa].forEach(el => { el.addEventListener('change', () => { runA(); runB(); }); el.addEventListener('input', () => { runA(); runB(); }); });
    runA(); runB();
  },
});

tool({
  id: 'percentage-calculator', cat: 'calc', name: 'Percentage Calculator', icon: 'percent', pop: true,
  desc: 'X% of Y, what percent one number is of another, percent change, and increase or decrease.', kw: 'percent percentage change increase decrease of what',
  mount(root, T) {
    const rows = [
      ['What is', '% of', (a, b) => a / 100 * b, r => sig(r)],
      ['', 'is what % of', (a, b) => a / b * 100, r => sig(r) + '%'],
      ['Change from', 'to', (a, b) => (b - a) / Math.abs(a) * 100, r => (r > 0 ? '+' : '') + sig(r) + '%'],
      ['Increase', 'by %', (a, b) => a * (1 + b / 100), r => sig(r)],
      ['Decrease', 'by %', (a, b) => a * (1 - b / 100), r => sig(r)],
    ];
    const defs = [[18, 2499], [450, 1800], [1200, 1380], [80, 12.5], [2499, 20]];
    rows.forEach(([pre, mid, f, fmt], i) => {
      const a = UI.num('a' + i, defs[i][0]), b = UI.num('b' + i, defs[i][1]); const out = h('div', { class: 'stat hero-stat', css: 'min-width:150px;text-align:center' }, h('div', { class: 'v' }, '—'));
      const run = () => { const r = f(+a.value, +b.value); out.firstChild.textContent = isFinite(r) ? fmt(r) : '—'; out.animate([{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: 200 }); };
      [a, b].forEach(x => x.addEventListener('input', run));
      root.append(h('div', { class: 'panel', css: 'margin-bottom:10px' }, h('div', { class: 'row', css: 'gap:12px' }, pre && h('span', { class: 'lbl' }, pre), h('div', { css: 'width:130px' }, a), h('span', { class: 'lbl' }, mid), h('div', { css: 'width:130px' }, b), h('span', { class: 'lbl' }, '='), out)));
      run();
    });
  },
});

tool({
  id: 'emi-calculator', cat: 'calc', name: 'Loan & EMI Calculator', icon: 'coins', pop: true,
  desc: 'Monthly installment, total interest and a year-by-year schedule for any loan.', kw: 'emi loan mortgage home car interest monthly payment amortization',
  mount(root, T) {
    const cur = curSel(), P = UI.num('p', 2500000, { min: 0, step: 1000 }), R = UI.num('r', 8.5, { min: 0, step: .05 }), N = UI.num('n', 20, { min: 1 }), U = UI.seg('u', [['y', 'Years'], ['m', 'Months']], 'y');
    const main = h('div', { class: 'stack' });
    liveCalc(root, h('div', { class: 'stack' }, UI.field('Loan amount', P), UI.field('Interest rate (% per year)', R), h('div', { class: 'split' }, UI.field('Tenure', N), UI.field('Unit', U)), UI.field('Currency', cur)), main, () => {
      const p = +P.value, r = +R.value / 1200, n = Math.round(+N.value * (U.value === 'y' ? 12 : 1)), c = cur.value; main.textContent = '';
      if (!(p > 0 && n > 0)) return;
      const emi = r ? p * r * (1 + r) ** n / ((1 + r) ** n - 1) : p / n, total = emi * n, interest = total - p;
      main.append(UI.stats([['Monthly EMI', money(emi, c), `${n} payments`, 'hero-stat'], ['Total interest', money(interest, c)], ['Total payable', money(total, c)]]), UI.panel('Principal vs interest', donut([['Principal', p, 'var(--c-dev)'], ['Interest', interest, 'var(--c-calc)']])));
      let bal = p; const rows = [];
      for (let y = 1; y <= Math.ceil(n / 12); y++) { let pp = 0, ii = 0; for (let k = 0; k < 12 && (y - 1) * 12 + k < n; k++) { const it = bal * r; ii += it; pp += emi - it; bal -= emi - it; } rows.push([y, money(pp, c), money(ii, c), money(Math.max(0, bal), c)]); }
      main.append(UI.panel('Yearly schedule', UI.table(['Year', 'Principal', 'Interest', 'Balance'], rows, [1, 2, 3])));
    });
  },
});

tool({
  id: 'compound-interest', cat: 'calc', name: 'Savings & SIP Calculator', icon: 'growth',
  desc: 'See how a lump sum and monthly deposits grow with compound interest over the years.', kw: 'compound interest sip savings investment growth future value fd recurring deposit',
  mount(root, T) {
    const cur = curSel(), P = UI.num('p', 100000, { min: 0 }), C = UI.num('c', 5000, { min: 0 }), R = UI.num('r', 10, { min: 0, step: .1 }), Y = UI.num('y', 15, { min: 1, max: 60 }), F = UI.select('f', [['1', 'Yearly'], ['4', 'Quarterly'], ['12', 'Monthly']], '12');
    const main = h('div', { class: 'stack' });
    liveCalc(root, h('div', { class: 'stack' }, UI.field('Starting amount', P), UI.field('Monthly deposit', C), UI.field('Expected return (% per year)', R), UI.field('Years', Y), UI.field('Compounding', F), UI.field('Currency', cur), h('p', { class: 'hint' }, 'A projection with a fixed rate, for planning only. Real returns vary and this is not financial advice.')), main, () => {
      const c = cur.value, yrs = clamp(Math.round(+Y.value), 1, 60), n = +F.value, mr = (1 + (+R.value / 100) / n) ** (n / 12) - 1; let bal = +P.value, inv = +P.value; const pts = [];
      for (let m = 1; m <= yrs * 12; m++) { bal += +C.value; inv += +C.value; bal *= 1 + mr; if (m % 12 === 0) pts.push([m / 12, inv, bal]); }
      main.textContent = '';
      main.append(UI.stats([['Future value', money(bal, c), `after ${yrs} years`, 'hero-stat'], ['You invest', money(inv, c)], ['Growth', money(bal - inv, c), inv ? `${((bal / inv - 1) * 100).toFixed(0)}% on deposits` : '']]));
      const W = 640, H = 220, mx = Math.max(...pts.map(p => p[2])) || 1, bw = W / pts.length;
      const bars = pts.map(([y, i, b], k) => { const hb = b / mx * (H - 30), hi = i / mx * (H - 30); return `<g><rect x="${k * bw + bw * .15}" y="${H - 20 - hb}" width="${bw * .7}" height="${hb}" rx="2" fill="var(--c-text)" opacity=".85"><title>Year ${y}: ${money(b, c)}</title></rect><rect x="${k * bw + bw * .15}" y="${H - 20 - hi}" width="${bw * .7}" height="${hi}" rx="2" fill="var(--c-dev)"/>${pts.length <= 20 || y % 5 === 0 ? `<text x="${k * bw + bw / 2}" y="${H - 5}" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="var(--f-mono)">${y}</text>` : ''}</g>`; }).join('');
      main.append(UI.panel('Growth by year', h('div', { css: 'overflow-x:auto', html: `<svg viewBox="0 0 ${W} ${H}" width="100%" style="min-width:420px" role="img" aria-label="Bar chart of balance by year">${bars}</svg>` }), h('div', { class: 'row', css: 'gap:16px;margin-top:6px' }, h('span', { class: 'row', css: 'gap:6px' }, h('i', { css: 'width:12px;height:12px;border-radius:3px;background:var(--c-dev)' }), 'Deposits'), h('span', { class: 'row', css: 'gap:6px' }, h('i', { css: 'width:12px;height:12px;border-radius:3px;background:var(--c-text)' }), 'Balance with growth'))));
    });
  },
});

tool({
  id: 'gst-calculator', cat: 'calc', name: 'GST / VAT Calculator', icon: 'receipt', pop: true,
  desc: 'Add or remove GST or VAT from a price, with CGST and SGST split.', kw: 'gst vat sales tax inclusive exclusive cgst sgst igst invoice',
  mount(root, T) {
    const cur = curSel(), A = UI.num('a', 10000, { min: 0 }), mode = UI.seg('mode', [['add', 'Add tax'], ['rem', 'Remove tax']], 'add');
    const rate = UI.seg('rate', [['3', '3%'], ['5', '5%'], ['12', '12%'], ['18', '18%'], ['28', '28%'], ['c', 'Custom']], '18', v => cf.hidden = v !== 'c');
    const custom = UI.num('cr', 20, { min: 0, step: .1 }); const cf = UI.field('Custom rate (%)', custom); cf.hidden = true;
    const main = h('div', { class: 'stack' });
    liveCalc(root, h('div', { class: 'stack' }, UI.field('Amount', A), UI.field('The amount', mode), UI.field('Tax rate', rate), cf, UI.field('Currency', cur)), main, () => {
      const r = (rate.value === 'c' ? +custom.value : +rate.value) / 100, a = +A.value, c = cur.value;
      const net = mode.value === 'add' ? a : a / (1 + r), tax = net * r, gross = net + tax;
      main.textContent = '';
      main.append(UI.stats([['Price before tax', money(net, c)], ['Tax amount', money(tax, c), `${(r * 100).toFixed(2).replace(/\.00$/, '')}%`], ['Price with tax', money(gross, c), null, 'hero-stat']]),
        UI.panel('India GST split', UI.table(['Component', 'Rate', 'Amount'], [['CGST (within state)', (r * 50).toFixed(2) + '%', money(tax / 2, c)], ['SGST (within state)', (r * 50).toFixed(2) + '%', money(tax / 2, c)], ['IGST (between states)', (r * 100).toFixed(2) + '%', money(tax, c)]], [1, 2])));
    });
  },
});

tool({
  id: 'discount-calculator', cat: 'calc', name: 'Discount Calculator', icon: 'tag',
  desc: 'Final price after one or two discounts, plus tax, and how much you save.', kw: 'sale discount off price savings coupon offer',
  mount(root, T) {
    const cur = curSel(), P = UI.num('p', 3999, { min: 0 }), D = UI.num('d', 30, { min: 0, max: 100 }), D2 = UI.num('d2', 10, { min: 0, max: 100 }), TX = UI.num('tx', 0, { min: 0 });
    const main = h('div', { class: 'stack' });
    liveCalc(root, h('div', { class: 'stack' }, UI.field('Original price', P), UI.field('Discount (%)', D), UI.field('Extra discount (%)', D2, 'Applied after the first one, like “extra 10% off”.'), UI.field('Tax (%)', TX), UI.field('Currency', cur)), main, () => {
      const p = +P.value, c = cur.value, after = p * (1 - D.value / 100) * (1 - D2.value / 100), fin = after * (1 + TX.value / 100), save = p - after;
      main.textContent = '';
      main.append(UI.stats([['You pay', money(fin, c), TX.value > 0 ? 'including tax' : null, 'hero-stat'], ['You save', money(save, c)], ['Effective discount', (p ? save / p * 100 : 0).toFixed(1) + '%', 'not ' + ((+D.value) + (+D2.value)) + '%']]), UI.panel('Breakdown', donut([['You pay', after, 'var(--c-image)'], ['Discount', save, 'var(--accent-line)']])));
    });
  },
});

tool({
  id: 'bmi-calculator', cat: 'calc', name: 'BMI Calculator', icon: 'heart',
  desc: 'Body mass index from height and weight, in metric or imperial units.', kw: 'bmi body mass index weight height health obesity',
  mount(root, T) {
    const sys = UI.seg('sys', [['m', 'Metric'], ['i', 'Imperial']], 'm', v => { mf.hidden = v !== 'm'; imf.hidden = v !== 'i'; });
    const cm = UI.num('cm', 172, { min: 50 }), kg = UI.num('kg', 68, { min: 10 }), ft = UI.num('ft', 5, { min: 1 }), inch = UI.num('in', 8, { min: 0 }), lb = UI.num('lb', 150, { min: 20 });
    const mf = h('div', { class: 'split' }, UI.field('Height (cm)', cm), UI.field('Weight (kg)', kg)), imf = h('div', { class: 'stack' }, h('div', { class: 'split' }, UI.field('Feet', ft), UI.field('Inches', inch)), UI.field('Weight (lb)', lb)); imf.hidden = true;
    const main = h('div', { class: 'stack' });
    liveCalc(root, h('div', { class: 'stack' }, sys, mf, imf, h('p', { class: 'hint' }, 'BMI is a screening number for adults and does not account for muscle, age or build.')), main, () => {
      const m = sys.value === 'm' ? +cm.value / 100 : ((+ft.value) * 12 + (+inch.value)) * .0254, w = sys.value === 'm' ? +kg.value : +lb.value * .45359237;
      const bmi = w / (m * m); main.textContent = ''; if (!isFinite(bmi)) return;
      const cats = [[18.5, 'Underweight', 'var(--c-dev)'], [25, 'Healthy weight', 'var(--ok)'], [30, 'Overweight', 'var(--warn)'], [99, 'Obesity', 'var(--bad)']], c = cats.find(x => bmi < x[0]);
      const lo = 18.5 * m * m, hi = 24.9 * m * m, f = x => sys.value === 'm' ? x.toFixed(1) + ' kg' : (x / .45359237).toFixed(0) + ' lb';
      const pos = clamp((bmi - 12) / (42 - 12), 0, 1) * 100;
      main.append(UI.panel('Your BMI', h('div', { class: 'big-out', css: `color:${c[2]}` }, bmi.toFixed(1)), h('p', { css: 'text-align:center;font-weight:700;font-size:18px' }, c[1]),
        h('div', { css: 'position:relative;margin:22px 0 8px;height:14px;border-radius:99px;background:linear-gradient(90deg,var(--c-dev) 0 21.7%,var(--ok) 21.7% 43.3%,var(--warn) 43.3% 60%,var(--bad) 60%)' }, h('i', { css: `position:absolute;top:-6px;left:calc(${pos}% - 2px);width:4px;height:26px;border-radius:2px;background:var(--fg);transition:left .4s var(--ease)` })),
        h('div', { class: 'row between ptext' }, h('span', null, '12'), h('span', null, '18.5'), h('span', null, '25'), h('span', null, '30'), h('span', null, '42'))), UI.stats([['Healthy range for your height', `${f(lo)} – ${f(hi)}`]]));
    });
  },
});

tool({
  id: 'tip-calculator', cat: 'calc', name: 'Tip & Bill Splitter', icon: 'receipt',
  desc: 'Work out the tip and split a bill evenly between friends.', kw: 'tip split bill restaurant share friends gratuity',
  mount(root, T) {
    const cur = curSel(), B = UI.num('b', 2840, { min: 0 }), tip = UI.seg('tip', [['0', '0%'], ['5', '5%'], ['10', '10%'], ['15', '15%'], ['18', '18%'], ['20', '20%']], '10'), N = UI.num('n', 4, { min: 1 }), round = UI.check('round', 'Round each share up', false);
    const main = h('div', { class: 'stack' });
    liveCalc(root, h('div', { class: 'stack' }, UI.field('Bill total', B), UI.field('Tip', tip), UI.field('People', N), round, UI.field('Currency', cur)), main, () => {
      const b = +B.value, t = b * tip.value / 100, n = Math.max(1, Math.round(+N.value)), c = cur.value; let each = (b + t) / n; if (round.checked) each = Math.ceil(each);
      main.textContent = ''; main.append(UI.stats([['Each person pays', money(each, c), `${n} people`, 'hero-stat'], ['Tip', money(t, c)], ['Total with tip', money(round.checked ? each * n : b + t, c)]]));
    });
  },
});

function tzOffset(ts, tz) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ts)).map(x => [x.type, x.value])); return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(ts / 1000) * 1000; }
function zonedToUtc(str, tz) { const [d, t] = str.split('T'); const [y, mo, da] = d.split('-').map(Number), [hh, mi] = (t || '00:00').split(':').map(Number); const guess = Date.UTC(y, mo - 1, da, hh, mi); let ts = guess - tzOffset(guess, tz); ts = guess - tzOffset(ts, tz); return ts; }
tool({
  id: 'timezone-converter', cat: 'calc', name: 'Time Zone Converter', icon: 'globe', pop: true,
  desc: 'See one moment across cities and time zones, with daylight saving handled.', kw: 'time zone convert world clock meeting planner utc gmt ist est pst',
  mount(root, T) {
    const all = (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['UTC', 'Europe/London', 'America/New_York', 'Asia/Kolkata', 'Asia/Tokyo']);
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    let zones = [...new Set([local, 'UTC', 'America/New_York', 'Europe/London', 'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Australia/Sydney'])];
    const now = new Date(); const base = UI.input('base', { type: 'datetime-local', value: new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) });
    const from = UI.select('from', all.map(z => [z, z.replace(/_/g, ' ')]), local);
    const add = UI.select('add', [['', 'Add a time zone…'], ...all.map(z => [z, z.replace(/_/g, ' ')])], '', () => { if (add.value && !zones.includes(add.value)) { zones.push(add.value); run(); } add.value = ''; });
    const list = h('div', { class: 'stack' });
    const run = () => {
      if (!base.value) return; const ts = zonedToUtc(base.value, from.value); list.textContent = '';
      const baseOff = tzOffset(ts, from.value);
      zones.forEach((z, i) => {
        const t = new Intl.DateTimeFormat(undefined, { timeZone: z, hour: '2-digit', minute: '2-digit' }).format(ts), d = new Intl.DateTimeFormat(undefined, { timeZone: z, weekday: 'short', day: 'numeric', month: 'short' }).format(ts);
        const diff = (tzOffset(ts, z) - baseOff) / 36e5, hr = +new Intl.DateTimeFormat('en-US', { timeZone: z, hour: 'numeric', hourCycle: 'h23' }).format(ts);
        const night = hr < 7 || hr >= 21;
        list.append(h('div', { class: 'panel', css: `display:flex;align-items:center;gap:14px;padding:12px 14px;animation:rise .35s var(--ease) both;animation-delay:${i * 30}ms` },
          h('span', { css: `width:10px;height:10px;border-radius:50%;flex:none;background:${night ? 'var(--c-media)' : 'var(--accent)'}`, title: night ? 'Night' : 'Day' }),
          h('div', { css: 'flex:1;min-width:0' }, h('b', null, z.split('/').pop().replace(/_/g, ' ')), h('div', { class: 'hint' }, z, z === local ? ' · your zone' : '')),
          h('div', { css: 'text-align:right' }, h('div', { class: 'mono', css: 'font:700 22px var(--f-mono)' }, t), h('div', { class: 'hint' }, `${d} · ${diff === 0 ? 'same' : (diff > 0 ? '+' : '') + diff + ' h'}`)),
          UI.iconBtn('x', 'Remove ' + z, () => { zones = zones.filter(x => x !== z); run(); })));
      });
    };
    root.append(h('div', { class: 'bench inputs-first' }, h('div', { class: 'bench-main' }, list), h('aside', { class: 'bench-side' }, UI.field('Date and time', base), UI.field('In time zone', from), UI.field('Compare with', add), UI.btn('Now', { kind: 'ghost', small: true, icon: 'clock', onClick: () => { const n = new Date(); from.value = local; base.value = new Date(n - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); run(); } }))));
    [base, from].forEach(e => { e.addEventListener('input', run); e.addEventListener('change', run); }); run();
  },
});

tool({
  id: 'stopwatch-timer', cat: 'calc', name: 'Stopwatch & Timer', icon: 'timer',
  desc: 'A stopwatch with laps and a countdown timer with presets and an alarm sound.', kw: 'stopwatch timer countdown pomodoro alarm lap clock',
  mount(root, T) {
    const sw = h('div', { class: 'stack' }), tm = h('div', { class: 'stack' });
    root.append(UI.tabs([['sw', 'Stopwatch', sw], ['tm', 'Timer', tm]]).el);
    const fmt = ms => { const t = Math.max(0, ms), hh = Math.floor(t / 36e5), m = Math.floor(t / 6e4) % 60, s = Math.floor(t / 1000) % 60, cs = Math.floor(t / 10) % 100; return (hh ? hh + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0'); };
    // stopwatch
    let st = 0, acc = 0, run = false, raf = 0, laps = [];
    const disp = h('div', { class: 'big-out mono', css: 'font-family:var(--f-mono);font-weight:700' }, '00:00.00'), lapList = h('div');
    const go = UI.btn('Start', { icon: 'play' }), lap = UI.btn('Lap', { kind: 'ghost', icon: 'flag' }), rst = UI.btn('Reset', { kind: 'ghost', icon: 'reset' });
    const loop = () => { disp.textContent = fmt(acc + (run ? performance.now() - st : 0)); if (run) raf = requestAnimationFrame(loop); };
    go.addEventListener('click', () => { run = !run; if (run) { st = performance.now(); loop(); } else { acc += performance.now() - st; cancelAnimationFrame(raf); } go.querySelector('span').textContent = run ? 'Pause' : 'Resume'; go.className = 'btn ' + (run ? 'btn-dark' : 'btn-primary'); });
    lap.addEventListener('click', () => { const t = acc + (run ? performance.now() - st : 0); if (!t) return; const prev = laps.length ? laps[laps.length - 1] : 0; laps.push(t); lapList.textContent = ''; lapList.append(UI.table(['Lap', 'Split', 'Total'], laps.map((x, i) => [i + 1, fmt(x - (laps[i - 1] || 0)), fmt(x)]).reverse(), [1, 2])); void prev; });
    rst.addEventListener('click', () => { run = false; acc = 0; laps = []; cancelAnimationFrame(raf); disp.textContent = '00:00.00'; lapList.textContent = ''; go.querySelector('span').textContent = 'Start'; go.className = 'btn btn-primary'; });
    sw.append(UI.panel(null, disp, h('div', { class: 'row', css: 'justify-content:center' }, go, lap, rst)), lapList);
    // timer
    const R = 90, C = 2 * Math.PI * R;
    const ring = h('div', { css: 'position:relative;width:min(260px,70vw);aspect-ratio:1;margin:0 auto', html: `<svg viewBox="0 0 200 200" width="100%" height="100%"><circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="10"/><circle class="arc" cx="100" cy="100" r="${R}" fill="none" stroke="var(--accent-line)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0" transform="rotate(-90 100 100)"/></svg>` });
    const tdisp = h('div', { class: 'mono', css: 'position:absolute;inset:0;display:grid;place-items:center;font:700 clamp(30px,7vw,46px) var(--f-mono)' }, '05:00'); ring.append(tdisp);
    const mm = UI.num('mm', 5, { min: 0, max: 999 }), ss = UI.num('ss', 0, { min: 0, max: 59 });
    let total = 300000, left = 300000, tEnd = 0, trun = false, traf = 0, ac = null;
    const arc = () => ring.querySelector('.arc');
    const draw = () => { tdisp.textContent = fmt(left).replace(/\.\d+$/, ''); arc().setAttribute('stroke-dashoffset', String(C * (1 - left / total))); };
    const beep = () => { try { ac = ac || new AudioContext(); [0, .35, .7].forEach(o => { const os = ac.createOscillator(), g = ac.createGain(); os.frequency.value = 880; os.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(.0001, ac.currentTime + o); g.gain.exponentialRampToValueAtTime(.3, ac.currentTime + o + .02); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + o + .3); os.start(ac.currentTime + o); os.stop(ac.currentTime + o + .32); }); } catch {} };
    const tloop = () => { left = Math.max(0, tEnd - performance.now()); draw(); if (left <= 0) { trun = false; tgo.querySelector('span').textContent = 'Start'; beep(); toast('Time is up!', 'ok', 6000); ring.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 500, iterations: 3 }); return; } if (trun) traf = requestAnimationFrame(tloop); };
    const setT = ms => { trun = false; cancelAnimationFrame(traf); total = left = Math.max(1000, ms); tgo.querySelector('span').textContent = 'Start'; draw(); };
    const tgo = UI.btn('Start', { icon: 'play' });
    tgo.addEventListener('click', () => { if (left <= 0) setT(total); trun = !trun; if (trun) { ac = ac || new AudioContext(); tEnd = performance.now() + left; tloop(); } else cancelAnimationFrame(traf); tgo.querySelector('span').textContent = trun ? 'Pause' : 'Resume'; });
    [mm, ss].forEach(e => e.addEventListener('input', () => setT(((+mm.value || 0) * 60 + (+ss.value || 0)) * 1000)));
    const presets = h('div', { class: 'row', css: 'justify-content:center' }, [[1, '1 min'], [3, '3 min'], [5, '5 min'], [10, '10 min'], [25, 'Pomodoro 25'], [45, '45 min']].map(([m, l]) => h('button', { type: 'button', class: 'chip', onclick: () => { mm.value = m; ss.value = 0; setT(m * 6e4); } }, l)));
    tm.append(UI.panel(null, h('div', { class: 'stack', css: 'gap:18px' }, ring, presets, h('div', { class: 'row', css: 'justify-content:center' }, h('div', { css: 'width:100px' }, UI.field('Minutes', mm)), h('div', { css: 'width:100px' }, UI.field('Seconds', ss))), h('div', { class: 'row', css: 'justify-content:center' }, tgo, UI.btn('Reset', { kind: 'ghost', icon: 'reset', onClick: () => setT(total) })))));
    draw();
    T.onCleanup(() => { cancelAnimationFrame(raf); cancelAnimationFrame(traf); ac && ac.close(); });
  },
});

tool({
  id: 'random-picker', cat: 'calc', name: 'Random Picker & Dice', icon: 'dice',
  desc: 'Random numbers, dice, coin flips, and picking winners or teams from a list.', kw: 'random number generator dice roll coin flip name picker raffle teams shuffle',
  mount(root, T) {
    const rnd = k => { const lim = Math.floor(2 ** 32 / k) * k; let x; do x = crypto.getRandomValues(new Uint32Array(1))[0]; while (x >= lim); return x % k; };
    const pNum = h('div', { class: 'stack' }), pDice = h('div', { class: 'stack' }), pCoin = h('div', { class: 'stack' }), pList = h('div', { class: 'stack' });
    root.append(UI.tabs([['num', 'Number', pNum], ['dice', 'Dice', pDice], ['coin', 'Coin', pCoin], ['list', 'Pick from list', pList]]).el);
    const lo = UI.num('lo', 1), hi = UI.num('hi', 100), cnt = UI.num('cnt', 1, { min: 1, max: 1000 }), uniq = UI.check('uq', 'No repeats', true), nOut = h('div', { class: 'big-out' }, '—');
    pNum.append(h('div', { class: 'split' }, UI.panel('Range', h('div', { class: 'stack' }, h('div', { class: 'split' }, UI.field('Min', lo), UI.field('Max', hi)), UI.field('How many', cnt), uniq, UI.btn('Generate', { icon: 'sparkle', onClick: () => {
      const a = Math.ceil(+lo.value), b = Math.floor(+hi.value), n = clamp(+cnt.value || 1, 1, 1000); if (b < a) return toast('Max must be at least Min.', 'warn');
      if (uniq.checked && n > b - a + 1) return toast('Not enough numbers in that range for no repeats.', 'warn');
      const set = new Set(), out = []; while (out.length < n) { const v = a + rnd(b - a + 1); if (uniq.checked) { if (set.has(v)) continue; set.add(v); } out.push(v); }
      nOut.textContent = out.join(', '); nOut.style.fontSize = out.length > 3 ? 'clamp(20px,3vw,30px)' : ''; nOut.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    } }))), UI.panel('Result', nOut)));
    const nd = UI.num('nd', 2, { min: 1, max: 12 }), sides = UI.select('sd', [['4', 'd4'], ['6', 'd6'], ['8', 'd8'], ['10', 'd10'], ['12', 'd12'], ['20', 'd20']], '6'), dOut = h('div', { class: 'dice-row' }), dSum = h('p', { class: 'hint', css: 'text-align:center' });
    pDice.append(UI.panel(null, h('div', { class: 'row', css: 'justify-content:center' }, h('div', { css: 'width:100px' }, UI.field('Dice', nd)), h('div', { css: 'width:110px' }, UI.field('Sides', sides)), UI.btn('Roll', { icon: 'dice', onClick: () => { dOut.textContent = ''; let s = 0; for (let i = 0; i < clamp(+nd.value || 1, 1, 12); i++) { const v = 1 + rnd(+sides.value); s += v; dOut.append(h('div', { class: 'die', css: `animation-delay:${i * 60}ms` }, v)); } dSum.textContent = `Total: ${s}`; } })), dOut, dSum));
    const coin = h('div', { css: 'width:140px;height:140px;margin:10px auto;border-radius:50%;display:grid;place-items:center;font:800 26px var(--f-display);background:radial-gradient(circle at 35% 30%,var(--accent-soft),var(--accent));color:var(--accent-ink);border:4px solid var(--accent-line);box-shadow:var(--shadow-lg)' }, '?');
    const tally = { Heads: 0, Tails: 0 }, tOut = h('p', { class: 'hint', css: 'text-align:center' });
    pCoin.append(UI.panel(null, coin, h('div', { class: 'row', css: 'justify-content:center' }, UI.btn('Flip coin', { icon: 'reset', onClick: async () => { const r = rnd(2) ? 'Heads' : 'Tails'; coin.textContent = ''; await coin.animate([{ transform: 'rotateY(0) translateY(0)' }, { transform: 'rotateY(900deg) translateY(-40px)' }, { transform: 'rotateY(1800deg) translateY(0)' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished; coin.textContent = r; tally[r]++; tOut.textContent = `Heads ${tally.Heads} · Tails ${tally.Tails}`; } })), tOut));
    const ta = UI.textarea('names', { rows: 9, value: 'Aarav\nBeatriz\nChen\nDiego\nEmeka\nFatima\nGrace\nHiro' }), k = UI.num('k', 1, { min: 1 }), mode = UI.seg('m', [['pick', 'Pick winners'], ['teams', 'Make teams'], ['shuffle', 'Shuffle']], 'pick'), lOut = h('div', { class: 'stack' });
    pList.append(h('div', { class: 'split' }, UI.panel('Names, one per line', h('div', { class: 'stack' }, ta, mode, UI.field('Winners / team count', k), UI.btn('Go', { icon: 'sparkle', onClick: () => {
      const L = ta.value.split('\n').map(s => s.trim()).filter(Boolean); if (!L.length) return toast('Add some names first.', 'warn');
      for (let i = L.length - 1; i > 0; i--) { const j = rnd(i + 1); [L[i], L[j]] = [L[j], L[i]]; }
      lOut.textContent = ''; const n = clamp(+k.value || 1, 1, L.length);
      if (mode.value === 'pick') L.slice(0, n).forEach((x, i) => lOut.append(h('div', { class: 'stat hero-stat', css: `animation:roll .5s var(--spring) both;animation-delay:${i * 90}ms` }, h('div', { class: 'k' }, n > 1 ? `Winner ${i + 1}` : 'Winner'), h('div', { class: 'v' }, x))));
      else if (mode.value === 'teams') { const teams = Array.from({ length: n }, () => []); L.forEach((x, i) => teams[i % n].push(x)); lOut.append(h('div', { class: 'stats' }, teams.map((t, i) => h('div', { class: 'stat' }, h('div', { class: 'k' }, `Team ${i + 1}`), h('div', { css: 'margin-top:6px;font-weight:600' }, t.join(', ')))))); }
      else lOut.append(h('div', { class: 'outbox' }, L.map((x, i) => `${i + 1}. ${x}`).join('\n')));
    } }))), UI.panel('Result', lOut)));
  },
});

/* Safe expression calculator (no eval). */
function calcEval(src, deg) {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/\s+/g, '');
  let i = 0;
  const F = { sin: x => Math.sin(deg ? x * Math.PI / 180 : x), cos: x => Math.cos(deg ? x * Math.PI / 180 : x), tan: x => Math.tan(deg ? x * Math.PI / 180 : x), asin: x => Math.asin(x) * (deg ? 180 / Math.PI : 1), acos: x => Math.acos(x) * (deg ? 180 / Math.PI : 1), atan: x => Math.atan(x) * (deg ? 180 / Math.PI : 1), sqrt: Math.sqrt, cbrt: Math.cbrt, log: Math.log10, ln: Math.log, abs: Math.abs, exp: Math.exp, round: Math.round, floor: Math.floor, ceil: Math.ceil };
  const K = { pi: Math.PI, e: Math.E, ans: calcEval.ans || 0 };
  const peek = () => s[i], eat = c => { if (s[i] === c) { i++; return true; } return false; };
  const fact = n => { if (n < 0 || n !== Math.floor(n)) throw new Error('Factorial needs a whole number.'); if (n > 170) return Infinity; let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
  function expr() { let v = term(); for (;;) { if (eat('+')) v += term(); else if (eat('-')) v -= term(); else return v; } }
  function term() { let v = power(); for (;;) { if (eat('*')) v *= power(); else if (eat('/')) v /= power(); else if (s.startsWith('mod', i)) { i += 3; v %= power(); } else if (/[\d.(a-zπ]/i.test(peek() || '') ) v *= power(); else return v; } }
  function power() { const b = unary(); if (eat('^')) return b ** unaryPow(); return b; }
  function unaryPow() { if (eat('-')) return -unaryPow(); if (eat('+')) return unaryPow(); const b = postfix(); if (eat('^')) return b ** unaryPow(); return b; }
  function unary() { if (eat('-')) return -unary(); if (eat('+')) return unary(); return postfix(); }
  function postfix() { let v = primary(); for (;;) { if (eat('!')) v = fact(v); else if (eat('%')) v /= 100; else return v; } }
  function primary() {
    if (eat('(')) { const v = expr(); if (!eat(')')) throw new Error('Missing closing bracket.'); return v; }
    const num = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(s.slice(i)); if (num) { i += num[0].length; return parseFloat(num[0]); }
    const id = /^[a-z]+/i.exec(s.slice(i));
    if (id) { const n = id[0].toLowerCase(); i += id[0].length; if (n in F) { const hasP = eat('('); const a = hasP ? expr() : power(); if (hasP && !eat(')')) throw new Error('Missing closing bracket.'); return F[n](a); } if (n in K) return K[n]; throw new Error(`Unknown name "${id[0]}".`); }
    throw new Error(i >= s.length ? 'The expression ends too early.' : `Unexpected "${s[i]}".`);
  }
  if (!s) return null;
  const v = expr(); if (i < s.length) throw new Error(`Unexpected "${s[i]}".`);
  return v;
}
tool({
  id: 'currency-converter', cat: 'calc', name: 'Currency Converter', icon: 'coins',
  desc: 'Convert between 30 world currencies using the European Central Bank\'s daily reference rates.', kw: 'currency exchange rate forex inr usd eur gbp dollar rupee convert money',
  mount(root, T) {
    const NAMES = { INR: 'Indian Rupee', USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', JPY: 'Japanese Yen', AUD: 'Australian Dollar', CAD: 'Canadian Dollar', SGD: 'Singapore Dollar', CNY: 'Chinese Yuan', CHF: 'Swiss Franc', HKD: 'Hong Kong Dollar', NZD: 'New Zealand Dollar', SEK: 'Swedish Krona', KRW: 'South Korean Won', MXN: 'Mexican Peso', BRL: 'Brazilian Real', ZAR: 'South African Rand', THB: 'Thai Baht', MYR: 'Malaysian Ringgit', IDR: 'Indonesian Rupiah', PHP: 'Philippine Peso', TRY: 'Turkish Lira', PLN: 'Polish Zloty', NOK: 'Norwegian Krone', DKK: 'Danish Krone', CZK: 'Czech Koruna', HUF: 'Hungarian Forint', ILS: 'Israeli Shekel', RON: 'Romanian Leu', ISK: 'Icelandic Krona', BGN: 'Bulgarian Lev' };
    const opts = Object.entries(NAMES).map(([c, n]) => [c, `${c} · ${n}`]);
    const amt = UI.num('amt', 1000, { min: 0 }), from = UI.select('from', opts, LOCAL_CUR === 'INR' ? 'USD' : LOCAL_CUR in NAMES ? LOCAL_CUR : 'USD'), to = UI.select('to', opts, LOCAL_CUR === 'INR' || !(LOCAL_CUR in NAMES) ? 'INR' : 'EUR');
    const manual = UI.num('rate', '', { placeholder: 'Rate, if offline' }); const mf = UI.field('Manual rate (1 from = ? to)', manual); mf.hidden = true;
    const big = h('div', { class: 'big-out', css: 'font-size:clamp(28px,5vw,48px)' }, '—'), line = h('p', { class: 'hint', css: 'text-align:center' }), table = h('div');
    const cache = {};
    const ratesFor = base => cache[base] || (cache[base] = fetch(`https://api.frankfurter.app/latest?from=${base}`).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { delete cache[base]; throw new Error('offline'); }));
    const swap = UI.btn(null, { kind: 'ghost', icon: 'swap', title: 'Swap currencies', onClick: () => { const a = from.value; from.value = to.value; to.value = a; run(); } });
    let seq = 0;
    async function run() {
      const my = ++seq, a = +amt.value || 0, f = from.value, t = to.value;
      let rate, date = null, rates = null;
      if (f === t) rate = 1;
      else try { const d = await ratesFor(f); if (my !== seq) return; rates = d.rates; rate = d.rates[t]; date = d.date; mf.hidden = true; }
      catch { if (my !== seq) return; mf.hidden = false; rate = +manual.value || NaN; }
      big.textContent = isFinite(rate) ? money(a * rate, t) : 'Rates unavailable';
      line.textContent = isFinite(rate) ? `1 ${f} = ${sig(rate)} ${t}${date ? ` · ECB reference rate for ${new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : ' · your manual rate'}` : 'Couldn\'t load live rates. Check your connection, or type a rate below.';
      table.textContent = '';
      if (rates) table.append(UI.table(['Currency', `${money(a, f)} is`], ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'JPY', 'AUD', 'CAD'].filter(c => c !== f && rates[c]).map(c => [`${c} · ${NAMES[c] || c}`, money(a * rates[c], c)]), [1]));
    }
    root.append(h('div', { class: 'bench inputs-first' }, h('div', { class: 'bench-main' }, UI.panel('Result', big, line), UI.panel('Other currencies', table)),
      h('aside', { class: 'bench-side' }, UI.field('Amount', amt), UI.field('From', from), h('div', { class: 'row', css: 'justify-content:center' }, swap), UI.field('To', to), mf, h('p', { class: 'hint' }, 'Rates are the European Central Bank\'s daily reference rates, updated on working days. Banks and cards add their own margin.'))));
    [amt, manual].forEach(e => e.addEventListener('input', run)); [from, to].forEach(e => e.addEventListener('change', run));
    run();
  },
});

tool({
  id: 'calculator', cat: 'calc', name: 'Scientific Calculator', icon: 'calc',
  desc: 'A keyboard-friendly calculator with trig, powers, roots, factorials and history.', kw: 'calculator math scientific trig sin cos log sqrt arithmetic',
  mount(root, T) {
    const expr = h('input', { class: 'expr', id: pid('expr'), value: '(1200 × 18%) + 2^10', 'aria-label': 'Expression', autocomplete: 'off', spellcheck: 'false' });
    const res = h('div', { class: 'res mono' }, '0'); const hist = h('div', { class: 'stack', css: 'gap:4px' });
    const mode = UI.seg('deg', [['deg', 'DEG'], ['rad', 'RAD']], 'deg');
    const evalNow = (commit) => { try { const v = calcEval(expr.value, mode.value === 'deg'); if (v == null) { res.textContent = '0'; return; } const out = Math.abs(v) > 1e15 || (Math.abs(v) < 1e-9 && v !== 0) ? v.toExponential(8) : String(Number(v.toPrecision(14))); res.textContent = out; res.style.color = ''; if (commit) { calcEval.ans = v; hist.prepend(h('button', { type: 'button', class: 'pitem', css: 'width:100%;border:0;background:none;text-align:left', onclick: () => { expr.value = out; evalNow(); } }, h('div', null, h('small', null, expr.value), h('b', { class: 'mono' }, '= ' + out)))); while (hist.children.length > 12) hist.lastChild.remove(); expr.value = out; } } catch (e) { if (commit) { res.textContent = e.message; res.style.color = 'var(--bad)'; } } };
    expr.addEventListener('input', () => evalNow());
    expr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); evalNow(true); } if (e.key === 'Escape') { expr.value = ''; evalNow(); } });
    mode.addEventListener('change', () => evalNow());
    const ins = t => { const a = expr.selectionStart ?? expr.value.length, b = expr.selectionEnd ?? a; expr.value = expr.value.slice(0, a) + t + expr.value.slice(b); expr.focus(); expr.setSelectionRange(a + t.length, a + t.length); evalNow(); };
    const keys = [['C', 'clr'], ['⌫', 'bs'], ['(', '('], [')', ')'], ['÷', '÷', 'op'], ['sin', 'sin('], ['7'], ['8'], ['9'], ['×', '×', 'op'], ['cos', 'cos('], ['4'], ['5'], ['6'], ['−', '−', 'op'], ['tan', 'tan('], ['1'], ['2'], ['3'], ['+', '+', 'op'], ['√', '√('], ['0'], ['.'], ['π'], ['=', 'eq', 'eq'], ['ln', 'ln('], ['log', 'log('], ['xʸ', '^', 'op'], ['n!', '!'], ['%', '%', 'op']];
    const pad = h('div', { class: 'calc-keys' }, keys.map(([l, v = l, cls]) => h('button', { type: 'button', class: cls || '', onclick: () => { if (v === 'clr') { expr.value = ''; evalNow(); expr.focus(); } else if (v === 'bs') { expr.value = expr.value.slice(0, -1); evalNow(); expr.focus(); } else if (v === 'eq') evalNow(true); else ins(v); } }, l)));
    root.append(h('div', { class: 'bench' }, h('div', { class: 'panel' }, h('div', { class: 'calc-screen' }, expr, res), h('div', { class: 'row between', css: 'margin-bottom:10px' }, mode, h('span', { class: 'hint' }, 'Type freely · Enter to calculate · ans = last result')), pad), h('aside', { class: 'bench-side' }, h('div', { class: 'panel-t' }, 'History'), hist, h('p', { class: 'hint' }, 'Supports + − × ÷ ^ ! %, brackets, sin cos tan asin acos atan, sqrt cbrt, ln log, abs, round, pi and e.'))));
    evalNow();
  },
});
