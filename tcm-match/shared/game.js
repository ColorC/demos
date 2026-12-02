// 两个原型共用的翻牌逻辑：8 个位置、4 种药材各 2 张；只管状态，画面交给各原型。

export function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickLocal(herbs, count) {
  const toxic = shuffle(herbs.filter((h) => h.toxic));
  const rest = shuffle(herbs.filter((h) => !h.toxic));
  const picked = toxic.length ? [toxic[0]] : [];
  for (const h of shuffle([...toxic.slice(1), ...rest])) {
    if (picked.length >= count) break;
    picked.push(h);
  }
  return shuffle(picked);
}

import { prepareHerb } from "./keybg.js";

// 先问 Node 后端；静态托管（没有后端）时退回本地 herbs.json，同样的抽取规则。
export async function loadHerbs(count = 4) {
  // 静态托管没有接口：runtime.json 写 api:false，就不去请求 /api 以免控制台 404；
  // Node 服务（server/server.js）会把这个文件改答 api:true。
  let api = false;
  try { api = (await (await fetch("../shared/runtime.json", { cache: "no-store" })).json()).api === true; } catch (_) {}
  if (api) try {
    const r = await fetch(`../api/herbs?count=${count}`, { cache: "no-store" });
    if (r.ok && (r.headers.get("content-type") || "").includes("json")) {
      const data = await r.json();
      if (data.herbs && data.herbs.length) return { ...data, herbs: await Promise.all(data.herbs.map(prepareHerb)), from: "api" };
    }
  } catch (_) {}
  const r = await fetch("../shared/herbs.json");
  const pool = await r.json();
  let references = {};
  try { references = (await (await fetch("../shared/references.json")).json()).items || {}; } catch { /* 无资料扩展 */ }
  return { source: pool.source, herbs: pickLocal(pool.herbs, count).map((h) => ({ ...h, ...references[h.latin] })), from: "static" };
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * createGame({ herbs, onReveal, onMatch, onMismatch, onWin })
 *  onReveal(slot, herb)        翻开一张（返回 Promise 时等它）
 *  onMatch(a, b, herb)         两张相同；返回的 Promise 结束后才能继续翻
 *  onMismatch(a, b)            两张不同；画面负责翻回，Promise 结束后解锁
 *  onWin(stats)                全部配完
 */
export function createGame({ herbs, onReveal, onMatch, onMismatch, onWin, mismatchDelay = 700 }) {
  const deck = shuffle([...herbs, ...herbs]).map((herb, slot) => ({ slot, herb, state: "hidden" }));
  let first = null;
  let busy = false;
  let moves = 0;
  let pairs = 0;
  const started = Date.now();
  let skipWait = null;   // 两张不同、等待翻回期间：再点一下立刻收起
  let pairOpen = false;  // 第二张已点、结果未定（翻开动画中）
  let skipEarly = false; // 翻开动画中就点了：一判定为不同就立刻收起

  // 可被打断的等待
  function waitOrSkip(ms) {
    if (skipEarly) { skipEarly = false; return Promise.resolve(true); }
    return new Promise((resolve) => {
      const t = setTimeout(done, ms);
      function done(skipped) { clearTimeout(t); skipWait = null; resolve(skipped === true); }
      skipWait = () => done(true);
    });
  }
  function skip() {
    if (skipWait) { skipWait(); return true; }
    if (pairOpen) { skipEarly = true; return true; }
    return false;
  }

  async function flip(slot) {
    const card = deck[slot];
    if (skip()) return false;          // 等待翻回时的这一下只用来收起
    if (busy || !card || card.state !== "hidden") return false;
    card.state = "shown";
    if (!first) {
      // 第一张翻开的动画不锁输入：玩家可以紧接着点第二张
      first = card;
      card.revealing = Promise.resolve(onReveal?.(slot, card.herb));
      return true;
    }
    busy = true;
    const a = first;
    first = null;
    moves += 1;
    pairOpen = true; skipEarly = false;
    await Promise.all([a.revealing, onReveal?.(slot, card.herb)]);
    pairOpen = false;
    if (a.herb.id === card.herb.id) {
      skipEarly = false;
      a.state = card.state = "matched";
      pairs += 1;
      await onMatch?.(a.slot, card.slot, card.herb, { moves, pairs });
      if (pairs === herbs.length) await onWin?.({ moves, pairs, seconds: Math.round((Date.now() - started) / 1000), herbs });
    } else {
      const fast = await waitOrSkip(mismatchDelay);
      skipEarly = false;
      a.state = card.state = "hidden";
      await onMismatch?.(a.slot, card.slot, { fast });   // fast：玩家点了一下，收起动画也加快
    }
    busy = false;
    return true;
  }

  // 页面上任意位置点一下也能收起
  document.addEventListener("pointerdown", () => skip(), true);
  return { deck, flip, skip, get moves() { return moves; }, get pairs() { return pairs; }, get busy() { return busy; } };
}

// 小工具：按 1 钱 ≈ 3.125 克（十六两制）把克数换成钱数的读法
export function gramsToQian(g) {
  const q = Math.round((g / 3.125) * 2) / 2;
  const cn = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
  const whole = Math.floor(q);
  const half = q - whole >= 0.5;
  const head = whole <= 10 ? cn[whole] : String(whole);
  return `${whole ? head + "钱" : ""}${half ? "五分" : ""}` || "少许";
}

export function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
