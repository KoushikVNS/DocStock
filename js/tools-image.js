/* Image tools — canvas based, with a palette PNG encoder for real PNG compression. */
'use strict';
const IMG_ACCEPT = 'image/*,.heic,.heif,.svg,.avif,.tif,.tiff';
const keepFmt = f => { const t = (f.type || '').toLowerCase(); if (/jpe?g/.test(t)) return 'jpg'; if (/webp/.test(t)) return 'webp'; if (/hei[cf]/.test(t) || isHeic(f)) return 'jpg'; if (isTiff(f)) return 'tiff'; return 'png'; };
const FMT_OPTS = [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP'], ['gif', 'GIF'], ['bmp', 'BMP'], ['ico', 'ICO'], ['tiff', 'TIFF']];
const supportsFilter = (() => { try { const x = document.createElement('canvas').getContext('2d'); return 'filter' in x; } catch { return false; } })();

/* ── PNG-8 encoder: median-cut palette + Floyd–Steinberg + zlib (CompressionStream) ── */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function zlib(u8) { const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer()); }
async function encodePNG8(canvas, maxColors = 256, dither = true) {
  if (typeof CompressionStream === 'undefined') return null;
  const w = canvas.width, hh = canvas.height, d = canvas.getContext('2d').getImageData(0, 0, w, hh).data;
  let semi = 0, transp = 0;
  for (let i = 3; i < d.length; i += 4) { const a = d[i]; if (a < 8) transp++; else if (a < 248) semi++; }
  if (semi > w * hh * 0.003) return null;
  const samples = [], stride = Math.max(1, Math.floor(w * hh / 90000));
  for (let p = 0, k = 0; p < w * hh; p++) { if (d[p * 4 + 3] < 8) continue; if ((k++ % stride) === 0) samples.push((d[p * 4] << 16) | (d[p * 4 + 1] << 8) | d[p * 4 + 2]); }
  const hasT = transp > 0;
  const pal = medianCut(samples, hasT ? maxColors - 1 : maxColors);
  if (hasT) pal.unshift([0, 0, 0]);
  const off = hasT ? 1 : 0, np = pal.length;
  const cache = new Int16Array(32768).fill(-1);
  const nearest = (r, g, b) => { const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3); let c = cache[key]; if (c >= 0) return c; let best = off, bd = 1e9; for (let i = off; i < np; i++) { const p = pal[i], dr = p[0] - r, dg = p[1] - g, db = p[2] - b, dd = dr * dr * 2 + dg * dg * 4 + db * db * 3; if (dd < bd) { bd = dd; best = i; } } cache[key] = best; return best; };
  const raw = new Uint8Array((w + 1) * hh);
  let cur = new Float32Array((w + 2) * 3), nxt = new Float32Array((w + 2) * 3);
  const K = dither ? .8 : 0;
  for (let y = 0; y < hh; y++) {
    nxt.fill(0); raw[y * (w + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, o = y * (w + 1) + 1 + x;
      if (d[i + 3] < 8) { raw[o] = 0; continue; }
      const e = (x + 1) * 3;
      const r = clamp(d[i] + cur[e], 0, 255) | 0, g = clamp(d[i + 1] + cur[e + 1], 0, 255) | 0, b = clamp(d[i + 2] + cur[e + 2], 0, 255) | 0;
      const ci = nearest(r, g, b); raw[o] = ci;
      if (K) {
        const p = pal[ci], er = (r - p[0]) * K, eg = (g - p[1]) * K, eb = (b - p[2]) * K;
        cur[e + 3] += er * 7 / 16; cur[e + 4] += eg * 7 / 16; cur[e + 5] += eb * 7 / 16;
        nxt[e - 3] += er * 3 / 16; nxt[e - 2] += eg * 3 / 16; nxt[e - 1] += eb * 3 / 16;
        nxt[e] += er * 5 / 16; nxt[e + 1] += eg * 5 / 16; nxt[e + 2] += eb * 5 / 16;
        nxt[e + 3] += er / 16; nxt[e + 4] += eg / 16; nxt[e + 5] += eb / 16;
      }
    }
    [cur, nxt] = [nxt, cur];
    if (y % 200 === 0) await tick();
  }
  const chunks = [];
  const chunk = (type, data) => { const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, data.length); const td = new Uint8Array(4 + data.length); for (let i = 0; i < 4; i++) td[i] = type.charCodeAt(i); td.set(data, 4); const crc = new Uint8Array(4); new DataView(crc.buffer).setUint32(0, crc32(td)); chunks.push(len, td, crc); };
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer); v.setUint32(0, w); v.setUint32(4, hh); ihdr[8] = 8; ihdr[9] = 3;
  chunk('IHDR', ihdr);
  const plte = new Uint8Array(np * 3); pal.forEach((p, i) => plte.set(p, i * 3)); chunk('PLTE', plte);
  if (hasT) chunk('tRNS', new Uint8Array([0]));
  chunk('IDAT', await zlib(raw));
  chunk('IEND', new Uint8Array(0));
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), ...chunks], { type: 'image/png' });
}

async function fileToCanvas(f, maxDim) {
  const img = await loadImg(f); let { w, h: hh } = imgSize(img);
  if (maxDim && Math.max(w, hh) > maxDim) { const k = maxDim / Math.max(w, hh); w = Math.round(w * k); hh = Math.round(hh * k); return resizeCanvas(img, w, hh); }
  return drawToCanvas(img, w, hh);
}

tool({
  id: 'image-converter', cat: 'image', name: 'Image Converter', icon: 'swap', pop: true,
  desc: 'Convert between JPG, PNG, WebP, GIF, BMP and ICO — HEIC and SVG work as input too.', kw: 'png to jpg jpg to png webp to jpg convert format change',
  mount(root, T) {
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, multiple: true, action: 'Convert', actionIcon: 'swap', sample: () => Samples.image('png'), zipName: 'converted-images.zip',
      options(box) {
        const fmt = UI.seg('fmt', FMT_OPTS, 'jpg', v => qf.hidden = !['jpg', 'webp'].includes(v));
        const q = UI.range('q', { min: 30, max: 100, value: 90, fmt: v => v + '%' });
        const qf = UI.field('Quality', q);
        box.append(UI.field('Convert to', fmt), qf, h('p', { class: 'hint' }, 'Transparent areas turn white in JPG and BMP. ICO is sized to 256 px.'));
        return () => ({ fmt: fmt.value, q: +q.value / 100 });
      },
      async run({ files, opts, progress, out }) {
        for (let i = 0; i < files.length; i++) {
          progress(i / files.length, `Converting ${files[i].name}`);
          const c = await fileToCanvas(files[i]);
          const b = await encodeCanvas(c, opts.fmt, opts.q);
          out.add({ name: withExt(files[i].name, opts.fmt), blob: b, note: `${c.width}×${c.height}` });
          await tick();
        }
      },
    });
  },
});

async function compressOne(f, opts) {
  const c = await fileToCanvas(f, opts.max || 0);
  const fmt = opts.fmt === 'keep' ? keepFmt(f) : opts.fmt;
  if (opts.mode === 'target') {
    const target = opts.kb * 1024, tf = fmt === 'png' ? 'jpg' : fmt;
    let cv = c, best = null;
    for (let round = 0; round < 6; round++) {
      let lo = .05, hi = .95;
      for (let k = 0; k < 7; k++) { const q = (lo + hi) / 2; const b = await encodeCanvas(cv, tf, q); if (b.size <= target) { best = b; lo = q; } else hi = q; }
      if (best) break;
      cv = resizeCanvas(cv, cv.width * .8, cv.height * .8);
    }
    return { blob: best || await encodeCanvas(cv, tf, .05), fmt: tf, dims: `${cv.width}×${cv.height}` };
  }
  let blob;
  if (fmt === 'png') blob = (await encodePNG8(c, opts.colors, true)) || await encodeCanvas(c, 'png');
  else blob = await encodeCanvas(c, fmt, opts.q);
  return { blob, fmt, dims: `${c.width}×${c.height}` };
}
tool({
  id: 'compress-image', cat: 'image', name: 'Compress Image', icon: 'compress', pop: true,
  desc: 'Make JPG, PNG and WebP files smaller, or hit an exact size like 100 KB for forms.', kw: 'reduce size kb optimize shrink 50kb 100kb 20kb tinypng',
  mount(root, T) {
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, multiple: true, action: 'Compress', actionIcon: 'compress', sample: () => Samples.image('jpg'), zipName: 'compressed-images.zip',
      options(box) {
        const mode = UI.seg('mode', [['quality', 'By quality'], ['target', 'To a target size']], 'quality', v => { qf.hidden = v !== 'quality'; kf.hidden = v !== 'target'; cf.hidden = v !== 'quality'; });
        const q = UI.range('q', { min: 20, max: 95, value: 72, fmt: v => v + '%' });
        const qf = UI.field('Quality (JPG / WebP)', q, 'Lower numbers make smaller files. 65–80% is usually invisible.');
        const colors = UI.select('colors', [['256', '256 colors · best'], ['128', '128 colors'], ['64', '64 colors · smallest']], '256');
        const cf = UI.field('PNG colors', colors, 'PNGs are reduced to a smart palette, like TinyPNG.');
        const kb = UI.num('kb', 100, { min: 5 });
        const kf = UI.field('Target size (KB)', kb, 'Saves as JPG and lowers quality, then size, until the file fits.'); kf.hidden = true;
        const fmt = UI.select('fmt', [['keep', 'Same as original'], ['jpg', 'JPG'], ['webp', 'WebP'], ['png', 'PNG']], 'keep');
        const max = UI.select('max', [['0', 'Keep original size'], ['3840', '3840 px (4K)'], ['2560', '2560 px'], ['1920', '1920 px (Full HD)'], ['1280', '1280 px'], ['800', '800 px']], '0');
        box.append(UI.field('Mode', mode), qf, kf, cf, UI.field('Format', fmt), UI.field('Longest side', max));
        return () => ({ mode: mode.value, q: +q.value / 100, kb: Math.max(5, +kb.value || 100), fmt: fmt.value, max: +max.value, colors: +colors.value });
      },
      async run({ files, opts, progress, out }) {
        let saved = 0, before = 0;
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; progress(i / files.length, `Compressing ${f.name}`);
          let { blob, fmt, dims } = await compressOne(f, opts);
          let note = dims;
          if (opts.mode === 'quality' && blob.size >= f.size && fmt === keepFmt(f) && !opts.max) { blob = f; note = 'already optimized · kept original'; }
          if (opts.mode === 'target' && blob.size > opts.kb * 1024) note += ' · could not reach target';
          before += f.size; saved += f.size - blob.size;
          out.add({ name: baseName(f.name) + '-min.' + fmt, blob, orig: f.size, note });
          await tick();
        }
        if (files.length > 1) toast(`Saved ${fmtBytes(Math.max(0, saved))} in total (${Math.round(saved / before * 100)}%).`, 'ok', 5000);
      },
    });
  },
});

tool({
  id: 'resize-image', cat: 'image', name: 'Resize Image', icon: 'resize', pop: true,
  desc: 'Change image dimensions by pixels, percent or social-media presets.', kw: 'scale dimensions width height pixels smaller bigger instagram',
  mount(root, T) {
    let first = null;
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, multiple: true, action: 'Resize', actionIcon: 'resize', sample: () => Samples.image('jpg'), zipName: 'resized-images.zip',
      async onFiles(files) { if (!files.length) return; try { const im = await loadImg(files[0]); first = imgSize(im); if (W && !W._touched) { W.value = Math.round(first.w / 2); H.value = Math.round(first.h / 2); } } catch {} },
      options(box) {
        const by = UI.seg('by', [['px', 'Pixels'], ['pct', 'Percent'], ['preset', 'Preset']], 'px', v => { pxf.hidden = v !== 'px'; pf.hidden = v !== 'pct'; prf.hidden = v !== 'preset'; });
        W = UI.num('w', 800, { min: 1 }); H = UI.num('h', 600, { min: 1 });
        const lock = UI.check('lock', 'Keep aspect ratio', true);
        W.addEventListener('input', () => { W._touched = true; if (lock.checked && first) H.value = Math.round(+W.value * first.h / first.w); });
        H.addEventListener('input', () => { W._touched = true; if (lock.checked && first) W.value = Math.round(+H.value * first.w / first.h); });
        const pxf = h('div', { class: 'stack' }, h('div', { class: 'split' }, UI.field('Width', W), UI.field('Height', H)), lock);
        const pct = UI.range('pct', { min: 5, max: 400, value: 50, step: 5, fmt: v => v + '%' }); const pf = UI.field('Scale', pct); pf.hidden = true;
        const preset = UI.select('preset', [['1080x1080', 'Instagram post · 1080×1080'], ['1080x1350', 'Instagram portrait · 1080×1350'], ['1080x1920', 'Story / Reel · 1080×1920'], ['1200x630', 'Facebook / LinkedIn link · 1200×630'], ['1500x500', 'X header · 1500×500'], ['1280x720', 'YouTube thumbnail · 1280×720'], ['1920x1080', 'Full HD · 1920×1080'], ['413x531', 'Passport photo 35×45 mm @300dpi'], ['600x600', 'Square 600×600']], '1080x1080');
        const prf = UI.field('Preset', preset); prf.hidden = true;
        const fit = UI.seg('fit', [['contain', 'Fit'], ['cover', 'Fill & crop'], ['stretch', 'Stretch']], 'cover');
        const bg = UI.color('bg', '#ffffff');
        const fitf = h('div', { class: 'stack' }, UI.field('When the shape differs', fit), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Padding color'), bg));
        box.append(UI.field('Resize by', by), pxf, pf, prf, fitf);
        return () => ({ by: by.value, w: +W.value, h: +H.value, lock: lock.checked, pct: +pct.value / 100, preset: preset.value, fit: fit.value, bg: bg.value });
      },
      async run({ files, opts, progress, out }) {
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; progress(i / files.length, `Resizing ${f.name}`);
          const img = await loadImg(f); const { w, h: hh } = imgSize(img);
          let tw, th, fit = 'stretch';
          if (opts.by === 'pct') { tw = w * opts.pct; th = hh * opts.pct; }
          else if (opts.by === 'px') { tw = opts.w; th = opts.lock ? opts.w * hh / w : opts.h; if (!opts.lock) fit = opts.fit; }
          else { [tw, th] = opts.preset.split('x').map(Number); fit = opts.fit; }
          tw = Math.max(1, Math.round(tw)); th = Math.max(1, Math.round(th));
          let c;
          if (fit === 'stretch') c = resizeCanvas(img, tw, th);
          else {
            const k = fit === 'cover' ? Math.max(tw / w, th / hh) : Math.min(tw / w, th / hh);
            const dw = w * k, dh = hh * k, src = resizeCanvas(img, Math.round(dw), Math.round(dh));
            c = makeCanvas(tw, th); const x = c.getContext('2d');
            if (fit === 'contain') { x.fillStyle = opts.bg; x.fillRect(0, 0, tw, th); }
            x.drawImage(src, (tw - src.width) / 2, (th - src.height) / 2);
          }
          const fmt = keepFmt(f);
          out.add({ name: `${baseName(f.name)}-${tw}x${th}.${fmt}`, blob: await encodeCanvas(c, fmt, .92), note: `${w}×${hh} → ${tw}×${th}` });
        }
      },
    });
    var W, H;
  },
});

/* Crop with an interactive box. */
tool({
  id: 'crop-image', cat: 'image', name: 'Crop Image', icon: 'crop',
  desc: 'Cut out the part you want, free-form or locked to 1:1, 4:3, 16:9 and more.', kw: 'cut trim aspect ratio square',
  mount(root, T) {
    let img = null, ratio = 0;
    const stage = h('div', { class: 'stage' });
    const box = h('div', { class: 'sel-box' }, h('div', { class: 'grid3' }), ...['nw', 'ne', 'sw', 'se'].map(c => h('span', { class: 'hd ' + c, 'data-h': c })));
    const info = h('div', { class: 'ptext', css: 'margin-top:10px' });
    const panel = UI.panel('Drag the box or its corners', h('div', { css: 'display:grid;place-items:center' }, stage), info); panel.hidden = true;
    const upd = () => { if (!img) return; const k = natSize(img).w / stage.clientWidth; info.textContent = `Selection: ${Math.round(box.offsetWidth * k)} × ${Math.round(box.offsetHeight * k)} px  ·  from (${Math.round(box.offsetLeft * k)}, ${Math.round(box.offsetTop * k)})`; };
    dragBox(box, stage, { aspect: () => ratio, onChange: upd });
    function shape() {
      const W = stage.clientWidth, H = stage.clientHeight; if (!W) return;
      let w = W * .8, hh = H * .8;
      if (ratio) { if (w / hh > ratio) w = hh * ratio; else hh = w / ratio; }
      Object.assign(box.style, { left: (W - w) / 2 + 'px', top: (H - hh) / 2 + 'px', width: w + 'px', height: hh + 'px' }); upd();
    }
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, action: 'Crop image', actionIcon: 'crop', sample: () => Samples.image('jpg'),
      main(extra) { extra.append(panel); },
      async onFiles(files) {
        if (!files.length) { panel.hidden = true; return; }
        img = await loadImg(files[0]); const el = h('img', { src: img.src, alt: 'Image to crop', draggable: 'false' });
        stage.textContent = ''; stage.append(el, box); panel.hidden = false;
        await el.decode().catch(() => {}); requestAnimationFrame(shape);
      },
      options(box2) {
        const ar = UI.seg('ar', [['0', 'Free'], ['1', '1:1'], ['1.3333', '4:3'], ['1.5', '3:2'], ['1.7778', '16:9'], ['0.8', '4:5'], ['0.5625', '9:16']], '0', v => { ratio = +v; shape(); });
        const fmt = UI.select('fmt', [['keep', 'Same as original'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], 'keep');
        box2.append(UI.field('Aspect ratio', ar), UI.field('Save as', fmt));
        return () => ({ fmt: fmt.value });
      },
      async run({ files, opts, out }) {
        const nw = natSize(img).w, r = imgSize(img).w / nw, k = nw / stage.clientWidth;
        const sx = box.offsetLeft * k, sy = box.offsetTop * k, sw = box.offsetWidth * k, sh = box.offsetHeight * k;
        const c = makeCanvas(sw * r, sh * r); c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
        const fmt = opts.fmt === 'keep' ? keepFmt(files[0]) : opts.fmt;
        out.add({ name: baseName(files[0].name) + '-cropped.' + fmt, blob: await encodeCanvas(c, fmt, .92), note: `${c.width}×${c.height}`, big: true });
      },
    });
    window.addEventListener('resize', shape); T.onCleanup(() => window.removeEventListener('resize', shape));
  },
});

/* Live-preview tool: options re-render a scaled preview; Run renders full size. */
function liveImageTool(root, T, cfg) {
  let img = null, getOpts = null, raf = 0;
  const pc = h('canvas', { class: 'preview-big', css: 'max-height:62vh' });
  const host = UI.panel(cfg.previewTitle || 'Live preview', h('div', { css: 'display:grid;place-items:center' }, pc)); host.hidden = true;
  const refresh = () => { if (!img || !getOpts) return; const { w, h: hh } = imgSize(img); const k = Math.min(1, 1000 / Math.max(w, hh)); cfg.render(img, getOpts(), pc, k); };
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(refresh); };
  return UI.fileTool(root, T, Object.assign({}, cfg, {
    accept: cfg.accept || IMG_ACCEPT, sample: cfg.sample || (() => Samples.image('jpg')),
    main(extra) { extra.append(host); cfg.main && cfg.main(extra); },
    options(box, api) { getOpts = cfg.options(box, schedule, api); box.addEventListener('input', schedule); box.addEventListener('change', schedule); box.addEventListener('click', () => setTimeout(schedule)); return getOpts; },
    async onFiles(files) { host.hidden = !files.length; img = null; if (!files.length) return; img = await loadImg(files[0]); schedule(); },
    async run({ files, opts, progress, out }) {
      for (let i = 0; i < files.length; i++) {
        const f = files[i]; progress(i / files.length, `Processing ${f.name}`);
        const im = await loadImg(f); const c = makeCanvas(1, 1); await cfg.render(im, opts, c, 1);
        const fmt = cfg.fmt ? cfg.fmt(opts, f) : keepFmt(f);
        out.add({ name: `${baseName(f.name)}-${cfg.suffix || 'edited'}.${fmt}`, blob: await encodeCanvas(c, fmt, .92), note: `${c.width}×${c.height}`, big: files.length === 1 });
        await tick();
      }
    },
  }));
}

tool({
  id: 'rotate-image', cat: 'image', name: 'Rotate & Flip Image', icon: 'rotate',
  desc: 'Turn photos by 90° steps or any angle, and mirror them horizontally or vertically.', kw: 'turn mirror flip straighten angle',
  mount(root, T) {
    liveImageTool(root, T, {
      multiple: true, action: 'Apply to all files', actionIcon: 'rotate', suffix: 'rotated',
      options(box) {
        const quarter = UI.seg('q', [['0', '0°'], ['90', '90°'], ['180', '180°'], ['270', '270°']], '90');
        const fine = UI.range('fine', { min: -45, max: 45, value: 0, step: .5, fmt: v => v + '°' });
        const fh = UI.check('fh', 'Flip horizontally (mirror)', false), fv = UI.check('fv', 'Flip vertically', false);
        const bg = UI.seg('bg', [['transparent', 'Transparent'], ['#ffffff', 'White'], ['#000000', 'Black']], 'transparent');
        box.append(UI.field('Rotate', quarter), UI.field('Straighten', fine), fh, fv, UI.field('Corner fill (for angles)', bg));
        return () => ({ deg: +quarter.value + +fine.value, fh: fh.checked, fv: fv.checked, bg: bg.value });
      },
      fmt: (o, f) => (o.deg % 90 && o.bg === 'transparent') ? 'png' : keepFmt(f),
      render(img, o, c, k) {
        const { w, h: hh } = imgSize(img), W = w * k, H = hh * k, t = o.deg * Math.PI / 180;
        const cw = Math.abs(W * Math.cos(t)) + Math.abs(H * Math.sin(t)), ch = Math.abs(W * Math.sin(t)) + Math.abs(H * Math.cos(t));
        c.width = Math.round(cw); c.height = Math.round(ch); const x = c.getContext('2d');
        if (o.bg !== 'transparent') { x.fillStyle = o.bg; x.fillRect(0, 0, c.width, c.height); }
        x.translate(c.width / 2, c.height / 2); x.rotate(t); x.scale(o.fh ? -1 : 1, o.fv ? -1 : 1); x.imageSmoothingQuality = 'high';
        x.drawImage(img, -W / 2, -H / 2, W, H);
      },
    });
  },
});

const PRESETS = {
  none: [100, 100, 100, 0, 0, 0, 0, 0, 0],
  vivid: [105, 115, 140, 0, 0, 0, 0, 0, 0], mono: [100, 120, 100, 0, 0, 100, 0, 0, 10],
  warm: [104, 105, 115, -10, 0, 0, 25, 0, 0], cool: [100, 105, 105, 15, 0, 0, 0, 0, 0],
  vintage: [105, 90, 80, -8, 0, 10, 45, 0, 30], fade: [110, 80, 85, 0, 0, 0, 10, 0, 15], noir: [95, 150, 100, 0, 0, 100, 0, 0, 40],
};
tool({
  id: 'photo-editor', cat: 'image', name: 'Photo Filters & Adjust', icon: 'sliders', pop: true,
  desc: 'Brightness, contrast, saturation, warmth, blur and one-click looks like Vivid or Vintage.', kw: 'filter brightness contrast saturation edit enhance effects sepia grayscale',
  mount(root, T) {
    let S;
    liveImageTool(root, T, {
      multiple: true, action: 'Save edited photo', actionIcon: 'wand', suffix: 'edited',
      options(box, schedule) {
        const names = [['b', 'Brightness', 0, 200, '%'], ['c', 'Contrast', 0, 200, '%'], ['s', 'Saturation', 0, 300, '%'], ['hue', 'Hue shift', -180, 180, '°'], ['blur', 'Blur', 0, 20, ' px'], ['g', 'Grayscale', 0, 100, '%'], ['sep', 'Sepia', 0, 100, '%'], ['inv', 'Invert', 0, 100, '%'], ['vig', 'Vignette', 0, 100, '%']];
        S = {};
        const presets = h('div', { class: 'row' }, Object.keys(PRESETS).map(p => h('button', { type: 'button', class: 'chip', css: 'height:30px;padding:0 10px;font-size:13px', onclick: () => { PRESETS[p].forEach((v, i) => { const el = S[names[i][0]]; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }); schedule(); } }, p === 'none' ? 'Reset' : p[0].toUpperCase() + p.slice(1))));
        box.append(UI.field('Looks', presets));
        names.forEach(([k, label, min, max, unit], i) => { S[k] = UI.range(k, { min, max, value: PRESETS.none[i], fmt: v => v + unit }); box.append(UI.field(label, S[k])); });
        return () => Object.fromEntries(Object.entries(S).map(([k, el]) => [k, +el.value]));
      },
      render(img, o, c, k) {
        const { w, h: hh } = imgSize(img); c.width = Math.round(w * k); c.height = Math.round(hh * k);
        const x = c.getContext('2d');
        if (supportsFilter) x.filter = `brightness(${o.b}%) contrast(${o.c}%) saturate(${o.s}%) hue-rotate(${o.hue}deg) blur(${o.blur * k * Math.max(w, hh) / 1000}px) grayscale(${o.g}%) sepia(${o.sep}%) invert(${o.inv}%)`;
        x.drawImage(img, 0, 0, c.width, c.height); x.filter = 'none';
        if (!supportsFilter) manualAdjust(c, o);
        if (o.vig) { const g = x.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * .3, c.width / 2, c.height / 2, Math.hypot(c.width, c.height) / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${o.vig / 100 * .85})`); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); }
      },
    });
  },
});
function manualAdjust(c, o) {
  const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  const br = o.b / 100, ct = o.c / 100, sat = o.s / 100, g = o.g / 100, sp = o.sep / 100, inv = o.inv / 100;
  for (let i = 0; i < a.length; i += 4) {
    let r = a[i] * br, gg = a[i + 1] * br, b = a[i + 2] * br;
    r = (r - 128) * ct + 128; gg = (gg - 128) * ct + 128; b = (b - 128) * ct + 128;
    const l = r * .2126 + gg * .7152 + b * .0722; r = l + (r - l) * sat; gg = l + (gg - l) * sat; b = l + (b - l) * sat;
    if (g) { const y = r * .299 + gg * .587 + b * .114; r += (y - r) * g; gg += (y - gg) * g; b += (y - b) * g; }
    if (sp) { const R = r * .393 + gg * .769 + b * .189, G = r * .349 + gg * .686 + b * .168, B = r * .272 + gg * .534 + b * .131; r += (R - r) * sp; gg += (G - gg) * sp; b += (B - b) * sp; }
    if (inv) { r += (255 - 2 * r) * inv; gg += (255 - 2 * gg) * inv; b += (255 - 2 * b) * inv; }
    a[i] = r; a[i + 1] = gg; a[i + 2] = b;
  }
  x.putImageData(d, 0, 0);
}

tool({
  id: 'image-watermark', cat: 'image', name: 'Watermark Image', icon: 'droplet',
  desc: 'Add a text or logo watermark to many photos at once, in any corner or tiled.', kw: 'copyright logo stamp protect brand',
  mount(root, T) {
    let logo = null;
    liveImageTool(root, T, {
      multiple: true, action: 'Watermark all', actionIcon: 'droplet', suffix: 'watermarked',
      options(box, schedule) {
        const kind = UI.seg('kind', [['text', 'Text'], ['logo', 'Logo image']], 'text', v => { tf.hidden = v !== 'text'; lf.hidden = v !== 'logo'; });
        const text = UI.input('text', { value: '© Your Studio 2026' });
        const col = UI.color('col', '#ffffff');
        const tf = h('div', { class: 'stack' }, UI.field('Text', text), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Color'), col));
        const lin = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { if (lin.files[0]) { logo = await loadImg(lin.files[0]); lbtn.querySelector('span').textContent = lin.files[0].name; schedule(); } } });
        const lbtn = UI.btn('Choose logo', { kind: 'ghost', small: true, icon: 'upload', onClick: () => lin.click() });
        const lf = h('div', { class: 'row' }, lbtn, lin); lf.hidden = true;
        const pos = UI.select('pos', [['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tl', 'Top left'], ['c', 'Center'], ['bc', 'Bottom center'], ['tile', 'Tiled across']], 'br');
        const size = UI.range('size', { min: 2, max: 60, value: 6, fmt: v => v + '% of width' });
        const op = UI.range('op', { min: 5, max: 100, value: 70, fmt: v => v + '%' });
        const shadow = UI.check('sh', 'Soft shadow for contrast', true);
        box.append(UI.field('Watermark', kind), tf, lf, UI.field('Position', pos), UI.field('Size', size), UI.field('Opacity', op), shadow);
        return () => ({ kind: kind.value, text: text.value, col: col.value, pos: pos.value, size: +size.value / 100, op: +op.value / 100, shadow: shadow.checked });
      },
      render(img, o, c, k) {
        const { w, h: hh } = imgSize(img); c.width = Math.round(w * k); c.height = Math.round(hh * k);
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
        x.globalAlpha = o.op; const W = c.width, H = c.height, m = W * .025;
        if (o.shadow) { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = W * .006; x.shadowOffsetY = W * .002; }
        let mw, mh, draw;
        if (o.kind === 'logo' && logo) { const s = imgSize(logo); mw = W * o.size * 3; mh = mw * s.h / s.w; draw = (px, py) => x.drawImage(logo, px, py, mw, mh); }
        else { const fs = W * o.size * .5; x.font = `700 ${fs}px "Instrument Sans", "Noto Sans Devanagari", system-ui, sans-serif`; x.fillStyle = o.col; x.textBaseline = 'top'; mw = x.measureText(o.text).width; mh = fs; draw = (px, py) => x.fillText(o.text, px, py); }
        if (o.pos === 'tile') { x.save(); x.translate(W / 2, H / 2); x.rotate(-Math.PI / 6); const sx = mw + W * .08, sy = mh * 3.2; for (let yy = -H; yy < H; yy += sy) for (let xx = -W - ((yy / sy) % 2 ? sx / 2 : 0); xx < W; xx += sx) draw(xx, yy); x.restore(); }
        else { const px = o.pos.includes('l') ? m : o.pos.includes('r') ? W - m - mw : (W - mw) / 2; const py = o.pos.includes('t') ? m : o.pos === 'c' ? (H - mh) / 2 : H - m - mh; draw(px, py); }
        x.globalAlpha = 1; x.shadowColor = 'transparent';
      },
    });
  },
});

tool({
  id: 'heic-to-jpg', cat: 'image', name: 'HEIC to JPG', icon: 'image', pop: true,
  desc: 'Open iPhone HEIC photos anywhere by converting them to JPG or PNG.', kw: 'iphone heif apple photo convert',
  mount(root, T) {
    preload('heic');
    UI.fileTool(root, T, {
      accept: '.heic,.heif,image/heic,image/heif', multiple: true, action: 'Convert', actionIcon: 'swap', zipName: 'heic-converted.zip',
      hint: 'Accepts HEIC and HEIF photos from iPhone and iPad',
      options(box) { const fmt = UI.seg('fmt', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], 'jpg'); const q = UI.range('q', { min: 50, max: 100, value: 90, fmt: v => v + '%' }); box.append(UI.field('Convert to', fmt), UI.field('Quality', q)); return () => ({ fmt: fmt.value, q: +q.value / 100 }); },
      async run({ files, opts, progress, out }) {
        for (let i = 0; i < files.length; i++) {
          progress(i / files.length, `Decoding ${files[i].name} (HEIC takes a few seconds)`);
          const c = await fileToCanvas(files[i]);
          out.add({ name: withExt(files[i].name, opts.fmt), blob: await encodeCanvas(c, opts.fmt, opts.q), note: `${c.width}×${c.height}` });
        }
      },
    });
  },
});

tool({
  id: 'svg-to-png', cat: 'image', name: 'SVG to PNG', icon: 'image',
  desc: 'Rasterize SVG icons and logos to crisp PNG, JPG or WebP at any size.', kw: 'vector rasterize export icon logo',
  mount(root, T) {
    UI.fileTool(root, T, {
      accept: '.svg,image/svg+xml', multiple: true, action: 'Convert', actionIcon: 'swap', zipName: 'svg-export.zip',
      sample: () => new File([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="26" fill="#FFB020"/><path d="M38 84l22-48 22 48M47 66h26" stroke="#1E1400" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`], 'sample-logo.svg', { type: 'image/svg+xml' }),
      options(box) {
        const w = UI.num('w', 1024, { min: 8 });
        const fmt = UI.seg('fmt', [['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP']], 'png');
        const bg = UI.seg('bg', [['none', 'Transparent'], ['#ffffff', 'White'], ['#000000', 'Black']], 'none');
        box.append(UI.field('Width (px)', w, 'Height follows the SVG\'s shape.'), UI.field('Format', fmt), UI.field('Background', bg));
        return () => ({ w: Math.min(8192, Math.max(8, +w.value || 1024)), fmt: fmt.value, bg: bg.value });
      },
      async run({ files, opts, out }) {
        for (const f of files) {
          const txt = await f.text(); const doc = new DOMParser().parseFromString(txt, 'image/svg+xml'); const svg = doc.documentElement;
          if (svg.nodeName.toLowerCase() !== 'svg') throw new Error(`${f.name} isn't a valid SVG.`);
          let vw = parseFloat(svg.getAttribute('width')), vh = parseFloat(svg.getAttribute('height'));
          const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
          if (!(vw && vh) && vb.length === 4) { vw = vb[2]; vh = vb[3]; }
          if (!(vw && vh)) { vw = 300; vh = 150; }
          const W = opts.w, H = Math.round(W * vh / vw);
          if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
          svg.setAttribute('width', W); svg.setAttribute('height', H);
          const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
          const img = await loadImg(new File([blob], f.name, { type: 'image/svg+xml' }));
          const c = drawToCanvas(img, W, H, opts.bg === 'none' ? null : opts.bg);
          out.add({ name: withExt(f.name, opts.fmt), blob: await encodeCanvas(c, opts.fmt, .95), note: `${W}×${H}` });
        }
      },
    });
  },
});

tool({
  id: 'image-base64', cat: 'image', name: 'Image ↔ Base64', icon: 'code',
  desc: 'Turn an image into a data URI for HTML or CSS, or decode Base64 back to an image.', kw: 'data uri encode decode embed inline css',
  mount(root, T) {
    const encPanel = h('div', { class: 'stack' }), decPanel = h('div', { class: 'stack' });
    const tabs = UI.tabs([['enc', 'Image → Base64', encPanel], ['dec', 'Base64 → Image', decPanel]]);
    root.append(tabs.el);
    const outs = h('div', { class: 'stack' });
    const dz = UI.drop({ accept: 'image/*', title: 'Drop an image to encode', sample: () => Samples.image('png'), onFiles: async ([f]) => {
      if (!f) return;
      const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
      const b64 = url.split(',')[1];
      outs.textContent = '';
      const field = (label, val) => { const ta = UI.textarea(label.replace(/\W/g, ''), { value: val, rows: 3, mono: true, readonly: true }); return UI.panel(h('span', null, label), h('div', { class: 'stack' }, ta, h('div', { class: 'row' }, UI.copyBtn(val), h('span', { class: 'hint' }, `${val.length.toLocaleString()} characters`)))); };
      outs.append(
        h('div', { class: 'row', css: 'gap:14px' }, h('img', { src: url, alt: '', css: 'max-height:120px;border-radius:8px;border:1px solid var(--line)' }), h('div', null, h('b', null, f.name), h('div', { class: 'hint' }, `${fmtBytes(f.size)} → ${fmtBytes(b64.length)} as Base64 (+${Math.round((b64.length / f.size - 1) * 100)}%)`))),
        field('Data URI', url), field('Base64 only', b64), field('CSS background', `background-image: url("${url}");`), field('HTML <img>', `<img src="${url}" alt="">`));
    } });
    T.acceptDrop = files => dz.querySelector('input') && dz.dispatchEvent(Object.assign(new Event('drop'), { dataTransfer: { files } }));
    encPanel.append(dz, outs);
    const ta = UI.textarea('b64', { rows: 8, mono: true, placeholder: 'Paste a data URI (data:image/png;base64,...) or raw Base64' });
    const prev = h('div', { class: 'qr-out' }, h('span', { class: 'hint' }, 'The decoded image appears here.'));
    let decoded = null;
    ta.addEventListener('input', () => {
      let s = ta.value.trim(); if (!s) return;
      let type = (s.match(/^data:([^;]+);base64,/) || [])[1];
      s = s.replace(/^data:[^,]*,/, '').replace(/\s/g, '');
      try {
        const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        if (!type) type = u[0] === 0x89 ? 'image/png' : u[0] === 0xFF ? 'image/jpeg' : u[0] === 0x47 ? 'image/gif' : u[0] === 0x52 ? 'image/webp' : u[0] === 0x3C ? 'image/svg+xml' : 'image/png';
        decoded = new Blob([u], { type }); prev.textContent = ''; prev.append(h('img', { src: objURL(decoded), alt: 'Decoded image' }));
      } catch { prev.textContent = 'That isn\'t valid Base64.'; decoded = null; }
    });
    decPanel.append(UI.panel('Base64 input', ta), UI.panel(h('span', null, 'Preview'), h('div', { class: 'stack' }, prev, h('div', { class: 'row' }, UI.btn('Download image', { icon: 'download', onClick: () => { if (!decoded) return toast('Paste Base64 data first.', 'warn'); const e = { 'image/jpeg': 'jpg', 'image/svg+xml': 'svg' }[decoded.type] || decoded.type.split('/')[1]; return saveBlob(decoded, 'decoded-image.' + e); } })))));
  },
});

tool({
  id: 'favicon-generator', cat: 'image', name: 'Favicon Generator', icon: 'star',
  desc: 'Make favicon.ico plus every PNG size and the web manifest a website needs.', kw: 'ico icon apple touch website app manifest',
  mount(root, T) {
    const SIZES = [16, 32, 48, 180, 192, 512];
    const prevRow = h('div', { class: 'row', css: 'gap:16px;align-items:flex-end' });
    const panel = UI.panel('Preview', prevRow); panel.hidden = true;
    let img = null, getO = null;
    const icon = (s, o) => { const c = makeCanvas(s, s), x = c.getContext('2d'); const r = o.radius / 100 * s / 2; x.beginPath(); x.roundRect ? x.roundRect(0, 0, s, s, r) : x.rect(0, 0, s, s); x.closePath(); if (o.bg !== 'none') { x.fillStyle = o.bgc; x.fill(); } x.clip(); const p = o.pad / 100 * s; const { w, h: hh } = imgSize(img); const k = Math.min((s - 2 * p) / w, (s - 2 * p) / hh); x.imageSmoothingQuality = 'high'; x.drawImage(img, (s - w * k) / 2, (s - hh * k) / 2, w * k, hh * k); return c; };
    const preview = () => { if (!img || !getO) return; const o = getO(); prevRow.textContent = ''; [16, 32, 48, 180].forEach(s => { const c = icon(s, o); c.style.cssText = `width:${Math.max(s, 32)}px;height:${Math.max(s, 32)}px;image-rendering:${s < 48 ? 'pixelated' : 'auto'};border-radius:4px`; prevRow.append(h('div', { css: 'text-align:center' }, c, h('div', { class: 'ptext' }, s + ' px'))); }); };
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, action: 'Generate favicons', actionIcon: 'sparkle', zipName: 'favicons.zip',
      sample: () => new File([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#0C9A89"/><path d="M20 34l8 8 16-18" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`], 'sample-mark.svg', { type: 'image/svg+xml' }),
      main(extra) { extra.append(panel); },
      async onFiles(files) { panel.hidden = !files.length; if (files.length) { img = await loadImg(files[0]); preview(); } },
      options(box) {
        const pad = UI.range('pad', { min: 0, max: 30, value: 6, fmt: v => v + '%' });
        const radius = UI.range('rad', { min: 0, max: 100, value: 22, fmt: v => v + '%' });
        const bg = UI.seg('bg', [['none', 'Transparent'], ['color', 'Solid color']], 'none');
        const bgc = UI.color('bgc', '#ffffff');
        const name = UI.input('name', { value: 'My Website' });
        box.append(UI.field('Padding', pad), UI.field('Corner rounding', radius), UI.field('Background', bg), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Background color'), bgc), UI.field('Site name (for manifest)', name));
        box.addEventListener('input', () => preview()); box.addEventListener('change', () => preview());
        getO = () => ({ pad: +pad.value, radius: +radius.value, bg: bg.value, bgc: bgc.value, name: name.value || 'Website' });
        return getO;
      },
      async run({ opts, out }) {
        out.add({ name: 'favicon.ico', blob: await Enc.ico([16, 32, 48].map(s => icon(s, opts))), note: '16, 32 and 48 px inside' });
        for (const s of SIZES) out.add({ name: s === 180 ? 'apple-touch-icon.png' : `favicon-${s}x${s}.png`, blob: await toBlob(icon(s, opts), 'image/png'), note: `${s}×${s}` });
        const man = { name: opts.name, short_name: opts.name.slice(0, 12), icons: [{ src: '/favicon-192x192.png', sizes: '192x192', type: 'image/png' }, { src: '/favicon-512x512.png', sizes: '512x512', type: 'image/png' }], theme_color: opts.bg === 'none' ? '#ffffff' : opts.bgc, background_color: '#ffffff', display: 'standalone' };
        out.add({ name: 'site.webmanifest.json', blob: new Blob([JSON.stringify(man, null, 2)], { type: 'application/json' }), note: 'rename to site.webmanifest' });
        out.add({ name: 'favicon-html-snippet.txt', blob: new Blob([`<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n`], { type: 'text/plain' }), note: 'paste into <head>' });
      },
    });
  },
});

tool({
  id: 'color-picker', cat: 'image', name: 'Image Color Picker', icon: 'palette',
  desc: 'Click any pixel to get its HEX, RGB and HSL, and pull a palette from a photo.', kw: 'eyedropper hex rgb palette extract dominant colors',
  mount(root, T) {
    let full = null;
    const disp = h('canvas', { css: 'max-width:100%;max-height:60vh;border-radius:8px;cursor:crosshair;display:block' });
    const sw = h('div', { css: 'width:64px;height:64px;border-radius:10px;border:1px solid var(--line);flex:none' });
    const vals = h('div', { class: 'kv', css: 'flex:1;min-width:0' });
    const pinned = h('div', { class: 'swatches' });
    const palBox = h('div', { class: 'swatches' });
    const panel = UI.panel('Click the image to pick a color', h('div', { class: 'stack' }, disp, h('div', { class: 'row', css: 'gap:14px;align-items:flex-start' }, sw, vals), h('div', { class: 'cap' }, 'Picked colors · click to copy'), pinned, h('div', { class: 'cap' }, 'Palette'), palBox)); panel.hidden = true;
    const show = (r, g, b) => {
      const hex = rgbHex(r, g, b), [hh, s, l] = rgbToHsl(r, g, b); sw.style.background = hex; vals.textContent = '';
      [['HEX', hex], ['RGB', `rgb(${r}, ${g}, ${b})`], ['HSL', `hsl(${hh}, ${s}%, ${l}%)`]].forEach(([k, v]) => vals.append(h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), UI.copyBtn(v, '')));
      return hex;
    };
    const at = e => { const r = disp.getBoundingClientRect(); const x = Math.floor((e.clientX - r.left) / r.width * full.width), y = Math.floor((e.clientY - r.top) / r.height * full.height); return full.getContext('2d').getImageData(clamp(x, 0, full.width - 1), clamp(y, 0, full.height - 1), 1, 1).data; };
    disp.addEventListener('pointermove', e => { if (full) { const d = at(e); show(d[0], d[1], d[2]); } });
    disp.addEventListener('click', e => { if (!full) return; const d = at(e); const hex = show(d[0], d[1], d[2]); pinned.prepend(swatch(hex)); });
    const swatch = hex => h('button', { type: 'button', class: 'sw', title: 'Copy ' + hex, onclick: () => copyText(hex) }, h('i', { css: `background:${hex}` }), hex);
    function palette(n) { const d = full.getContext('2d').getImageData(0, 0, full.width, full.height).data; const s = []; const st = Math.max(1, Math.floor(d.length / 4 / 40000)); for (let i = 0; i < d.length; i += 4 * st) if (d[i + 3] > 128) s.push((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); return medianCut(s, n).map(([r, g, b]) => rgbHex(r, g, b)); }
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, action: 'Save palette image', actionIcon: 'palette', sample: () => Samples.image('jpg', 20),
      main(extra) { extra.append(panel); },
      async onFiles(files) {
        panel.hidden = !files.length; if (!files.length) return;
        full = await fileToCanvas(files[0], 2400); disp.width = full.width; disp.height = full.height; disp.getContext('2d').drawImage(full, 0, 0);
        palBox.textContent = ''; palette(+cnt.value).forEach(hx => palBox.append(swatch(hx)));
        const c = full.getContext('2d').getImageData(full.width >> 1, full.height >> 1, 1, 1).data; show(c[0], c[1], c[2]);
      },
      options(box) { cnt = UI.select('n', [['5', '5 colors'], ['8', '8 colors'], ['12', '12 colors']], '8', () => { if (full) { palBox.textContent = ''; palette(+cnt.value).forEach(hx => palBox.append(swatch(hx))); } }); box.append(UI.field('Palette size', cnt)); return () => ({ n: +cnt.value }); },
      async run({ files, opts, out }) {
        const cols = palette(opts.n); const c = makeCanvas(cols.length * 160, 220), x = c.getContext('2d');
        cols.forEach((hx, i) => { x.fillStyle = hx; x.fillRect(i * 160, 0, 160, 170); x.fillStyle = '#fff'; x.fillRect(i * 160, 170, 160, 50); x.fillStyle = '#111'; x.font = '600 20px ui-monospace, monospace'; x.fillText(hx.toUpperCase(), i * 160 + 22, 203); });
        out.add({ name: baseName(files[0].name) + '-palette.png', blob: await toBlob(c, 'image/png'), big: true });
        out.add({ name: baseName(files[0].name) + '-palette.json', blob: new Blob([JSON.stringify(cols, null, 2)], { type: 'application/json' }) });
      },
    });
    var cnt;
  },
});
function rgbHex(r, g, b) { return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); }
function rgbToHsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let hh = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; } return [Math.round(hh), Math.round(s * 100), Math.round(l * 100)]; }

async function readExif(file) {
  try {
    const v = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return null;
    let o = 2;
    while (o < v.byteLength - 10) {
      const m = v.getUint16(o), len = v.getUint16(o + 2);
      if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = v.getUint16(t) === 0x4949, g16 = p => v.getUint16(p, le), g32 = p => v.getUint32(p, le);
        const ifd = t + g32(t + 4), n = g16(ifd), tags = {};
        for (let i = 0; i < n; i++) {
          const e = ifd + 2 + i * 12; if (e + 12 > v.byteLength) break;
          const tag = g16(e), type = g16(e + 2), cnt = g32(e + 4), sz = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 }[type] || 1) * cnt, vo = sz > 4 ? t + g32(e + 8) : e + 8;
          if (type === 2) { let s = ''; for (let k = 0; k < cnt - 1 && vo + k < v.byteLength; k++) s += String.fromCharCode(v.getUint8(vo + k)); tags[tag] = s.trim(); }
          else if (type === 3) tags[tag] = g16(vo); else if (type === 4) tags[tag] = g32(vo);
        }
        return { camera: [tags[0x10F], tags[0x110]].filter(Boolean).join(' '), date: tags[0x132], software: tags[0x131], gps: tags[0x8825] != null, orientation: tags[0x112] };
      }
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
      o += 2 + len;
    }
    return {};
  } catch { return {}; }
}
tool({
  id: 'remove-exif', cat: 'image', name: 'Remove Photo Metadata', icon: 'shield',
  desc: 'Strip EXIF data such as GPS location, camera and date before you share photos.', kw: 'exif gps location privacy clean metadata strip',
  mount(root, T) {
    const rep = h('div', { class: 'stack' }); const panel = UI.panel('What these photos reveal', rep); panel.hidden = true;
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, multiple: true, action: 'Remove metadata', actionIcon: 'shield', zipName: 'clean-photos.zip', sample: () => Samples.image('jpg'),
      main(extra) { extra.append(panel); },
      async onFiles(files) {
        panel.hidden = !files.length; rep.textContent = '';
        for (const f of files.slice(0, 30)) {
          const ex = await readExif(f);
          const items = ex ? [ex.gps && 'GPS location', ex.camera && 'Camera: ' + ex.camera, ex.date && 'Taken: ' + ex.date, ex.software && 'Software: ' + ex.software].filter(Boolean) : [];
          rep.append(h('div', { class: items.length ? (ex.gps ? 'err-box' : 'note') : 'ok-box' }, h('b', null, f.name), ' — ', items.length ? items.join(' · ') : ex ? 'no EXIF found' : 'non-JPEG: embedded text chunks will be removed'));
        }
      },
      note: 'JPEG and PNG photos are cleaned without re-compressing, so quality is untouched. Rotated photos and other formats are re-saved at 95% quality with the rotation baked in.',
      async run({ files, progress, out }) {
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; progress(i / files.length, f.name);
          const u8 = new Uint8Array(await f.arrayBuffer()); const ex = await readExif(f);
          let blob = null, note = 'lossless';
          if (u8[0] === 0xFF && (!ex || !ex.orientation || ex.orientation === 1)) blob = stripJpegMeta(u8);
          else if (u8[0] === 0x89) blob = stripPngMeta(u8);
          if (!blob) { const c = await fileToCanvas(f); blob = await encodeCanvas(c, keepFmt(f) === 'tiff' ? 'png' : keepFmt(f), .95); note = 're-saved'; }
          out.add({ name: baseName(f.name) + '-clean.' + (blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'), blob, orig: f.size, note });
        }
      },
    });
  },
});

tool({
  id: 'gif-maker', cat: 'image', name: 'GIF Maker', icon: 'film', pop: true,
  desc: 'Turn a set of images into an animated, looping GIF.', kw: 'animated gif animation slideshow frames',
  mount(root, T) {
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, multiple: true, sortable: true, min: 2, minMsg: 'Add at least two images for an animation.', action: 'Create GIF', actionIcon: 'film', sample: () => Samples.images(),
      options(box) {
        const delay = UI.range('delay', { min: 50, max: 3000, value: 600, step: 50, fmt: v => (v / 1000).toFixed(2) + ' s' });
        const w = UI.select('w', [['240', '240 px'], ['320', '320 px'], ['480', '480 px'], ['640', '640 px'], ['800', '800 px']], '480');
        const fit = UI.seg('fit', [['cover', 'Fill'], ['contain', 'Fit']], 'cover');
        const bg = UI.color('bg', '#ffffff');
        const loop = UI.check('loop', 'Loop forever', true), dither = UI.check('dither', 'Smoother colors (dithering)', true);
        box.append(UI.field('Time per frame', delay), UI.field('Width', w), UI.field('Framing', fit), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Background'), bg), loop);
        box.append(dither);
        return () => ({ delay: +delay.value, w: +w.value, fit: fit.value, bg: bg.value, loop: loop.checked, dither: dither.checked });
      },
      async run({ files, opts, progress, out }) {
        const imgs = []; for (const f of files) imgs.push(await loadImg(f));
        const s0 = imgSize(imgs[0]); const W = opts.w, H = Math.round(W * s0.h / s0.w);
        const frames = [];
        for (let i = 0; i < imgs.length; i++) {
          progress(i / imgs.length * .3, `Preparing frame ${i + 1}`);
          const c = makeCanvas(W, H), x = c.getContext('2d'); x.fillStyle = opts.bg; x.fillRect(0, 0, W, H);
          const { w, h: hh } = imgSize(imgs[i]); const k = opts.fit === 'cover' ? Math.max(W / w, H / hh) : Math.min(W / w, H / hh);
          const src = resizeCanvas(imgs[i], Math.round(w * k), Math.round(hh * k)); x.drawImage(src, (W - src.width) / 2, (H - src.height) / 2);
          frames.push({ data: x.getImageData(0, 0, W, H).data, delay: opts.delay });
        }
        const gif = await Enc.gif(frames, W, H, { loop: opts.loop ? 0 : 1, dither: opts.dither, onProgress: p => progress(.3 + p * .7, 'Encoding GIF') });
        out.add({ name: 'animation.gif', blob: gif, note: `${frames.length} frames · ${W}×${H}`, big: true });
      },
    });
  },
});

tool({
  id: 'blur-area', cat: 'image', name: 'Blur or Pixelate Area', icon: 'eraser',
  desc: 'Hide faces, plates or private details by pixelating, blurring or blacking out a region.', kw: 'censor hide redact privacy mosaic face license plate',
  mount(root, T) {
    let work = null; const hist = [];
    const stage = h('div', { class: 'stage' });
    const box = h('div', { class: 'sel-box', 'data-free': '1', css: 'left:30%;top:30%;width:30%;height:25%' }, ...['nw', 'ne', 'sw', 'se'].map(c => h('span', { class: 'hd ' + c, 'data-h': c })));
    dragBox(box, stage);
    let eff, str;
    const apply = () => {
      if (!work) return; const k = work.width / stage.clientWidth;
      const x0 = Math.round(box.offsetLeft * k), y0 = Math.round(box.offsetTop * k), w = Math.round(box.offsetWidth * k), hh = Math.round(box.offsetHeight * k);
      const x = work.getContext('2d'); hist.push(x.getImageData(0, 0, work.width, work.height)); if (hist.length > 15) hist.shift();
      const s = +str.value;
      if (eff.value === 'black') { x.fillStyle = '#000'; x.fillRect(x0, y0, w, hh); }
      else if (eff.value === 'pixel') { const b = Math.max(2, Math.round(Math.max(w, hh) / (42 - s * 2))); const t = makeCanvas(Math.max(1, w / b), Math.max(1, hh / b)); t.getContext('2d').drawImage(work, x0, y0, w, hh, 0, 0, t.width, t.height); x.imageSmoothingEnabled = false; x.drawImage(t, 0, 0, t.width, t.height, x0, y0, w, hh); x.imageSmoothingEnabled = true; }
      else { const t = makeCanvas(w, hh), tx = t.getContext('2d'); const r = s * Math.max(w, hh) / 120; if (supportsFilter) { tx.filter = `blur(${r}px)`; tx.drawImage(work, x0 - r * 2, y0 - r * 2, w + r * 4, hh + r * 4, -r * 2, -r * 2, w + r * 4, hh + r * 4); } else { const sm = makeCanvas(Math.max(1, w / r), Math.max(1, hh / r)); sm.getContext('2d').drawImage(work, x0, y0, w, hh, 0, 0, sm.width, sm.height); tx.drawImage(sm, 0, 0, w, hh); } x.drawImage(t, x0, y0); }
    };
    const panel = UI.panel(h('span', null, 'Move the box over what to hide, then press Apply'), h('div', { class: 'stack' }, h('div', { css: 'display:grid;place-items:center' }, stage),
      h('div', { class: 'row' }, UI.btn('Apply to selection', { icon: 'check', onClick: apply }), UI.btn('Undo', { kind: 'ghost', icon: 'reset', onClick: () => { const d = hist.pop(); if (d) work.getContext('2d').putImageData(d, 0, 0); } })))); panel.hidden = true;
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, action: 'Save image', actionIcon: 'download', sample: () => Samples.image('jpg'),
      main(extra) { extra.append(panel); },
      async onFiles(files) { panel.hidden = !files.length; if (!files.length) return; work = await fileToCanvas(files[0], 4000); work.style.cssText = 'max-width:100%;max-height:65vh;display:block;border-radius:6px'; hist.length = 0; stage.textContent = ''; stage.append(work, box); },
      options(o) { eff = UI.seg('eff', [['pixel', 'Pixelate'], ['blur', 'Blur'], ['black', 'Black bar']], 'pixel'); str = UI.range('str', { min: 1, max: 20, value: 12 }); o.append(UI.field('Effect', eff), UI.field('Strength', str), h('p', { class: 'hint' }, 'Apply as many times as you like on different areas.')); return () => ({}); },
      async run({ files, out }) { const fmt = keepFmt(files[0]); out.add({ name: baseName(files[0].name) + '-redacted.' + fmt, blob: await encodeCanvas(work, fmt, .92), big: true }); },
    });
  },
});

tool({
  id: 'merge-images', cat: 'image', name: 'Combine Images', icon: 'grid',
  desc: 'Join photos side by side, stacked, or in a grid collage with gaps and a background.', kw: 'collage join stitch side by side combine grid',
  mount(root, T) {
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, multiple: true, sortable: true, min: 2, minMsg: 'Add at least two images to combine.', action: 'Combine', actionIcon: 'grid', sample: () => Samples.images(),
      options(box) {
        const lay = UI.seg('lay', [['h', 'Side by side'], ['v', 'Stacked'], ['g', 'Grid']], 'h', v => cf.hidden = v !== 'g');
        const cols = UI.num('cols', 2, { min: 1, max: 10 }); const cf = UI.field('Columns', cols); cf.hidden = true;
        const gap = UI.range('gap', { min: 0, max: 80, value: 12, fmt: v => v + ' px' });
        const size = UI.select('size', [['800', '800 px'], ['1200', '1200 px'], ['1600', '1600 px'], ['2400', '2400 px']], '1200');
        const bg = UI.color('bg', '#ffffff'); const fmt = UI.seg('fmt', [['jpg', 'JPG'], ['png', 'PNG']], 'jpg');
        box.append(UI.field('Layout', lay), cf, UI.field('Gap', gap), UI.field('Cell size', size, 'Each image is scaled to this height (side by side) or width (stacked and grid).'), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Background'), bg), UI.field('Format', fmt));
        return () => ({ lay: lay.value, cols: Math.max(1, +cols.value || 2), gap: +gap.value, size: +size.value, bg: bg.value, fmt: fmt.value });
      },
      async run({ files, opts, progress, out }) {
        const imgs = []; for (const f of files) imgs.push(await loadImg(f));
        const S = opts.size, g = opts.gap; let c, x;
        if (opts.lay === 'h') {
          const ws = imgs.map(i => { const s = imgSize(i); return Math.round(s.w * S / s.h); }); c = makeCanvas(ws.reduce((a, b) => a + b, 0) + g * (imgs.length + 1), S + 2 * g); x = c.getContext('2d'); x.fillStyle = opts.bg; x.fillRect(0, 0, c.width, c.height);
          let px = g; imgs.forEach((im, i) => { x.drawImage(resizeCanvas(im, ws[i], S), px, g); px += ws[i] + g; });
        } else if (opts.lay === 'v') {
          const hs = imgs.map(i => { const s = imgSize(i); return Math.round(s.h * S / s.w); }); c = makeCanvas(S + 2 * g, hs.reduce((a, b) => a + b, 0) + g * (imgs.length + 1)); x = c.getContext('2d'); x.fillStyle = opts.bg; x.fillRect(0, 0, c.width, c.height);
          let py = g; imgs.forEach((im, i) => { x.drawImage(resizeCanvas(im, S, hs[i]), g, py); py += hs[i] + g; });
        } else {
          const cols = Math.min(opts.cols, imgs.length), rows = Math.ceil(imgs.length / cols), cell = Math.round(S / cols * 1.2);
          c = makeCanvas(cols * cell + (cols + 1) * g, rows * cell + (rows + 1) * g); x = c.getContext('2d'); x.fillStyle = opts.bg; x.fillRect(0, 0, c.width, c.height);
          imgs.forEach((im, i) => { const { w, h: hh } = imgSize(im), k = Math.max(cell / w, cell / hh), src = resizeCanvas(im, Math.round(w * k), Math.round(hh * k)); const cx = g + (i % cols) * (cell + g), cy = g + Math.floor(i / cols) * (cell + g); x.save(); x.beginPath(); x.rect(cx, cy, cell, cell); x.clip(); x.drawImage(src, cx + (cell - src.width) / 2, cy + (cell - src.height) / 2); x.restore(); });
        }
        progress(.9, 'Encoding');
        out.add({ name: 'combined.' + opts.fmt, blob: await encodeCanvas(c, opts.fmt, .92), note: `${c.width}×${c.height}`, big: true });
      },
    });
  },
});

tool({
  id: 'meme-maker', cat: 'image', name: 'Add Text to Image', icon: 'smile',
  desc: 'Put bold captions on a photo, meme-style, with outline and size controls.', kw: 'meme caption text overlay generator',
  mount(root, T) {
    liveImageTool(root, T, {
      action: 'Save image', actionIcon: 'download', suffix: 'captioned',
      options(box) {
        const top = UI.input('top', { value: 'WHEN THE PDF FINALLY MERGES' }), bot = UI.input('bot', { value: 'WITHOUT UPLOADING ANYTHING' });
        const size = UI.range('size', { min: 3, max: 16, value: 8, fmt: v => v + '%' });
        const col = UI.color('col', '#ffffff'), stroke = UI.color('stroke', '#000000');
        const upper = UI.check('up', 'ALL CAPS', true);
        box.append(UI.field('Top text', top), UI.field('Bottom text', bot), UI.field('Text size', size), h('div', { class: 'row', css: 'gap:14px' }, h('span', { class: 'lbl' }, 'Fill'), col, h('span', { class: 'lbl' }, 'Outline'), stroke), upper);
        return () => ({ top: top.value, bot: bot.value, size: +size.value / 100, col: col.value, stroke: stroke.value, upper: upper.checked });
      },
      render(img, o, c, k) {
        const { w, h: hh } = imgSize(img); c.width = Math.round(w * k); c.height = Math.round(hh * k);
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
        const fs = c.width * o.size; x.font = `${fs}px Anton, "Noto Sans Devanagari", Impact, "Arial Black", sans-serif`; x.textAlign = 'center'; x.lineJoin = 'round';
        x.lineWidth = fs * .14; x.strokeStyle = o.stroke; x.fillStyle = o.col;
        const draw = (t, base, y) => { if (!t) return; t = o.upper ? t.toUpperCase() : t; const lines = wrapLines(t, s => x.measureText(s).width, c.width * .92); const lh = fs * 1.08; lines.forEach((ln, i) => { const yy = base === 'top' ? y + fs + i * lh : y - (lines.length - 1 - i) * lh; x.strokeText(ln, c.width / 2, yy); x.fillText(ln, c.width / 2, yy); }); };
        draw(o.top, 'top', c.height * .03); draw(o.bot, 'bot', c.height * .96);
      },
    });
    document.fonts && document.fonts.load('40px Anton').catch(() => {});
  },
});

tool({
  id: 'round-image', cat: 'image', name: 'Rounded Corners & Border', icon: 'circle',
  desc: 'Round corners, crop to a circle for profile pictures, and add a border.', kw: 'circle profile avatar border frame round corners',
  mount(root, T) {
    liveImageTool(root, T, {
      multiple: true, action: 'Apply to all', actionIcon: 'circle', suffix: 'rounded', fmt: () => 'png',
      options(box) {
        const shape = UI.seg('shape', [['round', 'Rounded'], ['circle', 'Circle']], 'round');
        const rad = UI.range('rad', { min: 0, max: 50, value: 12, fmt: v => v + '%' });
        const bw = UI.range('bw', { min: 0, max: 10, value: 2, step: .5, fmt: v => v + '%' });
        const bc = UI.color('bc', '#FFB020');
        box.append(UI.field('Shape', shape), UI.field('Corner radius', rad), UI.field('Border width', bw), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Border color'), bc), h('p', { class: 'hint' }, 'Saved as PNG so the corners stay transparent.'));
        return () => ({ shape: shape.value, rad: +rad.value / 100, bw: +bw.value / 100, bc: bc.value });
      },
      render(img, o, c, k) {
        let { w, h: hh } = imgSize(img); w *= k; hh *= k;
        const s = o.shape === 'circle' ? Math.min(w, hh) : 0; c.width = Math.round(s || w); c.height = Math.round(s || hh);
        const x = c.getContext('2d'), W = c.width, H = c.height, b = Math.min(W, H) * o.bw;
        const path = (inset) => { x.beginPath(); if (o.shape === 'circle') x.arc(W / 2, H / 2, W / 2 - inset, 0, Math.PI * 2); else { const r = Math.max(0, Math.min(W, H) * o.rad - inset); x.roundRect ? x.roundRect(inset, inset, W - 2 * inset, H - 2 * inset, r) : x.rect(inset, inset, W - 2 * inset, H - 2 * inset); } x.closePath(); };
        x.save(); path(0); x.clip();
        if (s) { const n = natSize(img), side = Math.min(n.w, n.h); x.drawImage(img, (n.w - side) / 2, (n.h - side) / 2, side, side, 0, 0, W, H); } else x.drawImage(img, 0, 0, W, H);
        x.restore();
        if (b > 0) { x.lineWidth = b; x.strokeStyle = o.bc; path(b / 2); x.stroke(); }
      },
    });
  },
});

/* Lossless metadata removal: drop EXIF/XMP/IPTC/comment segments without re-encoding. */
function stripJpegMeta(u8) {
  if (u8[0] !== 0xFF || u8[1] !== 0xD8) return null;
  const parts = [u8.subarray(0, 2)]; let o = 2;
  while (o < u8.length - 4) {
    if (u8[o] !== 0xFF) return null;
    const m = u8[o + 1];
    if (m === 0xDA) { parts.push(u8.subarray(o)); return new Blob(parts, { type: 'image/jpeg' }); }
    const len = (u8[o + 2] << 8) | u8[o + 3], seg = u8.subarray(o, o + 2 + len);
    const app = m >= 0xE0 && m <= 0xEF, icc = m === 0xE2 && String.fromCharCode(...u8.subarray(o + 4, o + 15)) === 'ICC_PROFILE';
    if (app ? (m === 0xE0 || m === 0xEE || icc) : m !== 0xFE) parts.push(seg);
    o += 2 + len;
  }
  return null;
}
function stripPngMeta(u8) {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10]; if (!sig.every((v, i) => u8[i] === v)) return null;
  const parts = [u8.subarray(0, 8)], drop = new Set(['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME']), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let o = 8;
  while (o + 8 <= u8.length) { const len = dv.getUint32(o), type = String.fromCharCode(...u8.subarray(o + 4, o + 8)), end = o + 12 + len; if (!drop.has(type)) parts.push(u8.subarray(o, end)); o = end; if (type === 'IEND') break; }
  return new Blob(parts, { type: 'image/png' });
}

tool({
  id: 'ocr-image', cat: 'image', name: 'Image to Text (OCR)', icon: 'scan', hi: true,
  desc: 'Copy text from photos, screenshots and scans in Hindi, English and 12 more Indian languages.', kw: 'ocr photo to text extract recognise recognize hindi screenshot scan picture',
  mount(root, T) {
    preload('tesseract');
    const res = ocrTextPanel();
    UI.fileTool(root, T, {
      accept: IMG_ACCEPT, multiple: true, sortable: true, action: 'Read text', actionIcon: 'scan', sample: () => Samples.scanImage(),
      note: 'The first run downloads the OCR engine and language data (about 2–15 MB per language). Later runs start quickly.',
      main(extra) { extra.append(res.panel); },
      options: box => ocrOptions(box, false),
      async run({ files, opts, progress, out }) {
        const txt = await ocrToOutputs(files.length, async i => {
          let c = await fileToCanvas(files[i], 3200);
          if (Math.max(c.width, c.height) < 1100) { const k = 1600 / Math.max(c.width, c.height); c = resizeCanvas(c, c.width * k, c.height * k, '#ffffff'); }
          return { canvas: c, wPt: c.width * .75, hPt: c.height * .75, label: files[i].name };
        }, opts, progress, out, files.length > 1 ? 'images' : baseName(files[0].name));
        res.show(txt);
      },
    });
  },
});
