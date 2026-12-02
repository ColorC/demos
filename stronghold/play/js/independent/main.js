// 卫戍协议：工坊 entry: the original client's device support, data store and dialogs, then the independent app.
import '/demos/stronghold/play/js/ui/compat.js';
import { render } from '/demos/stronghold/play/vendor/preact.module.js';
import { html, UiHosts, setTierLook } from '/demos/stronghold/play/js/ui/components.js';
import { installDeviceSupport } from '/demos/stronghold/play/js/ui/device.js';
import { ToastHost } from '/demos/stronghold/play/js/ui/toasts.js';
import { installAudio } from '/demos/stronghold/play/js/audio.js';
import { settingsStore } from '/demos/stronghold/play/js/ui/settings.js';
import { data } from '/demos/stronghold/play/js/data.js';
import { App } from '/demos/stronghold/play/js/independent/app.js';

installDeviceSupport();
// the mode's own look (css/workshop.css): every tier on this page as pips, never the original's roman numerals
setTierLook('pips');
// the original client's sound: BGM, UI and battle SFX, operator voices (the game screen picks the tracks)
installAudio({ getManifest: () => data.get('assets'), settings: settingsStore.get() });
const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} /><${ToastHost} /><${UiHosts} />`, root);
