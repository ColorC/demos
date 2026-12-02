// 把页面上所有 .redo 按钮填成旋转箭头图标；点击时转一圈
const ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>`;
export function mountRedo(root = document) {
  for (const b of root.querySelectorAll(".redo")) {
    if (!b.querySelector("svg")) b.insertAdjacentHTML("afterbegin", ICON);
    b.addEventListener("click", () => {
      b.classList.remove("spin"); void b.offsetWidth; b.classList.add("spin");
    });
  }
}
mountRedo();
