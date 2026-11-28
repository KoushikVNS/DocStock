/* DocStock core: DOM helpers, icons, lazy engines, UI kit, saving, encoders, samples. */
'use strict';

const FS = window.FS = { tools: [], cur: null, pending: null, ctr: 0 };
const IS_TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches;
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/* iOS Safari refuses canvases above ~16.7 MP, so big phone photos are worked on at a safe size. */
const MAX_PX = IS_IOS ? 16e6 : IS_TOUCH ? 36e6 : 100e6;

const CATS = [
  { id: 'pdf', name: 'PDF', title: 'PDF tools', blurb: 'Merge, split, compress, protect, unlock, sign, fill and convert PDF documents.' },
  { id: 'hindi', name: 'हिंदी', title: 'Hindi & Indian languages', blurb: 'Type in Hindi, read Hindi scans with OCR, write amounts in words, and make Hindi PDFs, forms and watermarks. Bengali, Tamil, Telugu and other Indian scripts work too.' },
  { id: 'image', name: 'Image', title: 'Image tools', blurb: 'Convert, compress, resize, crop and edit photos and graphics.' },
  { id: 'media', name: 'Audio & Video', title: 'Audio & video', blurb: 'Convert audio, cut ringtones, make GIFs and pull frames or sound from video.' },
  { id: 'convert', name: 'Converters', title: 'File converters', blurb: 'Move data and documents between CSV, Excel, JSON, YAML, XML, Markdown, Word and ZIP.' },
  { id: 'text', name: 'Text', title: 'Text tools', blurb: 'Count, clean, compare, sort and reshape any text.' },
  { id: 'dev', name: 'Developer', title: 'Developer tools', blurb: 'Formatters, encoders, hashes, QR codes, barcodes and everyday dev helpers.' },
  { id: 'calc', name: 'Calculators', title: 'Calculators & everyday', blurb: 'Units, dates, money, health and time — the quick sums of a normal day.' },
];
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
function tool(def) { FS.tools.push(def); }

/* ── DOM ─────────────────────────────────────────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PROPS = new Set(['value', 'checked', 'selected', 'disabled', 'readOnly', 'multiple', 'hidden', 'indeterminate']);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'css') el.style.cssText = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : String(c));
  }
  return el;
}
const tick = () => new Promise(r => setTimeout(r, 0));
const frame = () => new Promise(r => requestAnimationFrame(() => r()));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function pid(k) { return `${FS.cur ? FS.cur.id : 'app'}-${k || ('c' + (++FS.ctr))}`; }

/* ── Icons (24px stroke) ─────────────────────────── */
const IC = {
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5',
  upload: 'M12 16V4 M7 9l5-5 5 5 M5 20h14',
  download: 'M12 4v12 M7 11l5 5 5-5 M5 20h14',
  merge: 'M6 3v5a6 6 0 0 0 6 6v7 M18 3v5a6 6 0 0 1-6 6 M9 18l3 3 3-3',
  split: 'M12 3v6a6 6 0 0 1-6 6v6 M12 9a6 6 0 0 0 6 6v6 M9 6l3-3 3 3',
  compress: 'M4 14h6v6 M20 10h-6V4 M14 10l7-7 M3 21l7-7',
  rotate: 'M20 12a8 8 0 1 1-2.4-5.7L20 8.5 M20 3.5v5h-5',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6',
  extract: 'M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5 M13 3v5h5v3 M15 17h6 M18 14l3 3-3 3',
  image: 'M4 5h16v14H4z M4 16l5-5 4 4 2-2 5 5 M16.5 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  images: 'M7 3h14v12H7z M7 12l4-4 3 3 2-2 5 5 M3 7v14h14',
  crop: 'M6 2v14a2 2 0 0 0 2 2h14 M18 22V8a2 2 0 0 0-2-2H2',
  resize: 'M15 3h6v6 M9 21H3v-6 M21 3l-7 7 M3 21l7-7',
  sliders: 'M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M9 10v4 M17 16v4',
  droplet: 'M12 3s6.5 6.6 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 9.6 12 3 12 3z',
  type: 'M4 7V5h16v2 M12 5v14 M9 19h6',
  code: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
  qr: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2v2h-2z M18 18h2v2h-2z M14 18h2 M18 14h2',
  hash: 'M5 9h15 M4 15h15 M10 3L8 21 M16 3l-2 18',
  calc: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M8 7h8v3H8z M8.5 14h.01 M12 14h.01 M15.5 14h.01 M8.5 17.5h.01 M12 17.5h.01 M15.5 17.5h.01',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2',
  ruler: 'M3 17L17 3l4 4L7 21z M7 13l2 2 M10 10l2 2 M13 7l2 2',
  music: 'M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  video: 'M3 6h12v12H3z M15 10l6-3v10l-6-3',
  zip: 'M4 4h16v4H4z M5 8v12h14V8 M10 12h4',
  unzip: 'M4 4h16v4H4z M5 8v12h14V8 M12 11v6 M9.5 14.5L12 17l2.5-2.5',
  swap: 'M7 4L3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7',
  pen: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  palette: 'M12 3a9 9 0 0 0 0 18c1 0 1.6-.7 1.6-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-7.8-9-7.8z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01 M17 11h.01',
  dice: 'M4 4h16v16H4z M8.5 8.5h.01 M15.5 8.5h.01 M12 12h.01 M8.5 15.5h.01 M15.5 15.5h.01',
  key: 'M15.5 7.5l3 3L22 7l-3-3 M11.4 11.6a5 5 0 1 1-7 7 5 5 0 0 1 7-7z M11.4 11.6L21 2',
  calendar: 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',
  percent: 'M19 5L5 19 M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  pulse: 'M3 12h4l3-8 4 16 3-8h4',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  scan: 'M3 7V5a2 2 0 0 1 2-2h2 M17 3h2a2 2 0 0 1 2 2v2 M21 17v2a2 2 0 0 1-2 2h-2 M7 21H5a2 2 0 0 1-2-2v-2 M7 12h10',
  grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  numbers: 'M10 6h11 M10 12h11 M10 18h11 M4 6h1v4 M4 10h2 M6 18H4c0-1 2-2 2-3s-1-1.5-2-1',
  tag: 'M3 12V4h8l10 10-8 8z M7.5 7.5h.01',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18',
  link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  wand: 'M15 4V2 M15 16v-2 M8 9h2 M20 9h2 M17.8 11.8L19 13 M17.8 6.2L19 5 M3 21l9-9 M12.2 6.2L11 5',
  film: 'M4 3h16v18H4z M8 3v18 M16 3v18 M4 8h4 M4 12h4 M4 16h4 M16 8h4 M16 12h4 M16 16h4',
  scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M20 4L8.1 15.9 M14.5 14.5L20 20 M8.1 8.1L12 12',
  camera: 'M4 7h3l2-3h6l2 3h3v13H4z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  table: 'M3 4h18v16H3z M3 10h18 M3 15h18 M9 4v16',
  braces: 'M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1 M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1',
  diff: 'M12 3v10 M7 8h10 M7 19h10',
  barcode: 'M3 5v14 M6 5v14 M10 5v14 M13 5v14 M17 5v14 M21 5v14',
  timer: 'M10 2h4 M12 14l3-3 M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  coins: 'M9 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M18.1 10.4A6 6 0 1 1 10.3 18 M7 6h3v5',
  receipt: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z M9 8h6 M9 12h6 M9 16h4',
  growth: 'M3 20h18 M5 16l4-5 4 3 6-8 M15 6h4v4',
  heart: 'M12 20s-7-4.5-9-9a4.7 4.7 0 0 1 9-3 4.7 4.7 0 0 1 9 3c-2 4.5-9 9-9 9z',
  list: 'M8 6h13 M8 12h13 M8 18h13 M3.5 6h.01 M3.5 12h.01 M3.5 18h.01',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M20 20l-3.5-3.5',
  replace: 'M4 7h11 M12 4l3 3-3 3 M20 17H9 M12 14l-3 3 3 3',
  eraser: 'M7 21h12 M5.5 13.5l8-8a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L13 18H8z',
  text: 'M4 6h16 M4 12h16 M4 18h10',
  sparkle: 'M12 3v4 M12 17v4 M3 12h4 M17 12h4 M6 6l2.5 2.5 M15.5 15.5L18 18 M6 18l2.5-2.5 M15.5 8.5L18 6',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.4-8 9-4.6-.6-8-4.5-8-9V6z M9 12l2 2 4-4',
  plus: 'M12 5v14 M5 12h14',
  x: 'M6 6l12 12 M18 6L6 18',
  check: 'M5 12l5 5 9-10',
  copy: 'M9 9h11v11H9z M5 15H4V4h11v1',
  grip: 'M9 6h.01 M15 6h.01 M9 12h.01 M15 12h.01 M9 18h.01 M15 18h.01',
  up: 'M12 19V5 M6 11l6-6 6 6',
  down: 'M12 5v14 M6 13l6 6 6-6',
  left: 'M19 12H5 M11 6l-6 6 6 6',
  right: 'M5 12h14 M13 6l6 6-6 6',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
  bolt: 'M13 3L4 14h7l-1 7 9-11h-7z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 11v5 M12 8h.01',
  alert: 'M12 3l9.5 17h-19z M12 10v4 M12 17h.01',
  flip: 'M12 3v18 M8 7L3 12l5 5z M16 7l5 5-5 5z',
  layers: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5',
  frame: 'M5 3v18 M19 3v18 M3 6h18 M3 18h18',
  mute: 'M4 9h4l5-4v14l-5-4H4z M17 9l4 6 M21 9l-4 6',
  pdf: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M8 13h1.5a1.5 1.5 0 0 1 0 3H8v-5 M8 16v2 M13 13v5h1a2 2 0 0 0 2-2v-1a2 2 0 0 0-2-2z',
  word: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M8 12l1.5 6 2.5-5 2.5 5L16 12',
  smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M8 14s1.5 2 4 2 4-2 4-2 M9 9h.01 M15 9h.01',
  square: 'M5 5h14v14H5z',
  circle: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  moon: 'M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  play: 'M7 4l13 8-13 8z',
  pause: 'M7 4h4v16H7z M13 4h4v16h-4z',
  reset: 'M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5',
  flag: 'M5 21V4 M5 4h11l-2 4 2 4H5',
  unlock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 7.7-1.5',
  form: 'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h3',
  install: 'M12 3v12 M7 10l5 5 5-5 M5 21h14',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
};
function ic(name, size = 20, sw = 1.8) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', sw);
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', IC[name] || IC.file); s.append(p);
  return s;
}

/* ── Formatting ──────────────────────────────────── */
function fmtBytes(n) {
  if (!isFinite(n)) return '—';
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i ? n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) : n) + ' ' + u[i];
}
const extOf = n => (n.match(/\.([^./\\]+)$/) || [, ''])[1].toLowerCase();
const baseName = n => n.replace(/\.[^./\\]+$/, '');
const withExt = (n, e) => baseName(n) + '.' + e;
const fmtNum = (n, d = 2) => isFinite(n) ? Number(n).toLocaleString(undefined, { maximumFractionDigits: d }) : '—';
function fmtTime(s) { s = Math.max(0, s); const m = Math.floor(s / 60); return `${m}:${(s % 60).toFixed(1).padStart(4, '0')}`; }

/* ── Lazy engines ────────────────────────────────── */
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
const JSD = 'https://cdn.jsdelivr.net/npm/';
const LIBS = {
  pdfjs: { name: 'PDF reader', url: CDN + 'pdf.js/3.11.174/pdf.min.js', g: 'pdfjsLib', init: () => { pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/3.11.174/pdf.worker.min.js'; } },
  pdflib: { name: 'PDF writer', url: CDN + 'pdf-lib/1.17.1/pdf-lib.min.js', g: 'PDFLib' },
  jszip: { name: 'ZIP', url: CDN + 'jszip/3.10.1/jszip.min.js', g: 'JSZip' },
  xlsx: { name: 'spreadsheet', url: CDN + 'xlsx/0.18.5/xlsx.full.min.js', g: 'XLSX' },
  mammoth: { name: 'Word reader', url: CDN + 'mammoth/1.6.0/mammoth.browser.min.js', g: 'mammoth' },
  marked: { name: 'Markdown', url: CDN + 'marked/12.0.2/marked.min.js', g: 'marked' },
  turndown: { name: 'HTML to Markdown', url: CDN + 'turndown/7.1.2/turndown.min.js', g: 'TurndownService' },
  yaml: { name: 'YAML', url: CDN + 'js-yaml/4.1.0/js-yaml.min.js', g: 'jsyaml' },
  qrcode: { name: 'QR code', url: CDN + 'qrcode-generator/1.4.4/qrcode.min.js', g: 'qrcode', init: () => { if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; } },
  jsqr: { name: 'QR reader', url: JSD + 'jsqr@1.4.0/dist/jsQR.js', g: 'jsQR' },
  lame: { name: 'MP3 encoder', url: CDN + 'lamejs/1.2.1/lame.min.js', g: 'lamejs' },
  heic: { name: 'HEIC decoder', url: JSD + 'heic2any@0.0.4/dist/heic2any.min.js', g: 'heic2any' },
  barcode: { name: 'barcode', url: CDN + 'jsbarcode/3.11.5/JsBarcode.all.min.js', g: 'JsBarcode' },
  md5: { name: 'MD5', url: CDN + 'spark-md5/3.0.2/spark-md5.min.js', g: 'SparkMD5' },
  regen: { name: 'script helper', url: JSD + 'regenerator-runtime@0.14.1/runtime.js', g: 'regeneratorRuntime' },
  fontkit: { name: 'font', url: JSD + '@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js', g: 'fontkit', deps: ['regen'] },
  tesseract: { name: 'OCR', url: JSD + 'tesseract.js@5.1.1/dist/tesseract.min.js', g: 'Tesseract' },
  zipjs: { name: 'encrypted ZIP', url: JSD + '@zip.js/zip.js@2.7.52/dist/zip-full.min.js', g: 'zip', init: () => zip.configure({ useWebWorkers: false }) },
  pako: { name: 'deflate', url: JSD + 'pako@2.1.0/dist/pako.min.js', g: 'pako' },
  utif: { name: 'TIFF', url: JSD + 'utif@3.1.0/UTIF.js', g: 'UTIF', deps: ['pako'] },
};
const libCache = {};
function loadOne(n) {
  if (libCache[n]) return libCache[n];
  const L = LIBS[n];
  return (libCache[n] = Promise.all((L.deps || []).map(loadOne)).then(() => new Promise((res, rej) => {
    if (window[L.g]) { L.init && L.init(); return res(window[L.g]); }
    const s = document.createElement('script');
    s.src = L.url; s.async = true;
    s.onload = () => { if (!window[L.g]) { delete libCache[n]; return rej(new Error(`The ${L.name} engine loaded but did not start.`)); } L.init && L.init(); res(window[L.g]); };
    s.onerror = () => { delete libCache[n]; s.remove(); rej(new Error(`Couldn't load the ${L.name} engine. Check your internet connection and try again.`)); };
    document.head.append(s);
  })));
}
function lib(...names) { return Promise.all(names.map(loadOne)).then(r => names.length === 1 ? r[0] : r); }
function preload(...names) { names.forEach(n => loadOne(n).catch(() => {})); }

/* ── Toasts ──────────────────────────────────────── */
function toast(msg, kind = 'info', ms = 3800) {
  const box = $('#toasts');
  const icon = { ok: 'check', bad: 'alert', warn: 'alert', info: 'info' }[kind] || 'info';
  const t = h('div', { class: 'toast ' + kind, role: kind === 'bad' ? 'alert' : 'status' }, ic(icon, 18), h('span', null, msg));
  box.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, ms);
}
function errMsg(e) {
  const m = (e && (e.message || e.code)) || String(e);
  if (/encrypt/i.test(m)) return 'This PDF is password-protected. Remove the password first, then try again.';
  if (/Invalid PDF|No PDF header|InvalidPDF/i.test(m)) return 'That file doesn\'t look like a valid PDF.';
  if (/decode|EncodingError/i.test(m)) return 'This browser couldn\'t decode that file. Try a different format.';
  return m;
}

/* ── Saving files ────────────────────────────────── */
async function saveBlob(blob, filename) {
  if (window.__hostSave) return window.__hostSave(blob, filename);
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename, css: 'display:none' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function saveText(text, filename, type = 'text/plain') { return saveBlob(new Blob([text], { type: type + ';charset=utf-8' }), filename); }
async function saveZip(items, zipName) {
  const JSZip = await lib('jszip');
  const z = new JSZip(); const used = new Set();
  for (const it of items) {
    let n = it.name, i = 1;
    while (used.has(n)) n = `${baseName(it.name)} (${i++}).${extOf(it.name)}`;
    used.add(n); z.file(n, it.blob);
  }
  const blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  return saveBlob(blob, zipName);
}
async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = h('textarea', { css: 'position:fixed;opacity:0;top:0;left:0' }); ta.value = text;
    document.body.append(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    ta.remove();
    if (!ok) { toast('Copy was blocked here. Select the text and copy it manually.', 'warn'); return; }
  }
  if (btn) { const s = btn.querySelector('span'); const old = s ? s.textContent : ''; if (s) s.textContent = 'Copied'; btn.classList.add('copied'); setTimeout(() => { if (s) s.textContent = old; btn.classList.remove('copied'); }, 1300); }
  else toast('Copied to clipboard', 'ok', 1800);
}

/* ── Object URLs scoped to the open tool ─────────── */
function objURL(blob) { const u = URL.createObjectURL(blob); if (FS.cur) FS.cur.urls.push(u); return u; }

/* ── UI kit ──────────────────────────────────────── */
const UI = {
  btn(label, o = {}) {
    const b = h('button', { type: 'button', class: `btn btn-${o.kind || 'primary'}${o.small ? ' btn-sm' : ''}${o.block ? ' btn-block' : ''}`, id: o.id, title: o.title, disabled: o.disabled }, o.icon && ic(o.icon, o.small ? 16 : 18), label != null && h('span', null, label));
    if (o.onClick) b.addEventListener('click', async e => {
      if (b.classList.contains('busy')) return;
      const r = o.onClick(e);
      if (r && r.then) { b.classList.add('busy'); b.disabled = true; try { await r; } catch (err) { console.error(err); toast(errMsg(err), 'bad', 6000); } finally { b.classList.remove('busy'); b.disabled = false; } }
    });
    return b;
  },
  iconBtn(icon, label, onClick, cls = '') { return h('button', { type: 'button', class: 'icon-btn sm ' + cls, 'aria-label': label, title: label, onclick: onClick }, ic(icon, 16)); },
  copyBtn(get, label = 'Copy') { const b = UI.btn(label, { kind: 'ghost', small: true, icon: 'copy' }); b.addEventListener('click', () => copyText(typeof get === 'function' ? get() : get, b)); return b; },
  field(label, control, hint) {
    const id = control.id || (control.querySelector && (control.querySelector('input,select,textarea') || {}).id);
    let out = null;
    if (control.type === 'range') {
      out = h('output', { class: 'rv', for: id });
      const upd = () => out.textContent = control._fmt ? control._fmt(+control.value) : control.value;
      control.addEventListener('input', upd); upd();
    }
    return h('div', { class: 'field' }, h('div', { class: 'field-top' }, h('label', { for: id }, label), out), control, hint && h('p', { class: 'hint' }, hint));
  },
  input(k, o = {}) { return h('input', { class: 'inp' + (o.mono ? ' mono' : ''), id: pid(k), type: o.type || 'text', value: o.value != null ? String(o.value) : null, min: o.min, max: o.max, step: o.step, placeholder: o.placeholder, autocomplete: 'off', spellcheck: o.spell ? 'true' : 'false', oninput: o.onInput, onchange: o.onChange, inputmode: o.inputmode }); },
  num(k, value, o = {}) { return UI.input(k, Object.assign({ type: 'number', value, inputmode: 'decimal' }, o)); },
  range(k, o) { const r = h('input', { type: 'range', id: pid(k), min: o.min, max: o.max, step: o.step || 1, value: String(o.value), oninput: o.onInput }); r._fmt = o.fmt; return r; },
  select(k, opts, value, onChange) {
    const s = h('select', { class: 'sel', id: pid(k), onchange: onChange });
    for (const o of opts) {
      if (o.group) { const g = h('optgroup', { label: o.group }); o.items.forEach(([v, l]) => g.append(h('option', { value: v }, l))); s.append(g); }
      else { const [v, l] = Array.isArray(o) ? o : [o, o]; s.append(h('option', { value: v }, l)); }
    }
    if (value != null) s.value = value;
    return s;
  },
  check(k, label, checked, onChange) {
    const c = h('input', { type: 'checkbox', id: pid(k), checked: !!checked, onchange: onChange });
    const l = h('label', { class: 'chk', for: c.id }, c, label);
    Object.defineProperty(l, 'checked', { get: () => c.checked, set: v => { c.checked = v; } });
    l.input = c;
    return l;
  },
  color(k, value, onInput) { return h('input', { type: 'color', id: pid(k), value, oninput: onInput }); },
  textarea(k, o = {}) { const t = h('textarea', { class: 'ta' + (o.mono ? ' mono' : ''), id: pid(k), rows: o.rows || 8, placeholder: o.placeholder, readOnly: !!o.readonly, spellcheck: o.spell ? 'true' : 'false', oninput: o.onInput }); if (o.value != null) t.value = o.value; return t; },
  seg(k, options, value, onChange) {
    const wrap = h('div', { class: 'seg', role: 'radiogroup', id: pid(k) });
    let cur = value;
    const btns = options.map(([v, l]) => h('button', { type: 'button', class: 'seg-b', role: 'radio', 'aria-checked': String(v === cur), onclick: () => set(v, true) }, l));
    function set(v, fire) { cur = v; btns.forEach((b, i) => b.setAttribute('aria-checked', String(options[i][0] === v))); if (fire) { onChange && onChange(v); wrap.dispatchEvent(new Event('change', { bubbles: true })); } }
    append(wrap, btns);
    Object.defineProperty(wrap, 'value', { get: () => cur, set: v => set(v, false) });
    return wrap;
  },
  tabs(items, onChange) {
    const bar = h('div', { class: 'tabs', role: 'tablist' });
    const host = h('div');
    let cur = null;
    const btns = items.map(([key, label]) => h('button', { type: 'button', class: 'tab', role: 'tab', 'aria-selected': 'false', onclick: () => show(key) }, label));
    append(bar, btns);
    function show(key) {
      cur = key;
      items.forEach(([k, , panel], i) => { btns[i].setAttribute('aria-selected', String(k === key)); if (panel) panel.hidden = k !== key; });
      onChange && onChange(key);
    }
    items.forEach(([, , panel]) => panel && host.append(panel));
    show(items[0][0]);
    return { bar, host, el: h('div', null, bar, host), show, get value() { return cur; } };
  },
  stats(list) { return h('div', { class: 'stats' }, list.map(([k, v, s, cls]) => h('div', { class: 'stat ' + (cls || '') }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), s && h('div', { class: 's' }, s)))); },
  table(head, rows, numCols = []) {
    return h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, head.map((x, i) => h('th', { class: numCols.includes(i) ? 'n' : null }, x)))),
      h('tbody', null, rows.map(r => h('tr', null, r.map((x, i) => h('td', { class: numCols.includes(i) ? 'n' : null }, x)))))));
  },
  panel(title, ...kids) { return h('section', { class: 'panel' }, title && h('div', { class: 'panel-t' }, title), ...kids); },
  progress() {
    const fill = h('i'); const txt = h('div', { class: 'ptext' });
    const el = h('div', { class: 'prog', hidden: true }, h('div', { class: 'pbar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill), txt);
    return {
      el,
      set(f, t) { el.hidden = false; el.classList.remove('done', 'fail'); fill.style.width = (clamp(f, 0, 1) * 100).toFixed(1) + '%'; el.firstChild.setAttribute('aria-valuenow', Math.round(f * 100)); if (t != null) txt.textContent = t; },
      done(t) { el.hidden = false; el.classList.add('done'); fill.style.width = '100%'; txt.textContent = t || 'Done'; },
      fail(t) { el.classList.add('fail'); txt.textContent = t || 'Failed'; },
      hide() { el.hidden = true; },
    };
  },
  results(zipName = 'filesmith.zip') {
    const items = [];
    const list = h('div', { class: 'rlist' });
    const all = UI.btn('Download all (.zip)', { icon: 'zip', small: true, onClick: () => saveZip(items, zipName) });
    const title = h('h3', null, ic('check', 20, 2.4), h('span', null, 'Ready'));
    const el = h('section', { class: 'results', hidden: true, 'aria-live': 'polite' }, h('div', { class: 'rhead' }, title, all), list);
    return {
      el, items,
      clear() { items.length = 0; list.textContent = ''; el.hidden = true; },
      add({ name, blob, orig, note, preview = true, big = false }) {
        items.push({ name, blob });
        el.hidden = false; all.hidden = items.length < 2;
        title.lastChild.textContent = items.length > 1 ? `${items.length} files ready` : 'Your file is ready';
        const t = blob.type || '';
        let thumb = h('div', { class: 'fthumb' }, (extOf(name) || 'file').toUpperCase().slice(0, 4));
        let media = null;
        if (big && /^image\//.test(t)) media = h('img', { class: 'preview-big', src: objURL(blob), alt: 'Result preview', css: 'margin-top:8px;max-height:420px' });
        else if (preview && /^image\//.test(t) && t !== 'image/x-icon' && blob.size < 40e6) thumb = h('div', { class: 'fthumb checker' }, h('img', { src: objURL(blob), alt: '' }));
        else if (preview && /^audio\//.test(t)) media = h('audio', { controls: true, src: objURL(blob), preload: 'metadata' });
        else if (preview && /^video\//.test(t)) media = h('video', { controls: true, src: objURL(blob), preload: 'metadata', playsinline: true });
        else if (preview && t === 'application/pdf' && LIBS.pdfjs && libCache.pdfjs) pdfThumb(blob, thumb, true);
        let delta = null;
        if (orig) { const p = (blob.size - orig) / orig * 100; delta = h('span', { class: 'delta ' + (p <= 0 ? 'good' : 'bad') }, (p <= 0 ? '−' : '+') + Math.abs(p).toFixed(p > -10 && p < 10 ? 1 : 0) + '%'); }
        const row = h('div', { class: 'ri', css: `animation-delay:${Math.min(items.length, 12) * 40}ms` },
          !media && thumb,
          h('div', { class: 'ri-main' },
            h('div', { class: 'fname', title: name }, name),
            h('div', { class: 'fsize' }, fmtBytes(blob.size), orig && ` from ${fmtBytes(orig)}`, delta, note && ` · ${note}`),
            media),
          UI.btn('Download', { icon: 'download', small: true, onClick: () => saveBlob(blob, name) }));
        list.append(row);
        return row;
      },
      reveal() { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); },
    };
  },
  drop(o) {
    const input = h('input', { type: 'file', accept: o.accept, multiple: !!o.multiple, hidden: true, id: pid('file') });
    const z = h('div', { class: 'dz' + (o.compact ? ' compact' : ''), tabindex: '0', role: 'button', 'aria-label': o.title || 'Choose files' },
      h('div', { class: 'dz-ico' }, ic('upload', o.compact ? 22 : 30)),
      h('div', { class: 'dz-t' }, IS_TOUCH ? (o.title ? o.title.replace(/^Drop /, 'Choose ') : (o.multiple ? 'Tap to choose files' : 'Tap to choose a file')) : (o.title || (o.multiple ? 'Drop files here' : 'Drop a file here'))),
      h('div', { class: 'dz-s' }, IS_TOUCH ? ['From your ', h('span', { class: 'link' }, 'files, photos or camera')] : ['or ', h('span', { class: 'link' }, o.multiple ? 'choose files' : 'choose a file'), ' · paste works too']),
      o.hint && h('div', { class: 'dz-h' }, o.hint),
      o.sample && h('button', { type: 'button', class: 'btn btn-ghost btn-sm dz-sample', onclick: async e => { e.stopPropagation(); const b = e.currentTarget; b.classList.add('busy'); try { o.onFiles([].concat(await o.sample())); } catch (err) { toast(errMsg(err), 'bad'); } finally { b.classList.remove('busy'); } } }, ic('sparkle', 16), h('span', null, 'Try with a sample file')),
      input);
    z.addEventListener('click', () => input.click());
    z.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => { if (input.files.length) o.onFiles([...input.files]); input.value = ''; });
    z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('over'); });
    z.addEventListener('dragleave', e => { if (!z.contains(e.relatedTarget)) z.classList.remove('over'); });
    z.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); z.classList.remove('over'); const f = [...(e.dataTransfer.files || [])]; if (f.length) o.onFiles(f); });
    z.pick = () => input.click();
    return z;
  },
};

function acceptMatch(file, accept) {
  if (!accept || accept === '*') return true;
  const name = file.name.toLowerCase(), type = (file.type || '').toLowerCase();
  return accept.split(',').map(s => s.trim().toLowerCase()).some(a => {
    if (!a) return false;
    if (a.startsWith('.')) return name.endsWith(a);
    if (a.endsWith('/*')) return type.startsWith(a.slice(0, -1));
    return type === a;
  });
}
function acceptLabel(accept) {
  const parts = accept.split(',').map(a => a.trim());
  const wild = { 'image/*': ['JPG', 'PNG', 'WEBP', 'GIF'], 'audio/*': ['MP3', 'WAV', 'M4A', 'OGG'], 'video/*': ['MP4', 'MOV', 'WEBM'] };
  const list = parts.flatMap(a => wild[a] || (a.startsWith('.') ? [a.slice(1).toUpperCase()] : [])).filter((v, i, s) => s.indexOf(v) === i);
  return list.length > 7 ? list.slice(0, 7).join(', ') + ' and more' : list.join(', ');
}

/* File tool scaffold: drop → list → options → run → results. */
UI.fileTool = function (root, T, cfg) {
  let files = [];
  const accept = cfg.accept || '*';
  const dz = UI.drop({ accept, multiple: cfg.multiple, title: cfg.dropTitle, hint: cfg.hint || (accept !== '*' ? 'Accepts ' + acceptLabel(accept) : null), sample: cfg.sample, onFiles: add });
  const list = h('ul', { class: 'flist' });
  const countEl = h('span', { class: 'cap' });
  const moreBtn = UI.btn(cfg.multiple ? 'Add files' : 'Replace', { kind: 'ghost', small: true, icon: cfg.multiple ? 'plus' : 'swap', onClick: () => dz.pick() });
  const clearBtn = UI.btn('Clear', { kind: 'ghost', small: true, icon: 'x', onClick: reset });
  const opts = h('div', { class: 'opts' });
  const prog = UI.progress();
  const res = UI.results(cfg.zipName || (T.tool.id + '.zip'));
  const api = { get files() { return files; }, set files(v) { files = v; renderList(); }, T, res, prog, opts, add, reset, run: () => runBtn.click() };
  const extra = h('div', { class: 'stack' });
  const getOpts = cfg.options ? cfg.options(opts, api) : () => ({});
  const runBtn = UI.btn(cfg.action || 'Start', { icon: cfg.actionIcon || 'bolt', block: true, onClick: run });
  const side = h('aside', { class: 'bench-side' }, opts, cfg.note && h('p', { class: 'hint' }, cfg.note), h('div', { class: 'dock' }, prog.el, runBtn));
  const work = h('div', { class: 'bench ft', hidden: true },
    h('div', { class: 'bench-main' }, h('div', { class: 'flist-head' }, countEl, h('div', { class: 'row' }, moreBtn, clearBtn)), list, extra, res.el),
    side);
  if (cfg.main) cfg.main(extra, api);
  work.addEventListener('dragover', e => e.preventDefault());
  work.addEventListener('drop', e => { e.preventDefault(); const f = [...(e.dataTransfer.files || [])]; if (f.length) add(f); });
  root.append(dz, work);
  T.acceptDrop = add;

  function add(incoming) {
    const ok = incoming.filter(f => acceptMatch(f, accept));
    if (ok.length < incoming.length) toast(ok.length ? `Skipped ${incoming.length - ok.length} file(s) this tool can't read.` : `This tool accepts ${acceptLabel(accept) || 'other files'}.`, 'warn');
    if (!ok.length) return;
    files = cfg.multiple ? files.concat(ok) : [ok[0]];
    res.clear(); prog.hide();
    renderList();
  }
  function reset() { files = []; res.clear(); prog.hide(); renderList(); }
  function renderList() {
    dz.hidden = files.length > 0; work.hidden = files.length === 0;
    const total = files.reduce((a, f) => a + f.size, 0);
    countEl.textContent = `${files.length} file${files.length === 1 ? '' : 's'} · ${fmtBytes(total)}`;
    list.textContent = '';
    files.forEach((f, i) => list.append(fileItem(f, i)));
    cfg.onFiles && cfg.onFiles(files, api);
  }
  let dragFrom = -1;
  function fileItem(f, i) {
    const thumb = h('div', { class: 'fthumb' }, (extOf(f.name) || '?').toUpperCase().slice(0, 4));
    if (/^image\/(png|jpe?g|webp|gif|svg\+xml|bmp|avif)$/.test(f.type)) { thumb.textContent = ''; thumb.classList.add('checker'); thumb.append(h('img', { src: objURL(f), alt: '', loading: 'lazy' })); }
    else if (f.type === 'application/pdf' || extOf(f.name) === 'pdf') pdfThumb(f, thumb);
    const li = h('li', { class: 'fi', css: `animation-delay:${Math.min(i, 10) * 30}ms` },
      cfg.sortable && h('span', { class: 'grip', title: 'Drag to reorder' }, ic('grip', 16)),
      thumb,
      h('div', { class: 'fmeta' }, h('div', { class: 'fname', title: f.name }, f.name), h('div', { class: 'fsize' }, fmtBytes(f.size), f._info ? ' · ' + f._info : '')),
      cfg.sortable && files.length > 1 && h('div', { class: 'fmove' }, UI.iconBtn('up', 'Move up', () => move(i, i - 1)), UI.iconBtn('down', 'Move down', () => move(i, i + 1))),
      UI.iconBtn('x', 'Remove ' + f.name, () => { files.splice(i, 1); renderList(); }));
    if (cfg.sortable) {
      li.draggable = true;
      li.addEventListener('dragstart', e => { dragFrom = i; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
      li.addEventListener('dragend', () => { li.classList.remove('dragging'); $$('.drop-target', list).forEach(x => x.classList.remove('drop-target')); });
      li.addEventListener('dragover', e => { if (dragFrom < 0) return; e.preventDefault(); e.stopPropagation(); li.classList.add('drop-target'); });
      li.addEventListener('dragleave', () => li.classList.remove('drop-target'));
      li.addEventListener('drop', e => { if (dragFrom < 0) return; e.preventDefault(); e.stopPropagation(); move(dragFrom, i); dragFrom = -1; });
    }
    return li;
  }
  function move(a, b) { if (b < 0 || b >= files.length) return; const [x] = files.splice(a, 1); files.splice(b, 0, x); renderList(); }
  async function run() {
    if (files.length < (cfg.min || 1)) { toast(cfg.minMsg || `Add at least ${cfg.min || 1} file${(cfg.min || 1) > 1 ? 's' : ''} first.`, 'warn'); return; }
    res.clear(); prog.set(0, 'Starting…');
    const t0 = performance.now();
    try {
      await cfg.run({ files, opts: getOpts(), progress: (f, t) => prog.set(f, t), out: res, api });
      prog.done(`Done in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
      if (!res.el.hidden) res.reveal();
    } catch (e) { console.error(e); prog.fail(errMsg(e)); toast(errMsg(e), 'bad', 6000); }
  }
  if (T.pending && T.pending.length) { const p = T.pending; T.pending = null; add(p); }
  return api;
};

/* Text input/output scaffold. */
UI.io = function (root, T, cfg) {
  const inp = UI.textarea('in', { value: cfg.sample || '', rows: cfg.rows || 12, mono: cfg.mono, placeholder: cfg.placeholder || 'Paste or type here…', spell: cfg.spell });
  const out = cfg.htmlOut ? h('div', { class: 'outbox', id: pid('out') }) : UI.textarea('out', { rows: cfg.rows || 12, mono: cfg.mono !== false, readonly: true });
  const opts = h('div', { class: 'row', css: 'gap:12px' });
  const getOpts = cfg.options ? cfg.options(opts, () => update()) : () => ({});
  const err = h('div', { class: 'err-box', hidden: true });
  const loadBtn = cfg.fileAccept && UI.btn('Open file', { kind: 'ghost', small: true, icon: 'upload', onClick: () => fileIn.click() });
  const fileIn = cfg.fileAccept && h('input', { type: 'file', accept: cfg.fileAccept, hidden: true, onchange: async () => { const f = fileIn.files[0]; if (f) await loadFile(f); fileIn.value = ''; } });
  async function loadFile(f) { inp.value = await f.text(); update(); toast('Loaded ' + f.name, 'ok', 2000); }
  let last = '';
  const outText = () => cfg.htmlOut ? (out._text || out.textContent) : out.value;
  const actions = h('div', { class: 'row' },
    UI.copyBtn(outText),
    cfg.outName && UI.btn('Download', { kind: 'ghost', small: true, icon: 'download', onClick: () => saveText(outText(), typeof cfg.outName === 'function' ? cfg.outName(getOpts()) : cfg.outName, cfg.outType) }),
    cfg.swap && UI.btn('Use output as input', { kind: 'ghost', small: true, icon: 'swap', onClick: () => { inp.value = outText(); cfg.onSwap && cfg.onSwap(); update(); } }));
  const status = h('span', { class: 'hint', css: 'margin-left:auto' });
  async function update() {
    try {
      const r = await cfg.compute(inp.value, getOpts());
      err.hidden = true;
      if (r && typeof r === 'object' && 'html' in r) { out.innerHTML = r.html; out._text = r.text; last = r.text; }
      else if (cfg.htmlOut) { out.textContent = r; out._text = r; last = r; }
      else { out.value = r == null ? '' : r; last = r; }
      if (cfg.status) status.textContent = cfg.status(inp.value, last, getOpts());
    } catch (e) { err.hidden = false; err.textContent = errMsg(e); }
  }
  let to; inp.addEventListener('input', () => { clearTimeout(to); to = setTimeout(update, cfg.debounce || 120); });
  opts.addEventListener('input', () => { clearTimeout(to); to = setTimeout(update, 60); });
  opts.addEventListener('change', () => { clearTimeout(to); to = setTimeout(update, 30); });
  root.append(
    cfg.options && h('div', { class: 'panel', css: 'margin-bottom:14px' }, opts),
    h('div', { class: 'split' },
      UI.panel(h('span', null, cfg.inLabel || 'Input'), h('div', { class: 'stack' }, inp, h('div', { class: 'row' }, loadBtn, fileIn, UI.btn('Clear', { kind: 'ghost', small: true, icon: 'x', onClick: () => { inp.value = ''; update(); inp.focus(); } }), status))),
      UI.panel(h('span', null, cfg.outLabel || 'Output'), h('div', { class: 'stack' }, out, err, actions))));
  T.acceptDrop = files => files[0] && loadFile(files[0]);
  if (T.pending && T.pending[0]) { const p = T.pending[0]; T.pending = null; loadFile(p); } else update();
  return { inp, out, update };
};

/* ── PDF helpers ─────────────────────────────────── */
const pdfPasswords = new WeakMap();
function askPassword(name, wrong) {
  return new Promise((resolve, reject) => {
    const inp = h('input', { type: 'password', class: 'inp', id: 'app-pdfpass', autocomplete: 'off', placeholder: 'Password', 'aria-label': 'PDF password' });
    const done = (v, err) => { bg.remove(); err ? reject(err) : resolve(v); };
    const bg = h('div', { class: 'palette-bg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'PDF password' },
      h('form', { class: 'palette modal', onsubmit: e => { e.preventDefault(); done(inp.value); } },
        h('div', { class: 'row', css: 'gap:12px;flex-wrap:nowrap' }, h('span', { class: 'ico', css: '--cat:var(--c-pdf);width:40px;height:40px' }, ic('lock', 20)), h('div', { css: 'min-width:0' }, h('b', null, 'Password needed'), h('div', { class: 'hint', css: 'word-break:break-word' }, `${name} is protected. Enter its password to open it here.`))),
        wrong && h('div', { class: 'err-box' }, 'That password didn\'t work. Try again.'), inp,
        h('div', { class: 'row end' }, h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => done(null, new Error('Cancelled: this PDF needs its password to open.')) }, 'Cancel'), h('button', { type: 'submit', class: 'btn btn-primary' }, 'Open'))));
    document.body.append(bg); setTimeout(() => inp.focus(), 40);
  });
}
async function pdfjsDoc(fileOrBytes, o = {}) {
  const pdfjs = await lib('pdfjs');
  const isFile = fileOrBytes instanceof Blob;
  const buf = isFile ? await fileOrBytes.arrayBuffer() : fileOrBytes;
  let password = isFile ? pdfPasswords.get(fileOrBytes) : o.password;
  for (let tries = 0; ; tries++) {
    const data = buf instanceof ArrayBuffer ? new Uint8Array(buf.slice(0)) : new Uint8Array(buf).slice();
    try { return await pdfjs.getDocument({ data, password, isEvalSupported: false }).promise; }
    catch (e) {
      if (!(e && e.name === 'PasswordException') || o.silent) throw e;
      password = await askPassword((isFile && fileOrBytes.name) || 'This PDF', tries > 0);
      if (isFile) pdfPasswords.set(fileOrBytes, password);
    }
  }
}
async function renderPage(pdf, n, scale, opts = {}) {
  const page = await pdf.getPage(n);
  const vp = page.getViewport({ scale, rotation: ((page.rotate || 0) + (opts.rotate || 0)) % 360 });
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height));
  const ctx = c.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp, intent: opts.intent || 'display' }).promise;
  page.cleanup();
  return c;
}
const thumbCache = new WeakMap();
async function pdfThumb(file, box, keepMeta) {
  try {
    let c = thumbCache.get(file);
    if (!c) { const pdf = await pdfjsDoc(file, { silent: true }); file._info = pdf.numPages + (pdf.numPages === 1 ? ' page' : ' pages'); c = await renderPage(pdf, 1, 0.25); pdf.destroy(); thumbCache.set(file, c); const sz = !keepMeta && box.parentNode && box.parentNode.querySelector('.fsize'); if (sz) sz.textContent = fmtBytes(file.size) + ' · ' + file._info; }
    const cl = document.createElement('canvas'); cl.width = c.width; cl.height = c.height; cl.getContext('2d').drawImage(c, 0, 0);
    box.textContent = ''; box.append(cl);
  } catch (e) { if (e && e.name === 'PasswordException') { box.textContent = ''; box.append(ic('lock', 18)); const sz = box.parentNode && box.parentNode.querySelector('.fsize'); if (sz) sz.textContent = fmtBytes(file.size) + ' · password-protected'; } }
}
async function pdfLibLoad(file) {
  const { PDFDocument } = await lib('pdflib');
  const bytes = file instanceof Blob ? await file.arrayBuffer() : file;
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  return doc.context.trailerInfo.Encrypt ? unlockPdfDoc(bytes, file) : doc;
}
function pdfBlob(bytes) { return new Blob([bytes], { type: 'application/pdf' }); }
/* "1-3, 5, 8-" → zero-based indices */
function parseRanges(str, total) {
  const out = [];
  for (let part of String(str).split(',')) {
    part = part.trim(); if (!part) continue;
    const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
    if (m) { let a = m[1] ? +m[1] : 1, b = m[2] ? +m[2] : total; if (a > b) [a, b] = [b, a]; for (let i = a; i <= b; i++) if (i >= 1 && i <= total) out.push(i - 1); }
    else if (/^\d+$/.test(part)) { const i = +part; if (i >= 1 && i <= total) out.push(i - 1); }
    else throw new Error(`"${part}" isn't a page or range. Use forms like 1-3, 5, 8-.`);
  }
  return out;
}

/* ── Image helpers ───────────────────────────────── */
const isHeic = f => /image\/hei[cf]/i.test(f.type) || /\.(heic|heif)$/i.test(f.name);
const isTiff = f => /image\/tiff/i.test(f.type) || /\.tiff?$/i.test(f.name || '');
async function tiffToPng(file) {
  const U = await lib('utif'); const buf = await file.arrayBuffer(); const ifds = U.decode(buf);
  const page = ifds.find(i => i.width) || ifds[0]; U.decodeImage(buf, page);
  const rgba = U.toRGBA8(page), c = makeCanvas(page.width, page.height);
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.length), page.width, page.height), 0, 0);
  return toBlob(c, 'image/png');
}
async function loadImg(file) {
  let blob = file;
  if (isTiff(file)) blob = await tiffToPng(file);
  else if (isHeic(file)) { const heic2any = await lib('heic'); const r = await heic2any({ blob: file, toType: 'image/png' }); blob = Array.isArray(r) ? r[0] : r; }
  const url = objURL(blob);
  const img = new Image(); img.decoding = 'async'; img.src = url;
  try { await img.decode(); } catch { throw new Error(`Couldn't read ${file.name || 'that image'}. It may be damaged or in a format this browser can't open.`); }
  if (!img.naturalWidth) { img.width = img.width || 1024; }
  return img;
}
function natSize(img) { return { w: img.naturalWidth || img.width || 1024, h: img.naturalHeight || img.height || 1024 }; }
function imgSize(img) { const n = natSize(img), k = Math.min(1, Math.sqrt(MAX_PX / (n.w * n.h))); return k < 1 ? { w: Math.floor(n.w * k), h: Math.floor(n.h * k) } : n; }
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function drawToCanvas(src, w, h, bg) {
  const c = makeCanvas(w, h); const ctx = c.getContext('2d');
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
/* Step-down resize keeps downscales sharp */
function resizeCanvas(src, w, h, bg) {
  let cur = src, cw = src.naturalWidth || src.width, ch = src.naturalHeight || src.height;
  while (cw / 2 > w && ch / 2 > h) { cw = Math.round(cw / 2); ch = Math.round(ch / 2); cur = drawToCanvas(cur, cw, ch); }
  return drawToCanvas(cur, w, h, bg);
}
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', bmp: 'image/bmp', ico: 'image/x-icon', gif: 'image/gif', avif: 'image/avif', tif: 'image/tiff', tiff: 'image/tiff' };
function toBlob(canvas, type, q) { return new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('This browser could not encode that format.')), type, q)); }
async function encodeCanvas(canvas, fmt, q = 0.9) {
  fmt = fmt === 'jpeg' ? 'jpg' : fmt;
  if (fmt === 'bmp') return Enc.bmp(canvas);
  if (fmt === 'tiff' || fmt === 'tif') return Enc.tiff(canvas);
  if (fmt === 'ico') { const s = Math.min(256, Math.max(canvas.width, canvas.height)); return Enc.ico([fitSquare(canvas, s)]); }
  if (fmt === 'gif') { const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height); return Enc.gif([{ data: d.data, delay: 0 }], canvas.width, canvas.height); }
  if (fmt === 'jpg') { const c = makeCanvas(canvas.width, canvas.height); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0); canvas = c; }
  const b = await toBlob(canvas, MIME[fmt], q);
  if (b.type !== MIME[fmt] && !encodeCanvas.warned) { encodeCanvas.warned = true; toast(`This browser can't write ${fmt.toUpperCase()}, so PNG was used.`, 'warn'); }
  return b;
}
function fitSquare(src, s) {
  const c = makeCanvas(s, s); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  const w = src.width, hh = src.height, k = Math.min(s / w, s / hh);
  x.drawImage(src, (s - w * k) / 2, (s - hh * k) / 2, w * k, hh * k);
  return c;
}

/* ── Encoders ────────────────────────────────────── */
const Enc = {
  async tiff(canvas) { const U = await lib('utif'); const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data; return new Blob([U.encodeImage(d.buffer.slice(0), canvas.width, canvas.height)], { type: 'image/tiff' }); },
  bmp(canvas) {
    const w = canvas.width, hgt = canvas.height;
    const d = canvas.getContext('2d').getImageData(0, 0, w, hgt).data;
    const row = (w * 3 + 3) & ~3, size = 54 + row * hgt;
    const buf = new ArrayBuffer(size), v = new DataView(buf), u = new Uint8Array(buf);
    u[0] = 66; u[1] = 77; v.setUint32(2, size, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true);
    v.setInt32(18, w, true); v.setInt32(22, hgt, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true);
    v.setUint32(34, row * hgt, true); v.setInt32(38, 2835, true); v.setInt32(42, 2835, true);
    for (let y = 0; y < hgt; y++) {
      let o = 54 + (hgt - 1 - y) * row;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, a = d[i + 3] / 255, ia = 255 * (1 - a);
        u[o++] = d[i + 2] * a + ia; u[o++] = d[i + 1] * a + ia; u[o++] = d[i] * a + ia;
      }
    }
    return new Blob([buf], { type: 'image/bmp' });
  },
  async ico(canvases) {
    const pngs = await Promise.all(canvases.map(c => toBlob(c, 'image/png').then(b => b.arrayBuffer())));
    const n = pngs.length, head = 6 + 16 * n;
    const total = head + pngs.reduce((a, p) => a + p.byteLength, 0);
    const buf = new ArrayBuffer(total), v = new DataView(buf);
    v.setUint16(0, 0, true); v.setUint16(2, 1, true); v.setUint16(4, n, true);
    let off = head;
    pngs.forEach((p, i) => {
      const c = canvases[i], e = 6 + 16 * i;
      v.setUint8(e, c.width >= 256 ? 0 : c.width); v.setUint8(e + 1, c.height >= 256 ? 0 : c.height);
      v.setUint16(e + 4, 1, true); v.setUint16(e + 6, 32, true); v.setUint32(e + 8, p.byteLength, true); v.setUint32(e + 12, off, true);
      new Uint8Array(buf, off, p.byteLength).set(new Uint8Array(p)); off += p.byteLength;
    });
    return new Blob([buf], { type: 'image/x-icon' });
  },
  wav(ab, bits = 16) {
    const ch = ab.numberOfChannels, sr = ab.sampleRate, len = ab.length, bps = bits / 8;
    const buf = new ArrayBuffer(44 + len * ch * bps), v = new DataView(buf);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + len * ch * bps, true); ws(8, 'WAVE'); ws(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, sr, true);
    v.setUint32(28, sr * ch * bps, true); v.setUint16(32, ch * bps, true); v.setUint16(34, bits, true);
    ws(36, 'data'); v.setUint32(40, len * ch * bps, true);
    const chans = []; for (let c = 0; c < ch; c++) chans.push(ab.getChannelData(c));
    let o = 44;
    for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) {
      const s = clamp(chans[c][i], -1, 1);
      if (bits === 16) { v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
      else { v.setUint8(o, (s * 127 + 128) | 0); o += 1; }
    }
    return new Blob([buf], { type: 'audio/wav' });
  },
  async mp3(ab, kbps = 192, onP) {
    const lamejs = await lib('lame');
    const ch = Math.min(2, ab.numberOfChannels);
    const enc = new lamejs.Mp3Encoder(ch, ab.sampleRate, kbps);
    const toI16 = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const s = clamp(f[i], -1, 1); o[i] = s < 0 ? s * 0x8000 : s * 0x7fff; } return o; };
    const L = toI16(ab.getChannelData(0)), R = ch > 1 ? toI16(ab.getChannelData(1)) : null;
    const out = [], block = 1152 * 32;
    for (let i = 0, k = 0; i < L.length; i += block, k++) {
      const d = R ? enc.encodeBuffer(L.subarray(i, i + block), R.subarray(i, i + block)) : enc.encodeBuffer(L.subarray(i, i + block));
      if (d.length) out.push(new Uint8Array(d));
      if (k % 8 === 0) { onP && onP(i / L.length); await tick(); }
    }
    const e = enc.flush(); if (e.length) out.push(new Uint8Array(e));
    return new Blob(out, { type: 'audio/mpeg' });
  },
  /* Animated GIF: median-cut global palette + LZW. frames: [{data: RGBA, delay: ms}] */
  async gif(frames, w, hgt, o = {}) {
    const onP = o.onProgress;
    // sample pixels across frames
    const samples = []; let hasAlpha = false;
    const stride = Math.max(1, Math.floor(frames.length * w * hgt / 60000));
    let k = 0;
    for (const f of frames) for (let i = 0; i < f.data.length; i += 4) {
      if (f.data[i + 3] < 128) { hasAlpha = true; continue; }
      if ((k++ % stride) === 0) samples.push((f.data[i] << 16) | (f.data[i + 1] << 8) | f.data[i + 2]);
    }
    const pal = medianCut(samples, hasAlpha ? 255 : 256);
    while (pal.length < 256) pal.push([0, 0, 0]);
    const trans = hasAlpha ? 255 : -1;
    const cache = new Int16Array(32768).fill(-1);
    const nearest = (r, g, b) => {
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let c = cache[key]; if (c >= 0) return c;
      let best = 0, bd = 1e9; const lim = hasAlpha ? 255 : 256;
      for (let i = 0; i < lim; i++) { const p = pal[i], dr = p[0] - r, dg = p[1] - g, db = p[2] - b, d = dr * dr * 2 + dg * dg * 4 + db * db * 3; if (d < bd) { bd = d; best = i; } }
      cache[key] = best; return best;
    };
    const bw = new ByteW();
    bw.str('GIF89a'); bw.u16(w); bw.u16(hgt); bw.u8(0xF7); bw.u8(0); bw.u8(0);
    for (let i = 0; i < 256; i++) { bw.u8(pal[i][0]); bw.u8(pal[i][1]); bw.u8(pal[i][2]); }
    if (frames.length > 1) { bw.u8(0x21); bw.u8(0xFF); bw.u8(11); bw.str('NETSCAPE2.0'); bw.u8(3); bw.u8(1); bw.u16(o.loop == null ? 0 : o.loop); bw.u8(0); }
    const idx = new Uint8Array(w * hgt);
    for (let fi = 0; fi < frames.length; fi++) {
      const d = frames[fi].data;
      if (o.dither) fsDither(d, w, hgt, pal, nearest, trans, idx);
      else for (let i = 0, p = 0; p < idx.length; i += 4, p++) idx[p] = (trans >= 0 && d[i + 3] < 128) ? trans : nearest(d[i], d[i + 1], d[i + 2]);
      bw.u8(0x21); bw.u8(0xF9); bw.u8(4); bw.u8(((trans >= 0 ? 2 : 1) << 2) | (trans >= 0 ? 1 : 0)); bw.u16(Math.round((frames[fi].delay || 0) / 10)); bw.u8(trans >= 0 ? trans : 0); bw.u8(0);
      bw.u8(0x2C); bw.u16(0); bw.u16(0); bw.u16(w); bw.u16(hgt); bw.u8(0);
      lzwEncode(idx, 8, bw);
      onP && onP((fi + 1) / frames.length);
      if (fi % 3 === 0) await tick();
    }
    bw.u8(0x3B);
    return new Blob([bw.bytes()], { type: 'image/gif' });
  },
};
/* Floyd–Steinberg error diffusion onto a fixed palette (softens GIF banding). */
function fsDither(d, w, hgt, pal, nearest, trans, out, K = .75) {
  let cur = new Float32Array((w + 2) * 3), nxt = new Float32Array((w + 2) * 3);
  for (let y = 0; y < hgt; y++) {
    nxt.fill(0);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, p = y * w + x, e = (x + 1) * 3;
      if (trans >= 0 && d[i + 3] < 128) { out[p] = trans; continue; }
      const r = clamp(d[i] + cur[e], 0, 255) | 0, g = clamp(d[i + 1] + cur[e + 1], 0, 255) | 0, b = clamp(d[i + 2] + cur[e + 2], 0, 255) | 0;
      const ci = nearest(r, g, b); out[p] = ci; const q = pal[ci];
      const er = (r - q[0]) * K, eg = (g - q[1]) * K, eb = (b - q[2]) * K;
      cur[e + 3] += er * .4375; cur[e + 4] += eg * .4375; cur[e + 5] += eb * .4375;
      nxt[e - 3] += er * .1875; nxt[e - 2] += eg * .1875; nxt[e - 1] += eb * .1875;
      nxt[e] += er * .3125; nxt[e + 1] += eg * .3125; nxt[e + 2] += eb * .3125;
      nxt[e + 3] += er * .0625; nxt[e + 4] += eg * .0625; nxt[e + 5] += eb * .0625;
    }
    [cur, nxt] = [nxt, cur];
  }
}
class ByteW {
  constructor() { this.buf = new Uint8Array(1 << 16); this.n = 0; }
  grow(k) { if (this.n + k > this.buf.length) { let s = this.buf.length * 2; while (s < this.n + k) s *= 2; const b = new Uint8Array(s); b.set(this.buf); this.buf = b; } }
  u8(x) { this.grow(1); this.buf[this.n++] = x & 255; }
  u16(x) { this.u8(x & 255); this.u8((x >> 8) & 255); }
  str(s) { for (let i = 0; i < s.length; i++) this.u8(s.charCodeAt(i)); }
  arr(a, len) { this.grow(len); this.buf.set(a.subarray(0, len), this.n); this.n += len; }
  bytes() { return this.buf.subarray(0, this.n); }
}
function medianCut(samples, max) {
  if (!samples.length) return [[0, 0, 0]];
  let boxes = [Uint32Array.from(samples)];
  const range = b => { let r0 = 255, r1 = 0, g0 = 255, g1 = 0, b0 = 255, b1 = 0; for (let i = 0; i < b.length; i++) { const c = b[i], r = c >> 16, g = (c >> 8) & 255, bl = c & 255; if (r < r0) r0 = r; if (r > r1) r1 = r; if (g < g0) g0 = g; if (g > g1) g1 = g; if (bl < b0) b0 = bl; if (bl > b1) b1 = bl; } return [r1 - r0, g1 - g0, b1 - b0]; };
  const meta = boxes.map(b => ({ b, r: range(b) }));
  while (meta.length < max) {
    let bi = -1, best = 0;
    for (let i = 0; i < meta.length; i++) { const m = meta[i]; if (m.b.length < 2) continue; const s = Math.max(m.r[0] * 1.0, m.r[1] * 1.2, m.r[2] * 0.9) * Math.sqrt(m.b.length); if (s > best) { best = s; bi = i; } }
    if (bi < 0) break;
    const { b, r } = meta[bi];
    const ch = r[1] * 1.2 >= r[0] && r[1] * 1.2 >= r[2] * .9 ? 8 : r[0] >= r[2] * .9 ? 16 : 0;
    const sorted = Array.from(b).sort((x, y) => ((x >> ch) & 255) - ((y >> ch) & 255));
    const mid = sorted.length >> 1;
    const A = Uint32Array.from(sorted.slice(0, mid)), B = Uint32Array.from(sorted.slice(mid));
    meta.splice(bi, 1, { b: A, r: range(A) }, { b: B, r: range(B) });
  }
  return meta.map(({ b }) => { let r = 0, g = 0, bl = 0; for (let i = 0; i < b.length; i++) { r += b[i] >> 16; g += (b[i] >> 8) & 255; bl += b[i] & 255; } const n = b.length || 1; return [Math.round(r / n), Math.round(g / n), Math.round(bl / n)]; });
}
const LZW_T = new Int32Array(4096 * 256); let lzwGen = 0;
function lzwEncode(idx, minCode, bw) {
  bw.u8(minCode);
  const clear = 1 << minCode, eoi = clear + 1;
  let size = minCode + 1, next = eoi + 1;
  const sub = new Uint8Array(256); let sn = 0, cur = 0, shift = 0;
  const flushSub = () => { if (sn) { bw.u8(sn); bw.arr(sub, sn); sn = 0; } };
  const emit = code => { cur |= code << shift; shift += size; while (shift >= 8) { sub[sn++] = cur & 255; cur >>>= 8; shift -= 8; if (sn === 255) flushSub(); } };
  lzwGen++; if (lzwGen > 500000) { LZW_T.fill(0); lzwGen = 1; }
  let gen = lzwGen;
  emit(clear);
  let prefix = idx[0];
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], key = (prefix << 8) | k;
    const v = LZW_T[key];
    if ((v >>> 12) === gen) { prefix = v & 4095; continue; }
    emit(prefix);
    if (next === 4096) { emit(clear); next = eoi + 1; size = minCode + 1; lzwGen++; gen = lzwGen; }
    else { if (next >= (1 << size)) size++; LZW_T[key] = (gen << 12) | next; next++; }
    prefix = k;
  }
  emit(prefix); emit(eoi);
  if (shift > 0) { sub[sn++] = cur & 255; if (sn === 255) flushSub(); }
  flushSub(); bw.u8(0);
}

/* ── Audio helpers ───────────────────────────────── */
async function decodeAudio(file, sr = 44100) {
  const ab = await file.arrayBuffer();
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new AC(2, 1, sr);
  try { return await ctx.decodeAudioData(ab); }
  catch { throw new Error(`This browser couldn't decode the audio in ${file.name}. Try MP3, WAV, M4A, OGG, MP4 or WebM.`); }
}
function sliceAudio(ab, start, end, { gain = 1, fadeIn = 0, fadeOut = 0, mono = false } = {}) {
  const sr = ab.sampleRate, s0 = Math.max(0, Math.floor(start * sr)), s1 = Math.min(ab.length, Math.floor(end * sr));
  const len = Math.max(1, s1 - s0), ch = mono ? 1 : ab.numberOfChannels;
  const out = new AudioBuffer({ length: len, numberOfChannels: ch, sampleRate: sr });
  const fi = fadeIn * sr, fo = fadeOut * sr;
  for (let c = 0; c < ch; c++) {
    const dst = out.getChannelData(c);
    const srcs = mono ? Array.from({ length: ab.numberOfChannels }, (_, j) => ab.getChannelData(j)) : [ab.getChannelData(c)];
    for (let i = 0; i < len; i++) {
      let s = 0; for (const src of srcs) s += src[s0 + i]; s /= srcs.length;
      let g = gain; if (fi && i < fi) g *= i / fi; if (fo && i > len - fo) g *= (len - i) / fo;
      dst[i] = s * g;
    }
  }
  return out;
}
function drawWave(canvas, ab, sel) {
  const dpr = window.devicePixelRatio || 1, w = canvas.clientWidth * dpr, hh = canvas.clientHeight * dpr;
  canvas.width = w; canvas.height = hh;
  const x = canvas.getContext('2d'); const st = getComputedStyle(document.documentElement); const cs = { getPropertyValue: k => st.getPropertyValue(k).trim() };
  const d = ab.getChannelData(0), step = Math.max(1, Math.floor(d.length / w)), mid = hh / 2;
  if (sel) { x.fillStyle = cs.getPropertyValue('--accent-soft'); x.fillRect(sel[0] * w, 0, (sel[1] - sel[0]) * w, hh); }
  x.fillStyle = cs.getPropertyValue('--c-media');
  for (let i = 0; i < w; i++) {
    let mn = 1, mx = -1; const o = i * step;
    for (let j = 0; j < step; j += Math.ceil(step / 64)) { const v = d[o + j] || 0; if (v < mn) mn = v; if (v > mx) mx = v; }
    const inSel = !sel || (i / w >= sel[0] && i / w <= sel[1]);
    x.globalAlpha = inSel ? 1 : .3;
    x.fillRect(i, mid + mn * mid * .92, 1, Math.max(1, (mx - mn) * mid * .92));
  }
  x.globalAlpha = 1;
  if (sel) { x.fillStyle = cs.getPropertyValue('--accent-line'); x.fillRect(sel[0] * w - dpr, 0, 2 * dpr, hh); x.fillRect(sel[1] * w - dpr, 0, 2 * dpr, hh); }
}

/* ── CSV ─────────────────────────────────────────── */
function detectDelim(text) {
  const line = text.split(/\r?\n/).slice(0, 5).join('\n');
  let best = ',', n = -1;
  for (const d of [',', ';', '\t', '|']) { const c = line.split(d).length; if (c > n) { n = c; best = d; } }
  return best;
}
function parseCSV(text, delim) {
  delim = delim || detectDelim(text);
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && f === '') q = true;
    else if (c === delim) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.length > 1 || r[0] !== '');
}
function toCSV(rows, delim = ',') {
  return rows.map(r => r.map(v => { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) || v.includes(delim) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(delim)).join('\n');
}
function flatten(obj, pre = '', out = {}) {
  if (obj === null || typeof obj !== 'object') { out[pre || 'value'] = obj; return out; }
  if (Array.isArray(obj) && obj.every(x => x === null || typeof x !== 'object')) { out[pre || 'value'] = obj.join('; '); return out; }
  for (const k of Object.keys(obj)) { const key = pre ? pre + '.' + k : k; const v = obj[k]; if (v !== null && typeof v === 'object') flatten(v, key, out); else out[key] = v; }
  return out;
}
function autoType(v) { if (v === '') return ''; if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(v) && !/^0\d/.test(v)) return Number(v); if (v === 'true') return true; if (v === 'false') return false; if (v === 'null') return null; return v; }

/* ── Indian scripts: real, selectable text in generated PDFs ── */
const SCRIPTS = [
  { id: 'deva', re: /[ऀ-ॿ꣠-ꣿ₹]/, pkg: 'devanagari', file: 'NotoSansDevanagari' },
  { id: 'beng', re: /[ঀ-৿]/, pkg: 'bengali', file: 'NotoSansBengali' },
  { id: 'guru', re: /[਀-੿]/, pkg: 'gurmukhi', file: 'NotoSansGurmukhi' },
  { id: 'gujr', re: /[઀-૿]/, pkg: 'gujarati', file: 'NotoSansGujarati' },
  { id: 'orya', re: /[଀-୿]/, pkg: 'oriya', file: 'NotoSansOriya' },
  { id: 'taml', re: /[஀-௿]/, pkg: 'tamil', file: 'NotoSansTamil' },
  { id: 'telu', re: /[ఀ-౿]/, pkg: 'telugu', file: 'NotoSansTelugu' },
  { id: 'knda', re: /[ಀ-೿]/, pkg: 'kannada', file: 'NotoSansKannada' },
  { id: 'mlym', re: /[ഀ-ൿ]/, pkg: 'malayalam', file: 'NotoSansMalayalam' },
];
const scriptOf = ch => SCRIPTS.find(s => s.re.test(ch)) || null;
const hasIndic = t => SCRIPTS.some(s => s.re.test(t));
const indicFontCache = {};
function indicFontBytes(sc, bold) {
  const w = bold ? '700Bold' : '400Regular', k = sc.id + w;
  return indicFontCache[k] || (indicFontCache[k] = fetch(`${JSD}@expo-google-fonts/noto-sans-${sc.pkg}@0.4.1/${w}/${sc.file}_${w}.ttf`)
    .then(r => { if (!r.ok) throw new Error(); return r.arrayBuffer(); })
    .catch(() => { delete indicFontCache[k]; throw new Error('Couldn\'t download the font for this language. Check your internet connection.'); }));
}
/* Text helper for pdf-lib: splits text into runs (Latin → standard font, Indian scripts → Noto), measures and draws. */
async function pdfTextKit(doc, family = 'sans') {
  const PL = await lib('pdflib');
  const STD = { sans: ['Helvetica', 'HelveticaBold'], serif: ['TimesRoman', 'TimesRomanBold'], mono: ['Courier', 'CourierBold'] }[family] || ['Helvetica', 'HelveticaBold'];
  const fonts = { L0: await doc.embedFont(PL.StandardFonts[STD[0]]), L1: await doc.embedFont(PL.StandardFonts[STD[1]]) };
  const winCache = new Map();
  const winAnsi = ch => { let v = winCache.get(ch); if (v === undefined) { try { fonts.L0.encodeText(ch); v = true; } catch { v = false; } winCache.set(ch, v); } return v; };
  const keyOf = ch => { const sc = scriptOf(ch); return sc ? sc.id : winAnsi(ch) ? 'L' : 'X'; };
  async function prepare(text, withBold = true) {
    const ids = new Set(); for (const ch of text) { const k = keyOf(ch); if (k !== 'L') ids.add(k === 'X' ? 'deva' : k); }
    if (!ids.size) return;
    await lib('fontkit'); if (!doc.__fk) { doc.registerFontkit(fontkit); doc.__fk = true; }
    for (const id of ids) { const sc = SCRIPTS.find(s => s.id === id); for (const b of withBold ? [0, 1] : [0]) if (!fonts[id + b]) fonts[id + b] = await doc.embedFont(await indicFontBytes(sc, !!b), { subset: true }); }
  }
  const covered = text => { for (const ch of text) if (keyOf(ch) === 'X' && !/\s/.test(ch)) { const f = fonts.deva0; if (!f || !f.embedder.font.hasGlyphForCodePoint(ch.codePointAt(0))) return false; } return true; };
  function runs(text, bold) {
    const out = []; let cur = null; const b = bold ? 1 : 0;
    for (const ch of text) {
      let k = keyOf(ch); if (k === 'X') k = 'deva';
      if (cur && (/\s/.test(ch) || (k === 'L' && cur.k !== 'L' && /[\d.,:;!?()'"\-–—/%]/.test(ch) && fonts[cur.k + '0'] && fonts[cur.k + '0'].embedder.font.hasGlyphForCodePoint(ch.codePointAt(0))))) k = cur.k;
      if (cur && cur.k === k) cur.t += ch; else out.push(cur = { k, t: ch });
    }
    for (const r of out) r.font = r.k === 'L' ? fonts['L' + b] : (fonts[r.k + b] || fonts[r.k + '0']);
    return out;
  }
  const width = (text, size, bold) => runs(text, bold).reduce((w, r) => w + r.font.widthOfTextAtSize(r.t, size), 0);
  function draw(page, text, o) {
    const { x, y, size, bold, color, opacity, rotate = 0 } = o;
    const rs = runs(text, bold), indic = rs.some(r => r.k !== 'L');
    if (indic) page.pushOperators(PL.PDFOperator.of('BDC', [PL.PDFName.of('Span'), doc.context.obj({ ActualText: PL.PDFHexString.fromText(text) })]));
    const rad = rotate * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad); let cx = x, cy = y, total = 0;
    for (const r of rs) { page.drawText(r.t, { x: cx, y: cy, size, font: r.font, color, opacity, rotate: PL.degrees(rotate) }); const w = r.font.widthOfTextAtSize(r.t, size); cx += w * c; cy += w * s; total += w; }
    if (indic) page.pushOperators(PL.PDFOperator.of('EMC', []));
    return total;
  }
  return { prepare, covered, runs, width, draw, fonts };
}
/* Text pulled from PDFs comes out in visual order for Hindi: put ि back after its consonant and drop stray spaces. */
function fixIndicExtraction(t) {
  if (!/[ऀ-ॿ]/.test(t)) return t;
  const C = '[\\u0915-\\u0939\\u0958-\\u095F]\\u093C?';
  return t.replace(/् (?=[क-हक़-य़])/g, '्')
    .replace(/ (?=[ाी-्ँ-ःॢॣ])/g, '')
    .replace(new RegExp(`\\u093F((?:${C}\\u094D)*${C})`, 'g'), '$1ि');
}
async function embedImageAny(doc, src) {
  try {
    let bytes;
    if (typeof src === 'string' && src.startsWith('data:')) bytes = Uint8Array.from(atob(src.slice(src.indexOf(',') + 1)), c => c.charCodeAt(0));
    else bytes = new Uint8Array(await (src instanceof Blob ? src : await (await fetch(src)).blob()).arrayBuffer());
    if (bytes[0] === 0xFF && bytes[1] === 0xD8) return await doc.embedJpg(bytes);
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return await doc.embedPng(bytes);
    const img = await loadImg(new Blob([bytes])); const { w, h } = imgSize(img);
    return await doc.embedPng(await (await toBlob(drawToCanvas(img, w, h), 'image/png')).arrayBuffer());
  } catch { return null; }
}

/* ── Text-to-PDF layout engine ───────────────────── */
/* blocks: [{t:'h1'|'h2'|'h3'|'p'|'li'|'code'|'quote'|'hr'|'pb'|'img'|'table', text, src, rows, head}] */
async function blocksToPdf(blocks, o = {}) {
  const PL = await lib('pdflib');
  const size = { a4: [595.28, 841.89], letter: [612, 792], legal: [612, 1008] }[o.page || 'a4'];
  const [pw, ph] = o.landscape ? [size[1], size[0]] : size;
  const m = (o.margin ?? 20) * 2.835, base = o.fontSize || 11;
  const doc = await PL.PDFDocument.create();
  doc.setCreator('DocStock'); doc.setProducer('DocStock'); if (o.title) doc.setTitle(o.title);
  const all = blocks.map(b => b.text || (b.rows ? b.rows.flat().join(' ') : '')).join('\n');
  let kit = null;
  try { kit = await pdfTextKit(doc, o.font || 'sans'); await kit.prepare(all); if (!kit.covered(all)) kit = null; } catch { kit = null; }
  const style = b => ({ h1: [base * 2, true], h2: [base * 1.55, true], h3: [base * 1.25, true], code: [base * .9, false], quote: [base, false] }[b.t] || [base, false]);
  if (kit) {
    const mono = await doc.embedFont(PL.StandardFonts.Courier);
    const monoOk = t => { try { mono.encodeText(t.replace(/[\n\t]/g, ' ')); return true; } catch { return false; } };
    const ink = PL.rgb(.07, .09, .12), grey = PL.rgb(.35, .35, .35), line = PL.rgb(.75, .77, .8);
    let page = doc.addPage([pw, ph]), y = ph - m;
    const newPage = () => { page = doc.addPage([pw, ph]); y = ph - m; };
    const ensure = hgt => { if (y - hgt < m && y < ph - m) newPage(); };
    for (const b of blocks) {
      if (b.t === 'pb') { newPage(); continue; }
      if (b.t === 'hr') { ensure(18); y -= 8; page.drawLine({ start: { x: m, y }, end: { x: pw - m, y }, thickness: .6, color: line }); y -= 10; continue; }
      if (b.t === 'img') {
        const img = await embedImageAny(doc, b.src); if (!img) continue;
        let w = Math.min(pw - 2 * m, img.width * .75), hh = w * img.height / img.width;
        if (hh > ph - 2 * m) { hh = ph - 2 * m; w = hh * img.width / img.height; }
        ensure(hh + 8); y -= hh; page.drawImage(img, { x: m, y, width: w, height: hh }); y -= 10; continue;
      }
      if (b.t === 'table') {
        const sz = base * .92, pad = 4, cols = Math.max(1, ...b.rows.map(r => r.length)), cw = (pw - 2 * m) / cols;
        b.rows.forEach((row, ri) => {
          const bold = ri === 0 && b.head;
          const cells = Array.from({ length: cols }, (_, ci) => wrapLines(String(row[ci] ?? ''), t => kit.width(t, sz, bold), cw - 2 * pad));
          const rh = Math.max(...cells.map(c => c.length)) * sz * 1.32 + 2 * pad;
          ensure(rh);
          cells.forEach((cl, ci) => {
            const x = m + ci * cw;
            page.drawRectangle({ x, y: y - rh, width: cw, height: rh, borderColor: line, borderWidth: .6, color: bold ? PL.rgb(.95, .96, .97) : undefined });
            cl.forEach((ln, li) => kit.draw(page, ln, { x: x + pad, y: y - pad - (li + 1) * sz * 1.32 + sz * .32, size: sz, bold, color: ink }));
          });
          y -= rh;
        });
        y -= 10; continue;
      }
      const [sz, isB] = style(b), lh = sz * 1.42;
      const indent = b.t === 'li' ? 14 : b.t === 'quote' ? 12 : 0, maxW = pw - 2 * m - indent;
      const useMono = b.t === 'code' && monoOk(b.text || '');
      const measure = useMono ? t => mono.widthOfTextAtSize(t, sz) : t => kit.width(t, sz, isB);
      const lines = wrapLines(b.text || '', measure, maxW);
      if (/^h/.test(b.t)) y -= sz * .5;
      lines.forEach((ln, i) => {
        ensure(lh); y -= lh;
        if (b.t === 'li' && i === 0 && !b.num) kit.draw(page, '•', { x: m + 3, y: y + sz * .25, size: sz, color: ink });
        if (b.t === 'quote') page.drawRectangle({ x: m, y: y - sz * .3, width: 2.5, height: lh, color: line });
        if (useMono) page.drawText(ln, { x: m + indent, y: y + sz * .25, size: sz, font: mono, color: ink });
        else kit.draw(page, ln, { x: m + indent, y: y + sz * .25, size: sz, bold: isB, color: b.t === 'quote' ? grey : ink });
      });
      y -= b.t === 'li' ? sz * .15 : sz * .6;
    }
    return doc.save();
  }
  // Other scripts (Chinese, Arabic…) or offline: lay out on canvas with system fonts and embed pages as images.
  const S = 2.2, cw = Math.round(pw * S), chh = Math.round(ph * S);
  const famCss = { sans: '"Noto Sans Devanagari", system-ui, "Noto Sans", "Segoe UI", sans-serif', serif: 'Georgia, "Noto Serif", serif', mono: 'ui-monospace, Menlo, monospace' }[o.font || 'sans'];
  const pages = []; let c, x, y;
  const newPage = () => { c = makeCanvas(cw, chh); x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cw, chh); x.textBaseline = 'alphabetic'; pages.push(c); y = m * S; };
  newPage();
  for (const b0 of blocks) {
    const b = b0.t === 'table' ? { t: 'p', text: b0.rows.map(r => r.join('   |   ')).join('\n') } : b0;
    if (b.t === 'pb') { newPage(); continue; }
    if (b.t === 'hr') { y += 8 * S; x.fillStyle = '#bbb'; x.fillRect(m * S, y, cw - 2 * m * S, 1.2); y += 10 * S; continue; }
    if (b.t === 'img') { try { const im = await loadImg(typeof b.src === 'string' ? await (await fetch(b.src)).blob() : b.src); const s = imgSize(im); let w = Math.min(cw - 2 * m * S, s.w * .75 * S), hh = w * s.h / s.w; if (y + hh > chh - m * S) newPage(); x.drawImage(im, m * S, y, w, hh); y += hh + 10 * S; } catch { } continue; }
    const [sz, isB] = style(b); const px = sz * S, lh = px * 1.4;
    const font = `${isB ? 700 : 400} ${px}px ${b.t === 'code' ? 'ui-monospace, Menlo, monospace' : famCss}`; x.font = font;
    const indent = (b.t === 'li' ? 14 : b.t === 'quote' ? 12 : 0) * S;
    const lines = wrapLines(b.text || '', t => x.measureText(t).width, cw - 2 * m * S - indent);
    if (/^h/.test(b.t)) y += px * .5;
    for (let i = 0; i < lines.length; i++) {
      if (y + lh > chh - m * S) { newPage(); x.font = font; }
      y += lh; x.fillStyle = b.t === 'quote' ? '#555' : '#12171e';
      if (b.t === 'li' && i === 0 && !b.num) x.fillText('•', m * S + 3 * S, y - px * .25);
      x.fillText(lines[i], m * S + indent, y - px * .25);
    }
    y += b.t === 'li' ? px * .15 : px * .6;
  }
  for (const pc of pages) { const jpg = await (await toBlob(pc, 'image/jpeg', .9)).arrayBuffer(); const img = await doc.embedJpg(jpg); doc.addPage([pw, ph]).drawImage(img, { x: 0, y: 0, width: pw, height: ph }); }
  return doc.save();
}

/* ── OCR (Tesseract) ─────────────────────────────── */
const OCR_LANGS = [['hin', 'हिंदी Hindi'], ['eng', 'English'], ['ben', 'বাংলা Bengali'], ['mar', 'मराठी Marathi'], ['guj', 'ગુજરાતી Gujarati'], ['pan', 'ਪੰਜਾਬੀ Punjabi'], ['tam', 'தமிழ் Tamil'], ['tel', 'తెలుగు Telugu'], ['kan', 'ಕನ್ನಡ Kannada'], ['mal', 'മലയാളം Malayalam'], ['ori', 'ଓଡ଼ିଆ Odia'], ['urd', 'اردو Urdu'], ['nep', 'नेपाली Nepali'], ['san', 'संस्कृतम् Sanskrit']];
let ocrState = null;
async function ocrWorker(langs, onLog) {
  const T = await lib('tesseract'); const key = langs.join('+');
  if (!ocrState || ocrState.key !== key) {
    if (ocrState) { try { await ocrState.w.terminate(); } catch { } ocrState = null; }
    const st = { key, log: onLog };
    try { st.w = await T.createWorker(langs, 1, { logger: m => st.log && st.log(m) }); }
    catch { throw new Error('Couldn\'t download the OCR engine or language data. Check your internet connection and try again.'); }
    ocrState = st;
  }
  ocrState.log = onLog; return ocrState.w;
}
function ocrLogText(m) { return ({ 'loading tesseract core': 'Loading OCR engine', 'initializing tesseract': 'Starting OCR', 'loading language traineddata': 'Downloading language data (first time only)', 'initializing api': 'Starting OCR', 'recognizing text': 'Reading text' })[m.status] || m.status; }
UI.langPicker = function (k, def = ['hin', 'eng']) {
  const sel = new Set(def);
  const wrap = h('div', { class: 'lang-pick', id: pid(k), role: 'group' });
  OCR_LANGS.forEach(([code, label]) => {
    const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(sel.has(code)), onclick: () => { if (sel.has(code)) { if (sel.size > 1) sel.delete(code); } else sel.add(code); b.setAttribute('aria-pressed', String(sel.has(code))); wrap.dispatchEvent(new Event('change', { bubbles: true })); } }, label);
    wrap.append(b);
  });
  Object.defineProperty(wrap, 'value', { get: () => OCR_LANGS.map(l => l[0]).filter(c => sel.has(c)) });
  return wrap;
};
/* Recognise one image (canvas or blob). Returns { text, lines: [{text, bbox}] }. */
async function ocrImage(src, langs, onP) {
  const w = await ocrWorker(langs, m => onP && onP(m));
  const { data } = await w.recognize(src, {}, { text: true, blocks: true });
  const lines = [];
  for (const bl of data.blocks || []) for (const p of bl.paragraphs || []) for (const l of p.lines || []) if (l.text.trim()) lines.push({ text: l.text.replace(/\s+$/, ''), bbox: l.bbox });
  return { text: (data.text || '').replace(/\n{3,}/g, '\n\n').trim(), lines };
}

function wrapLines(text, measure, maxW) {
  const out = [];
  for (const para of String(text).replace(/\t/g, '    ').split('\n')) {
    if (!para) { out.push(''); continue; }
    const words = para.split(/(\s+)/); let line = '';
    for (const w of words) {
      const test = line + w;
      if (measure(test) <= maxW || !line.trim()) {
        if (measure(test) > maxW) { // single long word: hard-break
          let chunk = '';
          for (const ch of test) { if (measure(chunk + ch) > maxW && chunk) { out.push(chunk); chunk = ch; } else chunk += ch; }
          line = chunk;
        } else line = test;
      } else { out.push(line.trimEnd()); line = w.trimStart(); }
    }
    out.push(line.trimEnd());
  }
  return out;
}

/* ── Minimal DOCX writer ─────────────────────────── */
async function makeDocx(paras) {
  const JSZip = await lib('jszip');
  const xe = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const body = paras.map(p => {
    if (p.pb) return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    const rpr = (p.bold || p.size) ? `<w:rPr>${p.bold ? '<w:b/>' : ''}${p.size ? `<w:sz w:val="${Math.round(p.size * 2)}"/>` : ''}</w:rPr>` : '';
    return `<w:p><w:r>${rpr}<w:t xml:space="preserve">${xe(p.text)}</w:t></w:r></w:p>`;
  }).join('');
  const z = new JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

/* ── Sample files (clearly named as samples) ─────── */
const Samples = {
  async pdf(pages = 4, photo = false) {
    const PL = await lib('pdflib');
    const doc = await PL.PDFDocument.create();
    const f = await doc.embedFont(PL.StandardFonts.Helvetica), fb = await doc.embedFont(PL.StandardFonts.HelveticaBold);
    const hues = [[.87, .25, .22], [.05, .6, .54], [.52, .29, .8], [.85, .41, .04], [.11, .42, .82], [.22, .56, .26]];
    const lines = ['Site inspection notes, north warehouse.', 'Racking bays 1-12 checked for load labels and anchor bolts.', 'Two forklift charging points need new floor markings.', 'Fire exit signage replaced on the mezzanine level.', 'Next visit scheduled after the stock count.'];
    for (let i = 0; i < pages; i++) {
      const p = doc.addPage([595.28, 841.89]); const [r, g, b] = hues[i % hues.length];
      p.drawRectangle({ x: 0, y: 760, width: 595.28, height: 82, color: PL.rgb(r, g, b) });
      p.drawText('SAMPLE DOCUMENT', { x: 48, y: 805, size: 11, font: fb, color: PL.rgb(1, 1, 1) });
      p.drawText(`Field report — section ${i + 1}`, { x: 48, y: 778, size: 22, font: fb, color: PL.rgb(1, 1, 1) });
      p.drawText(String(i + 1), { x: 230, y: 330, size: 220, font: fb, color: PL.rgb(r, g, b), opacity: .18 });
      lines.forEach((t, k) => p.drawText(t, { x: 48, y: 700 - k * 24, size: 13, font: f, color: PL.rgb(.15, .17, .2) }));
      p.drawRectangle({ x: 48, y: 420, width: 499, height: 120, borderColor: PL.rgb(.8, .82, .85), borderWidth: 1, color: PL.rgb(.97, .97, .98) });
      p.drawText('Checklist: anchors OK · labels OK · lighting needs review', { x: 62, y: 476, size: 12, font: f, color: PL.rgb(.3, .32, .36) });
      p.drawText(`Page ${i + 1} of ${pages}`, { x: 48, y: 40, size: 10, font: f, color: PL.rgb(.5, .52, .56) });
      if (photo) { const jpg = await doc.embedJpg(await (await toBlob(Samples.landscapeCanvas(1800, 1200, i * 50), 'image/jpeg', .97)).arrayBuffer()); p.drawImage(jpg, { x: 48, y: 70, width: 499, height: 333 }); }
    }
    return new File([await doc.save()], 'sample-field-report.pdf', { type: 'application/pdf' });
  },
  landscapeCanvas(w = 1600, hh = 1067, hue = 0) {
    const c = makeCanvas(w, hh), x = c.getContext('2d');
    const sky = x.createLinearGradient(0, 0, 0, hh * .7);
    sky.addColorStop(0, `hsl(${205 + hue} 70% 62%)`); sky.addColorStop(1, `hsl(${30 + hue} 90% 78%)`);
    x.fillStyle = sky; x.fillRect(0, 0, w, hh);
    x.fillStyle = `hsl(${40 + hue} 100% 88%)`; x.beginPath(); x.arc(w * .7, hh * .38, hh * .09, 0, 7); x.fill();
    const layers = [[`hsl(${220 + hue} 25% 55%)`, .52, .18], [`hsl(${200 + hue} 30% 40%)`, .6, .14], [`hsl(${160 + hue} 35% 28%)`, .7, .1]];
    let seed = 7 + hue; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [col, base, amp] of layers) { x.fillStyle = col; x.beginPath(); x.moveTo(0, hh); for (let i = 0; i <= 24; i++) x.lineTo(i / 24 * w, hh * (base - amp * rnd())); x.lineTo(w, hh); x.fill(); }
    const lake = x.createLinearGradient(0, hh * .78, 0, hh); lake.addColorStop(0, `hsl(${200 + hue} 50% 45%)`); lake.addColorStop(1, `hsl(${215 + hue} 55% 25%)`);
    x.fillStyle = lake; x.fillRect(0, hh * .8, w, hh * .2);
    x.fillStyle = 'rgba(255,255,255,.85)'; x.font = `700 ${Math.round(hh * .035)}px system-ui, sans-serif`; x.fillText('SAMPLE IMAGE', w * .04, hh * .07);
    return c;
  },
  async image(type = 'jpg', hue = 0, name) {
    const c = Samples.landscapeCanvas(1600, 1067, hue);
    const b = await encodeCanvas(c, type, .92);
    return new File([b], name || `sample-landscape${hue ? '-' + hue : ''}.${type}`, { type: b.type });
  },
  async images() { return Promise.all([0, 40, 120].map((hu, i) => Samples.image('jpg', hu, `sample-photo-${i + 1}.jpg`))); },
  audio() {
    const sr = 44100, dur = 8, ab = new AudioBuffer({ length: sr * dur, numberOfChannels: 2, sampleRate: sr });
    const notes = [261.6, 329.6, 392, 523.3, 392, 329.6, 293.7, 349.2, 440, 349.2, 293.7, 246.9, 261.6, 392, 523.3, 261.6];
    const L = ab.getChannelData(0), R = ab.getChannelData(1), nl = sr * dur / notes.length;
    for (let i = 0; i < L.length; i++) { const n = Math.floor(i / nl), t = (i % nl) / sr, f = notes[n], env = Math.exp(-t * 3.2) * Math.min(1, t * 60); const v = (Math.sin(2 * Math.PI * f * t) * .6 + Math.sin(4 * Math.PI * f * t) * .2) * env * .55; L[i] = v; R[i] = v * .85 + Math.sin(2 * Math.PI * f * 1.5 * t) * env * .08; }
    return new File([Enc.wav(ab)], 'sample-melody.wav', { type: 'audio/wav' });
  },
  async video() {
    if (!window.MediaRecorder) throw new Error('This browser can\'t create a sample video. Use your own file.');
    const c = makeCanvas(640, 360), x = c.getContext('2d');
    const stream = c.captureStream(30);
    let ac = null;
    try { ac = new AudioContext(); const dest = ac.createMediaStreamDestination(), g = ac.createGain(); g.gain.value = .12; g.connect(dest); [330, 392, 494, 587].forEach((f, i) => { const o = ac.createOscillator(); o.frequency.value = f; o.connect(g); o.start(ac.currentTime + i); o.stop(ac.currentTime + i + .9); }); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); } catch { ac = null; }
    const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(m => MediaRecorder.isTypeSupported(m)) || '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2.5e6 } : undefined);
    const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const done = new Promise(r => rec.onstop = r);
    rec.start(200); const t0 = performance.now(); toast('Recording a 4-second sample clip…', 'info', 3000);
    await new Promise(res => { (function draw() { const t = (performance.now() - t0) / 1000; const bg = Samples.landscapeCanvas(640, 360, Math.round(t * 30)); x.drawImage(bg, 0, 0); x.fillStyle = '#FFB020'; x.beginPath(); x.arc(80 + t * 120, 250 - Math.abs(Math.sin(t * 3)) * 120, 26, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '700 28px system-ui'; x.fillText(`SAMPLE CLIP  ${t.toFixed(1)}s`, 24, 340); if (t < 4) setTimeout(draw, 33); else res(); })(); });
    rec.stop(); await done; stream.getTracks().forEach(t => t.stop()); ac && ac.close();
    const type = (rec.mimeType || 'video/webm').split(';')[0];
    return new File(chunks, 'sample-clip.' + (type.includes('mp4') ? 'mp4' : 'webm'), { type });
  },
  async formPdf() {
    const PL = await lib('pdflib'); const doc = await PL.PDFDocument.create(); const p = doc.addPage([595.28, 841.89]);
    const f = await doc.embedFont(PL.StandardFonts.Helvetica), fb = await doc.embedFont(PL.StandardFonts.HelveticaBold), form = doc.getForm();
    p.drawRectangle({ x: 0, y: 770, width: 595.28, height: 72, color: PL.rgb(.31, .27, .8) });
    p.drawText('SAMPLE APPLICATION FORM', { x: 48, y: 800, size: 20, font: fb, color: PL.rgb(1, 1, 1) });
    const label = (t, y) => p.drawText(t, { x: 48, y, size: 11, font: f, color: PL.rgb(.25, .27, .3) });
    const text = (name, y, h = 22) => { const t = form.createTextField(name); t.addToPage(p, { x: 200, y: y - 6, width: 340, height: h, font: f }); if (h > 22) t.enableMultiline(); return t; };
    label('Full name', 720); text('full_name', 720); label("Father's name", 680); text('father_name', 680); label('Date of birth', 640); text('date_of_birth', 640);
    label('City', 600); const dd = form.createDropdown('city'); dd.addOptions(['Delhi', 'Mumbai', 'Kolkata', 'Chennai', 'Bengaluru', 'Lucknow']); dd.addToPage(p, { x: 200, y: 594, width: 200, height: 22 });
    label('Gender', 560); const rg = form.createRadioGroup('gender'); [['Female', 200], ['Male', 290], ['Other', 370]].forEach(([o, x]) => { rg.addOptionToPage(o, p, { x, y: 556, width: 14, height: 14 }); p.drawText(o, { x: x + 20, y: 559, size: 11, font: f }); });
    label('Address', 520); text('address', 520, 60);
    const cb = form.createCheckBox('agree'); cb.addToPage(p, { x: 48, y: 410, width: 14, height: 14 }); p.drawText('I confirm the details above are correct.', { x: 70, y: 413, size: 11, font: f });
    return new File([await doc.save()], 'sample-application-form.pdf', { type: 'application/pdf' });
  },
  async scanCanvas(w = 1240, hgt = 1754, lines) {
    try { await Promise.all([document.fonts.load('400 40px "Noto Sans Devanagari"', 'हिंदी'), document.fonts.load('700 40px "Noto Sans Devanagari"', 'हिंदी')]); } catch { }
    const c = makeCanvas(w, hgt), x = c.getContext('2d'); x.fillStyle = '#fbfaf7'; x.fillRect(0, 0, w, hgt); x.fillStyle = '#1b1f24';
    let y = 130;
    for (const [t, sz, b] of lines || [['सूचना', 54, 1], ['प्रिय ग्राहक,', 36], ['आपका आवेदन संख्या 4521 सफलतापूर्वक प्राप्त हो गया है।', 36], ['कृपया अगले सात दिनों में अपने दस्तावेज़ जमा करें।', 36], ['धन्यवाद', 36], ['', 30], ['NOTICE', 48, 1], ['Dear customer,', 34], ['Your application number 4521 has been received.', 34], ['Please submit your documents within seven days.', 34]]) {
      x.font = `${b ? 700 : 400} ${sz}px "Noto Sans Devanagari", "Instrument Sans", sans-serif`; if (t) x.fillText(t, 90, y); y += sz * 1.9;
    }
    x.globalAlpha = .05; for (let i = 0; i < 3000; i++) x.fillRect(Math.random() * w, Math.random() * hgt, 2, 2);
    return c;
  },
  async scannedPdf() {
    const PL = await lib('pdflib'); const doc = await PL.PDFDocument.create(); const c = await Samples.scanCanvas();
    const img = await doc.embedJpg(await (await toBlob(c, 'image/jpeg', .85)).arrayBuffer()); doc.addPage([595.28, 841.89]).drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    return new File([await doc.save()], 'sample-scanned-notice.pdf', { type: 'application/pdf' });
  },
  async scanImage() { const c = await Samples.scanCanvas(1400, 1250); return new File([await toBlob(c, 'image/png')], 'sample-hindi-notice.png', { type: 'image/png' }); },
  csv() { return new File([SAMPLE_CSV], 'sample-orders.csv', { type: 'text/csv' }); },
  json() { return new File([JSON.stringify(SAMPLE_JSON, null, 2)], 'sample-orders.json', { type: 'application/json' }); },
  async docx() {
    const JSZip = await lib('jszip');
    const xe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const p = (t, style) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r>${style ? '<w:rPr><w:b/><w:sz w:val="' + (style === 'Heading1' ? 40 : 30) + '"/></w:rPr>' : ''}<w:t xml:space="preserve">${xe(t)}</w:t></w:r></w:p>`;
    const tbl = rows => `<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>${rows.map((r, ri) => `<w:tr>${r.map(c => `<w:tc><w:p><w:r>${ri ? '' : '<w:rPr><w:b/></w:rPr>'}<w:t xml:space="preserve">${xe(c)}</w:t></w:r></w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`;
    const body = [p('Sample: Team offsite plan', 'Heading1'), p('This sample document shows how headings, paragraphs and lists convert.'), p('Agenda', 'Heading2'), p('Morning: product roadmap review and customer stories.'), p('Afternoon: workshop on onboarding, then a walk by the river.'), p('Logistics', 'Heading2'), p('Train leaves at 08:10 from platform 4. Lunch is booked for 22 people.'), p('हिंदी में सूचना', 'Heading2'), p('सभी सदस्य सुबह नौ बजे तक स्टेशन पहुँचें। दोपहर का भोजन होटल में होगा।'), tbl([['Time', 'Session'], ['09:30', 'Roadmap review'], ['14:00', 'Onboarding workshop'], ['17:30', 'नदी किनारे सैर']])].join('');
    const z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`);
    return new File([await z.generateAsync({ type: 'blob' })], 'sample-offsite-plan.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  },
};
const SAMPLE_CSV = `order_id,customer,city,item,qty,price,shipped
1001,Asha Rao,Pune,Desk lamp,2,1499,true
1002,Tomás Ortega,Madrid,"Notebook, A5",5,249,true
1003,Mei Lin,Singapore,USB-C hub,1,2899,false
1004,Kwame Mensah,Accra,Backpack,1,3499,true
1005,Sofia Rossi,Milan,Water bottle,3,599,false`;
const SAMPLE_JSON = parseCSV(SAMPLE_CSV).slice(1).map(r => ({ order_id: +r[0], customer: r[1], address: { city: r[2] }, item: r[3], qty: +r[4], price: +r[5], shipped: r[6] === 'true' }));

