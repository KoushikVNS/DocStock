/* PDF security: AES-256 encryption, and decryption of the standard security handler
   (RC4 40/128-bit, AES-128, AES-256). Uses Web Crypto; MD5 comes from SparkMD5. */
'use strict';
const PDF_PAD = new Uint8Array([0x28, 0xBF, 0x4E, 0x5E, 0x4E, 0x75, 0x8A, 0x41, 0x64, 0x00, 0x4E, 0x56, 0xFF, 0xFA, 0x01, 0x08, 0x2E, 0x2E, 0x00, 0xB6, 0xD0, 0x68, 0x3E, 0x80, 0x2F, 0x0C, 0xA9, 0xFE, 0x64, 0x53, 0x69, 0x7A]);
const bcat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
const beq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const utf8b = s => new TextEncoder().encode(s);
const bhex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const shaB = async (alg, d) => new Uint8Array(await crypto.subtle.digest(alg, d));
async function md5b(bytes) { const S = await lib('md5'); const bin = S.ArrayBuffer.hash(bytes.slice().buffer, true); return Uint8Array.from(bin, c => c.charCodeAt(0)); }
function rc4(key, data) {
  const s = new Uint8Array(256); for (let i = 0; i < 256; i++) s[i] = i;
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; const t = s[i]; s[i] = s[j]; s[j] = t; }
  const out = new Uint8Array(data.length);
  for (let k = 0, i = 0, j = 0; k < data.length; k++) { i = (i + 1) & 255; j = (j + s[i]) & 255; const t = s[i]; s[i] = s[j]; s[j] = t; out[k] = data[k] ^ s[(s[i] + s[j]) & 255]; }
  return out;
}
const aesKeyOf = (k, use) => crypto.subtle.importKey('raw', k, 'AES-CBC', false, use);
async function aesEncNoPad(key, iv, data) { const r = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, await aesKeyOf(key, ['encrypt']), data)); return r.subarray(0, data.length); }
async function aesEncIv(key, data) { const iv = crypto.getRandomValues(new Uint8Array(16)); return bcat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, await aesKeyOf(key, ['encrypt']), data))); }
/* CBC decrypt without padding: forge a valid padding block so Web Crypto accepts it. */
async function aesDecNoPad(key, iv, data) {
  if (!data.length) return data;
  const last = data.subarray(data.length - 16);
  const forged = await aesEncNoPad(key, last, new Uint8Array(16).fill(16));
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, await aesKeyOf(key, ['decrypt']), bcat(data, forged)));
}
async function aesDecIv(key, data) {
  if (data.length < 32 || data.length % 16) return data.length <= 16 ? new Uint8Array(0) : data;
  const iv = data.subarray(0, 16), ct = data.subarray(16);
  try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, await aesKeyOf(key, ['decrypt']), ct)); }
  catch { const p = await aesDecNoPad(key, iv, ct); const n = p[p.length - 1]; return n > 0 && n <= 16 ? p.subarray(0, p.length - n) : p; }
}
/* ISO 32000-2 algorithm 2.B (revision 6 password hash). */
async function hash2B(pw, salt, udata = new Uint8Array(0)) {
  let K = await shaB('SHA-256', bcat(pw, salt, udata)), E = null;
  for (let i = 0; i < 64 || E[E.length - 1] > i - 32; i++) {
    const seq = bcat(pw, K.subarray(0, Math.max(32, K.length)), udata), K1 = new Uint8Array(seq.length * 64);
    for (let r = 0; r < 64; r++) K1.set(seq, r * seq.length);
    E = await aesEncNoPad(K.subarray(0, 16), K.subarray(16, 32), K1);
    let mod = 0; for (let z = 0; z < 16; z++) mod += E[z];
    K = await shaB(['SHA-256', 'SHA-384', 'SHA-512'][mod % 3], E);
  }
  return K.subarray(0, 32);
}
const hashR5 = async (pw, salt, udata = new Uint8Array(0)) => shaB('SHA-256', bcat(pw, salt, udata));
const saslPw = s => utf8b((s || '').normalize('NFKC')).slice(0, 127);
class PdfPasswordError extends Error { constructor() { super('Wrong password.'); this.code = 'password'; } }

/* Walk a pdf-lib object tree and transform every string. */
async function mapStrings(PL, obj, fn) {
  if (obj instanceof PL.PDFString || obj instanceof PL.PDFHexString) return fn(obj.asBytes ? obj.asBytes() : utf8b(obj.asString()));
  if (obj instanceof PL.PDFDict) { for (const [k, v] of obj.entries()) { const n = await mapStrings(PL, v, fn); if (n !== v) obj.set(k, n); } return obj; }
  if (obj instanceof PL.PDFArray) { for (let i = 0; i < obj.size(); i++) { const v = obj.get(i), n = await mapStrings(PL, v, fn); if (n !== v) obj.set(i, n); } return obj; }
  return obj;
}

/* Encrypt a pdf-lib document with AES-256 (PDF 2.0, revision 6) and return the saved bytes. */
async function encryptPdfDoc(doc, userPassword, ownerPassword, perms = {}) {
  const PL = await lib('pdflib'); const ctx = doc.context; const N = n => PL.PDFName.of(n);
  await doc.flush();
  const rnd = n => crypto.getRandomValues(new Uint8Array(n)), zero = new Uint8Array(16), fk = rnd(32);
  const up = saslPw(userPassword), op = saslPw(ownerPassword || userPassword);
  const uv = rnd(8), uk = rnd(8), U = bcat(await hash2B(up, uv), uv, uk), UE = await aesEncNoPad(await hash2B(up, uk), zero, fk);
  const ov = rnd(8), ok = rnd(8), O = bcat(await hash2B(op, ov, U), ov, ok), OE = await aesEncNoPad(await hash2B(op, ok, U), zero, fk);
  let P = ~3;
  if (perms.print === false) P &= ~((1 << 2) | (1 << 11));
  if (perms.modify === false) P &= ~((1 << 3) | (1 << 10));
  if (perms.copy === false) P &= ~((1 << 4) | (1 << 9));
  if (perms.annotate === false) P &= ~((1 << 5) | (1 << 8));
  P |= 0;
  const pp = new Uint8Array(16); new DataView(pp.buffer).setInt32(0, P, true); pp.set([255, 255, 255, 255], 4); pp.set(utf8b('Tadb'), 8); pp.set(rnd(4), 12);
  const Perms = await aesEncNoPad(fk, zero, pp);
  const encStr = async b => PL.PDFHexString.of(bhex(await aesEncIv(fk, b)));
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (obj instanceof PL.PDFStream) {
      if (obj.dict.get(N('Type')) === N('XRef')) continue;
      const raw = obj.getContents();
      await mapStrings(PL, obj.dict, encStr);
      const enc = await aesEncIv(fk, raw);
      obj.dict.set(N('Length'), PL.PDFNumber.of(enc.length));
      ctx.assign(ref, PL.PDFRawStream.of(obj.dict, enc));
    } else await mapStrings(PL, obj, encStr);
  }
  const H = b => PL.PDFHexString.of(bhex(b));
  const enc = ctx.obj({ Filter: 'Standard', V: 5, R: 6, Length: 256, P, StmF: 'StdCF', StrF: 'StdCF', EncryptMetadata: true, CF: { StdCF: { Type: 'CryptFilter', CFM: 'AESV3', AuthEvent: 'DocOpen', Length: 32 } } });
  enc.set(N('O'), H(O)); enc.set(N('U'), H(U)); enc.set(N('OE'), H(OE)); enc.set(N('UE'), H(UE)); enc.set(N('Perms'), H(Perms));
  ctx.trailerInfo.Encrypt = ctx.register(enc);
  const id = H(rnd(16)); ctx.trailerInfo.ID = ctx.obj([id, id]);
  return doc.save({ useObjectStreams: false, updateFieldAppearances: false, addDefaultPage: false });
}

/* Work out the file key from a password. Returns null when the password is wrong. */
async function pdfFileKey(PL, ctx, E, password) {
  const N = n => PL.PDFName.of(n), look = k => ctx.lookup(E.get(N(k)));
  const num = k => { const v = look(k); return v && v.asNumber ? v.asNumber() : undefined; };
  const bytes = k => { const v = look(k); return v && v.asBytes ? v.asBytes() : new Uint8Array(0); };
  const V = num('V') || 0, R = num('R') || 2, P = num('P') | 0, n = R === 2 ? 5 : Math.min(16, (num('Length') || 40) / 8);
  const O = bytes('O'), U = bytes('U'), encMeta = look('EncryptMetadata') !== PL.PDFBool.False;
  const idArr = ctx.lookup(ctx.trailerInfo.ID); const id0 = idArr && idArr.size && idArr.size() ? ctx.lookup(idArr.get(0)).asBytes() : new Uint8Array(0);
  if (R >= 5) {
    const hf = R === 5 ? hashR5 : hash2B, p = saslPw(password), zero = new Uint8Array(16);
    if (beq(await hf(p, U.subarray(32, 40)), U.subarray(0, 32))) return { key: await aesDecNoPad(await hf(p, U.subarray(40, 48)), zero, bytes('UE')), V, R };
    if (beq(await hf(p, O.subarray(32, 40), U.subarray(0, 48)), O.subarray(0, 32))) return { key: await aesDecNoPad(await hf(p, O.subarray(40, 48), U.subarray(0, 48)), zero, bytes('OE')), V, R };
    return null;
  }
  const latin = s => Uint8Array.from([...s].map(c => c.charCodeAt(0) & 255));
  const keyFor = async pwb => {
    const padded = bcat(pwb.slice(0, 32), PDF_PAD).subarray(0, 32), pb = new Uint8Array(4); new DataView(pb.buffer).setInt32(0, P, true);
    let h = await md5b(bcat(padded, O.subarray(0, 32), pb, id0, R >= 4 && !encMeta ? new Uint8Array([255, 255, 255, 255]) : new Uint8Array(0)));
    if (R >= 3) for (let i = 0; i < 50; i++) h = await md5b(h.subarray(0, n));
    return h.subarray(0, n);
  };
  const userOk = async k => {
    if (R === 2) return beq(rc4(k, PDF_PAD), U.subarray(0, 32));
    let x = rc4(k, await md5b(bcat(PDF_PAD, id0))); for (let i = 1; i <= 19; i++) x = rc4(k.map(b => b ^ i), x);
    return beq(x, U.subarray(0, 16));
  };
  const pw = latin(password || '');
  let k = await keyFor(pw); if (await userOk(k)) return { key: k, V, R };
  let h = await md5b(bcat(pw.slice(0, 32), PDF_PAD).subarray(0, 32)); if (R >= 3) for (let i = 0; i < 50; i++) h = await md5b(h);
  const okey = h.subarray(0, n); let u = O.subarray(0, 32);
  if (R === 2) u = rc4(okey, u); else for (let i = 19; i >= 0; i--) u = rc4(okey.map(b => b ^ i), u);
  k = await keyFor(u); if (await userOk(k)) return { key: k, V, R };
  return null;
}

/* Decrypt a PDF into a plain pdf-lib document. Object streams are decrypted in the raw bytes first,
   because pdf-lib unpacks them while it parses. Throws PdfPasswordError for a wrong password. */
async function decryptPdf(input, password = '') {
  const PL = await lib('pdflib'); const N = n => PL.PDFName.of(n);
  let bytes = new Uint8Array(input instanceof Blob ? await input.arrayBuffer() : input);
  let doc = await PL.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
  let ctx = doc.context; if (!ctx.trailerInfo.Encrypt) return doc;
  let E = ctx.lookup(ctx.trailerInfo.Encrypt);
  if (!(E instanceof PL.PDFDict) || E.get(N('Filter')) !== N('Standard')) throw new Error('This PDF is locked with a certificate or DRM, which can\'t be unlocked here.');
  const fk = await pdfFileKey(PL, ctx, E, password); if (!fk) throw new PdfPasswordError();
  const { key, V } = fk;
  const methodOf = name => {
    if (V < 4) return 'rc4';
    if (!name || name === N('Identity')) return 'none';
    const CF = ctx.lookup(E.get(N('CF'))), f = CF && ctx.lookup(CF.get(name)), m = f && f.get(N('CFM'));
    return m === N('AESV2') ? 'aes' : m === N('AESV3') ? 'aes' : m === N('None') ? 'none' : 'rc4';
  };
  const stm = methodOf(E.get(N('StmF'))), str = methodOf(E.get(N('StrF')));
  const objKey = async (num, gen, m) => {
    if (V >= 5) return key;
    const h = await md5b(bcat(key, new Uint8Array([num & 255, (num >> 8) & 255, (num >> 16) & 255, gen & 255, (gen >> 8) & 255]), m === 'aes' ? utf8b('sAlT') : new Uint8Array(0)));
    return h.subarray(0, Math.min(key.length + 5, 16));
  };
  const run = (m, k, d) => m === 'none' ? d : m === 'rc4' ? rc4(k, d) : aesDecIv(k, d);

  // Pass 1: decrypt object streams in place so pdf-lib can read the objects inside them.
  const src = new TextDecoder('latin1').decode(bytes);
  const re = /(\d+)\s+(\d+)\s+obj\s*<<((?:(?!>>\s*stream|endobj|\d+\s+\d+\s+obj)[\s\S])*?\/Type\s*\/ObjStm(?:(?!endobj)[\s\S])*?)>>\s*stream\r?\n/g;
  const pieces = []; let last = 0, m, inner = new Set();
  while ((m = re.exec(src))) {
    const dictText = m[3]; const start = m.index + m[0].length;
    let len = +((dictText.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/) || [])[1]);
    const lr = dictText.match(/\/Length\s+(\d+)\s+(\d+)\s+R/);
    if (lr) { const v = ctx.lookup(PL.PDFRef.of(+lr[1], +lr[2])); len = v && v.asNumber ? v.asNumber() : NaN; }
    if (!isFinite(len)) { const e = src.indexOf('endstream', start); len = e - start; while (len > 0 && /[\r\n]/.test(src[start + len - 1])) len--; }
    const plain = await run(stm, await objKey(+m[1], +m[2], stm), bytes.subarray(start, start + len));
    const newDict = dictText.replace(/\/Length\s+\d+(\s+\d+\s+R)?/, `/Length ${plain.length}`);
    const first = +((dictText.match(/\/First\s+(\d+)/) || [])[1]);
    try { const inflated = await inflateZ(plain); const head = new TextDecoder('latin1').decode(inflated.subarray(0, first)).trim().split(/\s+/); for (let i = 0; i < head.length; i += 2) inner.add(+head[i]); } catch { /* not flate: still counted below */ }
    pieces.push(bytes.subarray(last, m.index), utf8b(`${m[1]} ${m[2]} obj\n<<${newDict}>>\nstream\n`), plain);
    last = start + len;
  }
  if (pieces.length) {
    pieces.push(bytes.subarray(last)); bytes = bcat(...pieces);
    doc = await PL.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
    ctx = doc.context; E = ctx.lookup(ctx.trailerInfo.Encrypt);
  }
  // Pass 2: every other string and stream.
  const encRef = ctx.trailerInfo.Encrypt;
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (encRef instanceof PL.PDFRef && ref === encRef) continue;
    if (inner.has(ref.objectNumber) && ref.generationNumber === 0) continue;
    const sk = str === 'none' ? null : await objKey(ref.objectNumber, ref.generationNumber, str);
    const decStr = async b => PL.PDFHexString.of(bhex(await run(str, sk, b)));
    if (obj instanceof PL.PDFStream) {
      const type = obj.dict.get(N('Type'));
      if (type === N('XRef') || type === N('ObjStm')) continue;
      if (sk) await mapStrings(PL, obj.dict, decStr);
      const filt = obj.dict.get(N('Filter')); const crypt = filt === N('Crypt') || (filt instanceof PL.PDFArray && filt.get(0) === N('Crypt'));
      if (crypt) continue;
      const plain = await run(stm, await objKey(ref.objectNumber, ref.generationNumber, stm), obj.getContents());
      obj.dict.set(N('Length'), PL.PDFNumber.of(plain.length));
      ctx.assign(ref, PL.PDFRawStream.of(obj.dict, plain));
    } else if (sk) await mapStrings(PL, obj, decStr);
  }
  if (encRef instanceof PL.PDFRef) ctx.delete(encRef);
  ctx.trailerInfo.Encrypt = undefined;
  return doc;
}
async function inflateZ(data) { const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer()); }

/* Open an encrypted PDF with pdf-lib, asking for the password when needed. */
async function unlockPdfDoc(bytes, file) {
  let pw = (file instanceof Blob && pdfPasswords.get(file)) || '';
  for (let tries = 0; ; tries++) {
    try { const doc = await decryptPdf(bytes, pw); if (file instanceof Blob) pdfPasswords.set(file, pw); return doc; }
    catch (e) { if (!(e instanceof PdfPasswordError)) throw e; }
    pw = await askPassword((file && file.name) || 'This PDF', tries > 0 || pw !== '');
  }
}
async function isPdfEncrypted(file) {
  const PL = await lib('pdflib');
  try { const d = await PL.PDFDocument.load(file instanceof Blob ? await file.arrayBuffer() : file, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false }); return !!d.context.trailerInfo.Encrypt; } catch { return false; }
}
