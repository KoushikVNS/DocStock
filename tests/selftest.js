/* DocStock self-test: open any page with ?selftest to run every tool with its sample file. */
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const SKIP = { 'video-compress': 'runs in real time', 'mute-video': 'runs in real time', 'trim-video': 'runs in real time', 'ocr-pdf': 'downloads language data', 'ocr-image': 'downloads language data', 'sign-pdf': 'needs a drawn signature', 'delete-pages': 'needs pages picked', 'extract-pages': 'needs pages picked' };
  const PREP = { 'protect-pdf': () => { $('#protect-pdf-pw').value = 'test'; $('#protect-pdf-pw2').value = 'test'; }, 'unlock-pdf': () => { $('#unlock-pdf-pw').value = '1234'; } };
  const rows = [], box = h('div', { class: 'palette', css: 'max-height:80vh;overflow:auto;padding:16px' }, h('b', null, 'Running self-test…'));
  const bg = h('div', { class: 'palette-bg' }, box); document.body.append(bg);
  const show = done => {
    const ok = rows.filter(r => r[1] === 'OK').length, bad = rows.filter(r => /FAIL|TIMEOUT/.test(r[1])).length;
    box.textContent = '';
    box.append(h('div', { class: 'row between' }, h('b', null, done ? `Self-test finished: ${ok} passed, ${bad} failed, ${rows.length - ok - bad} skipped` : `Testing… ${rows.length} of ${FS.tools.length}`), done && UI.btn('Close', { kind: 'ghost', small: true, onClick: () => bg.remove() })),
      UI.table(['Tool', 'Result', 'Time'], rows.map(r => [r[0], r[1], r[2]])));
  };
  for (const t of FS.tools) {
    location.hash = t.id; let t0 = Date.now();
    while (!(FS.T && FS.T.tool.id === t.id) && Date.now() - t0 < 4000) await sleep(50);
    await sleep(300); t0 = Date.now();
    const errBox = () => [...document.querySelectorAll('.ws .err-box')].find(e => !e.hidden && e.offsetParent);
    let res = 'OK';
    const sample = document.querySelector('.dz-sample'), run = () => document.querySelector('.bench-side .btn-block');
    if (SKIP[t.id]) res = 'skipped · ' + SKIP[t.id];
    else if (sample && run()) {
      sample.click();
      while (Date.now() - t0 < 20000) { const w = document.querySelector('.bench'); if (w && !w.hidden) break; await sleep(150); }
      await sleep(900); PREP[t.id] && PREP[t.id](); run().click();
      res = 'TIMEOUT';
      while (Date.now() - t0 < 40000) { const p = document.querySelector('.bench-side .prog'); if (p && (p.classList.contains('done') || p.classList.contains('fail'))) { res = p.classList.contains('done') ? 'OK' : 'FAIL · ' + p.querySelector('.ptext').textContent; break; } await sleep(200); }
    } else if (errBox()) res = 'FAIL · ' + errBox().textContent.slice(0, 80);
    rows.push([t.name, res, ((Date.now() - t0) / 1000).toFixed(1) + ' s']); show(false);
  }
  location.hash = ''; show(true);
})();
