/* 陈默个人主页 · 交互（原生 JS + GSAP / ScrollTrigger + Lenis） */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const root = document.documentElement;
  gsap.registerPlugin(ScrollTrigger);
  window.__mochen = { ready: false };
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  $('#kbdHint').textContent = isMac ? '⌘ K' : 'Ctrl K';

  // ---------- toast / 复制 ----------
  const toast = $('#toast'); let tt;
  const say = (m) => { toast.textContent = m; toast.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('is-on'), 1800); };
  async function copyEmail() {
    const t = 'mo@chenmo.dev';
    try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch {} a.remove(); }
    say('已复制 mo@chenmo.dev');
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-copy]')) { e.preventDefault(); copyEmail(); }
    const f = e.target.closest('[data-fake]'); if (f) { e.preventDefault(); say(`演示页面：${f.dataset.fake}`); }
    if (e.target.closest('[data-open-cmd]')) openPal();
  });

  // ---------- Lenis（轻阻尼，保持清脆） ----------
  let lenis = null;
  if (!reduce) { lenis = new Lenis({ lerp: 0.14, smoothWheel: true }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
  window.__mochen.lenis = lenis;
  const go = (id) => { const el = $(id); if (!el) return; const y = el.getBoundingClientRect().top + scrollY - (innerWidth > 1023 ? 88 : 20); lenis ? lenis.scrollTo(y, { duration: 0.9 }) : window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); };
  $$('.toc a, .dock a[href^="#"]:not([data-fake])').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(a.getAttribute('href')); }));

  // ---------- 启动幕 ----------
  const boot = $('#boot');
  function intro() {
    return gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('.name .line > span, .role .line > span', { yPercent: 110, duration: 0.6, stagger: 0.06 }, 0)
      .from('.avatar, .bio, .cmd, .toc a, .side-bottom > *', { opacity: 0, y: 12, filter: 'blur(6px)', duration: 0.55, stagger: 0.06, ease: 'cubic-bezier(0.22,1,0.36,1)' }, 0.05)
      .from('#about > *', { opacity: 0, y: 12, filter: 'blur(6px)', duration: 0.55, stagger: 0.06 }, 0.15)
      .from('.dock', { y: 80, opacity: 0, duration: 0.6 }, 0.4);
  }
  const ready = () => { boot.remove(); document.body.classList.remove('is-booting'); window.__mochen.ready = true; ScrollTrigger.refresh(); initShell(); };
  if (reduce) { boot.remove(); window.__mochen.ready = true; setTimeout(initShell, 0); }
  else {
    document.body.classList.add('is-booting');
    const log = $('#bootLog'), bar = $('#bootBar');
    const lines = ['$ npx mochen-dev', '<b>✓</b> resolve fonts        14ms', '<b>✓</b> hydrate projects     6ms', '<b>✓</b> compile shaders      9ms', '<b>✓</b> ready in <b>0.6s</b>'];
    const tl = gsap.timeline();
    lines.forEach((l, i) => tl.add(() => { log.innerHTML += (i ? '\n' : '') + l; }, i * 0.12));
    tl.to(bar, { width: '100%', duration: 0.6, ease: 'power2.inOut' }, 0)
      .to(boot, { clipPath: 'inset(0 0 100% 0)', duration: 0.6, ease: 'power4.inOut', onComplete: ready }, 0.75)
      .add(intro(), 0.95);
  }

  // ---------- 主题切换（View Transitions 圆弧扩散） ----------
  function setTheme(t, x, y) {
    const apply = () => { root.dataset.theme = t; try { localStorage.setItem('mochen-theme', t); } catch {} $('meta[name=theme-color]').content = t === 'dark' ? '#0B0E14' : '#F6F7F9'; };
    if (!document.startViewTransition || reduce) { apply(); return; }
    x = x ?? innerWidth - 40; y = y ?? 40; const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 520, easing: 'cubic-bezier(0.22,1,0.36,1)', pseudoElement: '::view-transition-new(root)' });
    });
  }
  const toggleTheme = (e) => { const b = e?.currentTarget?.getBoundingClientRect?.(); setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', b ? b.left + b.width / 2 : undefined, b ? b.top + b.height / 2 : undefined); };
  $('#themeBtn').addEventListener('click', toggleTheme);

  // ---------- 着色器流场背景 + 聚光灯 ----------
  const mouse = { x: innerWidth * 0.6, y: innerHeight * 0.3 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; root.style.setProperty('--mx', e.clientX + 'px'); root.style.setProperty('--my', e.clientY + 'px'); }, { passive: true });
  const weak = !fine && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3);
  let field = null;
  try { field = window.MochenField($('#field'), { dpr: fine ? Math.min(devicePixelRatio, 1) : 0.5, octaves: fine ? 5 : 3 }); } catch (e) { field = null; }
  const setAcc = () => { if (field) field.st.acc = root.dataset.theme === 'light' ? [0.05, 0.58, 0.53] : [0.37, 0.92, 0.83]; };
  setAcc(); new MutationObserver(setAcc).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  const fm = { x: mouse.x, y: mouse.y }; let fVel = 0;
  const drawField = (time) => {
    if (!field || document.body.classList.contains('is-overlay') || document.body.classList.contains('no-dots')) return;
    fm.x += (mouse.x - fm.x) * 0.08; fm.y += (mouse.y - fm.y) * 0.08;
    fVel += (((lenis && lenis.velocity) || 0) - fVel) * 0.1;
    field.draw(reduce ? 12 : time, fm.x, fm.y, scrollY, fVel);
  };
  if (field) { if (reduce || weak) { drawField(12); addEventListener('resize', () => setTimeout(() => drawField(12), 50)); } else gsap.ticker.add(drawField); }
  window.__mochen.field = field;


  // ---------- 光标 ----------
  if (fine && !reduce) {
    root.classList.add('has-cursor'); const c = $('#cursor'); let x = -50, y = -50;
    gsap.ticker.add(() => { x += (mouse.x - x) * 0.35; y += (mouse.y - y) * 0.35; c.style.transform = `translate(${x}px,${y}px)`; });
    document.addEventListener('mouseover', (e) => { const t = e.target.closest('input:not([type=range])'); const l = !t && e.target.closest('a, button, .proj, [role=option], input'); c.classList.toggle('is-text', !!t); c.classList.toggle('is-link', !!l); });
  }
  // 磁性按钮
  if (fine && !reduce) {
    const mags = $$('.magnetic');
    addEventListener('mousemove', (e) => {
      for (const m of mags) {
        const r = m.getBoundingClientRect(); const cx = r.left + r.width / 2 - gsap.getProperty(m, 'x'), cy = r.top + r.height / 2 - gsap.getProperty(m, 'y');
        const dx = e.clientX - cx, dy = e.clientY - cy; const inside = Math.abs(dx) < r.width * 0.7 && Math.abs(dy) < r.height * 0.9;
        if (inside) { m._in = true; gsap.to(m, { x: dx * 0.22, y: dy * 0.3, duration: 0.3, ease: 'power3.out' }); gsap.to(m.firstElementChild, { x: dx * 0.1, y: dy * 0.12, duration: 0.3 }); }
        else if (m._in) { m._in = false; gsap.to([m, m.firstElementChild], { x: 0, y: 0, duration: 0.5, ease: 'elastic.out(1, 0.5)' }); }
      }
    }, { passive: true });
  }

  // ---------- 项目 ----------
  const S = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  const thumbLoom = () => { // 节点画布
    let b = '<rect width="320" height="200" fill="var(--code-bg)"/>';
    for (let x = 0; x < 320; x += 16) for (let y = 0; y < 200; y += 16) b += `<circle cx="${x}" cy="${y}" r=".7" fill="var(--text-muted)" opacity=".35"/>`;
    const n = [[30, 40, 'source'], [30, 120, 'csv'], [130, 70, 'schema'], [130, 150, 'filter'], [235, 40, 'merge'], [235, 125, 'export']];
    const e = [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5]];
    for (const [a, c] of e) { const [x1, y1] = n[a], [x2, y2] = n[c]; b += `<path d="M${x1 + 62} ${y1 + 13} C${x1 + 90} ${y1 + 13} ${x2 - 30} ${y2 + 13} ${x2} ${y2 + 13}" stroke="${c === 4 ? '#A78BFA' : 'var(--accent)'}" stroke-width="1.6" fill="none" opacity=".9"/>`; }
    for (const [x, y, t] of n) b += `<rect x="${x}" y="${y}" width="62" height="26" rx="6" fill="var(--surface)" stroke="var(--border)"/><circle cx="${x + 9}" cy="${y + 13}" r="3" fill="var(--accent)"/><text x="${x + 17}" y="${y + 17}" font-family="monospace" font-size="9" fill="var(--text)">${t}</text>`;
    b += '<rect x="250" y="160" width="60" height="32" rx="4" fill="var(--surface)" stroke="var(--border)"/><rect x="262" y="168" width="22" height="12" fill="none" stroke="var(--accent)" stroke-width="1"/>';
    return S(320, 200, b);
  };
  const thumbTrace = () => { // 火焰图
    let b = '<rect width="320" height="200" fill="var(--code-bg)"/><text x="12" y="20" font-family="monospace" font-size="9" fill="var(--text-muted)">tinytrace · session 3f9a · 4.8 KB</text>';
    const cols = ['#F97316', '#FB923C', '#FBBF24', '#F59E0B', '#FCD34D']; let s = 7; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const row = (y, x0, x1, depth) => { if (depth > 5 || x1 - x0 < 8) return; let x = x0; while (x < x1 - 4) { const w = Math.min(x1 - x, 10 + r() * (x1 - x0) * 0.7); b += `<rect x="${x + 0.5}" y="${y}" width="${w - 1}" height="15" rx="2" fill="${cols[depth % 5]}" opacity="${0.92 - depth * 0.08}"/>`; if (r() > 0.25) row(y - 17, x + 2, x + w - 2, depth + 1); x += w + (r() > 0.7 ? 6 : 0); } };
    row(176, 12, 308, 0);
    b += '<path d="M12 40 L60 46 L110 38 L160 52 L210 44 L260 49 L308 42" stroke="var(--accent)" stroke-width="1.4" fill="none"/>';
    return S(320, 200, b);
  };
  const thumbDiff = () => { // 双栏 Diff
    let b = '<rect width="320" height="200" fill="var(--code-bg)"/><line x1="160" y1="0" x2="160" y2="200" stroke="var(--border)"/>';
    const rows = [0, 0, -1, 0, 1, 1, 0, -1, 0, 0, 1, 0]; let y = 14;
    for (let i = 0; i < rows.length; i++, y += 15) {
      const t = rows[i]; const w1 = 40 + ((i * 37) % 80), w2 = 40 + ((i * 53) % 90);
      if (t === -1) b += `<rect x="0" y="${y - 9}" width="160" height="14" fill="rgba(248,113,113,.16)"/>`;
      if (t === 1) b += `<rect x="160" y="${y - 9}" width="160" height="14" fill="rgba(74,222,128,.16)"/>`;
      b += `<text x="6" y="${y + 1}" font-family="monospace" font-size="8" fill="var(--text-muted)">${i + 1}</text><rect x="22" y="${y - 5}" width="${t === 1 ? 0 : w1}" height="5" rx="2" fill="${t === -1 ? '#F87171' : 'var(--text-muted)'}" opacity=".7"/>`;
      b += `<text x="166" y="${y + 1}" font-family="monospace" font-size="8" fill="var(--text-muted)">${i + 1}</text><rect x="182" y="${y - 5}" width="${t === -1 ? 0 : w2}" height="5" rx="2" fill="${t === 1 ? '#4ADE80' : 'var(--text-muted)'}" opacity=".7"/>`;
    }
    return S(320, 200, b);
  };
  const PROJECTS = [
    { id: 'loom', name: 'LoomFlow', zh: '浏览器端多节点数据编排引擎', stack: ['TypeScript', 'Canvas 2D', 'WebWorker'], stars: '1,840', thumb: thumbLoom(),
      desc: '零依赖无限画布工作流编辑器，支持万级节点 60fps 缩放拖拽与实时 JSON Schema 校验。',
      arch: [['Canvas 渲染层', '视口裁剪 · 脏矩形'], ['图模型', '增量拓扑排序'], ['WebWorker', 'Schema 校验']],
      code: `<span class="c">// 只重绘进入视口的节点</span>\n<span class="k">const</span> visible = quadtree.<span class="s">query</span>(viewport.<span class="s">expand</span>(<span class="n">64</span>));\n<span class="k">for</span> (<span class="k">const</span> node <span class="k">of</span> visible) painter.<span class="s">draw</span>(node, camera);\nworker.<span class="s">postMessage</span>({ type: <span class="s">'validate'</span>, diff });`,
      metrics: [['10k', '节点仍保持 60fps'], ['0', '运行时依赖'], ['38 KB', 'gzip 后体积']] },
    { id: 'trace', name: 'TinyTrace', zh: '轻量级前端性能与埋点回放 SDK', stack: ['Rust', 'WASM', 'ClickHouse'], stars: '1,290', thumb: thumbTrace(),
      desc: '压缩后仅 4.8 KB 的端侧错误捕获与会话录像工具，通过 WASM 增量压缩减少 72% 上报流量。',
      arch: [['浏览器 SDK', '采样 · 去重'], ['WASM 压缩', '增量快照'], ['ClickHouse', '聚合与回放']],
      code: `<span class="k">#[wasm_bindgen]</span>\n<span class="k">pub fn</span> <span class="s">diff_snapshot</span>(prev: &amp;[<span class="k">u8</span>], next: &amp;[<span class="k">u8</span>]) -&gt; Vec&lt;<span class="k">u8</span>&gt; {\n    xor_rle(prev, next) <span class="c">// 相邻快照只传差异</span>\n}`,
      metrics: [['4.8 KB', 'SDK 压缩后'], ['−72%', '上报流量'], ['<1ms', '单次采样耗时']] },
    { id: 'ink', name: 'InkDiff', zh: '本地优先的 Markdown 协作与语义对比器', stack: ['Next.js', 'CRDT', 'IndexedDB'], stars: '760', thumb: thumbDiff(),
      desc: '无需登录即可离线使用的文档对比工具，支持代码块语法级差异高亮与一键导出审阅批注。',
      arch: [['编辑器', 'CRDT 文档'], ['语义 Diff', 'AST 级比对'], ['IndexedDB', '离线持久化']],
      code: `<span class="k">const</span> a = <span class="s">parseMarkdown</span>(left), b = <span class="s">parseMarkdown</span>(right);\n<span class="k">const</span> ops = <span class="s">treeDiff</span>(a, b, { granularity: <span class="s">'token'</span> });\n<span class="k">await</span> db.<span class="s">put</span>(<span class="s">'reviews'</span>, { ops, at: Date.<span class="s">now</span>() });`,
      metrics: [['100%', '离线可用'], ['3', '种对比粒度'], ['1 键', '导出审阅批注']] },
    { id: 'shader', name: 'ShaderBench', zh: 'WebGL 着色器在线调参工坊', stack: ['WebGL2', 'GLSL', 'Vite'], stars: '340', thumb: '<img src="img/shaderbench.webp" alt="深色背景上的流体霓虹渲染" loading="lazy">',
      desc: '内置 24 组噪声与材质预设的实时着色器调试器，支持自动生成参数滑块与导出无依赖 ES 模块。',
      arch: [['GLSL 解析', 'uniform 提取'], ['滑块生成', '类型推断'], ['导出', '无依赖 ES 模块']],
      code: `<span class="k">uniform float</span> uScale; <span class="c">// @range 0.1..8</span>\n<span class="k">uniform vec3</span>  uTint;  <span class="c">// @color</span>\n<span class="k">void</span> <span class="s">main</span>() { gl_FragColor = <span class="k">vec4</span>(uTint * <span class="s">fbm</span>(vUv * uScale), <span class="n">1.0</span>); }`,
      metrics: [['24', '组噪声与材质预设'], ['0 配置', '自动生成滑块'], ['ESM', '一键导出']] },
  ];
  const arrow = '<svg class="arrow" viewBox="0 0 24 24"><path d="M7 17L17 7M8 7h9v9"/></svg>';
  $('#projectList').innerHTML = PROJECTS.map((p) => `
    <button class="proj fx-item" data-proj="${p.id}">
      <div class="thumb">${p.thumb}</div>
      <div><h3>${p.name} · ${p.zh}${arrow}</h3><p>${p.desc}</p>
        <div class="chips">${p.stack.map((s) => `<span>${s}</span>`).join('')}</div>
        <div class="meta"><span class="star">★ ${p.stars}</span><span>Demo ↗</span><span>MIT</span></div></div>
    </button>`).join('');
  $$('.proj').forEach((c) => c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--card-x', e.clientX - r.left + 'px'); c.style.setProperty('--card-y', e.clientY - r.top + 'px'); }));

  // 项目架构速览弹窗
  const modal = $('#modal'), mBody = $('#mBody'); let lastFocus;
  function archSvg(a) {
    let b = ''; a.forEach(([t, s], i) => { const x = 10 + i * 230; b += `<rect x="${x}" y="20" width="190" height="64" rx="10" fill="var(--surface)" stroke="var(--border-glow)"/><text x="${x + 16}" y="47">${t}</text><text x="${x + 16}" y="68" style="fill:var(--text-muted)">${s}</text>`; if (i < a.length - 1) b += `<path d="M${x + 196} 52 H${x + 224}" stroke="var(--accent)" stroke-width="1.5" marker-end="url(#ah)"/>`; });
    return `<svg viewBox="0 0 680 104"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--accent)"/></marker></defs>${b}</svg>`;
  }
  function openProj(id) {
    const p = PROJECTS.find((x) => x.id === id); lastFocus = document.activeElement;
    mBody.innerHTML = `<p class="m-k mono">ARCHITECTURE · ★ ${p.stars}</p><h3 id="mTitle">${p.name} · ${p.zh}</h3><p>${p.desc}</p>
      <div class="arch">${archSvg(p.arch)}</div><pre class="code">${p.code}</pre>
      <div class="m-metrics">${p.metrics.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>`;
    modal.hidden = false; document.body.classList.add('is-overlay'); lenis && lenis.stop();
    gsap.fromTo('.modal-card', { opacity: 0, y: 16, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: reduce ? 0 : 0.3, ease: 'power3.out' });
    $('#mClose').focus();
  }
  const closeModal = () => { if (modal.hidden) return; modal.hidden = true; document.body.classList.remove('is-overlay'); lenis && lenis.start(); lastFocus && lastFocus.focus(); };
  $$('.proj').forEach((c) => c.addEventListener('click', () => openProj(c.dataset.proj)));
  $('#mClose').addEventListener('click', closeModal); modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  // ---------- 入场与目录高亮 ----------
  if (!reduce) {
    ScrollTrigger.batch('.fx-item', { start: 'top 90%', once: true, onEnter: (els) => gsap.from(els, { opacity: 0, y: 14, filter: 'blur(6px)', duration: 0.45, stagger: 0.08, ease: 'power2.out' }) });
    $$('.sec-k').forEach((h) => gsap.from(h, { opacity: 0, x: -10, duration: 0.4, ease: 'power2.out', scrollTrigger: { trigger: h, start: 'top 90%', once: true } }));
    gsap.from('.widget', { opacity: 0, y: 16, duration: 0.45, stagger: 0.08, ease: 'power2.out', scrollTrigger: { trigger: '.lab', start: 'top 85%', once: true } });
    gsap.from('.stack > div, .heat', { opacity: 0, y: 14, duration: 0.45, stagger: 0.08, scrollTrigger: { trigger: '.stack', start: 'top 90%', once: true } });
    gsap.from('.contact-t, .contact-btns', { opacity: 0, y: 14, filter: 'blur(6px)', duration: 0.5, stagger: 0.08, scrollTrigger: { trigger: '#contact', start: 'top 85%', once: true } });
    // 轻视差：缩略图在卡片内缓移
    $$('.thumb > *').forEach((t) => gsap.fromTo(t, { yPercent: -4, scale: 1.1 }, { yPercent: 4, scale: 1.1, ease: 'none', scrollTrigger: { trigger: t.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
  }
  const tocLinks = $$('.toc a');
  ['about', 'projects', 'lab', 'experience'].forEach((id) => ScrollTrigger.create({ trigger: '#' + id, start: 'top 45%', end: 'bottom 45%', onToggle: (s) => { if (s.isActive) tocLinks.forEach((a) => a.classList.toggle('is-on', a.dataset.sec === id)); } }));
  // 计数
  $$('[data-count]').forEach((n) => ScrollTrigger.create({ trigger: n, start: 'top 95%', once: true, onEnter: () => { const o = { v: 0 }, dec = +(n.dataset.dec || 0); gsap.to(o, { v: +n.dataset.count, duration: reduce ? 0 : 1, delay: reduce ? 0 : 1, ease: 'power2.out', onUpdate: () => { n.textContent = o.v.toFixed(dec); } }); } }));

  // ---------- 实验室 1：弹簧阻尼 ----------
  (() => {
    const c = $('#springCv'), g = c.getContext('2d'); let w, h, dpr; const K = 260, C = 22;
    let x = 0, y = 0, vx = 0, vy = 0, drag = false, hist = [];
    const size = () => { dpr = Math.min(devicePixelRatio, 2); w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); new ResizeObserver(size).observe(c);
    const cx = () => w * 0.3, cy = () => h * 0.5;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left - cx(), e.clientY - r.top - cy()]; };
    c.addEventListener('pointerdown', (e) => { const [px, py] = pos(e); if (Math.hypot(px - x, py - y) < 34) { drag = true; c.setPointerCapture(e.pointerId); } });
    c.addEventListener('pointermove', (e) => { if (!drag) return; let [px, py] = pos(e); px = Math.max(-cx() + 12, Math.min(w * 0.42 - 12, px)); py = Math.max(-cy() + 12, Math.min(cy() - 12, py)); x = px; y = py; vx = vy = 0; });
    c.addEventListener('pointerup', () => { drag = false; });
    let last = performance.now(); let visible = true;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(c);
    function step(now) {
      requestAnimationFrame(step); const dt = Math.min(0.032, (now - last) / 1000); last = now; if (!visible) return;
      if (!drag) { const ax = -K * x - C * vx, ay = -K * y - C * vy; vx += ax * dt; vy += ay * dt; x += vx * dt; y += vy * dt; }
      hist.push(x); if (hist.length > 140) hist.shift();
      const acc = getComputedStyle(root).getPropertyValue('--accent').trim(), mut = getComputedStyle(root).getPropertyValue('--text-muted').trim();
      g.clearRect(0, 0, w, h);
      g.strokeStyle = mut; g.globalAlpha = 0.35; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(cx(), 0); g.lineTo(cx(), h); g.moveTo(w * 0.6, h / 2); g.lineTo(w, h / 2); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      // 弹簧线
      g.strokeStyle = mut; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(cx(), cy()); g.lineTo(cx() + x, cy() + y); g.stroke(); g.globalAlpha = 1;
      // 波形
      g.strokeStyle = acc; g.lineWidth = 1.5; g.beginPath(); hist.forEach((v, i) => { const X = w * 0.6 + (i / 140) * w * 0.4, Y = h / 2 + v * 0.45; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); g.lineWidth = 1;
      // 球
      const bx = cx() + x, by = cy() + y; const gr = g.createRadialGradient(bx, by, 0, bx, by, 30); gr.addColorStop(0, acc); gr.addColorStop(0.35, acc); gr.addColorStop(1, 'transparent');
      g.globalAlpha = 0.35; g.fillStyle = gr; g.beginPath(); g.arc(bx, by, 30, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = acc; g.beginPath(); g.arc(bx, by, 11, 0, 7); g.fill();
    }
    x = 60; y = -30; requestAnimationFrame(step);
  })();

  // ---------- 实验室 2：按键 ----------
  (() => {
    let ac; const click = (f) => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), gn = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; gn.gain.setValueAtTime(0.12, ac.currentTime); gn.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.08); o.connect(gn).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.09); } catch {} };
    const keys = $$('.key'); const F = [520, 590, 660, 740];
    const press = (k, i) => {
      k.classList.add('is-down'); click(F[i]); $('#keyTip').textContent = `${k.textContent} · ${['TypeScript', 'Rust', 'WebGL', 'AI 工程'][i]}`;
      const r = document.createElement('span'); r.className = 'ripple'; k.appendChild(r);
      gsap.to(r, { scale: 9, opacity: 0, duration: 0.5, ease: 'power2.out', onComplete: () => r.remove() });
      setTimeout(() => k.classList.remove('is-down'), 120);
    };
    keys.forEach((k, i) => k.addEventListener('pointerdown', () => press(k, i)));
    addEventListener('keydown', (e) => { if (e.target.closest('input') || e.metaKey || e.ctrlKey) return; const i = 'trga'.indexOf(e.key.toLowerCase()); if (i >= 0) press(keys[i], i); });
  })();

  // ---------- 实验室 3：对比度 ----------
  (() => {
    const hue = $('#ccHue'), light = $('#ccLight'), sample = $('#ccSample');
    const hsl2rgb = (h, s, l) => { s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [f(0), f(8), f(4)].map((v) => Math.round(v * 255)); };
    const lum = ([r, g, b]) => { const c = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const hex2rgb = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); };
    function upd() {
      const fg = hsl2rgb(+hue.value, 70, +light.value); const bgHex = getComputedStyle(root).getPropertyValue('--bg').trim(); const bg = hex2rgb(bgHex);
      const L1 = lum(fg), L2 = lum(bg); const r = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      sample.style.color = `rgb(${fg})`; $('#ccRatio').textContent = r.toFixed(2) + ':1';
      $('#ccAA').classList.toggle('pass', r >= 4.5); $('#ccAAA').classList.toggle('pass', r >= 7);
    }
    hue.addEventListener('input', upd); light.addEventListener('input', upd); upd();
    new MutationObserver(upd).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  })();

  // ---------- 实验室 4：流场参数 ----------
  [['fScale', 'scale'], ['fSpeed', 'speed'], ['fAlpha', 'alpha']].forEach(([id, k]) => {
    const el = $('#' + id), v = $('#' + id + 'V');
    el.addEventListener('input', () => { if (field) field.st[k] = +el.value; v.textContent = (+el.value).toFixed(1); if (field && (reduce || weak)) drawField(12); });
  });

  // ---------- 终端（xterm.js，启动幕结束后懒加载） ----------
  let shell = null;
  const loadScript = (src) => new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = src; sc.onload = res; sc.onerror = rej; document.body.appendChild(sc); });
  function initShell() {
    Promise.all([loadScript('vendor/xterm.js'), document.fonts ? document.fonts.ready : 0]).then(() => loadScript('vendor/addon-fit.js')).then(() => loadScript('js/term.js')).then(() => {
      shell = window.MochenTerm($('#shell'), {
        projects: PROJECTS, openProj, go, copyEmail, reduce,
        toggleTheme: (t) => { if (!t || t !== root.dataset.theme) toggleTheme(); },
        field: (v) => { if (field) { field.st.scale = v; $('#fScale').value = v; $('#fScaleV').textContent = v.toFixed(1); if (reduce || weak) drawField(12); } },
      });
      window.__mochen.shell = shell;
      ScrollTrigger.create({ trigger: '#shell', start: 'top 90%', once: true, onEnter: () => setTimeout(() => shell.typeRun('neofetch'), 300) });
    }).catch(() => { $('#shell').textContent = '终端加载失败'; });
  }
  $$('.shell-chips [data-cmd]').forEach((b) => b.addEventListener('click', () => shell && shell.run(b.dataset.cmd)));

  // ---------- 提交热力图 ----------
  (() => {
    const svg = $('#heatmap'), tip = $('#heatTip'); const cell = 11, gap = 3; let s = 42; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const end = new Date(2026, 11, 1); const start = new Date(end); start.setDate(start.getDate() - 52 * 7 - end.getDay());
    let b = '', total = 0; const lv = ['var(--surface-hover)', 'rgba(94,234,212,.25)', 'rgba(94,234,212,.45)', 'rgba(94,234,212,.7)', 'var(--accent)'];
    for (let wk = 0; wk < 53; wk++) for (let d = 0; d < 7; d++) {
      const dt = new Date(start); dt.setDate(start.getDate() + wk * 7 + d); if (dt > end) continue;
      const wkend = d === 0 || d === 6; let n = rnd() < (wkend ? 0.45 : 0.15) ? 0 : Math.floor(rnd() ** 1.6 * (wkend ? 9 : 16)); if (wk > 30 && wk < 36) n = Math.floor(n * 1.8);
      total += n; const l = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
      b += `<rect x="${wk * (cell + gap)}" y="${d * (cell + gap)}" width="${cell}" height="${cell}" fill="${lv[l]}" data-t="${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} · ${n} 次提交"/>`;
    }
    svg.setAttribute('viewBox', `0 0 ${53 * (cell + gap)} ${7 * (cell + gap)}`); svg.setAttribute('width', 53 * (cell + gap)); svg.setAttribute('height', 7 * (cell + gap)); svg.innerHTML = b;
    $('#heatTotal').textContent = total.toLocaleString('en-US');
    const heat = $('.heat');
    svg.addEventListener('mouseover', (e) => { const r = e.target.closest('rect'); if (!r) return; const a = r.getBoundingClientRect(), h = heat.getBoundingClientRect(); tip.textContent = r.dataset.t; tip.style.left = a.left - h.left + a.width / 2 + 'px'; tip.style.top = a.top - h.top + 'px'; tip.classList.add('is-on'); });
    svg.addEventListener('mouseleave', () => tip.classList.remove('is-on'));
  })();

  // ---------- Dock 邻近放大 ----------
  const dock = $('#dock'), dItems = $$('a, button', dock);
  if (fine && !reduce) {
    dock.addEventListener('mousemove', (e) => dItems.forEach((it) => { const r = it.getBoundingClientRect(); const d = Math.abs(e.clientX - (r.left + r.width / 2)); const k = d < 120 ? Math.cos((d / 120) * Math.PI / 2) : 0; it.style.transform = `scale(${1 + 0.42 * k}) translateY(${-6 * k}px)`; }));
    dock.addEventListener('mouseleave', () => dItems.forEach((it) => { it.style.transform = ''; }));
  }

  // ---------- 命令面板 ----------
  const pal = $('#palette'), pin = $('#palIn'), plist = $('#palList'); let sel = 0, shown = [];
  const ACTIONS = [
    { i: '→', t: '跳到：关于', k: 'G A', run: () => go('#about') },
    { i: '→', t: '跳到：精选项目', k: 'G P', run: () => go('#projects') },
    { i: '→', t: '跳到：交互实验室', k: 'G L', run: () => go('#lab') },
    { i: '→', t: '跳到：履历与技术栈', k: 'G E', run: () => go('#experience') },
    { i: '@', t: '复制邮箱 mo@chenmo.dev', k: 'C', run: copyEmail },
    { i: '◐', t: '切换明暗主题', k: 'T', run: () => toggleTheme() },
    { i: '∷', t: '开关背景流场', k: 'D', run: () => { document.body.classList.toggle('no-dots'); say(document.body.classList.contains('no-dots') ? '流场已关闭' : '流场已开启'); } },
    ...PROJECTS.map((p) => ({ i: '◆', t: `查看项目：${p.name}`, k: '↵', run: () => openProj(p.id) })),
  ];
  function renderPal() {
    const q = pin.value.trim().toLowerCase(); shown = ACTIONS.filter((a) => !q || a.t.toLowerCase().includes(q)); sel = Math.min(sel, Math.max(0, shown.length - 1));
    plist.innerHTML = shown.length ? shown.map((a, i) => `<li role="option" data-i="${i}" class="${i === sel ? 'is-on' : ''}" aria-selected="${i === sel}"><i>${a.i}</i>${a.t}<span class="mono">${a.k}</span></li>`).join('') : '<li>没有匹配的命令</li>';
  }
  function openPal() { pal.hidden = false; document.body.classList.add('is-overlay'); pin.value = ''; sel = 0; renderPal(); lenis && lenis.stop(); gsap.fromTo('.palette', { opacity: 0, scale: 0.97, y: -8 }, { opacity: 1, scale: 1, y: 0, duration: reduce ? 0 : 0.2, ease: 'power2.out' }); pin.focus(); }
  function closePal() { if (pal.hidden) return; pal.hidden = true; document.body.classList.remove('is-overlay'); lenis && lenis.start(); }
  const runSel = (i) => { const a = shown[i]; if (!a) return; closePal(); a.run(); };
  $('#cmdBtn').addEventListener('click', openPal);
  pin.addEventListener('input', () => { sel = 0; renderPal(); });
  plist.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) runSel(+li.dataset.i); });
  plist.addEventListener('mousemove', (e) => { const li = e.target.closest('li[data-i]'); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; renderPal(); } });
  pal.addEventListener('click', (e) => { if (e.target === pal) closePal(); });
  addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.hidden ? openPal() : closePal(); return; }
    if (e.key === 'Escape') { closePal(); closeModal(); return; }
    if (!pal.hidden) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % shown.length; renderPal(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + shown.length) % shown.length; renderPal(); }
      if (e.key === 'Enter') { e.preventDefault(); runSel(sel); }
    }
  });
  window.__mochen.openPal = openPal; window.__mochen.openProj = openProj;
  addEventListener('load', () => ScrollTrigger.refresh());
})();
