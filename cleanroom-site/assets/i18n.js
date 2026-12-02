/* 多语言：页面与脚本里不写任何展示文字，一律按键从词典取。
   词典：assets/i18n/<语言>.js，形如 JM_I18N['zh-CN'] = { 键: 文字 }；文字可带 {变量}。
   页面标记：
     data-i18n="键"            → textContent
     data-i18n-html="键"       → innerHTML（只用于带 <br> <em> <b> <small> 等行内标记的句子）
     data-i18n-attr="属性:键;属性:键" → 属性（placeholder、aria-label、title、alt）
   语言选择：?lang= → localStorage jm-lang → 浏览器语言 → zh-CN；缺的键回退到 zh-CN，再回退显示键名。 */
(function () {
  const DICTS = window.JM_I18N || {};
  const FALLBACK = 'zh-CN';
  function pick() {
    let want = null;
    try { want = new URLSearchParams(location.search).get('lang') || localStorage.getItem('jm-lang'); } catch (e) {}
    const cands = [want, navigator.language, (navigator.language || '').split('-')[0], FALLBACK].filter(Boolean);
    return cands.find(l => DICTS[l]) || FALLBACK;
  }
  const lang = pick();
  const dict = DICTS[lang] || {}, base = DICTS[FALLBACK] || {};

  function t(key, vars) {
    let s = key in dict ? dict[key] : key in base ? base[key] : key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    return s;
  }
  function apply(root = document) {
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    root.querySelectorAll('[data-i18n-attr]').forEach(el => {
      el.dataset.i18nAttr.split(';').forEach(pair => {
        const i = pair.indexOf(':');
        if (i > 0) el.setAttribute(pair.slice(0, i).trim(), t(pair.slice(i + 1).trim()));
      });
    });
  }
  document.documentElement.lang = lang;
  window.t = t;
  window.JMi18n = { t, apply, lang, locale: lang, setLang(l) { try { localStorage.setItem('jm-lang', l); } catch (e) {} location.reload(); } };
  apply();
})();
