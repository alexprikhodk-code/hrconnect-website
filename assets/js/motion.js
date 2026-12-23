// HRconnect · design 2027 — tilt, light, hero stack. Purely visual: no data, no requests.
(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const aura = document.createElement('div');
  aura.className = 'aura'; aura.setAttribute('aria-hidden', 'true'); aura.innerHTML = '<i></i><i></i>';
  document.body.prepend(aura);

  // --- cards lean towards the cursor
  const TILT = '.tile, .step, .tests-grid > .test-card, .pricing-grid > .card, .kpi-card, .stat';
  if (mouse && !calm) {
    let raf = 0;
    document.addEventListener('pointermove', e => {
      const el = e.target.closest && e.target.closest(TILT);
      if (!el || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        const k = Math.min(7, 1800 / r.width);
        el.classList.add('tilt');
        el.style.setProperty('--ry', ((x - .5) * k).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((.5 - y) * k).toFixed(2) + 'deg');
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        if (!el._out) { el._out = true; el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }); }
      });
    }, { passive: true });
  }

  // --- hero: six layers settle into one verdict
  const stack = document.querySelector('.stack'), btn = document.querySelector('.stack-btn');
  if (stack && btn) {
    const label = btn.querySelector('span');
    let live;
    const set = open => {
      stack.classList.remove('live'); stack.classList.toggle('open', open);
      label.textContent = open ? 'Скласти у вердикт' : 'Розкласти на 6 тестів';
      btn.setAttribute('aria-pressed', String(open));
      clearTimeout(live); if (!open) live = setTimeout(() => stack.classList.add('live'), 1400);
    };
    let auto = 0;
    const toggle = () => { clearTimeout(auto); set(!stack.classList.contains('open')); };
    btn.addEventListener('click', toggle); stack.addEventListener('click', toggle);
    if (calm) set(false); else auto = setTimeout(() => set(false), 1900);
    if (mouse && !calm) document.querySelector('.hx-hero').addEventListener('pointermove', e => {
      if (!stack.classList.contains('live')) return;
      stack.style.setProperty('--ry', ((e.clientX / innerWidth - .5) * 22 - 4).toFixed(2) + 'deg');
      stack.style.setProperty('--rx', ((.5 - e.clientY / innerHeight) * 14 + 3).toFixed(2) + 'deg');
    }, { passive: true });
  }

  // --- a test card grows into its description window
  if (typeof window.openTestModal === 'function' && document.startViewTransition && !calm) {
    const open = window.openTestModal, close = window.closeTestModal, inner = document.querySelector('#testModal .test-modal-inner');
    document.getElementById('testModal').classList.add('morphs');
    let from = null;
    const morph = (a, b, act) => {
      if (!a || !b) return act();
      a.style.viewTransitionName = 'morph';
      let done = false;
      const vt = document.startViewTransition(() => { done = true; a.style.viewTransitionName = ''; act(); b.style.viewTransitionName = 'morph'; });
      setTimeout(() => { if (!done) vt.skipTransition(); }, 200); // slow device: open at once, no effect
      vt.ready.catch(() => {}); // skipped when another click comes first, the window still opens
      vt.finished.catch(() => {}).finally(() => { b.style.viewTransitionName = ''; });
    };
    window.openTestModal = key => { from = document.querySelector('.test-card[data-test="' + key + '"]'); morph(from, inner, () => open(key)); };
    window.closeTestModal = () => { if (!document.getElementById('testModal').classList.contains('open')) return; morph(inner, from, close); };
  }
  // cards open from the keyboard too
  document.querySelectorAll('.test-card[data-test]').forEach(c => {
    c.tabIndex = 0; c.setAttribute('role', 'button');
    c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.openTestModal(c.dataset.test); } });
  });
})();
