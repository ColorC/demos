/* 交互气流模型（风洞烟线式）：Three.js 画设备与房间，GPU 粒子沿 LBM 算出的三维速度场流动。
   mountAirlab(容器, 'assets/airlab/fill') → { dispose }
   数据：<名>.bin（RGBA8 三维纹理：速度 xyz 按 ±vs 量化 + 流体标记）与 <名>.json（尺寸、原点、几何、发射口、机位）。
   模型坐标 z 向上，整体放进一个绕 x 轴转 -90° 的组里；粒子位置也用模型坐标。 */
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const TURBO = `vec3 turbo(float x){
  const vec4 kR=vec4(0.13572138,4.61539260,-42.66032258,132.13108234); const vec2 kR2=vec2(-152.94239396,59.28637943);
  const vec4 kG=vec4(0.09140261,2.19418839,4.84296658,-14.18503333); const vec2 kG2=vec2(4.27729857,2.82956604);
  const vec4 kB=vec4(0.10667330,12.64194608,-60.58204836,110.36276771); const vec2 kB2=vec2(-89.90310912,27.34824973);
  x=clamp(x,0.0,1.0); vec4 v4=vec4(1.0,x,x*x,x*x*x); vec2 v2=v4.zw*v4.z;
  return vec3(dot(v4,kR)+dot(v2,kR2),dot(v4,kG)+dot(v2,kG2),dot(v4,kB)+dot(v2,kB2)); }`;
const MAX_EMIT = 12;
const RAMP = `vec3 ramp(float x){ x = clamp(x, 0.0, 1.0);
  vec3 c0 = vec3(0.118, 0.227, 0.541), c1 = vec3(0.055, 0.455, 0.565), c2 = vec3(0.020, 0.588, 0.412), c3 = vec3(0.851, 0.467, 0.024), c4 = vec3(0.863, 0.149, 0.149);
  if (x < 0.25) return mix(c0, c1, x / 0.25); if (x < 0.5) return mix(c1, c2, (x - 0.25) / 0.25);
  if (x < 0.75) return mix(c2, c3, (x - 0.5) / 0.25); return mix(c3, c4, (x - 0.75) / 0.25); }`;

export async function mountAirlab(host, base, opts = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 900px)').matches;
  const [meta, buf] = await Promise.all([fetch(base + '.json').then(r => r.json()), fetch(base + '.bin').then(r => r.arrayBuffer())]);
  const [nx, ny, nz] = meta.dims, dx = meta.dx, O = new THREE.Vector3(...meta.origin);
  const SIZE = new THREE.Vector3(nx * dx, ny * dx, nz * dx);
  // 不同场景尺度和风速差很多：按「最快的粒子约 2.5 秒穿过整个空间」统一节奏
  const EXT = Math.max(SIZE.x, SIZE.y, SIZE.z), VMAX = meta.vmax || 1;
  const SPEED = opts.speed || EXT / VMAX / 2.5, STREAK = 0.16 * EXT / VMAX, LIFE = 1.5 * EXT / VMAX;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.setClearColor(0xffffff, 0);                    // 透明：背景用页面的浅色渐变
  renderer.toneMapping = THREE.NeutralToneMapping;
  host.appendChild(renderer.domElement);
  const gl = renderer.getContext();
  const floatOK = renderer.capabilities.isWebGL2 && !!gl.getExtension('EXT_color_buffer_float');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d6e2, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-6, 10, 6); scene.add(sun);
  const world = new THREE.Group(); world.rotation.x = -Math.PI / 2; scene.add(world);

  // ------------------------------------------------------------ 模型
  const M = {
    ss: new THREE.MeshStandardMaterial({ color: 0xd2d9e0, metalness: 0.75, roughness: 0.3 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf4f7fa, metalness: 0.0, roughness: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9cc8e8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
    door: new THREE.MeshStandardMaterial({ color: 0x2b5ea8, metalness: 0.2, roughness: 0.4, transparent: true, opacity: 0.55 }),
    diff: new THREE.MeshBasicMaterial({ color: 0x18b4c8 }),
    grille: new THREE.MeshBasicMaterial({ color: 0xe0962a }),
    wall: new THREE.MeshBasicMaterial({ color: 0x8aa8c8, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }),
    floor: new THREE.MeshStandardMaterial({ color: 0xe9f0f6, metalness: 0.0, roughness: 0.9 }),
    edge: new THREE.LineBasicMaterial({ color: 0x0a2350, transparent: true, opacity: 0.38 }),
  };
  const boxMesh = (b, mat, edges = true) => {
    const [x0, y0, z0, x1, y1, z1] = b;
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    const m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); world.add(m);
    if (edges) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), M.edge); e.position.copy(m.position); world.add(e); }
    return m;
  };
  let room = null; const glbs = [];
  for (const g of meta.geom) {
    if (g.t === 'room') {
      room = g.b; const [x0, y0, z0, x1, y1, z1] = g.b;
      boxMesh(g.b, M.wall, true);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), M.floor); f.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.001); world.add(f);
      const grid = new THREE.GridHelper(Math.max(x1 - x0, y1 - y0), Math.round(Math.max(x1 - x0, y1 - y0) / 0.6), 0xb8c8d8, 0xd3dee8);
      grid.rotation.x = Math.PI / 2; grid.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.003); world.add(grid);
    } else if (g.t === 'box') boxMesh(g.b, M[g.m] || M.white, g.m === 'ss' || g.m === 'white');
    else if (g.t === 'glb') glbs.push(g);
    else if (g.t === 'cyl') {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(g.r, g.r, g.h, 48), M[g.m] || M.ss);
      if (g.ax === 'x') { c.rotation.z = Math.PI / 2; c.position.set(g.c[0], g.c[1], g.c[2]); }      // 横向（如风淋喷嘴）：c 为圆柱中心
      else { c.rotation.x = Math.PI / 2; c.position.set(g.c[0], g.c[1], g.c[2] + g.h / 2); }
      world.add(c);
    }
  }

  // 现成设备模型：坐标就是计算域坐标（z 向上），统一换成站内浅色材质，保留原模型的明暗分区
  const dir = base.slice(0, base.lastIndexOf('/') + 1);
  const tint = (mat) => {
    const c = mat.color ? mat.color.clone() : new THREE.Color(0xffffff);
    const glass = mat.transparent || mat.opacity < 1 || /glass/i.test(mat.name);
    if (glass) return M.glass;
    const lum = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    if (lum < 0.08) return new THREE.MeshStandardMaterial({ color: 0x3a4656, metalness: 0.2, roughness: 0.55 });
    return new THREE.MeshStandardMaterial({ color: c.lerp(new THREE.Color(0xf4f7fa), 0.35), metalness: Math.min(mat.metalness ?? 0, 0.6), roughness: Math.max(mat.roughness ?? 0.5, 0.3) });
  };
  await Promise.all(glbs.map(g => new GLTFLoader().loadAsync(dir + g.src).then(gl => {
    gl.scene.traverse(o => { if (o.isMesh) o.material = tint(o.material); });
    world.add(gl.scene);
  }).catch(() => {})));

  // ------------------------------------------------------------ 机位与交互
  const toThree = p => new THREE.Vector3(p[0], p[2], -p[1]);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 200);
  camera.position.copy(toThree(meta.camera.pos));
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(toThree(meta.camera.target));
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.9;
  const d0 = camera.position.distanceTo(controls.target);
  controls.minDistance = d0 * 0.35; controls.maxDistance = d0 * 1.6; controls.maxPolarAngle = Math.PI * 0.49;
  let idle = 0;
  controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(idle); });
  controls.addEventListener('end', () => { clearTimeout(idle); idle = setTimeout(() => { controls.autoRotate = !reduce; }, 3500); });

  // ------------------------------------------------------------ 速度场纹理
  const vel = new THREE.Data3DTexture(new Uint8Array(buf), nx, ny, nz);      // RGBA8，v = (t*2-1)*vs
  vel.format = THREE.RGBAFormat; vel.type = THREE.UnsignedByteType;
  vel.minFilter = vel.magFilter = THREE.LinearFilter; vel.wrapS = vel.wrapT = vel.wrapR = THREE.ClampToEdgeWrapping;
  vel.unpackAlignment = 1; vel.needsUpdate = true;

  // ------------------------------------------------------------ 粒子（GPU 状态纹理 + 流痕线段）
  let simTick = () => {}, lines = null;
  if (floatOK) {
    const side = small ? 72 : 96, N = side * side;          // 少而清楚：桌面约 9 千、手机约 5 千条流痕
    const emit = meta.emit.slice(0, MAX_EMIT);
    const tot = emit.reduce((s, e) => s + e.w, 0);
    let acc = 0; const cdf = emit.map(e => (acc += e.w / tot));
    while (cdf.length < MAX_EMIT) cdf.push(2);
    const emin = [], emax = [];
    for (let i = 0; i < MAX_EMIT; i++) { const b = (emit[i] || emit[0]).b; emin.push(new THREE.Vector3(b[0], b[1], b[2])); emax.push(new THREE.Vector3(b[3], b[4], b[5])); }
    const init = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const r = Math.random(); const k = Math.max(0, cdf.findIndex(c => r <= c)); const b = emit[k].b;
      init.set([b[0] + Math.random() * (b[3] - b[0]), b[1] + Math.random() * (b[4] - b[1]), b[2] + Math.random() * (b[5] - b[2]), -Math.random() * LIFE * 0.6], i * 4);
    }
    const initTex = new THREE.DataTexture(init, side, side, THREE.RGBAFormat, THREE.FloatType); initTex.needsUpdate = true;
    const rt = () => new THREE.WebGLRenderTarget(side, side, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    let A = rt(), B = rt();
    const upd = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { uState: { value: initTex }, uVel: { value: vel }, uVs: { value: meta.vs || 1 }, uOrigin: { value: O }, uSize: { value: SIZE }, uDt: { value: 0.016 }, uTime: { value: 0 },
        uLife: { value: LIFE }, uEmitMin: { value: emin }, uEmitMax: { value: emax }, uEmitCdf: { value: cdf }, uEmitN: { value: emit.length } },
      vertexShader: `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `precision highp float; precision highp sampler3D;
        uniform sampler2D uState; uniform sampler3D uVel; uniform vec3 uOrigin, uSize; uniform float uDt, uTime, uLife, uEmitN;
        uniform vec3 uEmitMin[${MAX_EMIT}]; uniform vec3 uEmitMax[${MAX_EMIT}]; uniform float uEmitCdf[${MAX_EMIT}];
        in vec2 vUv; out vec4 o;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        uniform float uVs;
        vec4 V(vec3 p){ vec4 t = texture(uVel, (p - uOrigin) / uSize); return vec4((t.xyz * 2.0 - 1.0) * uVs, t.w); }
        void main(){
          vec4 st = texture(uState, vUv); vec3 p = st.xyz; float age = st.w;
          if (age < 0.0) { o = vec4(p, age + uDt); return; }          // staggered birth
          vec4 v1 = V(p); vec4 v2 = V(p + v1.xyz * uDt * 0.5);
          p += v2.xyz * uDt; age += uDt;
          vec3 q = (p - uOrigin) / uSize;
          float life = uLife * (0.55 + 0.9 * h(vUv * 7.31));
          bool dead = age > life || any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0))) || v2.w < 0.5 || (length(v2.xyz) < 0.015 && age > 1.5);
          if (dead) {
            vec2 s = vUv * 91.7 + vec2(uTime, uTime * 1.37); float r = h(s); int k = 0;
            for (int i = 0; i < ${MAX_EMIT}; i++) { if (float(i) >= uEmitN) break; if (r <= uEmitCdf[i]) { k = i; break; } }
            p = mix(uEmitMin[k], uEmitMax[k], vec3(h(s + 1.7), h(s + 3.1), h(s + 5.3))); age = 0.0;
          }
          o = vec4(p, age);
        }`,
      depthTest: false, depthWrite: false,
    });
    const quadScene = new THREE.Scene(); quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), upd));
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pid = new Float32Array(N * 2), endp = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { pid[2 * i] = pid[2 * i + 1] = i; endp[2 * i + 1] = 1; }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    lg.setAttribute('pid', new THREE.BufferAttribute(pid, 1)); lg.setAttribute('endp', new THREE.BufferAttribute(endp, 1));
    const lm = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.NormalBlending,
      uniforms: { uState: { value: initTex }, uVel: { value: vel }, uVs: { value: meta.vs || 1 }, uOrigin: { value: O }, uSize: { value: SIZE }, uSide: { value: side }, uVmax: { value: VMAX }, uStreak: { value: STREAK } },
      vertexShader: `precision highp float; precision highp sampler3D;
        uniform sampler2D uState; uniform sampler3D uVel; uniform vec3 uOrigin, uSize; uniform float uSide, uVmax, uStreak, uVs;
        in float pid; in float endp; out vec3 vCol; out float vA;
        ${RAMP}
        void main(){
          vec2 uv = (vec2(mod(pid, uSide), floor(pid / uSide)) + 0.5) / uSide;
          vec4 st = texture(uState, uv); vec4 v = texture(uVel, (st.xyz - uOrigin) / uSize); v.xyz = (v.xyz * 2.0 - 1.0) * uVs;
          float sp = length(v.xyz);
          vec3 p = st.xyz - v.xyz * uStreak * endp;
          vCol = ramp(sp / uVmax);
          float k = clamp(sp / uVmax, 0.0, 1.0);
          vA = (st.w < 0.0 ? 0.0 : smoothstep(0.0, 0.6, st.w)) * (1.0 - endp) * (0.08 + 0.30 * k);   // slow = more transparent, tail fades to 0
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `precision highp float; in vec3 vCol; in float vA; out vec4 o; void main(){ o = vec4(vCol, vA); }`,
    });
    lines = new THREE.LineSegments(lg, lm); lines.frustumCulled = false; world.add(lines);
    let t = 0;
    simTick = dt => {
      upd.uniforms.uState.value = A === null ? initTex : A.texture;
      upd.uniforms.uDt.value = dt; upd.uniforms.uTime.value = (t += dt) % 1000;
      renderer.setRenderTarget(B); renderer.render(quadScene, quadCam); renderer.setRenderTarget(null);
      [A, B] = [B, A]; lm.uniforms.uState.value = A.texture;
    };
    // 首次：从初始纹理推一步，再预跑一段让流痕铺满
    upd.uniforms.uState.value = initTex; renderer.setRenderTarget(A); renderer.render(quadScene, quadCam); renderer.setRenderTarget(null);
    for (let i = 0; i < 360; i++) simTick(1 / 30 * SPEED);
  }

  // ------------------------------------------------------------ 循环：只在可见时跑
  const resize = () => { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  resize(); const ro = new ResizeObserver(resize); ro.observe(host);
  let raf = 0, visible = false, last = 0;
  const loop = now => {
    raf = 0; if (!visible) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    if (!reduce) simTick(dt * SPEED);
    controls.update(); renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !raf) { last = 0; raf = requestAnimationFrame(loop); } });
  io.observe(host);
  renderer.render(scene, camera);
  return {
    dispose() { io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); },
    floatOK,
  };
}
