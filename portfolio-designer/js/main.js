/* 林屿作品集 · 动效与交互（GSAP + ScrollTrigger + Lenis） */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  gsap.registerPlugin(ScrollTrigger);
  const E4 = 'power4.inOut';
  window.__linyu = { ready: false };
  const SCRIPT_URL = document.currentScript.src;
  const cursorPos = { x: -9999, y: -9999 };
  let gl = null; // WebGL 图像层（仅桌面精确指针设备）

  // ---------- 案例数据（虚构） ----------
  const CASES = [
    { id: 'shanlan', no: '01', year: '2026', zh: '山岚茶室', en: 'SHANLAN TEA', cats: ['brand', 'web'], tags: ['品牌识别', '官网体验'],
      brief: '为杭州龙井山麓独立现代茶空间重塑视觉系统与预约官网，以茶汤色阶与宋体竖排营造静谧饮茶仪式。',
      bg: '茶室开在龙井山麓的一栋老屋里，主理人希望年轻客人不再把它当作“网红打卡点”，而是愿意坐下来喝完一泡茶的地方。我们从茶汤在不同冲泡次数下的色阶出发，建立了一套由浅到深的品牌色，并把预约流程压缩到三步。',
      role: '品牌策略、标志与标准字、色彩系统、预约官网视觉与动效、门店物料',
      palette: [['#E9E2CF', '一泡'], ['#C9B98F', '二泡'], ['#8F7A4E', '三泡'], ['#3F3A2C', '茶底'], ['#1E1D1A', '夜席']],
      type: [['山岚', 'Noto Serif SC 600 · 竖排标题'], ['Aa', 'Cormorant Garamond · 英文副标']],
      imgs: ['shanlan', 'shanlan-2', 'shanlan-3'], metrics: [['62%', '线上茶席预约转化率提升'], ['入选', 'Behance Branding 精选']] },
    { id: 'suguang', no: '02', year: '2025', zh: '素光器物', en: 'SUGUANG OBJECTS', cats: ['web'], tags: ['电商独立站', '艺术指导'],
      brief: '景德镇独立陶艺家工作室出海独立站，围绕器物釉面肌理打造沉浸式单品叙事页与 360° 细节浏览。',
      bg: '工作室一年只烧四窑，每件器物都有细微差别。官网放弃了常见的商品宫格，改为“一件器物一页”的叙事结构：先讲泥料与窑次，再给出 360° 细节与尺寸，最后才是购买。',
      role: '艺术指导、产品摄影脚本、独立站信息架构、单品叙事页模板、包装设计',
      palette: [['#EFE9DE', '素坯'], ['#D7CBB6', '米釉'], ['#A99A84', '砂胎'], ['#6B5F51', '铁斑'], ['#2B2723', '窑烟']],
      type: [['素光', 'Noto Serif SC 500 · 标题'], ['Aa', 'Inter 400 · 正文与参数']],
      imgs: ['suguang', 'suguang-2', 'suguang-3'], metrics: [['4′18″', '平均页面停留时长'], ['180+', '首月海外订单']] },
    { id: 'void', no: '03', year: '2025', zh: '空谷双年展', en: 'VOID BIENNALE', cats: ['brand', 'web'], tags: ['展览主视觉', '交互微站'],
      brief: '上海当代建筑与声音艺术双年展主视觉与动态海报系统，用随滚动变形的动态字形串联 16 个展厅导览。',
      bg: '展览主题是“空”。主视觉只用黑、白与混凝土灰，字形会随声音频谱和页面滚动发生拉伸。线上导览把 16 个展厅做成一条连续的滚动长卷，现场海报与线上动态共用一套字形参数。',
      role: '主视觉与动态海报系统、导视、线上导览微站、社交媒体动态模板',
      palette: [['#F2F2F0', '留白'], ['#CFCFCB', '清水混凝土'], ['#8C8C88', '阴影'], ['#3A3A38', '暗厅'], ['#0F0F0F', '空']],
      type: [['VOID', 'Inter Variable · 可变字重拉伸'], ['空谷', 'Noto Serif SC 900 · 主标题']],
      imgs: ['void', 'void-2', 'void-3'], metrics: [['24 万', '展期线上导览访问量'], ['16', '个展厅串联导览']] },
    { id: 'paper', no: '04', year: '2024', zh: '拾纸社', en: 'PAPER ARCHIVE', cats: ['print', 'web'], tags: ['书籍装帧', '数字档案馆'],
      brief: '独立艺术书店的线上选书杂志与纸张材质索引库，支持按纸张克重、触感与装帧工艺筛选藏书。',
      bg: '书店收藏了大量特种纸样本。我们为它设计了会员年刊的装帧，并把纸张样本整理成一个线上索引库：每种纸都有克重、触感、适合工艺的标签，读者可以按“摸起来的感觉”找书。',
      role: '年刊装帧与版式、纸张索引库产品设计、品牌延展物料',
      palette: [['#F5F1E8', '道林'], ['#E4DCCB', '牛皮'], ['#C2B8A3', '再生'], ['#77705F', '灰卡'], ['#26241F', '油墨']],
      type: [['拾纸', 'Noto Serif SC 400 · 书名'], ['01', 'JetBrains Mono · 编号与参数']],
      imgs: ['paper', 'paper-2', 'paper-3'], metrics: [['提名', '亚洲设计奖'], ['38%', '会员复购率提升']] },
  ];
  const byId = Object.fromEntries(CASES.map((c) => [c.id, c]));

  // ---------- 渲染作品 ----------
  $('#gallery').innerHTML = CASES.map((c) => `
    <article class="card" data-id="${c.id}" data-cats="${c.cats.join(' ')}">
      <div class="card-media"><img src="img/${c.imgs[0]}.webp" alt="${c.zh}项目主图" loading="lazy"></div>
      <div class="card-meta"><h3>${c.zh}<small>${c.en}</small></h3><span class="no mono">${c.no} · ${c.year}</span></div>
      <p>${c.brief}</p>
      <div class="tags">${c.tags.map((t) => `<span>${t}</span>`).join('')}</div>
      <a class="card-link" href="#work/${c.id}" data-open="${c.id}" aria-label="查看案例：${c.zh}"></a>
    </article>`).join('');
  $('#indexList').innerHTML = CASES.map((c) => `
    <li data-id="${c.id}" data-cats="${c.cats.join(' ')}"><button data-open="${c.id}">
      <span class="mono">${c.no}</span><span class="il-t">${c.zh}<small>${c.en}</small></span><span class="il-c">${c.tags.join(' / ')}</span><span class="mono il-y">${c.year}</span>
    </button></li>`).join('');
  $('#ipInner').innerHTML = CASES.map((c) => `<img src="img/${c.imgs[0]}.webp" alt="" data-id="${c.id}">`).join('');

  // ---------- 文字按行拆分（中英混排） ----------
  function splitLines(el) {
    if (!el.dataset.raw) el.dataset.raw = el.textContent.trim();
    const toks = el.dataset.raw.match(/[A-Za-z0-9@.\-]+|\s+|./gu) || [];
    el.innerHTML = toks.map((t) => (/^\s+$/.test(t) ? ' ' : `<span class="tk">${t}</span>`)).join('');
    const lines = []; let top = null;
    for (const s of $$('.tk', el)) { if (s.offsetTop !== top) { lines.push([]); top = s.offsetTop; } lines[lines.length - 1].push(s.textContent); }
    el.innerHTML = lines.map((l) => `<span class="line"><span>${l.join('')}</span></span>`).join('');
    return $$('.line > span', el);
  }

  // ---------- Lenis ----------
  let lenis = null;
  if (!reduce) {
    lenis = new Lenis({ lerp: 0.08, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  }
  window.__linyu.lenis = lenis;
  const scrollTo = (sel, immediate) => { const y = sel === '#top' ? 0 : $(sel).getBoundingClientRect().top + scrollY - 20; lenis ? lenis.scrollTo(y, { immediate, duration: 1.4 }) : scrollTo0(y); };
  const scrollTo0 = (y) => window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  $$('[data-scroll]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); scrollTo(a.dataset.scroll); }));

  // ---------- 上海时间 ----------
  const clock = $('#clock');
  const tick = () => { const t = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); clock.textContent = `SHANGHAI ${t} GMT+8`; };
  tick(); setInterval(tick, 10000);

  // ---------- 预加载 + 首屏 ----------
  const pre = $('#preloader');
  function heroIntro() {
    return gsap.timeline({ defaults: { ease: 'power4.out' } })
      .from('.hero-title .line > span', { yPercent: 110, duration: 0.95, stagger: 0.09 }, 0)
      .fromTo('.portrait-mask', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.1, ease: 'power3.out' }, 0.05)
      .from('.portrait-img', { scale: 1.18, duration: 1.1, ease: 'power3.out' }, 0.05)
      .from('.round-btn:not(.round-btn--accent)', { scale: 0, rotate: -90, duration: 0.9, ease: 'back.out(1.6)' }, 0.55)
      .from('.hero-side > *', { opacity: 0, y: 20, duration: 0.8, stagger: 0.08, ease: 'power3.out' }, 0.35)
      .from('.topbar', { opacity: 0, y: -14, duration: 0.7, ease: 'power3.out' }, 0.3);
  }
  const done = () => { pre.remove(); document.body.classList.remove('is-loading'); window.__linyu.ready = true; ScrollTrigger.refresh(); openFromHash(true); };
  if (reduce) { pre.remove(); window.__linyu.ready = true; setTimeout(() => openFromHash(true), 0); }
  else {
    document.body.classList.add('is-loading');
    const c = { v: 0 }; const out = $('#preCount'); let started = false;
    const go = () => { if (started) return; started = true;
      gsap.timeline()
        .to(c, { v: 100, duration: 0.6, ease: 'power2.inOut', onUpdate: () => { out.textContent = String(Math.round(c.v)).padStart(2, '0'); } })
        .to(pre, { clipPath: 'inset(0 0 100% 0)', duration: 0.85, ease: E4, onComplete: done }, '+=0.1')
        .add(heroIntro(), '-=0.25');
    };
    Promise.all([document.fonts ? document.fonts.ready : 0, new Promise((r) => { const i = $('.portrait-img'); i.complete ? r() : i.addEventListener('load', r, { once: true }); })]).then(go);
    setTimeout(go, 900);
  }

  // ---------- 光标 ----------
  const cur = $('#cursor'), curText = $('#cursorText');
  if (fine && !reduce) {
    document.documentElement.classList.add('has-cursor');
    const c = $('.cursor-c'); let mx = -100, my = -100, x = -100, y = -100;
    addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    gsap.ticker.add(() => { x += (mx - x) * 0.16; y += (my - y) * 0.16; c.style.transform = `translate(${x}px,${y}px)`; cursorPos.x = x; cursorPos.y = y; if (gl) cur.classList.toggle('is-lens', gl.hovering()); });
    document.addEventListener('mouseover', (e) => {
      const card = e.target.closest('.card, .index-list button');
      const link = !card && e.target.closest('a, button, input, select, textarea, label');
      cur.classList.toggle('is-card', !!card); cur.classList.toggle('is-link', !!link);
      curText.textContent = '查看案例';
    });
  }

  // ---------- 磁性按钮 ----------
  if (fine && !reduce) {
    const mags = $$('.magnetic');
    addEventListener('mousemove', (e) => {
      for (const m of mags) {
        const r = m.getBoundingClientRect(); if (!r.width) continue;
        const cx = r.left + r.width / 2 - (gsap.getProperty(m, 'x') || 0), cy = r.top + r.height / 2 - (gsap.getProperty(m, 'y') || 0);
        const dx = e.clientX - cx, dy = e.clientY - cy; const inner = $('.rb-inner', m);
        if (Math.hypot(dx, dy) < (r.width / 2) * 1.4) {
          m._in = true; gsap.to(m, { x: dx * 0.32, y: dy * 0.32, duration: 0.4, ease: 'power3.out' }); gsap.to(inner, { x: dx * 0.16, y: dy * 0.16, duration: 0.4, ease: 'power3.out' });
        } else if (m._in) { m._in = false; gsap.to([m, inner], { x: 0, y: 0, duration: 0.65, ease: 'elastic.out(1, 0.45)' }); }
      }
    }, { passive: true });
  }

  // ---------- 顶栏 / 视差 ----------
  ScrollTrigger.create({ start: 80, end: 'max', onToggle: (s) => $('#topbar').classList.toggle('is-solid', s.isActive) });
  if (!reduce) {
    gsap.to('.portrait-img', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 } });
    gsap.to('.hero-title', { yPercent: -6, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 } });
    gsap.fromTo('.studio-img img', { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.studio', start: 'top bottom', end: 'bottom top', scrub: true } });
    // 区块标题与段落按行切入
    $$('.sec-title').forEach((h) => { h.innerHTML = `<span class="line"><span>${h.innerHTML}</span></span>`; gsap.from($('.line > span', h), { yPercent: 110, duration: 0.95, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 88%', once: true } }); });
    $$('.split').forEach((p) => {
      const spans = splitLines(p);
      gsap.from(spans, { yPercent: 110, duration: 0.95, stagger: 0.09, ease: 'power4.out', scrollTrigger: { trigger: p, start: 'top 85%', once: true } });
    });
    let rw = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - rw) > 40) { rw = innerWidth; $$('.split').forEach((p) => { splitLines(p); }); } });
    // 卡片入场 + 图片视差
    $$('.card').forEach((c) => {
      gsap.from(c, { opacity: 0, y: 48, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 85%', once: true } });
      gsap.fromTo($('img', c), { yPercent: -9 }, { yPercent: 9, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    gsap.from('.exp-table li, .client-wall li', { opacity: 0, y: 24, duration: 0.6, stagger: 0.05, ease: 'power3.out', scrollTrigger: { trigger: '.exp', start: 'top 80%', once: true } });
  }

  // 深色段
  ScrollTrigger.create({ trigger: '#approach', start: 'top 65%', end: 'bottom 35%', toggleClass: { targets: document.body, className: 'is-dark' } });

  // 计数器
  $$('[data-count]').forEach((n) => ScrollTrigger.create({ trigger: n, start: 'top 85%', once: true, onEnter: () => {
    const o = { v: 0 }; gsap.to(o, { v: +n.dataset.count, duration: reduce ? 0 : 1.2, ease: 'power2.out', onUpdate: () => { n.textContent = Math.round(o.v); } });
  } }));

  // ---------- 视图切换 / 筛选 ----------
  const gallery = $('#gallery'), list = $('#indexList');
  $$('[data-view]').forEach((b) => b.addEventListener('click', () => {
    if (b.classList.contains('is-on')) return;
    $$('[data-view]').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); });
    const toIndex = b.dataset.view === 'index'; const show = toIndex ? list : gallery, hide = toIndex ? gallery : list;
    gsap.to(hide, { opacity: 0, y: 20, duration: reduce ? 0 : 0.3, ease: 'power2.in', onComplete: () => {
      hide.hidden = true; show.hidden = false; ScrollTrigger.refresh();
      gsap.fromTo(show, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: reduce ? 0 : 0.5, ease: 'power3.out' });
      gsap.fromTo(toIndex ? $$('li', list) : $$('.card', gallery), { opacity: 0, y: 30 }, { opacity: 1, y: 0, stagger: 0.06, duration: reduce ? 0 : 0.6, ease: 'power3.out' });
    } });
  }));
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-filter]').forEach((x) => x.classList.toggle('is-on', x === b));
    const f = b.dataset.filter; const items = [...$$('.card', gallery), ...$$('li', list)];
    gsap.to(items, { opacity: 0, duration: reduce ? 0 : 0.2, onComplete: () => {
      items.forEach((it) => it.classList.toggle('is-out', f !== 'all' && !it.dataset.cats.split(' ').includes(f)));
      ScrollTrigger.refresh();
      gsap.fromTo(items.filter((i) => !i.classList.contains('is-out')), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: reduce ? 0 : 0.5, stagger: 0.06, ease: 'power3.out' });
    } });
  }));

  // 索引列表：悬浮预览跟随 + 惯性倾角
  const ip = $('#indexPreview'), ipInner = $('#ipInner');
  if (fine) {
    let px = 0, py = 0, tx = 0, ty = 0, vx = 0;
    gsap.ticker.add(() => { const nx = px + (tx - px) * 0.12; vx = nx - px; px = nx; py += (ty - py) * 0.12; ip.style.transform = `translate(${px - 160}px, ${py - 110}px)`; ipInner.style.transform = `rotate(${Math.max(-4, Math.min(4, vx * 0.35))}deg)`; });
    list.addEventListener('mousemove', (e) => { tx = e.clientX + 40; ty = e.clientY; });
    $$('li', list).forEach((li) => li.addEventListener('mouseenter', () => { ip.classList.add('is-on'); $$('img', ipInner).forEach((i) => i.classList.toggle('is-on', i.dataset.id === li.dataset.id)); }));
    list.addEventListener('mouseleave', () => ip.classList.remove('is-on'));
  }

  // ---------- 案例抽屉 + 页面过渡 ----------
  const drawer = $('#drawer'), mask = $('#drawerMask'), content = $('#drawerContent'), scroller = $('#drawerScroll');
  let openId = null, lastFocus = null;
  gsap.set(drawer, { xPercent: 100 });
  function renderCase(c) {
    const next = CASES[(CASES.indexOf(c) + 1) % CASES.length];
    content.innerHTML = `
      <div class="d-hero"><img src="img/${c.imgs[0]}.webp" alt="${c.zh}主视觉"></div>
      <div class="d-head"><p class="d-meta mono">${c.no} · ${c.year} — ${c.tags.join(' / ')}</p><h2 id="dTitle">${c.zh}<small>${c.en}</small></h2></div>
      <div class="d-grid"><div><h4>项目背景</h4><p>${c.bg}</p></div><div><h4>我的工作</h4><p>${c.role}</p></div></div>
      <div class="palette">${c.palette.map(([h, n], i) => `<div style="background:${h};color:${i > 2 ? '#F4F1EA' : '#181816'}">${n}<br>${h}</div>`).join('')}</div>
      <div class="typespec">${c.type.map(([s, d], i) => `<div><p class="mono">TYPE 0${i + 1}</p><p class="ts-big" style="font-family:${i === 1 && /Inter|Mono/.test(d) ? (/Mono/.test(d) ? 'var(--mono)' : 'var(--sans)') : 'var(--display)'}">${s}</p><p class="mono">${d}</p></div>`).join('')}</div>
      <div class="d-shots"><img src="img/${c.imgs[1]}.webp" alt="${c.zh}过程图一" loading="lazy"><div class="two"><img src="img/${c.imgs[2]}.webp" alt="${c.zh}过程图二" loading="lazy"><img src="img/${c.imgs[0]}.webp" alt="${c.zh}细节" loading="lazy" style="object-position:30% 60%"></div></div>
      <div class="metrics">${c.metrics.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>
      <button class="d-next" data-next="${next.id}"><span class="mono">下一案例 · ${next.no}</span><strong>${next.zh} →</strong></button>`;
    $('.d-next', content).addEventListener('click', () => transitionTo(next.id));
    scroller.scrollTop = 0;
  }
  function openCase(id, instant) {
    const c = byId[id]; if (!c) return;
    lastFocus = document.activeElement; renderCase(c); openId = id;
    if (location.hash !== `#work/${id}`) history.replaceState(null, '', `#work/${id}`);
    mask.hidden = false; drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false'); lenis && lenis.stop();
    gsap.to(mask, { opacity: 1, duration: instant || reduce ? 0 : 0.5 });
    gsap.fromTo(drawer, { xPercent: 100 }, { xPercent: 0, duration: instant || reduce ? 0 : 0.65, ease: 'power4.out', onComplete: () => drawer.focus({ preventScroll: true }) });
    cur && cur.classList.remove('is-card');
  }
  function closeCase() {
    if (!openId) return; openId = null; history.replaceState(null, '', location.pathname + location.search);
    gsap.to(mask, { opacity: 0, duration: reduce ? 0 : 0.4, onComplete: () => { mask.hidden = true; } });
    gsap.to(drawer, { xPercent: 100, duration: reduce ? 0 : 0.55, ease: 'power3.in', onComplete: () => { drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); lenis && lenis.start(); lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true }); } });
  }
  // 黑色弧形遮罩自底向上扫过并显示目标名称
  const curtain = $('#curtain'), cLabel = $('#curtainLabel');
  function transitionTo(id) {
    const c = byId[id]; if (reduce) { renderCase(c); openId = id; history.replaceState(null, '', `#work/${id}`); return; }
    if (gl) { gl.dissolve(`img/${c.imgs[0]}.webp`, $('.d-hero', content).getBoundingClientRect(), () => { renderCase(c); openId = id; history.replaceState(null, '', `#work/${id}`); }); return; }
    cLabel.innerHTML = `${c.zh}<small>${c.no} — ${c.en}</small>`;
    gsap.timeline()
      .set(curtain, { yPercent: 125 }).set('.curtain-arc', { scaleY: 1 })
      .to(curtain, { yPercent: 0, duration: 0.75, ease: E4 })
      .to('.curtain-arc', { scaleY: 0, duration: 0.75, ease: E4 }, 0)
      .from(cLabel, { yPercent: 60, opacity: 0, duration: 0.5, ease: 'power3.out' }, 0.35)
      .add(() => { renderCase(c); openId = id; history.replaceState(null, '', `#work/${id}`); })
      .to(curtain, { yPercent: -125, duration: 0.75, ease: E4 }, '+=0.2')
      .set(curtain, { yPercent: 125 }).set('.curtain-arc', { scaleY: 1 });
  }
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]'); if (!o) return; e.preventDefault();
    const id = o.dataset.open, card = o.closest('.card, li');
    if (gl && card) { const box = $('.card-media', card) || card; gl.dissolve(`img/${byId[id].imgs[0]}.webp`, box.getBoundingClientRect(), () => openCase(id, true)); }
    else openCase(id);
  });
  $('#drawerClose').addEventListener('click', closeCase); mask.addEventListener('click', closeCase);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#brief').hidden) closeBrief(); else closeCase(); } });
  function openFromHash(first) { const m = location.hash.match(/^#work\/(\w+)/); if (m && byId[m[1]]) { if (first && !reduce) { transitionToOpen(m[1]); } else openCase(m[1], true); } }
  function transitionToOpen(id) { // 直链进入：先过幕，再打开
    const c = byId[id]; cLabel.innerHTML = `${c.zh}<small>${c.no} — ${c.en}</small>`;
    gsap.timeline().set(curtain, { yPercent: 0 }).add(() => openCase(id, true)).to(curtain, { yPercent: -125, duration: 0.75, ease: E4 }, '+=0.4').set(curtain, { yPercent: 125 });
  }
  addEventListener('hashchange', () => { const m = location.hash.match(/^#work\/(\w+)/); if (m && m[1] !== openId) openId ? transitionTo(m[1]) : openCase(m[1]); });

  // ---------- 手风琴 ----------
  $$('.acc').forEach((a) => $('.acc-head', a).addEventListener('click', () => {
    const open = !a.classList.contains('is-open'); const body = $('.acc-body', a);
    a.classList.toggle('is-open', open); $('.acc-head', a).setAttribute('aria-expanded', open);
    gsap.fromTo(body, { height: open ? 0 : body.scrollHeight }, { height: open ? body.scrollHeight : 0, duration: reduce ? 0 : 0.4, ease: 'power3.inOut', onComplete: () => { body.style.height = open ? 'auto' : '0px'; ScrollTrigger.refresh(); } });
  }));

  // ---------- 复制邮箱 / 社交 ----------
  const toast = $('#toast'); let tt;
  const say = (m) => { toast.textContent = m; toast.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('is-on'), 1800); };
  async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} ta.remove(); return ok; } }
  $('#copyEmail').addEventListener('click', async (e) => { await copy(e.currentTarget.dataset.email); say('已复制邮箱 hello@linyu.studio'); });
  $$('[data-social]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); say(`演示页面：${a.textContent} 链接不跳转`); }));

  // ---------- 项目简报 ----------
  const brief = $('#brief'), form = $('#briefForm');
  $('#openBrief').addEventListener('click', () => {
    brief.hidden = false; lenis && lenis.stop(); $('.brief-form', form).hidden = false; $('.brief-done', form).hidden = true; form.reset();
    gsap.fromTo('.brief', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: reduce ? 0 : 0.55, ease: 'power3.out' });
    setTimeout(() => form.name.focus(), 100);
  });
  function closeBrief() { brief.hidden = true; lenis && lenis.start(); }
  $('#briefClose').addEventListener('click', closeBrief);
  brief.addEventListener('click', (e) => { if (e.target === brief) closeBrief(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const name = form.name.value.trim(); const f = form.name.closest('.field');
    if (!name) { f.classList.add('is-err'); form.name.focus(); say('请先留下称呼'); return; }
    f.classList.remove('is-err');
    $('#doneSum').textContent = `${name} · ${form.type.value} · 预算 ${form.budget.value}`;
    gsap.to('.brief-form', { opacity: 0, duration: reduce ? 0 : 0.25, onComplete: () => {
      $('.brief-form', form).hidden = true; gsap.set('.brief-form', { opacity: 1 }); $('.brief-done', form).hidden = false;
      gsap.from('.brief-done > *', { opacity: 0, y: 16, stagger: 0.08, duration: reduce ? 0 : 0.5, ease: 'power3.out' });
    } });
  });

  // ---------- 作品长卷：无限循环，滚动速度驱动速度与倾斜 ----------
  const reelImgs = CASES.flatMap((c) => c.imgs.map((i) => [i, c.zh]));
  const track = $('#reelTrack');
  track.innerHTML = [0, 1].map((k) => reelImgs.map(([i, n], j) => `<figure class="reel-item${j % 3 === 1 ? ' tall' : ''}"${k ? ' aria-hidden="true"' : ''}><img src="img/${i}.webp" alt="${k ? '' : n}" loading="lazy" draggable="false"></figure>`).join('')).join('');
  let rx = 0, rSkew = 0, rDrag = 0, rDown = null;
  const vel = () => (lenis ? lenis.velocity : 0);
  const setW = () => track.scrollWidth / 2;
  track.addEventListener('pointerdown', (e) => { rDown = e.clientX; track.setPointerCapture(e.pointerId); });
  track.addEventListener('pointermove', (e) => { if (rDown === null) return; rDrag = e.clientX - rDown; rDown = e.clientX; rx += rDrag; });
  track.addEventListener('pointerup', () => { rDown = null; });
  if (!reduce) gsap.ticker.add(() => {
    const v = vel(); const w = setW(); if (!w) return;
    if (rDown === null) { rDrag *= 0.92; rx += rDrag; }
    rx -= 0.7 + v * 0.55; rx = ((rx % w) + w) % w - w;
    rSkew += (Math.max(-0.35, Math.min(0.35, v * 0.012)) - rSkew) * 0.12;
    track.style.transform = `translate3d(${rx}px,0,0)` + (gl ? '' : ` skewX(${-rSkew * 30}deg)`);
  });

  // ---------- 巨型姓名：可变字体随光标改变字重 / 宽度 / 字高 ----------
  const sig = $('#sig'), letters = $$('span:not(.sp)', sig); const st = letters.map(() => ({ w: 300, d: 100, h: 600, s: 0, y: 1 }));
  gsap.ticker.add((time) => {
    const r = sig.getBoundingClientRect(); if (r.bottom < -100 || r.top > innerHeight + 100) return;
    const coarse = !fine;
    const px = coarse ? r.left + r.width * (0.5 + 0.45 * Math.sin(time * 0.8)) : cursorPos.x;
    const py = coarse ? r.top + r.height / 2 : cursorPos.y;
    const near = Math.exp(-Math.pow(Math.max(0, Math.abs(py - (r.top + r.height / 2)) - r.height / 2) / 220, 2));
    letters.forEach((l, i) => {
      const b = l.getBoundingClientRect(); const dx = px - (b.left + b.width / 2);
      const k = reduce ? 0 : Math.exp(-Math.pow(dx / (innerWidth * 0.14), 2)) * near;
      const t = st[i]; const idle = reduce ? 0 : 0.12 * (Math.sin(time * 1.3 + i * 0.9) * 0.5 + 0.5);
      const kk = Math.max(k, idle);
      t.w += (220 + kk * 780 - t.w) * 0.14; t.d += (112 - kk * 70 - t.d) * 0.14; t.h += (560 + kk * 200 - t.h) * 0.14;
      t.s += ((dx > 0 ? -1 : 1) * k * 10 - t.s) * 0.14; t.y += (1 + kk * 0.12 - t.y) * 0.14;
      l.style.fontVariationSettings = `'wght' ${t.w.toFixed(0)}, 'wdth' ${t.d.toFixed(1)}, 'YTUC' ${t.h.toFixed(0)}, 'slnt' ${t.s.toFixed(1)}, 'opsz' 144`;
      l.style.transform = `scaleY(${t.y.toFixed(3)})`;
    });
  });

  // ---------- WebGL 图像层 ----------
  const canGL = fine && !reduce && innerWidth > 860 && (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  if (canGL) import(new URL('gl.js', SCRIPT_URL).href).then(({ initGL }) => {
    gl = initGL({ canvas: $('#gl'), cursor: cursorPos, velocity: vel, active: () => !openId && $('#brief').hidden });
    if (!gl) return;
    $$('.card').forEach((c) => gl.track($('.card-media', c), { lens: 95, radius: 6, alphaEl: c }));
    $$('.reel-item').forEach((f) => gl.track(f, { lens: 70, radius: 4, skew: () => rSkew }));
    gl.track($('.studio-img'), { lens: 0, radius: 6 });
  }).catch(() => {});

  addEventListener('load', () => ScrollTrigger.refresh());
})();
