/* 切屏：波点祛除，由一道从左向右扫过的「风刀」驱动。
   风刀是一条略向前弓的发光竖线，前方带风线；网点在它身后一段渐变带里由大到小（揭开）、
   或由小到大（盖屏），同时被吹向前方。时机照 CleanSpace（globals.js）：DOMContentLoaded 起揭开，
   点同站且路径不同的链接时先盖屏再跳转。只在切屏时绘制，平时画布隐藏。
   页面 <head> 需内联：<script>document.documentElement.classList.add('jm-tr')</script>，防首帧闪。 */
(function () {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = 26;                 // 网点间距
  const FULL = G * 0.74;        // 铺满时的网点半径
  const BAND_K = 0.55;          // 渐变带宽 = 屏宽 × 0.55
  const BOW_K = 0.12;           // 风刀前弓 = 屏宽 × 0.12（中间领先）

  const cv = document.createElement('canvas');
  cv.className = 'jm-tr-canvas';
  const logo = document.createElement('div');
  logo.className = 'jm-tr-logo';
  logo.innerHTML = '<div class="jm-tr-mark"><svg class="jm-mark" aria-hidden="true" viewBox="0 0 100 100"><path d="M50 12L84 31.5L50 51L16 31.5Z" fill="#18b4c8"/><path d="M14 35L47 54V92L14 73Z" fill="#1747b8"/><path d="M86 35L53 54V92L86 73Z" fill="#3d7bf0"/></svg></div><span></span>';
  logo.querySelector('span').textContent = t('brand.short');
  document.body.append(cv, logo);
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, dots = [], raf = 0, busy = false, BAND = 600, BOW = 120;
  const streaks = Array.from({ length: 36 }, () => ({ y: Math.random(), len: 0.3 + Math.random() * 0.7, ph: Math.random(), a: 0.3 + Math.random() * 0.7 }));

  function css(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    BAND = W * BAND_K; BOW = W * BOW_K;
    dots = [];
    for (let y = G / 2 - G; y < H + G; y += G) for (let x = G / 2 - G; x < W + G; x += G) dots.push(x, y);
  }
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const bow = y => { const v = (y - H / 2) / (H / 2); return -BOW * (1 - v * v); };   // 中间领先

  // sx：风刀参考位置；cover=true 网点在身后长满，false 在身后消退
  function draw(sx, cover) {
    const deep = css('--brand-deep') || '#0a2350', accent = css('--accent') || '#18b4c8';
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = deep;
    ctx.beginPath();
    for (let i = 0; i < dots.length; i += 2) {
      const x = dots[i], y = dots[i + 1];
      const knife = sx - bow(y) - BOW;                         // 该行风刀位置（两端落后）
      const k = Math.min(1, Math.max(0, (knife - x) / BAND));  // 0 = 刚被扫到，1 = 已过渐变带
      const e = k * k * (3 - 2 * k);
      const s = cover ? e : 1 - e;
      const r = FULL * s;
      if (r < 0.4) continue;
      const px = x + (cover ? 0 : (1 - s) * G * 0.9);           // 消退时被吹向前方
      ctx.moveTo(px + r, y); ctx.arc(px, y, r, 0, 6.2832);
    }
    ctx.fill();
    if (sx > -BOW && sx < W + BAND + BOW) {
      // 前方风线
      ctx.lineCap = 'round';
      const now = performance.now() / 1000;
      for (const st of streaks) {
        const y = st.y * H, x0 = sx - bow(y) - BOW;
        const run = (now * 1.6 + st.ph) % 1;
        const x = x0 + 8 + run * 90, len = 14 + st.len * 46;
        const g = ctx.createLinearGradient(x, 0, x + len, 0);
        g.addColorStop(0, accent); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.globalAlpha = st.a * (1 - run) * 0.45; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  function animate(cover, dur, delay, done) {
    cancelAnimationFrame(raf);
    const from = -BOW * 0.2, to = W + BAND + BOW * 2;
    let t0 = 0;
    const f = now => {
      if (!t0) t0 = now;
      const k = Math.min(1, Math.max(0, (now - t0 - delay) / dur));
      draw(from + (to - from) * (cover ? easeInOut(k) : easeOut(k)), cover);
      if (k < 1) raf = requestAnimationFrame(f); else done && done();
    };
    raf = requestAnimationFrame(f);
  }

  function show() { cv.style.display = 'block'; cv.style.pointerEvents = 'auto'; }
  function hide() { cv.style.display = 'none'; cv.style.pointerEvents = 'none'; logo.classList.remove('on', 'in', 'out', 'held', 'quick'); busy = false; }

  // 揭开：首次进入先让标志自下浮现、装饰圈画出并停留，再整组失焦消失，网点随后消退；
  // 站内跳转过来（上一页盖屏时标志已经在）则直接从失焦开始
  function reveal() {
    size(); show(); busy = true;
    draw(-BOW * 0.2, false);
    root.classList.remove('jm-tr');
    let skip = false;
    try { skip = sessionStorage.getItem('jm-tr-nav') === '1'; sessionStorage.removeItem('jm-tr-nav'); } catch (e) {}
    logo.classList.remove('in', 'out', 'quick'); void logo.offsetWidth;
    logo.classList.add('on', skip ? 'held' : 'in');
    const hold = skip ? 180 : 1000;
    setTimeout(() => { logo.classList.add('out'); }, hold);
    setTimeout(() => logo.classList.remove('on', 'in', 'held', 'out'), hold + 560);
    animate(false, 950, hold + 260, hide);
    window.dispatchEvent(new Event('jm:reveal'));
  }
  function cover(then) {
    size(); show(); busy = true;
    animate(true, 520, 0, () => { logo.classList.remove('out'); logo.classList.add('on', 'in', 'quick');
      try { sessionStorage.setItem('jm-tr-nav', '1'); } catch (e) {}
      setTimeout(then, 480); });
  }

  if (reduce) {
    root.classList.remove('jm-tr'); cv.remove(); logo.remove();
    window.JMTransition = { go(url) { location.href = url; }, replay() {} };
    window.dispatchEvent(new Event('jm:reveal'));
    return;
  }

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || busy || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname === location.pathname) return;
    e.preventDefault();
    cover(() => { location.href = url.href; });
  });
  addEventListener('pageshow', e => { if (e.persisted) reveal(); });
  addEventListener('resize', () => { if (busy) size(); });

  window.JMTransition = {
    go(url) { if (busy) return; cover(() => { location.href = url; }); },   // 换语言等：盖屏后跳转
    replay() { if (busy) return; cover(() => reveal()); },
  };

  // 脚本放在 body 末尾时正文已解析完：立刻揭开，不等后面的脚本跑完（首次绘制更早）；放在 head 里则等 DOMContentLoaded
  if (document.body && document.body.lastElementChild) reveal(); else document.addEventListener('DOMContentLoaded', reveal);
})();
