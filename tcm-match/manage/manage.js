import { educationRows, referenceGallery, bindReferenceImages } from "../shared/education.js";
import { createApiSettings } from "./api-settings.js?v=20261115-builtins2";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let db = { herbs: [] };
let library = [];
let selected = "";
const apiSettings = createApiSettings();
// 文字资料内置在网页里：药典条目 + 历代本草（没有后端也能看）
const loadStatic = (f) => fetch(`../shared/${f}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const textDb = Promise.all([loadStatic("chp2020.json"), loadStatic("classics.json"), loadStatic("references.json")]).then(([chp, cls, refs]) => ({ chp: chp?.items || {}, cls: cls || { books: [], entries: {} }, refs: refs?.items || {} }));
const PH_ROWS = (ph) => [
  ["性味", [ph.味, ph.性].filter(Boolean).map((s) => s.replace(/。$/, "")).join("，") + "。"],
  ["毒性", ph.毒性], ["归经", ph.归经], ["功效", ph.功能], ["主治", ph.主治],
  ["用量", [ph.用量, ph.用法 && ph.用法 !== "无。" ? ph.用法 : ""].join("")], ["注意", ph.注意],
].filter(([, v]) => v && v !== "。");
const dl = (rows) => `<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
function classicsHtml(cls, latin) {
  const order = (e) => ["shennong", "mingyi", "jizhu", "bencao", "beiyao"].indexOf(e.book) >>> 0;   // 按成书先后
  const list = [...(cls.entries?.[latin] || [])].sort((a, b) => order(a) - order(b));
  if (!list.length) return "";
  return `<details class="classics"><summary>历代本草</summary>${list.map((e) => {
    const bk = (cls.books || []).find((b) => b.id === e.book) || { title: e.book };
    const body = e.fields && Object.keys(e.fields).length ? Object.entries(e.fields).map(([k, v]) => `<p><b>${esc(k)}</b>${esc(String(v).replace(new RegExp(`^${k}[：:，]?`), ""))}</p>`).join("") : `<p>${esc(e.text || "")}</p>`;
    const title = `《${esc(bk.title)}》<small>${esc([bk.dynasty && `〔${bk.dynasty}〕${bk.author || ""}`, e.juan].filter(Boolean).join(" · "))}</small>${e.heading ? ` ${esc(e.heading)}` : ""}`;
    return `<article><h4>${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${title}</a>` : title}</h4>${body}</article>`;
  }).join("")}</details>`;
}
const LS = "tcm-admin-code";
const getCode = () => { try { return localStorage.getItem(LS) || ""; } catch { return ""; } };
const setCode = (v) => { try { localStorage.setItem(LS, v); } catch { /* 无痕模式 */ } };

async function api(path, opt = {}) {
  const r = await fetch(`../api/${path}`, { ...opt, headers: { "content-type": "application/json", "x-admin-code": $("#gen-code").value || getCode(), ...(opt.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

/* ---------- 已收录 ---------- */
async function loadDb() {
  const r = await api("herb-db");
  if (!r.ok) { $("#list").innerHTML = `<p class="hint">读不到药材库：服务没有启动。</p>`; return; }
  db = r.data;
  apiSettings.setDefaults(db.providers);
  $("#gen-code").hidden = !db.needCode;
  if (db.needCode && getCode()) $("#gen-code").value = getCode();
  $("#foot").textContent = db.static ? `共 ${db.herbs.length} 味（预置 ${db.herbs.filter((h) => h.preset).length} 味）· 静态演示版，药材资料与图片为预先生成 · 药典全库 616 条：神农计划 nmm-data（CC-BY-4.0）` : `共 ${db.herbs.length} 味（预置 ${db.herbs.filter((h) => h.preset).length} 味不可删除）· 今日已生成 ${db.daily.used}/${db.daily.limit} 次 · 图片 ${db.media_mb}/${db.media_limit_mb} MB · 药典全库 616 条：神农计划 nmm-data（CC-BY-4.0）`;
  const list = $("#list");
  list.innerHTML = "";
  for (const h of db.herbs) {
    const el = document.createElement("div");
    el.className = "item" + (h.key === selected ? " on" : "");
    el.innerHTML = `${referenceGallery(h, { compact: true })}<div><b>${esc(h.name)}</b>${h.toxic ? '<span class="tox">有毒</span>' : ""}<small>${esc(h.latin)}</small></div>
      ${h.preset ? '<span class="badge">预置</span>' : '<button class="del">删除</button>'}`;
    el.addEventListener("click", (e) => { if (!e.target.closest(".del")) show(h.key); });
    el.querySelector(".del")?.addEventListener("click", () => del(h));
    list.appendChild(el);
    bindReferenceImages(el);
  }
  if (!selected && db.herbs[0]) show(db.herbs[0].key);
}

async function show(key) {
  selected = key;
  document.querySelectorAll(".item").forEach((n, i) => n.classList.toggle("on", db.herbs[i]?.key === key));
  const r = await api(`herb/${key}`);
  if (!r.ok || selected !== key) return;
  const h = r.data, ph = h.pharmacopoeia || {}, T = await textDb;
  const rows = educationRows(h);
  const origin = T.chp[h.latin]?.origin;
  if (selected !== key) return;
  const sourceUrl = h.education?.sourceUrl || h.sourceUrl;
  const src = sourceUrl ? `<span class="src">据《中国药典》${esc(h.education?.edition || T.chp[h.latin]?.edition || "2020")} 年版一部，<a href="${esc(sourceUrl)}" target="_blank" rel="noopener">神农Alpha 收录</a></span>` : "";
  $("#detail").innerHTML = `
    <header><h2>${esc(h.name)}</h2><div class="alias">${esc(h.pinyin)}　<i>${esc(h.latin)}</i>${h.species ? `<br>基原：<i>${esc(h.species)}</i>` : ""}</div></header>
    ${src}
    ${referenceGallery(h)}
    ${dl(rows)}
    ${h.toxic ? `<div class="warn-band"><b>毒性：${esc((ph.毒性 || "有毒").replace(/。$/, ""))}。</b>${esc(h.warning || "")}</div>` : ""}
    <details class="original"><summary>药典详细资料</summary>${origin ? `<p class="origin">${esc(origin)}……</p>` : ""}${dl(PH_ROWS(ph))}</details>
    ${classicsHtml(T.cls, h.latin)}`;
  bindReferenceImages($("#detail"));
}

async function del(h) {
  if (!confirm(`删除「${h.name}」？它的资料和关联图片会一起删掉。`)) return;
  const r = await api(`herb/${h.key}`, { method: "DELETE" });
  if (!r.ok) { alert(r.data.error || "删除失败"); return; }
  if (selected === h.key) selected = "";
  await loadDb();
}

/* ---------- 生成 ---------- */
async function generate(name) {
  const job = $("#job");
  job.hidden = false;
  if ($("#gen-code").value) setCode($("#gen-code").value);
  job.innerHTML = `正在检索「${esc(name)}」…`;
  $("#gen-btn").disabled = true;
  try {
    const r = await api("herb/generate", { method: "POST", body: JSON.stringify({ name, keys: apiSettings.keys() }) });
    if (!r.ok) { job.innerHTML = `<span class="err">${esc(r.data.error || "生成失败")}</span>`; if (r.data.missingKeys) apiSettings.open(); return; }
    if (r.data.status === "notfound") {
      job.innerHTML = `<span class="err">《中国药典》2020 年版一部没有收载「${esc(name)}」，无法生成。</span>` +
        (r.data.suggestions.length ? `<div class="sug">相近的：${r.data.suggestions.map((s) => `<button type="button">${esc(s)}</button>`).join("")}</div>` : "");
      job.querySelectorAll(".sug button").forEach((b) => b.addEventListener("click", () => { $("#gen-name").value = b.textContent; generate(b.textContent); }));
      return;
    }
    if (r.data.status === "exists") { job.innerHTML = `<span class="ok">「${esc(r.data.herb.name)}」已经在药材库里。</span>`; show(r.data.herb.key); return; }
    const id = r.data.job;
    for (;;) {
      await new Promise((ok) => setTimeout(ok, 2000));
      const s = (await api(`job/${id}`)).data;
      const head = s.status === "done" ? `<span class="ok">「${esc(s.name)}」生成完成，已加入药材库。</span>`
        : s.status === "error" ? `<span class="err">「${esc(s.name)}」生成失败：${esc(s.error)}</span>`
        : `正在整理「${esc(s.name)}」资料与图片…`;
      job.innerHTML = head + `<ol>${(s.steps || []).map((x) => `<li>${esc(x.msg)}</li>`).join("")}</ol>`;
      if (s.status === "done") { selected = s.herb.key; await loadDb(); show(s.herb.key); loadLib(); break; }
      if (s.status === "error") break;
    }
  } catch {
    job.innerHTML = '<span class="err">连接中断，请稍后重试。</span>';
  } finally { $("#gen-btn").disabled = false; }
}
$("#gen").addEventListener("submit", (e) => { e.preventDefault(); const n = $("#gen-name").value.trim(); if (n) generate(n); });

/* ---------- 药典全库 ---------- */
async function loadLib() {
  const r = await api("library");
  library = r.ok ? r.data.items : [];
  renderLib();
}
async function libDetail(row, it) {
  const open = row.nextElementSibling?.classList.contains("lib-more");
  document.querySelectorAll(".lib-more").forEach((n) => n.remove());
  document.querySelectorAll(".row.open").forEach((n) => n.classList.remove("open"));
  if (open) return;
  const T = await textDb, m = T.chp[it.latin];
  const box = document.createElement("div");
  box.className = "lib-more";
  const ph = m?.fields || {}, tox = /毒/.test(ph.毒性 || "") && !/无毒/.test(ph.毒性 || "");
  let references = T.refs[it.latin] || {};
  if (it.have) {
    const r = await api(`herb/${it.key}`);
    if (r.ok) references = { ...references, ...r.data };
  }
  box.innerHTML = (m ? `${references.referenceImages ? referenceGallery({ name: it.name, ...references }) : ""}${dl(educationRows({ pharmacopoeia: ph, ...references }))}
      ${tox ? `<div class="warn-band"><b>毒性：${esc(ph.毒性.replace(/。$/, ""))}。</b>须在医师指导下使用，切勿自行服用。</div>` : ""}
      <p class="cite">《中国药典》${esc(m.edition || "2020")} 年版一部 · <a href="https://shennongalpha.westlake.edu.cn/zh/knowledge/${esc(m.nmm)}" target="_blank" rel="noopener">神农Alpha 条目</a></p>
      <details class="original"><summary>药典详细资料</summary>${m.origin ? `<p class="origin">${esc(m.origin)}……</p>` : ""}${dl(PH_ROWS(ph))}</details>`
    : `<p class="hint">这一条的药典原文还没有内置。</p>`) + classicsHtml(T.cls, it.latin);
  row.classList.add("open");
  row.after(box);
  bindReferenceImages(box);
}
function renderLib() {
  const q = $("#lib-q").value.trim().toLowerCase();
  const items = q ? library.filter((it) => it.name.includes(q) || it.latin.toLowerCase().includes(q) || it.en.toLowerCase().includes(q)) : library;
  const T = { plant: "植物", animal: "动物", mineral: "矿物", fungal: "菌类", algal: "藻类", chemical: "化学" };
  $("#lib-note").textContent = `《中国药典》2020 年版一部 药材和饮片 616 条，显示 ${items.length} 条；已收录 ${library.filter((i) => i.have).length} 条。点药名看药典原文与历代本草`;
  $("#lib-list").innerHTML = items.map((it) => `<div class="row"><span class="n">${it.i}</span><b>${esc(it.name)}</b><i>${esc(it.latin)}</i><span class="en">${esc(it.en)}</span><span class="t">${T[it.type] || esc(it.type)}</span>
    ${it.have ? '<span class="have">已收录</span>' : `<button type="button" data-name="${esc(it.name)}">生成</button>`}</div>`).join("");
  $("#lib-list").querySelectorAll(".row").forEach((row, k) => row.addEventListener("click", (e) => { if (!e.target.closest("button")) libDetail(row, items[k]); }));
  $("#lib-list").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    $("#gen-name").value = b.dataset.name; window.scrollTo({ top: 0, behavior: "smooth" }); generate(b.dataset.name);
  }));
}
$("#lib-q").addEventListener("input", renderLib);

document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x === t));
  $("#pane-mine").classList.toggle("on", t.dataset.tab === "mine");
  $("#pane-lib").classList.toggle("on", t.dataset.tab === "lib");
}));

loadDb();
loadLib();
