/* Audio & video tools — Web Audio decode, WAV/MP3 encode, canvas frame capture, MediaRecorder re-encode. */
'use strict';
const AUDIO_ACCEPT = 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.weba,.webm,.amr';
const VIDEO_ACCEPT = 'video/*,.mp4,.webm,.mov,.m4v,.mkv,.ogv';

function audioOptions(box, { trimHint } = {}) {
  const fmt = UI.seg('fmt', [['mp3', 'MP3'], ['wav', 'WAV']], 'mp3', v => brf.hidden = v !== 'mp3');
  const br = UI.select('br', [['96', '96 kbps · voice'], ['128', '128 kbps · standard'], ['192', '192 kbps · high'], ['256', '256 kbps'], ['320', '320 kbps · best']], '192');
  const brf = UI.field('Bitrate', br);
  const ch = UI.seg('ch', [['keep', 'Keep channels'], ['mono', 'Mono']], 'keep');
  const sr = UI.select('sr', [['44100', '44.1 kHz · CD'], ['48000', '48 kHz · video'], ['22050', '22 kHz · small'], ['16000', '16 kHz · speech']], '44100');
  box.append(UI.field('Format', fmt), brf, UI.field('Channels', ch), UI.field('Sample rate', sr), trimHint && h('p', { class: 'hint' }, trimHint));
  return () => ({ fmt: fmt.value, br: +br.value, mono: ch.value === 'mono', sr: +sr.value });
}
async function encodeAudio(ab, o, onP) { return o.fmt === 'wav' ? Enc.wav(ab) : Enc.mp3(ab, o.br, onP); }

tool({
  id: 'audio-converter', cat: 'media', name: 'Audio Converter', icon: 'music', pop: true,
  desc: 'Convert M4A, WAV, OGG, FLAC, WebM and more to MP3 or WAV.', kw: 'mp3 wav m4a ogg flac convert audio format',
  mount(root, T) {
    preload('lame');
    UI.fileTool(root, T, {
      accept: AUDIO_ACCEPT, multiple: true, action: 'Convert audio', actionIcon: 'music', sample: () => Samples.audio(), zipName: 'converted-audio.zip',
      options: box => audioOptions(box),
      async run({ files, opts, progress, out }) {
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; const P = (a, t) => progress((i + a) / files.length, `${f.name}: ${t}`);
          P(.05, 'decoding'); let ab = await decodeAudio(f, opts.sr);
          if (opts.mono && ab.numberOfChannels > 1) ab = sliceAudio(ab, 0, ab.duration, { mono: true });
          const b = await encodeAudio(ab, opts, p => P(.1 + p * .9, 'encoding'));
          out.add({ name: withExt(f.name, opts.fmt), blob: b, orig: f.size, note: fmtTime(ab.duration) });
        }
      },
    });
  },
});

tool({
  id: 'video-to-audio', cat: 'media', name: 'Video to MP3', icon: 'music', pop: true,
  desc: 'Extract the soundtrack from MP4, MOV or WebM video as MP3 or WAV.', kw: 'extract audio from video mp4 to mp3 sound rip',
  mount(root, T) {
    preload('lame');
    UI.fileTool(root, T, {
      accept: VIDEO_ACCEPT, multiple: true, action: 'Extract audio', actionIcon: 'music', sample: () => Samples.video(), zipName: 'extracted-audio.zip',
      hint: 'Accepts MP4, WebM, MOV and M4V',
      options: box => audioOptions(box),
      async run({ files, opts, progress, out }) {
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; const P = (a, t) => progress((i + a) / files.length, `${f.name}: ${t}`);
          P(.05, 'reading soundtrack'); let ab = await decodeAudio(f, opts.sr);
          if (opts.mono && ab.numberOfChannels > 1) ab = sliceAudio(ab, 0, ab.duration, { mono: true });
          out.add({ name: withExt(f.name, opts.fmt), blob: await encodeAudio(ab, opts, p => P(.1 + p * .9, 'encoding')), note: fmtTime(ab.duration) });
        }
      },
    });
  },
});

tool({
  id: 'audio-cutter', cat: 'media', name: 'Audio Cutter', icon: 'scissors', pop: true,
  desc: 'Trim a song or recording, add fades and volume, and save a ringtone or clip.', kw: 'trim cut ringtone clip mp3 cutter fade volume',
  mount(root, T) {
    preload('lame');
    let ab = null, sel = [0.1, 0.6], ac = null, srcNode = null, playing = false;
    const wave = h('canvas', { class: 'wave', 'aria-label': 'Waveform. Drag to choose the part to keep.' });
    const sIn = UI.num('start', 0, { min: 0, step: .1 }), eIn = UI.num('end', 0, { min: 0, step: .1 });
    const durEl = h('span', { class: 'rv' });
    const playBtn = UI.btn('Play selection', { kind: 'dark', small: true, icon: 'play' });
    const panel = UI.panel(h('span', null, 'Drag across the waveform to choose the part to keep'), h('div', { class: 'stack' }, wave,
      h('div', { class: 'row between' }, h('div', { class: 'row' }, UI.field('Start (s)', sIn), UI.field('End (s)', eIn)), h('div', { class: 'row' }, h('span', { class: 'hint' }, 'Length'), durEl, playBtn)))); panel.hidden = true;
    const redraw = () => { if (!ab) return; drawWave(wave, ab, sel); sIn.value = (sel[0] * ab.duration).toFixed(2); eIn.value = (sel[1] * ab.duration).toFixed(2); durEl.textContent = fmtTime((sel[1] - sel[0]) * ab.duration); };
    const fromInputs = () => { if (!ab) return; const a = clamp(+sIn.value / ab.duration, 0, 1), b = clamp(+eIn.value / ab.duration, 0, 1); sel = a < b ? [a, b] : [b, a]; drawWave(wave, ab, sel); durEl.textContent = fmtTime((sel[1] - sel[0]) * ab.duration); };
    sIn.addEventListener('change', fromInputs); eIn.addEventListener('change', fromInputs);
    let drag = null;
    wave.addEventListener('pointerdown', e => {
      if (!ab) return; wave.setPointerCapture(e.pointerId);
      const r = wave.getBoundingClientRect(), t = (e.clientX - r.left) / r.width, tol = (IS_TOUCH ? 24 : 10) / r.width;
      drag = Math.abs(t - sel[0]) < tol ? 'a' : Math.abs(t - sel[1]) < tol ? 'b' : 'new';
      if (drag === 'new') { sel = [t, t]; drag = 'b'; } redraw();
    });
    wave.addEventListener('pointermove', e => {
      const r = wave.getBoundingClientRect(), t = clamp((e.clientX - r.left) / r.width, 0, 1);
      if (!drag) { if (ab) wave.style.cursor = (Math.abs(t - sel[0]) < 10 / r.width || Math.abs(t - sel[1]) < 10 / r.width) ? 'ew-resize' : 'crosshair'; return; }
      if (drag === 'a') sel[0] = Math.min(t, sel[1]); else sel[1] = Math.max(t, sel[0]); redraw();
    });
    wave.addEventListener('pointerup', () => { drag = null; if (sel[1] - sel[0] < .002) { sel = [0, 1]; redraw(); } });
    const stop = () => { if (srcNode) { try { srcNode.stop(); } catch {} srcNode = null; } playing = false; playBtn.querySelector('span').textContent = 'Play selection'; };
    playBtn.addEventListener('click', async () => {
      if (!ab) return; if (playing) return stop();
      ac = ac || new AudioContext(); await ac.resume();
      const o = getO(); const clip = sliceAudio(ab, sel[0] * ab.duration, sel[1] * ab.duration, { gain: o.gain, fadeIn: o.fin, fadeOut: o.fout });
      srcNode = ac.createBufferSource(); srcNode.buffer = clip; srcNode.connect(ac.destination); srcNode.onended = stop; srcNode.start();
      playing = true; playBtn.querySelector('span').textContent = 'Stop';
    });
    T.onCleanup(() => { stop(); ac && ac.close(); });
    window.addEventListener('resize', redraw); T.onCleanup(() => window.removeEventListener('resize', redraw));
    let getO;
    UI.fileTool(root, T, {
      accept: AUDIO_ACCEPT + ',' + VIDEO_ACCEPT, action: 'Cut & save', actionIcon: 'scissors', sample: () => Samples.audio(),
      main(extra) { extra.append(panel); },
      async onFiles(files) { stop(); panel.hidden = !files.length; if (!files.length) return; ab = await decodeAudio(files[0]); sel = [0.1, 0.6]; requestAnimationFrame(redraw); },
      options(box) {
        const fin = UI.range('fin', { min: 0, max: 10, value: 0.5, step: .1, fmt: v => v + ' s' }), fout = UI.range('fout', { min: 0, max: 10, value: 1, step: .1, fmt: v => v + ' s' });
        const gain = UI.range('gain', { min: 10, max: 300, value: 100, step: 5, fmt: v => v + '%' });
        box.append(UI.field('Fade in', fin), UI.field('Fade out', fout), UI.field('Volume', gain));
        const a = audioOptions(box);
        getO = () => Object.assign(a(), { fin: +fin.value, fout: +fout.value, gain: +gain.value / 100 });
        return getO;
      },
      async run({ files, opts, progress, out }) {
        if (!ab) throw new Error('The audio is still loading.');
        let clip = sliceAudio(ab, sel[0] * ab.duration, sel[1] * ab.duration, { gain: opts.gain, fadeIn: opts.fin, fadeOut: opts.fout, mono: opts.mono });
        if (opts.sr !== ab.sampleRate) { const oc = new OfflineAudioContext(clip.numberOfChannels, Math.ceil(clip.duration * opts.sr), opts.sr); const s = oc.createBufferSource(); s.buffer = clip; s.connect(oc.destination); s.start(); clip = await oc.startRendering(); }
        out.add({ name: `${baseName(files[0].name)}-cut.${opts.fmt}`, blob: await encodeAudio(clip, opts, p => progress(p, 'Encoding')), note: fmtTime(clip.duration) });
      },
    });
  },
});

/* Video helpers */
async function openVideo(file) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = objURL(file);
  await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error(`This browser can't play ${file.name}. Try MP4 (H.264) or WebM.`)); });
  if (!isFinite(v.duration)) { v.currentTime = 1e9; await new Promise(r => v.ondurationchange = r); v.currentTime = 0; }
  return v;
}
function seek(v, t) { return new Promise(res => { const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = Math.min(t, Math.max(0, v.duration - 0.01)); }); }
function videoPreview(extra) {
  const v = h('video', { controls: true, playsinline: true, css: 'width:100%;max-height:52vh;border-radius:8px;background:#000;display:block' });
  const info = h('div', { class: 'ptext', css: 'margin-top:8px' });
  const panel = UI.panel('Preview', v, info); panel.hidden = true; extra.append(panel);
  return {
    v, info, panel,
    async load(f) { panel.hidden = !f; if (!f) return; v.src = objURL(f); await new Promise(r => { v.onloadedmetadata = r; v.onerror = r; }); info.textContent = v.videoWidth ? `${v.videoWidth}×${v.videoHeight}${isFinite(v.duration) ? ' · ' + fmtTime(v.duration) : ''}` : 'Preview not available in this browser'; },
  };
}

tool({
  id: 'video-to-gif', cat: 'media', name: 'Video to GIF', icon: 'film', pop: true,
  desc: 'Turn a short part of a video into a looping animated GIF.', kw: 'gif from video animation clip mp4 to gif',
  mount(root, T) {
    let pv, st, du;
    UI.fileTool(root, T, {
      accept: VIDEO_ACCEPT, action: 'Make GIF', actionIcon: 'film', sample: () => Samples.video(),
      main(extra) { pv = videoPreview(extra); pv.v.addEventListener('timeupdate', () => { if (st && document.activeElement !== st) st.value = pv.v.currentTime.toFixed(1); }); },
      async onFiles(files) { await pv.load(files[0]); if (files[0]) { st.value = 0; du.value = Math.min(4, Math.floor(pv.v.duration || 4)); } },
      options(box) {
        st = UI.num('st', 0, { min: 0, step: .1 }); du = UI.num('du', 4, { min: .5, max: 30, step: .5 });
        const fps = UI.select('fps', [['6', '6 fps · small'], ['10', '10 fps'], ['15', '15 fps · smooth'], ['20', '20 fps']], '10');
        const w = UI.select('w', [['240', '240 px'], ['320', '320 px'], ['480', '480 px'], ['640', '640 px'], ['800', '800 px']], '480');
        const dither = UI.check('dither', 'Smoother colors (dithering)', true);
        box.append(dither, h('div', { class: 'split' }, UI.field('Start (s)', st), UI.field('Length (s)', du)), h('p', { class: 'hint' }, 'Tip: play the preview and pause where the GIF should start — the start time follows it.'), UI.field('Frame rate', fps), UI.field('Width', w));
        return () => ({ st: +st.value || 0, du: clamp(+du.value || 4, .5, 30), fps: +fps.value, w: +w.value, dither: dither.checked });
      },
      async run({ files, opts, progress, out }) {
        const v = await openVideo(files[0]); const W = opts.w, H = Math.round(W * v.videoHeight / v.videoWidth / 2) * 2;
        const n = Math.max(2, Math.round(opts.du * opts.fps)), c = makeCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }), frames = [];
        for (let i = 0; i < n; i++) {
          const t = opts.st + i / opts.fps; if (t > v.duration) break;
          await seek(v, t); x.drawImage(v, 0, 0, W, H);
          frames.push({ data: x.getImageData(0, 0, W, H).data, delay: 1000 / opts.fps });
          progress(i / n * .45, `Capturing frame ${i + 1} of ${n}`);
        }
        const gif = await Enc.gif(frames, W, H, { dither: opts.dither, onProgress: p => progress(.45 + p * .55, 'Encoding GIF') });
        out.add({ name: baseName(files[0].name) + '.gif', blob: gif, note: `${frames.length} frames · ${W}×${H}`, big: true });
      },
    });
  },
});

tool({
  id: 'video-frames', cat: 'media', name: 'Video Frame Grabber', icon: 'camera',
  desc: 'Save stills from a video: the current frame, one every few seconds, or evenly spaced shots.', kw: 'screenshot thumbnail still snapshot extract frames',
  mount(root, T) {
    let pv;
    UI.fileTool(root, T, {
      accept: VIDEO_ACCEPT, action: 'Grab frames', actionIcon: 'camera', sample: () => Samples.video(), zipName: 'video-frames.zip',
      main(extra) { pv = videoPreview(extra); },
      onFiles(files) { pv.load(files[0]); },
      options(box) {
        const mode = UI.seg('mode', [['cur', 'Current frame'], ['every', 'Every N sec'], ['count', 'N frames']], 'cur', v => { ef.hidden = v !== 'every'; cf.hidden = v !== 'count'; });
        const every = UI.num('every', 1, { min: .1, step: .1 }), count = UI.num('count', 8, { min: 1, max: 200 });
        const ef = UI.field('Interval (seconds)', every), cf = UI.field('Number of frames', count); ef.hidden = cf.hidden = true;
        const fmt = UI.seg('fmt', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], 'jpg');
        box.append(UI.field('Capture', mode), ef, cf, UI.field('Format', fmt), h('p', { class: 'hint' }, 'Current frame uses the position of the preview player.'));
        return () => ({ mode: mode.value, every: Math.max(.1, +every.value || 1), count: clamp(+count.value || 8, 1, 200), fmt: fmt.value });
      },
      async run({ files, opts, progress, out }) {
        const v = await openVideo(files[0]); const c = makeCanvas(v.videoWidth, v.videoHeight), x = c.getContext('2d');
        let times = [];
        if (opts.mode === 'cur') times = [pv.v.currentTime || 0];
        else if (opts.mode === 'every') for (let t = 0; t < v.duration && times.length < 500; t += opts.every) times.push(t);
        else times = Array.from({ length: opts.count }, (_, i) => (i + .5) * v.duration / opts.count);
        for (let i = 0; i < times.length; i++) {
          await seek(v, times[i]); x.drawImage(v, 0, 0);
          out.add({ name: `${baseName(files[0].name)}-${times[i].toFixed(2).replace('.', 's')}.${opts.fmt}`, blob: await encodeCanvas(c, opts.fmt, .92), note: fmtTime(times[i]) });
          progress((i + 1) / times.length, `Frame ${i + 1} of ${times.length}`);
        }
      },
    });
  },
});

/* Real-time re-encode with MediaRecorder (canvas video + Web Audio soundtrack). */
async function reencodeVideo(file, o, progress) {
  if (!window.MediaRecorder) throw new Error('This browser can\'t record video. Try Chrome, Edge or Firefox.');
  const v = document.createElement('video'); v.src = objURL(file); v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
  await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error(`This browser can't play ${file.name}.`)); });
  const sw = v.videoWidth, sh = v.videoHeight, k = o.height && sh > o.height ? o.height / sh : 1;
  const W = Math.round(sw * k / 2) * 2, H = Math.round(sh * k / 2) * 2;
  const c = makeCanvas(W, H), x = c.getContext('2d');
  const stream = c.captureStream(o.fps || 30);
  let ac = null;
  if (o.audio) {
    try {
      ac = new AudioContext(); const src = ac.createMediaElementSource(v); const dest = ac.createMediaStreamDestination(); src.connect(dest);
      await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 800))]);
      if (ac.state === 'running') dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      else { ac.close(); ac = null; v.muted = true; toast('Sound could not be captured here, so the video is saved without audio.', 'warn', 6000); }
    } catch { ac = null; v.muted = true; }
  }
  else v.muted = true;
  const hasAudio = stream.getAudioTracks().length > 0;
  const types = o.container === 'mp4' ? (hasAudio ? ['video/mp4;codecs=avc1,opus', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4'] : ['video/mp4;codecs=avc1', 'video/mp4']) : (hasAudio ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'] : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']);
  const mime = types.find(t => MediaRecorder.isTypeSupported(t));
  if (!mime) throw new Error(o.container === 'mp4' ? 'This browser can\'t record MP4. Choose WebM instead.' : 'This browser can\'t record WebM.');
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: o.vbr, audioBitsPerSecond: 128000 });
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const stopped = new Promise(r => rec.onstop = r);
  const t0 = o.start || 0, t1 = o.end && o.end < v.duration ? o.end : v.duration;
  if (t0 > 0) await new Promise(r => { v.onseeked = r; v.currentTime = t0; });
  let finish; const finished = new Promise(r => finish = r); v.onended = () => finish();
  const draw = () => { x.drawImage(v, 0, 0, W, H); progress((v.currentTime - t0) / (t1 - t0), `Re-encoding in real time · ${fmtTime(v.currentTime - t0)} of ${fmtTime(t1 - t0)}`); if (v.currentTime >= t1 - 0.02) { v.pause(); finish(); return; } if (!v.ended) (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(draw) : requestAnimationFrame(draw)); };
  rec.start(500);
  try { await v.play(); } catch { rec.stop(); throw new Error('Playback was blocked. Click the button again to start.'); }
  draw();
  await finished;
  rec.stop(); await stopped; stream.getTracks().forEach(t => t.stop()); ac && ac.close();
  if (!chunks.some(c => c.size)) throw new Error('The recording came out empty. Keep this tab visible while it runs, or try WebM.');
  const out = new Blob(chunks, { type: mime.split(';')[0] });
  const check = document.createElement('video'); check.muted = true; check.src = URL.createObjectURL(out);
  const ok = await new Promise(r => { check.onloadedmetadata = () => r(check.videoWidth > 0); check.onerror = () => r(false); setTimeout(() => r(false), 5000); });
  URL.revokeObjectURL(check.src);
  if (!ok || out.size < 2048) throw new Error(`This browser produced an unplayable ${o.container.toUpperCase()} file. Choose ${o.container === 'mp4' ? 'WebM' : 'MP4'} and try again.`);
  return { blob: out, W, H, ext: mime.includes('mp4') ? 'mp4' : 'webm' };
}
function videoEncodeOptions(box, { audioDefault = true, showAudio = true } = {}) {
  const canMp4 = window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('video/mp4');
  const cont = UI.seg('cont', canMp4 ? [['mp4', 'MP4'], ['webm', 'WebM']] : [['webm', 'WebM']], canMp4 && !audioDefault ? 'mp4' : 'webm');
  const res = UI.select('res', [['0', 'Keep resolution'], ['1080', '1080p'], ['720', '720p'], ['480', '480p'], ['360', '360p']], '720');
  const q = UI.seg('q', [['4000000', 'High'], ['1800000', 'Medium'], ['800000', 'Small']], '1800000');
  const audio = UI.check('audio', 'Keep sound', audioDefault);
  box.append(UI.field('Format', cont), UI.field('Resolution', res), UI.field('Quality', q), showAudio && audio, h('p', { class: 'note' }, 'This runs in real time while the video plays silently in the background, so a 2-minute video takes about 2 minutes. Keep this tab open.'));
  return () => ({ container: cont.value, height: +res.value, vbr: +q.value, audio: showAudio ? audio.checked : audioDefault });
}

tool({
  id: 'video-compress', cat: 'media', name: 'Compress Video', icon: 'video',
  desc: 'Shrink a video by lowering resolution and bitrate, saved as MP4 or WebM.', kw: 'reduce video size smaller mp4 webm convert resize',
  mount(root, T) {
    let pv;
    UI.fileTool(root, T, {
      accept: VIDEO_ACCEPT, action: 'Compress video', actionIcon: 'compress', sample: () => Samples.video(),
      main(extra) { pv = videoPreview(extra); }, onFiles(files) { pv.load(files[0]); },
      options: box => videoEncodeOptions(box),
      async run({ files, opts, progress, out }) {
        const r = await reencodeVideo(files[0], opts, progress);
        out.add({ name: `${baseName(files[0].name)}-${r.H}p.${r.ext}`, blob: r.blob, orig: files[0].size, note: `${r.W}×${r.H}` });
      },
    });
  },
});

tool({
  id: 'mute-video', cat: 'media', name: 'Mute Video', icon: 'mute',
  desc: 'Remove the sound track from a video and keep the picture.', kw: 'remove audio silent no sound strip audio',
  mount(root, T) {
    let pv;
    UI.fileTool(root, T, {
      accept: VIDEO_ACCEPT, action: 'Remove sound', actionIcon: 'mute', sample: () => Samples.video(),
      main(extra) { pv = videoPreview(extra); }, onFiles(files) { pv.load(files[0]); },
      options: box => videoEncodeOptions(box, { audioDefault: false, showAudio: false }),
      async run({ files, opts, progress, out }) {
        const r = await reencodeVideo(files[0], opts, progress);
        out.add({ name: `${baseName(files[0].name)}-muted.${r.ext}`, blob: r.blob, orig: files[0].size, note: `${r.W}×${r.H}` });
      },
    });
  },
});

tool({
  id: 'trim-video', cat: 'media', name: 'Trim Video', icon: 'scissors',
  desc: 'Cut a video down to the part you want and save it as MP4 or WebM.', kw: 'cut clip shorten trim video start end',
  mount(root, T) {
    let pv, st, en;
    UI.fileTool(root, T, {
      accept: VIDEO_ACCEPT, action: 'Trim video', actionIcon: 'scissors', sample: () => Samples.video(),
      main(extra) { pv = videoPreview(extra); },
      async onFiles(files) { await pv.load(files[0]); if (files[0]) { st.value = 0; en.value = (isFinite(pv.v.duration) ? pv.v.duration : 4).toFixed(1); } },
      options(box) {
        st = UI.num('st', 0, { min: 0, step: .1 }); en = UI.num('en', 4, { min: 0, step: .1 });
        const setSt = UI.btn('Start here', { kind: 'ghost', small: true, icon: 'flag', onClick: () => { st.value = pv.v.currentTime.toFixed(1); } });
        const setEn = UI.btn('End here', { kind: 'ghost', small: true, icon: 'flag', onClick: () => { en.value = pv.v.currentTime.toFixed(1); } });
        box.append(h('div', { class: 'split' }, UI.field('Start (s)', st), UI.field('End (s)', en)), h('div', { class: 'row' }, setSt, setEn), h('p', { class: 'hint' }, 'Play the preview and tap "Start here" and "End here" to mark the part to keep.'));
        const enc = videoEncodeOptions(box);
        return () => Object.assign(enc(), { start: Math.max(0, +st.value || 0), end: +en.value || 0 });
      },
      async run({ files, opts, progress, out }) {
        if (opts.end && opts.end <= opts.start) throw new Error('The end time must be after the start time.');
        const r = await reencodeVideo(files[0], opts, progress);
        out.add({ name: `${baseName(files[0].name)}-trimmed.${r.ext}`, blob: r.blob, note: `${fmtTime(opts.start)} → ${fmtTime(opts.end)}` });
      },
    });
  },
});
