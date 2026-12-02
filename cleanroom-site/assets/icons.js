/* 产品图标：按术语表（assets/i18n/glossary.md）逐个画成工程图——剖面填充、点划中心线、尺寸斜杠、隐藏线。
   JM_ICONS[键] = SVG 字符串（64×64，描边用 currentColor，中心线/尺寸用 CSS 变量着色）。
   页面写 <span data-icon="envelope"></span>，icons.js 自动填充。 */
(function () {
  const wrap = body => `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true" class="cad-icon">
<defs><pattern id="ih" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="3" class="ic-hatch"/></pattern></defs>${body}</svg>`;
  const ICONS = {
    // 洁净室围护系统：夹芯板剖面（两层面板 + 岩棉芯填充 + 企口）+ 厚度尺寸
    envelope: wrap(`
<path class="ic-c" d="M8 32H58"/>
<rect x="12" y="14" width="40" height="5" class="ic-s"/>
<path d="M12 14H52V50H12Z M12 17H52 M12 47H52"/>
<rect x="12" y="17" width="40" height="30" fill="url(#ih)" class="ic-fill"/>
<path d="M52 24H56V40H52"/>
<path class="ic-h" d="M8 24H12 M8 40H12"/>
<path class="ic-d" d="M6 14V50 M4 16L8 12 M4 52L8 48"/>`),
    // 风淋与传递：风淋室正立面（门、观察窗、两侧喷嘴）+ 中心线
    transfer: wrap(`
<path class="ic-c" d="M32 6V58"/>
<path d="M14 8H50V56H14Z"/>
<path d="M20 12H44V54H20Z"/>
<rect x="26" y="20" width="12" height="14"/>
<path d="M40 38V42" class="ic-b"/>
<circle cx="17" cy="20" r="1.4"/><circle cx="17" cy="28" r="1.4"/><circle cx="17" cy="36" r="1.4"/><circle cx="17" cy="44" r="1.4"/>
<circle cx="47" cy="20" r="1.4"/><circle cx="47" cy="28" r="1.4"/><circle cx="47" cy="36" r="1.4"/><circle cx="47" cy="44" r="1.4"/>
<path class="ic-a" d="M18.5 20H23 M18.5 28H23 M18.5 36H23 M45.5 20H41 M45.5 28H41 M45.5 36H41"/>`),
    // 空气过滤：高效过滤器剖面（框 + 褶皱滤纸）+ 气流箭头
    filtration: wrap(`
<path d="M10 18H54V46H10Z"/>
<path d="M14 18V46 M50 18V46"/>
<path d="M14 22L18 42L22 22L26 42L30 22L34 42L38 22L42 42L46 22L50 42"/>
<path class="ic-a" d="M32 4V14 M28 10L32 14L36 10 M32 50V60 M28 56L32 60L36 56"/>
<path class="ic-c" d="M6 32H58"/>`),
    // 医疗净化：手术洗手池立面（台面、盆、感应龙头）
    medical: wrap(`
<path class="ic-c" d="M32 6V58"/>
<path d="M8 26H56V30H8Z"/>
<path d="M14 30H50L46 46H18Z"/>
<path d="M32 30V22 M32 22H40 M40 22V25"/>
<rect x="44" y="12" width="8" height="6"/>
<path d="M12 46V56 M52 46V56 M10 56H54" class="ic-h"/>
<rect x="8" y="30" width="48" height="2" fill="url(#ih)" class="ic-fill"/>`),
    // 菜单用的小图标
    door: wrap(`<path d="M16 6H48V58H16Z"/><rect x="24" y="14" width="16" height="16"/><path d="M42 34V40" class="ic-b"/><path class="ic-h" d="M16 58A30 30 0 0 1 46 28"/>`),
    ffu: wrap(`<path d="M8 24H56V40H8Z"/><circle cx="32" cy="18" r="8"/><path d="M24 18H40"/><path class="ic-a" d="M18 44V56 M32 44V56 M46 44V56"/><path class="ic-c" d="M32 4V60"/>`),
    passbox: wrap(`<path d="M10 16H54V48H10Z"/><path d="M16 22H48V42H16Z"/><path d="M22 28H42V36H22Z"/><path d="M50 30V34" class="ic-b"/><path class="ic-h" d="M10 16L18 8H62L54 16 M54 48L62 40V8"/>`),
    bench: wrap(`<path d="M8 30H56V56H8Z"/><path d="M12 8H52V30H12Z"/><path d="M16 14H48V24H16Z" class="ic-h"/><path class="ic-a" d="M22 26V36 M32 26V36 M42 26V36"/>`),
  };
  window.JM_ICONS = ICONS;
  window.fillIcons = (root = document) => root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = ICONS[el.dataset.icon] || ''; });
  fillIcons();
})();
