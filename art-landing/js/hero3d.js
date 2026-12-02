// 霁云造物 · 首屏实时器物与滚动镜头叙事
//   开场：素坯上釉（釉色自口沿流下覆盖全器）→ 开片
//   滚动（ScrollTrigger scrub）：远景 → 推近冰裂（养壶天数随滚动增长，开片转金丝）→ 侧上方换釉 → 拉远离场
//   线香青烟为 GPU 粒子，位置全部在顶点着色器里计算
import * as THREE from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import * as V from './vessels.js';
import { makeGlaze, GLAZE_SETS } from './glaze.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

function gpuSmoke(origin, count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { pos.set([origin.x, origin.y, origin.z], i * 3); seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uH: { value: 26 }, uPx: { value: 600 }, uOpacity: { value: 1 }, uCol: { value: new THREE.Color('#dfe9e6') } },
    vertexShader: `uniform float uTime, uH, uPx; attribute vec4 aSeed; varying float vA; varying float vL;
      void main() {
        float life = fract(aSeed.x + uTime * (0.045 + aSeed.y * 0.03));
        float h = life * uH; float t = uTime; float turb = smoothstep(0.06, 0.55, life);
        vec3 p = position; p.y += h;
        p.x += sin(h * 0.42 - t * 0.7 + aSeed.z * 0.6) * (0.08 + turb * 2.2) + sin(h * 1.25 + t * 0.55 + aSeed.w * 6.28) * turb * 1.1;
        p.z += cos(h * 0.36 + t * 0.45 + aSeed.w * 0.8) * (0.06 + turb * 1.5);
        p.xz += (aSeed.zw - 0.5) * turb * turb * 4.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.3 + life * life * 7.0) * uPx / -mv.z;
        vA = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.45, 1.0, life)); vL = life;
      }`,
    fragmentShader: `uniform float uOpacity; uniform vec3 uCol; varying float vA; varying float vL;
      void main() { vec2 c = gl_PointCoord - 0.5; float r = dot(c, c) * 4.0; if (r > 1.0) discard;
        float a = (1.0 - r) * (1.0 - r) * vA * mix(0.7, 0.14, sqrt(vL)) * uOpacity; gl_FragColor = vec4(uCol, a); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; return pts;
}

// 镜头关键帧（p = 首屏滚动进度）
const KEYS = [
  { p: 0, pos: [0, 6.6, 30], tgt: [0, 3.7, 0], shift: 0.13, rot: -0.55 },
  { p: 0.42, pos: [3.5, 4.3, 9.6], tgt: [1.5, 3.5, 4.0], shift: -0.16, rot: -0.2 },
  { p: 0.74, pos: [-16, 11.5, 19], tgt: [0, 3.5, 0], shift: 0.15, rot: 0.6 },
  { p: 1, pos: [0, 30, 24], tgt: [0, 2.4, 0], shift: 0, rot: 1.1 },
];
const ease = (t) => t * t * (3 - 2 * t);

export function initHero({ tier, reduce }) {
  const host = $('#heroStage'), canvas = $('#heroCanvas');
  const mobile = innerWidth < 861;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: tier === 'high', alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { document.documentElement.dataset.tier = 'low'; return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, tier === 'high' ? 1.75 : 1.25));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = tier === 'high'; renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const { key } = V.studioLights(scene, { shadowSize: 1024 }); key.intensity = 2.6;
  const warm = new THREE.SpotLight('#ffd9a8', 24, 70, 0.42, 0.9, 1.4); warm.position.set(-10, 22, 6); warm.target.position.set(0, 3, 0); scene.add(warm, warm.target);

  const G = makeGlaze({ glaze: 'tianqing', cover: reduce ? 1 : 0, age: 0.3, fine: tier === 'high' });
  const world = new THREE.Group(); scene.add(world);
  const pot = V.teapot(G.material); world.add(pot);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.9, 1.2, 96), new THREE.MeshStandardMaterial({ color: '#131817', roughness: 0.72, metalness: 0 }));
  plinth.position.y = -0.6; plinth.receiveShadow = true; world.add(plinth);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.4 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -1.2; ground.receiveShadow = true; world.add(ground);
  const inc = V.incense(V.brassMaterial()); inc.scale.setScalar(0.8); inc.position.set(-9.5, -1.2, -7); world.add(inc);
  const tip = inc.userData.tip.clone().multiplyScalar(0.8).add(inc.position);
  const smoke = gpuSmoke(tip, tier === 'high' ? 1800 : 520); world.add(smoke);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
  let W = 1, H = 1;
  function resize() { W = host.clientWidth; H = host.clientHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = W < 600 ? 46 : 30; camera.updateProjectionMatrix(); smoke.material.uniforms.uPx.value = H * renderer.getPixelRatio() * 0.5; }
  resize(); new ResizeObserver(resize).observe(host);
  // 画面横向偏移（给竖排标题让位）
  function setShift(s) {
    if (W < 600) s *= 0.15;
    const fw = W * (1 + Math.abs(s) * 2); camera.setViewOffset(fw, H, s > 0 ? 0 : fw - W, 0, W, H);
  }

  // 拖拽旋转（横向拖动，纵向保留给页面滚动）
  let drag = 0, dragV = 0, down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, lock: null }; });
  addEventListener('pointermove', (e) => {
    if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (down.lock === null && Math.hypot(dx, dy) > 6) down.lock = Math.abs(dx) > Math.abs(dy);
    if (down.lock) { dragV = dx * 0.006; drag += dragV; down.x = e.clientX; down.y = e.clientY; }
  }, { passive: true });
  addEventListener('pointerup', () => { down = null; });

  // 滚动进度：ScrollTrigger 给出目标值，渲染循环里再阻尼一次，镜头更稳
  let pT = 0, p = 0;
  ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pT = s.progress; } });
  const beats = $$('[data-beat]'); const dayEl = $('#heroDay');
  const cam = new THREE.Vector3(), tgt = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  function pose(pp) {
    let i = 0; while (i < KEYS.length - 2 && pp > KEYS[i + 1].p) i++;
    const k0 = KEYS[i], k1 = KEYS[i + 1]; const t = ease(Math.min(1, Math.max(0, (pp - k0.p) / (k1.p - k0.p))));
    cam.copy(a.fromArray(k0.pos)).lerp(b.fromArray(k1.pos), t); tgt.copy(a.fromArray(k0.tgt)).lerp(b.fromArray(k1.tgt), t);
    return { shift: k0.shift + (k1.shift - k0.shift) * t, rot: k0.rot + (k1.rot - k0.rot) * t };
  }
  const S = { age0: reduce ? 0.3 : 0 }; const AGE0 = 0.3;
  function beatsUI(pp) {
    for (const el of beats) {
      const [s, e] = el.dataset.beat.split(',').map(Number);
      const v = Math.min(1, Math.max(0, Math.min((pp - s) / 0.06, (e - pp) / 0.06)));
      el.style.opacity = v; el.style.transform = `translateY(${(1 - v) * (pp < s + 0.06 ? 24 : -24)}px)`; el.style.visibility = v > 0.01 ? 'visible' : 'hidden';
    }
    const age = Math.min(0.95, S.age0 + Math.min(1, Math.max(0, (pp - 0.2) / 0.3)) * (0.95 - AGE0));
    G.uniforms.uAge.value = age; if (dayEl) dayEl.textContent = Math.round(age * 100);
    canvas.style.opacity = 1 - Math.max(0, (pp - 0.9) / 0.1);
  }

  let visible = true, last = performance.now(), t = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe($('#hero'));
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;
    t += dt; p += (pT - p) * (reduce ? 1 : 0.09);
    const ps = pose(p);
    if (!down) { dragV *= 0.94; drag += dragV; }
    pot.rotation.y = ps.rot + drag + (reduce ? 0 : Math.sin(t * 0.3) * 0.05);
    camera.position.copy(cam); camera.lookAt(tgt); setShift(ps.shift);
    smoke.material.uniforms.uTime.value = t; beatsUI(p);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);

  // HDR 环境光延后加载，先用程序化影棚环境出首帧
  const loadHdr = () => import('../vendor/RGBELoader.js').then(({ RGBELoader }) => new RGBELoader().loadAsync('img/studio.hdr')).then((tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping; scene.environment = pm.fromEquirectangular(tex).texture; scene.environmentIntensity = 0.32; tex.dispose();
  }).catch(() => {});
  setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(loadHdr, { timeout: 2000 }) : loadHdr()), 1200);

  const api = {
    // 开场：釉色自口沿流下覆盖素坯，然后开片
    pour() {
      if (reduce) return;
      gsap.fromTo(G.uniforms.uCover, { value: 0 }, { value: 1, duration: 2.2, ease: 'power2.inOut' });
      gsap.to(S, { age0: AGE0, duration: 1.2, delay: 1.9, ease: 'power2.out' });
    },
    setGlaze(g) { G.setGlaze(g); host.style.setProperty('--glow', GLAZE_SETS[g].glow); },
    renderer,
  };
  return api;
}
