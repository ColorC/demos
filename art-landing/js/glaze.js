// 霁云造物 · 汝釉着色器：在 MeshPhysicalMaterial 上注入自定义片元代码
//   开片：物体空间三维 Voronoi（F2−F1）双尺度，金丝（粗）+ 铁线（细），随养壶时间加深
//   流釉：自口沿向下流淌覆盖素坯，带垂釉泪痕与湿边；积釉处颜色更深
//   边光：菲涅尔边缘光，模拟半失透釉层的玉质透光
import * as THREE from '../vendor/three.module.min.js';

export const GLAZE_SETS = {
  tianqing: { name: '天青', base: '#7FA3A0', glow: '#2b4644' },
  yuebai: { name: '月白', base: '#D3DEDC', glow: '#3b4646' },
  fenqing: { name: '粉青', base: '#8DAA9C', glow: '#2f4640' },
};

const HEAD = /* glsl */`
uniform vec3 uBase; uniform vec3 uPool; uniform vec3 uRimCol;
uniform float uCover; uniform float uAge; uniform float uRim; uniform float uTop; uniform float uSpan;
varying vec3 vObj;
float gh1(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
vec3 gh3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453123); }
float gn3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gh1(i), gh1(i + vec3(1, 0, 0)), f.x), mix(gh1(i + vec3(0, 1, 0)), gh1(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(gh1(i + vec3(0, 0, 1)), gh1(i + vec3(1, 0, 1)), f.x), mix(gh1(i + vec3(0, 1, 1)), gh1(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float gfbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * gn3(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
float gcrack(vec3 p) {
  vec3 i = floor(p), f = fract(p); float f1 = 8.0, f2 = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z)); vec3 r = g + gh3(i + g) * 0.85 - f; float d = dot(r, r);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
  }
  float e = sqrt(f2) - sqrt(f1); float w = fwidth(e) * 1.2 + 0.035;
  return 1.0 - smoothstep(0.0, w, e);
}
`;

const COLOR = /* glsl */`
vec3 gp = vObj;
float gAng = atan(gp.z, gp.x);
// 流釉前沿：自上而下，个别角度拖出长泪痕
float gTear = max(0.0, gfbm(vec3(gAng * 2.6, 0.0, 3.1)) - 0.42) * 4.2 + (gfbm(vec3(gAng * 7.0, gp.y * 0.2, 0.0)) - 0.5) * 0.9;
float gFront = uTop - uCover * uSpan - gTear * smoothstep(0.0, 0.35, uCover) * (1.0 - smoothstep(0.85, 1.0, uCover));
float gGlazed = smoothstep(-0.12, 0.12, gp.y - gFront);
float gWet = exp(-pow((gp.y - gFront) * 3.0, 2.0)) * gGlazed * (1.0 - smoothstep(0.9, 1.0, uCover));
// 积釉：器身下部与泪痕处更厚更深
float gStreak = gfbm(vec3(gAng * 5.0, gp.y * 0.18, 7.0));
float gThick = clamp(smoothstep(6.5, 0.6, gp.y) * 0.65 + (gStreak - 0.45) * 0.9, 0.0, 1.0);
vec3 gGlaze = mix(uBase * 1.06, uPool, gThick * 0.7);
gGlaze *= 0.94 + 0.12 * gfbm(gp * 1.7);
// 开片：粗纹金丝 + 细纹铁线
float gBig = gcrack(gp * 0.62 + vec3(0.0, gp.x * 0.08, 0.0));
#ifdef GLAZE_FINE
float gFine = gcrack(gp * 1.9 + 4.3);
#else
float gFine = 0.0;
#endif
vec3 gGold = mix(vec3(0.62, 0.62, 0.6), vec3(0.62, 0.43, 0.2), uAge);
gGlaze = mix(gGlaze, gGold * gGlaze * 1.1, gBig * (0.18 + 0.72 * uAge));
gGlaze = mix(gGlaze, vec3(0.16, 0.13, 0.11), gFine * uAge * 0.55);
// 素坯：香灰胎，细砂颗粒
vec3 gBisque = vec3(0.71, 0.63, 0.53) * (0.9 + 0.2 * gn3(gp * 9.0));
diffuseColor.rgb = mix(gBisque, gGlaze, gGlazed);
diffuseColor.rgb = mix(diffuseColor.rgb, uPool * 0.8, gWet * 0.5);
float gLines = gBig * gGlazed;
`;

export function makeGlaze({ glaze = 'tianqing', cover = 1, age = 0.3, fine = true } = {}) {
  const base = new THREE.Color(GLAZE_SETS[glaze].base);
  const u = {
    uBase: { value: base.clone() }, uPool: { value: base.clone().multiplyScalar(0.62) }, uRimCol: { value: new THREE.Color('#d9ece8') },
    uCover: { value: cover }, uAge: { value: age }, uRim: { value: 0.55 }, uTop: { value: 8.4 }, uSpan: { value: 9.6 },
  };
  const mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
  if (fine) mat.defines = { GLAZE_FINE: '' };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = HEAD + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.88, roughnessFactor + gLines * 0.18, gGlazed);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat gFr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);\ntotalEmissiveRadiance += uRimCol * gFr * uRim * gGlazed * 0.6 + uRimCol * gWet * 0.08;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= gGlazed;');
  };
  mat.customProgramCacheKey = () => 'jiyun-glaze-' + (fine ? 'f' : 'c');
  const col = new THREE.Color();
  return {
    material: mat, uniforms: u,
    setGlaze(g, dur = 0.7) {
      col.set(GLAZE_SETS[g].base);
      const to = { r: col.r, g: col.g, b: col.b };
      if (window.gsap && dur) {
        gsap.to(u.uBase.value, { ...to, duration: dur, ease: 'power2.out' });
        gsap.to(u.uPool.value, { r: to.r * 0.62, g: to.g * 0.62, b: to.b * 0.62, duration: dur, ease: 'power2.out' });
      } else { u.uBase.value.copy(col); u.uPool.value.copy(col).multiplyScalar(0.62); }
    },
  };
}

// 设备分级：high 桌面全特效；mid 手机降分辨率与粒子；low 关闭 WebGL 重特效
export function tier() { return document.documentElement.dataset.tier || 'high'; }
