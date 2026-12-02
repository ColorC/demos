/* 霁云造物 · 页面动效与交互（GSAP + ScrollTrigger + Lenis） */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const desktop = () => innerWidth > 860;
  gsap.registerPlugin(ScrollTrigger);
  window.__jiyun = { ready: false };
  const tier = document.documentElement.dataset.tier || 'high';
  // 印章盖下：放大落印 + 轻震 + 印泥外洇
  const stamp = (el) => gsap.timeline()
    .fromTo(el, { scale: 2.6, rotation: -18, opacity: 0, filter: 'blur(4px)' }, { scale: 1, rotation: -4, opacity: 1, filter: 'blur(0px)', duration: 0.32, ease: 'power4.in' })
    .add(() => { el.classList.remove('is-stamped'); void el.offsetWidth; el.classList.add('is-stamped'); })
    .to(el, { scale: 0.94, duration: 0.07, yoyo: true, repeat: 1, ease: 'power1.out' });

  // ---------- 平滑滚动 ----------
  let lenis = null;
  if (!reduce) {
    lenis = new Lenis({ lerp: 0.065, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  window.__jiyun.lenis = lenis;
  const scrollToEl = (target, immediate) => {
    const el = typeof target === 'string' ? (target === '#top' ? 0 : $(target)) : target;
    if (lenis) lenis.scrollTo(el, { immediate, force: true, offset: 0 });
    else window.scrollTo({ top: el === 0 ? 0 : el.getBoundingClientRect().top + scrollY, behavior: immediate ? 'auto' : 'smooth' });
  };

  // ---------- 首屏题记拆字 ----------

  // ---------- 预加载幕布 + 开场 ----------
  const pre = $('#preloader');
  function intro() {
    const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
    window.__jiyun.introStarted = true; window.dispatchEvent(new Event('jiyun:intro'));
    if (tier === 'low') tl.fromTo('.hero-img', { scale: 1.12 }, { scale: 1, duration: 1.6, ease: 'power3.out' }, 0);
    tl.from('.hero-title .line > span, .hero-sub .line > span', { yPercent: 110, duration: 1.1, stagger: 0.14 }, 0.1)
      .add(() => { if (tier !== 'low') stamp($('#heroSeal')); }, 1.0)
      .from('.hero-btns', { opacity: 0, y: 16, duration: 0.8, stagger: 0.08, ease: 'power3.out' }, 0.5)
      .from('.nav', { opacity: 0, y: -12, duration: 0.8, ease: 'power3.out' }, 0.4);
    return tl;
  }
  function finishLoad() { pre.remove(); document.body.classList.remove('is-loading'); window.__jiyun.ready = true; ScrollTrigger.refresh(); }
  if (reduce) { pre.remove(); window.__jiyun.ready = true; }
  else {
    document.body.classList.add('is-loading');
    const counter = { v: 0 }, out = $('#preCount');
    const go = () => {
      gsap.timeline()
        .to(counter, { v: 100, duration: 0.6, ease: 'power2.inOut', onUpdate: () => { out.textContent = String(Math.round(counter.v)).padStart(2, '0'); } })
        .to(pre, { clipPath: 'inset(0 0 100% 0)', duration: 0.85, ease: 'power4.inOut', onComplete: finishLoad }, '+=0.12')
        .add(intro(), '-=0.25');
    };
    // 字体与首图就绪即走，最长不超过 900ms
    let started = false; const start = () => { if (!started) { started = true; go(); } };
    Promise.all([document.fonts ? document.fonts.ready : 0, tier !== 'low' ? 0 : new Promise((r) => { const i = $('.hero-img'); i.complete ? r() : i.addEventListener('load', r, { once: true }); })]).then(start);
    setTimeout(start, 900);
  }

  // ---------- 自定义光标 ----------
  if (fine && !reduce) {
    document.documentElement.classList.add('has-cursor');
    const cur = $('#cursor'), dot = $('.cursor-dot', cur), ring = $('.cursor-ring', cur), txt = $('#cursorText');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    gsap.ticker.add(() => { rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16; dot.style.transform = `translate(${mx}px,${my}px)`; ring.style.transform = `translate(${rx}px,${ry}px)`; });
    document.addEventListener('mouseover', (e) => {
      const t = e.target.closest('[data-cursor]'); const l = e.target.closest('a, button, input, label');
      cur.classList.toggle('is-text', !!t && !l); cur.classList.toggle('is-link', !!l);
      if (t) txt.textContent = t.dataset.cursor;
    });
  }

  // ---------- 磁性按钮 ----------
  if (fine && !reduce) {
    const mags = $$('.magnetic');
    addEventListener('mousemove', (e) => {
      for (const m of mags) {
        const r = m.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = e.clientX - cx, dy = e.clientY - cy; const reach = Math.max(r.width, r.height) * 0.5 * 1.4;
        const inner = m.firstElementChild;
        if (Math.hypot(dx, dy) < reach) {
          m._in = true; gsap.to(m, { x: dx * 0.32, y: dy * 0.32, duration: 0.4, ease: 'power3.out' }); gsap.to(inner, { x: dx * 0.16, y: dy * 0.16, duration: 0.4, ease: 'power3.out' });
        } else if (m._in) {
          m._in = false; gsap.to([m, inner], { x: 0, y: 0, duration: 0.65, ease: 'elastic.out(1, 0.45)' });
        }
      }
    }, { passive: true });
  }

  // ---------- 页面过渡（章节跳转） ----------
  const tr = $('#transition'), trLabel = $('#trLabel'); let busy = false;
  $$('[data-go]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); const target = a.dataset.go;
    if (reduce || busy) { scrollToEl(target, true); return; }
    busy = true; trLabel.textContent = a.dataset.label || '';
    if (window.__jiyunInk) { // 水墨晕开 → 跳转 → 噪声溶解退去
      tr.classList.add('is-ink');
      gsap.fromTo(trLabel, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.45, delay: 0.45, ease: 'power3.out' });
      window.__jiyunInk(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2, () => { scrollToEl(target, true); ScrollTrigger.update(); gsap.to(trLabel, { opacity: 0, y: -16, duration: 0.3, delay: 0.3, ease: 'power2.in' }); }, () => { busy = false; });
      return;
    }
    gsap.timeline({ onComplete: () => { busy = false; } })
      .set(tr, { clipPath: 'inset(100% 0 0 0)' })
      .to(tr, { clipPath: 'inset(0% 0 0 0)', duration: 0.6, ease: 'power4.inOut' })
      .fromTo(trLabel, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }, '-=0.25')
      .add(() => { scrollToEl(target, true); ScrollTrigger.update(); })
      .to(trLabel, { opacity: 0, y: -16, duration: 0.3, ease: 'power2.in' }, '+=0.25')
      .to(tr, { clipPath: 'inset(0 0 100% 0)', duration: 0.7, ease: 'power4.inOut' }, '-=0.1');
  }));

  // ---------- 导航 / 深色段 ----------
  ScrollTrigger.create({ start: () => (tier === 'low' ? innerHeight - 80 : 80), end: 'max', onToggle: (s) => $('#nav').classList.toggle('is-solid', s.isActive) });
  // 深色段：首屏（WebGL 档）与赏器台
  const darkOn = { hero: false, stage: false }; const setDark = () => document.body.classList.toggle('is-dark', darkOn.hero || darkOn.stage);
  ScrollTrigger.create({ trigger: '#stage', start: 'top 60%', end: 'bottom 40%', onToggle: (s) => { darkOn.stage = s.isActive; setDark(); } });
  if (tier !== 'low') ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom 40%', onToggle: (s) => { darkOn.hero = s.isActive; setDark(); } });

  // 章节印：每章标号前盖一方小印
  $$('.chapter').forEach((c) => {
    const i = document.createElement('i'); i.className = 'chap-seal'; i.textContent = '霁'; i.setAttribute('aria-hidden', 'true'); c.prepend(i);
    if (!reduce) { gsap.set(i, { opacity: 0 }); ScrollTrigger.create({ trigger: c, start: 'top 85%', once: true, onEnter: () => stamp(i) }); }
  });

  if (!reduce) {
    // 首屏视差（低档设备的静态首图）
    if (tier === 'low') gsap.to('.hero-media', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 } });
    if (tier === 'low') gsap.to('.hero-copy', { yPercent: -8, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: 1 } });

    // 标题按行升起
    $$('.reveal-lines').forEach((h) => gsap.from($$('.line > span', h), { yPercent: 110, duration: 0.95, ease: 'power4.out', stagger: 0.09, scrollTrigger: { trigger: h, start: 'top 85%', once: true } }));
    $$('.fade-up').forEach((el) => gsap.from(el, { y: 28, opacity: 0, duration: 0.85, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 82%', once: true } }));
    gsap.from('.stage-body', { opacity: 0, y: 40, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.stage-body', start: 'top 80%', once: true } });

    // 溯源双图差速
    gsap.to('.om-big', { y: -30, ease: 'none', scrollTrigger: { trigger: '.origin', start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
    gsap.to('.om-small', { y: -95, ease: 'none', scrollTrigger: { trigger: '.origin', start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
    $$('.origin-media img, .craft-fig img, .brew-fig img').forEach((img) => gsap.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
    gsap.set('.craft-fig img, .brew-fig img', { height: '114%', marginTop: '-7%' });

    // 六件
    ScrollTrigger.batch('.piece', { start: 'top 88%', once: true, onEnter: (els) => gsap.from(els, { opacity: 0, y: 40, duration: 0.65, ease: 'power3.out', stagger: 0.08 }) });
  }

  // 横向三幕：桌面锁定横移，移动端走横滑轨道
  ScrollTrigger.matchMedia({
    '(min-width: 861px) and (prefers-reduced-motion: no-preference)': () => {
      const track = $('#macroTrack'); const dist = () => track.scrollWidth - innerWidth;
      const tween = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '#macro', pin: true, scrub: 1, start: 'top top', end: () => '+=' + dist(), invalidateOnRefresh: true } });
      $$('.panel', track).forEach((p) => {
        gsap.fromTo($('img', p), { scale: 1.08 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'center center', scrub: true } });
        gsap.from($('.panel-copy', p), { opacity: 0, y: 24, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left 70%', once: true } });
      });
    },
  });

  // 工艺时间轴
  const steps = $$('.step'); const kiln = $('#kilnTemp');
  ScrollTrigger.create({
    trigger: '#timeline', start: 'top 70%', end: 'bottom 70%', scrub: reduce ? false : 0.6,
    onUpdate: (s) => { $('#tlFill').style.transform = `scaleY(${s.progress})`; kiln.textContent = Math.round(s.progress * 1310); },
  });
  steps.forEach((st) => ScrollTrigger.create({ trigger: st, start: 'top 68%', onEnter: () => st.classList.add('is-on'), onLeaveBack: () => st.classList.remove('is-on') }));
  if (reduce) { steps.forEach((s) => s.classList.add('is-on')); $('#tlFill').style.transform = 'scaleY(1)'; kiln.textContent = '1310'; }

  // ---------- 茶席配比 ----------
  const TEAS = [
    { g: '6 g', t: '95°C', s: '12 秒', x: '海南沉香' },
    { g: '5 g', t: '100°C', s: '20 秒', x: '老山檀香' },
    { g: '3 g', t: '80°C', s: '8 秒', x: '清栀子' },
  ];
  const tabs = $$('#teaTabs button'), bar = $('#tabBar');
  const moveBar = (b) => { bar.style.width = b.offsetWidth + 'px'; bar.style.transform = `translateX(${b.offsetLeft}px) translateY(${b.offsetTop + b.offsetHeight - bar.offsetTop - 1}px)`; };
  tabs.forEach((b) => b.addEventListener('click', () => {
    tabs.forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); });
    moveBar(b); const d = TEAS[+b.dataset.tea];
    $$('#ratios dd').forEach((dd) => {
      gsap.timeline().to(dd, { opacity: 0, y: -8, duration: reduce ? 0 : 0.15, ease: 'power2.in' })
        .add(() => { dd.textContent = d[dd.dataset.k]; })
        .fromTo(dd, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: reduce ? 0 : 0.35, ease: 'power2.out' });
    });
  }));
  const placeBar = () => moveBar($('#teaTabs button.is-on'));
  placeBar(); addEventListener('resize', placeBar); document.fonts && document.fonts.ready.then(placeBar);

  // ---------- 釉色联动（三维台 ↔ 选配） ----------
  const setGlaze = (g, from) => {
    $$('#edImgs img').forEach((i) => i.classList.toggle('is-on', i.dataset.glaze === g));
    $$('input[name=glaze]').forEach((i) => { i.checked = i.value === g; });
    if (from !== 'stage') window.dispatchEvent(new CustomEvent('jiyun:glaze', { detail: g }));
    window.dispatchEvent(new CustomEvent('jiyun:glaze-ui', { detail: g }));
  };
  window.__jiyun.setGlaze = setGlaze;
  $$('input[name=glaze]').forEach((i) => i.addEventListener('change', () => setGlaze(i.value, 'edition')));
  window.addEventListener('jiyun:stage-glaze', (e) => setGlaze(e.detail, 'stage'));

  // ---------- 底款落字 ----------
  const eOn = $('#engraveOn'), eWrap = $('.engrave'), eIn = $('#engraveInput'), badge = $('#engraveBadge'), bText = $('#engraveText');
  const cjk = /[㐀-鿿]/;
  const clean = (v) => { const arr = [...v.trim()]; return arr.some((c) => cjk.test(c)) ? arr.slice(0, 6).join('') : arr.slice(0, 12).join(''); };
  eOn.addEventListener('change', () => { eWrap.classList.toggle('is-open', eOn.checked); badge.classList.toggle('is-on', eOn.checked); if (eOn.checked) setTimeout(() => eIn.focus({ preventScroll: true }), 300); });
  eIn.addEventListener('input', () => { const v = clean(eIn.value); if (v !== eIn.value.trim()) eIn.value = v; bText.textContent = v || '霁云'; });
  $$('.font-switch button').forEach((b) => b.addEventListener('click', () => { $$('.font-switch button').forEach((x) => x.classList.toggle('is-on', x === b)); badge.classList.toggle('seal-font', b.dataset.font === 'seal'); }));
  badge.classList.add('seal-font');

  // ---------- 演示下单 ----------
  const modal = $('#modal'); let left = 42;
  const GN = { tianqing: '天青釉（经典）', yuebai: '月白釉', fenqing: '粉青釉' };
  $('#buyBtn').addEventListener('click', () => {
    const g = ($('input[name=glaze]:checked') || {}).value || 'tianqing';
    $('#modalGlaze').textContent = GN[g];
    $('#modalEngrave').textContent = eOn.checked ? `「${clean(eIn.value) || '霁云'}」${badge.classList.contains('seal-font') ? '篆意' : '宋体'}` : '不落字';
    $('#modalNo').textContent = String(500 - left + 1).padStart(3, '0');
    modal.hidden = false; lenis && lenis.stop();
    gsap.fromTo('.modal-card', { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: reduce ? 0 : 0.55, ease: 'power3.out' });
    $('#modalClose').focus();
  });
  const closeModal = () => { if (modal.hidden) return; modal.hidden = true; lenis && lenis.start(); left = Math.max(1, left - 1); $('#stockLeft').textContent = left; };
  $('#modalClose').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
