// 霁云造物 · WebGL 特效编排：首屏实时器物、水墨背景、水墨转场。低档设备（data-tier=low）全部跳过。
import { initHero } from './hero3d.js';
import { inkBackground, inkTransition } from './ink.js';

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tier = root.dataset.tier;

if (tier !== 'low') {
  // 水墨背景
  const bgCv = document.getElementById('inkBg');
  const bg = inkBackground(bgCv, [...document.querySelectorAll('[data-bg]')], { dpr: tier === 'high' ? 1 : 0.75 });
  if (bg) { root.classList.add('has-ink'); gsap.ticker.add(bg.frame); addEventListener('load', () => setTimeout(bg.resize, 50)); }

  // 水墨转场（章节跳转）
  const fx = inkTransition(document.getElementById('inkFx'), { dpr: tier === 'high' ? 1 : 0.75 });
  if (fx) {
    window.__jiyunInk = (x, y, mid, done) => {
      const st = fx.st; st.x = x; st.y = y; st.in = 0; st.out = 0;
      const draw = () => fx.draw();
      gsap.timeline({ onUpdate: draw, onComplete: () => { st.in = 0; st.out = 0; draw(); done && done(); } })
        .to(st, { in: 1, duration: 0.75, ease: 'power2.in' })
        .add(mid)
        .to(st, { out: 1, duration: 0.85, ease: 'power2.inOut' }, '+=0.35');
    };
  }

  // 首屏器物
  const hero = initHero({ tier, reduce });
  if (hero) {
    window.__jiyunHero = hero;
    const sync = (e) => hero.setGlaze(e.detail);
    addEventListener('jiyun:glaze', sync); addEventListener('jiyun:stage-glaze', sync);
    document.querySelectorAll('.hsw').forEach((b) => b.addEventListener('click', () => window.__jiyun.setGlaze(b.dataset.glaze)));
    addEventListener('jiyun:glaze-ui', (e) => document.querySelectorAll('.hsw').forEach((b) => b.classList.toggle('is-on', b.dataset.glaze === e.detail)));
    if (window.__jiyun && window.__jiyun.introStarted) hero.pour(); else addEventListener('jiyun:intro', () => hero.pour(), { once: true });
  }
}
