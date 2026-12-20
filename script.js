(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- kernel simulation ---------- */
  const cells = [...document.querySelectorAll('.code-cell[data-n]:not(#lastCell)')];
  const all = [...document.querySelectorAll('.cell')];
  const kstate = document.getElementById('kstate'), sK = document.getElementById('sK'), prog = document.getElementById('progress');
  let counter = cells.length, runId = 0;
  const sleep = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));
  const busy = b => { document.body.classList.toggle('busy', b); kstate.textContent = sK.textContent = b ? 'busy' : 'idle'; };
  const select = c => { all.forEach(x => x.classList.toggle('sel', x === c)); };

  // stash typed outputs' html for re-typing
  document.querySelectorAll('[data-type]').forEach(o => o.dataset.html = o.innerHTML);

  const typeOut = async (o, id) => {
    const html = o.dataset.html; o.innerHTML = '';
    if (reduce) { o.innerHTML = html; return; }
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    const text = tmp.textContent; const step = Math.max(2, Math.ceil(text.length / 70));
    o.classList.add('caret');
    for (let i = 0; i <= text.length; i += step) {
      if (id !== runId) break;
      o.textContent = text.slice(0, i); await sleep(14);
    }
    o.classList.remove('caret'); o.innerHTML = html;
  };

  const runCell = async (c, id, fast) => {
    const p = c.querySelector('.prompt.in'), out = c.querySelector('.out-row');
    select(c);
    c.classList.add('running'); p.innerHTML = '<span class="lab">In </span>[<b>*</b>]:';
    c.classList.add('cleared');
    await sleep(fast ? 160 : 420 + Math.random() * 300);
    if (id !== runId) return;
    counter++;
    p.innerHTML = `<span class="lab">In </span>[<b>${counter}</b>]:`;
    const o = c.querySelector('.out-row .prompt.out'); if (o) o.innerHTML = `<span class="lab">Out</span>[${counter}]:`;
    c.classList.remove('cleared', 'running');
    if (out) { out.classList.remove('fresh'); void out.offsetWidth; out.classList.add('fresh'); }
    const t = c.querySelector('[data-type]'); if (t) await typeOut(t, id);
  };

  const runAll = async () => {
    const id = ++runId; counter = 0; busy(true);
    cells.forEach(c => { c.classList.add('cleared'); c.querySelector('.prompt.in').innerHTML = '<span class="lab">In </span>[ ]:'; });
    for (let i = 0; i < cells.length; i++) {
      if (id !== runId) return;
      prog.style.width = `${(i / cells.length) * 100}%`;
      await runCell(cells[i], id, true);
    }
    if (id === runId) { prog.style.width = '100%'; busy(false); select(document.getElementById('lastCell')); setTimeout(() => prog.style.width = '0', 700); }
  };

  const runSelected = async () => {
    const c = document.querySelector('.cell.sel');
    if (!c || !cells.includes(c)) { const i = all.indexOf(c); select(all[Math.min(all.length - 1, i + 1)]); return; }
    const id = ++runId; busy(true); await runCell(c, id, false); if (id === runId) busy(false);
    const i = all.indexOf(c); const n = all[i + 1]; if (n) { select(n); n.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
  };

  document.getElementById('runAll').onclick = runAll;
  document.getElementById('restart').onclick = () => { runId++; busy(false); counter = 0; cells.forEach(c => { c.classList.add('cleared'); c.querySelector('.prompt.in').innerHTML = '<span class="lab">In </span>[ ]:'; }); prog.style.width = '0'; };
  const move = d => { const i = all.findIndex(c => c.classList.contains('sel')); const n = all[Math.max(0, Math.min(all.length - 1, i + d))]; select(n); n.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); };
  document.getElementById('up').onclick = () => move(-1);
  document.getElementById('down').onclick = () => move(1);
  all.forEach(c => c.addEventListener('click', e => { if (!e.target.closest('a')) select(c); }));
  cells.forEach(c => c.querySelector('.run').addEventListener('click', e => { e.stopPropagation(); select(c); runSelected(); }));
  /* ---------- "+" → connect dialog ---------- */
  const modal = document.getElementById('connectModal'), openBtn = document.getElementById('connect');
  const openModal = () => { modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); modal.querySelector('.acts a').focus(); };
  const closeModal = () => { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); openBtn.focus(); };
  openBtn.onclick = openModal;
  document.getElementById('connectClose').onclick = closeModal;
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

  addEventListener('keydown', e => {
    if (modal.classList.contains('open')) { if (e.key === 'Escape') closeModal(); return; }
    if (e.target.closest('input,select,textarea')) return;
    if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); runSelected(); }
    else if (e.key === 'j' || e.key === 'ArrowDown' && e.altKey) move(1);
    else if (e.key === 'k' || e.key === 'ArrowUp' && e.altKey) move(-1);
  });

  /* ---------- section nav + progress rail (scroll-spy) ---------- */
  const secs = [...document.querySelectorAll('[data-sec]')];
  const rail = document.getElementById('rail');
  rail.innerHTML = secs.map(x => `<a href="#${x.id}" aria-label="${x.dataset.sec}"><span>${x.dataset.sec}</span></a>`).join('');
  const dots = [...rail.children], links = [...document.querySelectorAll('#menu a')];
  const jump = e => {
    const h = e.currentTarget.getAttribute('href'), t = document.querySelector(h); if (!t) return;
    e.preventDefault(); t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); history.replaceState(null, '', h);
  };
  [...dots, ...links].forEach(a => a.addEventListener('click', jump));
  let ticking = false;
  const spy = () => {
    ticking = false;
    const y = innerHeight * .35; let cur = -1;
    secs.forEach((x, i) => { if (x.getBoundingClientRect().top <= y) cur = i; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = secs.length - 1;
    dots.forEach((d, i) => d.classList.toggle('on', i === cur));
    links.forEach((l, i) => l.classList.toggle('on', i === cur));
    const a = links[cur]; if (a) { const m = a.parentNode; if (a.offsetLeft < m.scrollLeft || a.offsetLeft + a.offsetWidth > m.scrollLeft + m.clientWidth) m.scrollLeft = a.offsetLeft - 16; }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
  addEventListener('resize', spy); spy();

  /* sticky header height → scroll offsets (taller on mobile) */
  const hdr = document.getElementById('hdr');
  const setHdr = () => document.documentElement.style.setProperty('--hdr', `${hdr.offsetHeight}px`);
  setHdr(); addEventListener('resize', setHdr);
  if ('ResizeObserver' in window) new ResizeObserver(setHdr).observe(hdr);

  /* ---------- theme ---------- */
  const th = document.getElementById('theme');
  const setTheme = p => { document.body.classList.toggle('paper', p); th.innerHTML = `◐<span class="lbl"> ${p ? 'Dark' : 'Light'}</span>`; th.setAttribute('aria-label', `Switch to ${p ? 'dark' : 'light'} theme`); try { localStorage.setItem('nbPaper', p ? '1' : ''); } catch (e) {} };
  try { setTheme(!!localStorage.getItem('nbPaper')); } catch (e) {}
  th.onclick = () => setTheme(!document.body.classList.contains('paper'));

  // first visit: run everything once (outputs are already in the HTML for no-JS)
  if (!reduce) setTimeout(runAll, 500);
})();
