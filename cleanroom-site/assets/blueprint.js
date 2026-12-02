/* 工程感：等轴测洁净室线稿。进入视口后按顺序自己画出来 → 标尺寸 → 送风气流开始流动；悬停部件高亮。
   mountBlueprint(容器) */
(function () {
  const S = 46;                                 // 1 米 = 46 像素
  const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
  const iso = (x, y, z) => [(x - y) * C30 * S, (x + y) * S30 * S - z * S];
  const pt = p => p.map(v => v.toFixed(1)).join(',');
  const poly = (pts, close = true) => 'M' + pts.map(p => pt(iso(...p))).join('L') + (close ? 'Z' : '');
  const line = (a, b) => poly([a, b], false);

  const L = 7, W = 5, H = 2.8;                  // 房间 7m × 5m × 2.8m

  function build() {
    const parts = [];   // {id, name, paths:[d], cls}
    const add = (id, name, paths, cls = '') => parts.push({ id, name, paths, cls });

    // 地面
    add('floor', t('blueprint.floor'), [poly([[0, 0, 0], [L, 0, 0], [L, W, 0], [0, W, 0]])], 'thin');
    // 两面后墙 + 板缝（机制板 1.2m 一块）
    const wall = [poly([[0, 0, 0], [L, 0, 0], [L, 0, H], [0, 0, H]]), poly([[0, 0, 0], [0, W, 0], [0, W, H], [0, 0, H]])];
    for (let x = 1.2; x < L; x += 1.2) wall.push(line([x, 0, 0], [x, 0, H]));
    for (let y = 1.2; y < W; y += 1.2) wall.push(line([0, y, 0], [0, y, H]));
    add('wall', t('blueprint.wall'), wall);
    // 吊顶框（虚线）与送风口
    add('ceiling', t('blueprint.ceiling'), [poly([[L, 0, H], [L, W, H], [0, W, H]], false)], 'dash');
    const ffu = [];
    for (const [cx, cy] of [[1.8, 1.6], [3.8, 1.6], [5.8, 1.6], [1.8, 3.6], [3.8, 3.6], [5.8, 3.6]]) {
      const a = 0.55;
      ffu.push(poly([[cx - a, cy - a, H], [cx + a, cy - a, H], [cx + a, cy + a, H], [cx - a, cy + a, H]]));
      ffu.push(line([cx - a, cy - a, H], [cx + a, cy + a, H]), line([cx + a, cy - a, H], [cx - a, cy + a, H]));
    }
    add('ffu', t('blueprint.ffu'), ffu);
    // 风淋室：靠后墙
    const ax = 5.2, aw = 1.2, ad = 1.1, ah = 2.2;
    add('shower', t('blueprint.shower'), [
      poly([[ax, 0, 0], [ax + aw, 0, 0], [ax + aw, ad, 0], [ax, ad, 0]]),
      poly([[ax, ad, 0], [ax + aw, ad, 0], [ax + aw, ad, ah], [ax, ad, ah]]),
      poly([[ax + aw, 0, 0], [ax + aw, ad, 0], [ax + aw, ad, ah], [ax + aw, 0, ah]]),
      poly([[ax, 0, ah], [ax + aw, 0, ah], [ax + aw, ad, ah], [ax, ad, ah]]),
      poly([[ax + 0.2, ad, 0.1], [ax + aw - 0.2, ad, 0.1], [ax + aw - 0.2, ad, ah - 0.25], [ax + 0.2, ad, ah - 0.25]]),
    ]);
    // 传递窗：嵌在左墙
    const py = 2.4, pz = 0.9, ps = 0.6;
    add('passbox', t('blueprint.passbox'), [
      poly([[0, py, pz], [ps, py, pz], [ps, py + ps, pz], [0, py + ps, pz]]),
      poly([[ps, py, pz], [ps, py + ps, pz], [ps, py + ps, pz + ps], [ps, py, pz + ps]]),
      poly([[0, py + ps, pz], [ps, py + ps, pz], [ps, py + ps, pz + ps], [0, py + ps, pz + ps]]),
      poly([[0, py, pz + ps], [ps, py, pz + ps], [ps, py + ps, pz + ps], [0, py + ps, pz + ps]]),
    ]);
    // 净化门：左墙
    add('door', t('blueprint.door'), [poly([[0, 0.6, 0], [0, 1.6, 0], [0, 1.6, 2.1], [0, 0.6, 2.1]]), line([0, 1.45, 1.0], [0, 1.45, 1.2])]);
    return parts;
  }

  function dims() {
    const out = [];
    // 前沿 x 方向：沿 y=W+0.6
    const o = 0.7;
    out.push({ d: line([0, W + o, 0], [L, W + o, 0]) + line([0, W + o - 0.15, 0], [0, W + o + 0.15, 0]) + line([L, W + o - 0.15, 0], [L, W + o + 0.15, 0]), t: '7000', at: iso(L / 2, W + o + 0.35, 0) });
    out.push({ d: line([L + o, 0, 0], [L + o, W, 0]) + line([L + o - 0.15, 0, 0], [L + o + 0.15, 0, 0]) + line([L + o - 0.15, W, 0], [L + o + 0.15, W, 0]), t: '5000', at: iso(L + o + 0.45, W / 2, 0) });
    out.push({ d: line([L + o, 0, 0], [L + o, 0, H]) + line([L + o - 0.15, 0, H], [L + o + 0.15, 0, H]), t: '2800', at: iso(L + o + 0.5, 0, H / 2) });
    return out;
  }

  window.mountBlueprint = function (root) {
    const parts = build();
    // 气流：每个送风口下 3 条
    const flows = [];
    for (const [cx, cy] of [[1.8, 1.6], [3.8, 1.6], [5.8, 1.6], [1.8, 3.6], [3.8, 3.6], [5.8, 3.6]])
      for (const dx of [-0.3, 0, 0.3]) flows.push(line([cx + dx, cy, H - 0.05], [cx + dx, cy, 0.15]));
    // 视口范围
    const xs = [], ys = [];
    for (const [x, y, z] of [[0, 0, 0], [L + 1.4, 0, 0], [0, W + 1.4, 0], [L + 1.4, W + 1.4, 0], [0, 0, H], [L, 0, H]]) { const [a, b] = iso(x, y, z); xs.push(a); ys.push(b); }
    const pad = 30, minX = Math.min(...xs) - pad, minY = Math.min(...ys) - pad, vw = Math.max(...xs) - minX + pad, vh = Math.max(...ys) - minY + pad;

    const labels = {
      wall: iso(2.4, 0, H + 0.55), ffu: iso(3.8, 3.6, H + 0.9), shower: iso(ax(), 0, 2.2 + 0.7), passbox: iso(0, 2.7, 2.1), door: iso(0, 1.1, 2.55),
    };
    function ax() { return 5.8; }
    let i = 0;
    const svg = `
<svg viewBox="${minX.toFixed(0)} ${minY.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}" class="bp-svg" role="img" aria-label="${t('blueprint.aria')}">
  <g class="bp-parts">
    ${parts.map(p => `<g class="bp-part ${p.cls}" data-part="${p.id}">${p.paths.map(d => `<path d="${d}" pathLength="1" style="--i:${i++}"/>`).join('')}</g>`).join('')}
  </g>
  <g class="bp-flow">${flows.map((d, k) => `<path d="${d}" style="--k:${k % 3}"/>`).join('')}</g>
  <g class="bp-dims">${dims().map(m => `<path d="${m.d}"/><text x="${m.at[0].toFixed(1)}" y="${m.at[1].toFixed(1)}">${m.t}</text>`).join('')}</g>
  <g class="bp-labels">
    ${Object.entries(labels).map(([id, [x, y]]) => {
      const name = parts.find(p => p.id === id).name;
      return `<g class="bp-label" data-for="${id}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/><text x="${(x + 8).toFixed(1)}" y="${(y + 4).toFixed(1)}">${name}</text></g>`;
    }).join('')}
    <g class="bp-tag"><rect x="${(iso(1.0, 4.4, 0)[0] - 4).toFixed(1)}" y="${(iso(1.0, 4.4, 0)[1] - 16).toFixed(1)}" width="74" height="24" rx="12"/><text x="${(iso(1.0, 4.4, 0)[0] + 33).toFixed(1)}" y="${(iso(1.0, 4.4, 0)[1] + 1).toFixed(1)}">${t('iso.class', { n: 7 })}</text></g>
  </g>
</svg>`;
    root.innerHTML = svg;
    root.classList.add('bp');
    // 悬停联动：部件 ↔ 标注
    root.querySelectorAll('[data-part],[data-for]').forEach(el => {
      const id = el.dataset.part || el.dataset.for;
      el.addEventListener('pointerenter', () => root.setAttribute('data-hot', id));
      el.addEventListener('pointerleave', () => root.removeAttribute('data-hot'));
    });
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { root.classList.add('draw'); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(root);
    root.replay = () => { root.classList.remove('draw'); void root.offsetWidth; root.classList.add('draw'); };
  };
})();
