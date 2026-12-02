/* 新风流场 v2 —— GPU 粒子风场
   管线照搬 mapbox/webgl-wind（ISC License, Copyright (c) 2016, Mapbox）：
   粒子位置编码在 RGBA 纹理里由片元着色器更新；屏幕纹理逐帧乘淡出系数形成拖尾。
   区别：风不读气象数据纹理，改为着色器里算旋度噪声（curl noise，思路同 cabbibo/glsl-curl-noise），
   整体向右吹，随时间缓慢变化；鼠标附近叠加涡旋。 */
(function () {
  const QUAD_VS = `precision mediump float;
attribute vec2 a_pos; varying vec2 v_tex_pos;
void main(){ v_tex_pos = a_pos; gl_Position = vec4(1.0 - 2.0 * a_pos, 0, 1); }`;

  const SCREEN_FS = `precision mediump float;
uniform sampler2D u_screen; uniform float u_opacity; varying vec2 v_tex_pos;
void main(){ vec4 c = texture2D(u_screen, 1.0 - v_tex_pos);
  gl_FragColor = vec4(floor(255.0 * c * u_opacity) / 255.0); }`;

  const DRAW_VS = `precision mediump float;
attribute float a_index; uniform sampler2D u_particles; uniform float u_particles_res; uniform float u_point;
varying float v_mix;
void main(){
  vec4 c = texture2D(u_particles, vec2(fract(a_index / u_particles_res), floor(a_index / u_particles_res) / u_particles_res));
  vec2 pos = vec2(c.r / 255.0 + c.b, c.g / 255.0 + c.a);
  v_mix = fract(sin(a_index * 12.9898) * 43758.5453);
  gl_PointSize = u_point;
  gl_Position = vec4(2.0 * pos.x - 1.0, 1.0 - 2.0 * pos.y, 0, 1);
}`;

  const NOISE = `
vec3 hash3(vec3 p){
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}
float gnoise(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(dot(hash3(i), f), dot(hash3(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
                 mix(dot(hash3(i + vec3(0,1,0)), f - vec3(0,1,0)), dot(hash3(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
             mix(mix(dot(hash3(i + vec3(0,0,1)), f - vec3(0,0,1)), dot(hash3(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
                 mix(dot(hash3(i + vec3(0,1,1)), f - vec3(0,1,1)), dot(hash3(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);
}
vec2 field(vec2 q, float t){            // q: height-normalised coords, x scaled by aspect
  vec2 p = q * u_scale; const float e = 0.03;  // single octave, forward differences: 3 noise taps keep the shader cheap to compile
  float n0 = gnoise(vec3(p, t));
  float dx = gnoise(vec3(p + vec2(e, 0.0), t)) - n0;
  float dy = gnoise(vec3(p + vec2(0.0, e), t)) - n0;
  return vec2(u_base, 0.0) + vec2(dy, -dx) / e * u_curl;
}`;

  const UPDATE_FS = `precision highp float;
uniform sampler2D u_particles; uniform float u_rand_seed; uniform float u_speed; uniform float u_drop;
uniform float u_time; uniform float u_aspect; uniform float u_scale; uniform float u_base; uniform float u_curl;
uniform vec3 u_mouse; varying vec2 v_tex_pos;
${NOISE}
const vec3 rc = vec3(12.9898, 78.233, 4375.85453);
float rand(const vec2 co){ float t = dot(rc.xy, co); return fract(sin(t) * (rc.z + t)); }
void main(){
  vec4 c = texture2D(u_particles, v_tex_pos);
  vec2 pos = vec2(c.r / 255.0 + c.b, c.g / 255.0 + c.a);
  vec2 q = vec2(pos.x * u_aspect, pos.y);
  vec2 v = field(q, u_time);
  if (u_mouse.z > 0.5) {                 // pointer: swirl + gentle push
    vec2 m = vec2(u_mouse.x * u_aspect, u_mouse.y);
    vec2 d = q - m; float r2 = dot(d, d); float k = exp(-r2 / 0.012);
    v += (vec2(-d.y, d.x) * 9.0 + d * 4.0) * k;
  }
  vec2 off = vec2(v.x / u_aspect, v.y) * 0.0012 * u_speed;
  pos = fract(1.0 + pos + off);
  vec2 seed = (pos + v_tex_pos) * u_rand_seed;
  float drop = step(1.0 - u_drop, rand(seed));
  pos = mix(pos, vec2(rand(seed + 1.3), rand(seed + 2.1)), drop);
  gl_FragColor = vec4(fract(pos * 255.0), floor(pos * 255.0) / 255.0);
}`;

  const DRAW_FS = `precision mediump float;
uniform vec3 u_c1; uniform vec3 u_c2; uniform float u_alpha; varying float v_mix;
void main(){
  float s = v_mix * v_mix;                  // most particles lean to the accent colour
  vec3 col = mix(u_c1, u_c2, s);
  float a = u_alpha * (0.6 + 0.4 * s);
  gl_FragColor = vec4(col * a, a);
}`;

  // 编译分两步：begin 只提交编译/链接、不查状态（查状态会让主线程干等编译完）；
  // finish 在编译完成后再查错并取出属性/uniform 位置。配合 KHR_parallel_shader_compile 逐帧询问是否完成。
  function begin(gl, vs, fs) {
    const p = gl.createProgram();
    const a = gl.createShader(gl.VERTEX_SHADER), b = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(a, vs); gl.compileShader(a); gl.shaderSource(b, fs); gl.compileShader(b);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
    return { p, a, b };
  }
  function finish(gl, h) {
    if (!gl.getProgramParameter(h.p, gl.LINK_STATUS))
      throw new Error(gl.getShaderInfoLog(h.a) || gl.getShaderInfoLog(h.b) || gl.getProgramInfoLog(h.p));
    const w = { p: h.p };
    for (let i = 0, n = gl.getProgramParameter(h.p, gl.ACTIVE_ATTRIBUTES); i < n; i++) { const x = gl.getActiveAttrib(h.p, i); w[x.name] = gl.getAttribLocation(h.p, x.name); }
    for (let i = 0, n = gl.getProgramParameter(h.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const x = gl.getActiveUniform(h.p, i); w[x.name] = gl.getUniformLocation(h.p, x.name); }
    return w;
  }
  function tex(gl, data, w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return t;
  }
  // ---------------------------------------------------------------- 渲染核心（不碰 DOM，主线程和 Worker 共用）
  function WindCore(canvas, o) {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const par = gl.getExtension('KHR_parallel_shader_compile');
    const SH = { draw: begin(gl, DRAW_VS, DRAW_FS), screen: begin(gl, QUAD_VS, SCREEN_FS), update: begin(gl, QUAD_VS, UPDATE_FS) };
    let P = null;
    const compiled = () => !par || Object.values(SH).every(h => gl.getProgramParameter(h.p, par.COMPLETION_STATUS_KHR));
    const link = () => { P = { draw: finish(gl, SH.draw), screen: finish(gl, SH.screen), update: finish(gl, SH.update) }; };
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    const fb = gl.createFramebuffer();
    let res = 0, n = 0, st0, st1, idx, bg, scr, W = 0, H = 0, dpr = 1;
    let c1 = [0.1, 0.7, 0.8], c2 = [0.1, 0.3, 0.7];
    const mouse = { x: 0, y: 0, on: 0 };
    const nextFrame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : f => setTimeout(() => f(performance.now()), 16);
    const cancelFrame = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout;

    function particles(count) {
      res = Math.ceil(Math.sqrt(count)); n = res * res;
      const s = new Uint8Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.floor(Math.random() * 256);
      st0 = tex(gl, s, res, res); st1 = tex(gl, s, res, res);
      const ind = new Float32Array(n); for (let i = 0; i < n; i++) ind[i] = i;
      idx = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, idx); gl.bufferData(gl.ARRAY_BUFFER, ind, gl.STATIC_DRAW);
    }
    function resize(cssW, cssH, ratio) {
      dpr = Math.min(ratio || 1, 2);
      W = Math.max(1, Math.round(cssW * dpr)); H = Math.max(1, Math.round(cssH * dpr));
      canvas.width = W; canvas.height = H;
      const empty = new Uint8Array(W * H * 4);
      bg = tex(gl, empty, W, H); scr = tex(gl, empty, W, H);
      particles(Math.min(65536, Math.round(cssW * cssH * o.density)));
    }
    function attr(buf, loc, size) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); }
    function bindTex(t, unit) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
    function target(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? fb : null); if (t) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); }
    function common(p, t) {
      gl.uniform1f(p.u_time, t * 0.06); gl.uniform1f(p.u_aspect, W / H);
      gl.uniform1f(p.u_scale, o.scale); gl.uniform1f(p.u_base, o.base); gl.uniform1f(p.u_curl, o.curl);
    }
    function quadTex(t, opacity) {
      const p = P.screen; gl.useProgram(p.p); attr(quad, p.a_pos, 2);
      bindTex(t, 2); gl.uniform1i(p.u_screen, 2); gl.uniform1f(p.u_opacity, opacity);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    function frame(t) {
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      // 1. 屏幕纹理 = 上一帧 × 淡出 + 新粒子
      target(scr); gl.viewport(0, 0, W, H);
      quadTex(bg, o.fade);
      const d = P.draw; gl.useProgram(d.p); attr(idx, d.a_index, 1);
      bindTex(st0, 1); gl.uniform1i(d.u_particles, 1); gl.uniform1f(d.u_particles_res, res);
      gl.uniform1f(d.u_point, 1.3 * dpr); gl.uniform1f(d.u_alpha, o.alpha);
      gl.uniform3fv(d.u_c1, c1); gl.uniform3fv(d.u_c2, c2);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, n);
      gl.disable(gl.BLEND);
      // 2. 上屏（预乘透明，直接覆盖）
      target(null); gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      quadTex(scr, 1.0);
      [bg, scr] = [scr, bg];
      // 3. 更新粒子位置
      target(st1); gl.viewport(0, 0, res, res);
      const u = P.update; gl.useProgram(u.p); attr(quad, u.a_pos, 2);
      bindTex(st0, 1); gl.uniform1i(u.u_particles, 1);
      gl.uniform1f(u.u_rand_seed, Math.random()); gl.uniform1f(u.u_speed, o.speed); gl.uniform1f(u.u_drop, o.drop);
      gl.uniform3f(u.u_mouse, mouse.x, mouse.y, mouse.on);
      common(u, t);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      [st0, st1] = [st1, st0];
    }
    let raf = 0, visible = true, stopped = false, t0 = 0;
    function tick(now) {
      raf = 0; if (stopped) return;
      if (!P) {                                 // 着色器还在编译：这一帧什么都不画
        if (!compiled()) { raf = nextFrame(tick); return; }
        link(); t0 = now;
      }
      frame((now - t0) / 1000); if (visible) raf = nextFrame(tick);
    }
    return {
      resize,
      pointer(x, y, on) { mouse.x = x; mouse.y = y; mouse.on = on; },
      colors(a, b) { c1 = a; c2 = b; },
      start(reduce) {
        if (reduce) { link(); for (let i = 0; i < 90; i++) frame(i / 60); return; }
        raf = nextFrame(tick);
      },
      visible(v) { visible = v; if (v && !raf && !stopped) raf = nextFrame(tick); },
      destroy() { stopped = true; cancelFrame(raf); const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); },
    };
  }

  // ---------------------------------------------------------------- Worker 端
  if (typeof document === 'undefined') {
    let core = null;
    self.onmessage = e => {
      const m = e.data;
      if (m.type === 'init') {
        core = WindCore(m.canvas, m.opts);
        if (!core) { self.postMessage({ type: 'nogl' }); return; }
        core.resize(m.w, m.h, m.dpr); core.colors(m.c1, m.c2); core.start(m.reduce);
      } else if (core && core[m.type]) core[m.type](...m.args);
    };
    return;
  }

  // ---------------------------------------------------------------- 主线程包装
  // WebGL 上下文创建要一百多毫秒，放进 Worker（OffscreenCanvas）就不占主线程；不支持时退回主线程。
  const SELF_SRC = document.currentScript && document.currentScript.src;
  function cssRgb(name) {
    const h = getComputedStyle(document.documentElement).getPropertyValue(name).trim().replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  window.FX = window.FX || {};
  FX.wind = function (cv, opts = {}) {
    if (opts.mask !== false) cv.classList.add('wind-mask');
    const o = Object.assign({ fade: 0.985, speed: 1, drop: 0.003, scale: 1.3, base: 1.0, curl: 0.45, alpha: 0.32, density: 0.011 }, opts);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = () => { const r = cv.getBoundingClientRect(); return [r.width, r.height, window.devicePixelRatio || 1]; };
    const colors = () => [cssRgb('--accent'), cssRgb('--brand')];
    let send, core = null, worker = null;
    const canWorker = SELF_SRC && location.protocol !== 'file:' && 'transferControlToOffscreen' in cv && typeof Worker === 'function';
    if (canWorker) {
      try {
        worker = new Worker(SELF_SRC);
        const off = cv.transferControlToOffscreen();
        const [w, h, dpr] = size(), [c1, c2] = colors();
        const { mask, ...plain } = o;
        worker.postMessage({ type: 'init', canvas: off, opts: plain, w, h, dpr, c1, c2, reduce }, [off]);
        worker.onmessage = e => { if (e.data.type === 'nogl') worker.terminate(); };
        send = (type, ...args) => worker.postMessage({ type, args });
      } catch (e) { if (worker) worker.terminate(); worker = null; }
    }
    if (!worker) {
      core = WindCore(cv, o);
      if (!core) return FX.flow ? FX.flow(cv, opts) : () => {};
      const [w, h, dpr] = size(); core.resize(w, h, dpr); core.colors(...colors()); core.start(reduce);
      send = (type, ...args) => core[type](...args);
    }
    const host = cv.parentElement;
    const onMove = e => { const r = cv.getBoundingClientRect(); send('pointer', (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 1); };
    const onLeave = () => send('pointer', 0, 0, 0);
    host.addEventListener('pointermove', onMove); host.addEventListener('pointerleave', onLeave);
    const ro = new ResizeObserver(() => send('resize', ...size())); ro.observe(cv);
    const io = new IntersectionObserver(es => send('visible', es[0].isIntersecting)); io.observe(cv);
    const mo = new MutationObserver(() => send('colors', ...colors()));      // 切换配色
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette'] });
    return () => {
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      if (worker) worker.terminate(); else core.destroy();
    };
  };
})();
