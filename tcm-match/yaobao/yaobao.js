import { loadHerbs, createGame, wait, prefersReducedMotion } from "../shared/game.js";
import { educationRows, referenceGallery, bindReferenceImages } from "../shared/education.js";

const reduced = prefersReducedMotion();
const $ = (s) => document.querySelector(s);
const grid = $("#grid");
const CLOSED = 180;           // 合上时纸角正好翻平压在包上（层次靠 translateZ 分开）
const OPEN = 7;               // 拆开后纸角不完全贴桌，略翘
const ZS = { b: 0.4, t: 0.8, l: 1.2, r: 1.6 };   // 折叠先后：先下后上，再左右
let game = null;
const packs = [];

function esc(s) { return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }

/* ---------- 一个药包 ---------- */
function makePack(slot) {
  const cell = document.createElement("div");
  cell.className = "cell";
  cell.innerHTML = `
    <div class="pack" tabindex="0" role="button" aria-label="第${slot + 1}包">
      <div class="shadow"></div>
      <div class="center"><img alt=""></div>
      ${["b", "t", "l", "r"].map((k) => `<div class="flap f-${k}"><i class="in"></i><i class="out"></i><i class="shade"></i></div>`).join("")}
      <div class="rim"></div>
      <div class="label"><span class="seal">仝仁</span></div>
      <div class="cords"><i class="cord h"></i><i class="cord v"></i><i class="tail a"></i><i class="tail b"></i><i class="loop a"></i><i class="loop b"></i><i class="knot"></i></div>
      <img class="skin" src="../shared/ui/packet.webp" alt="">
    </div>`;
  const el = cell.querySelector(".pack");
  el.style.setProperty("--tilt", `${(Math.random() * 6 - 3).toFixed(1)}deg`);
  el.style.setProperty("--ltilt", `${(Math.random() * 6 - 3).toFixed(1)}deg`);
  el.style.setProperty("--bx", `${Math.round(Math.random() * 500)}px`);
  el.style.setProperty("--by", `${Math.round(Math.random() * 500)}px`);
  const p = {
    slot, cell, el,
    img: el.querySelector(".center img"),
    label: el.querySelector(".label"),
    cords: el.querySelector(".cords"),
    flaps: Object.fromEntries(["t", "b", "l", "r"].map((k) => [k, { k, node: el.querySelector(`.f-${k}`), a: CLOSED, v: 0, target: CLOSED }])),
    raf: 0,
  };
  for (const f of Object.values(p.flaps)) drawFlap(f);
  el.addEventListener("click", () => game && game.flip(slot));
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); game && game.flip(slot); } });
  return p;
}

function drawFlap(f) {
  const a = f.a;
  const rot = { t: `rotateX(${-a}deg)`, b: `rotateX(${a}deg)`, l: `rotateY(${a}deg)`, r: `rotateY(${-a}deg)` }[f.k];
  f.node.style.transform = `translateZ(${ZS[f.k]}px) ${rot}`;
  // 翻到一半时内面背光最暗，躺平后只剩一点折痕阴影
  const s = a < 90 ? 0.12 + 0.7 * Math.sin((a * Math.PI) / 180) : 0;
  f.node.style.setProperty("--shade", s.toFixed(3));
}

function drawOpenness(p) {
  const avg = Object.values(p.flaps).reduce((t, f) => t + f.a, 0) / 4;
  p.el.style.setProperty("--open", (1 - (avg - OPEN) / (CLOSED - OPEN)).toFixed(3));
}

// 纸角弹簧：拆开时冲过一点再弹回（桌面挡住，不会穿下去）；包回时轻压一下
function runFlaps(p) {
  cancelAnimationFrame(p.raf);
  let last = performance.now();
  return new Promise((resolve) => {
    const step = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000); last = now;
      let moving = false;
      for (const f of Object.values(p.flaps)) {
        if (f.delay > 0) { f.delay -= dt; moving = true; continue; }
        const opening = f.target < 90;
        const k = opening ? 70 : 95, c = opening ? 7.5 : 11;
        f.v += (-k * (f.a - f.target) - c * f.v) * dt;
        f.a += f.v * dt;
        if (f.a < 0.5) { f.a = 0.5; f.v = -f.v * 0.32; }       // 碰到桌面回弹
        if (f.a > 180) { f.a = 180; f.v = -f.v * 0.25; }   // 压到纸包上
        drawFlap(f);
        if (Math.abs(f.a - f.target) > 0.35 || Math.abs(f.v) > 3) moving = true;
      }
      drawOpenness(p);
      if (moving) p.raf = requestAnimationFrame(step);
      else resolve();
    };
    p.raf = requestAnimationFrame(step);
  });
}

function setFlaps(p, target, order, stagger) {
  order.forEach((k, i) => {
    const f = p.flaps[k];
    f.target = target;
    f.delay = (i * stagger) / 1000;
    f.v = target < 90 ? -260 : 200;   // 手上一掀 / 一折的初速度（度/秒）
  });
  if (reduced) {
    for (const f of Object.values(p.flaps)) { f.a = target; f.v = 0; f.delay = 0; drawFlap(f); }
    drawOpenness(p);
    return Promise.resolve();
  }
  return runFlaps(p);
}

// 解绳：结松开，两道绳往两侧滑落；药方小笺被拨到一边
function untie(p) {
  if (reduced) { p.cords.style.opacity = 0; p.label.style.opacity = 0; return Promise.resolve(); }
  const d = 420;
  const anims = [
    p.cords.querySelector(".knot").animate([{ transform: "translate(-50%,-50%) scale(1)" }, { transform: "translate(-50%,-50%) scale(1.25)", opacity: 0 }], { duration: 260, fill: "forwards" }),
    p.cords.querySelector(".tail.a").animate([{ opacity: 1 }, { opacity: 0, transform: "rotate(60deg) translateX(20%)" }], { duration: 280, fill: "forwards" }),
    p.cords.querySelector(".tail.b").animate([{ opacity: 1 }, { opacity: 0, transform: "rotate(150deg) translateX(20%)" }], { duration: 280, fill: "forwards" }),
    ...[...p.cords.querySelectorAll(".loop")].map((n) => n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" })),
    p.cords.querySelector(".cord.h").animate([{ transform: "none" }, { transform: "translateX(45%) translateY(18%) rotate(4deg)", opacity: 0 }], { duration: d, delay: 120, easing: "cubic-bezier(.5,0,.7,1)", fill: "forwards" }),
    p.cords.querySelector(".cord.v").animate([{ transform: "none" }, { transform: "translateY(45%) translateX(-12%) rotate(-5deg)", opacity: 0 }], { duration: d, delay: 160, easing: "cubic-bezier(.5,0,.7,1)", fill: "forwards" }),
    p.label.animate([{ opacity: 1 }, { transform: "translate(40%, -95%) translateZ(2.4px) rotate(14deg)", opacity: 0 }], { duration: 380, delay: 60, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" }),
  ];
  p.untied = anims;
  return wait(300);
}

function retie(p) {
  if (reduced) { p.cords.style.opacity = 1; p.label.style.opacity = 1; return Promise.resolve(); }
  for (const a of p.untied || []) a.reverse();
  return wait(460).then(() => { for (const a of p.untied || []) a.cancel(); p.untied = null; });
}

async function openPack(p, herb) {
  p.img.src = herb.illus;
  p.el.classList.add("busy", "skinoff");   // 捆好的写实药包图淡出，换成能拆的纸角
  await wait(reduced ? 0 : 160);
  p.cell.classList.add("is-open");
  await untie(p);
  await setFlaps(p, OPEN, ["r", "l", "t", "b"], 110);
  p.el.classList.remove("busy");
}

async function wrapPack(p, fast = false) {
  p.el.classList.add("busy");
  if (fast) {   // 玩家点了一下：纸角不再一片片折，直接盖回捆好的药包
    for (const f of Object.values(p.flaps)) { f.a = f.target = CLOSED; f.v = 0; drawFlap(f); }
    drawOpenness(p);
  } else await setFlaps(p, CLOSED, ["b", "t", "l", "r"], 55);
  // 纸角合上后直接盖回捆好的药包图，绳子在图下面瞬间复位，不再等系绳动画
  p.el.classList.remove("skinoff");
  for (const an of p.untied || []) an.cancel(); p.untied = null;
  p.cell.classList.remove("is-open");
  p.el.classList.remove("busy");
}

/* ---------- 药方笺 ---------- */
function renderFang(herb) {
  const ph = herb.pharmacopoeia;
  $("#fang-photos").innerHTML = referenceGallery(herb);
  bindReferenceImages($("#fang-photos"));
  const rows = educationRows(herb);
  $("#fang-text").innerHTML = `
    <header><h2 id="fang-name">${esc(herb.name)}</h2><div class="latin">${esc(herb.latin)}</div>${herb.toxic ? `<span class="seal toxic-seal">有毒</span>` : ""}</header>
    <dl>${rows.map(([k, v], i) => `<dt class="line" style="animation-delay:${0.35 + i * 0.12}s">${k}</dt><dd class="line" style="animation-delay:${0.4 + i * 0.12}s">${esc(v)}</dd>`).join("")}</dl>
    ${herb.toxic ? `<p class="warn line" style="animation-delay:${0.5 + rows.length * 0.12}s">${esc(herb.warning || ph.毒性)}</p>` : ""}
    ${herb.education?.sourceUrl ? `<p class="education-source"><a href="${esc(herb.education.sourceUrl)}" target="_blank" rel="noopener">科普与性状资料来源</a></p>` : ""}`;
}

async function onMatch(a, b, herb) {
  await wait(reduced ? 0 : 450);
  renderFang(herb);
  const modal = $("#fang");
  modal.hidden = false;
  await new Promise((r) => { $("#fang-close").onclick = r; });
  modal.classList.add("closing");
  await wait(300);
  modal.hidden = true; modal.classList.remove("closing");
  for (const s of [a, b]) packs[s].el.classList.add("matched");
  await Promise.all([wrapPack(packs[a]), wrapPack(packs[b])]);
  for (const s of [a, b]) {
    const L = packs[s].label;
    L.className = "label named" + (herb.name.length >= 3 ? " len3" : "");
    L.textContent = herb.name;
    packs[s].el.setAttribute("aria-label", `${herb.name}，已配`);
    L.animate([{ transform: "translate(-50%,-50%) translateZ(2.4px) scale(1.3) rotate(-8deg)", opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "cubic-bezier(.3,1.4,.5,1)" });
  }
}

async function onWin(stats) {
  await wait(600);
  $("#done-list").innerHTML = stats.herbs.map((h) => `<li class="${h.toxic ? "toxic" : ""}">${esc(h.name)}</li>`).join("");
  $("#done").hidden = false;
}

async function newRound() {
  $("#done").hidden = true;
  const data = await loadHerbs(4);
  grid.innerHTML = "";
  packs.length = 0;
  for (let i = 0; i < 8; i++) {
    const p = makePack(i);
    packs.push(p);
    grid.appendChild(p.cell);
  }
  game = createGame({
    herbs: data.herbs,
    onReveal: (slot, herb) => openPack(packs[slot], herb),
    onMismatch: (a, b, { fast } = {}) => Promise.all([wrapPack(packs[a], fast), wrapPack(packs[b], fast)]),
    onMatch,
    onWin,
    mismatchDelay: 800,
  });
  for (const h of data.herbs) { const im = new Image(); im.src = h.illus; }
  window.__deck = game.deck; window.__game = game; window.__test = { card: ".pack", close: "#fang-close" }; // 自动化验收用
}

$("#restart").addEventListener("click", newRound);
$("#again").addEventListener("click", newRound);
newRound();
