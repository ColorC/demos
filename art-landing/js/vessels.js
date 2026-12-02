// 霁云造物 · 程序化器物：全部由 LatheGeometry / TubeGeometry 车削生成，不加载外部模型。
// 单位约为厘米（执壶高约 8.8）。
import * as THREE from '../vendor/three.module.min.js';

export const GLAZES = {
  tianqing: { name: '天青', color: '#7FA3A0', glow: '#2b4644' },
  yuebai: { name: '月白', color: '#D6DFDD', glow: '#3b4646' },
  fenqing: { name: '粉青', color: '#8EA69B', glow: '#2f4640' },
};

// ---------- 开片纹理：周期 Voronoi 的 F2-F1 边界，两种尺度叠加 ----------
function crackField(size, cells, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + 0.1 + rnd() * 0.8) / cells, (j + 0.1 + rnd() * 0.8) / cells]);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size, cj = Math.floor(v * cells);
    for (let x = 0; x < size; x++) {
      const u = x / size, ci = Math.floor(u * cells);
      let f1 = 9, f2 = 9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = (ci + di + cells) % cells, jj = (cj + dj + cells) % cells;
        const p = pts[jj * cells + ii];
        let dx = p[0] + (ci + di - ((ci + di + cells) % cells)) / cells - u;
        let dy = p[1] + (cj + dj - ((cj + dj + cells) % cells)) / cells - v;
        const d = dx * dx + dy * dy;
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      const e = (Math.sqrt(f2) - Math.sqrt(f1)) * cells; // 0 在边界
      out[y * size + x] = Math.max(0, 1 - e / 0.07);
    }
  }
  return out;
}

export function makeCrackle(size = 512) {
  const big = crackField(size, 9, 7), fine = crackField(size, 22, 31);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'); const img = ctx.createImageData(size, size);
  const bumpCanvas = document.createElement('canvas'); bumpCanvas.width = bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d'); const bimg = bctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const b = 255 - Math.min(255, (big[i] * 0.8 + fine[i] * 0.3) * 70);
    bimg.data[i * 4] = bimg.data[i * 4 + 1] = bimg.data[i * 4 + 2] = b; bimg.data[i * 4 + 3] = 255;
  }
  bctx.putImageData(bimg, 0, 0);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(bumpCanvas); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  // age: 0 初开窑（几乎不可见的浅灰细纹）→ 1 养壶百日（金丝铁线明显）
  function setAge(age) {
    const a = Math.max(0, Math.min(1, age));
    const strongBig = 0.03 + a * 0.75, strongFine = 0.01 + a * 0.3;
    // 线色从浅灰过渡到茶汤金褐
    const lr = 150 - a * 40, lg = 145 - a * 62, lb = 140 - a * 95;
    const d = img.data;
    for (let i = 0; i < size * size; i++) {
      const k = Math.min(1, big[i] * strongBig + fine[i] * strongFine);
      d[i * 4] = 255 + (lr - 255) * k; d[i * 4 + 1] = 255 + (lg - 255) * k; d[i * 4 + 2] = 255 + (lb - 255) * k; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); map.needsUpdate = true;
  }
  setAge(0.35);
  return { map, bump, setAge };
}

// ---------- 材质 ----------
export function glazeMaterial(crackle, hex = GLAZES.tianqing.color) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex), map: crackle?.map || null, bumpMap: crackle?.bump || null, bumpScale: 0.12,
    roughness: 0.32, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.18, sheen: 0.4, sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#e8f1ef'), side: THREE.DoubleSide,
  });
}
export function brassMaterial() {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color('#b8935a'), metalness: 1, roughness: 0.38, side: THREE.DoubleSide });
}
function noiseCanvas(size, fn) {
  const c = document.createElement('canvas'); c.width = c.height = size; const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const [r, g, b] = fn(x / size, y / size); const i = (y * size + x) * 4; img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; }
  ctx.putImageData(img, 0, 0); return c;
}
export function stonewareMaterial() {
  let s = 3; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const c = noiseCanvas(256, (u, v) => { const n = rnd() * 12 - 6; return [128 + n, 119 + n, 108 + n]; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ color: new THREE.Color('#9a8f82'), map: t, roughness: 0.92, metalness: 0, bumpMap: t, bumpScale: 0.3, side: THREE.DoubleSide });
}
export function woodMaterial() {
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const waves = Array.from({ length: 8 }, () => [1 + rnd() * 9, rnd() * 6, 0.2 + rnd() * 0.9]);
  const c = noiseCanvas(512, (u, v) => {
    let w = v * 64; for (const [f, p, a] of waves) w += Math.sin(u * f + p + v * 3) * a;
    const g = (Math.sin(w * Math.PI) * 0.5 + 0.5) ** 6; const n = rnd() * 6;
    return [218 - g * 18 + n, 198 - g * 20 + n, 168 - g * 22 + n];
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.78, metalness: 0 });
}

// ---------- 几何工具 ----------
function profile(points, n = 90) {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return curve.getSpacedPoints(n).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
}
function lathe(points, segs = 96, n = 90) { const g = new THREE.LatheGeometry(profile(points, n), segs); g.rotateY(Math.PI); return g; } // 接缝转到背面
// 莲瓣：按角度调制半径，weight(y) 控制作用高度
function petals(geo, count, amp, weight) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const th = Math.atan2(z, x); const w = weight(y); if (!w) continue;
    const k = 1 + amp * w * (Math.pow(Math.abs(Math.cos(th * count / 2)), 0.6) - 0.5);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  geo.computeVertexNormals(); return geo;
}
function taperedTube(points, r0, r1, segs = 48, radial = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  const pos = g.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * r, c.y + (pos.getY(k) - c.y) * r, c.z + (pos.getZ(k) - c.z) * r);
    }
  }
  g.computeVertexNormals(); return g;
}
function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }

// ---------- 器物 ----------
// 01 天青执壶：扁圆腹、短颈、弯流、环柄、宝珠钮盖
export function teapot(mat) {
  const g = new THREE.Group(); g.name = 'teapot';
  const body = lathe([[0, 0.02], [2.45, 0.02], [2.6, 0.25], [2.55, 0.55], [2.9, 0.75], [3.9, 1.6], [4.5, 2.9], [4.55, 3.8], [4.25, 4.85], [3.5, 5.7], [2.65, 6.15], [2.45, 6.4], [2.5, 6.72], [2.32, 6.68], [2.2, 6.2]]);
  g.add(shadowed(new THREE.Mesh(body, mat)));
  const lid = lathe([[0, 8.05], [0.3, 8.0], [0.42, 7.75], [0.3, 7.45], [0.55, 7.25], [1.6, 7.02], [2.5, 6.78], [2.55, 6.68], [2.2, 6.6], [2.15, 6.3], [1.9, 6.25]], 96, 70);
  g.add(shadowed(new THREE.Mesh(lid, mat)));
  const spout = taperedTube([[3.9, 2.6, 0], [5.0, 3.3, 0], [5.9, 4.6, 0], [6.6, 5.9, 0], [7.1, 6.35, 0]], 0.7, 0.28);
  g.add(shadowed(new THREE.Mesh(spout, mat)));
  const handle = taperedTube([[-3.7, 5.3, 0], [-5.4, 5.6, 0], [-6.5, 4.6, 0], [-6.3, 2.9, 0], [-4.4, 1.9, 0]], 0.42, 0.34, 64, 20);
  handle.scale(1, 1, 0.75);
  g.add(shadowed(new THREE.Mesh(handle, mat)));
  g.userData.hotspots = { spout: new THREE.Vector3(7.1, 6.3, 0), body: new THREE.Vector3(1.6, 3.6, 4.2), foot: new THREE.Vector3(1.4, 0.35, 2.3) };
  return g;
}
// 02 莲瓣公道杯：十瓣、口沿出流
export function pitcher(mat) {
  const g = new THREE.Group(); g.name = 'pitcher';
  const geo = lathe([[0, 0.02], [2.15, 0.02], [2.3, 0.3], [2.2, 0.6], [2.8, 1.1], [3.55, 2.8], [3.85, 5.2], [3.95, 7.2], [4.05, 7.6], [3.85, 7.55], [3.7, 5.4], [3.3, 2.0], [0, 1.5]]);
  petals(geo, 10, 0.13, (y) => (y > 0.8 && y < 7.3 ? Math.sin(((y - 0.8) / 6.5) * Math.PI) : 0));
  const p = geo.attributes.position; // 出流口
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const th = Math.atan2(z, x);
    const w = Math.exp(-(th * th) / 0.05) * Math.max(0, (y - 6.2) / 1.4);
    p.setX(i, x * (1 + 0.16 * w)); p.setY(i, y + 0.35 * w);
  }
  geo.computeVertexNormals();
  g.add(shadowed(new THREE.Mesh(geo, mat)));
  return g;
}
// 03 斗笠品茗杯
export function cup(mat) {
  const g = new THREE.Group(); g.name = 'cup';
  g.add(shadowed(new THREE.Mesh(lathe([[0, 0.02], [1.25, 0.02], [1.35, 0.3], [1.2, 0.55], [1.55, 0.85], [2.6, 2.4], [3.55, 4.25], [3.62, 4.4], [3.45, 4.35], [2.4, 2.7], [0.6, 1.0], [0, 0.95]]), mat)));
  return g;
}
// 04 粗陶素烧壶承
export function tray(mat) {
  const g = new THREE.Group(); g.name = 'tray';
  g.add(shadowed(new THREE.Mesh(lathe([[0, 0.02], [8.2, 0.02], [8.7, 0.35], [8.75, 1.25], [8.5, 1.6], [7.9, 1.6], [7.6, 1.2], [3, 1.15], [0, 1.15]], 128), mat)));
  return g;
}
// 05 莲盖黄铜线香座 + 线香
export function incense(mat, withStick = true) {
  const g = new THREE.Group(); g.name = 'incense';
  g.add(shadowed(new THREE.Mesh(lathe([[0, 0.02], [3.1, 0.02], [3.4, 0.25], [3.42, 1.3], [3.3, 1.45], [3.1, 1.4]], 96, 50), mat)));
  const lid = lathe([[0, 2.45], [0.35, 2.45], [0.4, 2.3], [1.2, 2.15], [2.4, 1.8], [3.25, 1.48], [3.2, 1.38]], 96, 50);
  petals(lid, 8, 0.12, (y) => (y < 2.3 ? 1 : 0));
  g.add(shadowed(new THREE.Mesh(lid, mat)));
  if (withStick) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 9, 8), new THREE.MeshStandardMaterial({ color: '#5b3a24', roughness: 0.9 }));
    stick.position.set(0, 2.4 + 4.5, 0); g.add(shadowed(stick));
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff9a4d' }));
    ember.position.set(0, 2.4 + 9, 0); g.add(ember);
    g.userData.tip = new THREE.Vector3(0, 11.4, 0);
  }
  return g;
}
// 06 桐木收藏礼盒（滑盖半开）+ 收藏卡
export function giftBox(wood) {
  const g = new THREE.Group(); g.name = 'box';
  const W = 36, D = 24, H = 11.5, t = 1.1;
  const parts = [[W, t, D, 0, t / 2, 0], [W, H, t, 0, H / 2, D / 2 - t / 2], [W, H, t, 0, H / 2, -D / 2 + t / 2], [t, H, D, W / 2 - t / 2, H / 2, 0], [t, H, D, -W / 2 + t / 2, H / 2, 0]];
  for (const [w, h, d, x, y, z] of parts) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood); m.position.set(x, y, z); g.add(shadowed(m)); }
  const lid = new THREE.Mesh(new THREE.BoxGeometry(W, t, D), wood); lid.position.set(-W * 0.42, H + t / 2 + 0.05, 0); g.add(shadowed(lid));
  const linen = new THREE.Mesh(new THREE.BoxGeometry(W - 2 * t, 0.4, D - 2 * t), new THREE.MeshStandardMaterial({ color: '#e7dfd0', roughness: 1 }));
  linen.position.set(0, H - 2.2, 0); g.add(linen);
  const card = new THREE.Mesh(new THREE.BoxGeometry(9, 0.08, 6), new THREE.MeshStandardMaterial({ color: '#f6f1e6', roughness: 0.9 }));
  card.position.set(W * 0.22, H - 1.9, 3); card.rotation.y = 0.18; g.add(shadowed(card));
  const seal = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 1.3), new THREE.MeshStandardMaterial({ color: '#b5463a', roughness: 0.7 }));
  seal.position.set(W * 0.22 + 3, H - 1.82, 4.6); seal.rotation.y = 0.18; g.add(seal);
  return g;
}

// ---------- 场景与灯光 ----------
export function studioLights(scene, { shadowSize = 2048 } = {}) {
  const key = new THREE.DirectionalLight('#fff4e6', 2.4); key.position.set(-14, 24, 16); key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize); key.shadow.radius = 8; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
  scene.add(key);
  const rim = new THREE.DirectionalLight('#dbe9ff', 1.1); rim.position.set(18, 12, -18); scene.add(rim);
  scene.add(new THREE.HemisphereLight('#f4f1ea', '#5a5650', 0.55));
  return { key, rim };
}

// 线香青烟：点精灵上升、扩散、渐隐
export function smoke(origin, count = 140) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const geo = new THREE.BufferGeometry(); const pos = new Float32Array(count * 3); const life = new Float32Array(count);
  for (let i = 0; i < count; i++) life[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 2.2, map: tex, transparent: true, opacity: 0.22, depthWrite: false, color: '#dfe8e6', sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  pts.userData.tick = (t, dt) => {
    for (let i = 0; i < count; i++) {
      life[i] += dt * 0.09; if (life[i] > 1) life[i] -= 1;
      const L = life[i], h = L * 22;
      const sway = Math.sin(h * 0.42 - t * 0.9 + i * 0.002) * (0.2 + L * 2.6) + Math.sin(h * 0.9 + t * 0.5) * L * 0.8;
      pos[i * 3] = origin.x + sway; pos[i * 3 + 1] = origin.y + h; pos[i * 3 + 2] = origin.z + Math.cos(h * 0.35 + t * 0.6) * L * 1.4;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
}
