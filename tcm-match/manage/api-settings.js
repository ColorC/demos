const STORAGE = "tcm-personal-api-keys-v1";
const fields = ["deepseek", "siliconflow", "shennong"];

export function createApiSettings() {
  if (!window.__TAURI__) return { keys: () => ({}), open: () => {}, setDefaults: () => {} };
  const root = document.querySelector("#api-settings"), form = document.querySelector("#api-key-form");
  const remember = document.querySelector("#remember-api-keys"), status = document.querySelector("#api-key-status"), message = document.querySelector("#api-key-message");
  const input = (name) => form.elements.namedItem(name);
  let defaults = {};
  const values = () => Object.fromEntries(fields.map((name) => [name, input(name).value.trim()]).filter(([, v]) => v));
  function updateStatus() {
    const count = Object.keys(values()).length;
    status.textContent = count ? `已填写 ${count} 项` : defaults.deepseek && defaults.siliconflow ? "使用演示服务配置" : "未填写";
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) || "null");
    if (saved && typeof saved === "object") {
      for (const name of fields) if (typeof saved[name] === "string") input(name).value = saved[name];
      remember.checked = true;
    }
  } catch { /* 存储被禁用时仍可临时使用 */ }

  function apply(showMessage = false) {
    const keys = values();
    try {
      if (remember.checked && Object.keys(keys).length) localStorage.setItem(STORAGE, JSON.stringify(keys));
      else localStorage.removeItem(STORAGE);
      if (showMessage) message.textContent = remember.checked && Object.keys(keys).length ? "已保存到本浏览器。" : "已应用，仅在当前页面使用。";
    } catch {
      message.textContent = "浏览器未允许保存，密钥仍可在当前页面使用。";
    }
    updateStatus();
    return keys;
  }
  form.addEventListener("submit", (e) => { e.preventDefault(); apply(true); });
  form.addEventListener("input", () => { message.textContent = ""; updateStatus(); });
  remember.addEventListener("change", () => {
    if (!remember.checked) { try { localStorage.removeItem(STORAGE); } catch {} }
  });
  document.querySelector("#clear-api-keys").addEventListener("click", () => {
    for (const name of fields) input(name).value = "";
    remember.checked = false;
    try { localStorage.removeItem(STORAGE); } catch {}
    updateStatus(); message.textContent = "已清除本页及本浏览器保存的密钥。";
  });
  updateStatus();
  return {
    keys: () => apply(),
    open: () => { root.open = true; input("deepseek").focus(); },
    setDefaults(providers = {}) {
      defaults = providers;
      for (const name of fields) {
        const note = document.querySelector(`#${name}-key-note`);
        note.textContent = providers[name] ? "留空使用演示服务配置。" : name === "shennong" ? "选填，用于补查未内置的药典资料。" : "生成资料前需要填写。";
      }
      updateStatus();
    },
  };
}
