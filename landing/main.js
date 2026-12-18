// HAKO — landing page : apparitions au défilement, compteurs, petites mises en scène.
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = window.matchMedia('(max-width: 1023px)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ── Mise à l’échelle des illustrations dessinées en 1440 ── */
  const fits = [...document.querySelectorAll('[data-fit]')];
  fits.forEach((el) => el.firstElementChild.classList.add('fit__inner'));
  function fit() {
    fits.forEach((el) => {
      const inner = el.firstElementChild;
      const w = Number(el.dataset.w);
      const h = Number(el.dataset.h);
      if (el.dataset.fit === 'desktop' && mobile.matches) {
        inner.style.transform = '';
        el.style.height = '';
        el.style.maxWidth = '';
        return;
      }
      el.style.maxWidth = `${w}px`;
      const s = Math.min(1, el.clientWidth / w);
      inner.style.transform = s < 1 ? `scale(${s})` : '';
      el.style.height = `${h * s}px`;
    });
  }
  fit();
  window.addEventListener('resize', fit, { passive: true });
  mobile.addEventListener('change', fit);

  /* ── Hero : tout part au chargement ── */
  const hero = document.querySelector('.hero');
  requestAnimationFrame(() => hero.querySelectorAll('.line, .reveal').forEach((el) => el.classList.add('is-in')));

  /* ── Titres découpés en lettres (« ON PART OÙ ? ») ── */
  document.querySelectorAll('[data-split]').forEach((title) => {
    let i = 0;
    title.querySelectorAll('.cta-sec__w').forEach((word) => {
      const text = word.textContent;
      word.textContent = '';
      [...text].forEach((ch) => {
        const span = document.createElement('span');
        span.className = ch === '?' ? 'ch ch--q' : 'ch';
        span.textContent = ch === ' ' ? ' ' : ch;
        span.style.setProperty('--i', String(i++));
        word.appendChild(span);
      });
    });
    title.setAttribute('aria-label', 'On part où ?');
  });

  /* ── Compteurs ── */
  function countUp(el) {
    const to = Number(el.dataset.countTo);
    const spaced = el.dataset.format === 'space';
    const format = (n) => (spaced ? n.toLocaleString('fr-FR').replace(/ | /g, ' ') : String(n));
    if (reduce) { el.textContent = format(to); return; }
    const duration = 1600;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      el.textContent = format(Math.round(to * eased));
      if (t < 1) requestAnimationFrame(tick);
    };
    el.textContent = format(0);
    requestAnimationFrame(tick);
  }

  /* ── Carte « Envies & votes » : ton vote arrive ── */
  function playVote(card) {
    if (reduce) return;
    const count = card.querySelector('[data-vote-count]');
    const status = card.querySelector('[data-me-status]');
    setTimeout(() => card.classList.add('pressing'), 2200);
    setTimeout(() => {
      card.classList.remove('pressing');
      card.classList.add('voted');
      count.textContent = '3';
      status.textContent = 'Partant · « go ! »';
      status.classList.remove('braise');
    }, 2450);
  }

  /* ── Apparitions au défilement ── */
  const targets = document.querySelectorAll(
    'main .line, main .reveal, .reveal-tilt, .ba, .card, .ticket, .mag-sec, .cta-sec__title',
  );
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add('is-in');
      el.querySelectorAll(':scope [data-count-to]').forEach(countUp);
      if (el.classList.contains('card--votes')) playVote(el);
      io.unobserve(el);
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  targets.forEach((el) => io.observe(el));
  // Compteur hors carte (312 messages) : déclenché avec sa carte
  document.querySelectorAll('.ba__before [data-count-to]').forEach((el) => {
    const parent = el.closest('.ba__before');
    new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { countUp(el); obs.disconnect(); } }, { threshold: 0.4 }).observe(parent);
  });

  /* ── Navigation ── */
  const nav = document.querySelector('.nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 40);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const burger = document.querySelector('.nav__burger');
  const sheet = document.querySelector('.nav__sheet');
  const setMenu = (open) => {
    document.body.classList.toggle('nav-open', open);
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    sheet.toggleAttribute('inert', !open);
  };
  setMenu(false);
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  sheet.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  if (reduce) return;

  /* ── Parallaxe légère ── */
  const heroBg = document.querySelector('[data-parallax]');
  const floaters = [...document.querySelectorAll('[data-parallax-el]')];
  let ticking = false;
  function parallax() {
    ticking = false;
    const y = window.scrollY;
    if (y < window.innerHeight * 1.2) heroBg.style.transform = `translate3d(0, ${y * Number(heroBg.dataset.parallax)}px, 0)`;
    floaters.forEach((el) => {
      const r = el.parentElement.getBoundingClientRect();
      const center = r.top + r.height / 2 - window.innerHeight / 2;
      el.style.transform = `translate3d(0, ${center * Number(el.dataset.parallaxEl)}px, 0)`;
    });
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(parallax); } }, { passive: true });
  parallax();

  if (!finePointer) return;

  /* ── Téléphone du hero qui suit la souris ── */
  const tilt = document.querySelector('[data-tilt]');
  hero.addEventListener('mousemove', (e) => {
    const r = hero.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    tilt.style.transform = `rotate(6deg) rotateY(${x * 10}deg) rotateX(${-y * 8}deg)`;
  });
  hero.addEventListener('mouseleave', () => { tilt.style.transform = ''; });

  /* ── Cartes : lumière + téléphones en profondeur ── */
  document.querySelectorAll('[data-spot]').forEach((card) => {
    const phone = card.querySelector('[data-depth]');
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
      if (phone) {
        const d = Number(phone.dataset.depth);
        const x = ((e.clientX - r.left) / r.width - 0.5) * d;
        const y = ((e.clientY - r.top) / r.height - 0.5) * d;
        phone.style.translate = `${x}px ${y}px`;
      }
    });
    card.addEventListener('mouseleave', () => { if (phone) phone.style.translate = ''; });
  });

  /* ── Boutons « magnétiques » ── */
  document.querySelectorAll('.btn, .nav__cta').forEach((btn) => {
    btn.addEventListener('mousemove', (e) => {
      const r = btn.getBoundingClientRect();
      btn.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.15}px ${(e.clientY - r.top - r.height / 2) * 0.25}px`;
    });
    btn.addEventListener('mouseleave', () => { btn.style.translate = ''; });
  });
})();
