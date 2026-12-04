import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { RGBELoader } from '../vendor/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from '../vendor/addons/libs/meshopt_decoder.module.js';
import { COLLECTION } from './collection.js';

const T0 = performance.now();
const STATS = (window.__plinth = { t0: T0, firstVisible: null, allLoaded: null, loaded: 0, total: 0, scanned: 0, errors: 0 });

const BG_HEX = '#f2efe8', LASER_HEX = '#ff4b1f';
const coarse = matchMedia('(pointer: coarse)').matches;
const MOBILE = coarse || innerWidth < 760;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LIST = MOBILE ? COLLECTION.slice(0, 12) : COLLECTION;
STATS.total = LIST.length;

const $ = (s) => document.querySelector(s);
const canvas = $('#gl');
const sRGBVec = (hex) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const BG_S = sRGBVec(BG_HEX), LASER_S = sRGBVec(LASER_HEX), LASER_CORE = sRGBVec('#ff7a4d');

/* ---------------- renderer / scene ---------------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));
renderer.setClearColor(new THREE.Color(BG_HEX));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);

const hemi = new THREE.HemisphereLight(0xfffaf2, 0xcfc3b2, 0.42); scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff2e2, 1.9); key.position.set(-5, 8, 5); scene.add(key);
const fill = new THREE.DirectionalLight(0xe6ecf4, 0.28); fill.position.set(6, -2, 3); scene.add(fill);

new RGBELoader().load('env/studio.hdr', (tex) => {
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(tex).texture;
  scene.environmentIntensity = 0.55;
  tex.dispose(); pm.dispose();
}, undefined, () => { STATS.errors++; });

/* ---------------- shared shader bits ---------------- */
const GLOBAL = { uTime: { value: 0 }, uBgS: { value: BG_S }, uLaserS: { value: LASER_S }, uLaserCore: { value: LASER_CORE } };
const NOISE = /* glsl */`
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

function makeObjectMaterial(map, U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0, map: map || null });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, GLOBAL, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float _ao; varying float vAO; varying vec3 vWPos; varying vec3 vLPos;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vAO = _ao; vLPos = position; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uClay; uniform float uScan, uBand, uFade, uLaser, uAtmos, uRim, uLineW, uTime, uAOk;
uniform vec3 uBgS, uLaserS, uLaserCore;
varying float vAO; varying vec3 vWPos; varying vec3 vLPos;
${NOISE}`)
      .replace('#include <map_fragment>', `
float above = smoothstep(uScan, uScan + uBand, vWPos.y);
float dn = vnoise(vLPos * 3.2) * 0.8 + h13(floor(vLPos * 70.0)) * 0.2;
float keep = smoothstep(dn - 0.06, dn + 0.06, uFade);
float rev = above * keep;
vec3 texCol = uClay;
#ifdef USE_MAP
  texCol = texture2D(map, vMapUv).rgb;
#endif
float aoAmt = mix(uAOk, 0.25, rev);
float ao = mix(1.0, vAO * vAO * (1.6 - 0.6 * vAO), aoAmt);
diffuseColor.rgb = mix(uClay, texCol, rev) * ao;`)
      .replace('#include <opaque_fragment>', `
{ vec3 Vd = normalize(vViewPosition);
  float fres = pow(1.0 - clamp(dot(normal, Vd), 0.0, 1.0), 2.6);
  outgoingLight += vec3(1.0, 0.975, 0.94) * fres * uRim * (1.0 - rev * 0.75) * mix(0.6, 1.0, vAO); }
#include <opaque_fragment>`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
{ float d = vWPos.y - uScan;
  float lw = uLineW;
  float core = 1.0 - smoothstep(lw * 0.35, lw, abs(d));
  float halo = exp(-abs(d) / (lw * 6.0));
  float front = step(0.0, d) * (1.0 - smoothstep(0.0, uBand * 1.15, d));
  vec3 g = abs(fract(vLPos * 15.0) - 0.5);
  float grid = 1.0 - smoothstep(0.02, 0.06, min(min(g.x, g.y), g.z));
  float flick = 0.75 + 0.25 * sin(uTime * 40.0 + vLPos.x * 30.0);
  vec3 col = gl_FragColor.rgb;
  col = mix(col, col * vec3(0.80, 0.78, 0.76), front * uLaser * 0.7);
  col = mix(col, uLaserS, grid * front * 0.6 * uLaser * flick);
  col = mix(col, uLaserS, halo * 0.5 * uLaser);
  col = mix(col, uLaserCore, core * uLaser);
  col = mix(col, uBgS, uAtmos);
  gl_FragColor.rgb = col; }`);
  };
  m.customProgramCacheKey = () => 'plinth-obj';
  return m;
}

function makePointsMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: { ...GLOBAL, uScan: U.uScan, uBand: U.uBand, uLaser: U.uLaser, uPx: { value: renderer.getPixelRatio() * (MOBILE ? 1.3 : 1.7) }, uThr: { value: MOBILE ? 0.86 : 0.74 } },
    vertexShader: /* glsl */`
uniform float uScan, uBand, uLaser, uTime, uPx, uThr; varying float vA;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float d = wp.y - uScan;
  float f = step(-0.01, d) * (1.0 - smoothstep(0.0, uBand * 1.5, d));
  float h = fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453);
  vA = f * uLaser * step(uThr, h) * (0.55 + 0.45 * sin(uTime * 24.0 + h * 80.0));
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  gl_Position.z -= 0.004 * gl_Position.w;
  gl_PointSize = vA > 0.02 ? uPx * (0.55 + h * 0.7) : 0.0;
}`,
    fragmentShader: /* glsl */`
uniform vec3 uLaserS; varying float vA;
void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c); if (r > 0.5) discard;
  gl_FragColor = vec4(mix(uLaserS, vec3(1.0, 0.9, 0.82), (1.0 - smoothstep(0.0, 0.35, r)) * 0.5), vA * (1.0 - smoothstep(0.2, 0.5, r))); }`,
    transparent: true, depthWrite: false,
  });
}

const sheetGeo = new THREE.PlaneGeometry(1, 1);
function makeSheet(U) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...GLOBAL, uLaser: U.uLaser },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
uniform vec3 uLaserS, uLaserCore; uniform float uLaser; varying vec2 vUv;
void main(){
  float y = abs(vUv.y - 0.5) * 2.0;
  float ends = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
  float core = 1.0 - smoothstep(0.05, 0.13, y);
  float halo = exp(-y * 4.0) * 0.45;
  float a = (core + halo) * ends * uLaser;
  gl_FragColor = vec4(mix(uLaserS, uLaserCore, core * 0.5), a);
}`,
    transparent: true, depthWrite: false,
  });
  const m = new THREE.Mesh(sheetGeo, mat); m.renderOrder = 5; m.visible = false; m.frustumCulled = false;
  return m;
}

/* ---------------- wordmark: chisel-cut letters ---------------- */
let wordmark = null;
async function buildWordmark() {
  try { await document.fonts.load('400 200px "Instrument Serif"'); } catch (e) { /* fallback serif */ }
  const W = MOBILE ? 2048 : 3072, H = Math.round(W * 0.38);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  let fs = H * 0.9; ctx.font = `400 ${fs}px "Instrument Serif", Georgia, serif`;
  const mw = ctx.measureText('plinth').width; fs *= (W * 0.94) / mw; fs = Math.min(fs, H * 1.0);
  ctx.font = `400 ${fs}px "Instrument Serif", Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const draw = (c) => { c.fillStyle = '#fff'; c.font = ctx.font; c.textAlign = 'center'; c.fillText('plinth', W / 2, H * 0.72); };
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); draw(ctx);
  const sharp = ctx.getImageData(0, 0, W, H).data;
  const cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = H; const c2 = cv2.getContext('2d');
  c2.fillStyle = '#000'; c2.fillRect(0, 0, W, H); c2.filter = `blur(${Math.round(W / 420)}px)`; draw(c2);
  const blur = c2.getImageData(0, 0, W, H).data;
  const out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { out[i * 4] = sharp[i * 4]; out[i * 4 + 1] = blur[i * 4]; out[i * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); tex.flipY = true; tex.needsUpdate = true;
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 8;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: tex }, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) }, uBgS: GLOBAL.uBgS, uVis: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
uniform sampler2D uTex; uniform vec2 uTexel; uniform vec3 uBgS; uniform float uVis; varying vec2 vUv;
void main(){
  float a = texture2D(uTex, vUv).r;
  if (a < 0.5 || uVis < 0.01) discard;
  vec2 e = uTexel * 2.0;
  float hx = texture2D(uTex, vUv + vec2(e.x, 0.0)).g - texture2D(uTex, vUv - vec2(e.x, 0.0)).g;
  float hy = texture2D(uTex, vUv + vec2(0.0, e.y)).g - texture2D(uTex, vUv - vec2(0.0, e.y)).g;
  float depth = texture2D(uTex, vUv).g;
  // engraved: surface height = -depth; light from upper left
  vec3 n = normalize(vec3(hx * 16.0, hy * 16.0, 1.0));
  vec3 L = normalize(vec3(-0.55, 0.62, 0.56));
  float lit = dot(n, L) - L.z;
  vec3 floorC = uBgS * vec3(0.93, 0.925, 0.915);
  vec3 col = floorC * (1.0 + lit * 0.42) - vec3(0.02) * smoothstep(0.6, 1.0, depth);
  col = mix(uBgS, col, uVis);
  gl_FragColor = vec4(col, 1.0);
}`,
  });
  const aspect = W / H;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(aspect, 1), mat);
  mesh.renderOrder = 0;
  scene.add(mesh); wordmark = mesh; layout();
}

/* ---------------- items ---------------- */
const items = [];
const raycaster = new THREE.Raycaster();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const rng = (() => { let s = 20141; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

const plinthMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.95 });
const plinthU = { uAtmos: { value: 1 } };
plinthMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, GLOBAL, plinthU);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAtmos; uniform vec3 uBgS; varying vec3 vLP;')
    .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(0.9, 1.0, smoothstep(-0.6, 0.0, vLP.y));')
    .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * 0.93, 0.35);\n#include <opaque_fragment>')
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, uBgS, max(uAtmos, 1.0 - smoothstep(-0.98, -0.42, vLP.y)));');
};
plinthMat.customProgramCacheKey = () => 'plinth-base';
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(60,45,30,.55)'); g.addColorStop(0.45, 'rgba(60,45,30,.22)'); g.addColorStop(1, 'rgba(60,45,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const plinthGroup = new THREE.Group(); scene.add(plinthGroup);
const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, -0.5, 0);

function addItem(data, gltf, idx) {
  const U = {
    uClay: { value: new THREE.Color('#ddd5c8') }, uScan: { value: 99 }, uBand: { value: 0.3 }, uFade: { value: 1 }, uLaser: { value: 0 },
    uAtmos: { value: 0 }, uRim: { value: 0.2 }, uLineW: { value: 0.012 }, uAOk: { value: 1.0 },
  };
  const root = new THREE.Group();
  const inner = gltf.scene; root.add(inner);
  const meshes = [];
  const points = new THREE.Group(); points.visible = false;
  const pmat = makePointsMaterial(U);
  inner.traverse((o) => {
    if (!o.isMesh) return;
    const map = o.material.map; if (map) { map.anisotropy = 4; map.colorSpace = THREE.SRGBColorSpace; }
    o.material.dispose(); o.material = makeObjectMaterial(map, U);
    if (!o.geometry.attributes._ao) o.geometry.setAttribute('_ao', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count).fill(1), 1));
    o.geometry.computeBoundingSphere(); o.userData.item = null; meshes.push(o);
    const p = new THREE.Points(o.geometry, pmat); p.matrixAutoUpdate = false; o.updateMatrix(); p.matrix.copy(o.matrix); points.add(p);
  });
  inner.add(points);
  const box = new THREE.Box3().setFromObject(inner);
  const ext = box.getSize(new THREE.Vector3());
  const sheet = makeSheet(U); scene.add(sheet);
  const it = {
    data, idx, root, inner, meshes, points, sheet, U, box, ext, maxExt: Math.max(ext.x, ext.y, ext.z),
    pos: new THREE.Vector3(0, 0, -4), vel: new THREE.Vector3(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rng() * 6, rng() * 6, rng() * 6)),
    w: new THREE.Vector3((rng() - 0.5) * 0.35, (rng() - 0.5) * 0.35, (rng() - 0.5) * 0.25), spawn: 0,
    home: new THREE.Vector3(), homeS: null, phase: [rng() * 6.28, rng() * 6.28, rng() * 6.28], freq: [0.05 + rng() * 0.06, 0.04 + rng() * 0.06, 0.05 + rng() * 0.05],
    state: 'idle', t: 0, scanned: false, plinth: null, label: null, scale: 1, curScale: 0, k: 0,
  };
  meshes.forEach((m) => (m.userData.item = it));
  root.position.copy(it.pos); root.scale.setScalar(0.001);
  scene.add(root); items.push(it);
  // plinth + label
  const pl = new THREE.Mesh(boxGeo, plinthMat); pl.userData.h = 1.25 + rng() * 0.35; plinthGroup.add(pl);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }));
  sh.rotation.x = -Math.PI / 2; plinthGroup.add(sh);
  it.plinth = pl; it.shadow = sh;
  const lab = document.createElement('div'); lab.className = 'lab';
  lab.innerHTML = `<div class="no">${String(data.n).padStart(2, '0')}</div><div class="t">${data.title}</div><div class="c">${data.culture}${data.date ? ', ' + data.date : ''}</div>`;
  lab.addEventListener('click', () => openItem(it));
  $('#labels').appendChild(lab); it.label = lab;
  layout();
  if (!STATS.firstVisible) requestAnimationFrame(() => requestAnimationFrame(() => { STATS.firstVisible = Math.round(performance.now() - T0); }));
  return it;
}

/* ---------------- layout: homes, plinth grid, camera rig ---------------- */
const VIEW = { w: 1, h: 1, aspect: 1, D: 18, viewW0: 14, viewH0: 9, G: 1 };
const ARCH = { z: -16, cols: 6, sx: 2.5, sy: 3.9, D: 17, rows: 1, camY0: 0, extra: 0, span: 0, worldPerPx: 0.01 };
const homeSlots = [];

function genSlots(n) {
  // best-candidate sampling in normalised screen space (x,y in [-1,1]) + depth layer
  homeSlots.length = 0;
  const r2 = (() => { let s = 77; return () => (s = (s * 48271) % 2147483647) / 2147483647; })();
  for (let i = 0; i < n; i++) {
    let best = null, bestD = -1;
    for (let c = 0; c < 40; c++) {
      const z = -6.5 + r2() * 10.5; // depth relative to wordmark plane
      const x = (r2() * 2 - 1) * (z > 1 ? 1.12 : 1.0), y = (r2() * 2 - 1) * 0.98;
      const front = z > -2.2;
      const ell = (x / 0.62) ** 2 + (y / (MOBILE ? 0.14 : 0.24)) ** 2;
      if (front && ell < 0.85) continue; // keep the wordmark readable
      if (Math.abs(y) > 0.86 && Math.abs(x) < 0.5 && z > 0) continue; // keep bar/footer calm
      let dmin = 9;
      for (const s of homeSlots) { const dx = (s.x - x) * VIEW.aspect, dy = s.y - y; dmin = Math.min(dmin, Math.hypot(dx, dy) + Math.abs(s.z - z) * 0.03); }
      const score = dmin - (MOBILE ? 0 : 0.09 * Math.max(0, Math.sqrt(ell) - 1.5)); // hug the word, thin out towards the edges
      if (score > bestD) { bestD = score; best = { x, y, z }; }
    }
    homeSlots.push(best);
  }
}

function layout() {
  VIEW.w = innerWidth; VIEW.h = innerHeight; VIEW.aspect = VIEW.w / VIEW.h;
  renderer.setSize(VIEW.w, VIEW.h, false);
  camera.aspect = VIEW.aspect;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  VIEW.D = Math.max(18, (MOBILE ? 7.2 : 14) / (2 * t * VIEW.aspect));
  VIEW.viewH0 = 2 * VIEW.D * t; VIEW.viewW0 = VIEW.viewH0 * VIEW.aspect;
  VIEW.G = MOBILE ? Math.max(1.25, VIEW.viewW0 / 7.2 * 1.3) : THREE.MathUtils.clamp(VIEW.viewW0 / 14.5, 0.75, 1.25);
  camera.updateProjectionMatrix();
  if (homeSlots.length !== LIST.length) genSlots(LIST.length);
  items.forEach((it) => {
    const s = homeSlots[it.idx];
    const depth = VIEW.D - s.z; // distance from camera
    it.home.set(s.x * depth * t * VIEW.aspect * 0.98, s.y * depth * t * 0.96, s.z);
    it.scale = (it.data.size * VIEW.G * 1.0) / it.maxExt;
  });
  if (wordmark) {
    const ww = VIEW.viewW0 * (MOBILE ? 0.9 : 0.6);
    wordmark.scale.set(ww / wordmark.geometry.parameters.width, ww / wordmark.geometry.parameters.width, 1);
    wordmark.position.set(0, -ww * 0.02, 0);
  }
  // archive grid
  ARCH.cols = MOBILE ? 2 : (VIEW.aspect > 1.5 ? 6 : 5);
  ARCH.sx = MOBILE ? 2.3 : 2.55; ARCH.sy = MOBILE ? 3.6 : 3.8;
  ARCH.rows = Math.ceil(LIST.length / ARCH.cols);
  const gridW = (ARCH.cols - 1) * ARCH.sx + 2.0;
  ARCH.D = Math.max(MOBILE ? 9 : 12, gridW / 0.84 / (2 * t * VIEW.aspect));
  const archViewH = 2 * ARCH.D * t;
  items.forEach((it) => {
    const i = it.idx, r = Math.floor(i / ARCH.cols), c = i % ARCH.cols;
    const inRow = Math.min(ARCH.cols, LIST.length - r * ARCH.cols);
    const x = (c - (inRow - 1) / 2) * ARCH.sx, y = -r * ARCH.sy;
    it.archScale = (1.55 * (0.62 + 0.38 * Math.min(1.6, it.data.size) / 1.6)) / it.maxExt * (MOBILE ? 0.95 : 1);
    const bottom = -it.box.min.y; // local units below center
    it.arch = new THREE.Vector3(x, y + bottom * it.archScale, ARCH.z);
    const pw = Math.max(0.9, Math.min(1.5, Math.max(it.ext.x, it.ext.z) * it.archScale + 0.35));
    it.plinth.scale.set(pw, it.plinth.userData.h, pw * 0.9); it.plinth.position.set(x, y, ARCH.z);
    it.shadow.scale.set(pw * 0.95, pw * 0.85, 1); it.shadow.position.set(x, y + 0.002, ARCH.z);
    it.labelAnchor = new THREE.Vector3(x, y - 0.22, ARCH.z + pw * 0.45);
  });
  ARCH.span = Math.max(0, (ARCH.rows - 1) * ARCH.sy);
  const worldPerPx = archViewH / VIEW.h;
  const archPx = ARCH.span / worldPerPx;
  ARCH.extra = archViewH * (MOBILE ? 0.2 : 0.17);
  $('.archive').style.height = `${Math.round(archPx + ARCH.extra / worldPerPx + VIEW.h)}px`;
  ARCH.worldPerPx = worldPerPx;
}

/* ---------------- interaction ---------------- */
const pointer = { ndc: new THREE.Vector2(9, 9), active: false, moved: 0, x: 0, y: 0 };
let hovered = null, focused = null, scrollY = 0, s0 = 0, archT = 0;
const scannedSet = new Set();

function pick(ndc) {
  raycaster.setFromCamera(ndc, camera);
  const cands = [];
  for (const it of items) {
    if (it.curScale < 0.05) continue;
    const c = it.root.position, r = it.maxExt * 0.5 * it.curScale * 1.05;
    const d = raycaster.ray.distanceSqToPoint(c);
    if (d < r * r) cands.push(it);
  }
  if (!cands.length) return null;
  const hits = raycaster.intersectObjects(cands.flatMap((it) => it.meshes), false);
  return hits.length ? hits[0].object.userData.item : null;
}

function startScan(it) {
  if (!it) return;
  if (it.state === 'sweep') return;
  if (it.state === 'hold') { it.t = 0; return; }
  if (it.state === 'fade') { it.state = 'hold'; it.t = 0; it.U.uFade.value = 1; return; }
  it.state = 'sweep'; it.t = 0; it.U.uFade.value = 1; it.points.visible = true; it.sheet.visible = true;
  if (!it.scanned) {
    it.scanned = true; scannedSet.add(it.data.slug); STATS.scanned = scannedSet.size;
    const b = $('#cnt'); b.textContent = String(scannedSet.size).padStart(3, '0'); b.classList.add('tick'); setTimeout(() => b.classList.remove('tick'), 900);
    it.label.classList.add('scanned');
    const li = document.querySelector(`[data-n="${it.data.n}"]`); if (li) li.classList.add('s');
  }
}

canvas.addEventListener('pointermove', (e) => {
  pointer.ndc.set((e.clientX / VIEW.w) * 2 - 1, -(e.clientY / VIEW.h) * 2 + 1); pointer.active = e.pointerType === 'mouse'; pointer.moved = 1;
});
canvas.addEventListener('pointerleave', () => { pointer.active = false; pointer.ndc.set(9, 9); });
let downAt = null;
canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY, performance.now()]; });
canvas.addEventListener('pointerup', (e) => {
  if (!downAt) return; const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]); downAt = null;
  if (moved > 8) return;
  const ndc = new THREE.Vector2((e.clientX / VIEW.w) * 2 - 1, -(e.clientY / VIEW.h) * 2 + 1);
  const it = pick(ndc);
  const touchLike = e.pointerType !== 'mouse' || REDUCED;
  if (!it) { if (focused) closeItem(); return; }
  if (focused === it) return;
  if (touchLike && !focused && it.state === 'idle') { startScan(it); return; } // first tap scans, second opens
  openItem(it);
});

function openItem(it) {
  if (focused && focused !== it) focused.focus = false;
  focused = it; it.focus = true; it.focusT = 0;
  if (it.state === 'idle' || it.state === 'fade') startScan(it);
  const d = it.data;
  $('#cardNo').textContent = `No. ${String(d.n).padStart(2, '0')} — ${d.scanId}`;
  $('#cardTitle').textContent = d.title;
  $('#cardCult').textContent = [d.culture, d.date].filter(Boolean).join(', ');
  const rows = [['Material', d.material], ['Holding', d.museum], d.acc ? ['Inv. no.', d.acc] : null, ['Mesh', `${d.tris.toLocaleString('en-US')} tris · from ${d.srcTris.toLocaleString('en-US')}`], ['Resolution', `${d.res.toFixed(2)} mm point spacing`], ['Licence', 'CC0 1.0 · public domain']].filter(Boolean);
  $('#cardDl').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  $('#cardSrc').href = d.source; $('#cardSrc').textContent = `Source scan by ${d.user} ↗`;
  const card = $('#card'); card.hidden = false; requestAnimationFrame(() => card.classList.add('show'));
  document.body.classList.add('focus');
}
function closeItem() {
  if (!focused) return; focused.focus = false; focused.t = 0; focused = null;
  const card = $('#card'); card.classList.remove('show'); setTimeout(() => { if (!focused) card.hidden = true; }, 450);
  document.body.classList.remove('focus');
}
$('#cardX').addEventListener('click', closeItem);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (drawerOpen) toggleDrawer(false); else closeItem(); } });

/* menu + collection index */
let drawerOpen = false;
function toggleDrawer(v) {
  drawerOpen = v; const d = $('#drawer'); $('#menuBtn').setAttribute('aria-expanded', String(v));
  if (v) { d.hidden = false; requestAnimationFrame(() => d.classList.add('open')); } else { d.classList.remove('open'); setTimeout(() => { if (!drawerOpen) d.hidden = true; }, 600); }
  document.body.classList.toggle('drawer-open', v);
}
$('#menuBtn').addEventListener('click', () => toggleDrawer(!drawerOpen));
$('#colCount').textContent = `— ${COLLECTION.length} objects`;
$('#tot').textContent = String(LIST.length).padStart(3, '0');
$('#colList').innerHTML = COLLECTION.map((d) => `<li><span class="n" data-n="${d.n}">${String(d.n).padStart(2, '0')}</span><div><button data-slug="${d.slug}">${d.title}</button><small>${d.culture}${d.date ? ', ' + d.date : ''} · ${d.museum}</small></div><a href="${d.source}" target="_blank" rel="noopener" title="Scan by ${d.user}, CC0 1.0">${d.user} · CC0 ↗</a></li>`).join('');
$('#colList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-slug]'); if (!b) return;
  const it = items.find((x) => x.data.slug === b.dataset.slug); toggleDrawer(false); if (it) setTimeout(() => openItem(it), 250);
});
document.querySelectorAll('.dlink[data-go]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault(); toggleDrawer(false); closeItem();
  const y = a.dataset.go === 'archive' ? archiveStart() : 0; scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
}));
$('.mark').addEventListener('click', (e) => { e.preventDefault(); closeItem(); scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); });
const archiveStart = () => $('.hero').offsetHeight + $('.transit').offsetHeight;

addEventListener('resize', () => layout());
addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });

/* ---------------- loading (progressive) ---------------- */
async function loadAll() {
  let next = 0; const conc = MOBILE ? 2 : 3;
  const prog = $('#prog');
  const worker = async () => {
    while (next < LIST.length) {
      const idx = next++; const data = LIST[idx];
      try {
        const gltf = await loader.loadAsync(`models/${data.slug}.glb`);
        addItem(data, gltf, idx);
      } catch (e) { STATS.errors++; console.warn('model failed', data.slug, e); }
      STATS.loaded++; prog.style.width = `${(STATS.loaded / LIST.length) * 100}%`;
    }
  };
  await Promise.all(Array.from({ length: conc }, worker));
  STATS.allLoaded = Math.round(performance.now() - T0);
  $('.progress').classList.add('done');
}

/* ---------------- frame loop ---------------- */
const clock = new THREE.Clock();
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tq = new THREE.Quaternion(), qRest = new THREE.Quaternion(), eul = new THREE.Euler();
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), camDir = new THREE.Vector3(), camRight = new THREE.Vector3();
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
let lastPick = 0, inArchive = false;

function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 30);
  const time = clock.elapsedTime; GLOBAL.uTime.value = time;

  // scroll → rig
  const heroH = $('.hero').offsetHeight, trH = $('.transit').offsetHeight;
  s0 = clamp01(scrollY / (heroH + trH * 0.85));
  const se = ease(s0);
  archT = Math.max(0, scrollY - (heroH + trH));
  const camYArch = Math.max(-ARCH.span - ARCH.extra, -archT * ARCH.worldPerPx) - (MOBILE ? 1.5 : 0.35);
  const heroCam = tmp.set(0, 0, VIEW.D), archCam = tmp2.set(0, camYArch + 0.9, ARCH.z + ARCH.D);
  camPos.lerpVectors(heroCam, archCam, se);
  // pass "through" the swarm: push forward a little more mid-way
  camPos.z -= Math.sin(se * Math.PI) * 4.0;
  camLook.set(0, THREE.MathUtils.lerp(0, camYArch + 0.35, se), THREE.MathUtils.lerp(0, ARCH.z, se));
  if (!REDUCED && !MOBILE && pointer.active) { camPos.x += pointer.ndc.x * 0.25 * (1 - se); camPos.y += pointer.ndc.y * 0.18 * (1 - se); }
  camera.position.copy(camPos); camera.lookAt(camLook); camera.updateMatrixWorld();
  camera.getWorldDirection(camDir); camRight.crossVectors(camDir, camera.up).normalize();
  const nowArchive = s0 > 0.92;
  if (nowArchive !== inArchive) { inArchive = nowArchive; document.body.classList.toggle('in-archive', inArchive); }
  const deep = archT > VIEW.h * 0.18; if (deep !== frame.deep) { frame.deep = deep; document.body.classList.toggle('arch-deep', deep); }
  const end = s0 > 0.95 && archT >= (ARCH.span + ARCH.extra * 0.8) / ARCH.worldPerPx; if (end !== frame.end) { frame.end = end; document.body.classList.toggle('arch-end', end); }

  if (wordmark) {
    const v = clamp01(1 - s0 * 2.2);
    wordmark.material.uniforms.uVis.value = Math.min(v, clamp01(time * 1.2)) * (focused ? 0.45 : 1);
    wordmark.visible = v > 0.001;
  }
  plinthU.uAtmos.value = 1 - clamp01((s0 - 0.45) / 0.45);

  // pointer ray for cursor push
  let rayOK = false;
  if (pointer.active && !REDUCED) { raycaster.setFromCamera(pointer.ndc, camera); rayOK = true; }
  const ray = raycaster.ray;

  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  for (const it of items) {
    it.spawn = Math.min(1, it.spawn + dt / (REDUCED ? 0.01 : 1.4));
    const sp = 1 - Math.pow(1 - it.spawn, 3);
    // per-object staggered transition (nearest to camera leave first)
    const delay = THREE.MathUtils.clamp(0.08 + (1 - (it.home.z + 6.5) / 10.5) * 0.35 + (it.idx % 5) * 0.012, 0, 0.5);
    const k = it.focus ? it.k : ease(clamp01((s0 - delay) / 0.42));
    it.k = k;
    // targets
    const drift = REDUCED ? 0 : 1;
    const hx = it.home.x + Math.sin(time * it.freq[0] * 6.28 + it.phase[0]) * 0.35 * drift;
    const hy = it.home.y + Math.sin(time * it.freq[1] * 6.28 + it.phase[1]) * 0.3 * drift + Math.sin(s0 * 3.1 + it.phase[2]) * s0 * 1.2;
    const hz = it.home.z + Math.sin(time * it.freq[2] * 6.28 + it.phase[2]) * 0.4 * drift;
    tmp.set(hx, hy, hz).lerp(it.arch, k);
    let targetScale = THREE.MathUtils.lerp(it.scale, it.archScale, k);
    if (it.focus) {
      it.focusT = Math.min(1, it.focusT + dt / 0.9);
      const fd = MOBILE ? 7.5 : 8.5;
      tmp.copy(camera.position).addScaledVector(camDir, fd).addScaledVector(camRight, MOBILE ? 0 : -1.25).addScaledVector(camera.up, MOBILE ? 1.0 : 0);
      const fh = 2 * fd * t * (MOBILE ? 0.42 : 0.62);
      targetScale = Math.min(fh / it.ext.y, (MOBILE ? 2 * fd * t * VIEW.aspect * 0.8 : 4.6) / Math.max(it.ext.x, it.ext.z));
    }
    const stiff = it.focus ? 14 : THREE.MathUtils.lerp(2.0, 10, k);
    const F = tmp2.subVectors(tmp, it.pos).multiplyScalar(stiff);
    if (!it.focus && k < 0.5) {
      const ri = it.maxExt * 0.5 * it.curScale * 0.85;
      for (const o of items) {
        if (o === it || o.focus) continue;
        const rj = o.maxExt * 0.5 * o.curScale * 0.85;
        const dx = it.pos.x - o.pos.x, dy = it.pos.y - o.pos.y, dz = it.pos.z - o.pos.z; const L = Math.hypot(dx, dy, dz) + 1e-4;
        const m = ri + rj;
        if (L < m) { const f = ((m - L) / L) * 6 * (1 - k * 2); F.x += dx * f; F.y += dy * f; F.z += dz * f; }
      }
      if (rayOK && it !== hovered) {
        const c = ray.closestPointToPoint(it.pos, tmp);
        const dx = it.pos.x - c.x, dy = it.pos.y - c.y, dz = it.pos.z - c.z; const L = Math.hypot(dx, dy, dz) + 1e-4;
        const R = 1.2 + it.maxExt * 0.5 * it.curScale;
        if (L < R) { const f = ((R - L) / R) * 15 / L * (1 - k); F.x += dx * f; F.y += dy * f; F.z += dz * f * 0.5; it.w.x += dy * 0.02; it.w.y -= dx * 0.02; }
      }
    }
    it.vel.addScaledVector(F, dt); it.vel.multiplyScalar(Math.exp(-(it.focus ? 7 : 3.4) * dt));
    if (it.spawn < 1 && !REDUCED) it.pos.addScaledVector(it.vel, dt); else it.pos.addScaledVector(it.vel, dt);
    if (REDUCED && !it.focus) it.pos.copy(tmp.set(hx, hy, hz).lerp(it.arch, k));
    // rotation
    if (!REDUCED) { tq.setFromEuler(eul.set(it.w.x * dt, it.w.y * dt, it.w.z * dt)); it.q.multiply(tq).normalize(); it.w.multiplyScalar(Math.exp(-0.02 * dt)); const wl = it.w.length(); if (wl > 0.6) it.w.multiplyScalar(0.6 / wl); if (wl < 0.12) it.w.multiplyScalar(1.01); }
    const yaw = it.focus ? time * 0.35 + it.idx : Math.sin(time * 0.25 + it.idx) * 0.25;
    qRest.setFromEuler(eul.set(0, yaw, 0));
    const restK = it.focus ? Math.min(1, it.focusT * 1.4) : k;
    tq.copy(it.q).slerp(qRest, restK);
    if (it.focus) { it.q.slerp(qRest, Math.min(1, dt * 3)); }
    it.root.quaternion.copy(tq);
    it.curScale += (targetScale * sp - it.curScale) * Math.min(1, dt * (it.focus ? 5 : 3.2));
    it.root.scale.setScalar(Math.max(0.0001, it.curScale));
    it.root.position.copy(it.pos);
    // atmosphere: depth haze + focus dimming
    const dist = it.pos.distanceTo(camera.position);
    let atm = THREE.MathUtils.smoothstep(dist, VIEW.D + 3, VIEW.D + 16) * 0.55 * (1 - k);
    if (focused && !it.focus) atm = Math.max(atm, 0.62);
    if (!it.focus && s0 > 0.3 && s0 < 0.9) atm *= 1; // keep
    it.U.uAtmos.value += (atm - it.U.uAtmos.value) * Math.min(1, dt * 4);
    it.shadow.material.opacity = 0.9 * clamp01((k - 0.7) / 0.3);
    updateScan(it, dt);
  }

  // hover → scan (desktop)
  if (!MOBILE && !REDUCED && pointer.active && pointer.moved && performance.now() - lastPick > 60) {
    lastPick = performance.now(); pointer.moved = 0;
    const h = pick(pointer.ndc);
    if (h !== hovered) { hovered = h; document.body.classList.toggle('hover-obj', !!h); if (h) startScan(h); }
  }

  // labels
  const showLabels = s0 > 0.9 && !focused;
  for (const it of items) {
    if (!it.labelAnchor) continue;
    tmp.copy(it.labelAnchor).project(camera);
    const on = showLabels && tmp.z < 1 && Math.abs(tmp.x) < 1.1 && tmp.y > -0.8 && tmp.y < 0.9;
    if (on) it.label.style.transform = `translate(${((tmp.x + 1) / 2) * VIEW.w}px, ${((1 - tmp.y) / 2) * VIEW.h}px)`;
    if (on !== it.labelOn) { it.labelOn = on; it.label.classList.toggle('on', on); }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function updateScan(it, dt) {
  const U = it.U; const R = it.ext.y * 0.5 * it.curScale; const cy = it.pos.y;
  U.uLineW.value = Math.max(0.008, R * 0.017); U.uBand.value = Math.max(0.12, R * 0.32);
  it.t += dt;
  if (it.state === 'sweep') {
    const dur = 1.35 + R * 0.35; const p = clamp01(it.t / dur);
    const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    U.uScan.value = cy + R * 1.08 - e * (R * 2.16 + U.uBand.value * 1.2);
    U.uLaser.value = Math.min(1, it.t * 6) * (1 - THREE.MathUtils.smoothstep(p, 0.9, 1));
    if (p >= 1) { it.state = 'hold'; it.t = 0; }
  } else if (it.state === 'hold') {
    U.uScan.value = cy - R * 3 - 10; U.uLaser.value = 0;
    if (!it.focus && it.t > (REDUCED ? 6 : 4.2)) { it.state = 'fade'; it.t = 0; }
  } else if (it.state === 'fade') {
    U.uScan.value = cy - R * 3 - 10; U.uFade.value = 1 - clamp01(it.t / 2.4);
    if (it.t > 2.4) { it.state = 'idle'; U.uScan.value = 99; U.uFade.value = 1; }
  } else { U.uScan.value = cy + R * 3 + 50; U.uLaser.value = 0; }
  const active = it.state === 'sweep';
  it.points.visible = active; it.sheet.visible = active && U.uLaser.value > 0.01;
  if (it.sheet.visible) {
    it.sheet.position.set(it.pos.x, U.uScan.value, it.pos.z).addScaledVector(camDir, -R * 0.9);
    it.sheet.quaternion.copy(camera.quaternion);
    const wpx = Math.max(it.ext.x, it.ext.z) * it.curScale * 1.5;
    it.sheet.scale.set(wpx, Math.max(0.05, R * 0.16), 1);
  }
}

// read-only probe used by automated checks
STATS.screen = () => items.map((it) => { const v = it.root.position.clone().project(camera); return { slug: it.data.slug, x: ((v.x + 1) / 2) * VIEW.w, y: ((1 - v.y) / 2) * VIEW.h, r: (it.maxExt * it.curScale * 0.5) / (camera.position.distanceTo(it.root.position) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * VIEW.h * 0.5, state: it.state, z: it.root.position.z }; });
STATS.archiveStart = () => archiveStart();

layout();
buildWordmark();
loadAll();
requestAnimationFrame(frame);
