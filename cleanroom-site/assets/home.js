/* 首页动效编排：Lenis 平滑滚动 + GSAP ScrollTrigger（CleanSpace 同一套），expo.out 阻尼、分阶入场；
   顶栏、下拉、手机菜单、语言切换、CAD 首屏（出图 → 对比条滑到中间）、部件联动、各段入场。 */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: 'expo.out', duration: 0.75 });   // 11-25 业主：节奏要明快，参照 CleanSpace

  // ---------------------------------------------------------------- 按钮文字翻滚（文字来自词典，填完再包）
  $$('[data-roll]').forEach(b => {
    const label = b.querySelector('[data-i18n]');
    if (!label) return;
    const txt = label.textContent;
    label.removeAttribute('data-i18n');
    label.className = 'roll'; label.innerHTML = '<span></span><span aria-hidden="true"></span>';
    label.children[0].textContent = txt; label.children[1].textContent = txt;
  });

  // ---------------------------------------------------------------- 平滑滚动
  let lenis = null;
  if (!reduce) {
    lenis = new Lenis({ duration: 1.0, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, wheelMultiplier: 1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href'); if (id.length < 2) return;
      const el = $(id); if (!el) return;
      e.preventDefault(); closeMobile(); lenis.scrollTo(el, { offset: -60, duration: 1.4 });
    }));
  }

  // ---------------------------------------------------------------- 顶栏：过了首屏变实；下滚隐藏、上滚出现
  const nav = $('#nav');
  let lastY = 0;
  const onScroll = y => {
    nav.classList.toggle('solid', y > 40);
    if (!document.body.classList.contains('menu-open') && !$('.mi.open')) nav.classList.toggle('hide', y > 320 && y > lastY + 2);
    if (y < lastY - 2 || y < 320) nav.classList.remove('hide');
    lastY = y;
  };
  if (lenis) lenis.on('scroll', e => onScroll(e.scroll)); else addEventListener('scroll', () => onScroll(scrollY), { passive: true });
  onScroll(scrollY);

  // ---------------------------------------------------------------- 下拉菜单：裁切展开 + 子项分阶
  $$('.mi[data-mega]').forEach(mi => {
    const panel = $('.mega-in', mi), items = $$('a', panel), btn = $('button', mi);
    let tl = null, timer = 0;
    const open = () => {
      clearTimeout(timer); if (mi.classList.contains('open')) return;
      $$('.mi.open').forEach(o => o !== mi && o.dispatchEvent(new Event('jm:close')));
      mi.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
      tl && tl.kill();
      tl = gsap.timeline()
        .fromTo(panel, { clipPath: 'inset(0 0 100% 0 round 18px)' }, { clipPath: 'inset(0 0 0% 0 round 18px)', duration: .45 })
        .fromTo(items, { y: 10, opacity: 0 }, { y: 0, opacity: 1, stagger: .03, duration: .5 }, .05);
    };
    const close = () => {
      tl && tl.kill(); btn.setAttribute('aria-expanded', 'false');
      tl = gsap.timeline({ onComplete: () => mi.classList.remove('open') })
        .to(panel, { clipPath: 'inset(0 0 100% 0 round 18px)', duration: .3, ease: 'expo.inOut' });
    };
    mi.addEventListener('jm:close', close);
    if (fine) { mi.addEventListener('pointerenter', open); mi.addEventListener('pointerleave', () => { timer = setTimeout(close, 140); }); }
    btn.addEventListener('click', () => (mi.classList.contains('open') ? close() : open()));
    mi.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); btn.focus(); } });
  });

  // ---------------------------------------------------------------- 手机菜单
  const mm = $('#mmenu'), burger = $('#burger');
  let mtl = null;
  function openMobile() {
    document.body.classList.add('menu-open'); burger.setAttribute('aria-expanded', 'true'); lenis && lenis.stop();
    mtl && mtl.kill();
    mtl = gsap.timeline()
      .set(mm, { visibility: 'visible' })
      .fromTo(mm, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .55, ease: 'expo.inOut' })
      .fromTo($$('a', mm), { y: 18, opacity: 0 }, { y: 0, opacity: 1, stagger: .025, duration: .55 }, .15);
  }
  function closeMobile() {
    if (!document.body.classList.contains('menu-open')) return;
    document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); lenis && lenis.start();
    mtl && mtl.kill();
    mtl = gsap.timeline().to(mm, { clipPath: 'inset(0 0 100% 0)', duration: .6, ease: 'expo.inOut' }).set(mm, { visibility: 'hidden' });
  }
  burger.addEventListener('click', () => (document.body.classList.contains('menu-open') ? closeMobile() : openMobile()));

  // ---------------------------------------------------------------- 语言切换：盖屏后换语言刷新
  $$('[data-lang-switch]').forEach(b => b.addEventListener('click', () => {
    const next = JMi18n.lang === 'en' ? 'zh-CN' : 'en';
    try { localStorage.setItem('jm-lang', next); } catch (e) {}
    const u = new URL(location.href); u.searchParams.set('lang', next);
    window.JMTransition ? JMTransition.go(u.href) : (location.href = u.href);
  }));

  // ---------------------------------------------------------------- 首屏：仿真演示视频，图例 / 章节 / 状态标随视频时间同步
  const video = $('#sim-video');
  video.src = matchMedia('(max-width: 900px)').matches ? 'assets/video/sim-960.mp4' : 'assets/video/sim-1600.mp4';
  // 公开站的视频走 CDN；CDN 打不开时退回同站文件
  video.addEventListener('error', () => {
    const i = video.src.indexOf('assets/' + 'video/');   // 拆开写，免得 build_demo.py 把它也换成 CDN 地址
    if (i > 0 && !video.src.startsWith(location.origin)) { video.src = video.src.slice(i); if (started) play(); }
  }, { once: true });
  // 10 个 2.4 秒镜头：奇数镜头是实景（图例淡出，与 tools/plant/compose.py 写的 timeline.json 一致）；
  // 第 5 个镜头是风淋室，喷嘴射流 20 m/s 量级，图例刻度换成 0–20
  const HIFI = [[2.4, 4.8], [7.2, 9.6], [12, 14.4], [16.8, 19.2], [21.6, 24]];
  const TICKS = [{ t: [9.6, 12], v: ['0', '10', '20'] }], TICK0 = ['0', '0.5', '1.0'];
  const tickEls = [...document.querySelectorAll('#sim-legend .lg-ticks span')];
  let tickNow = TICK0;
  const legend = $('#sim-legend'), prog = $('#sim-progress');
  let playing = false, heroVisible = true;
  const sync = () => {
    const now = video.currentTime || 0, dur = video.duration || 24;
    legend.classList.toggle('off', (window.JM_HIFI || HIFI).some(([x, y]) => now >= x && now < y));
    const tk = (TICKS.find(({ t: [x, y] }) => now >= x && now < y) || { v: TICK0 }).v;
    if (tk !== tickNow) { tickNow = tk; tickEls.forEach((e, i) => { e.textContent = tk[i]; }); }
    prog.style.transform = `scaleX(${(now / dur).toFixed(4)})`;
  };
  const tick = () => { sync(); if (playing) (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick)); };
  video.addEventListener('playing', () => { if (!playing) { playing = true; tick(); } });
  video.addEventListener('pause', () => { playing = false; });
  const play = () => { if (!reduce && heroVisible) video.play().catch(() => {}); };
  sync();
  let started = false;
  const startHero = () => {
    if (started) return; started = true;
    if (!reduce) gsap.fromTo('.hero-copy [data-hero]', { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: .06, duration: .8, delay: .05 });
    play();
  };
  addEventListener('jm:reveal', startHero);
  if (!document.documentElement.classList.contains('jm-tr')) setTimeout(startHero, 50);
  new IntersectionObserver(es => { heroVisible = es[0].isIntersecting; heroVisible ? (started && play()) : video.pause(); }).observe(video);

  // ---------------------------------------------------------------- 交互气流：进入视口前 600px 才加载 Three.js 与流场
  const airStage = $('#airlab-stage');
  if (airStage) {
    let air = null, loading = false;
    const load = async name => {
      if (loading) return; loading = true;
      try {
        const mod = await import('./airlab.js');
        if (air) air.dispose();
        air = await mod.mountAirlab(airStage, 'assets/airlab/' + name);
        const meta = await fetch('assets/airlab/' + name + '.json').then(r => r.json());
        const vm = $('[data-air-vmax]', airStage); if (vm) vm.textContent = String(meta.vmax);
      } catch (e) { console.warn('airlab', e); }
      loading = false;
    };
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); load('fill'); } }, { rootMargin: '600px 0px' }).observe(airStage);
    $$('[data-air]').forEach(b => b.addEventListener('click', () => {
      $$('[data-air]').forEach(x => x.classList.toggle('on', x === b)); load(b.dataset.air);
    }));
  }

  // ---------------------------------------------------------------- 各段入场：标题遮罩上升、元素分阶上浮、图片裁切展开
  if (!reduce) {
    $$('[data-anim="mask"]').forEach(h => {
      const html = h.innerHTML;
      h.innerHTML = html.split(/<br\s*\/?>/i).map(s => `<span class="mask-line"><span>${s}</span></span>`).join('');
      gsap.from($$('.mask-line > span', h), { yPercent: 110, duration: .8, stagger: .06, scrollTrigger: { trigger: h, start: 'top 88%' } });
    });
    ScrollTrigger.batch('[data-anim="up"]', {
      start: 'top 92%',
      onEnter: els => gsap.fromTo(els, { y: 22, opacity: 0 }, { y: 0, opacity: 1, stagger: .05, duration: .7, overwrite: true }),
    });
    gsap.set('[data-anim="up"]', { opacity: 0 });
    $$('[data-anim="img"]').forEach(m => {
      const img = $('img', m);
      gsap.timeline({ scrollTrigger: { trigger: m, start: 'top 88%' } })
        .fromTo(m, { clipPath: 'inset(14% 0 0 0 round 22px)' }, { clipPath: 'inset(0% 0 0 0 round 22px)', duration: .9 })
        .fromTo(img, { scale: 1.16 }, { scale: 1.06, duration: 1.1 }, 0);
      gsap.to(img, { yPercent: -6, ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    // 流程线随滚动画出
    const line = $('.steps .line');
    if (line) gsap.to(line, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top 80%', end: 'bottom 55%', scrub: .6 } });
    $$('.step').forEach((s, i) => gsap.fromTo($('.dot', s), { borderColor: 'rgba(255,255,255,.3)' }, { borderColor: getComputedStyle(document.documentElement).getPropertyValue('--accent'), duration: .6, scrollTrigger: { trigger: '.steps', start: `top+=${i * 60} 70%` } }));
  }
  // 数字
  $$('[data-count]').forEach(el => {
    const target = +el.dataset.count, unit = el.querySelector('small');
    const o = { v: 0 };
    const draw = () => { el.firstChild.nodeValue = Math.round(o.v).toLocaleString(JMi18n.locale); };
    el.insertBefore(document.createTextNode('0'), unit);
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => gsap.to(o, { v: target, duration: reduce ? 0 : 1.1, ease: 'power3.out', onUpdate: draw }) });
  });
  const iso = $('#iso'); if (iso) runIsoCounter(iso);
  const proc = $('#proc-fx'); if (proc) FX.laminar(proc, { ceiling: false, gap: 22 });
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
