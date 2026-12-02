// 第 3 屏：Three.js 实时赏器台（拖拽旋转、热点推近、釉色切换、开片滋养）
import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import * as V from './vessels.js';
import { makeGlaze } from './glaze.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const view = $('#stageView'), canvas = $('#stageCanvas');
const HS = {
  spout: { k: 'SPOUT · 壶嘴', t: '鹰嘴断水', d: '7° 内收倾角，收水干脆不挂滴。' },
  body: { k: 'BODY · 壶身', t: '蝉翼冰裂', d: '随茶汤滋养，日渐生出金丝纹路。' },
  foot: { k: 'FOOT · 壶底', t: '香灰胎足', d: '满釉支烧，留芝麻细钉痕迹。' },
};
let current = 'tianqing', api = null;

// 釉色按钮在三维未就绪时也要可用
function markSwatch(g) { $$('.swatch').forEach((b) => { const on = b.dataset.glaze === g; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on); }); view.style.setProperty('--glow', V.GLAZES[g].glow); }
$$('.swatch').forEach((b) => b.addEventListener('click', () => { current = b.dataset.glaze; markSwatch(current); api && api.glaze(current); window.dispatchEvent(new CustomEvent('jiyun:stage-glaze', { detail: current })); }));
window.addEventListener('jiyun:glaze', (e) => { current = e.detail; markSwatch(current); api && api.glaze(current); });
markSwatch(current);

function init() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (err) { view.classList.add('is-ready'); $('#stageLoading').textContent = '当前浏览器未开启 WebGL'; return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
  const { key } = V.studioLights(scene, { shadowSize: 1024 }); key.intensity = 2.8;
  const spot = new THREE.SpotLight('#cfe3df', 30, 60, 0.5, 0.8, 1.2); spot.position.set(0, 26, 4); spot.target.position.set(0, 3, 0); scene.add(spot, spot.target);

  const G = makeGlaze({ glaze: current, cover: 1, age: 0.22, fine: document.documentElement.dataset.tier === 'high' });
  const mat = G.material;
  const pot = V.teapot(mat); pot.rotation.y = -0.4; scene.add(pot);
  // 深色石台
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 8, 1.2, 96), new THREE.MeshStandardMaterial({ color: '#1f2524', roughness: 0.55, metalness: 0.1 }));
  plinth.position.y = -0.6; plinth.receiveShadow = true; scene.add(plinth);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.35 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -1.2; ground.receiveShadow = true; scene.add(ground);
  // 后方线香座与青烟
  const inc = V.incense(V.brassMaterial()); inc.scale.setScalar(0.8); inc.position.set(7.5, -1.2, -9.5); scene.add(inc);
  const tip = inc.userData.tip.clone().multiplyScalar(0.8).add(inc.position);
  const sm = V.smoke(tip, 150); scene.add(sm);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
  const HOME = { pos: new THREE.Vector3(13, 12.5, 34), target: new THREE.Vector3(1.2, 4.2, -1) };
  camera.position.copy(HOME.pos);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(HOME.target); controls.enableDamping = true; controls.dampingFactor = 0.07;
  controls.enableZoom = false; controls.enablePan = false; controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.48;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.7; controls.rotateSpeed = 0.7;
  const autoBtn = $('#autoRotate'); autoBtn.setAttribute('aria-pressed', controls.autoRotate);
  autoBtn.addEventListener('click', () => { controls.autoRotate = !controls.autoRotate; autoBtn.setAttribute('aria-pressed', controls.autoRotate); });

  function resize() { const w = view.clientWidth, h = view.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < 600 ? 44 : 30; camera.updateProjectionMatrix(); }
  resize(); new ResizeObserver(resize).observe(view);

  // 热点
  const hsEls = Object.fromEntries($$('.hs').map((b) => [b.dataset.hs, b]));
  const hsWorld = {}; const center = new THREE.Vector3(0, 3.6, 0); const v = new THREE.Vector3();
  function placeHotspots() {
    pot.updateMatrixWorld();
    for (const [k, p] of Object.entries(pot.userData.hotspots)) {
      hsWorld[k] = (hsWorld[k] || new THREE.Vector3()).copy(p).applyMatrix4(pot.matrixWorld);
      v.copy(hsWorld[k]).project(camera);
      const el = hsEls[k]; el.style.transform = `translate(${(v.x * 0.5 + 0.5) * view.clientWidth}px, ${(-v.y * 0.5 + 0.5) * view.clientHeight}px)`;
      const facing = v.copy(hsWorld[k]).sub(center).normalize().dot(camera.position.clone().sub(center).normalize());
      el.classList.toggle('is-back', facing < 0.05);
    }
  }
  let focused = null, wasAuto = controls.autoRotate;
  function focus(k) {
    focused = k; wasAuto = controls.autoRotate; controls.autoRotate = false; controls.enabled = false;
    const p = hsWorld[k]; const dir = p.clone().sub(center).setY(0).normalize();
    dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), k === 'spout' ? Math.PI / 2 : 0.35); // 侧着看，避免正对壶嘴
    const to = p.clone().add(dir.multiplyScalar(k === 'body' ? 13 : 12)).add(new THREE.Vector3(0, k === 'foot' ? 1.2 : 3.2, 0));
    gsap.to(camera.position, { x: to.x, y: to.y, z: to.z, duration: reduce ? 0 : 0.9, ease: 'power3.inOut' });
    gsap.to(controls.target, { x: p.x, y: p.y, z: p.z, duration: reduce ? 0 : 0.9, ease: 'power3.inOut' });
    $('#hsK').textContent = HS[k].k; $('#hsT').textContent = HS[k].t; $('#hsD').textContent = HS[k].d;
    view.classList.add('is-focus');
  }
  function home() {
    if (!focused) return; focused = null; view.classList.remove('is-focus');
    gsap.to(camera.position, { x: HOME.pos.x, y: HOME.pos.y, z: HOME.pos.z, duration: reduce ? 0 : 0.9, ease: 'power3.inOut' });
    gsap.to(controls.target, { x: HOME.target.x, y: HOME.target.y, z: HOME.target.z, duration: reduce ? 0 : 0.9, ease: 'power3.inOut', onComplete: () => { controls.enabled = true; controls.autoRotate = wasAuto; } });
  }
  Object.entries(hsEls).forEach(([k, el]) => el.addEventListener('click', () => focus(k)));
  $('#hsBack').addEventListener('click', home);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') home(); });

  // 釉色 & 开片
  function glaze(g) { G.setGlaze(g, reduce ? 0 : 0.6); }
  const age = $('#age'), ageVal = $('#ageVal'); let pend = false;
  const applyAge = () => { pend = false; G.uniforms.uAge.value = age.value / 100; ageVal.textContent = age.value == 0 ? '初开窑' : `第 ${age.value} 天`; };
  age.addEventListener('input', () => { if (!pend) { pend = true; requestAnimationFrame(applyAge); } });
  applyAge();

  // 只在可见时渲染
  let visible = true, last = performance.now(), t = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '100px' }).observe(view);
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    t += dt; controls.update(); if (!reduce) sm.userData.tick(t, dt);
    renderer.render(scene, camera); placeHotspots();
  }
  if (!reduce) for (let i = 0; i < 160; i++) sm.userData.tick(i * 0.05, 0.05);
  requestAnimationFrame(loop);
  view.classList.add('is-ready');
  api = { glaze, focus, home, renderer };
  window.__jiyunStage = api;
  if (current !== 'tianqing') glaze(current);
}

// 接近视口再初始化
const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); init(); } }, { rootMargin: '900px 0px' });
io.observe(view);
