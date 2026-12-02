/* 澄岚试样 · 动效引擎。每个效果：FX.xxx(canvas, opts) → stop()
   颜色每帧从 CSS 变量取，切换配色即时生效；离屏自动暂停；尊重「减少动态效果」。 */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#1747b8';
  }
  function rgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; }
  function palette() {
    return { brand: cssVar('--brand'), deep: cssVar('--brand-deep'), accent: cssVar('--accent'), tint: cssVar('--tint') };
  }

  // 画布尺寸跟随元素，高分屏清晰
  function surface(cv) {
    const ctx = cv.getContext('2d');
    const s = { ctx, w: 0, h: 0, dpr: 1, onResize: null };
    function resize() {
      const r = cv.getBoundingClientRect();
      s.dpr = Math.min(window.devicePixelRatio || 1, 2);
      s.w = Math.max(1, r.width); s.h = Math.max(1, r.height);
      cv.width = Math.round(s.w * s.dpr); cv.height = Math.round(s.h * s.dpr);
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      if (s.onResize) s.onResize();
    }
    resize();
    s.ro = new ResizeObserver(resize); s.ro.observe(cv);
    return s;
  }

  // 指针位置（相对画布），监听在画布的父元素上，画布本身可以 pointer-events:none
  function pointer(cv) {
    const p = { x: -9999, y: -9999, active: false, down: false };
    const host = cv.parentElement;
    const upd = e => { const r = cv.getBoundingClientRect(); p.x = e.clientX - r.left; p.y = e.clientY - r.top; p.active = true; };
    host.addEventListener('pointermove', upd);
    host.addEventListener('pointerdown', e => { upd(e); p.down = true; });
    host.addEventListener('pointerleave', () => { p.active = false; p.x = p.y = -9999; });
    window.addEventListener('pointerup', () => { p.down = false; });
    return p;
  }

  // 主循环：离屏暂停；减少动态时只预跑若干帧画一张静帧
  function loop(cv, s, step) {
    let raf = 0, last = 0, visible = true, stopped = false, t = 0;
    function tick(now) {
      raf = 0;
      if (stopped) return;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
      last = now; t += dt;
      step(dt, t);
      if (visible) raf = requestAnimationFrame(tick);
    }
    if (reduce) {
      for (let i = 0; i < 240; i++) { t += 1 / 60; step(1 / 60, t); }
      return () => { stopped = true; s.ro.disconnect(); };
    }
    const io = new IntersectionObserver(es => {
      visible = es[0].isIntersecting;
      if (visible && !raf && !stopped) { last = 0; raf = requestAnimationFrame(tick); }
    });
    io.observe(cv);
    raf = requestAnimationFrame(tick);
    return () => { stopped = true; io.disconnect(); s.ro.disconnect(); cancelAnimationFrame(raf); };
  }

  const rand = (a, b) => a + Math.random() * (b - a);
  const FX = {};

  /* 一、层流：天花板送风口垂直向下的单向流细线；指针像人站在气流里，气流从两侧绕开 */
  FX.laminar = function (cv, opts = {}) {
    const s = surface(cv), ptr = pointer(cv), ctx = s.ctx;
    const gap = opts.gap || 16;
    let streaks = [];
    function seed() {
      streaks = [];
      const cols = Math.ceil(s.w / gap) + 1;
      for (let c = 0; c < cols; c++) {
        const n = Math.random() < 0.5 ? 1 : 2;
        for (let k = 0; k < n; k++) streaks.push(make(c, true));
      }
    }
    function make(c, anywhere) {
      return {
        x0: c * gap + rand(-2, 2),
        y: anywhere ? rand(-s.h * 0.2, s.h) : rand(-200, -40),
        len: rand(140, 320), v: rand(32, 64), a: rand(0.14, 0.4), c,
      };
    }
    s.onResize = seed; seed();
    const R = opts.radius || 120;
    function bend(x, y) {
      if (!ptr.active) return 0;
      const dx = x - ptr.x, dy = y - ptr.y;
      const f = Math.exp(-(dx * dx + dy * dy) / (R * R));
      return Math.sign(dx || 1) * f * R * 0.55;
    }
    return loop(cv, s, (dt) => {
      const P = palette();
      ctx.clearRect(0, 0, s.w, s.h);
      // 送风口：顶部一排过滤格
      if (opts.ceiling !== false) {
        ctx.fillStyle = rgba(P.deep, 0.06);
        ctx.fillRect(0, 0, s.w, 10);
        ctx.fillStyle = rgba(P.accent, 0.35);
        for (let x = 6; x < s.w; x += gap * 4) ctx.fillRect(x, 10, gap * 4 - 12, 2);
      }
      ctx.lineWidth = 1;
      for (const st of streaks) {
        st.y += st.v * dt;
        if (st.y - st.len > s.h) Object.assign(st, make(st.c, false));
        const top = st.y - st.len;
        const g = ctx.createLinearGradient(0, top, 0, st.y);
        g.addColorStop(0, rgba(P.accent, 0));
        g.addColorStop(1, rgba(P.accent, st.a));
        ctx.strokeStyle = g;
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const yy = top + (st.len * i) / 6;
          const xx = st.x0 + bend(st.x0, yy);
          i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
        }
        ctx.stroke();
      }
    });
  };

  /* 二、过滤：左侧浑浊颗粒飘向中间的高效滤网，被拦截；右侧出来的是整齐的洁净气流 */
  FX.filter = function (cv, opts = {}) {
    const s = surface(cv), ctx = s.ctx;
    let dust = [], caught = [], lines = [], count = 0;
    const fx = () => s.w * (opts.split || 0.46);
    function newDust(anywhere) {
      return { x: anywhere ? rand(-20, fx() - 30) : rand(-60, -5), y: rand(20, s.h - 20), vx: rand(22, 48), vy: 0, r: rand(1, 2.8), ph: rand(0, 6.28) };
    }
    function seed() {
      const n = Math.round((s.w * s.h) / 5200);
      dust = Array.from({ length: n }, () => newDust(true));
      lines = [];
      const rows = Math.floor(s.h / 18);
      for (let i = 0; i < rows; i++) lines.push({ y: 14 + i * 18, off: rand(0, 200), v: rand(80, 120) });
    }
    s.onResize = seed; seed();
    return loop(cv, s, (dt, t) => {
      const P = palette(), X = fx();
      ctx.clearRect(0, 0, s.w, s.h);
      // 左侧：颗粒布朗运动 + 向右漂
      for (const d of dust) {
        d.vy += rand(-30, 30) * dt; d.vy *= 0.96;
        d.x += d.vx * dt; d.y += d.vy * dt + Math.sin(t * 1.3 + d.ph) * 0.15;
        if (d.y < 8 || d.y > s.h - 8) d.vy *= -1;
        if (d.x >= X - 10) {
          caught.push({ y: d.y, r: d.r, life: 1 });
          count++;
          Object.assign(d, newDust(false));
        }
        ctx.fillStyle = `rgba(122,110,96,${0.35 + d.r * 0.12})`;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      }
      // 滤网：褶皱折线
      ctx.fillStyle = rgba(P.tint, 1);
      ctx.fillRect(X - 10, 0, 22, s.h);
      ctx.strokeStyle = rgba(P.deep, 0.35); ctx.lineWidth = 1;
      ctx.beginPath();
      for (let y = 0, i = 0; y <= s.h; y += 7, i++) ctx[i ? 'lineTo' : 'moveTo'](X - 8 + (i % 2) * 16, y);
      ctx.stroke();
      ctx.strokeStyle = rgba(P.deep, 0.55); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X - 11, 0); ctx.lineTo(X - 11, s.h); ctx.moveTo(X + 13, 0); ctx.lineTo(X + 13, s.h); ctx.stroke();
      // 被拦下的颗粒在滤网上淡出
      for (let i = caught.length - 1; i >= 0; i--) {
        const c = caught[i]; c.life -= dt * 0.8;
        if (c.life <= 0) { caught.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(122,110,96,${c.life * 0.6})`;
        ctx.beginPath(); ctx.arc(X - 9, c.y, c.r, 0, 6.283); ctx.fill();
      }
      // 右侧：洁净平行气流
      ctx.lineWidth = 1.2;
      for (const l of lines) {
        l.off = (l.off + l.v * dt) % 220;
        for (let x = X + 16 - 220 + l.off; x < s.w; x += 220) {
          const x0 = Math.max(X + 16, x), x1 = Math.min(s.w, x + 120);
          if (x1 <= x0) continue;
          const g = ctx.createLinearGradient(x, 0, x + 120, 0);
          g.addColorStop(0, rgba(P.accent, 0)); g.addColorStop(1, rgba(P.accent, 0.7));
          ctx.strokeStyle = g;
          ctx.beginPath(); ctx.moveTo(x0, l.y); ctx.lineTo(x1, l.y); ctx.stroke();
        }
      }
      if (opts.onCount) opts.onCount(count);
    });
  };

  /* 三、新风流场：风的轨迹（不是灰尘点），弯曲但整体向右；指针附近起轻微涡旋 */
  FX.flow = function (cv, opts = {}) {
    const s = surface(cv), ptr = pointer(cv), ctx = s.ctx;
    let heads = [];
    function spawn(h, edge) {
      h.x = edge ? rand(-40, 0) : rand(0, s.w); h.y = rand(0, s.h);
      h.life = rand(3, 8); h.age = 0; h.px = h.x; h.py = h.y;
      h.w = rand(0.6, 1.6);
    }
    function seed() {
      const n = Math.round((s.w * s.h) / 2600);
      heads = Array.from({ length: n }, () => { const h = {}; spawn(h, false); h.age = rand(0, h.life); return h; });
      ctx.clearRect(0, 0, s.w, s.h);
    }
    s.onResize = seed; seed();
    function angle(x, y, t) {
      return Math.sin(x * 0.0032 + t * 0.12) * 0.55 + Math.cos(y * 0.0046 - t * 0.09) * 0.45 + Math.sin((x + y) * 0.0013 + t * 0.05) * 0.35;
    }
    return loop(cv, s, (dt, t) => {
      const P = palette();
      // 拖尾：整体褪色（透明画布上用 destination-out）
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0,0,0,${opts.fade || 0.06})`;
      ctx.fillRect(0, 0, s.w, s.h);
      ctx.globalCompositeOperation = 'source-over';
      const sp = opts.speed || 70;
      for (const h of heads) {
        h.age += dt;
        let a = angle(h.x, h.y, t);
        let vx = Math.cos(a) * sp, vy = Math.sin(a) * sp * 0.7;
        if (ptr.active) {
          const dx = h.x - ptr.x, dy = h.y - ptr.y, d2 = dx * dx + dy * dy, R = 140;
          if (d2 < R * R) { const f = (1 - Math.sqrt(d2) / R) * 140; vx += (-dy / Math.sqrt(d2 + 1)) * f; vy += (dx / Math.sqrt(d2 + 1)) * f; }
        }
        h.px = h.x; h.py = h.y; h.x += vx * dt; h.y += vy * dt;
        const k = Math.min(h.age, h.life - h.age, 1);
        ctx.strokeStyle = rgba(h.w > 1.2 ? P.brand : P.accent, 0.42 * Math.max(k, 0));
        ctx.lineWidth = h.w;
        ctx.beginPath(); ctx.moveTo(h.px, h.py); ctx.lineTo(h.x, h.y); ctx.stroke();
        if (h.age > h.life || h.x > s.w + 20 || h.y < -20 || h.y > s.h + 20) spawn(h, true);
      }
    });
  };

  /* 四、净土：大片柔光缓慢呼吸 + 地平线上流动的薄雾层，几乎静止 */
  FX.serene = function (cv, opts = {}) {
    const s = surface(cv), ctx = s.ctx;
    const blobs = [
      { k: 'accent', x: 0.22, y: 0.35, r: 0.55, sx: 0.07, sy: 0.05, p: 0 },
      { k: 'brand', x: 0.78, y: 0.25, r: 0.45, sx: 0.05, sy: 0.06, p: 2 },
      { k: 'accent', x: 0.6, y: 0.7, r: 0.5, sx: 0.06, sy: 0.04, p: 4 },
    ];
    return loop(cv, s, (dt, t) => {
      const P = palette();
      ctx.clearRect(0, 0, s.w, s.h);
      const sky = ctx.createLinearGradient(0, 0, 0, s.h);
      sky.addColorStop(0, rgba(P.tint, 1)); sky.addColorStop(1, '#ffffff');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, s.w, s.h);
      const m = Math.max(s.w, s.h);
      for (const b of blobs) {
        const x = (b.x + Math.sin(t * b.sx + b.p) * 0.06) * s.w;
        const y = (b.y + Math.cos(t * b.sy + b.p) * 0.05) * s.h;
        const r = b.r * m * (1 + Math.sin(t * 0.25 + b.p) * 0.06);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(P[b.k], 0.16)); g.addColorStop(1, rgba(P[b.k], 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, s.w, s.h);
      }
      // 雾层：几道很缓的白色波带
      for (let i = 0; i < 4; i++) {
        const base = s.h * (0.62 + i * 0.09);
        ctx.beginPath(); ctx.moveTo(0, s.h);
        for (let x = 0; x <= s.w; x += 12) {
          const y = base + Math.sin(x * (0.004 - i * 0.0006) + t * (0.18 + i * 0.05) + i) * (10 + i * 4);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(s.w, s.h); ctx.closePath();
        ctx.fillStyle = `rgba(255,255,255,${0.28 + i * 0.12})`;
        ctx.fill();
      }
    });
  };

  /* 五、雾面擦净：玻璃起雾，指针划过擦出清晰区，几秒后慢慢重新起雾 */
  FX.wipe = function (cv, opts = {}) {
    const s = surface(cv), ptr = pointer(cv), ctx = s.ctx;
    let lastX = null, lastY = null, demo = 0;
    const FOG = '222,232,240';
    function fogAll() {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(${FOG},0.93)`; ctx.fillRect(0, 0, s.w, s.h);
      // 凝结的细小水珠
      for (let i = 0, n = (s.w * s.h) / 90; i < n; i++) {
        ctx.fillStyle = `rgba(255,255,255,${rand(0.15, 0.6)})`;
        ctx.beginPath(); ctx.arc(rand(0, s.w), rand(0, s.h), rand(0.4, 1.6), 0, 6.283); ctx.fill();
      }
    }
    s.onResize = fogAll; fogAll();
    function brush(x0, y0, x1, y1) {
      ctx.globalCompositeOperation = 'destination-out';
      const steps = Math.max(1, Math.hypot(x1 - x0, y1 - y0) / 6);
      for (let i = 0; i <= steps; i++) {
        const x = x0 + ((x1 - x0) * i) / steps, y = y0 + ((y1 - y0) * i) / steps;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 46);
        g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 46, y - 46, 92, 92);
      }
    }
    return loop(cv, s, (dt, t) => {
      // 重新起雾
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(${FOG},${0.1 * dt})`;
      ctx.fillRect(0, 0, s.w, s.h);
      let x = null, y = null;
      if (ptr.active) { x = ptr.x; y = ptr.y; demo = 0; }
      else if (opts.demo !== false) {
        // 没人操作时自己擦一道弧线示意
        demo += dt;
        const k = (demo % 6) / 6;
        if (k < 0.5) { const u = k * 2; x = s.w * (0.15 + u * 0.7); y = s.h * (0.5 + Math.sin(u * Math.PI * 2) * 0.18); }
      }
      if (x !== null) { brush(lastX ?? x, lastY ?? y, x, y); lastX = x; lastY = y; }
      else { lastX = lastY = null; }
    });
  };

  window.FX = FX;
  window.FXutil = { reduce };
})();
