/* 小程序外壳：设备框、路由栈、导航栏、胶囊、标签栏、弹层、Toast、支付、抛物线小球 */
(function () {
  const { reactive, ref, computed, watch, nextTick, onMounted, onUnmounted, onActivated, onDeactivated, h } = Vue;
  const MP = (window.MP = {});

  /* ---------- 图标 ---------- */
  const S = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 1.6}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const F = (d) => `<path d="${d}" fill="currentColor"/>`;
  const I = {
    back: S('M15 4.5 7.5 12l7.5 7.5', 2),
    right: S('m9.5 6 6 6-6 6'),
    down: S('m6 9.5 6 6 6-6'),
    close: S('M6 6l12 12M18 6 6 18', 1.8),
    plus: S('M12 6v12M6 12h12', 2.2),
    minus: S('M6 12h12', 2.2),
    search: S('M10.8 18.1a7.3 7.3 0 1 0 0-14.6 7.3 7.3 0 0 0 0 14.6ZM16 16l4.5 4.5', 1.8),
    home: S('M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8.5Z'),
    homeF: F('M11.4 3.5a1 1 0 0 1 1.2 0l8 6.3c.25.2.4.5.4.8V19.5A1.5 1.5 0 0 1 19.5 21H15v-6.5H9V21H4.5A1.5 1.5 0 0 1 3 19.5v-8.9c0-.3.15-.6.4-.8l8-6.3Z'),
    cup: S('M6 8h12l-1.3 11.2a1.5 1.5 0 0 1-1.5 1.3H8.8a1.5 1.5 0 0 1-1.5-1.3L6 8ZM5 8h14M8.5 8 9 4.5h6L15.5 8M7 13h10'),
    cupF: F('M8.2 3.5h7.6l.6 3.5H19a.9.9 0 0 1 0 1.8h-.3l-1.3 10.5A2 2 0 0 1 15.4 21H8.6a2 2 0 0 1-2-1.7L5.3 8.8H5A.9.9 0 0 1 5 7h2.6l.6-3.5Zm-1 8.8.2 1.4h9.2l.2-1.4H7.2Z'),
    order: S('M6 3.5h12a1 1 0 0 1 1 1V20l-2.3-1.4-2.4 1.4-2.3-1.4-2.3 1.4-2.4-1.4L5 20V4.5a1 1 0 0 1 1-1ZM8.5 8.5h7M8.5 12.5h7M8.5 16h4'),
    orderF: F('M6 2.8h12A1.8 1.8 0 0 1 19.8 4.6V20a.8.8 0 0 1-1.2.7l-1.9-1.2-2 1.2a.8.8 0 0 1-.8 0L12 19.5l-1.9 1.2a.8.8 0 0 1-.8 0l-2-1.2-1.9 1.2A.8.8 0 0 1 4.2 20V4.6A1.8 1.8 0 0 1 6 2.8Zm2.5 5a.8.8 0 0 0 0 1.5h7a.8.8 0 0 0 0-1.5h-7Zm0 4a.8.8 0 0 0 0 1.5h7a.8.8 0 0 0 0-1.5h-7Zm0 3.5a.8.8 0 0 0 0 1.5h4a.8.8 0 0 0 0-1.5h-4Z'),
    user: S('M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4ZM4.5 20.5c.8-3.7 3.8-6 7.5-6s6.7 2.3 7.5 6'),
    userF: F('M12 2.8a4.9 4.9 0 1 1 0 9.8 4.9 4.9 0 0 1 0-9.8Zm0 11c4.3 0 7.6 2.7 8.4 6.6a.9.9 0 0 1-.9 1.1h-15a.9.9 0 0 1-.9-1.1c.8-3.9 4.1-6.6 8.4-6.6Z'),
    pin: S('M12 21s-6.5-5.6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.4-6.5 11-6.5 11Zm0-8.6a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z'),
    phone: S('M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z'),
    nav: S('M20 4 4 10.8l6.8 2.4L13.2 20 20 4Z'),
    horn: S('M4 9.5v5h3.5L13 19V5L7.5 9.5H4ZM16.5 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11'),
    bag: S('M5.5 8h13l-1 12.2a1 1 0 0 1-1 .8H7.5a1 1 0 0 1-1-.8L5.5 8ZM9 10V6.5a3 3 0 0 1 6 0V10'),
    clock: S('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13.5V12l3 2'),
    check: S('m5 12.5 4.5 4.5L19 7.5', 2.2),
    checkO: S('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-4-9 2.8 2.8L16.2 9.4'),
    ticket: S('M3.5 7.5a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1V10a2 2 0 0 0 0 4v2.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V14a2 2 0 0 0 0-4V7.5ZM14.5 6.5v11', 1.6),
    wallet: S('M4 7.5A1.5 1.5 0 0 1 5.5 6H18a1 1 0 0 1 1 1v2M4 7.5v10A1.5 1.5 0 0 0 5.5 19H19a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5.5A1.5 1.5 0 0 1 4 7.5ZM16 14h.5'),
    gift: S('M4 10h16v3H4zM5.5 13v7h13v-7M12 10v10M12 10S10.8 5 8.5 5a2 2 0 0 0 0 4c1.4 0 3.5 1 3.5 1Zm0 0s1.2-5 3.5-5a2 2 0 0 1 0 4c-1.4 0-3.5 1-3.5 1Z'),
    bean: S('M8.2 19.5c-3.5-1.6-4.6-6.4-2.5-10.7S12.4 2.5 15.8 4.1s4.6 6.4 2.5 10.7-6.6 6.3-10.1 4.7ZM14.5 5.5c-1.6 2.3-1.4 4.4-.4 6.4s.9 4.3-1.1 6.5'),
    star: S('m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8L12 3.8Z'),
    starF: F('m12 3 2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6L3.3 9.4l6-.9L12 3Z'),
    heart: S('M12 19.5s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10Z'),
    heartF: F('M12 20.3a.9.9 0 0 1-.45-.12C11.2 20 3.7 15.5 3.7 9.5A5 5 0 0 1 12 5.9a5 5 0 0 1 8.3 3.6c0 6-7.5 10.5-7.85 10.68a.9.9 0 0 1-.45.12Z'),
    qr: S('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 19h1M19 14h1'),
    scan: S('M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M4 12h16'),
    store: S('M4 9.5 5.5 4h13L20 9.5M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5.5 12v8h13v-8M10 20v-4.5h4V20'),
    bike: S('M6 18.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Zm12 0a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6ZM6 15.7h4.5l3-5.2H9M15.5 6.5H17l1 9.2M13.5 10.5l2.2-4'),
    leaf: S('M5 19C5 10 10 5 19.5 4.5 19.5 14 14 19 5 19Zm0 0 8-8'),
    crown: S('M4 8l4 4 4-6 4 6 4-4-1.5 10h-13L4 8Z'),
    copy: S('M8.5 8.5h10v11h-10zM5.5 15.5v-11h10'),
    shield: S('M12 3.5 5 6.2v5.3c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6.2l-7-2.7Zm-3 8.7 2.2 2.2L15.5 10'),
    calendar: S('M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4'),
    spa: S('M12 20c-4.5 0-8-2.5-8.5-6.5 3.5 0 6.5 1.5 8.5 4.5 2-3 5-4.5 8.5-4.5C20 17.5 16.5 20 12 20ZM12 18c-2-2.4-2.3-6 0-10.5 2.3 4.5 2 8.1 0 10.5ZM8.2 12.5C7 10.4 7 8 8 5.5c1.6 1 2.7 2.4 3.2 4M15.8 12.5c1.2-2.1 1.2-4.5.2-7-1.6 1-2.7 2.4-3.2 4'),
    spaF: F('M12 20.6c-4.9 0-8.6-2.8-9.2-7.2a.8.8 0 0 1 .8-.9c3.4 0 6.4 1.3 8.4 3.9 2-2.6 5-3.9 8.4-3.9a.8.8 0 0 1 .8.9c-.6 4.4-4.3 7.2-9.2 7.2Zm0-3.3c-1.9-2.6-2.1-6.2-.6-10.3a.7.7 0 0 1 1.2 0c1.5 4.1 1.3 7.7-.6 10.3ZM8 12.6c-1.2-2.2-1.3-4.7-.3-7.4a.7.7 0 0 1 1-.3c1.3.8 2.2 1.9 2.7 3.2-.6 1.4-.9 3-.8 4.9a12 12 0 0 0-2.6-.4Zm8 0c1.2-2.2 1.3-4.7.3-7.4a.7.7 0 0 0-1-.3c-1.3.8-2.2 1.9-2.7 3.2.6 1.4.9 3 .8 4.9.9-.2 1.7-.3 2.6-.4Z'),
    teamF: F('M9 3.3a4.2 4.2 0 1 1 0 8.4 4.2 4.2 0 0 1 0-8.4Zm0 10.4c3.6 0 6.3 2.2 6.9 5.6a.9.9 0 0 1-.9 1.1H3a.9.9 0 0 1-.9-1.1c.6-3.4 3.3-5.6 6.9-5.6Zm7.3-9.6a3.6 3.6 0 0 1 0 7.1 5.6 5.6 0 0 0 0-7.1Zm1.3 10.1c2 .7 3.3 2.4 3.6 4.9a.8.8 0 0 1-.8.9h-2.3c.1-.3.1-.7 0-1.1-.3-1.8-1-3.4-2.1-4.6.6-.1 1.1-.1 1.6-.1Z'),
    team: S('M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 19.5c.6-3.1 3-5 6-5s5.4 1.9 6 5M16 4.4a3.4 3.4 0 0 1 0 6.3M17.8 14.8c1.6.7 2.8 2.3 3.2 4.7'),
    edit: S('M14.5 5.5l4 4M4.5 19.5l1-4.5L16 4.5a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L9 18.5l-4.5 1Z'),
    trash: S('M5 7h14M10 4h4M7 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L17 7M10.5 11v5.5M13.5 11v5.5'),
    card: S('M3.5 6.5h17v11h-17zM3.5 10h17M7 14.5h4'),
    info: S('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v5.5M12 7.6v.2'),
    service: S('M4.5 14a7.5 7.5 0 0 1 15 0M3 14h18v2.5H3zM12 6.5V5M10.5 5h3'),
    settings: S('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z'),
    share: S('M12 15V4M7.5 8 12 3.5 16.5 8M5 12v7.5h14V12'),
    moments: S('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 3v6.5M21 12h-6.5M12 21v-6.5M3 12h6.5M5.6 5.6l4.6 4.6M18.4 18.4l-4.6-4.6'),
    star2: S('m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8L12 3.8Z'),
    reload: S('M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4'),
    feedback: S('M4.5 5.5h15v10h-9l-4 3.5v-3.5h-2zM8.5 10.5h7'),
    desktop: S('M4 5h16v11H4zM9 20h6M12 16v4'),
    fingerprint: S('M7.5 18.5c1.5-2 2-4.2 2-6.5a2.5 2.5 0 0 1 5 0c0 3-.6 5.7-2 8M5 15.5c.6-1.3.9-2.6.9-3.5a6.1 6.1 0 0 1 12.2 0c0 1.8-.2 3.6-.6 5.2M12 12c0 3.6-1 6.4-2.6 8.5M6.3 7.2A7.9 7.9 0 0 1 19.6 9M8.3 4.7a8 8 0 0 1 7.4 0', 1.5),
    cake: S('M4.5 13h15v7h-15zM4.5 16c2 1 3 1 5 0s3-1 5 0 3 1 5 0M8 13V10.5M12 13V10.5M16 13V10.5M8 8.5v-1M12 8.5v-1M16 8.5v-1'),
    building: S('M5 20.5v-15l7-2v17M12 8.5l7 2v10M3.5 20.5h17M8 8.5h1M8 12h1M8 15.5h1M15 13h1M15 16.5h1'),
    sparkle: S('M12 3.5c.6 4 2.6 6.4 7 7-4.4.6-6.4 3-7 7-.6-4-2.6-6.4-7-7 4.4-.6 6.4-3 7-7ZM18.5 15.5c.2 1.4.9 2.1 2.2 2.3-1.3.2-2 1-2.2 2.2-.2-1.3-.9-2-2.2-2.2 1.3-.2 2-1 2.2-2.3Z'),
  };
  MP.svg = (name, size = 20, cls = '') => `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${I[name] || ''}</svg>`;
  MP.icons = I;
  const Ico = {
    name: 'Ico', props: { n: String, s: { type: [Number, String], default: 20 } },
    render() { return h('span', { class: 'ico', style: 'display:inline-flex;line-height:0', innerHTML: MP.svg(this.n, this.s) }); },
  };

  /* ---------- 设备布局 ---------- */
  function layout() {
    const coarse = matchMedia('(pointer:coarse)').matches;
    const mobile = innerWidth < 560 || (coarse && innerWidth < 900);
    document.documentElement.classList.toggle('is-mobile', mobile);
    if (!mobile) {
      const s = Math.min(1, (innerHeight - 24) / 910, (innerWidth - 24) / 430);
      document.documentElement.style.setProperty('--scale', s.toFixed(4));
      MP.scale = s;
    } else MP.scale = 1;
  }
  MP.scale = 1;
  addEventListener('resize', layout);
  layout();

  /* ---------- 持久化状态 ---------- */
  MP.persist = (key, defaults) => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    const s = reactive(Object.assign(JSON.parse(JSON.stringify(defaults)), saved || {}));
    watch(s, () => { try { localStorage.setItem(key, JSON.stringify(s)); } catch (e) {} }, { deep: true });
    return s;
  };
  MP.wipe = (key) => { try { localStorage.removeItem(key); } catch (e) {} };

  /* ---------- 全局 UI ---------- */
  const ui = (MP.ui = reactive({ toast: null, dialog: null, notice: null, menu: false, navDark: false, pay: null, homeDark: false }));
  let toastTimer = 0, noticeTimer = 0;
  MP.toast = (text, opt = {}) => {
    clearTimeout(toastTimer);
    ui.toast = { text, icon: opt.icon || '', id: Math.random() };
    toastTimer = setTimeout(() => (ui.toast = null), opt.duration || 1700);
  };
  MP.confirm = (o) => new Promise((resolve) => {
    ui.dialog = Object.assign({ title: '', content: '', ok: '确定', cancel: '取消' }, o, { resolve });
  });
  MP.alert = (o) => MP.confirm(Object.assign({ cancel: '' , ok: '我知道了' }, o));
  MP.notify = (o) => {
    clearTimeout(noticeTimer);
    ui.notice = o;
    noticeTimer = setTimeout(() => (ui.notice = null), o.duration || 3800);
  };
  MP.pay = (o) => new Promise((resolve, reject) => { ui.pay = Object.assign({ stage: 'confirm', method: '零钱' }, o, { resolve, reject }); });

  /* ---------- 路由（hash + 页面栈） ---------- */
  const router = (MP.router = reactive({ stack: [], dir: 'none' }));
  let pending = '', seq = 0;
  const parse = (hash) => {
    const s = (hash || '').replace(/^#\/?/, '');
    const [p, q] = s.split('?');
    const path = '/' + (p || '');
    return { path, query: Object.fromEntries(new URLSearchParams(q || '')), full: '/' + s.replace(/\/$/, '') };
  };
  MP.parse = parse;
  MP.go = (path) => { pending = 'push'; location.hash = path; };
  MP.replace = (path) => { pending = 'replace'; location.replace('#' + path); };
  MP.tab = (path) => { if (MP.current && MP.current.full === path && router.stack.length === 1) return; pending = 'tab'; location.replace('#' + path); };
  MP.back = () => { if (router.stack.length > 1) history.back(); else MP.tab(MP.homePath); };
  MP.reLaunch = (path) => { pending = 'tab'; location.replace('#' + path); };
  /* 先回退 n 层再打开新页（等同 navigateBack({delta}) + navigateTo） */
  let after = '';
  MP.popThen = (n, path) => { after = path; history.go(-n); };
  function entry(r, isTab) { r.key = isTab ? 'tab:' + r.path : r.full + '#' + ++seq; return r; }
  function onHash() {
    const r = parse(location.hash);
    if (!MP.routes[r.path]) { MP.reLaunch(MP.homePath); return; }
    const isTab = !!MP.routes[r.path].tab;
    const st = router.stack;
    if (pending === 'tab' || !st.length) {
      router.dir = st.length ? 'fade' : 'none';
      router.stack = isTab ? [entry(r, true)] : [entry(parse('#' + MP.homePath), true), entry(r)];
    } else if (pending === 'replace') {
      router.dir = 'push';
      st.splice(st.length - 1, 1, entry(r, isTab));
    } else {
      let idx = -1;
      for (let i = st.length - 2; i >= 0; i--) if (st[i].full === r.full) { idx = i; break; }
      if (idx >= 0) { router.dir = 'pop'; st.splice(idx + 1); }
      else if (isTab) { router.dir = 'fade'; router.stack = [entry(r, true)]; }
      else { router.dir = 'push'; st.push(entry(r)); }
    }
    pending = '';
    MP.current = router.stack[router.stack.length - 1];
    if (after) { const p = after; after = ''; setTimeout(() => MP.go(p), 40); }
  }
  addEventListener('hashchange', onHash);

  /* 页面导航栏主题（深色头图时白字） */
  MP.useNavTheme = (getter) => {
    let active = false;
    const apply = () => { if (active) ui.navDark = !!getter(); };
    onMounted(() => { active = true; apply(); });
    onActivated(() => { active = true; apply(); });
    onDeactivated(() => { active = false; });
    onUnmounted(() => { active = false; });
    watch(getter, apply);
  };
  MP.useActive = (fn) => { onMounted(fn); onActivated(fn); };

  /* ---------- 抛物线小球 ---------- */
  MP.fly = (fromEl, toEl, color, done) => {
    const scr = document.querySelector('.screen');
    if (!fromEl || !toEl || !scr) { done && done(); return; }
    const k = MP.scale || 1, sr = scr.getBoundingClientRect();
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const x0 = (a.left + a.width / 2 - sr.left) / k, y0 = (a.top + a.height / 2 - sr.top) / k;
    const x1 = (b.left + b.width / 2 - sr.left) / k, y1 = (b.top + b.height / 2 - sr.top) / k;
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    outer.style.cssText = `position:absolute;left:0;top:0;z-index:990;pointer-events:none;transform:translateX(${x0}px);transition:transform .6s linear`;
    inner.className = 'fly-ball';
    inner.style.cssText = `position:relative;margin:0;transform:translateY(${y0}px) translate(-9px,-9px);transition:transform .6s cubic-bezier(.45,-0.55,.85,.65);background:${color || ''}`;
    outer.appendChild(inner); scr.appendChild(outer);
    outer.getBoundingClientRect();
    outer.style.transform = `translateX(${x1}px)`;
    inner.style.transform = `translateY(${y1}px) translate(-9px,-9px) scale(.7)`;
    setTimeout(() => { outer.remove(); done && done(); }, 600);
  };
  MP.bounce = (el) => { if (!el) return; el.classList.remove('bounce'); void el.offsetWidth; el.classList.add('bounce'); };

  /* ---------- 伪二维码 / 条形码（确定性点阵） ---------- */
  function hash32(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let s = seed || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  MP.rng = (str) => rng(hash32(String(str)));
  MP.qrSvg = (text, color = '#111') => {
    const n = 29, r = rng(hash32(text)), m = [];
    for (let y = 0; y < n; y++) { m[y] = []; for (let x = 0; x < n; x++) m[y][x] = r() > 0.52; }
    const finder = (ox, oy) => { for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const X = ox + x, Y = oy + y; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const d = Math.max(Math.abs(x - 3), Math.abs(y - 3)); m[Y][X] = d !== 2 && d !== 4; } };
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
    for (let i = 8; i < n - 8; i++) { m[6][i] = i % 2 === 0; m[i][6] = i % 2 === 0; }
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); m[n - 9 + y][n - 9 + x] = d !== 1; }
    let p = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) p += `M${x} ${y}h1v1h-1z`;
    return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" width="100%" height="100%" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${p}" fill="${color}"/></svg>`;
  };
  MP.barSvg = (text, color = '#111') => {
    const r = rng(hash32(text)); let x = 0, p = '';
    const bars = [];
    for (let i = 0; i < 64; i++) { const w = 1 + Math.floor(r() * 3), g = 1 + Math.floor(r() * 2); bars.push([x, w]); x += w + g; }
    bars.forEach(([bx, w]) => (p += `M${bx} 0h${w}v40h-${w}z`));
    return `<svg viewBox="-6 0 ${x + 12} 40" width="100%" height="100%" preserveAspectRatio="none" shape-rendering="crispEdges"><path d="${p}" fill="${color}"/></svg>`;
  };

  /* ---------- 组件 ---------- */
  const StatusBar = {
    name: 'StatusBar',
    setup() { return { ui }; },
    template: `<div class="statusbar" :class="{dark: ui.navDark && !ui.menu && !ui.pay}">
      <span class="sb-time">9:41</span>
      <span class="sb-icons">
        <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx=".8" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx=".8" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx=".8" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx=".8" fill="currentColor"/></svg>
        <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 2.4c2.3 0 4.4.9 6 2.4l1.2-1.3A10.2 10.2 0 0 0 8 .6 10.2 10.2 0 0 0 .8 3.5L2 4.8a8.4 8.4 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.5 1.4l1.2-1.3A6.8 6.8 0 0 0 8 4.2c-1.8 0-3.5.7-4.7 1.9l1.2 1.3c1-.9 2.2-1.4 3.5-1.4Zm0 3.5c.5 0 1 .2 1.3.5L8 11.4 6.7 10c.3-.3.8-.5 1.3-.5Z" fill="currentColor"/></svg>
        <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity=".38"/><rect x="2" y="2" width="20" height="9" rx="2.5" fill="currentColor"/><path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fill="currentColor" opacity=".4"/></svg>
      </span></div>`,
  };
  const Capsule = {
    name: 'Capsule',
    setup() {
      const exit = async () => {
        const ok = await MP.confirm({ title: '退出小程序', content: '', ok: '退出', cancel: '取消' });
        if (ok) location.href = MP.exitUrl;
      };
      return { ui, exit };
    },
    template: `<div class="capsule" :class="{dark: ui.navDark && !ui.menu}">
      <button aria-label="更多" @click="ui.menu=true"><svg width="20" height="20" viewBox="0 0 20 20"><circle cx="3.5" cy="10" r="1.6" fill="currentColor"/><circle cx="10" cy="10" r="2.3" fill="currentColor"/><circle cx="16.5" cy="10" r="1.6" fill="currentColor"/></svg></button>
      <i></i>
      <button aria-label="关闭" @click="exit"><svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.3" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="10" cy="10" r="2.6" fill="currentColor"/></svg></button></div>`,
  };
  const NavBar = {
    name: 'NavBar',
    components: { Ico },
    props: { title: String, back: { type: Boolean, default: true }, transparent: Boolean, line: Boolean, dark: Boolean },
    setup() { return { MP }; },
    template: `<div class="navbar" :class="{transparent, line, 'light-text': transparent && !dark}">
      <button v-if="back" class="nb-back" @click="MP.back()" aria-label="返回"><ico n="back" :s="22"/></button>
      <div v-else class="nb-left"><slot name="left"/></div>
      <div class="nb-title"><slot>{{title}}</slot></div></div>`,
  };
  const TabBar = {
    name: 'TabBar',
    components: { Ico },
    props: { current: String },
    setup() {
      const tabs = computed(() => (typeof MP.tabs === 'function' ? MP.tabs() : MP.tabs));
      return { tabs, MP };
    },
    template: `<nav class="tabbar">
      <button v-for="t in tabs" :key="t.path" :class="{on: current===t.path}" @click="MP.tab(t.path)">
        <span class="tb-ico"><ico :n="current===t.path ? t.iconOn : t.icon" :s="24"/>
          <span v-if="t.badge" class="tb-badge">{{t.badge}}</span><span v-else-if="t.dot" class="tb-dot"></span></span>
        <span>{{t.text}}</span></button></nav>`,
  };
  const Sheet = {
    name: 'Sheet',
    components: { Ico },
    props: { show: Boolean, title: String, max: { type: String, default: '84%' }, closable: { type: Boolean, default: true }, z: { type: Number, default: 0 }, bodyClass: String, noPad: Boolean },
    emits: ['close'],
    template: `<transition name="mask"><div v-if="show" class="mask" :style="z?{zIndex:z}:null" @click="$emit('close')"></div></transition>
      <transition name="sheet"><div v-if="show" class="sheet" :style="[{maxHeight:max}, z?{zIndex:z+1}:null, noPad?{paddingBottom:0}:null]">
        <div v-if="title" class="sheet-head">{{title}}<button v-if="closable" class="sheet-close" @click="$emit('close')"><ico n="close" :s="20"/></button></div>
        <slot name="top"/>
        <div class="sheet-body" :class="bodyClass"><slot/></div>
        <slot name="foot"/></div></transition>`,
  };
  const Stepper = {
    name: 'Stepper',
    components: { Ico },
    props: { value: Number, min: { type: Number, default: 0 }, compact: Boolean },
    emits: ['change'],
    template: `<span class="stepper">
      <template v-if="value>0 || !compact"><button class="minus press" @click.stop="$emit('change', value-1, $event)" :disabled="value<=min" :style="value<=min?{opacity:.35}:null"><ico n="minus" :s="14"/></button>
      <span class="n">{{value}}</span></template>
      <button class="plus press" @click.stop="$emit('change', value+1, $event)"><ico n="plus" :s="14"/></button></span>`,
  };
  const Switch = {
    name: 'Sw', props: { on: Boolean }, emits: ['toggle'],
    template: `<button class="switch" :class="{on}" role="switch" :aria-checked="on" @click.stop="$emit('toggle', !on)"></button>`,
  };

  const WxMenu = {
    name: 'WxMenu',
    components: { Ico, Sheet },
    setup() {
      const act = async (k) => {
        ui.menu = false;
        if (k === 'reload') {
          const ok = await MP.confirm({ title: '重新进入小程序', content: '将清空本地订单、购物袋与预约记录。', ok: '重新进入' });
          if (ok) { MP.resetAll && MP.resetAll(); location.replace(location.pathname + '#' + MP.homePath); location.reload(); }
        } else if (k === 'share') {
          try { await navigator.clipboard.writeText(location.href.split('#')[0]); MP.toast('链接已复制', { icon: 'success' }); }
          catch (e) { MP.toast('复制失败'); }
        } else if (k === 'fav') MP.toast('已添加到「我的小程序」', { icon: 'success' });
        else if (k === 'desk') MP.toast('请使用浏览器「添加到主屏幕」');
        else if (k === 'moments') MP.toast('暂不支持分享到朋友圈');
        else if (k === 'about') MP.alert({ title: MP.appName, content: MP.aboutText });
        else if (k === 'feedback') MP.toast('感谢反馈');
      };
      return { ui, act, MP };
    },
    template: `<sheet :show="ui.menu" :z="760" no-pad @close="ui.menu=false"><div class="wx-menu">
      <div class="wx-menu-head"><span class="logo" :style="{background:MP.brandColor}">{{MP.appName.slice(0,1)}}</span>{{MP.appName}}</div>
      <div class="wx-menu-row">
        <button class="wx-menu-item" @click="act('share')"><span class="ic"><ico n="share" :s="24"/></span>转发给朋友</button>
        <button class="wx-menu-item" @click="act('moments')"><span class="ic"><ico n="moments" :s="24"/></span>分享到朋友圈</button>
        <button class="wx-menu-item" @click="act('fav')"><span class="ic"><ico n="star2" :s="24"/></span>添加到我的小程序</button>
        <button class="wx-menu-item" @click="act('desk')"><span class="ic"><ico n="desktop" :s="24"/></span>添加到桌面</button>
      </div>
      <div class="wx-menu-row">
        <button class="wx-menu-item" @click="act('reload')"><span class="ic"><ico n="reload" :s="24"/></span>重新进入小程序</button>
        <button class="wx-menu-item" @click="act('about')"><span class="ic"><ico n="info" :s="24"/></span>关于小程序</button>
        <button class="wx-menu-item" @click="act('feedback')"><span class="ic"><ico n="feedback" :s="24"/></span>反馈与投诉</button>
      </div>
      <button class="wx-menu-cancel" @click="ui.menu=false">取消</button></div></sheet>`,
  };
  const Dialog = {
    name: 'Dlg',
    setup() {
      const close = (v) => { const d = ui.dialog; ui.dialog = null; d && d.resolve(v); };
      return { ui, close };
    },
    template: `<transition name="dlg"><div v-if="ui.dialog" class="dialog-wrap"><div class="mask" @click="ui.dialog.cancel && close(false)"></div>
      <div class="dialog"><div v-if="ui.dialog.title" class="dialog-title">{{ui.dialog.title}}</div><div v-if="ui.dialog.content" class="dialog-content">{{ui.dialog.content}}</div>
      <div class="dialog-btns"><button v-if="ui.dialog.cancel" class="cancel" @click="close(false)">{{ui.dialog.cancel}}</button>
      <button class="ok" :style="ui.dialog.danger?{color:'#e64340'}:null" @click="close(true)">{{ui.dialog.ok}}</button></div></div></div></transition>`,
  };
  const Toast = {
    name: 'Toast', components: { Ico },
    setup() { return { ui }; },
    template: `<transition name="toast"><div v-if="ui.toast" :key="ui.toast.id" class="toast" :class="{icon: ui.toast.icon}">
      <div v-if="ui.toast.icon" class="t-ico"><ico :n="ui.toast.icon==='success'?'checkO':'info'" :s="38"/></div>{{ui.toast.text}}</div></transition>`,
  };
  const Notice = {
    name: 'Notice', components: { Ico },
    setup() { return { ui, MP }; },
    template: `<transition name="notice"><div v-if="ui.notice" class="notice" @click="ui.notice.onClick && ui.notice.onClick(); ui.notice=null">
      <span class="n-ico" :style="{background: ui.notice.color || MP.brandColor}"><ico :n="ui.notice.icon || 'bag'" :s="22"/></span>
      <div class="n-main"><div class="n-top"><span>{{ui.notice.app || MP.appName}} · 服务通知</span><span>现在</span></div>
      <div class="n-title">{{ui.notice.title}}</div><div class="n-text">{{ui.notice.text}}</div></div></div></transition>`,
  };
  const PaySheet = {
    name: 'PaySheet', components: { Ico, Sheet },
    setup() {
      const cancel = () => { const p = ui.pay; ui.pay = null; p && p.reject && p.reject('cancel'); };
      const confirm = () => {
        const p = ui.pay; if (!p || p.stage !== 'confirm') return;
        p.stage = 'scan';
        setTimeout(() => { if (ui.pay) ui.pay.stage = 'ok'; }, 750);
        setTimeout(() => { const q = ui.pay; ui.pay = null; q && q.resolve(); }, 1650);
      };
      return { ui, cancel, confirm };
    },
    template: `<sheet :show="!!ui.pay" :z="780" no-pad @close="ui.pay && ui.pay.stage==='confirm' && cancel()"><div v-if="ui.pay" class="pay-sheet">
      <template v-if="ui.pay.stage!=='ok'">
        <div class="p-top"><button @click="cancel" v-if="ui.pay.stage==='confirm'"><ico n="close" :s="22"/></button>请确认支付</div>
        <div class="p-merchant">{{ui.pay.merchant}}</div>
        <div class="p-amount"><small>¥</small>{{Number(ui.pay.amount).toFixed(2)}}</div>
        <div class="p-row"><span>付款方式</span><b><svg width="18" height="18" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="3" fill="#f2a33a"/><rect x="2" y="9" width="20" height="2.4" fill="#d9871d"/></svg>{{ui.pay.method}}<span style="color:#bbb;display:inline-flex"><ico n="right" :s="16"/></span></b></div>
        <button class="p-fp" :class="{scan: ui.pay.stage==='scan'}" @click="confirm"><ico n="fingerprint" :s="58"/></button>
        <div class="p-tip">{{ui.pay.stage==='scan' ? '正在验证指纹…' : '请验证指纹，或点击下方按钮'}}</div>
        <button class="p-btn press" @click="confirm" :style="ui.pay.stage==='scan'?{opacity:.6}:null">{{ui.pay.stage==='scan'?'支付中…':'确认支付'}}</button>
      </template>
      <div v-else class="p-ok"><div class="ring"><svg width="34" height="34" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        <div style="font-size:17px;font-weight:600;color:#111">支付成功</div><div style="margin-top:6px;font-size:13px;color:#888">{{ui.pay.merchant}} · ¥{{Number(ui.pay.amount).toFixed(2)}}</div></div>
    </div></sheet>`,
  };

  MP.components = { Ico, NavBar, TabBar, Sheet, Stepper, Sw: Switch };

  /* ---------- 启动 ---------- */
  MP.mount = (opt) => {
    Object.assign(MP, { appName: opt.appName, homePath: opt.home, routes: opt.routes, tabs: opt.tabs, brandColor: opt.brand, exitUrl: opt.exitUrl, aboutText: opt.about, resetAll: opt.reset });
    const Root = {
      components: Object.assign({ StatusBar, Capsule, WxMenu, Dlg: Dialog, Toast, Notice, PaySheet }, opt.overlays || {}),
      setup() {
        const current = computed(() => router.stack[router.stack.length - 1]);
        const comp = (r) => MP.routes[r.path].comp;
        return { router, current, comp, caption: opt.caption, ui, overlayNames: Object.keys(opt.overlays || {}) };
      },
      template: `<div class="stage"><div class="stage-inner">
        <div class="device"><div class="screen">
          <div class="island"></div>
          <status-bar/><capsule/>
          <div class="pages">
            <transition :name="router.dir==='none'?'':router.dir">
              <keep-alive :max="14"><component v-if="current" :is="comp(current)" :key="current.key" :route="current"/></keep-alive>
            </transition>
          </div>
          <component v-for="n in overlayNames" :is="n" :key="n"/>
          <wx-menu/><pay-sheet/><dlg/><notice/><toast/>
          <div class="home-ind"></div>
        </div></div>
        <div class="caption">{{caption}}</div></div></div>`,
    };
    const app = Vue.createApp(Root);
    app.config.globalProperties.$MP = MP;
    Object.entries(MP.components).forEach(([k, v]) => app.component(k, v));
    (opt.components ? Object.entries(opt.components) : []).forEach(([k, v]) => app.component(k, v));
    onHash();
    app.mount(opt.el || '#app');
    return app;
  };
})();
