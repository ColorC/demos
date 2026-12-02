/* CAD 线稿：按 JM_ROOM 画等轴测洁净室，AutoCAD 式图层、剖切填充、隐藏线、轴网、尺寸、序号气泡、气流风线。
   mountCad(svgHost, { onPart }) → { svg, viewBox, project, unproject, vertices, plot() }
   不写展示文字：区域标注、端点提示等走 t()。 */
(function () {
  const M = window.JM_ROOM;
  const { L, W, H, wall: T, module: MOD } = M.room;
  const S = M.view.S, C30 = Math.cos(Math.PI / 6);
  const P = (x, y, z = 0) => [(x - y) * C30 * S, (x + y) * 0.5 * S - z * S];
  const f = n => n.toFixed(1);
  const pt = p => f(p[0]) + ',' + f(p[1]);
  const path = pts => 'M' + pts.map(q => pt(P(...q))).join('L');
  const poly = pts => path(pts) + 'Z';
  const seg = (a, b) => path([a, b]);

  // 视框：与 tools/render_room.py 同一公式
  function viewBox() {
    const xs = [], ys = [];
    for (const x of [-T, L + 0.8]) for (const y of [-T, W + 0.8]) for (const z of [0, H + M.ffu.body]) { const q = P(x, y, z); xs.push(q[0]); ys.push(q[1]); }
    const pad = M.view.pad;
    const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
    return [x0, y0, Math.max(...xs) + pad - x0, Math.max(...ys) + pad - y0];
  }

  // 长方体：观察者在 (+x,+y,+z)，背面三条棱是隐藏线
  function box(x0, x1, y0, y1, z0, z1) {
    const c = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    const edges = [];
    for (const [a, b] of [[[0,0,0],[1,0,0]],[[0,1,0],[1,1,0]],[[0,0,1],[1,0,1]],[[0,1,1],[1,1,1]],
                          [[0,0,0],[0,1,0]],[[1,0,0],[1,1,0]],[[0,0,1],[0,1,1]],[[1,0,1],[1,1,1]],
                          [[0,0,0],[0,0,1]],[[1,0,0],[1,0,1]],[[0,1,0],[0,1,1]],[[1,1,0],[1,1,1]]]) {
      const hidden = (a[0] === 0 && b[0] === 0 && a[1] === 0 && b[1] === 0) ||   // 后角竖棱
                     (a[0] === 0 && b[0] === 0 && a[2] === 0 && b[2] === 0) ||   // x0 底棱
                     (a[1] === 0 && b[1] === 0 && a[2] === 0 && b[2] === 0);     // y0 底棱
      edges.push({ d: seg(c(...a), c(...b)), hidden });
    }
    const verts = [];
    for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) verts.push(c(i, j, k));
    return { edges, verts };
  }

  function build() {
    const L_ = { grid: [], center: [], cut: [], wall: [], comp: [], hidden: [], dim: [], air: [], note: [] };
    const verts = [];
    const parts = {};   // id -> [path html]
    const add = (layer, d, extra = '') => L_[layer].push(`<path d="${d}" ${extra}/>`);
    const part = (id, layer, d, extra = '') => { (parts[id] = parts[id] || []).push({ layer, html: `<path d="${d}" ${extra}/>` }); };
    const addBox = (id, b) => { for (const e of b.edges) part(id, e.hidden ? 'hidden' : 'comp', e.d); verts.push(...b.verts); };

    // 地面与墙体
    part('floor', 'wall', poly([[0, 0, 0], [L, 0, 0], [L, W, 0], [0, W, 0]]), 'class="thin"');
    part('panel', 'wall', poly([[0, 0, 0], [L, 0, 0], [L, 0, H], [0, 0, H]]));
    part('panel', 'wall', poly([[0, 0, 0], [0, W, 0], [0, W, H], [0, 0, H]]));
    for (let x = MOD; x < L - 0.01; x += MOD) part('panel', 'wall', seg([x, 0, 0], [x, 0, H]), 'class="seam"');
    for (let y = MOD; y < W - 0.01; y += MOD) part('panel', 'wall', seg([0, y, 0], [0, y, H]), 'class="seam"');
    // 剖切面（墙顶、墙端、前墙平面）：斜线填充
    const cuts = [
      [[-T, -T, H], [L, -T, H], [L, 0, H], [0, 0, H], [0, W, H], [-T, W, H]],
      [[L, 0, 0], [L, -T, 0], [L, -T, H], [L, 0, H]],
      [[0, W, 0], [-T, W, 0], [-T, W, H], [0, W, H]],
      [[L, 0, 0], [L + T, 0, 0], [L + T, W + T, 0], [L, W + T, 0], [L, W, 0]],
      [[0, W, 0], [L, W, 0], [L, W + T, 0], [0, W + T, 0]],
    ];
    for (const c of cuts) part('panel', 'cut', poly(c));
    verts.push([0, 0, 0], [L, 0, 0], [0, W, 0], [L, W, 0], [0, 0, H], [L, 0, H], [0, W, H]);
    // 吊顶边线（双点划）
    add('hidden', path([[0, W, H], [L, W, H], [L, 0, H]]), 'class="phantom"');

    // 轴网：红色点划线 + 编号圈
    const axisX = [0, 2.4, 4.8, 7.2], axisY = [0, 2.4, 4.8];
    const bubbles = [];
    axisX.forEach((x, i) => { add('center', seg([x, -0.6, 0], [x, W + 0.55, 0])); bubbles.push([P(x, W + 0.78, 0), String.fromCharCode(65 + i)]); });
    axisY.forEach((y, i) => { add('center', seg([-0.6, y, 0], [L + 0.55, y, 0])); bubbles.push([P(L + 0.78, y, 0), String(i + 1)]); });

    // 门：左墙洞口、门扇、观察窗、把手、开启弧线
    const D = M.door, [wy0, wz0, wy1, wz1] = D.window;
    part('door', 'comp', poly([[0, D.y[0], 0], [0, D.y[1], 0], [0, D.y[1], D.h], [0, D.y[0], D.h]]));
    part('door', 'comp', poly([[0, D.y[0] + wy0, wz0], [0, D.y[0] + wy1, wz0], [0, D.y[0] + wy1, wz1], [0, D.y[0] + wy0, wz1]]));
    part('door', 'comp', seg([0, D.y[1] - 0.12, 1.0], [0, D.y[1] - 0.12, 1.15]), 'class="bold"');
    const r = D.y[1] - D.y[0], arc = [];
    for (let a = 0; a <= 90; a += 5) { const th = a * Math.PI / 180; arc.push([r * Math.sin(th), D.y[0] + r * Math.cos(th), 0]); }
    part('door', 'hidden', path(arc));
    part('door', 'hidden', seg([0, D.y[0], 0], [r, D.y[0], 0]));
    verts.push([0, D.y[0], 0], [0, D.y[1], 0], [0, D.y[0], D.h], [0, D.y[1], D.h]);

    // 回风口：墙面矩形 + 百叶
    M.grilles.forEach(g => {
      const q = g.wall === 'back' ? (u, z) => [u, 0, z] : (u, z) => [0, u, z];
      const [u0, u1] = g.wall === 'back' ? g.x : g.y;
      part('grille', 'comp', poly([q(u0, g.z[0]), q(u1, g.z[0]), q(u1, g.z[1]), q(u0, g.z[1])]));
      for (let k = 1; k < 5; k++) { const z = g.z[0] + (g.z[1] - g.z[0]) * k / 5; part('grille', 'comp', seg(q(u0 + 0.03, z), q(u1 - 0.03, z)), 'class="thin"'); }
    });

    // 送风单元（风机过滤单元）：箱体在吊顶上方
    const [fa, fb] = M.ffu.size;
    M.ffu.at.forEach(([cx, cy]) => {
      addBox('ffu', box(cx - fa / 2, cx + fa / 2, cy - fb / 2, cy + fb / 2, H, H + M.ffu.body));
      part('ffu', 'center', seg([cx - fa / 2 - 0.1, cy, H + M.ffu.body], [cx + fa / 2 + 0.1, cy, H + M.ffu.body]));
      part('ffu', 'center', seg([cx, cy - fb / 2 - 0.1, H + M.ffu.body], [cx, cy + fb / 2 + 0.1, H + M.ffu.body]));
    });

    // 风淋室：箱体 + 正面门扇、观察窗、把手
    const sh = M.shower;
    addBox('shower', box(sh.x[0], sh.x[1], sh.y[0], sh.y[1], sh.z[0], sh.z[1]));
    const sy = sh.y[1];
    part('shower', 'comp', poly([[sh.x[0] + 0.1, sy, 0.05], [sh.x[1] - 0.1, sy, 0.05], [sh.x[1] - 0.1, sy, sh.z[1] - 0.12], [sh.x[0] + 0.1, sy, sh.z[1] - 0.12]]));
    part('shower', 'comp', poly([[sh.x[0] + 0.35, sy, 1.15], [sh.x[1] - 0.35, sy, 1.15], [sh.x[1] - 0.35, sy, 1.75], [sh.x[0] + 0.35, sy, 1.75]]));
    part('shower', 'comp', seg([sh.x[1] - 0.2, sy, 0.95], [sh.x[1] - 0.2, sy, 1.15]), 'class="bold"');
    for (let k = 0; k < 4; k++) part('shower', 'comp', seg([sh.x[1], 0.25 + k * 0.22, 1.95], [sh.x[1], 0.25 + k * 0.22 + 0.12, 1.95]), 'class="thin"');   // 顶部散流孔

    // 传递窗：从左墙伸出 + 正面门、窗
    const pb = M.passbox;
    addBox('passbox', box(pb.x[0], pb.x[1], pb.y[0], pb.y[1], pb.z[0], pb.z[1]));
    const px = pb.x[1];
    part('passbox', 'comp', poly([[px, pb.y[0] + 0.06, pb.z[0] + 0.06], [px, pb.y[1] - 0.06, pb.z[0] + 0.06], [px, pb.y[1] - 0.06, pb.z[1] - 0.06], [px, pb.y[0] + 0.06, pb.z[1] - 0.06]]));
    part('passbox', 'comp', poly([[px, pb.y[0] + 0.16, pb.z[0] + 0.16], [px, pb.y[1] - 0.16, pb.z[0] + 0.16], [px, pb.y[1] - 0.16, pb.z[1] - 0.16], [px, pb.y[0] + 0.16, pb.z[1] - 0.16]]), 'class="thin"');

    // 洁净工作台：柜体 + 罩体 + 正面开口
    const bn = M.bench;
    addBox('bench', box(bn.x[0], bn.x[1], bn.y[0], bn.y[1], 0, bn.z[1]));
    addBox('bench', box(bn.x[0], bn.x[1], bn.y[0] + 0.1, bn.y[1], bn.z[1], bn.top));
    part('bench', 'comp', poly([[bn.x[0] + 0.08, bn.y[1], bn.z[1] + 0.05], [bn.x[1] - 0.08, bn.y[1], bn.z[1] + 0.05], [bn.x[1] - 0.08, bn.y[1], bn.top - 0.35], [bn.x[0] + 0.08, bn.y[1], bn.top - 0.35]]));

    // 气流：送风单元垂直下送，近地面转向最近的回风口；每股三条风线
    const gcs = M.grilles.map(g => g.wall === 'back' ? [(g.x[0] + g.x[1]) / 2, 0, (g.z[0] + g.z[1]) / 2] : [0, (g.y[0] + g.y[1]) / 2, (g.z[0] + g.z[1]) / 2]);
    const airPaths = [];
    M.ffu.at.forEach(([cx, cy], fi) => {
      const g = gcs.reduce((a, b) => (Math.hypot(b[0] - cx, b[1] - cy) < Math.hypot(a[0] - cx, a[1] - cy) ? b : a));
      for (const off of [-0.32, 0, 0.32]) {
        const sx = cx + off, sy = cy;
        const pts = [];
        const end = [g[0] + (g[1] === 0 ? off * 0.5 : 0.05), g[1] === 0 ? 0.05 : g[1] + off * 0.5, g[2]];
        const knee = [sx, sy, 0.75];
        for (let k = 0; k <= 10; k++) { const u = k / 10; pts.push([sx, sy, H - 0.05 - (H - 0.05 - knee[2]) * u]); }
        for (let k = 1; k <= 16; k++) {   // 二次贝塞尔：膝点 → 控制点(地面附近) → 回风口
          const u = k / 16, c = [sx, sy, end[2] * 0.6];
          const b = (i) => (1 - u) * (1 - u) * knee[i] + 2 * (1 - u) * u * c[i] + u * u * end[i];
          pts.push([b(0), b(1), b(2)]);
        }
        airPaths.push({ d: path(pts), k: fi * 3 + (off < 0 ? 0 : off > 0 ? 2 : 1) });
      }
    });
    airPaths.forEach(a => add('air', a.d, `style="--k:${a.k}"`));

    // 尺寸：建筑斜杠端头，文字沿尺寸线
    const dims = [];
    const dim = (a, b, off, text, ang) => {
      const a2 = a.map((v, i) => v + off[i]), b2 = b.map((v, i) => v + off[i]);
      const ext = s => s.map((v, i) => v + off[i] * 1.12);
      add('dim', seg(a, ext(a))); add('dim', seg(b, ext(b))); add('dim', seg(a2, b2));
      for (const q of [a2, b2]) { const [X, Y] = P(...q); L_.dim.push(`<path d="M${f(X - 5)},${f(Y + 5)}L${f(X + 5)},${f(Y - 5)}" class="tick"/>`); }
      const m = P(...a2.map((v, i) => (v + b2[i]) / 2));
      dims.push({ x: m[0], y: m[1], text, ang });
    };
    dim([0, W + T, 0], [L, W + T, 0], [0, 0.55, 0], String(Math.round(L * 1000)), 30);
    dim([L + T, 0, 0], [L + T, W, 0], [0.55, 0, 0], String(Math.round(W * 1000)), -30);
    dim([L, -T, 0], [L, -T, H], [0.45, 0, 0], String(Math.round(H * 1000)), -90);
    dim([0, D.y[0], D.h], [0, D.y[1], D.h], [0, 0, 0.3], String(Math.round(r * 1000)), -30);

    // 序号气泡（对应右下角明细表）
    const anchors = { 1: [2.6, 0, 2.1], 2: [5.4, 3.4, H + M.ffu.body], 3: [sh.x[1], 0.6, 1.5], 4: [px, 2.7, pb.z[1]], 5: [0, 1.0, 1.6], 6: [1.7, 0, 0.42], 7: [bn.x[1], 4.25, 1.5] };
    const offs = { 1: [-30, -70], 2: [40, -60], 3: [70, -10], 4: [-70, 20], 5: [-80, -40], 6: [-40, -60], 7: [70, 30] };
    const balloons = Object.entries(anchors).map(([no, a]) => {
      const [X, Y] = P(...a), [dx, dy] = offs[no];
      return { no, ax: X, ay: Y, bx: X + dx, by: Y + dy };
    });

    return { L_, parts, verts, bubbles, dims, balloons };
  }

  window.mountCad = function (host, opts = {}) {
    const vb = viewBox();
    const g = build();
    let i = 0;
    const layer = (name, items) => `<g class="cad-l l-${name}">${items.map(h => h.replace('<path ', `<path pathLength="1" style="--i:${i++}" `).replace('style="--i:' + (i - 1) + '" style="', 'style="--i:' + (i - 1) + ';')).join('')}</g>`;
    const partLayers = {};
    for (const [id, items] of Object.entries(g.parts)) for (const it of items) (partLayers[it.layer] = partLayers[it.layer] || []).push(it.html.replace('<path ', `<path data-part="${id}" `));
    const merged = name => (g.L_[name] || []).concat(partLayers[name] || []);
    const zone = P(L * 0.8, W * 0.86, 0);
    host.innerHTML = `
<svg class="cad-svg" viewBox="${vb.map(f).join(' ')}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <pattern id="ansi31" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="hatch"/></pattern>
  </defs>
  ${layer('center', merged('center'))}
  <g class="cad-l l-cut">${merged('cut').map(h => h.replace('<path ', '<path fill="url(#ansi31)" ')).join('')}</g>
  ${layer('wall', merged('wall'))}
  ${layer('hidden', merged('hidden'))}
  ${layer('comp', merged('comp'))}
  ${layer('air', merged('air'))}
  ${layer('dim', merged('dim'))}
  <g class="cad-l l-text">
    ${g.dims.map(d => `<text x="${f(d.x)}" y="${f(d.y)}" transform="rotate(${d.ang} ${f(d.x)} ${f(d.y)})" dy="-4">${d.text}</text>`).join('')}
    ${g.bubbles.map(([q, s]) => `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="9" class="bub"/><text x="${f(q[0])}" y="${f(q[1])}" dy="3.5" class="bub-t">${s}</text>`).join('')}
    <text x="${f(zone[0])}" y="${f(zone[1])}" class="zone" data-cad-zone></text>
  </g>
  <g class="cad-l l-balloon">
    ${g.balloons.map(b => `<g data-part-ref="${b.no}"><path d="M${f(b.ax)},${f(b.ay)}L${f(b.bx)},${f(b.by)}"/><circle cx="${f(b.ax)}" cy="${f(b.ay)}" r="2"/><circle cx="${f(b.bx)}" cy="${f(b.by)}" r="11" class="bub"/><text x="${f(b.bx)}" y="${f(b.by)}" dy="4" class="bub-t">${b.no}</text></g>`).join('')}
  </g>
</svg>`;
    const svg = host.querySelector('svg');
    svg.querySelector('[data-cad-zone]').textContent = t('cad.zone');
    const proj = g.verts.map(v => P(...v));
    return {
      svg, viewBox: vb,
      project: P,
      unproject(X, Y) { const a = X / (C30 * S), b = 2 * Y / S; return [(a + b) / 2, (b - a) / 2]; },   // z=0 平面
      vertices: proj,
      plot() { host.classList.remove('plot'); void host.offsetWidth; host.classList.add('plot'); },
    };
  };

  // 十字光标 + 坐标读数 + 端点吸附（挂在舞台容器上）
  window.attachCadCursor = function (stage, cad) {
    const cross = document.createElement('div');
    cross.className = 'cad-cursor';
    cross.innerHTML = '<i class="h"></i><i class="v"></i><b class="pick"></b><b class="snap"></b><span class="read"></span>';
    stage.appendChild(cross);
    const read = cross.querySelector('.read'), snap = cross.querySelector('.snap');
    const fmt = v => (v * 1000).toFixed(1);
    let raf = 0, ev = null;
    const update = () => {
      raf = 0; if (!ev) return;
      const r = stage.getBoundingClientRect();
      const x = ev.clientX - r.left, y = ev.clientY - r.top;
      cross.style.setProperty('--x', x + 'px'); cross.style.setProperty('--y', y + 'px');
      const m = cad.svg.getScreenCTM(); if (!m) return;
      const inv = m.inverse();
      const sp = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(inv);
      // 吸附：最近的模型端点（屏幕距离 14px 内）
      let best = null, bd = 14;
      for (const v of cad.vertices) {
        const q = new DOMPoint(v[0], v[1]).matrixTransform(m);
        const d = Math.hypot(q.x - ev.clientX, q.y - ev.clientY);
        if (d < bd) { bd = d; best = q; }
      }
      if (best) { snap.style.transform = `translate(${best.x - r.left}px, ${best.y - r.top}px)`; snap.classList.add('on'); }
      else snap.classList.remove('on');
      const [mx, my] = cad.unproject(sp.x, sp.y);
      read.textContent = `X ${fmt(mx)}   Y ${fmt(my)}   Z 0.0${best ? '   · ' + t('cad.snap') : ''}`;
    };
    stage.addEventListener('pointermove', e => { ev = e; cross.classList.add('on'); if (!raf) raf = requestAnimationFrame(update); });
    stage.addEventListener('pointerleave', () => { cross.classList.remove('on'); ev = null; });
  };
})();
