// 首屏前就套上上次的皮肤，避免闪一下（独立文件，Tauri 的 CSP 不允许内联脚本）
try { document.documentElement.dataset.skin = localStorage.getItem('ld_skin') || 'candy'; } catch (e) { document.documentElement.dataset.skin = 'candy'; }
