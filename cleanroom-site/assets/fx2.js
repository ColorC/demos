/* 第二版动效：一片净土 v2、波点祛除。依赖 fx.js 的 FX / FXutil。 */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#1747b8'; }
  function rgb(hex) { let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(hex, a) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; }
  function pal() { return { brand: cssVar('--brand'), deep: cssVar('--brand-deep'), accent: cssVar('--accent'), tint: cssVar('--tint') }; }

  function surface(cv) {
    const ctx = cv.getContext('2d'); const s = { ctx, w: 1, h: 1, onResize: null };
    function resize() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      s.w = Math.max(1, r.width); s.h = Math.max(1, r.height);
      cv.width = Math.round(s.w * dpr); cv.height = Math.round(s.h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      s.onResize && s.onResize();
    }
    resize(); s.ro = new ResizeObserver(resize); s.ro.observe(cv); return s;
  }
  // 平滑后的指针（-1..1 归一，用于视差）+ 像素坐标
  function pointer(cv) {
    const p = { x: -9999, y: -9999, nx: 0, ny: 0, sx: 0, sy: 0, active: false };
    const host = cv.parentElement;
    host.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect();
      p.x = e.clientX - r.left; p.y = e.clientY - r.top; p.active = true;
      p.nx = (p.x / r.width) * 2 - 1; p.ny = (p.y / r.height) * 2 - 1;
    });
    host.addEventListener('pointerleave', () => { p.active = false; p.nx = p.ny = 0; });
    p.ease = dt => { const k = 1 - Math.exp(-dt * 3); p.sx += (p.nx - p.sx) * k; p.sy += (p.ny - p.sy) * k; };
    return p;
  }
  function loop(cv, s, step) {
    let raf = 0, last = 0, vis = true, stop = false, t = 0;
    function tick(now) { raf = 0; if (stop) return; const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016; last = now; t += dt; step(dt, t); if (vis) raf = requestAnimationFrame(tick); }
    if (reduce) { for (let i = 0; i < 200; i++) { t += 1 / 60; step(1 / 60, t); } return () => { stop = true; s.ro.disconnect(); }; }
    const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !raf && !stop) { last = 0; raf = requestAnimationFrame(tick); } });
    io.observe(cv); raf = requestAnimationFrame(tick);
    return () => { stop = true; io.disconnect(); s.ro.disconnect(); cancelAnimationFrame(raf); };
  }
  const rand = (a, b) => a + Math.random() * (b - a);

  /* 一片净土 v2：在 v1 的柔光与薄雾上，加天光斜照、远处云带、两道极淡的风线，各层随鼠标有深浅不同的视差 */
  FX.serene2 = function (cv, opts = {}) {
    const s = surface(cv), ptr = pointer(cv), ctx = s.ctx;
    const blobs = [
      { k: 'accent', x: 0.2, y: 0.32, r: 0.55, sx: 0.07, sy: 0.05, p: 0, d: 0.6 },
      { k: 'brand', x: 0.8, y: 0.22, r: 0.45, sx: 0.05, sy: 0.06, p: 2, d: 0.9 },
      { k: 'accent', x: 0.62, y: 0.72, r: 0.5, sx: 0.06, sy: 0.04, p: 4, d: 0.4 },
    ];
    const rays = Array.from({ length: 5 }, (_, i) => ({ x: 0.45 + i * 0.12, w: rand(0.04, 0.1), p: rand(0, 6.28), sp: rand(0.15, 0.3) }));
    const clouds = Array.from({ length: 4 }, (_, i) => ({ x: rand(0, 1), y: 0.18 + i * 0.1, w: rand(0.25, 0.45), h: rand(0.025, 0.05), v: rand(0.004, 0.01), d: 0.3 + i * 0.15 }));
    // 性能：画面几乎静止，30 帧/秒足够；天光每 6 帧画到 1/8 分辨率的小画布，放大贴上即是柔边（不用实时模糊滤镜）
    const rc = document.createElement('canvas'), rx = rc.getContext('2d');
    let frame = 0, acc = 0;
    return loop(cv, s, (dt0, t) => {
      acc += dt0; frame++;
      if (!reduce && frame % 2) return;
      const dt = acc; acc = 0;
      const P = pal(), W = s.w, H = s.h, m = Math.max(W, H);
      ptr.ease(dt);
      const px = ptr.sx, py = ptr.sy;
      ctx.clearRect(0, 0, W, H);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, rgba(P.tint, 1)); sky.addColorStop(0.7, '#ffffff'); sky.addColorStop(1, '#ffffff');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      // 柔光
      for (const b of blobs) {
        const x = (b.x + Math.sin(t * b.sx + b.p) * 0.06) * W - px * 40 * b.d;
        const y = (b.y + Math.cos(t * b.sy + b.p) * 0.05) * H - py * 24 * b.d;
        const r = b.r * m * (1 + Math.sin(t * 0.25 + b.p) * 0.08);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(P[b.k], 0.18)); g.addColorStop(1, rgba(P[b.k], 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      // 天光：从右上斜照下来的几束，慢慢摆动、明暗呼吸
      if (frame % 12 < 2 || rc.width !== Math.ceil(W / 8)) {
        rc.width = Math.ceil(W / 8); rc.height = Math.ceil(H / 8);
        rx.setTransform(1 / 8, 0, 0, 1 / 8, 0, 0); rx.clearRect(0, 0, W, H);
        for (const r of rays) {
          const a = 0.22 + 0.14 * (0.5 + 0.5 * Math.sin(t * r.sp + r.p));
          const x0 = (r.x + Math.sin(t * 0.05 + r.p) * 0.03) * W - px * 10, w0 = r.w * W;
          const g = rx.createLinearGradient(0, 0, 0, H * 0.85);
          g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
          rx.fillStyle = g;
          rx.beginPath(); rx.moveTo(x0, -10); rx.lineTo(x0 + w0, -10);
          rx.lineTo(x0 + w0 * 3 - W * 0.35, H * 0.85); rx.lineTo(x0 - W * 0.35, H * 0.85); rx.closePath(); rx.fill();
        }
      }
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(rc, 0, 0, W, H);
      ctx.restore();
      // 远处云带：横向拉长的白色柔边，缓慢右移
      for (const c of clouds) {
        c.x += c.v * dt; if (c.x - c.w > 1.1) c.x = -c.w;
        const cx = c.x * W - px * 30 * c.d, cy = c.y * H - py * 12 * c.d;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(1, c.h / c.w);
        const r = c.w * W * 0.5, g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill(); ctx.restore();
      }
      // 两道风线
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 2; i++) {
        const base = H * (0.42 + i * 0.12) - py * (14 + i * 8);
        const g = ctx.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, rgba(P.accent, 0)); g.addColorStop(0.5, rgba(P.accent, 0.28)); g.addColorStop(1, rgba(P.accent, 0));
        ctx.strokeStyle = g; ctx.beginPath();
        for (let x = 0; x <= W; x += 8) {
          const y = base + Math.sin(x * 0.004 + t * (0.35 + i * 0.1) + i * 2) * (16 + i * 6) + Math.sin(x * 0.011 - t * 0.2) * 4;
          x ? ctx.lineTo(x - px * 18, y) : ctx.moveTo(-px * 18, y);
        }
        ctx.stroke();
      }
      // 薄雾层（视差更明显）
      for (let i = 0; i < 4; i++) {
        const base = H * (0.62 + i * 0.09) - py * (6 + i * 6);
        ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = -40; x <= W + 40; x += 12) {
          const y = base + Math.sin((x + px * (20 + i * 25)) * (0.004 - i * 0.0006) + t * (0.18 + i * 0.05) + i) * (10 + i * 4)
                         + Math.sin(x * 0.013 + t * 0.4 + i) * 2.5;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H); ctx.closePath();
        ctx.fillStyle = `rgba(255,255,255,${0.28 + i * 0.12})`; ctx.fill();
      }
    });
  };

  /* 波点祛除：满屏网点代表浑浊的空气；净化圈经过的地方网点缩小、被推开，圈边缘的网点变成沿径向的短划；
     离开后慢慢长回来。没人操作时，净化圈自己巡游。思路参考 antigravity.google 首屏。 */
  FX.halftone = function (cv, opts = {}) {
    const s = surface(cv), ptr = pointer(cv), ctx = s.ctx;
    const g = opts.gap || 14, R0 = opts.radius || 130;
    let dots = [], frame = 0, acc = 0;
    function seed() {
      dots = [];
      for (let y = g / 2; y < s.h + g; y += g) for (let x = g / 2; x < s.w + g; x += g) dots.push({ x, y, c: 0, den: density(x, y, 0) });
      frame = 0;
    }
    s.onResize = seed; seed();
    const cl = { x: s.w * 0.5, y: s.h * 0.5 };
    let auto = 0;
    function density(x, y, t) {   // 网点大小场：慢慢流动的浑浊感
      return 0.5 + 0.25 * Math.sin(x * 0.006 + t * 0.15) * Math.cos(y * 0.008 - t * 0.1) + 0.25 * Math.sin((x - y) * 0.004 + t * 0.07);
    }
    return loop(cv, s, (dt0, t) => {
      // 性能：没人操作（净化圈自己巡游）时只画 30 帧/秒；浓淡场变化很慢，每 8 帧重算一次
      acc += dt0; frame++;
      if (!ptr.active && !reduce && frame % 2) return;
      const dt = acc; acc = 0;
      const P = pal();
      if (frame % 8 < 2) for (const d of dots) d.den = density(d.x, d.y, t);
      // 净化圈位置
      let tx, ty;
      if (ptr.active) { tx = ptr.x; ty = ptr.y; auto = 0; }
      else { auto += dt; tx = s.w * (0.5 + 0.34 * Math.sin(auto * 0.31)); ty = s.h * (0.5 + 0.3 * Math.sin(auto * 0.53 + 1)); }
      const k = 1 - Math.exp(-dt * (ptr.active ? 10 : 2));
      cl.x += (tx - cl.x) * k; cl.y += (ty - cl.y) * k;
      const R = R0 * (1 + 0.04 * Math.sin(t * 2));
      ctx.clearRect(0, 0, s.w, s.h);
      const dotCol = rgba(P.deep, 0.32);
      const maxR = g * 0.3;
      ctx.fillStyle = dotCol;
      ctx.beginPath();
      const ring = [];
      for (const d of dots) {
        const dx = d.x - cl.x, dy = d.y - cl.y, dist = Math.hypot(dx, dy) || 1;
        // 目标净化度：圈内 1，圈外 0
        const target = dist < R * 0.82 ? 1 : dist < R ? (R - dist) / (R * 0.18) : 0;
        if (target > d.c) d.c += (target - d.c) * Math.min(1, dt * 9);
        else d.c = Math.max(target, d.c - dt * 0.22);          // 慢慢长回来
        const push = d.c * 10 + Math.max(0, 1 - Math.abs(dist - R) / 26) * 6;
        const x = d.x + (dx / dist) * push, y = d.y + (dy / dist) * push;
        const ringness = Math.max(0, 1 - Math.abs(dist - R) / 22);
        if (ringness > 0.05) { ring.push([x, y, dx / dist, dy / dist, ringness]); continue; }
        const r = maxR * d.den * (1 - d.c);
        if (r < 0.25) continue;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.283);
      }
      ctx.fill();
      // 圈边缘：沿径向的短划
      ctx.lineCap = 'round';
      for (const [x, y, ux, uy, q] of ring) {
        const len = 2 + q * 6;
        ctx.strokeStyle = rgba(q > 0.6 ? P.accent : P.brand, 0.35 + q * 0.6);
        ctx.lineWidth = 1.2 + q * 1.2;
        ctx.beginPath(); ctx.moveTo(x - ux * len / 2, y - uy * len / 2); ctx.lineTo(x + ux * len / 2, y + uy * len / 2); ctx.stroke();
      }
    });
  };
})();
