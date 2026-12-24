window.wsleep = ms => new Promise(r => { const w = new Worker(URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(0),e.data)'],{type:'text/javascript'}))); w.onmessage = () => { w.terminate(); r(); }; w.postMessage(ms); });
// In-page ANL fetch loop. Paste into a web2.anl.az/read/page.php tab (after the Cloudflare check passed).
// fz.start([[bibid, fromPno, toPno?], [bibid], ...]) (toPno → anl-<id>-head.tar, for a look before fetching all) — for each book: page.php then img.php for the same pno,
// collected into ~/Downloads/anl-<id>.tar (pNNN.jpg). On a 403 / challenge it saves anl-<id>-partial.tar and stops;
// fz.state tells where. Resume with fz.start([[id, nextPno], ...rest]).
window.fz = (() => {
  const st = { running: false, log: [], id: null, pno: null, last: null, queue: [] };
  const sleep = ms => window.wsleep(ms);
  const enc = new TextEncoder();
  function hdr(name, size) {
    const h = new Uint8Array(512);
    const put = (s, off, len) => { const b = enc.encode(s); h.set(b.slice(0, len), off); };
    put(name, 0, 100); put('0000644\0', 100, 8); put('0000000\0', 108, 8); put('0000000\0', 116, 8);
    put(size.toString(8).padStart(11, '0') + '\0', 124, 12);
    put(Math.floor(Date.now() / 1000).toString(8).padStart(11, '0') + '\0', 136, 12);
    put('        ', 148, 8); put('0', 156, 1); put('ustar\0', 257, 6); put('00', 263, 2);
    let sum = 0; for (const x of h) sum += x;
    put(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
    return h;
  }
  function save(name, files) {
    const parts = [];
    for (const [n, buf] of files) {
      parts.push(hdr(n, buf.byteLength), new Uint8Array(buf));
      const pad = (512 - (buf.byteLength % 512)) % 512; if (pad) parts.push(new Uint8Array(pad));
    }
    parts.push(new Uint8Array(1024));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(parts, { type: 'application/x-tar' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  async function lastPage(id) {
    const t = await (await fetch(`page.php?bibid=${id}&pno=1`, { credentials: 'include' })).text();
    const d = new DOMParser().parseFromString(t, 'text/html');
    const a = [...d.querySelectorAll('a')].find(x => /Son/.test(x.textContent));
    const m = a && a.getAttribute('href').match(/pno=(\d+)/);
    return m ? +m[1] : null;
  }
  async function book(id, from, to) {
    st.id = id; st.last = await lastPage(id);
    if (!st.last) { st.log.push(`${id}: no last page (challenge?)`); return false; }
    const end = to ? Math.min(to, st.last) : st.last;
    const files = [];
    for (let p = from; p <= end; p++) {
      st.pno = p;
      if (!st.running) { save(`anl-${id}-partial.tar`, files); st.log.push(`${id}: stopped at ${p}`); return false; }
      const pg = await fetch(`page.php?bibid=${id}&pno=${p}`, { credentials: 'include' });
      const r = pg.ok ? await fetch(`img.php?bibid=${id}&pno=${p}`, { credentials: 'include' }) : pg;
      const buf = r.ok ? await r.arrayBuffer() : null;
      const b = buf && new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
      if (!buf || b[0] !== 0xFF || b[1] !== 0xD8) {  // img.php sends no content-type: check JPEG magic
        if (files.length) save(`anl-${id}-partial.tar`, files);
        st.log.push(`${id}: ${r.status} not-jpeg at p${p} ${new Date().toTimeString().slice(0, 5)}`);
        return false;
      }
      files.push([`p${String(p).padStart(3, '0')}.jpg`, buf]);
      if (files.length % 100 === 0) { save(`anl-${id}-to${p}.tar`, files.splice(0)); }
      await sleep(4000 + Math.random() * 3000);
    }
    save(to ? `anl-${id}-head.tar` : `anl-${id}.tar`, files);
    st.log.push(`${id}: done ${files.length} pages ${new Date().toTimeString().slice(0, 5)}`);
    return true;
  }
  async function start(q) {
    if (st.running) return 'already running';
    st.running = true; st.queue = q.slice();
    while (st.queue.length) {
      const [id, from, to] = st.queue[0];
      if (!(await book(id, from || 1, to))) break;
      st.queue.shift();
    }
    st.running = false;
  }
  return { start, stop: () => { st.running = false; }, state: st };
})();
