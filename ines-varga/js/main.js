import * as THREE from 'three';
import { PROJECTS } from './data.js';

const $ = (s) => document.querySelector(s);
const N = PROJECTS.length;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isMob = () => innerWidth <= 760;
const body = document.body;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

let active = 0;
let mode = 'strip'; // strip | reel
let glOK = true;

/* ------------------------------------------------------------------ list */
const list = $('#list');
const titles = PROJECTS.map((p, i) => {
  const b = document.createElement('button');
  b.className = 't';
  b.type = 'button';
  b.innerHTML = `<span class="n">${String(i + 1).padStart(2, '0')}</span><span class="w">${p.title}</span><span class="y">’${String(p.year).slice(2)}</span>`;
  b.setAttribute('aria-label', `${p.title}, ${p.kind}, ${p.year}`);
  b.addEventListener('click', (e) => { e.stopPropagation(); if (i !== active) setActive(i, i > active ? 1 : -1); openReel(i); });
  list.appendChild(b);
  return b;
});
const front = $('#listFront');
const fronts = titles.map((t) => { const c = t.cloneNode(true); c.tabIndex = -1; c.addEventListener('click', (e) => { e.stopPropagation(); openReel(active); }); front.appendChild(c); return c; });
function fitReelTitle() {
  const h = $('#rTitle');
  h.style.fontSize = '100px';
  const w = h.scrollWidth;
  h.style.fontSize = Math.min(150, (100 * innerWidth * (isMob() ? 0.9 : 0.84)) / w).toFixed(1) + 'px';
}
function fitList() {
  list.style.fontSize = '100px';
  const ws = titles.map((t) => t.querySelector('.w').getBoundingClientRect().width);
  const r = list.getBoundingClientRect();
  const mob = isMob();
  const availW = r.width * (mob ? 0.94 : 0.84);
  const fs = Math.min((100 * availW) / Math.max(...ws), (r.height / N) / (mob ? 0.9 : 0.86));
  list.style.fontSize = front.style.fontSize = fs.toFixed(2) + 'px';
  fitReelTitle();
}

/* ------------------------------------------------------------------ colours + meta */
const fmtTC = (f) => {
  f = Math.max(0, Math.floor(f));
  const ff = f % 24, s = Math.floor(f / 24) % 60, m = Math.floor(f / 1440) % 60, h = Math.floor(f / 86400);
  return [h, m, s, ff].map((x) => String(x).padStart(2, '0')).join(':');
};
const tcBase = PROJECTS.map((_, i) => (i * 11 + 3) * 1440 + (i * 377) % 1440);
function applyProject(i) {
  const p = PROJECTS[i];
  const st = document.documentElement.style;
  st.setProperty('--bg', p.tint);
  st.setProperty('--bg2', p.tint2);
  st.setProperty('--ink', p.ink);
  st.setProperty('--deep', p.deep);
  st.setProperty('--glow', p.glow);
  $('meta[name=theme-color]').setAttribute('content', p.tint);
  titles.forEach((t, k) => { t.classList.toggle('on', k === i); t.setAttribute('aria-current', k === i ? 'true' : 'false'); fronts[k].classList.toggle('on', k === i); });
  $('#meta').textContent = `${p.kind} · dir. ${p.director} · ${p.loc}`;
  $('#reelNo').textContent = `· Reel ${String(i + 1).padStart(2, '0')}/${String(N).padStart(2, '0')}`;
  $('#rKind').textContent = `${String(i + 1).padStart(2, '0')} — ${p.kind} — ${p.year}`;
  $('#rTitle').textContent = p.title;
  fitReelTitle();
  $('#rLog').textContent = p.logline;
  $('#rCred').innerHTML = [['Director', p.director], ['Format', p.fmt], ['Camera', p.camera], ['Lenses', p.lenses], ['Stock / grade', p.stock], ['Location', p.loc]]
    .map(([k, v]) => `<div><span>${k}</span><span>${v}</span></div>`).join('');
  $('#nextBtn').textContent = `Next reel — ${PROJECTS[(i + 1) % N].title} →`;
  $('.still').src = `img/${p.stills[0]}.webp`;
}

/* ------------------------------------------------------------------ grain */
(() => {
  const c = document.createElement('canvas'); c.width = c.height = 192;
  const g = c.getContext('2d'); const d = g.createImageData(192, 192);
  for (let i = 0; i < d.data.length; i += 4) { const v = (Math.random() * 255) | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  const el = $('#grain');
  el.style.backgroundImage = `url(${c.toDataURL()})`;
  if (!reduce) setInterval(() => { el.style.transform = `translate(${(Math.random() * 20 - 10).toFixed(1)}%,${(Math.random() * 20 - 10).toFixed(1)}%)`; }, 70);
})();

/* ------------------------------------------------------------------ three */
const canvas = $('#gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { glOK = false; }
if (!glOK || !renderer.capabilities.isWebGL2) { glOK = false; body.classList.add('nogl'); }

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 0, 17);

/* textures: thumbs first, then full size, active project first */
const loader = new THREE.TextureLoader();
const blank = new THREE.DataTexture(new Uint8Array([20, 16, 14, 255]), 1, 1); blank.needsUpdate = true; blank.colorSpace = THREE.SRGBColorSpace;
const TEX = PROJECTS.map((p) => p.stills.map(() => blank));
const maxAniso = glOK ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;
const listeners = [];
function loadTex(url) {
  return new Promise((res) => loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; res(t); }, undefined, () => res(null)));
}
async function loadAll() {
  const thumbs = PROJECTS.flatMap((p, pi) => p.stills.map((s, k) => loadTex(`img/${s}-t.webp`).then((t) => { if (t && TEX[pi][k] === blank) setTex(pi, k, t); })));
  await Promise.all(thumbs.slice(0, 8));
  const order = [...Array(N).keys()].sort((a, b) => ((a - active + N) % N) - ((b - active + N) % N));
  for (const pi of order) {
    await Promise.all(PROJECTS[pi].stills.map((s, k) => loadTex(`img/${s}.webp`).then((t) => { if (t) setTex(pi, k, t); })));
  }
}
function setTex(pi, k, t) {
  const old = TEX[pi][k];
  TEX[pi][k] = t;
  listeners.forEach((fn) => fn(pi, k, old, t));
}

/* edge print (key numbers, reel marks) drawn once to a canvas */
function makeEdge() {
  const F = 16, PW = 256;
  const c = document.createElement('canvas'); c.width = F * PW; c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  for (let f = 0; f < F; f++) {
    const x = f * PW;
    g.font = '500 22px "Gate Mono", monospace';
    g.fillText(`IV 35  ${String(4120 + f).padStart(5, '0')}+${String((f * 3) % 16).padStart(2, '0')}`, x + 14, 16);
    g.font = '700 22px "Gate Mono", monospace';
    g.fillText(String(f + 1), x + 210, 16);
    g.font = '500 20px "Gate Mono", monospace';
    g.fillText(f % 4 === 0 ? `▸ R0${(f / 4) + 1}  ·  VARGA` : `${String(f * 16).padStart(4, '0')}  ·  ${'|'.repeat(1 + (f % 4))}`, x + 18, 48);
    g.fillRect(x + 196, 40, 3, 16);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}

/* ------------------------------------------------------------------ film strip */
const W = 1.72;                      // ribbon width (world)
const IMG0 = 0.19, IMG1 = 0.81;       // image band across the width
const FLINE = 0.022;                  // frame line (fraction of frame)
const FL = ((IMG1 - IMG0) * W * 2.39) / (1 - 2 * FLINE); // frame length
const SU = 560, SV = 12;

const stripGeo = new THREE.BufferGeometry();
const vcount = (SU + 1) * (SV + 1);
const sPos = new Float32Array(vcount * 3), sNor = new Float32Array(vcount * 3), sUv = new Float32Array(vcount * 2);
const sIdx = [];
for (let i = 0; i < SU; i++) for (let j = 0; j < SV; j++) {
  const a = i * (SV + 1) + j, b = a + SV + 1;
  sIdx.push(a, b, a + 1, b, b + 1, a + 1);
}
stripGeo.setIndex(sIdx);
stripGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage));
stripGeo.setAttribute('normal', new THREE.BufferAttribute(sNor, 3).setUsage(THREE.DynamicDrawUsage));
stripGeo.setAttribute('uv', new THREE.BufferAttribute(sUv, 2));

const U = {
  a0: { value: blank }, a1: { value: blank }, a2: { value: blank }, a3: { value: blank },
  b0: { value: blank }, b1: { value: blank }, b2: { value: blank }, b3: { value: blank },
  edge: { value: blank },
  uOffset: { value: 0 }, uFL: { value: FL }, uW: { value: W }, uSplice: { value: -1e4 }, uDir: { value: 1 },
  uLight: { value: new THREE.Vector3(-0.45, 0.75, 0.55) }, uTime: { value: 0 }, uSpeed: { value: 0 }, uAlpha: { value: 1 }, uFlick: { value: reduce ? 0 : 1 }, uSeedA: { value: 0 }, uSeedB: { value: 0 },
};
const stripMat = new THREE.ShaderMaterial({
  uniforms: U, side: THREE.DoubleSide, transparent: true, depthWrite: true,
  vertexShader: /* glsl */`
    varying vec2 vF; varying vec3 vN; varying vec3 vP;
    void main(){
      vF = uv;
      vN = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vP = mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D a0, a1, a2, a3, b0, b1, b2, b3, edge;
    uniform vec3 uLight;
    uniform float uOffset, uFL, uW, uSplice, uDir, uTime, uSpeed, uAlpha, uFlick, uSeedA, uSeedB;
    varying vec2 vF; varying vec3 vN; varying vec3 vP;
    const float IMG0 = ${IMG0.toFixed(3)}, IMG1 = ${IMG1.toFixed(3)}, FLN = ${FLINE.toFixed(3)};
    float sdRB(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    float hash(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
    vec3 pick4(sampler2D t0, sampler2D t1, sampler2D t2, sampler2D t3, float k, vec2 uv, vec2 gx, vec2 gy){
      if (k < 0.5) return textureGrad(t0, uv, gx, gy).rgb;
      if (k < 1.5) return textureGrad(t1, uv, gx, gy).rgb;
      if (k < 2.5) return textureGrad(t2, uv, gx, gy).rgb;
      return textureGrad(t3, uv, gx, gy).rgb;
    }
    vec3 frameImg(bool isNew, float k, vec2 uv, vec2 gx, vec2 gy){
      return isNew ? pick4(a0, a1, a2, a3, k, uv, gx, gy) : pick4(b0, b1, b2, b3, k, uv, gx, gy);
    }
    void main(){
      float s = vF.x / uFL - uOffset;
      float fi = floor(s), fx = fract(s);
      float v = vF.y;
      bool isNew = uDir > 0.0 ? (s < uSplice) : (s >= uSplice);
      float seed = isNew ? uSeedA : uSeedB;
      float tape = 1.0 - smoothstep(0.05, 0.058, abs(s - uSplice));

      // --- perforations: 8 per frame, both edges, real cut-outs
      float pitch = uFL / 8.0;
      float px = (fract(fx * 8.0) - 0.5) * pitch;
      vec2 hb = vec2(pitch * 0.24, 0.043 * uW);
      float dh = min(sdRB(vec2(px, (v - 0.088) * uW), hb, 0.018 * uW), sdRB(vec2(px, (v - 0.912) * uW), hb, 0.018 * uW));
      float aa = fwidth(dh) * 0.9 + 1e-5;
      float hole = (1.0 - smoothstep(-aa, aa, dh)) * (1.0 - tape * 0.85);
      if (hole > 0.985) discard;

      // --- base: developed print stock edge, near-black smoky acetate
      vec3 col = vec3(0.012, 0.011, 0.011);
      float alpha = 0.975;

      // --- image
      float inV = smoothstep(IMG0 - 0.002, IMG0 + 0.002, v) * (1.0 - smoothstep(IMG1 - 0.002, IMG1 + 0.002, v));
      vec2 iuv = vec2((fx - FLN) / (1.0 - 2.0 * FLN), (v - IMG0) / (IMG1 - IMG0));
      // gate weave: a hair of per-frame jitter
      float tick = floor(uTime * 24.0);
      iuv += uFlick * vec2(hash(tick + fi) - 0.5, hash(tick * 1.7 + fi) - 0.5) * vec2(0.0012, 0.002);
      float dImg = sdRB((iuv - 0.5) * vec2(2.39, 1.0), vec2(1.195, 0.5), 0.035);
      float inImg = (1.0 - smoothstep(-0.004, 0.004, dImg)) * inV;
      vec2 gx = vec2(dFdx(s) / (1.0 - 2.0 * FLN), dFdx(v) / (IMG1 - IMG0));
      vec2 gy = vec2(dFdy(s) / (1.0 - 2.0 * FLN), dFdy(v) / (IMG1 - IMG0));
      float k = mod(fi, 4.0);
      vec2 cuv = clamp(iuv, vec2(0.002), vec2(0.998));
      vec3 img = frameImg(isNew, k, cuv, gx, gy);
      float bl = clamp(abs(uSpeed) * 0.0022, 0.0, 0.05);
      if (bl > 0.002) {
        img = img * 0.4 + 0.3 * frameImg(isNew, k, clamp(cuv + vec2(bl, 0.0), 0.002, 0.998), gx, gy)
                        + 0.3 * frameImg(isNew, k, clamp(cuv - vec2(bl, 0.0), 0.002, 0.998), gx, gy);
      }
      // projector flicker + backlight: frames are lit from behind
      float flick = 1.0 + uFlick * (hash(tick * 0.37) - 0.5) * (0.045 + bl * 2.0);
      img *= 1.08 * flick;
      // occasional light-struck frame (warm leak bleeding in from one side)
      float burn = step(0.86, hash(fi * 3.1 + seed)) * (0.55 + 0.45 * hash(fi + 7.0));
      float side = hash(fi + 2.3 + seed) > 0.5 ? iuv.x : 1.0 - iuv.x;
      img += burn * vec3(1.0, 0.42, 0.12) * pow(clamp(1.0 - side * 2.2, 0.0, 1.0), 2.0) * 0.55;
      col = mix(col, img, inImg);
      alpha = mix(alpha, 1.0, inImg);

      // light spilling into the black margin around each frame
      vec3 spill = frameImg(isNew, k, vec2(0.5), vec2(0.5), vec2(0.5));
      float edgeD = max(dImg, 0.0);
      col += spill * exp(-edgeD * 26.0) * 0.22 * (1.0 - inImg) * step(0.15, v) * step(v, 0.85);

      // --- edge print between perforations and picture
      float eb0 = smoothstep(0.128, 0.132, v) * (1.0 - smoothstep(0.172, 0.176, v));
      float eb1 = smoothstep(0.824, 0.828, v) * (1.0 - smoothstep(0.868, 0.872, v));
      float ex = fract(s / 16.0);
      float et = 0.0;
      if (eb0 > 0.0) et = texture2D(edge, vec2(ex, 1.0 - (v - 0.128) / 0.048 * 0.5)).a * eb0;
      if (eb1 > 0.0) et = texture2D(edge, vec2(ex, 0.5 - (v - 0.824) / 0.048 * 0.5)).a * eb1;
      col = mix(col, vec3(0.93, 0.8, 0.5), et * 0.5);

      // --- splice tape: clear, slightly milky, covering the perfs
      col = mix(col, col * 0.8 + vec3(0.16, 0.15, 0.13), tape * 0.55);

      // --- acetate: glossy specular + fresnel sheen
      vec3 Nn = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
      vec3 V = normalize(-vP);
      vec3 L1 = normalize(uLight);
      vec3 L2 = normalize(vec3(0.7, -0.2, 0.7));
      float nh1 = max(dot(Nn, normalize(L1 + V)), 0.0), nh2 = max(dot(Nn, normalize(L2 + V)), 0.0);
      float spec = pow(nh1, 220.0) * 1.3 + pow(nh1, 36.0) * 0.06 + pow(nh2, 90.0) * 0.22;
      float fres = pow(1.0 - abs(dot(Nn, V)), 4.0);
      col += vec3(1.0, 0.98, 0.95) * (spec + fres * 0.1) * (1.0 - hole);
      alpha = max(alpha, clamp(spec, 0.0, 1.0));

      // perforation edge highlight (cut edges catch light)
      col += vec3(0.5, 0.48, 0.45) * (1.0 - smoothstep(0.0, aa * 2.5, abs(dh))) * (1.0 - hole) * (0.25 + spec * 2.0 + fres);

      alpha *= (1.0 - hole) * uAlpha;
      gl_FragColor = vec4(col, alpha);
      #include <colorspace_fragment>
    }`,
});
const strip = new THREE.Mesh(stripGeo, stripMat);
strip.frustumCulled = false;
const stripRig = new THREE.Group();
stripRig.add(strip);
scene.add(stripRig);

let LEN = 1;
const ctrl = { desk: null, mob: null };
function pathPoints(mob) {
  return mob
    ? [[-6.2, -1.3, -6], [-3.4, 0.25, -1.8], [-1.3, 1.45, 1.4], [0.5, 2.5, 2.4], [2.2, 3.4, 1.2], [3.9, 4.5, -2], [6.4, 5.6, -6.5]]
    : [[-14.5, -6.4, -9], [-8.2, -3.4, -2.6], [-3.6, -1.0, 2.0], [0.4, 0.2, 3.4], [4.4, 1.35, 2.0], [9.0, 3.7, -2.8], [15.2, 6.6, -10]];
}
const curve = new THREE.CatmullRomCurve3(pathPoints(false).map((p) => new THREE.Vector3(...p)), false, 'centripetal');
const P = Array.from({ length: SU + 1 }, () => new THREE.Vector3());
const _t = new THREE.Vector3(), _b0 = new THREE.Vector3(), _n0 = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
let pathBase = pathPoints(false);
function setPath() {
  pathBase = pathPoints(isMob());
  curve.points.forEach((p, i) => p.set(...pathBase[i]));
  curve.updateArcLengths();
  LEN = curve.getLength();
  for (let i = 0; i <= SU; i++) for (let j = 0; j <= SV; j++) {
    const o = (i * (SV + 1) + j) * 2;
    sUv[o] = (i / SU) * LEN; sUv[o + 1] = j / SV;
  }
  stripGeo.attributes.uv.needsUpdate = true;
}
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
function buildStrip(time) {
  const mx = mouse.sx, my = mouse.sy;
  // bend: pull the middle control points toward the cursor
  curve.points.forEach((p, i) => {
    const b = pathBase[i];
    const w = Math.sin((i / (curve.points.length - 1)) * Math.PI);
    const wob = reduce ? 0 : Math.sin(time * 0.35 + i * 1.3) * 0.18;
    p.set(b[0] + mx * 0.5 * w, b[1] + (my * 0.9 + wob) * w, b[2] + (mx * my * 0.6 + wob * 0.5) * w);
  });
  curve.updateArcLengths();
  const pts = curve.getSpacedPoints(SU);
  for (let i = 0; i <= SU; i++) P[i].copy(pts[i]);
  const mob = isMob();
  for (let i = 0; i <= SU; i++) {
    const t = i / SU;
    _t.subVectors(P[Math.min(SU, i + 1)], P[Math.max(0, i - 1)]).normalize();
    _b0.crossVectors(Z, _t).normalize();
    _n0.crossVectors(_t, _b0);
    // twist: ends roll over, centre faces the lens
    let th = -2.7 * (1 - smooth(0.02, 0.34, t)) + 2.9 * smooth(0.66, 0.99, t);
    th += (reduce ? 0 : Math.sin(t * 7 + time * 0.45) * 0.1) + mx * 0.35 * Math.sin(t * Math.PI * 2) + (mob ? 0.1 : 0);
    const c = Math.cos(th), s = Math.sin(th);
    _b.copy(_b0).multiplyScalar(c).addScaledVector(_n0, s);
    _n.crossVectors(_t, _b);
    for (let j = 0; j <= SV; j++) {
      const v = j / SV - 0.5;
      const cup = (v * v - 0.08) * 0.16; // film cups very slightly across its width
      const o = (i * (SV + 1) + j) * 3;
      sPos[o] = P[i].x + _b.x * v * W + _n.x * cup;
      sPos[o + 1] = P[i].y + _b.y * v * W + _n.y * cup;
      sPos[o + 2] = P[i].z + _b.z * v * W + _n.z * cup;
      sNor[o] = _n.x - _b.x * v * 0.3; sNor[o + 1] = _n.y - _b.y * v * 0.3; sNor[o + 2] = _n.z - _b.z * v * 0.3;
    }
  }
  stripGeo.attributes.position.needsUpdate = true;
  stripGeo.attributes.normal.needsUpdate = true;
  stripGeo.computeBoundingSphere();
}

/* reel state on the strip */
const film = { offset: 0, target: 0, vel: 0, cur: 0, prev: 0 };
function bindStripTextures() {
  const a = TEX[film.cur], b = TEX[film.prev];
  U.a0.value = a[0]; U.a1.value = a[1 % a.length]; U.a2.value = a[2 % a.length]; U.a3.value = a[3 % a.length];
  U.b0.value = b[0]; U.b1.value = b[1 % b.length]; U.b2.value = b[2 % b.length]; U.b3.value = b[3 % b.length];
  U.uSeedA.value = film.cur * 13.0; U.uSeedB.value = film.prev * 13.0;
}
listeners.push((pi) => { if (pi === film.cur || pi === film.prev) bindStripTextures(); });
function visibleFrames() { return Math.ceil(LEN / FL) + 1; }
function spliceTo(i, dir) {
  film.prev = film.cur; film.cur = i;
  if (reduce) { U.uDir.value = 1; U.uSplice.value = 1e4; bindStripTextures(); return; }
  U.uDir.value = dir;
  if (dir > 0) { U.uSplice.value = Math.floor(-film.offset) - 0.0; film.target = Math.max(film.target, film.offset) + visibleFrames() + 0.0; }
  else { U.uSplice.value = Math.ceil(LEN / FL - film.offset); film.target = Math.min(film.target, film.offset) - visibleFrames(); }
  // land on a frame centre-ish so the composition settles nicely
  film.target = Math.round(film.target) + 0.5;
  bindStripTextures();
}

/* ------------------------------------------------------------------ contact-sheet tunnel */
const tunnel = { group: new THREE.Group(), items: [], vel: 0, push: 0, alpha: 0, travel: 0, project: -1 };
tunnel.group.visible = false;
scene.add(tunnel.group);
const DEPTH = 90;
const planeGeo = new THREE.PlaneGeometry(1, 1);
const CROPS = [
  [0, 0, 1, 1],            // full 2.39
  [0.18, 0, 0.628, 1],     // 3:2
  [0.42, 0, 0.335, 1],     // 4:5 portrait
  [0.3, 0.2, 0.42, 0.62],  // detail
  [0.05, 0.1, 0.5, 0.8],   // left half detail
];
function tunnelMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { map: { value: blank }, crop: { value: new THREE.Vector4(0, 0, 1, 1) }, uA: { value: 0 }, uFog: { value: 0 }, fog: { value: new THREE.Color() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec4 crop; uniform float uA, uFog; uniform vec3 fog; varying vec2 vUv;
      void main(){ vec3 c = texture2D(map, crop.xy + vUv * crop.zw).rgb; c = mix(c, fog, uFog); gl_FragColor = vec4(c, uA);
      #include <colorspace_fragment>
      }`,
  });
}
function buildTunnel() {
  const n = isMob() ? 36 : 64;
  tunnel.items.forEach((it) => { tunnel.group.remove(it.mesh); it.mesh.material.dispose(); });
  tunnel.items = [];
  for (let k = 0; k < n; k++) {
    const mesh = new THREE.Mesh(planeGeo, tunnelMat());
    mesh.frustumCulled = false;
    tunnel.group.add(mesh);
    tunnel.items.push({ mesh, x: 0, y: 0, z: 0, k: 0, rot: 0 });
  }
}
function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function fillTunnel(pi) {
  tunnel.project = pi;
  const r = rnd(pi * 977 + 31);
  const mob = isMob();
  const n = tunnel.items.length;
  const fog = new THREE.Color(PROJECTS[pi].deep);
  // a contact sheet in depth: each layer is a sparse lattice with the centre kept clear
  const cols = mob ? [-2.7, -0.9, 0.9, 2.7] : [-7.4, -4.45, -1.5, 1.5, 4.45, 7.4];
  const rows = mob ? [-5.2, -3.1, -1.05, 1.05, 3.1, 5.2] : [-3.45, -1.15, 1.15, 3.45];
  const cells = [];
  cols.forEach((x) => rows.forEach((y) => { if (!(Math.abs(x) < (mob ? 1 : 3) && Math.abs(y) < (mob ? 2.2 : 1.6))) cells.push([x, y]); }));
  const per = mob ? 3 : 4;
  const layers = Math.ceil(n / per);
  let order = [];
  tunnel.items.forEach((it, idx) => {
    const layer = Math.floor(idx / per);
    if (idx % per === 0) order = cells.map((c) => [r(), c]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const cell = order[idx % per];
    const st = (idx + layer) % PROJECTS[pi].stills.length;
    const crop = CROPS[(idx * 3 + layer) % CROPS.length].slice();
    if (crop[2] < 1) crop[0] = clamp(crop[0] + (r() - 0.5) * 0.3, 0, 1 - crop[2]);
    it.k = st;
    const m = it.mesh.material;
    m.uniforms.map.value = TEX[pi][st];
    m.uniforms.crop.value.set(crop[0], 1 - crop[1] - crop[3], crop[2], crop[3]);
    m.uniforms.fog.value.copy(fog);
    const aspect = (crop[2] * 2.39) / crop[3];
    const maxW = mob ? 1.6 : 2.6, maxH = mob ? 1.7 : 1.9;
    let w = maxW * (0.78 + r() * 0.22), h = w / aspect;
    if (h > maxH) { h = maxH * (0.85 + r() * 0.15); w = h * aspect; }
    it.mesh.scale.set(w, h, 1);
    it.x = cell[0] + (r() - 0.5) * 0.5;
    it.y = cell[1] + (r() - 0.5) * 0.4;
    it.z = camera.position.z - 3 - ((layer + r() * 0.35) / layers) * DEPTH;
    it.rot = 0;
  });
}
listeners.push((pi, k, old, t) => {
  if (pi !== tunnel.project) return;
  tunnel.items.forEach((it) => { if (it.k === k) it.mesh.material.uniforms.map.value = t; });
});
function updateTunnel(dt, time) {
  const cz = camera.position.z;
  tunnel.vel = damp(tunnel.vel, (reduce ? 0 : 1.6) + tunnel.push, 2.2, dt);
  tunnel.push = damp(tunnel.push, 0, 1.6, dt);
  const dz = tunnel.vel * dt;
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  tunnel.travel += dz;
  for (const it of tunnel.items) {
    it.z += dz;
    if (it.z > cz - 0.8) it.z -= DEPTH;
    if (it.z < cz - 0.8 - DEPTH) it.z += DEPTH;
    const d = cz - it.z;
    it.mesh.position.set(it.x + mouse.sx * 0.02 * d, it.y - mouse.sy * 0.015 * d, it.z);
    it.mesh.rotation.z = it.rot;
    const fIn = smooth(DEPTH - 6, DEPTH * 0.55, d), fOut = smooth(1.2, 5.0, d);
    // keep the title + credits clear: planes whose centre projects into the middle of the frame recede
    const sx = Math.abs(it.mesh.position.x) / (d * tanH * camera.aspect), sy = Math.abs((it.mesh.position.y) / (d * tanH));
    const clear = 1 - (1 - smooth(0.42, 0.7, sx)) * (1 - smooth(0.3, 0.52, sy)) * 0.98;
    const m = it.mesh.material.uniforms;
    m.uA.value = fIn * fOut * clear * tunnel.alpha;
    m.uFog.value = (1 - smooth(DEPTH * 0.85, DEPTH * 0.3, d)) * 0.35;
  }
}

/* ------------------------------------------------------------------ project switching */
function setActive(i, dir = 1) {
  i = ((i % N) + N) % N;
  if (i === active) return;
  active = i;
  applyProject(i);
  if (glOK) spliceTo(i, dir);
  if (mode === 'reel') {
    if (glOK && !reduce) { fillTunnel(i); tunnel.push = 14; }
    renderSheet();
  }
  kick();
}

/* ------------------------------------------------------------------ open / close reel */
const trans = { v: 0, target: 0 };
function renderSheet() {
  const p = PROJECTS[active];
  $('#sheet').innerHTML = `<div class="mono dim">${String(active + 1).padStart(2, '0')} — ${p.kind} — ${p.year}</div><h2>${p.title}</h2>
    <p class="log" style="max-width:34em;opacity:.8">${p.logline}</p><div class="cred mono" style="justify-content:start">${$('#rCred').innerHTML}</div>
    <div class="grid">${p.stills.map((s) => `<img loading="lazy" decoding="async" width="1600" height="669" src="img/${s}.webp" alt="${p.title} — frame">`).join('')}</div>`;
}
function openReel(i, push = true) {
  if (mode === 'reel' && i === active) return;
  if (i !== active) setActive(i, 1);
  mode = 'reel';
  stopShowreel();
  body.classList.add('reel');
  const flat = reduce || !glOK;
  body.classList.toggle('flat', flat);
  if (flat) renderSheet();
  else { fillTunnel(i); tunnel.push = 26; tunnel.travel = 0; }
  trans.target = 1;
  hideCursor();
  if (push) history.pushState({ r: i }, '', '#' + PROJECTS[i].slug);
  kick();
}
function closeReel() {
  if (mode !== 'reel') return;
  mode = 'strip';
  body.classList.remove('reel');
  trans.target = 0;
  if (glOK && !reduce) { film.target += 6; }
  kick();
}
function requestClose() {
  if (history.state && history.state.r != null) history.back();
  else { closeReel(); history.replaceState(null, '', location.pathname + location.search); }
}
addEventListener('popstate', (e) => {
  if (e.state && e.state.r != null) openReel(e.state.r, false);
  else closeReel();
});
$('#backBtn').addEventListener('click', (e) => { e.stopPropagation(); requestClose(); });
$('#nextBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const n = (active + 1) % N;
  setActive(n, 1);
  history.replaceState({ r: n }, '', '#' + PROJECTS[n].slug);
});

/* ------------------------------------------------------------------ showreel + contact */
let showTimer = 0;
const reelBtn = $('#reelBtn');
function stopShowreel() { clearInterval(showTimer); showTimer = 0; reelBtn.setAttribute('aria-pressed', 'false'); }
reelBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (showTimer) { stopShowreel(); return; }
  if (mode === 'reel') requestClose();
  reelBtn.setAttribute('aria-pressed', 'true');
  setActive(active + 1, 1);
  showTimer = setInterval(() => setActive(active + 1, 1), 3800);
});
const contact = $('#contact'), contactBtn = $('#contactBtn');
contactBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const on = !contact.classList.contains('on');
  contact.classList.toggle('on', on); contact.setAttribute('aria-hidden', String(!on)); contactBtn.setAttribute('aria-expanded', String(on));
});
contact.addEventListener('click', (e) => e.stopPropagation());
addEventListener('click', () => { if (contact.classList.contains('on')) contactBtn.click(); });

/* ------------------------------------------------------------------ input */
let wheelAcc = 0, lastSwitch = 0;
function stepBy(dir) {
  const now = performance.now();
  if (now - lastSwitch < (reduce ? 250 : 850)) return;
  lastSwitch = now;
  stopShowreel();
  setActive(active + dir, dir);
}
addEventListener('wheel', (e) => {
  e.preventDefault();
  const d = clamp(e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY, -160, 160);
  if (mode === 'reel') { tunnel.push = clamp(tunnel.push + d * 0.06, -40, 60); kick(); return; }
  if (!reduce) film.vel += d * 0.0012;
  wheelAcc += d;
  if (Math.abs(wheelAcc) > 90) { stepBy(Math.sign(wheelAcc)); wheelAcc = 0; }
  kick();
}, { passive: false });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (contact.classList.contains('on')) contactBtn.click(); else if (mode === 'reel') requestClose(); return; }
  if (mode === 'strip') {
    if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); stepBy(1); }
    if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); stepBy(-1); }
    if (e.key === 'Enter' && document.activeElement === body) openReel(active);
  } else {
    if (['ArrowDown', 'ArrowRight', ' '].includes(e.key)) { e.preventDefault(); tunnel.push += 18; }
    if (['ArrowUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); tunnel.push -= 18; }
  }
});
let touch = null;
addEventListener('pointerdown', (e) => { touch = { x: e.clientX, y: e.clientY, ly: e.clientY, t: performance.now(), moved: false }; });
addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -((e.clientY / innerHeight) * 2 - 1);
  if (touch && e.buttons) {
    const dy = e.clientY - touch.ly; touch.ly = e.clientY;
    if (Math.abs(e.clientY - touch.y) > 8) touch.moved = true;
    if (mode === 'reel') tunnel.push = clamp(tunnel.push - dy * 0.25, -40, 60);
    else if (e.pointerType !== 'mouse') {
      if (!reduce) film.vel -= dy * 0.004;
      if (Math.abs(e.clientY - touch.y) > 46) { stepBy(e.clientY < touch.y ? 1 : -1); touch.y = e.clientY; }
    }
  }
  if (finePointer && mode === 'strip') hover(e);
  kick();
});
addEventListener('pointerup', () => { touch = touch && touch.moved ? { ...touch, drag: true } : touch; setTimeout(() => (touch = null), 0); });

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function hitStrip(x, y) {
  if (!glOK) return false;
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObject(strip, false).length > 0;
}
const cur = $('#cur');
let hovering = false;
function hover(e) {
  hovering = hitStrip(e.clientX, e.clientY);
  cur.classList.toggle('on', hovering);
  cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px';
  body.style.cursor = hovering ? 'pointer' : '';
}
function hideCursor() { hovering = false; cur.classList.remove('on'); body.style.cursor = ''; }
addEventListener('click', (e) => {
  if (touch && touch.drag) return;
  if (mode !== 'strip' || e.target.closest('button,a,.contact')) return;
  if (hitStrip(e.clientX, e.clientY)) openReel(active);
});

/* ------------------------------------------------------------------ resize */
function resize() {
  const mob = isMob();
  if (glOK) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, mob ? 1.5 : 1.75));
    renderer.setSize(innerWidth, innerHeight, false);
  }
  camera.aspect = innerWidth / innerHeight;
  camera.fov = mob ? 34 : 30;
  camera.position.z = mob ? 19 : 17;
  camera.updateProjectionMatrix();
  stripRig.position.set(0, mob ? 0.32 : 0, 0);
  setPath();
  fitList();
  if (glOK && tunnel.items.length !== (mob ? 36 : 64)) { buildTunnel(); if (mode === 'reel') fillTunnel(active); }
  kick();
}

/* ------------------------------------------------------------------ loop */
let last = performance.now(), time = 0, running = false;
function kick() { if (!running && glOK) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  time += dt;
  mouse.sx = damp(mouse.sx, finePointer && !reduce ? mouse.x : 0, 2.4, dt);
  mouse.sy = damp(mouse.sy, finePointer && !reduce ? mouse.y : 0, 2.4, dt);
  U.uLight.value.set(-0.45 + mouse.sx * 0.9, 0.75 + mouse.sy * 0.6, 0.55);

  // film transport
  if (!reduce) {
    film.target += dt * 0.045 + film.vel * dt * 6;
    film.vel = damp(film.vel, 0, 3, dt);
  }
  const before = film.offset;
  film.offset = reduce ? film.target : damp(film.offset, film.target, 2.6, dt);
  const speed = (film.offset - before) / Math.max(dt, 1e-4);
  U.uOffset.value = film.offset;
  U.uSpeed.value = speed;
  U.uTime.value = reduce ? 0 : time;
  wheelAcc = damp(wheelAcc, 0, 1.5, dt);

  // strip <-> tunnel transition
  trans.v = reduce ? trans.target : damp(trans.v, trans.target, 2.4, dt);
  const flat = body.classList.contains('flat');
  const tv = flat ? 0 : trans.v;
  U.uAlpha.value = 1 - smooth(0.05, 0.6, trans.v);
  stripRig.visible = U.uAlpha.value > 0.002;
  stripRig.position.z = tv * 9;
  stripRig.rotation.set(-mouse.sy * 0.07, mouse.sx * 0.1, tv * 0.25);
  if (stripRig.visible) buildStrip(time);
  tunnel.alpha = smooth(0.25, 0.95, tv);
  tunnel.group.visible = tunnel.alpha > 0.002;
  if (tunnel.group.visible) updateTunnel(dt, time);

  const tcv = fmtTC(tcBase[active] + film.offset * 24 + tunnel.travel * 6);
  $('#tc').textContent = tcv; $('#tc2').textContent = tcv;

  renderer.render(scene, camera);
  const settled = reduce || document.hidden;
  if (settled && Math.abs(trans.v - trans.target) < 1e-3) { running = false; return; }
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ boot */
applyProject(0);
addEventListener('resize', resize);
const hashIdx = PROJECTS.findIndex((p) => '#' + p.slug === location.hash);
(async () => {
  await document.fonts.ready.catch(() => {});
  if (glOK) {
    try { await document.fonts.load('500 22px "Gate Mono"'); } catch (e) {}
    U.edge.value = makeEdge();
    buildTunnel();
  }
  resize();
  if (glOK) {
    bindStripTextures();
    buildStrip(0);
    loadAll().then(() => kick());
    requestAnimationFrame(() => canvas.classList.add('ready'));
  }
  if (hashIdx > 0 || hashIdx === 0) {
    if (hashIdx !== active) { active = hashIdx; applyProject(hashIdx); film.cur = film.prev = hashIdx; bindStripTextures(); }
    history.replaceState({ r: hashIdx }, '', location.hash);
    mode = 'strip';
    openReel(hashIdx, false);
  }
  document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', fitList);
  kick();
  if (!glOK) loadAll();
})();
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
