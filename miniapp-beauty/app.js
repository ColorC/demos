/* 素屿美学 · 美业预约小程序（纯前端演示） */
(function () {
  const { reactive, ref, computed, watch, nextTick, onDeactivated } = Vue;
  const D = window.BOOK_DATA;
  const IMG = (k) => 'img/' + k + '.webp';
  const SVC = Object.fromEntries(D.services.map((s) => [s.id, s]));
  const TECH = Object.fromEntries(D.technicians.map((t) => [t.id, t]));
  const STORE = (id) => D.stores.find((s) => s.id === id) || D.stores[0];
  const DAYS = D.scheduleConfig.days;
  const SECTIONS = D.scheduleConfig.slotSections;
  const ALL = SECTIONS.flatMap((s) => s.slots);
  const ALLSET = new Set(ALL);
  const NOW_DATE = '2026-12-02', NOW_MIN = 13 * 60 + 40;
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fmt = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const KEY = 'suyu-studio-demo-v1';
  const ROOMS = { 'bst-01': ['302 静谧单人间', '305 云栖护理房', '306 竹影香薰房', '311 云杉双人间'], 'bst-02': ['201 梧桐单人间', '203 花窗香薰房', '205 庭院双人间'], 'bst-03': ['308 江景静谧间', '309 白茶护理房', '312 云端双人间'] };
  const FALLBACK_REVIEWS = [
    { user: 'Lynn', date: '2026-11-27', rating: 5, content: '环境安静，技师会先问清楚力度和禁忌，全程没有推销，结束后还有热茶和小点心。' },
    { user: '周小姐', date: '2026-11-20', rating: 5, content: '预约时间很准，到店基本不用等，护理后皮肤状态明显稳定了，会继续回购。' },
  ];

  /* ---------- 状态 ---------- */
  const defaults = {
    storeId: 'bst-01', appts: D.appointments, cards: D.member.sessionCards, coupons: D.coupons, balance: D.member.balance, points: D.member.points,
    favs: [], draft: null, seq: 20, contact: { name: D.member.nickname, phone: D.member.phoneMasked },
  };
  const st = MP.persist(KEY, defaults);
  const ov = reactive({ voucher: '', storeSheet: false, recharge: false });
  const store = computed(() => STORE(st.storeId));

  /* ---------- 排期计算 ---------- */
  const baseCache = {};
  function baseBusy(t, date) {
    const k = t.id + date;
    if (baseCache[k]) return baseCache[k];
    let arr = (t.bookedSlotsByDate || {})[date];
    if (!arr) {
      const day = DAYS.find((d) => d.date === date);
      const p = { ample: 0.12, normal: 0.22, tight: 0.42 }[(day && day.availability) || 'normal'];
      const r = MP.rng(k); arr = [];
      for (let i = 0; i < ALL.length; i++) if (r() < p) { arr.push(ALL[i]); if (i + 1 < ALL.length && r() < 0.75) { arr.push(ALL[i + 1]); i++; } }
    }
    return (baseCache[k] = new Set(arr));
  }
  function busy(techId, date, ex) {
    const s = new Set(baseBusy(TECH[techId], date));
    st.appts.filter((a) => a.status === 'upcoming' && a.technicianId === techId && a.date === date && a.id !== ex)
      .forEach((a) => { for (let m = toMin(a.startTime); m < toMin(a.endTime); m += 30) s.add(fmt(m)); });
    return s;
  }
  const isPast = (date, t) => date < NOW_DATE || (date === NOW_DATE && toMin(t) <= NOW_MIN);
  function check(techId, date, start, n, ex) {
    const b = busy(techId, date, ex);
    for (let i = 0; i < n; i++) {
      const t = fmt(toMin(start) + 30 * i);
      if (!ALLSET.has(t)) return { ok: false, why: 'close', at: t };
      if (isPast(date, t)) return { ok: false, why: 'past', at: t };
      if (b.has(t)) return { ok: false, why: 'busy', at: t };
    }
    return { ok: true };
  }
  const techsFor = (svc, storeId) => {
    const inStore = D.technicians.filter((t) => t.storeIds.includes(storeId));
    if (!svc) return inStore;
    const ok = inStore.filter((t) => t.specialtyCategories.includes(svc.categoryId));
    return ok.length ? ok : inStore;
  };
  const defaultSvc = (t) => D.services.find((s) => t.specialtyCategories.includes(s.categoryId)) || D.services[0];
  const todaySlots = (t, svc, max = 5) => {
    const s = svc || defaultSvc(t);
    return ALL.filter((x) => check(t.id, NOW_DATE, x, s.slotCount).ok).slice(0, max);
  };
  const dayLabel = (date) => {
    const d = DAYS.find((x) => x.date === date);
    const [, m, dd] = date.split('-');
    return `${m}月${dd}日` + (d ? `（${d.weekday}）` : '');
  };
  const goodRate = (r) => (99.4 + (r - 4.98) * 23).toFixed(1);
  const countdown = (a) => {
    if (a.status !== 'upcoming') return a.countdownText;
    const days = DAYS.findIndex((d) => d.date === a.date);
    const diff = (days < 0 ? 0 : days) * 1440 + toMin(a.startTime) - NOW_MIN;
    if (diff <= 0) return '护理进行中';
    const dd = Math.floor(diff / 1440), hh = Math.floor((diff % 1440) / 60), mm = diff % 60;
    return '距预约开始还有 ' + (dd ? dd + ' 天 ' : '') + (hh ? hh + ' 小时 ' : '') + (dd ? '' : mm + ' 分');
  };
  const minsToStart = (a) => { const i = DAYS.findIndex((d) => d.date === a.date); return (i < 0 ? 0 : i) * 1440 + toMin(a.startTime) - NOW_MIN; };
  const upcoming = computed(() => st.appts.filter((a) => a.status === 'upcoming').sort((a, b) => minsToStart(a) - minsToStart(b)));
  const cardFor = (svc) => st.cards.find((c) => c.applicableServiceIds.includes(svc.id) && c.remainingSessions > 0);
  const openVoucher = () => { if (upcoming.value.length) ov.voucher = upcoming.value[0].id; else MP.toast('暂无待到店的预约'); };
  const book = (q) => MP.go('/schedule?' + new URLSearchParams(q).toString());

  /* ---------- 首页 ---------- */
  const BookHome = {
    name: 'BookHome', props: ['route'],
    setup() {
      const scrolled = ref(false), idx = ref(0);
      let tm = 0, sx = 0, dx = 0, drag = false;
      const start = () => { clearInterval(tm); tm = setInterval(() => (idx.value = (idx.value + 1) % D.banners.length), 4500); };
      MP.useActive(start); onDeactivated(() => clearInterval(tm));
      const pd = (e) => { drag = true; sx = e.clientX; dx = 0; clearInterval(tm); };
      const pm = (e) => { if (drag) dx = e.clientX - sx; };
      const pu = () => { if (!drag) return; drag = false; if (Math.abs(dx) > 40) idx.value = (idx.value + (dx < 0 ? 1 : D.banners.length - 1)) % D.banners.length; start(); };
      MP.useNavTheme(() => !scrolled.value);
      const hot = D.services.filter((s) => ['bs-01', 'bs-02', 'bs-03', 'bs-04'].includes(s.id));
      const techs = computed(() => D.technicians.filter((t) => t.storeIds.includes(st.storeId)));
      const earliest = (t) => todaySlots(t, null, 1)[0];
      const techGo = (t) => { const e = earliest(t); const s = defaultSvc(t); book(e ? { svc: s.id, tech: t.id, date: NOW_DATE, time: e } : { svc: s.id, tech: t.id }); };
      return { D, IMG, st, scrolled, idx, pd, pm, pu, store, hot, techs, earliest, techGo, upcoming, openVoucher, ov };
    },
    template: `<div class="page">
      <nav-bar :back="false" :transparent="!scrolled" :dark="!scrolled" :line="scrolled"><template #left><span class="serif-t" style="font-size:17px;letter-spacing:.2em">素屿</span><span style="font-size:9px;letter-spacing:.22em;margin-left:6px;opacity:.75">SUYU STUDIO</span></template></nav-bar>
      <div class="page-scroll above-tab" @scroll="scrolled=$event.target.scrollTop>180">
        <div class="b-hero" @pointerdown="pd" @pointermove="pm" @pointerup="pu" @pointerleave="pu">
          <div class="track" :style="{transform:'translateX(-'+idx*100+'%)'}">
            <div v-for="b in D.banners" :key="b.id" class="sl" @click="$MP.go('/service?id='+b.targetServiceId)"><img :src="IMG(b.imageKey)" :alt="b.title" draggable="false">
              <div class="cap"><span class="badge">{{b.badge}}</span><h2>{{b.title}}</h2></div></div></div>
          <div class="dots"><i v-for="(b,i) in D.banners" :key="i" :class="{on:i===idx}"></i></div>
        </div>
        <div class="store-float card">
          <button class="sf" @click="ov.storeSheet=true"><b class="ell">{{store.name}}<ico n="down" :s="14"/></b><span>{{store.distanceText}} · {{store.businessHours}}</span></button>
          <button class="vbtn press" @click="openVoucher"><ico n="qr" :s="15"/>核销码<span v-if="upcoming.length" class="dot"></span></button>
        </div>
        <div class="duo">
          <button class="a press" @click="$MP.tab('/services')"><h4>按项目预约</h4>
            <svg class="art" viewBox="0 0 86 86"><g fill="none" stroke="#B9946A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M43 70c-12 0-21-7-22-17 9 0 17 4 22 12 5-8 13-12 22-12-1 10-10 17-22 17Z" fill="#F7EEE2"/><path d="M43 65c-5-6-6-15 0-27 6 12 5 21 0 27Z" fill="#F7EEE2"/><path d="M33 52c-3-5-3-11 0-17 4 2 6 6 8 10M53 52c3-5 3-11 0-17-4 2-6 6-8 10"/></g></svg></button>
          <button class="b press" @click="$MP.tab('/techs')"><h4>按手艺人约</h4>
            <svg class="art" viewBox="0 0 86 86"><g fill="none" stroke="#C6A472" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="43" cy="36" r="11"/><path d="M24 70c2-12 10-19 19-19s17 7 19 19"/><path d="m60 22 2-5 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#C6A472"/></g></svg></button>
        </div>
        <div class="sec-title"><h3>当季口碑护理</h3><a @click="$MP.tab('/services')">全部项目<ico n="right" :s="12"/></a></div>
        <div class="hscroll svc-h">
          <button v-for="s in hot" :key="s.id" class="svc-hc card press" @click="$MP.go('/service?id='+s.id)">
            <div class="im"><img :src="IMG(s.imageKey)" :alt="s.name" loading="lazy"><span class="bd">{{s.badge}}</span><span class="dur"><ico n="clock" :s="11"/>{{s.durationMinutes}}分钟</span></div>
            <div class="in"><div class="n ell">{{s.name}}</div><div class="s ell">{{s.subtitle}}</div>
              <div class="p"><span class="price accent" style="font-size:18px"><small>¥</small>{{s.price}}</span><span class="strike">¥{{s.originalPrice}}</span></div></div></button>
          <div style="flex:none;width:4px"></div>
        </div>
        <div class="sec-title"><h3>首席手艺人</h3><a @click="$MP.tab('/techs')">全部<ico n="right" :s="12"/></a></div>
        <div class="hscroll tech-h">
          <button v-for="t in techs" :key="t.id" class="tech-hc card press" @click="techGo(t)">
            <div class="av"><img :src="IMG(t.avatarKey)" :alt="t.name"><i>{{t.title.slice(0,2)}}</i></div>
            <div class="n">{{t.name.split(' · ')[0]}}</div><div class="t">{{t.title}}</div>
            <div class="r"><ico n="starF" :s="11"/>{{t.rating}}</div>
            <div class="e">{{earliest(t) ? '今日最早 '+earliest(t)+' 可约' : '明日可约'}}</div></button>
          <div style="flex:none;width:4px"></div>
        </div>
        <div class="sec-title"><h3>空间环境</h3><a @click="ov.storeSheet=true">{{store.name.slice(0,4)}}<ico n="right" :s="12"/></a></div>
        <div class="gallery"><div v-for="g in D.spaceGallery" :key="g.id"><img :src="IMG(g.imageKey)" :alt="g.title" loading="lazy"><span>{{g.title}}</span></div></div>
                <div class="tab-pad"></div>
      </div><tab-bar current="/home"/></div>`,
  };

  /* ---------- 项目目录 ---------- */
  const BookServices = {
    name: 'BookServices', props: ['route'],
    setup() {
      MP.useNavTheme(() => false);
      const cat = ref('all');
      const list = computed(() => D.services.filter((s) => cat.value === 'all' || s.categoryId === cat.value));
      return { D, IMG, cat, list, store, ov, book };
    },
    template: `<div class="page"><nav-bar :back="false" title="护理项目"/>
      <div class="sticky-top"><button class="store-line" @click="ov.storeSheet=true"><ico n="pin" :s="15"/>{{store.name}}<ico n="down" :s="13"/></button>
        <div class="hscroll pills"><button v-for="c in D.serviceCategories" :key="c.id" :class="{on:cat===c.id}" @click="cat=c.id">{{c.name}}</button></div></div>
      <div class="page-scroll above-tab" style="top:calc(var(--sb) + var(--nav) + 86px)">
        <button v-for="s in list" :key="s.id" class="svc-card card press" @click="$MP.go('/service?id='+s.id)">
          <div class="im"><img :src="IMG(s.imageKey)" :alt="s.name" loading="lazy"><i v-if="s.badge">{{s.badge}}</i></div>
          <div class="in"><div class="n ell2">{{s.name}}</div>
            <div class="tg"><span class="chip"><ico n="clock" :s="10"/>&nbsp;{{s.durationMinutes}}分钟</span><span v-for="t in s.tags.slice(1,3)" :key="t" class="chip" :class="{gold:t==='可用次卡'}">{{t}}</span></div>
            <div class="s ell">{{s.subtitle}}</div>
            <div class="f"><span><span class="price accent"><small>¥</small>{{s.price}}</span><span class="strike">¥{{s.originalPrice}}</span></span>
              <span class="btn sm" @click.stop="book({svc:s.id})">预约</span></div></div></button>
        <div class="tab-pad"></div>
      </div><tab-bar current="/services"/></div>`,
  };

  /* ---------- 项目详情 ---------- */
  const BookService = {
    name: 'BookService', props: ['route'],
    setup(props) {
      const s = computed(() => SVC[props.route.query.id] || D.services[0]);
      const scrolled = ref(false), idx = ref(0), open = ref(false);
      MP.useNavTheme(() => !scrolled.value);
      const pics = computed(() => [s.value.imageKey, 'book_space_2', 'book_space_3']);
      let sx = 0, dx = 0, drag = false;
      const pd = (e) => { drag = true; sx = e.clientX; dx = 0; };
      const pm = (e) => { if (drag) dx = e.clientX - sx; };
      const pu = () => { if (!drag) return; drag = false; if (dx < -40 && idx.value < 2) idx.value++; else if (dx > 40 && idx.value > 0) idx.value--; };
      const techs = computed(() => techsFor(s.value, st.storeId).slice(0, 3));
      const fav = computed(() => st.favs.includes(s.value.id));
      const toggleFav = () => { const i = st.favs.indexOf(s.value.id); if (i >= 0) { st.favs.splice(i, 1); MP.toast('已取消收藏'); } else { st.favs.push(s.value.id); MP.toast('已收藏', { icon: 'success' }); } };
      const reviews = computed(() => (s.value.reviews && s.value.reviews.length ? s.value.reviews : FALLBACK_REVIEWS));
      const consult = () => MP.confirm({ title: '咨询门店', content: `${store.value.name}\n电话 ${store.value.phone}\n营业时间 ${store.value.businessHours}`, ok: '拨打电话', cancel: '取消' });
      const card = computed(() => cardFor(s.value));
      return { s, scrolled, idx, open, pics, pd, pm, pu, techs, fav, toggleFav, reviews, consult, IMG, D, book, todaySlots, goodRate, card, store };
    },
    template: `<div class="page"><nav-bar :title="scrolled ? s.name : ''" :transparent="!scrolled" :back="false" :line="scrolled"><template #left><button class="round-back" style="left:0;bottom:6px;position:relative" @click="$MP.back()"><ico n="back" :s="18"/></button></template></nav-bar>
      <div class="page-scroll" @scroll="scrolled=$event.target.scrollTop>200">
        <div class="d-hero" @pointerdown="pd" @pointermove="pm" @pointerup="pu" @pointerleave="pu"><div class="track" :style="{transform:'translateX(-'+idx*100+'%)'}"><img v-for="p in pics" :key="p" :src="IMG(p)" alt="" draggable="false"></div><span class="pg">{{idx+1}}/{{pics.length}}</span></div>
        <div class="d-info">
          <div class="pr"><span class="price accent"><small>¥</small>{{s.price}}</span><span class="strike" style="font-size:12px">门市价 ¥{{s.originalPrice}}</span><span class="chip">会员价 ¥{{s.memberPrice}}</span><span v-if="s.cardApplicableId" class="chip gold">可用次卡抵扣</span></div>
          <h1>{{s.name}}</h1><div class="sub">{{s.subtitle}}</div>
          <div class="stat"><b><ico n="starF" :s="12"/>{{s.rating}}</b>已有 {{s.monthlyBooked.toLocaleString()}} 人体验 · 好评率 {{goodRate(s.rating)}}% · {{s.durationMinutes}} 分钟</div>
          <button class="promise" @click="open=!open"><div class="pl"><span><ico n="shield" :s="13"/>退改规则</span><ico :n="open?'down':'right'" :s="13"/></div>
            <p v-if="open">{{D.brand.cancelRuleText}}</p></button>
        </div>
        <div class="d-sec"><h3>标准护理流程<span>共 {{s.steps.length}} 步 · {{s.durationMinutes}} 分钟</span></h3>
          <div class="tl"><div v-for="x in s.steps" :key="x.order" class="st"><span class="no">{{x.order}}</span><div class="tx"><b>{{x.title}}<em>{{x.duration}}</em></b><p>{{x.desc}}</p></div></div></div></div>
        <div class="d-sec"><h3>擅长此项目的手艺人<span>{{store.name}}</span></h3>
          <button v-for="t in techs" :key="t.id" class="rec-tech press" @click="book({svc:s.id, tech:t.id})"><img :src="IMG(t.avatarKey)" alt=""><div><div class="n">{{t.name}}</div><div class="t">{{t.title}} · {{t.rating}} 分</div></div>
            <div class="sl"><span v-for="x in todaySlots(t, s, 2)" :key="x" @click.stop="book({svc:s.id, tech:t.id, date:'2026-12-02', time:x})">{{x}}</span><span v-if="!todaySlots(t, s, 1).length" style="background:#F1EEEA;color:#A1968E">明日可约</span></div></button></div>
        <div class="d-sec"><h3>顾客评价<span>好评率 {{goodRate(s.rating)}}%</span></h3>
          <div v-for="r in reviews" :key="r.user" class="review"><div class="h"><span class="av">{{r.user.slice(0,1)}}</span>{{r.user}}<span class="stars"><ico v-for="i in 5" :key="i" n="starF" :s="11"/></span><small>{{r.date}}</small></div>
            <p>{{r.content}}</p></div></div>
        <div style="height:96px"></div>
      </div>
      <div class="d-bar"><button class="ic" @click="consult"><ico n="service" :s="21"/>咨询门店</button><button class="ic" :class="{on:fav}" @click="toggleFav"><ico :n="fav?'heartF':'heart'" :s="21"/>{{fav?'已收藏':'收藏'}}</button>
        <button class="btn press" @click="book({svc:s.id})">选择技师与时间</button></div></div>`,
  };

  /* ---------- 技师 ---------- */
  const BookTechs = {
    name: 'BookTechs', props: ['route'],
    setup() {
      MP.useNavTheme(() => false);
      const sort = ref('rec'), flt = ref('all');
      const map = { all: null, head: 'headspa', face: 'facial', aroma: 'aroma' };
      const list = computed(() => {
        let a = D.technicians.filter((t) => t.storeIds.includes(st.storeId) && (!map[flt.value] || t.specialtyCategories.includes(map[flt.value])));
        if (sort.value === 'rate') a = [...a].sort((x, y) => y.rating - x.rating);
        if (sort.value === 'early') a = [...a].sort((x, y) => (todaySlots(x, null, 1)[0] || '99').localeCompare(todaySlots(y, null, 1)[0] || '99'));
        return a;
      });
      const slotGo = (t, x) => book({ svc: defaultSvc(t).id, tech: t.id, date: NOW_DATE, time: x });
      return { sort, flt, list, IMG, store, ov, todaySlots, slotGo, book, defaultSvc };
    },
    template: `<div class="page"><nav-bar :back="false" title="手艺人"/>
      <div class="sticky-top"><button class="store-line" @click="ov.storeSheet=true"><ico n="pin" :s="15"/>{{store.name}}<ico n="down" :s="13"/><span class="inf">{{list.length}} 位手艺人在岗</span></button>
        <div class="sort"><button :class="{on:sort==='rec'}" @click="sort='rec'">推荐</button><button :class="{on:sort==='rate'}" @click="sort='rate'">高分</button><button :class="{on:sort==='early'}" @click="sort='early'">最早可约</button>
          <span class="flt"><button v-for="(v,k) in {all:'全部',head:'头疗',face:'面部',aroma:'芳疗'}" :key="k" :class="{on:flt===k}" @click="flt=k">{{v}}</button></span></div></div>
      <div class="page-scroll above-tab" style="top:calc(var(--sb) + var(--nav) + 82px)">
        <div v-for="t in list" :key="t.id" class="tech-card card">
          <div class="top"><div class="av"><img :src="IMG(t.avatarKey)" :alt="t.name"><i>{{t.title.includes('首席')?'首席':t.title.includes('资深')?'资深':'高级'}}</i></div>
            <div class="in"><div class="n">{{t.name}}</div><div class="t">{{t.title}} · 从业 {{t.experienceYears}} 年</div>
              <div class="r"><b><ico n="starF" :s="12"/>{{t.rating}}</b>服务 {{t.serviceCount.toLocaleString()}} 人次</div>
              <div class="tg"><span v-for="x in t.specialties" :key="x" class="chip">{{x}}</span></div></div>
            <button class="btn sm press" @click="book({svc:defaultSvc(t).id, tech:t.id})">约她</button></div>
          <div class="today"><div class="l"><span>今日剩余可约 · {{defaultSvc(t).name.replace(/ SPA|院线级/g,'')}}</span></div>
            <div class="hscroll sl"><button v-for="x in todaySlots(t)" :key="x" @click="slotGo(t,x)">{{x}}</button><span v-if="!todaySlots(t).length" class="muted" style="font-size:12px">今日已约满，可预约明天及以后</span></div></div>
        </div>
        <div v-if="!list.length" class="empty"><div class="e-ico"><ico n="user" :s="40"/></div>该方向暂无在岗手艺人</div>
        <div class="tab-pad"></div>
      </div><tab-bar current="/techs"/></div>`,
  };

  /* ---------- 日期与时间槽 ---------- */
  const BookSchedule = {
    name: 'BookSchedule', props: ['route'],
    setup(props) {
      MP.useNavTheme(() => false);
      const q = props.route.query;
      const re = q.resched ? st.appts.find((a) => a.id === q.resched) : null;
      const f = reactive({
        svc: re ? re.serviceId : q.svc || '', tech: re ? re.technicianId : q.tech || 'auto', date: re ? re.date : q.date || NOW_DATE, start: '', assigned: '', svcSheet: false,
      });
      if (f.date < NOW_DATE) f.date = NOW_DATE;
      const svc = computed(() => SVC[f.svc]);
      const cands = computed(() => techsFor(svc.value, st.storeId));
      watch(cands, (c) => { if (f.tech !== 'auto' && !c.some((t) => t.id === f.tech)) f.tech = 'auto'; }, { immediate: true });
      const n = computed(() => (svc.value ? svc.value.slotCount : 1));
      const ex = re ? re.id : '';
      const tryStart = (t, silent) => {
        if (!svc.value) { if (!silent) { MP.toast('请先选择预约项目'); f.svcSheet = true; } return false; }
        const ids = f.tech === 'auto' ? cands.value.map((x) => x.id) : [f.tech];
        let first = null;
        for (const id of ids) { const r = check(id, f.date, t, n.value, ex); if (r.ok) { f.start = t; f.assigned = id; return true; } if (!first || (r.why === 'busy' && first.why !== 'busy')) first = r; }
        if (!silent) {
          const dur = svc.value.durationMinutes;
          if (first.why === 'busy') MP.toast(`该项目需 ${dur} 分钟，${first.at} 已被约，请换其他时段`);
          else if (first.why === 'close') MP.toast(`该项目需 ${dur} 分钟，超出可约时段，请换其他时段`);
          else MP.toast('该时段已过，请选择其他时间');
        }
        return false;
      };
      if (q.time) tryStart(q.time, true);
      const state = (t) => {
        if (isPast(f.date, t)) return 'past';
        const ids = f.tech === 'auto' ? cands.value.map((x) => x.id) : [f.tech];
        const free = ids.some((id) => !busy(id, f.date, ex).has(t));
        if (f.start) { const d = toMin(t) - toMin(f.start); if (d === 0) return 'start'; if (d > 0 && d < n.value * 30) return 'occ'; }
        return free ? 'free' : 'booked';
      };
      const tap = (t) => { const s = state(t); if (s === 'past' || s === 'booked') return; if (s === 'start') { f.start = ''; return; } tryStart(t); };
      watch(() => [f.tech, f.date, f.svc], () => { if (f.start && !tryStart(f.start, true)) f.start = ''; });
      const endT = computed(() => (f.start && svc.value ? fmt(toMin(f.start) + svc.value.durationMinutes) : ''));
      const pickSvc = (s) => { f.svc = s.id; f.svcSheet = false; };
      const next = () => {
        if (!f.start) return;
        if (re) {
          Object.assign(re, { date: f.date, startTime: f.start, endTime: endT.value, technicianId: f.assigned, technicianName: TECH[f.assigned].name, technicianAvatarKey: TECH[f.assigned].avatarKey });
          MP.toast('改期成功', { icon: 'success' });
          setTimeout(() => MP.back(), 600);
          return;
        }
        st.draft = { svc: f.svc, tech: f.assigned, techPicked: f.tech, date: f.date, start: f.start, end: endT.value };
        MP.go('/confirm');
      };
      const dotCls = (d) => (d.availability === 'tight' ? 'tight' : '');
      const dayShort = (date) => { const d = DAYS.find((x) => x.date === date); const [, m, dd] = date.split('-'); return (d ? d.weekday + ' ' : '') + `${+m}月${+dd}日`; };
      return { dayShort, f, svc, cands, state, tap, endT, pickSvc, next, D, IMG, DAYS, SECTIONS, dayLabel, re, store, TECH, dotCls };
    },
    template: `<div class="page"><nav-bar :title="re ? '免费改期' : '选择时间'"/>
      <div class="page-scroll with-nav">
        <div class="sch-sum card">
          <button class="sch-row" @click="!re && (f.svcSheet=true)"><span class="k">预约项目</span>
            <span v-if="svc" class="v ell">{{svc.name}}<small>{{svc.durationMinutes}} 分钟 · ¥{{svc.price}} · {{store.name}}</small></span>
            <span v-else class="v need"><ico n="info" :s="15"/>请选择预约项目</span>
            <span v-if="!re" class="chg">{{svc?'更换':'去选择'}}<ico n="right" :s="13"/></span></button>
          <div class="sch-row" style="display:block;padding-top:12px"><span class="k" style="display:block;margin-bottom:8px">服务技师</span>
            <div class="hscroll tech-chips"><button :class="{on:f.tech==='auto'}" @click="f.tech='auto'"><span class="auto"><ico n="sparkle" :s="16"/></span>系统智能安排（最快）</button>
              <button v-for="t in cands" :key="t.id" :class="{on:f.tech===t.id}" @click="f.tech=t.id"><img :src="IMG(t.avatarKey)" alt="">{{t.name.split(' · ')[0]}}</button></div></div>
        </div>
        <div class="hscroll days"><button v-for="d in DAYS" :key="d.date" :class="{on:f.date===d.date}" @click="f.date=d.date"><span>{{d.weekday}}</span><b>{{d.shortDate}}</b><i :class="dotCls(d)"></i></button><div style="flex:none;width:4px"></div></div>
        <div class="legend"><span><i></i>可约</span><span><i class="b"></i>已约</span><span><i class="s"></i>开始</span><span><i class="o"></i>预计占用</span></div>
        <div class="slots card">
          <template v-for="sec in SECTIONS" :key="sec.period"><h5>{{sec.period}}<span>{{sec.slots[0]}} - {{sec.slots[sec.slots.length-1]}}</span></h5>
            <div class="grid4"><button v-for="t in sec.slots" :key="t" class="slot" :class="state(t)" @click="tap(t)">{{t}}
              <small v-if="state(t)==='booked'">已约</small><small v-else-if="state(t)==='past'">已过</small><small v-else-if="state(t)==='occ'">预计占用</small><small v-else-if="state(t)==='start'">{{svc?svc.durationMinutes+'分钟':''}}</small></button></div></template>
        </div>
        <div style="padding:12px 18px 0;font-size:11px;color:var(--text-muted);line-height:1.6">按项目时长自动占用连续时段（30 分钟一格），若后续时段已被约将无法选择。</div>
        <div style="height:110px"></div>
      </div>
      <div class="sch-bar"><div class="l"><template v-if="f.start"><b>{{dayShort(f.date)}} {{f.start}}-{{endT}}</b><span>技师：{{TECH[f.assigned].name}}{{f.tech==='auto'?'（系统安排）':''}}</span></template>
        <template v-else><b style="color:var(--text-muted);font-family:var(--font)">请选择开始时间</b><span>{{svc ? svc.name : '先选择预约项目'}}</span></template></div>
        <button class="btn press" :disabled="!f.start" @click="next">{{re ? '确认改期' : '下一步，确认预约'}}</button></div>
      <sheet :show="f.svcSheet" title="选择护理项目" max="76%" @close="f.svcSheet=false">
        <button v-for="s in D.services" :key="s.id" class="pick-svc press" @click="pickSvc(s)"><img :src="IMG(s.imageKey)" alt=""><div style="min-width:0"><div class="n ell">{{s.name}}</div><div class="s">{{s.durationMinutes}} 分钟 · {{s.tags[1]}}</div></div><span class="price accent"><small>¥</small>{{s.price}}</span></button>
        <div style="height:10px"></div></sheet>
    </div>`,
  };

  /* ---------- 确认预约 ---------- */
  const BookConfirm = {
    name: 'BookConfirm', props: ['route'],
    setup() {
      MP.useNavTheme(() => false);
      const dr = st.draft;
      if (!dr) { setTimeout(() => MP.tab('/services'), 0); return { dr: null }; }
      const s = SVC[dr.svc], t = TECH[dr.tech];
      const f = reactive({ people: 1, pay: '', tags: [], note: '' });
      const card = computed(() => { const c = cardFor(s); return c && c.remainingSessions >= f.people ? c : null; });
      watch(card, (c) => { if (!c && f.pay === 'card') f.pay = 'full'; });
      f.pay = cardFor(s) ? 'card' : 'full';
      const full = computed(() => s.price * f.people);
      const coupon = computed(() => st.coupons.filter((c) => c.status === 'available' && full.value >= c.threshold).sort((a, b) => b.value - a.value)[0] || null);
      const amount = computed(() => (f.pay === 'card' ? 0 : f.pay === 'deposit' ? D.brand.depositAmount * f.people : full.value - (coupon.value ? coupon.value.value : 0)));
      const roomList = ROOMS[st.storeId] || ROOMS['bst-01'];
      const room = computed(() => (f.people === 2 ? roomList[roomList.length - 1] : roomList[(dr.start.charCodeAt(1) + dr.date.charCodeAt(9)) % (roomList.length - 1)]));
      const late = minsToStart({ date: dr.date, startTime: dr.start }) < 120;
      const freeBy = computed(() => { const m = toMin(dr.start) - 120; return dr.date === NOW_DATE ? `今日 ${fmt(m)} 前` : `${dayLabel(dr.date).replace(/（.*）/, '')} ${fmt(m)} 前`; });
      const tg = (x) => { const i = f.tags.indexOf(x); i >= 0 ? f.tags.splice(i, 1) : f.tags.push(x); };
      const submit = async () => {
        const amt = amount.value;
        if (amt > 0) { try { await MP.pay({ merchant: '素屿美学 · ' + store.value.name, amount: amt }); } catch (e) { return; } }
        const code = String(10000000 + Math.floor(MP.rng(dr.date + dr.start + Date.now())() * 89999999)).replace(/(\d{4})(\d{4})/, '$1 $2');
        let paySummary = '', payType = f.pay;
        if (f.pay === 'card') { card.value.remainingSessions -= f.people; paySummary = `已用「${card.value.name}」抵扣 ${f.people} 次`; }
        else if (f.pay === 'deposit') paySummary = `已付定金 ¥${amt}，尾款到店支付`;
        else { paySummary = '微信全额支付' + (coupon.value ? `（已用${coupon.value.title.replace(/礼券|券$/, '')}券）` : ''); if (coupon.value) coupon.value.status = 'used'; }
        const a = {
          id: 'SY20261202' + String(++st.seq).padStart(3, '0'), status: 'upcoming', statusText: '待到店', countdownText: '', storeId: st.storeId, storeName: store.value.name, storeAddress: store.value.address,
          roomName: room.value, serviceId: s.id, serviceName: s.name, durationMinutes: s.durationMinutes, technicianId: t.id, technicianName: t.name, technicianAvatarKey: t.avatarKey,
          date: dr.date, startTime: dr.start, endTime: dr.end, verificationCode: code, payType, paySummary, paidAmount: amt, preferences: [...f.tags], note: f.note, people: f.people, imageKey: s.imageKey, cardId: f.pay === 'card' ? card.value.id : '',
        };
        st.appts.unshift(a);
        st.points += Math.floor(amt);
        st.draft = null;
        MP.toast('预约成功', { icon: 'success' });
        if (MP.router.stack.length >= 3) MP.popThen(2, '/appointments'); else MP.replace('/appointments');
        setTimeout(() => (ov.voucher = a.id), 700);
      };
      return { late, dr, s, t, f, card, full, coupon, amount, room, freeBy, tg, submit, IMG, D, st, store, dayLabel, cardFor };
    },
    template: `<div class="page"><nav-bar title="确认预约"/>
      <div v-if="dr" class="page-scroll with-nav"><div class="cf-wrap">
        <div class="cf-card card"><div class="ov-strip"></div>
          <div class="ov-svc"><img :src="IMG(s.imageKey)" alt=""><div style="min-width:0"><div class="n">{{s.name}}</div><div class="s">{{s.durationMinutes}} 分钟 · {{s.subtitle}}</div></div></div>
          <div class="kv"><span>门店</span><b>{{store.name}}</b></div>
          <div class="kv"><span>时间</span><b class="num">{{dayLabel(dr.date)}} {{dr.start}} - {{dr.end}}</b></div>
          <div class="kv"><span>技师</span><b><img :src="IMG(t.avatarKey)" alt="">{{t.name}}<small class="muted" v-if="dr.techPicked==='auto'" style="font-weight:400;font-size:11px">系统安排</small></b></div>
          <div class="kv"><span>房间</span><b>{{room}}</b></div></div>
        <div class="cf-card card"><h4>到店人信息</h4>
          <div class="kv" style="border-top:0"><span>联系人</span><b><input v-model="st.contact.name" maxlength="10" aria-label="联系人"></b></div>
          <div class="kv"><span>手机号</span><b><input v-model="st.contact.phone" maxlength="13" aria-label="手机号" class="num"></b></div>
          <div class="kv"><span>到店人数</span><span class="seg2"><button :class="{on:f.people===1}" @click="f.people=1">1 人</button><button :class="{on:f.people===2}" @click="f.people=2">2 人同行</button></span></div></div>
        <div class="cf-card card"><h4>结算方式</h4>
          <button class="payopt press" :class="{on:f.pay==='card', dis:!card}" @click="card ? f.pay='card' : $MP.toast(cardFor(s) ? '次卡剩余次数不足' : '暂无适用此项目的次卡')"><span class="rd"></span>
            <div style="flex:1;min-width:0"><div class="t">使用疗程次卡抵扣<span v-if="card" class="chip gold">推荐</span></div>
              <div class="d" v-if="card">{{card.name}} · 当前余 {{card.remainingSessions}} 次 → 抵扣 {{f.people}} 次</div><div class="d" v-else>{{cardFor(s) ? '次卡剩余次数不足' : '暂无适用此项目的次卡'}}</div></div><span class="am" v-if="card">¥0.00</span></button>
          <button class="payopt press" :class="{on:f.pay==='deposit'}" @click="f.pay='deposit'"><span class="rd"></span>
            <div style="flex:1"><div class="t">在线支付预约定金</div><div class="d">尾款到店核销后支付，可叠加礼券</div></div><span class="am">¥{{D.brand.depositAmount*f.people}}</span></button>
          <button class="payopt press" :class="{on:f.pay==='full'}" @click="f.pay='full'"><span class="rd"></span>
            <div style="flex:1"><div class="t">全额在线支付 ¥{{full}}</div><div class="d">{{coupon ? '自动使用「'+coupon.title+'」 -¥'+coupon.value : '暂无可用礼券'}}</div></div><span class="am">¥{{full-(coupon?coupon.value:0)}}</span></button></div>
        <div class="cf-card card"><h4>护理偏好</h4><div class="ptags"><button v-for="x in D.brand.preferenceTags" :key="x" :class="{on:f.tags.includes(x)}" @click="tg(x)">{{x}}</button></div>
          <textarea v-model="f.note" maxlength="60" placeholder="其他需要技师提前了解的情况（选填）"></textarea></div>
        <div class="rule"><b><ico n="shield" :s="15"/>退改保障</b><template v-if="late">本次预约距开始已不足 2 小时，预约成功后如需改期或取消请联系门店；</template><template v-else>距预约开始前 2 小时（{{freeBy}}）支持免费改期或全额退还定金 / 次卡次数；</template>爽约将扣除定金。</div>
        <div style="height:100px"></div>
      </div></div>
      <div v-if="dr" class="cf-bar"><div class="l"><template v-if="f.pay==='card'"><span>次卡抵扣 {{f.people}} 次 · </span><span class="price"><small>¥</small>0</span></template>
        <template v-else><span>{{f.pay==='deposit'?'定金 ':'实付 '}}</span><span class="price"><small>¥</small>{{amount}}</span></template></div>
        <button class="btn press" @click="submit">确认预约</button></div></div>`,
  };

  /* ---------- 我的预约 ---------- */
  const BookAppts = {
    name: 'BookAppts', props: ['route'],
    setup(props) {
      MP.useNavTheme(() => false);
      const tab = ref(props.route.query.tab || 'upcoming');
      MP.useActive(() => { if (props.route.query.tab) tab.value = props.route.query.tab; });
      const list = computed(() => st.appts.filter((a) => a.status === tab.value));
      const cnt = (s) => st.appts.filter((a) => a.status === s).length;
      const resched = (a) => { if (minsToStart(a) < 120) return MP.alert({ title: '无法线上改期', content: '距预约开始已不足 2 小时，如需调整请联系门店。' }); book({ resched: a.id }); };
      const cancel = async (a) => {
        if (!(await MP.confirm({ title: '取消预约', content: `确定取消「${a.serviceName}」吗？\n${a.payType === 'session_card' || a.payType === 'card' ? '次卡次数将退回卡内' : a.paidAmount ? '已付 ¥' + a.paidAmount + ' 将原路退回' : ''}`, ok: '取消预约', cancel: '再想想', danger: true }))) return;
        a.status = 'cancelled'; a.statusText = '已取消';
        if (a.payType === 'card' || a.payType === 'session_card') {
          const c = st.cards.find((c) => c.id === (a.cardId || 'sc-01')); if (c) c.remainingSessions = Math.min(c.totalSessions, c.remainingSessions + (a.people || 1));
          a.countdownText = '次卡次数已退回';
        } else a.countdownText = a.paidAmount ? `¥${a.paidAmount} 已原路退回` : '预约已取消';
        tab.value = 'cancelled';
        MP.toast('已取消，' + a.countdownText);
      };
      const rate = reactive({ show: false, a: null, n: 5 });
      const submitRate = () => { rate.a.reviewed = true; rate.show = false; st.points += 20; MP.toast('评价成功，积分 +20', { icon: 'success' }); };
      const again = (a) => book({ svc: a.serviceId, tech: a.technicianId });
      return { tab, list, cnt, resched, cancel, rate, submitRate, again, IMG, ov, dayLabel, countdown };
    },
    template: `<div class="page"><nav-bar title="我的预约"/>
      <div class="tabs-line" style="position:absolute;left:0;right:0;top:calc(var(--sb) + var(--nav));z-index:5">
        <button :class="{on:tab==='upcoming'}" @click="tab='upcoming'">待到店<i>{{cnt('upcoming')||''}}</i></button><button :class="{on:tab==='completed'}" @click="tab='completed'">已完成</button><button :class="{on:tab==='cancelled'}" @click="tab='cancelled'">已取消</button></div>
      <div class="page-scroll" style="top:calc(var(--sb) + var(--nav) + 46px)">
        <div v-for="a in list" :key="a.id" class="ap-card card">
          <div class="stbar" :class="{done:a.status==='completed', cancel:a.status==='cancelled'}"><b><span v-if="a.status==='upcoming'" class="live"></span>{{a.statusText}}</b><span>{{countdown(a)}}</span></div>
          <div class="bd"><img :src="IMG(a.imageKey)" alt=""><div style="min-width:0;flex:1"><div class="n ell">{{a.serviceName}}</div><div class="tm">{{dayLabel(a.date)}} {{a.startTime}} - {{a.endTime}}</div>
            <div class="st"><img :src="IMG(a.technicianAvatarKey)" alt="">{{a.technicianName}} · {{a.storeName}}</div></div></div>
          <div class="pay">{{a.paySummary}}<template v-if="a.roomName && a.status==='upcoming'"> · {{a.roomName}}</template></div>
          <div class="ops">
            <template v-if="a.status==='upcoming'"><button class="btn sm ghost" @click="resched(a)">免费改期</button><button class="btn sm ghost" @click="cancel(a)">取消预约</button><button class="btn sm" @click="ov.voucher=a.id">出示核销码</button></template>
            <template v-else-if="a.status==='completed'"><button class="btn sm ghost" :disabled="a.reviewed" :style="a.reviewed?{background:'#F3EFEA',color:'#A1968E',boxShadow:'none'}:null" @click="rate.a=a; rate.n=5; rate.show=true">{{a.reviewed?'已评价':'写评价'}}</button><button class="btn sm" @click="again(a)">再次预约</button></template>
            <template v-else><button class="btn sm" @click="again(a)">重新预约</button></template></div>
        </div>
        <div v-if="!list.length" class="empty"><div class="e-ico"><ico n="calendar" :s="40"/></div>暂无{{tab==='upcoming'?'待到店':tab==='completed'?'已完成':'已取消'}}的预约<div style="margin-top:16px"><button class="btn sm" @click="$MP.tab('/services')">去预约</button></div></div>
        <div style="height:60px"></div>
      </div>
      <sheet :show="rate.show" title="评价本次护理" max="70%" @close="rate.show=false">
        <div class="stars-pick"><button v-for="i in 5" :key="i" :class="{on:i<=rate.n}" @click="rate.n=i"><ico n="starF" :s="34"/></button></div>
        <div class="rate-tip">{{['','不满意','一般','还不错','很满意','超出期待'][rate.n]}}</div>
        <div class="ptags" style="justify-content:center"><button class="on">手法专业</button><button class="on">环境安静</button><button>零推销</button><button>准时开始</button></div>
        <template #foot><div class="sheet-foot"><button class="btn press" @click="submitRate">提交评价</button></div></template></sheet>
    </div>`,
  };

  /* ---------- 会员 ---------- */
  const BookMember = {
    name: 'BookMember', props: ['route'],
    setup() {
      const scrolled = ref(false);
      MP.useNavTheme(() => false);
      const m = D.member;
      const next = computed(() => upcoming.value[0]);
      const avail = computed(() => st.coupons.filter((c) => c.status === 'available').length);
      const useCard = (c) => { const s = SVC[c.applicableServiceIds[0]]; book({ svc: s.id }); };
      const menu = (k) => {
        if (k === 'fav') MP.alert({ title: '我的收藏', content: st.favs.length ? st.favs.map((id) => SVC[id].name).join('\n') : '暂无收藏' });
        else if (k === 'cs') MP.confirm({ title: '联系门店', content: `${store.value.name}\n${store.value.phone}`, ok: '拨打', cancel: '取消' });
        else MP.alert({ title: '关于素屿美学', content: '门店、技师与会员数据均为虚构。' });
      };
      return { m, st, next, avail, useCard, menu, IMG, ov, scrolled, dayLabel, countdown };
    },
    template: `<div class="page"><nav-bar :back="false" :transparent="!scrolled" :line="scrolled" :dark="false"><span :style="{opacity:scrolled?1:0}">我的</span></nav-bar>
      <div class="page-scroll above-tab" @scroll="scrolled=$event.target.scrollTop>60">
        <div class="m-head"><div class="blk"><span class="off">88<small>折</small></span>
          <div class="u"><img :src="IMG(m.avatarKey)" alt=""><div><div class="nm">{{m.nickname}}</div><div class="lv">{{m.levelName}}</div></div></div>
          <div class="gr"><span>成长值 2,130 / 3,000</span><span>有效期至 2027-12-31</span></div><div class="gb"><i></i></div></div></div>
        <div class="as4 card">
          <button @click="ov.recharge=true"><b><small>¥</small>{{st.balance.toLocaleString()}}</b><span>储值余额</span></button>
          <button @click="$refs.cards && $refs.cards.scrollIntoView({behavior:'smooth',block:'center'})"><b>{{st.cards.filter(c=>c.remainingSessions>0).length}}</b><span>疗程次卡</span></button>
          <button @click="$MP.toast('礼券 ' + avail + ' 张')"><b>{{avail}}</b><span>礼券</span></button>
          <button @click="$MP.toast('积分 ' + st.points.toLocaleString())"><b>{{st.points.toLocaleString()}}</b><span>积分</span></button></div>
        <div class="cards-sec card" ref="cards"><h4>我的疗程次卡</h4>
          <div v-for="(c,i) in st.cards" :key="c.id" class="scard" :class="{b:i===1}"><div class="n">{{c.name}}</div><div class="v">有效期至 {{c.validUntil}} · 单次价值 ¥{{c.perSessionValue}}</div>
            <div class="dots"><i v-for="k in c.totalSessions" :key="k" :class="{on:k<=c.remainingSessions}"></i></div>
            <div class="ft"><b>{{c.remainingSessions}}<small> / {{c.totalSessions}} 次剩余</small></b><button class="btn press" @click="useCard(c)">去约一次</button></div></div></div>
        <div class="box-sec card"><h4>我的预约<span @click="$MP.go('/appointments')" style="display:flex;align-items:center">全部<ico n="right" :s="12"/></span></h4>
          <button v-if="next" class="next-ap press" @click="$MP.go('/appointments')"><img :src="IMG(next.imageKey)" alt=""><div style="min-width:0"><div class="n ell">{{next.serviceName}}</div><div class="t">{{dayLabel(next.date)}} {{next.startTime}} · {{next.technicianName.split(' · ')[0]}}</div><div class="muted" style="font-size:11px;margin-top:3px">{{countdown(next)}}</div></div><ico n="right" :s="16"/></button>
          <div v-else class="muted" style="font-size:13px;padding:6px 0">暂无待到店预约</div></div>
        <button class="topup press" @click="ov.recharge=true"><div><b>充 ¥2,000 赠 ¥300</b></div><span class="go">去储值</span></button>
        <div class="box-sec card prof"><h4>个人护理档案</h4>
          <div><span>肤质</span>{{m.skinProfile.skinType}}</div><div><span>手法偏好</span>{{m.skinProfile.pressurePref}}</div><div><span>备注</span>{{m.skinProfile.notes}}</div></div>
        <div class="mlist card">
          <button @click="$MP.go('/appointments')"><span class="ic"><ico n="calendar" :s="19"/></span>我的预约<span class="r">{{st.appts.filter(a=>a.status==='upcoming').length}} 个待到店<ico n="right" :s="14"/></span></button>
          <button @click="menu('fav')"><span class="ic"><ico n="heart" :s="19"/></span>我的收藏<span class="r"><ico n="right" :s="14"/></span></button>
          <button @click="ov.storeSheet=true"><span class="ic"><ico n="store" :s="19"/></span>切换门店<span class="r">{{st.storeId && ''}}<ico n="right" :s="14"/></span></button>
          <button @click="menu('cs')"><span class="ic"><ico n="phone" :s="19"/></span>联系门店<span class="r"><ico n="right" :s="14"/></span></button>
          <button @click="menu('about')"><span class="ic"><ico n="info" :s="19"/></span>关于素屿<span class="r"><ico n="right" :s="14"/></span></button></div>
        <div class="tab-pad"></div>
      </div><tab-bar current="/member"/></div>`,
  };

  /* ---------- 全局弹层：核销码 / 门店 / 储值 ---------- */
  const BookVoucher = {
    setup() {
      const a = computed(() => st.appts.find((x) => x.id === ov.voucher));
      const big = ref(false), phase = ref('');
      watch(() => ov.voucher, () => { big.value = false; phase.value = ''; });
      const verify = () => {
        phase.value = 'ing';
        setTimeout(() => {
          const x = a.value; if (!x) return;
          phase.value = 'ok';
          x.status = 'completed'; x.statusText = '已完成'; x.countdownText = '感谢您的到访';
          st.points += 30;
        }, 900);
      };
      const close = () => { ov.voucher = ''; };
      return { a, big, phase, verify, close, dayLabel, qr: (c) => MP.qrSvg('SUYU' + c, '#3D2E24') };
    },
    template: `<transition name="dlg"><div v-if="a" class="vc-wrap"><div class="mask" style="z-index:0" @click="close"></div>
      <div class="vc"><div class="strip"></div><button class="x" @click="close"><ico n="close" :s="18"/></button>
        <div class="sn">{{a.storeName}}</div><div class="rm">{{a.roomName}}</div>
        <div class="qr" :class="{big}" @click="phase!=='ok' && (big=!big)"><div v-html="qr(a.verificationCode)" style="width:100%;height:100%"></div>
          <div v-if="phase==='ok' || a.status==='completed'" class="ok"><span><ico n="check" :s="30" style="color:#fff"/></span>核销成功</div></div>
        <div class="code num" :class="{used:a.status==='completed'}">{{a.verificationCode}}</div>
        <div v-if="a.status==='completed'" class="tip">已核销</div>
        <div class="meta"><div><span>护理项目</span><span>{{a.serviceName}}</span></div><div><span>预约时间</span><span class="num">{{dayLabel(a.date)}} {{a.startTime}}-{{a.endTime}}</span></div><div><span>服务技师</span><span>{{a.technicianName}}</span></div></div>
        <button v-if="a.status==='upcoming'" class="demo press" @click="verify"><template v-if="phase==='ing'">店员扫码中…</template><template v-else><b>模拟店员扫码核销</b><ico n="scan" :s="15"/></template></button>
        <div v-else class="done-msg"><ico n="checkO" :s="16"/>核销成功</div>
      </div></div></transition>`,
  };
  const BookStoreSheet = {
    setup() {
      const pick = (s) => { st.storeId = s.id; ov.storeSheet = false; MP.toast('已切换至 ' + s.name); };
      return { ov, st, D, IMG, pick };
    },
    template: `<sheet :show="ov.storeSheet" title="选择门店" max="78%" @close="ov.storeSheet=false">
      <button v-for="s in D.stores" :key="s.id" class="st-opt press" :class="{on:s.id===st.storeId}" @click="pick(s)"><img :src="IMG(s.imageKey)" alt="">
        <div style="min-width:0;flex:1"><div class="n">{{s.name}}<i v-if="s.id===st.storeId">当前</i></div><div class="a">{{s.address}} · {{s.businessHours}} · 包间 {{s.privateRooms}} 间</div>
          <div class="p"><ico n="info" :s="12"/>{{s.parkingTip}}</div></div><span class="d">{{s.distanceText}}</span></button>
      <div style="height:8px"></div></sheet>`,
  };
  const BookRecharge = {
    setup() {
      const sel = ref(1);
      const tiers = D.member.rechargeTiers;
      const go = async () => {
        const t = tiers[sel.value];
        try { await MP.pay({ merchant: '素屿美学 · 会员储值', amount: t.amount }); } catch (e) { return; }
        ov.recharge = false; st.balance += t.amount + t.bonus;
        if (sel.value >= 1) { const c = st.cards.find((c) => c.id === 'sc-01'); if (c) { c.totalSessions += sel.value; c.remainingSessions += sel.value; } }
        MP.toast(`储值成功，到账 ¥${(t.amount + t.bonus).toLocaleString()}`, { icon: 'success' });
      };
      return { ov, sel, tiers, go, st };
    },
    template: `<sheet :show="ov.recharge" title="储值礼遇" max="72%" @close="ov.recharge=false">
      <div style="padding:0 16px 10px;font-size:12px;color:var(--text-muted)">当前余额 <b class="num" style="color:var(--text-primary);font-size:14px">¥{{st.balance.toLocaleString()}}</b></div>
      <div class="tiers"><button v-for="(t,i) in tiers" :key="i" class="tier press" :class="{on:sel===i}" @click="sel=i"><b><small>¥</small>{{t.amount.toLocaleString()}}</b><div>赠 <em>¥{{t.bonus}}</em><br>{{t.extra}}</div></button></div>
      <template #foot><div class="sheet-foot"><button class="btn press" @click="go">立即储值 ¥{{tiers[sel].amount.toLocaleString()}}</button></div></template></sheet>`,
  };

  MP.mount({
    appName: '素屿美学', brand: '#6B4F3B', home: '/home', exitUrl: '../',
    caption: '素屿美学 · 美业预约小程序',
    about: '门店、技师、排期与会员数据均为虚构。',
    reset: () => MP.wipe(KEY),
    routes: {
      '/home': { comp: BookHome, tab: true }, '/services': { comp: BookServices, tab: true }, '/techs': { comp: BookTechs, tab: true }, '/member': { comp: BookMember, tab: true },
      '/service': { comp: BookService }, '/schedule': { comp: BookSchedule }, '/confirm': { comp: BookConfirm }, '/appointments': { comp: BookAppts },
    },
    tabs: () => [
      { path: '/home', text: '首页', icon: 'home', iconOn: 'homeF' },
      { path: '/services', text: '项目', icon: 'spa', iconOn: 'spaF' },
      { path: '/techs', text: '技师', icon: 'team', iconOn: 'teamF' },
      { path: '/member', text: '我的', icon: 'user', iconOn: 'userF', dot: upcoming.value.length > 0 },
    ],
    overlays: { BookVoucher, BookStoreSheet, BookRecharge },
  });
})();
