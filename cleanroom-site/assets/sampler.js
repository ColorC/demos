/* 试样控制：配色切换（各页共用、记住选择）、滚动显现、洁净度计数 */
(function () {
  const PALETTES = [
    { id: 'navy-cyan', dot: '#1747b8', dot2: '#18b4c8' },
    { id: 'blue', dot: '#1d5bd8' },
    { id: 'sky', dot: '#1683d8' },
    { id: 'cyan', dot: '#0b8794' },
  ];
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  function applyPalette(id) {
    document.documentElement.dataset.palette = id;
    store.set('jm-palette', id);
    document.querySelectorAll('[data-pal]').forEach(b => b.classList.toggle('on', b.dataset.pal === id));
  }
  const saved = new URLSearchParams(location.search).get('palette') || store.get('jm-palette') || 'navy-cyan';
  document.documentElement.dataset.palette = saved;

  // extra: [{label, options:[{id,name}], value, onChange}]
  window.mountSampler = function (extra = []) {
    const box = document.createElement('div');
    box.className = 'sampler';
    const row = (label, html) => `<div class="row"><span class="label">${label}</span>${html}</div>`;
    let html = row(t('sampler.palette'), PALETTES.map(p =>
      `<button data-pal="${p.id}"><span class="swatch" style="background:${p.dot2 ? `linear-gradient(90deg,${p.dot} 50%,${p.dot2} 50%)` : p.dot}"></span>${t('sampler.palette.' + p.id)}</button>`).join(''));
    extra.forEach((g, gi) => {
      html += row(g.label, g.options.map(o => `<button data-g="${gi}" data-v="${o.id}">${o.name}</button>`).join(''));
    });
    box.innerHTML = html;
    document.body.appendChild(box);
    box.querySelectorAll('[data-pal]').forEach(b => b.onclick = () => applyPalette(b.dataset.pal));
    applyPalette(document.documentElement.dataset.palette);
    extra.forEach((g, gi) => {
      const btns = box.querySelectorAll(`[data-g="${gi}"]`);
      const set = v => { btns.forEach(b => b.classList.toggle('on', b.dataset.v === v)); g.onChange(v); };
      btns.forEach(b => b.onclick = () => set(b.dataset.v));
      set(g.value);
    });
  };

  // 滚动显现
  function watchReveal() {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.15 });
    document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  }

  // 洁净度计数：ISO 8 → ISO 5，每立方米 ≥0.5μm 颗粒上限（ISO 14644-1）
  const ISO = [
    { cls: 8, n: 3520000 },
    { cls: 7, n: 352000 },
    { cls: 6, n: 35200 },
    { cls: 5, n: 3520 },
  ];
  window.runIsoCounter = function (root) {
    const num = root.querySelector('[data-iso-num]');
    const cls = root.querySelector('[data-iso-cls]');
    const bar = root.querySelector('[data-iso-bar]');
    const reduce = window.FXutil && FXutil.reduce;
    let raf = 0;
    function play() {
      cancelAnimationFrame(raf);
      const t0 = performance.now(), D = reduce ? 1 : 3600;
      const L0 = Math.log10(ISO[0].n), L1 = Math.log10(ISO[3].n);
      function f(now) {
        const k = Math.min((now - t0) / D, 1);
        const e = 1 - Math.pow(1 - k, 3);
        const v = Math.pow(10, L0 + (L1 - L0) * e);
        num.textContent = Math.round(v).toLocaleString(JMi18n.locale);
        const idx = Math.min(3, Math.floor(e * 3 + 0.0001));
        cls.textContent = t('iso.class', { n: k >= 1 ? ISO[3].cls : ISO[idx].cls });
        bar.style.width = (e * 100).toFixed(1) + '%';
        if (k < 1) raf = requestAnimationFrame(f);
      }
      raf = requestAnimationFrame(f);
    }
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { play(); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(root);
    const replay = root.querySelector('[data-iso-replay]');
    if (replay) replay.onclick = play;
  };

  document.addEventListener('DOMContentLoaded', watchReveal);
})();
