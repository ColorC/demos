// 林屿作品集 · WebGL 图像层（three.js）
//   作品图以平面网格同步 DOM 位置绘制：悬停位移波纹 + RGB 分离 + 放大镜光标，
//   滚动速度让平面弯曲、色散；画廊长卷的倾斜也在顶点着色器里完成。
//   列表 → 详情、案例 → 案例：全屏噪声溶解转场。
import * as THREE from '../vendor/three.module.min.js';

const NOISE = `
float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 7.7; a *= 0.5; } return s; }
`;
const COVER = `
vec2 cover(vec2 q, vec2 box, vec2 tex) { // q: 0..1 in box, y down → texture uv
  float ba = box.x / box.y, ta = tex.x / tex.y;
  vec2 s = ba > ta ? vec2(1.0, ta / ba) : vec2(ba / ta, 1.0);
  q = (q - 0.5) * s + 0.5; return vec2(q.x, 1.0 - q.y);
}
`;
const PLANE_VS = `
uniform float uVel; uniform float uSkew; uniform float uAspect; varying vec2 vUv;
void main() {
  vUv = uv; vec3 p = position;
  p.y += sin(uv.x * 3.14159) * uVel * 0.0012;
  p.x += (uv.y - 0.5) * uSkew / uAspect;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const PLANE_FS = `
uniform sampler2D uTex; uniform vec2 uTexSize; uniform vec2 uPx; uniform vec4 uImg;
uniform vec2 uMouse; uniform float uHover; uniform float uVel; uniform float uLens; uniform float uTime; uniform float uRadius; uniform float uAlpha;
varying vec2 vUv;
${NOISE}${COVER}
vec3 tap(vec2 px) { vec2 q = (px - uImg.xy) / uImg.zw; return texture2D(uTex, cover(q, uImg.zw, uTexSize)).rgb; }
void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uPx;
  vec2 m = uMouse; float d = distance(px, m);
  // 悬停：以光标为心的位移波纹（噪声扰动）
  float n = fbm(px / 90.0 + uTime * 0.25) - 0.5;
  vec2 dir = (px - m) / max(d, 1.0);
  vec2 disp = dir * sin(d * 0.045 - uTime * 3.5) * 7.0 * exp(-d / 220.0) * uHover + vec2(n, -n) * 10.0 * uHover;
  // 放大镜：镜内 1.9 倍，镜缘折射
  float R = uLens; float inL = (1.0 - smoothstep(R - 1.5, R, d)) * uHover;
  float rim = smoothstep(R * 0.72, R, d) * inL;
  vec2 lensPx = m + (px - m) / 1.9 + dir * rim * 14.0;
  vec2 sp = mix(px + disp, lensPx, inL);
  // RGB 分离：滚动速度 + 镜缘
  float sh = clamp(abs(uVel) * 0.12, 0.0, 14.0) + rim * 9.0 + uHover * 1.5;
  vec2 o = vec2(1.0, 0.35) * sh;
  vec3 col = vec3(tap(sp + o).r, tap(sp).g, tap(sp - o).b);
  col += rim * 0.05 - inL * 0.02;
  // 圆角遮罩
  vec2 c = abs(px - uPx * 0.5) - (uPx * 0.5 - uRadius);
  float rr = length(max(c, 0.0)) - uRadius;
  float a = (1.0 - smoothstep(-1.0, 0.5, rr)) * uAlpha;
  gl_FragColor = vec4(col * a, a);
}`;
const DIS_FS = `
uniform sampler2D uTex; uniform vec2 uTexSize; uniform vec2 uRes; uniform vec4 uFrom; uniform float uIn; uniform float uOut; uniform vec3 uEdge;
varying vec2 vUv;
${NOISE}${COVER}
void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec2 c = uFrom.xy + uFrom.zw * 0.5; vec2 q = abs(px - c) - uFrom.zw * 0.5;
  float dist = length(max(q, 0.0)) / max(uRes.x, uRes.y);
  float n = fbm(px / 140.0) * 0.55 + fbm(px / 30.0) * 0.12;
  float t = uIn * 1.75 - 0.1;
  float f = dist * 1.4 + n * step(0.0001, dist);
  float a = smoothstep(f - 0.004, f + 0.004, t);
  float edge = exp(-abs(t - f) * 70.0) * step(0.001, uIn) * (1.0 - step(0.999, uIn));
  float dn = fbm(px / 55.0 + 4.0) * 0.8 + fbm(px / 8.0) * 0.2;
  float out_ = smoothstep(dn - 0.02, dn + 0.02, uOut * 1.1);
  float edge2 = exp(-abs(uOut * 1.1 - dn) * 60.0) * step(0.001, uOut) * (1.0 - step(0.999, uOut));
  a *= 1.0 - out_;
  vec3 col = texture2D(uTex, cover(px / uRes, uRes, uTexSize)).rgb;
  col = mix(col, uEdge, clamp(edge + edge2, 0.0, 1.0));
  float alpha = max(a, (edge + edge2) * 0.9);
  gl_FragColor = vec4(col * alpha, alpha);
}`;

export function initGL({ canvas, cursor, velocity, active = () => true }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true }); } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  let W = 0, H = 0;
  const resize = () => { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); Object.assign(cam, { left: -W / 2, right: W / 2, top: H / 2, bottom: -H / 2 }); cam.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  const geo = new THREE.PlaneGeometry(1, 1, 24, 24);
  const loader = new THREE.TextureLoader(); const texCache = {};
  const loadTex = (src) => texCache[src] || (texCache[src] = loader.loadAsync(src).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }));
  const items = []; let clock = 0;

  function track(box, { lens = 90, radius = 0, skew = null, alphaEl = null } = {}) {
    const img = box.querySelector('img'); if (!img) return;
    const u = {
      uTex: { value: null }, uTexSize: { value: new THREE.Vector2(1, 1) }, uPx: { value: new THREE.Vector2(1, 1) }, uImg: { value: new THREE.Vector4(0, 0, 1, 1) },
      uMouse: { value: new THREE.Vector2(-9999, -9999) }, uHover: { value: 0 }, uVel: { value: 0 }, uLens: { value: lens }, uTime: { value: 0 },
      uRadius: { value: radius }, uAlpha: { value: 1 }, uSkew: { value: 0 }, uAspect: { value: 1 },
    };
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: PLANE_VS, fragmentShader: PLANE_FS, transparent: true, depthTest: false, premultipliedAlpha: true }));
    mesh.visible = false; scene.add(mesh);
    const it = { box, img, u, mesh, hover: 0, skew, alphaEl, ready: false };
    loadTex(img.currentSrc || img.src).then((t) => { u.uTex.value = t; u.uTexSize.value.set(t.image.width, t.image.height); it.ready = true; box.classList.add('gl-on'); });
    items.push(it); return it;
  }

  // 溶解转场层
  const du = { uTex: { value: null }, uTexSize: { value: new THREE.Vector2(1, 1) }, uRes: { value: new THREE.Vector2(1, 1) }, uFrom: { value: new THREE.Vector4() }, uIn: { value: 0 }, uOut: { value: 0 }, uEdge: { value: new THREE.Color('#C84B31') } };
  const dis = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: du, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: DIS_FS, transparent: true, depthTest: false }));
  dis.renderOrder = 10; dis.visible = false; scene.add(dis);
  let busy = false;
  async function dissolve(src, rect, onCover) {
    if (busy) return false; busy = true;
    const t = await loadTex(src); du.uTex.value = t; du.uTexSize.value.set(t.image.width, t.image.height);
    du.uFrom.value.set(rect.left, rect.top, rect.width, rect.height); du.uIn.value = 0; du.uOut.value = 0;
    canvas.classList.add('is-top'); dis.visible = true; items.forEach((i) => { i.hidden = true; });
    await new Promise((res) => gsap.timeline({ onComplete: res })
      .to(du.uIn, { value: 1, duration: 0.9, ease: 'power2.inOut' })
      .add(() => onCover && onCover())
      .to(du.uOut, { value: 1, duration: 0.95, ease: 'power2.inOut' }, '+=0.15'));
    dis.visible = false; canvas.classList.remove('is-top'); items.forEach((i) => { i.hidden = false; }); busy = false; return true;
  }

  const tick = (time) => {
    clock = time;
    const v = velocity(); const on = active(); const cx = on ? cursor.x : -9999, cy = on ? cursor.y : -9999;
    dis.scale.set(W, H, 1); du.uRes.value.set(W, H);
    for (const it of items) {
      const r = it.box.getBoundingClientRect();
      const vis = it.ready && !it.hidden && r.width > 0 && r.bottom > -50 && r.top < H + 50;
      it.mesh.visible = vis; if (!vis) continue;
      const ir = it.img.getBoundingClientRect();
      it.mesh.scale.set(r.width, r.height, 1); it.mesh.position.set(r.left + r.width / 2 - W / 2, H / 2 - (r.top + r.height / 2), 0);
      const u = it.u; u.uPx.value.set(r.width, r.height); u.uImg.value.set(ir.left - r.left, ir.top - r.top, ir.width, ir.height); u.uAspect.value = r.width / r.height;
      const inside = cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
      it.hover += ((inside ? 1 : 0) - it.hover) * 0.1; u.uHover.value = it.hover;
      u.uMouse.value.set(cx - r.left, cy - r.top); u.uVel.value = v; u.uTime.value = time;
      u.uSkew.value = it.skew ? it.skew() : 0;
      u.uAlpha.value = it.alphaEl ? +getComputedStyle(it.alphaEl).opacity : 1;
    }
    renderer.render(scene, cam);
  };
  gsap.ticker.add(tick);
  document.documentElement.classList.add('has-gl');
  return { track, dissolve, hovering: () => items.some((i) => i.mesh.visible && i.hover > 0.5 && i.u.uLens.value > 0) };
}
