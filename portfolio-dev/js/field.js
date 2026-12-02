/* 陈默主页 · 着色器背景（WebGL2）：域扭曲 fbm 生成等高线流场，光标处隆起变亮，滚动推动相位、滚速加剧扰动 */
window.MochenField = function (canvas, opts) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
  const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uScroll; uniform float uVel; uniform float uScale; uniform float uSpeed; uniform vec3 uAcc; uniform float uAlpha; uniform float uOct;
out vec4 o;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { if (float(i) >= uOct) break; s += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }
void main() {
  vec2 fc = gl_FragCoord.xy; vec2 uv = fc / uRes.y;
  vec2 m = vec2(uMouse.x, uRes.y - uMouse.y) / uRes.y;
  float t = uTime * 0.04 * uSpeed;
  vec2 p = uv * uScale + vec2(0.0, uScroll * 0.00045 * uScale);
  float md = length(uv - m); float bump = exp(-md * md * 22.0);
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 1.4), fbm(p + 3.0 * q + vec2(8.3, 2.8) - t));
  float f = fbm(p + 2.4 * r + uVel * 0.004) + bump * 0.22;
  float L = f * 16.0; float w = fwidth(L);
  float d = 0.5 - abs(fract(L) - 0.5);
  float line = 1.0 - smoothstep(0.0, w * 1.3, d);
  float L4 = L / 4.0; float major = 1.0 - smoothstep(0.0, fwidth(L4) * 1.6, 0.5 - abs(fract(L4) - 0.5));
  float a = line * (0.085 + 0.42 * bump + 0.06 * r.x) + major * 0.035 + bump * 0.035;
  a *= uAlpha;
  o = vec4(uAcc * a, a);
}`;
  const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
  const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; const u = (k) => U[k] ?? (U[k] = gl.getUniformLocation(pr, k));
  const dpr = opts.dpr || 1; let W = 0, H = 0;
  const resize = () => { W = innerWidth; H = innerHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height); };
  resize(); addEventListener('resize', resize);
  const st = { scale: 2.2, speed: 1, alpha: 1, acc: [0.37, 0.92, 0.83] };
  const draw = (time, mx, my, scroll, vel) => {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u('uRes'), W * dpr, H * dpr); gl.uniform1f(u('uTime'), time); gl.uniform2f(u('uMouse'), mx * dpr, my * dpr);
    gl.uniform1f(u('uScroll'), scroll); gl.uniform1f(u('uVel'), vel); gl.uniform1f(u('uScale'), st.scale); gl.uniform1f(u('uSpeed'), st.speed);
    gl.uniform3fv(u('uAcc'), st.acc); gl.uniform1f(u('uAlpha'), st.alpha); gl.uniform1f(u('uOct'), opts.octaves || 5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return { st, draw, resize };
};
