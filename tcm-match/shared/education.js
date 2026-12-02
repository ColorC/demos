export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const text = (s) => String(s || "").replace(/[。；;\s]+$/, "");
const sentence = (s) => s ? text(s) + "。" : "";

export function educationRows(h) {
  const ph = h.pharmacopoeia || {}, e = h.education || {};
  const nature = [ph.味 && `味${text(ph.味).replace(/^味/, "")}`, ph.性 && `性${text(ph.性).replace(/^性/, "")}`].filter(Boolean).join("，");
  return [
    ["性味归经", e.natureMeridians || sentence(nature) + sentence(ph.归经)],
    ["功效", e.effects || ph.功能 || "资料待补充。"],
    ["鉴别特征", e.identification || "尚未收录可核对的鉴别特征。"],
  ];
}

export function referenceGallery(h, { compact = false } = {}) {
  const refs = h.referenceImages || {};
  return `<div class="reference-gallery${compact ? " compact" : ""}">${["plant", "material"].map((role) => {
    const r = refs[role], label = role === "plant" ? "原植物" : "饮片／药材";
    if (!r?.src) return `<figure class="reference-figure missing"><div class="photo-empty">${label}<br><small>照片待补充</small></div>${compact ? "" : `<figcaption>${label}</figcaption>`}</figure>`;
    const caption = r.caption || label + (r.kind === "photo" ? "实拍" : "参考插图");
    const img = `<img src="${esc(compact ? r.thumb || r.src : r.src)}" alt="${esc(h.name + caption)}" loading="lazy" decoding="async">`;
    return `<figure class="reference-figure">${compact ? img : `<a class="photo-link" href="${esc(r.src)}" target="_blank" rel="noopener" aria-label="放大${esc(h.name + caption)}">${img}</a>`}
      ${compact ? "" : `<figcaption><b>${esc(caption)}</b><span>${esc(r.author)} · ${r.sourceUrl ? `<a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener">来源</a>` : ""}${r.licenseUrl && r.licenseUrl !== r.sourceUrl ? ` · <a href="${esc(r.licenseUrl)}" target="_blank" rel="noopener">${esc(r.license)}</a>` : ""}</span></figcaption>`}</figure>`;
  }).join("")}</div>`;
}

export function bindReferenceImages(root) {
  root.querySelectorAll(".reference-figure img").forEach((img) => img.addEventListener("error", () => {
    const slot = img.closest(".reference-figure"), alt = img.alt;
    const a = img.closest(".photo-link");
    (a || img).outerHTML = `<div class="photo-empty">${esc(alt)}<br><small>图片暂不可用</small></div>`;
    slot.classList.add("missing");
  }, { once: true }));
}
