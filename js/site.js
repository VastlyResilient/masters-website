// Arix behaviours (measured: library dossier framer21-arix + rebuild/index.html), shared by every route.
(() => {
  const d = document, root = d.documentElement;
  root.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Lenis smooth scroll — the original ships Lenis with default lerp 0.1.
  let lenis = null;
  if (!reduce && window.Lenis) {
    try {
      lenis = new Lenis({ lerp: 0.1 }); window.__lenis = lenis;
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
      d.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
        const id = a.getAttribute('href'); if (id.length < 2) return;
        const el = d.querySelector(id); if (!el) return;
        e.preventDefault(); lenis.scrollTo(el, { offset: -parseInt(getComputedStyle(root).getPropertyValue('--hdr')) - 20 });
      }));
    } catch (e) { lenis = null; }
  }

  // 1) Headline word-by-word appear: opacity 0->1, y 10->0, p = 1 - e^(-t/160ms), first word 300ms, stagger 400ms.
  const words = [...d.querySelectorAll('.hero h1 .w, .ihero h1 .w, .ab-top h1 .w')];
  if (words.length) {
    if (reduce) words.forEach(w => { w.style.opacity = 1; w.style.transform = 'none'; });
    else {
      const T0 = performance.now(), START = 300, STAGGER = 400, TAU = 160;
      (function tick(now) {
        let done = true;
        words.forEach((w, i) => {
          const t = now - T0 - START - i * STAGGER;
          const p = t <= 0 ? 0 : 1 - Math.exp(-t / TAU);
          if (p < 0.999) done = false;
          w.style.opacity = Math.max(p, 0.001);
          w.style.transform = p >= 0.999 ? 'none' : `translateY(${(10 * (1 - p)).toFixed(3)}px)`;
        });
        if (!done) requestAnimationFrame(tick);
      })(T0);
    }
  }

  // 2) Header colour swap on the home hero (measured threshold: heroHeight - 470 / 460 / 230).
  const hdr = d.getElementById('hdr');
  const heroEl = d.querySelector('.hero');
  if (hdr && heroEl) {
    const onScroll = () => {
      const w = innerWidth, off = w < 810 ? 230 : w < 1200 ? 460 : 470;
      hdr.classList.toggle('solid', scrollY >= heroEl.offsetHeight - off);
    };
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
  }

  // 3) Appear on view (opacity 0 / y+50 -> settled), once.
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
    { rootMargin: '0px 0px -200px 0px' });
  d.querySelectorAll('.ap').forEach(el => io.observe(el));
  // A fast jump (anchor / End key) can skip past an element: reveal anything already above the viewport.
  const sweep = () => d.querySelectorAll('.ap:not(.in), .clip:not(.in)').forEach(el => { if (el.getBoundingClientRect().top < innerHeight - 60) el.classList.add('in'); });
  addEventListener('scroll', () => requestAnimationFrame(sweep), { passive: true });
  // Image clip reveal (bottom -> top).
  const io2 = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io2.unobserve(e.target); } }),
    { rootMargin: '0px 0px -60px 0px' });
  d.querySelectorAll('.clip').forEach(el => io2.observe(el));

  // 4) Menu (header layout animation: edge reveal + bg fade + logo slide on one curve).
  const burger = d.getElementById('burger'), menu = d.getElementById('menu');
  if (burger && menu) {
    const logo = d.querySelector('.hdr .logo');
    const setHalf = () => logo && root.style.setProperty('--logo-half', (logo.offsetWidth / 2) + 'px');
    setHalf(); addEventListener('resize', setHalf);
    const set = (open, kbd = false) => {
      d.body.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.toggleAttribute('inert', !open);
      if (lenis) open ? lenis.stop() : lenis.start();
      if (open && kbd) setTimeout(() => menu.querySelector('a')?.focus({ preventScroll: true }), 300);
    };
    menu.setAttribute('inert', '');
    burger.addEventListener('click', e => set(!d.body.classList.contains('menu-open'), e.detail === 0));
    addEventListener('keydown', e => { if (e.key === 'Escape' && d.body.classList.contains('menu-open')) { set(false); burger.focus(); } });
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => set(false)));
  }

  // 5) Testimonial switcher: avatar click swaps image, quote, name and role (crossfade).
  d.querySelectorAll('[data-testi]').forEach(box => {
    const data = JSON.parse(box.querySelector('script[type="application/json"]').textContent);
    const btns = [...box.querySelectorAll('.av button')];
    const qb = box.querySelector('.qbody'), nm = box.querySelector('[data-k=name]'), rl = box.querySelector('[data-k=role]');
    const st = box.querySelector('[data-k=stars]'), qt = box.querySelector('[data-k=quote]'), src = box.querySelector('[data-k=src]');
    const phs = [...box.querySelectorAll('.ph>*')];
    const show = i => {
      btns.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
      phs.forEach((p, j) => p.style.opacity = i === j ? 1 : 0);
      qb.style.opacity = 0;
      setTimeout(() => {
        const r = data[i]; st.innerHTML = r.stars; qt.textContent = r.quote; nm.textContent = r.name; rl.textContent = r.role; src.textContent = r.src;
        qb.style.opacity = 1;
      }, reduce ? 0 : 250);
    };
    btns.forEach((b, i) => b.addEventListener('click', () => show(i)));
  });

  // 6) FAQ accordion.
  d.querySelectorAll('.faq li button').forEach(b => b.addEventListener('click', () => {
    const li = b.closest('li'), open = !li.classList.contains('open');
    li.classList.toggle('open', open); b.setAttribute('aria-expanded', open);
    b.querySelector('.pm').textContent = open ? '(−)' : '(+)';
  }));

  // 7) Request form: there is no backend yet, so never pretend it sent.
  d.querySelectorAll('form[data-preview]').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    const s = f.querySelector('.status');
    if (s) s.textContent = 'Preview only: this form is not connected yet. Please call 203-265-4434.';
  }));
})();
