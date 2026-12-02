// 霁云造物 · 水墨着色器（原生 WebGL）
//   bg：整页背景画布。章节底色由着色器绘制，下一章的颜色以墨晕前沿 + 噪声溶解斑点向上洇开，
//       滚得越快洇得越深；前沿处颜料堆积变深，模拟宣纸水墨边。
//   fx：章节跳转转场。从点击处晕开墨团铺满屏幕，再以噪声溶解退去。
const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.02 + 17.1; a *= 0.5; } return s; }
`;
const VS = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
const BG_FS = `precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uDpr; uniform int uN;
uniform float uB[6]; uniform float uAmp[6]; uniform vec3 uC[7];
${NOISE}
void main() {
  vec2 fc = gl_FragCoord.xy / uDpr; float x = fc.x, y = uRes.y - fc.y;
  vec3 col = uC[0]; float fringe = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= uN) break;
    float fi = float(i), amp = uAmp[i];
    float n1 = fbm(vec2(x / 280.0 + fi * 7.3, uTime * 0.05 + fi));
    float tend = pow(max(0.0, fbm(vec2(x / 140.0 + fi * 5.0, 1.7 + uTime * 0.02)) - 0.46) * 2.6, 2.0);
    float n2 = fbm(vec2(x / 70.0 + fi * 3.1, y / 110.0 + uTime * 0.03));
    float edge = uB[i] - amp * (0.2 + 0.8 * n1) - amp * 1.5 * tend + (n2 - 0.5) * min(amp, 70.0);
    float d = y - edge;
    // 前沿上方的溶解斑点：越靠近前沿越密
    float ahead = clamp(1.0 + d / (amp * 0.7 + 1.0), 0.0, 1.0);
    float sp = fbm(vec2(x, y) / 9.0 + fi * 13.0);
    float m = d > 0.0 ? 1.0 : step(1.05 - ahead * 0.5, sp) * step(6.0, amp);
    if (m > 0.5) { col = uC[i + 1]; fringe = exp(-abs(d) / 10.0) * step(6.0, amp) + (d < 0.0 ? 0.6 : 0.0); }
  }
  col *= 1.0 - fringe * 0.2;
  col += (h21(floor(gl_FragCoord.xy)) - 0.5) * 0.022;
  gl_FragColor = vec4(col, 1.0);
}`;
const FX_FS = `precision highp float;
uniform vec2 uRes; uniform float uDpr; uniform float uIn; uniform float uOut; uniform vec2 uO; uniform vec3 uCol;
${NOISE}
void main() {
  vec2 fc = gl_FragCoord.xy / uDpr; fc.y = uRes.y - fc.y;
  float d = distance(fc, uO) / max(uRes.x, uRes.y);
  float f = d * 1.5 - fbm(fc / 160.0) * 0.5 - fbm(fc / 36.0) * 0.12;
  float t = uIn * 1.95 - 0.25;
  float a = smoothstep(f - 0.004, f + 0.004, t);
  float edge = exp(-abs(t - f) * 60.0) * a;
  float dis = fbm(fc / 48.0 + 3.0) * 0.75 + fbm(fc / 9.0) * 0.25;
  a *= 1.0 - smoothstep(dis - 0.03, dis + 0.03, uOut * 1.12);
  vec3 col = uCol * (1.0 - edge * 0.45) * (0.94 + 0.12 * fbm(fc / 90.0));
  gl_FragColor = vec4(col * a, a);
}`;

function program(gl, fs) {
  const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
  const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; return (n) => U[n] ?? (U[n] = gl.getUniformLocation(pr, n));
}
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

export function inkBackground(canvas, sections, { dpr = 1 } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const u = program(gl, BG_FS);
  const cols = sections.map((s) => rgb(s.dataset.bg));
  let W = 0, H = 0, vel = 0, lastY = scrollY, t0 = performance.now(), lastSig = '';
  const resize = () => { W = innerWidth; H = innerHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height); lastSig = ''; };
  resize(); addEventListener('resize', resize);
  const B = new Float32Array(6), A = new Float32Array(6), C = new Float32Array(21);
  function frame() {
    const y = scrollY; vel = vel * 0.9 + Math.abs(y - lastY) * 0.1; lastY = y;
    const tops = sections.map((s) => s.getBoundingClientRect().top);
    let k = 0; for (let i = 0; i < tops.length; i++) if (tops[i] <= 0) k = i;
    C.set(cols[k], 0); let n = 0, prev = cols[k];
    for (let j = k + 1; j < tops.length && n < 6; j++) {
      const top = tops[j]; if (top > H * 1.35) break;
      if (cols[j].every((v, i) => Math.abs(v - prev[i]) < 0.004)) continue;
      const near = Math.min(1, Math.max(0, (H * 1.15 - top) / (H * 0.85)));
      B[n] = top; A[n] = H * 0.24 * near * near * (3 - 2 * near) * (1 + Math.min(vel / 40, 0.7)); C.set(cols[j], (n + 1) * 3); prev = cols[j]; n++;
    }
    const sig = n ? 'anim' : `${k}`;
    if (!n && sig === lastSig) return; // 没有可见交界时只画一次
    lastSig = sig;
    gl.uniform2f(u('uRes'), W, H); gl.uniform1f(u('uDpr'), dpr); gl.uniform1f(u('uTime'), (performance.now() - t0) / 1000);
    gl.uniform1i(u('uN'), n); gl.uniform1fv(u('uB'), B); gl.uniform1fv(u('uAmp'), A); gl.uniform3fv(u('uC'), C);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { frame, resize };
}

export function inkTransition(canvas, { dpr = 1 } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true, alpha: true });
  if (!gl) return null;
  const u = program(gl, FX_FS); let W = 0, H = 0;
  const resize = () => { W = innerWidth; H = innerHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height); };
  resize(); addEventListener('resize', resize);
  const st = { in: 0, out: 0, x: 0, y: 0, col: rgb('#3E5957') };
  const draw = () => {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u('uRes'), W, H); gl.uniform1f(u('uDpr'), dpr); gl.uniform1f(u('uIn'), st.in); gl.uniform1f(u('uOut'), st.out);
    gl.uniform2f(u('uO'), st.x, st.y); gl.uniform3fv(u('uCol'), st.col); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return { st, draw };
}
