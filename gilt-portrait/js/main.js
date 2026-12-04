import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const hero = document.getElementById('hero');
const canvas = document.getElementById('gl');
const loaderEl = document.getElementById('loader');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)');

// ---------- spotlight oval (shared by CSS background and the shader) ----------
let OW = 240, OH = 300;
const sizeOval = () => {
  const small = innerWidth < 760;
  OW = small ? 220 : 300; OH = small ? 260 : 340;
  hero.style.setProperty('--ow', OW + 'px');
  hero.style.setProperty('--oh', OH + 'px');
};
sizeOval();

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 760 ? 2 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
camera.position.set(0, 0, 9);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;

const key = new THREE.DirectionalLight(0xffe0b8, 2.8); key.position.set(-3.5, 3.2, 4); scene.add(key);
const rim = new THREE.DirectionalLight(0xbfcfff, 2.2); rim.position.set(4.5, 1.8, -3.5); scene.add(rim);
const fill = new THREE.HemisphereLight(0xfff1e0, 0x1a1410, 0.22); scene.add(fill);

// ---------- kintsugi material ----------
const SPOT_SRC = `// organic spotlight: soft, noise-edged, slowly breathing, never a clean ellipse
float spot(vec2 px){
  vec2 d = (px - uMouse) / (uOval * 0.5);
  float r = length(d);
  vec3 s = vec3(px / uOval * 1.4, uTime * 0.18);
  float n = vnoise(s) * 0.62 + vnoise(s * 2.3 + 7.0) * 0.38;
  r += (n - 0.5) * 0.9;
  return 1.0 - smoothstep(0.25, 1.05, r);
}`;
const U = {
  uMouse: { value: new THREE.Vector2(-1e5, -1e5) },
  uOval: { value: new THREE.Vector2(OW, OH) },
  uLit: { value: 0 },
  uScale: { value: 1 / 58 },
  uTime: { value: 0 },
};

const tl = new THREE.TextureLoader();
const diffuse = tl.load('model/diffuse.webp'); diffuse.colorSpace = THREE.SRGBColorSpace; diffuse.flipY = false;
const normal = tl.load('model/normal.webp'); normal.flipY = false;
[diffuse, normal].forEach((t) => { t.anisotropy = 8; });

const mat = new THREE.MeshStandardMaterial({ map: diffuse, normalMap: normal, roughness: 0.86, metalness: 0, color: 0xf3ece2 });
mat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
varying vec3 vObj;
uniform vec2 uMouse; uniform vec2 uOval; uniform float uLit; uniform float uScale; uniform float uTime;
vec3 h3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
float pairHash(vec3 a, vec3 b){ vec3 s = a + b, m = a * b; return fract(sin(dot(s, vec3(12.9898,78.233,37.719)) + dot(m, vec3(0.731,0.519,0.297))) * 43758.5453); }
// distance to the nearest Voronoi border, with a share of borders removed so cracks
// stay open-ended and branch (T / Y junctions) instead of closing into cells
float crackField(vec3 x, float kill){
  vec3 n = floor(x), f = fract(x), mg, mr; float md = 8.0;
  for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec3 g = vec3(float(i),float(j),float(k)); vec3 r = g + h3(n+g) - f; float d = dot(r,r);
    if(d<md){ md=d; mr=r; mg=g; } }
  md = 8.0;
  vec3 ca = n + mg;
  for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec3 g = mg + vec3(float(i),float(j),float(k)); vec3 r = g + h3(n+g) - f;
    if(dot(mr-r,mr-r)<1e-5) continue;
    if(pairHash(ca, n+g) < kill) continue;
    md = min(md, dot(0.5*(mr+r), normalize(r-mr))); }
  return md;
}
float vnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=h3(i).x, b=h3(i+vec3(1,0,0)).x, c=h3(i+vec3(0,1,0)).x, d=h3(i+vec3(1,1,0)).x;
  float e=h3(i+vec3(0,0,1)).x, g=h3(i+vec3(1,0,1)).x, hh=h3(i+vec3(0,1,1)).x, k=h3(i+vec3(1,1,1)).x;
  return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,g,f.x),mix(hh,k,f.x),f.y), f.z); }
// organic spotlight: soft, noise-edged, slowly breathing, never a clean ellipse
float spot(vec2 px){
  vec2 d = (px - uMouse) / (uOval * 0.5);
  float r = length(d);
  vec3 s = vec3(px / uOval * 1.4, uTime * 0.18);
  float n = vnoise(s) * 0.62 + vnoise(s * 2.3 + 7.0) * 0.38;
  r += (n - 0.5) * 0.9;
  return 1.0 - smoothstep(0.25, 1.05, r);
}
vec3 vn3(vec3 p){ return vec3(vnoise(p), vnoise(p+17.3), vnoise(p+41.9)) - 0.5; }
float gMain; float gBranch; float gWall; vec2 gDir; float gLit;
`)
    .replace('#include <map_fragment>', `#include <map_fragment>
  // plaster: desaturate the scan, warm bone tint
  float lum = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114));
  diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.18) * vec3(1.06,1.0,0.93);

  vec3 p = vObj * uScale;
  // fracture lines in plaster are jagged at every scale: three octaves of warp
  vec3 q = p + 0.17*vn3(p*2.1) + 0.07*vn3(p*5.7) + 0.028*vn3(p*14.3);
  float e1 = crackField(q, 0.34);                       // through-cracks between large shards
  float e2 = crackField(q*2.3 + 5.0, 0.7);              // branches, many borders removed
  float e3 = crackField(q*6.5 + 11.0, 0.55);            // crazing on the surface glaze of the plaster
  float branchZone = smoothstep(0.45, 0.7, vnoise(p*1.4 + 2.0));
  float aa1 = fwidth(e1), aa2 = fwidth(e2), aa3 = fwidth(e3);
  // width varies along the crack, opening and pinching
  float wv = vnoise(q*3.2);
  float w1 = 0.006 + 0.022 * wv * wv;
  float w2 = (0.003 + 0.008 * vnoise(q*6.0)) * branchZone;

  gLit = spot(gl_FragCoord.xy) * uLit;

  // --- unrepaired fracture: dark hairline, a soft shadowed halo, faint crazing
  float c1 = 1.0 - smoothstep(w1*0.5, w1*0.5 + aa1, e1);
  float c2 = 1.0 - smoothstep(w2*0.5, w2*0.5 + aa2, e2);
  float halo = 1.0 - smoothstep(w1*0.5, w1*0.5 + 0.035, e1);
  float craze = (1.0 - smoothstep(0.0025, 0.0025 + aa3, e3)) * smoothstep(0.35, 0.75, vnoise(p*2.2 + 9.0));
  float dark = max(c1, c2*0.85);
  diffuseColor.rgb *= 1.0 - (0.55*dark + 0.1*halo + 0.16*craze) * (1.0 - gLit);

  // --- kintsugi: gold slightly wider than the crack, laid as a raised bead
  float gw1 = w1*1.15 + 0.013, gw2 = w2*1.1 + 0.006*branchZone;
  gMain = 1.0 - smoothstep(gw1, gw1 + aa1, e1);
  gBranch = 1.0 - smoothstep(gw2, gw2 + aa2, e2);
  float gold = max(gMain, gBranch) * gLit;
  float urushi = (1.0 - smoothstep(gw1 + 0.004, gw1 + 0.004 + aa1, e1)) - gMain;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06,0.04,0.03), clamp(urushi,0.0,1.0) * gLit * 0.7);
  vec3 goldCol = mix(vec3(0.8,0.57,0.25), vec3(1.0,0.82,0.48), vnoise(p*40.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, goldCol, gold);

  // bevel: walls of the groove (outside) or flanks of the bead (inside)
  float eB = min(e1, e2 + (1.0 - branchZone));
  vec2 gr = vec2(dFdx(eB), dFdy(eB)); gDir = gr / max(length(gr), 1e-6);
  float wb = mix(w1*0.5 + 0.01, gw1, gLit);
  gWall = (1.0 - smoothstep(0.0, wb, eB)) * smoothstep(0.0, wb*0.35, eB);
  float gGold = gold;
`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  // groove: walls face into the crack; bead: flanks face away from the seam
  normal = normalize(normal + vec3(gDir * gWall * mix(-0.55, 0.7, gLit), 0.0));
`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.18 + 0.14*vnoise(p*60.0), gGold);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, 1.0, gGold);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(1.0,0.66,0.3) * gGold * 0.04;');
};

// ---------- background: lacquer, gold leaf seeping in under the light ----------
const lac = tl.load('img/lacquer.webp'); lac.colorSpace = THREE.SRGBColorSpace;
const leafTex = tl.load('img/goldleaf.webp'); leafTex.colorSpace = THREE.SRGBColorSpace;
const BU = { tLac: { value: lac }, tLeaf: { value: leafTex }, uRes: { value: new THREE.Vector2(1, 1) }, uImg: { value: new THREE.Vector2(1672, 941) } };
const bgMat = new THREE.ShaderMaterial({
  uniforms: Object.assign(BU, U), depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
  fragmentShader: `uniform sampler2D tLac; uniform sampler2D tLeaf; uniform vec2 uRes; uniform vec2 uImg;
uniform vec2 uMouse; uniform vec2 uOval; uniform float uLit; uniform float uTime; varying vec2 vUv;
vec3 h3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
float vnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=h3(i).x, b=h3(i+vec3(1,0,0)).x, c=h3(i+vec3(0,1,0)).x, d=h3(i+vec3(1,1,0)).x;
  float e=h3(i+vec3(0,0,1)).x, g=h3(i+vec3(1,0,1)).x, hh=h3(i+vec3(0,1,1)).x, k=h3(i+vec3(1,1,1)).x;
  return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,g,f.x),mix(hh,k,f.x),f.y), f.z); }
${SPOT_SRC}
void main(){
  float ra = uRes.x / uRes.y, ia = uImg.x / uImg.y;
  vec2 uv = vUv - 0.5; if (ra > ia) uv.y *= ia / ra; else uv.x *= ra / ia; uv += 0.5;
  vec3 base = texture2D(tLac, uv).rgb;
  vec3 leaf = texture2D(tLeaf, uv).rgb;
  float m = spot(gl_FragCoord.xy) * uLit;
  vec3 col = mix(base, leaf, 0.008 + 0.992 * m);
  // warm falloff of the light itself, wider than the reveal
  float glow = (1.0 - smoothstep(0.0, 2.6, length((gl_FragCoord.xy - uMouse) / (uOval*0.5)))) * uLit;
  col *= 1.0 + 0.18 * glow;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`.replace('${SPOT_SRC}', SPOT_SRC),
});
const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
bgQuad.frustumCulled = false; bgQuad.renderOrder = -1;
scene.add(bgQuad);

// ---------- model ----------
const pivot = new THREE.Group();
scene.add(pivot);
let bust = null, baseScale = 1;
const BASE_YAW = 0; // adjusted after first look below

new GLTFLoader().load('model/bust.glb', (g) => {
  const root = g.scene;
  root.traverse((o) => { if (o.isMesh) { o.material = mat; o.geometry.computeBoundingBox(); } });
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const s = 4.3 / size.y; baseScale = s;
  const holder = new THREE.Group();
  root.position.sub(c);
  holder.add(root);
  holder.scale.setScalar(s);
  bust = holder;
  pivot.add(holder);
  layout();
  loaderEl.classList.add('done');
  canvas.classList.add('ready');
}, undefined, () => { loaderEl.textContent = ''; });

// ---------- layout ----------
function layout() {
  const w = hero.clientWidth, h = hero.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const portrait = w / h < 0.9;
  camera.fov = portrait ? 34 : 24;
  camera.updateProjectionMatrix();
  pivot.position.set(portrait ? 0 : 0.4, portrait ? 0.05 : -0.78, 0);
  if (bust) bust.scale.setScalar(baseScale * (portrait ? 0.56 : 1));
  sizeOval();
  U.uOval.value.set(OW * renderer.getPixelRatio(), OH * renderer.getPixelRatio());
  BU.uRes.value.set(w, h);
}
addEventListener('resize', layout);
layout();

// ---------- pointer ----------
let tx = -1e4, ty = -1e4, cx = tx, cy = ty, active = false, nx = 0, ny = 0;
const setTarget = (e) => {
  const r = hero.getBoundingClientRect();
  tx = e.clientX - r.left; ty = e.clientY - r.top;
  if (!active) { active = true; cx = tx; cy = ty; hero.classList.add('lit'); }
};
const leave = () => { active = false; hero.classList.remove('lit'); };
hero.addEventListener('mousemove', (e) => { if (fine.matches) setTarget(e); });
hero.addEventListener('mouseleave', () => { if (fine.matches) leave(); });
hero.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { try { hero.setPointerCapture(e.pointerId); } catch (_) {} setTarget(e); } });
hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' && active) setTarget(e); });
const up = (e) => { if (e.pointerType !== 'mouse') leave(); };
hero.addEventListener('pointerup', up);
hero.addEventListener('pointercancel', up);
hero.style.touchAction = 'none';

// ---------- loop ----------
const clock = new THREE.Clock();
function frame() {
  const t = clock.getElapsedTime();
  const k = reduce ? 1 : 0.18;
  cx += (tx - cx) * k; cy += (ty - cy) * k;
  U.uTime.value = t;
  const pr = renderer.getPixelRatio();
  U.uMouse.value.set(cx * pr, (hero.clientHeight - cy) * pr);
  U.uLit.value += ((active ? 1 : 0) - U.uLit.value) * (reduce ? 1 : 0.08);

  if (bust) {
    const w = hero.clientWidth, h = hero.clientHeight;
    const gx = active ? (cx / w) * 2 - 1 : 0, gy = active ? (cy / h) * 2 - 1 : 0;
    nx += (gx - nx) * 0.05; ny += (gy - ny) * 0.05;
    const sway = reduce ? 0 : Math.sin(t * 0.35) * 0.06;
    pivot.rotation.y = BASE_YAW + nx * 0.42 + sway;
    pivot.rotation.x = ny * 0.1;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
