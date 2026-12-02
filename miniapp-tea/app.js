/* 山岚茶事 · 茶饮点单小程序（纯前端演示） */
(function () {
  const { reactive, ref, computed, watch, nextTick, onMounted, onActivated, onDeactivated } = Vue;
  const D = window.TEA_DATA;
  const IMG = (k) => 'img/' + k + '.webp';
  const PROD = Object.fromEntries(D.products.map((p) => [p.id, p]));
  const STORE = (id) => D.stores.find((s) => s.id === id) || D.stores[0];
  const isDrink = (p) => p && !['tc-bakery', 'tc-gift'].includes(p.categoryId);
  const money = (n) => (Math.round(n * 100) / 100).toFixed(2);
  const intMoney = (n) => (Number.isInteger(n) ? String(n) : money(n));
  const KEY = 'shanlan-tea-demo-v1';
  const T0 = Date.now(), BASE_MIN = 15 * 60 + 10;
  const nowMin = () => BASE_MIN + Math.floor((Date.now() - T0) / 60000);
  const hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const MTN = '<svg viewBox="0 0 390 90" preserveAspectRatio="none" width="100%" height="100%"><path d="M0 90V58c26-10 44-22 70-18s40 18 62 12 38-34 66-36 36 22 60 24 40-26 66-28 44 12 66 22v56Z" fill="#fff"/><path d="M0 90V72c34-6 56-16 86-12s52 14 82 8 50-20 80-20 54 16 82 18 40-6 60-10v34Z" fill="#fff" opacity=".6"/></svg>';

  /* ---------- 状态 ---------- */
  const defaults = {
    storeId: 'ts-01', mode: 'pickup', cart: [], orders: D.orders, coupons: D.coupons,
    balance: D.member.balance, points: D.member.points, growth: D.member.growthCurrent, giftCards: D.member.giftCardCount,
    codeSeq: 88, history: ['桂花', '杨枝甘露'], phone: '138****6219', claimed: false, taste: ['少冰', '三分糖'],
  };
  const st = MP.persist(KEY, defaults);
  const ov = reactive({ spec: null, recharge: false, menuJump: '' });

  const specDefaults = (p) => {
    const s = {};
    (p.specGroups || []).forEach((g) => {
      if (g.multi) s[g.id] = [];
      else { const o = g.options.find((o) => o.default && !o.soldOut) || g.options.find((o) => !o.soldOut); s[g.id] = o && o.id; }
    });
    return s;
  };
  const cleanLabel = (l) => l.replace(/（.*?）/g, '').split(' ')[0];
  const specSummary = (p, s) => {
    const parts = [];
    (p.specGroups || []).forEach((g) => {
      const v = s[g.id];
      (Array.isArray(v) ? v : [v]).forEach((id) => { const o = g.options.find((o) => o.id === id); if (o) parts.push(cleanLabel(o.label)); });
    });
    return parts.join(' / ') || '默认规格';
  };
  const unitPrice = (p, s) => {
    let n = p.price;
    (p.specGroups || []).forEach((g) => {
      const v = s[g.id];
      (Array.isArray(v) ? v : [v]).forEach((id) => { const o = g.options.find((o) => o.id === id); if (o) n += o.priceDelta || 0; });
    });
    return n;
  };
  const addCart = (productId, summary, price, qty = 1) => {
    const p = PROD[productId];
    const key = productId + '|' + summary;
    const it = st.cart.find((x) => x.key === key);
    if (it) it.qty += qty;
    else st.cart.push({ key, productId, name: p.name, specSummary: summary, unitPrice: price, qty, imageKey: p.imageKey });
  };
  const setQty = (key, q) => {
    const i = st.cart.findIndex((x) => x.key === key);
    if (i < 0) return;
    if (q <= 0) st.cart.splice(i, 1); else st.cart[i].qty = q;
  };
  const countOf = (pid) => st.cart.filter((x) => x.productId === pid).reduce((a, b) => a + b.qty, 0);
  const cartCount = computed(() => st.cart.reduce((a, b) => a + b.qty, 0));
  const cartSub = computed(() => st.cart.reduce((a, b) => a + b.unitPrice * b.qty, 0));
  const drinkSub = computed(() => st.cart.filter((x) => isDrink(PROD[x.productId])).reduce((a, b) => a + b.unitPrice * b.qty, 0));
  const cups = computed(() => st.cart.filter((x) => isDrink(PROD[x.productId])).reduce((a, b) => a + b.qty, 0));
  const threshold = (c) => (c.type === 'topping' ? 18 : c.threshold);
  const usable = (c) => c.status === 'available' && drinkSub.value >= threshold(c);
  const bestCoupon = computed(() => st.coupons.filter(usable).sort((a, b) => b.value - a.value)[0] || null);
  const FR = D.brand.deliveryConfig.fullReduction;
  const estimate = computed(() => Math.max(0, cartSub.value - (bestCoupon.value ? bestCoupon.value.value : 0)));
  const frTip = computed(() => {
    const d = drinkSub.value;
    if (!cartCount.value) return '';
    if (d >= FR.threshold) return `已享${FR.label}`;
    return `再买 ¥${intMoney(FR.threshold - d)} 立减 ¥${FR.discount}`;
  });
  const currentOrders = computed(() => st.orders.filter((o) => o.statusStepIndex < 3));

  /* 抛物线：飞向购物袋或标签栏「点单」 */
  const flyToCart = (el) => {
    const target = document.querySelector('.pages .cart-bag') || document.querySelector('.pages .tabbar button:nth-child(2) .tb-ico');
    MP.fly(el, target, '#1E4D40', () => MP.bounce(target));
  };
  const openSpec = (p, preset) => {
    if (p.soldOut) { MP.toast(p.soldOutText || '今日已售罄'); return; }
    ov.spec = { p, specs: preset || specDefaults(p), qty: 1 };
  };
  const quickAdd = (p, el) => {
    if (p.soldOut) return MP.toast(p.soldOutText || '今日已售罄');
    addCart(p.id, '默认规格', p.price, 1);
    flyToCart(el);
  };

  /* ---------- 公共组件 ---------- */
  const ProdRow = {
    props: { p: Object },
    setup(props) {
      const cnt = computed(() => countOf(props.p.id));
      const plainQty = computed(() => (st.cart.find((x) => x.key === props.p.id + '|默认规格') || {}).qty || 0);
      const change = (q, e) => {
        const p = props.p;
        if (q > plainQty.value) quickAdd(p, e.currentTarget);
        else setQty(p.id + '|默认规格', q);
      };
      const hot = (b) => ['TOP1', '热销', '人气', '限量'].includes(b);
      return { cnt, plainQty, change, openSpec, IMG, hot };
    },
    template: `<div class="prow press" :class="{dim:p.soldOut}" @click="openSpec(p)">
      <div class="pim"><img :src="IMG(p.imageKey)" :alt="p.name" loading="lazy"><span v-if="p.badge" class="pb" :class="{hot:hot(p.badge)}">{{p.badge}}</span>
        <div v-if="p.soldOut" class="so"><span>今日售罄</span></div></div>
      <div class="pi"><div class="pn ell">{{p.name}}</div>
        <div class="ptags"><span v-for="t in p.tags.slice(0,2)" :key="t" class="chip" :class="{green:/0|kcal|卡/.test(t)}">{{t}}</span></div>
        <div class="pd ell2">{{p.subtitle}}</div><div class="ps">月售 {{p.monthlySales.toLocaleString()}}</div>
        <div class="pf"><span><span class="price"><small>¥</small>{{p.price}}</span><span v-if="p.originalPrice" class="strike">¥{{p.originalPrice}}</span></span>
          <button v-if="p.soldOut" class="spec-btn off" @click.stop="openSpec(p)">已售罄</button>
          <button v-else-if="p.hasSpecs" class="spec-btn" @click.stop="openSpec(p)">选规格<span v-if="cnt" class="c">{{cnt}}</span></button>
          <stepper v-else compact :value="plainQty" @change="change"/></div></div></div>`,
  };

  /* ---------- 首页 ---------- */
  const TeaHome = {
    name: 'TeaHome', props: ['route'],
    setup() {
      const scrolled = ref(false), idx = ref(0);
      let timer = 0, sx = 0, dx = 0, drag = false;
      const banners = D.banners;
      const start = () => { clearInterval(timer); timer = setInterval(() => (idx.value = (idx.value + 1) % banners.length), 4000); };
      MP.useActive(start);
      onDeactivated(() => clearInterval(timer));
      const pd = (e) => { drag = true; sx = e.clientX; dx = 0; clearInterval(timer); };
      const pm = (e) => { if (drag) dx = e.clientX - sx; };
      const pu = () => { if (!drag) return; drag = false; if (Math.abs(dx) > 40) idx.value = (idx.value + (dx < 0 ? 1 : banners.length - 1)) % banners.length; start(); };
      MP.useNavTheme(() => false);
      const store = computed(() => STORE(st.storeId));
      const go = (mode) => { st.mode = mode; MP.tab('/menu'); };
      const quick = (q) => {
        if (q.targetCategoryId) { ov.menuJump = q.targetCategoryId; MP.tab('/menu'); }
        else if (q.targetPage) MP.tab('/member');
        else if (q.action === 'openRecharge') ov.recharge = true;
        else MP.alert({ title: '企业团餐 · 山岚茶事', content: '10 杯起订，支持提前 1 天预约配送、定制杯套与电子发票。' });
      };
      const qIcons = ['sparkle', 'bean', 'gift', 'building'];
      const addRecent = (f, e) => { addCart(f.productId, f.specSummary, f.unitPrice, 1); flyToCart(e.currentTarget); MP.toast('已加入购物袋', { icon: 'success' }); };
      const feat = ['tp-01', 'tp-04', 'tp-05', 'tp-07'].map((id) => PROD[id]);
      const kcal = (p) => p.tags.find((t) => /kcal|卡/.test(t)) || p.tags[0];
      const bannerGo = (b) => openSpec(PROD[b.targetProductId]);
      return { eta: hhmm(nowMin() + 32), st, D, IMG, scrolled, idx, banners, pd, pm, pu, store, go, quick, qIcons, addRecent, feat, kcal, openSpec, bannerGo, MTN, frequent: D.frequentOrders, member: D.member, availCoupons: computed(() => st.coupons.filter((c) => c.status === 'available').length) };
    },
    template: `<div class="page home">
      <nav-bar :back="false" :transparent="!scrolled" :line="scrolled"><template #left><span class="brand-mark"><b>山岚茶事</b><i>SHANLAN<br>TEA</i></span></template></nav-bar>
      <div class="page-scroll above-tab" @scroll="scrolled = $event.target.scrollTop > 200">
        <div class="hero" @pointerdown="pd" @pointermove="pm" @pointerup="pu" @pointerleave="pu">
          <div class="hero-track" :style="{transform:'translateX(-'+idx*100+'%)'}">
            <div v-for="b in banners" :key="b.id" class="hero-slide"><img :src="IMG(b.imageKey)" :alt="b.title" draggable="false">
              <div class="hero-cap"><span class="badge">{{b.badge}}</span><h2>{{b.title}}</h2>
                <button class="cta press" @click="bannerGo(b)">{{b.id==='tb-1'?'尝鲜去点':b.ctaText}} <ico n="right" :s="12"/></button></div></div>
          </div>
          <div class="hero-dots"><i v-for="(b,i) in banners" :key="i" :class="{on:i===idx}"></i></div>
        </div>
        <button class="member-strip card press" style="text-align:left" @click="$MP.tab('/member')">
          <img class="av" :src="IMG(member.avatarKey)" alt="">
          <div class="who"><div class="hi">{{member.nickname}}</div><span class="lv"><ico n="crown" :s="11"/>{{member.levelName}}</span></div>
          <div class="stat"><b>{{availCoupons}}</b><span>茶券</span></div><i class="sep"></i><div class="stat"><b>{{st.points}}</b><span>茶豆</span></div>
        </button>
        <div class="duo">
          <button class="duo-card a press" @click="go('pickup')"><h4>到店自取</h4>
            <svg class="art" viewBox="0 0 84 84"><g fill="none" stroke="#E9CF9F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M24 30h34l-3.5 36a4 4 0 0 1-4 3.6H31.5a4 4 0 0 1-4-3.6L24 30Z"/><path d="M21 30h40M28 30l2-9h22l2 9M44 21l5-10"/><circle cx="36" cy="57" r="1.8" fill="#E9CF9F"/><circle cx="44" cy="60" r="1.8" fill="#E9CF9F"/><circle cx="49" cy="55" r="1.8" fill="#E9CF9F"/></g></svg></button>
          <button class="duo-card b press" @click="go('delivery')"><h4>岚送上门</h4>
            <svg class="art" viewBox="0 0 84 84"><g fill="none" stroke="#C59B5F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 32h32l4 34H18l4-34Z" fill="#FAF4E8"/><path d="M30 32v-4a8 8 0 0 1 16 0v4"/><path d="M28 46c4 4 16 4 20 0" stroke="#1E4D40"/><path d="M60 50h8M62 58h10M62 42h6" opacity=".7"/></g></svg></button>
        </div>
        <div class="quick card">
          <button v-for="(q,i) in D.quickActions" :key="q.id" class="press" @click="quick(q)"><span class="qi"><ico :n="qIcons[i]" :s="22"/></span>{{q.title}}<span v-if="q.badge" class="qb">{{q.badge}}</span></button>
        </div>
        <div class="sec-title"><h3>再续一杯</h3><a @click="$MP.tab('/orders')">历史订单<ico n="right" :s="12"/></a></div>
        <div class="hscroll recent">
          <div v-for="f in frequent" :key="f.productId" class="recent-card card">
            <img :src="IMG(f.imageKey)" alt=""><div style="min-width:0"><div class="t ell">{{f.name}}</div><div class="s ell">{{f.specSummary}}</div><span class="price" style="font-size:16px"><small>¥</small>{{f.unitPrice}}</span></div>
            <button class="add press" aria-label="加入购物袋" @click="addRecent(f,$event)"><ico n="plus" :s="14"/></button></div>
          <div style="flex:none;width:4px"></div>
        </div>
        <div class="sec-title"><h3>茶单精选</h3><a @click="$MP.tab('/menu')">全部菜单<ico n="right" :s="12"/></a></div>
        <div class="feat">
          <button v-for="p in feat" :key="p.id" class="feat-card card press" @click="openSpec(p)">
            <div class="im"><img :src="IMG(p.imageKey)" :alt="p.name" loading="lazy"><span v-if="p.badge" class="tagx">{{p.badge}}</span></div>
            <div class="bd"><div class="n ell">{{p.name}}</div><span class="chip green">{{kcal(p)}}</span>
              <div class="pr"><span><span class="price" style="font-size:17px"><small>¥</small>{{p.price}}</span><span v-if="p.originalPrice" class="strike">¥{{p.originalPrice}}</span></span><span class="add"><ico n="plus" :s="14"/></span></div></div>
          </button>
        </div>
                <div class="tab-pad"></div>
      </div>
      <tab-bar current="/home"/></div>`,
  };

  /* ---------- 点单 ---------- */
  const TeaMenu = {
    name: 'TeaMenu', props: ['route'], components: { ProdRow },
    setup() {
      MP.useNavTheme(() => false);
      const cats = D.categories;
      const byCat = Object.fromEntries(cats.map((c) => [c.id, D.products.filter((p) => p.categoryId === c.id)]));
      const active = ref(cats[0].id), list = ref(null), catBox = ref(null), secEls = {};
      let lock = false;
      const onScroll = () => {
        if (lock || !list.value) return;
        const top = list.value.scrollTop;
        let cur = cats[0].id;
        for (const c of cats) { const el = secEls[c.id]; if (el && el.offsetTop - 8 <= top) cur = c.id; }
        if (list.value.scrollTop + list.value.clientHeight >= list.value.scrollHeight - 4) cur = cats[cats.length - 1].id;
        if (cur !== active.value) { active.value = cur; nextTick(() => { const b = catBox.value && catBox.value.querySelector('.on'); b && b.scrollIntoView({ block: 'nearest' }); }); }
      };
      const jump = (id, smooth = true) => {
        active.value = id; lock = true;
        const el = secEls[id]; if (el && list.value) list.value.scrollTo({ top: el.offsetTop, behavior: smooth ? 'smooth' : 'auto' });
        setTimeout(() => (lock = false), 600);
      };
      MP.useActive(() => { if (ov.menuJump) { const id = ov.menuJump; ov.menuJump = ''; nextTick(() => jump(id, false)); } });
      const catCount = (id) => st.cart.filter((x) => PROD[x.productId] && PROD[x.productId].categoryId === id).reduce((a, b) => a + b.qty, 0);
      const store = computed(() => STORE(st.storeId));
      const ann = [...D.brand.announcements, '满30减5 · 新春碧螺春第二杯半价 · 自带环保杯立减 ¥3'];
      const annIdx = ref(0); let annT = 0;
      MP.useActive(() => { clearInterval(annT); annT = setInterval(() => (annIdx.value = (annIdx.value + 1) % ann.length), 3200); });
      onDeactivated(() => clearInterval(annT));
      const drawer = ref(false), couponSheet = ref(false);
      watch(cartCount, (n) => { if (!n) drawer.value = false; });
      const clear = async () => { if (await MP.confirm({ title: '清空购物袋', content: '确定清空已选的全部商品吗？', ok: '清空', danger: true })) { st.cart.splice(0); drawer.value = false; } };
      const checkout = () => {
        if (!cartCount.value) return;
        drawer.value = false;
        MP.go('/checkout');
      };
      const claim = () => {
        if (st.claimed) return;
        st.claimed = true;
        st.coupons.unshift({ id: 'tcp-new', title: '新季尝鲜券', type: 'instant', threshold: 25, value: 4, validUntil: '2026-12-31', scope: '满25元现制饮品可用', status: 'available' });
        MP.toast('领取成功，已放入卡包', { icon: 'success' });
      };
      const endPad = ref(120);
      MP.useActive(() => nextTick(() => {
        const last = secEls[cats[cats.length - 1].id];
        if (list.value && last) endPad.value = Math.max(120, list.value.clientHeight - last.offsetHeight);
      }));
      const frPct = computed(() => Math.min(100, (drinkSub.value / FR.threshold) * 100));
      return { endPad, st, cats, byCat, active, list, catBox, secEls, onScroll, jump, catCount, store, ann, annIdx, drawer, couponSheet, clear, checkout, claim, cartCount, cartSub, estimate, frTip, frPct, bestCoupon, cups, setQty, IMG, drinkSub, FR, MP };
    },
    template: `<div class="page menu">
      <nav-bar :back="false" line><span class="serif" style="letter-spacing:.14em;color:var(--brand)">山岚茶事</span></nav-bar>
      <div class="menu-body">
        <div class="store-bar">
          <button class="sl press" @click="$MP.go('/stores')"><div class="sn ell">{{store.name}}<ico n="right" :s="14"/></div>
            <div class="ss ell">距离 {{store.distanceText}} · 前方制作 {{store.queueCups}} 杯（约 {{store.waitMinutes}} 分钟）</div></button>
          <div class="seg"><button :class="{on:st.mode==='pickup'}" @click="st.mode='pickup'">自取</button><button :class="{on:st.mode==='delivery'}" @click="st.mode='delivery'">外卖</button></div>
          <button class="round-btn press" aria-label="搜索" @click="$MP.go('/search')"><ico n="search" :s="17"/></button>
        </div>
        <div class="notice-bar"><ico n="horn" :s="15"/>
          <div class="roll"><div v-for="(a,i) in ann" :key="i" :style="{transform:'translateY('+((i-annIdx)*100)+'%)',opacity:i===annIdx?1:0}">{{a}}</div></div>
          <button class="get" @click="couponSheet=true">领券<ico n="right" :s="12"/></button></div>
        <div class="menu-cols">
          <aside class="cats" ref="catBox">
            <button v-for="c in cats" :key="c.id" :class="{on:active===c.id}" @click="jump(c.id)">{{c.name}}
              <span v-if="catCount(c.id)" class="cb">{{catCount(c.id)}}</span><span v-else-if="c.badge" class="tg">{{c.badge}}</span></button>
          </aside>
          <div class="plist" ref="list" @scroll.passive="onScroll">
            <div class="mbanner"><img :src="IMG('tea_banner_menu')" alt=""><div class="tx"><b>冬日原叶季</b></div></div>
            <section v-for="c in cats" :key="c.id" :ref="el => secEls[c.id] = el">
              <div class="psec-h"><b>{{c.name}}</b></div>
              <prod-row v-for="p in byCat[c.id]" :key="p.id" :p="p"/>
            </section>
            <div class="list-end" :style="{height: endPad + 'px'}">没有更多了</div>
          </div>
        </div>
      </div>
      <transition name="mask"><div v-if="drawer" class="drawer-mask" @click="drawer=false"></div></transition>
      <transition name="sheet"><div v-if="drawer" class="drawer">
        <div class="prog">{{drinkSub>=FR.threshold ? '已满足满 30 减 5，结算自动抵扣' : '再买 ¥'+(FR.threshold-drinkSub)+' 立减 ¥5（现制饮品）'}}<div class="bar"><i :style="{width:frPct+'%'}"></i></div></div>
        <div class="tool"><span><b>已选商品</b>（{{cartCount}} 件）</span><button @click="clear"><ico n="trash" :s="14"/>清空购物袋</button></div>
        <div class="items">
          <div v-for="it in st.cart" :key="it.key" class="citem"><img :src="IMG(it.imageKey)" alt="">
            <div class="ci"><div class="cn ell">{{it.name}}</div><div class="cs ell">{{it.specSummary}}</div><span class="price"><small>¥</small>{{it.unitPrice*it.qty}}</span></div>
            <stepper :value="it.qty" @change="q => setQty(it.key, q)"/></div>
        </div></div></transition>
      <div class="cartbar" :class="{empty:!cartCount}" @click="cartCount && (drawer=!drawer)">
        <span class="cart-bag"><ico n="bag" :s="26"/><span v-if="cartCount" class="c">{{cartCount}}</span></span>
        <template v-if="cartCount">
          <div class="sum"><span class="price"><small>¥</small>{{estimate}}</span><span v-if="estimate<cartSub" class="strike">¥{{cartSub}}</span>
            <div class="tip ell">{{frTip}}<template v-if="cups"> · 另需打包费 ¥{{cups}}</template></div></div>
          <button class="go press" @click.stop="checkout">去结算</button>
        </template>
        <span v-else>未选购商品</span>
      </div>
      <sheet :show="couponSheet" title="领券中心" max="70%" @close="couponSheet=false">
        <div style="padding:0 0 14px">
          <div class="coupon" style="box-shadow:inset 0 0 0 1px #F0D9CF">
            <div class="cv"><b><small>¥</small>4</b><span>满25可用</span></div>
            <div class="cb"><div class="t">新季尝鲜券</div><div class="s">现制饮品可用 · 有效期至 2026-12-31</div></div>
            <button class="btn sm" style="align-self:center;margin-right:12px" :style="st.claimed?{background:'#ddd',color:'#888'}:{background:'var(--price-red)'}" @click="claim">{{st.claimed?'已领取':'领取'}}</button></div>
          <div v-for="c in st.coupons.filter(c=>c.status==='available' && c.id!=='tcp-new')" :key="c.id" class="coupon">
            <div class="cv"><b><small>¥</small>{{c.value}}</b><span>{{c.type==='topping'?'满18可用':'满'+c.threshold+'可用'}}</span></div>
            <div class="cb"><div class="t">{{c.title}}</div><div class="s">{{c.scope}} · 至 {{c.validUntil}}</div></div>
            <span class="chip" style="align-self:center;margin-right:12px">已领取</span></div>
        </div></sheet>
      <tab-bar current="/menu"/></div>`,
  };

  /* ---------- 规格弹层（全局） ---------- */
  const TeaSpec = {
    setup() {
      const s = computed(() => ov.spec);
      const pick = (g, o) => {
        if (o.soldOut) return MP.toast(o.label + ' 暂时售罄');
        const v = ov.spec.specs;
        if (g.multi) { const a = v[g.id]; const i = a.indexOf(o.id); i >= 0 ? a.splice(i, 1) : a.push(o.id); }
        else v[g.id] = o.id;
      };
      const isOn = (g, o) => { const v = ov.spec.specs[g.id]; return g.multi ? v.includes(o.id) : v === o.id; };
      const price = computed(() => (ov.spec ? unitPrice(ov.spec.p, ov.spec.specs) : 0));
      const summary = computed(() => (ov.spec ? specSummary(ov.spec.p, ov.spec.specs) : ''));
      const add = (e) => {
        const o = ov.spec; const el = e.currentTarget;
        addCart(o.p.id, o.p.hasSpecs ? summary.value : '默认规格', price.value, o.qty);
        ov.spec = null;
        flyToCart(el);
      };
      return { s, ov, pick, isOn, price, summary, add, IMG };
    },
    template: `<sheet :show="!!s" max="86%" @close="ov.spec=null">
      <template #top><div v-if="s" class="spec-top"><img :src="IMG(s.p.imageKey)" :alt="s.p.name"><button class="x" @click="ov.spec=null"><ico n="close" :s="16"/></button></div></template>
      <template v-if="s">
        <div class="spec-hd"><h3>{{s.p.name}}</h3><div class="tags"><span v-if="s.p.badge" class="chip red">{{s.p.badge}}</span><span v-for="t in s.p.tags" :key="t" class="chip green">{{t}}</span></div><p>{{s.p.desc}}</p></div>
        <div class="nutri"><ico n="leaf" :s="14"/>营养参考：{{s.p.nutrition}}</div>
        <div v-for="g in s.p.specGroups" :key="g.id" class="sgroup"><h5>{{g.name.replace('（可多选）','')}}<span v-if="g.multi">可多选</span></h5>
          <div class="sopts"><button v-for="o in g.options" :key="o.id" class="sopt" :class="{on:isOn(g,o), off:o.soldOut}" @click="pick(g,o)">
            {{o.label.replace(/（.*?）/,'')}}<span v-if="o.priceDelta" class="d">{{o.priceDelta>0?'+':'-'}}¥{{Math.abs(o.priceDelta)}}</span>
            <span v-if="o.recommended && !o.soldOut" class="rec">推荐</span><span v-if="o.soldOut" class="rec" style="background:#bbb">售罄</span></button></div></div>
        <div style="height:16px"></div>
      </template>
      <template #foot><div v-if="s" class="spec-foot">
        <div class="l1"><div><span class="price" style="font-size:22px"><small>¥</small>{{price}}</span><div class="sum ell">{{s.p.hasSpecs ? summary : s.p.subtitle}}</div></div>
          <stepper :value="s.qty" :min="1" @change="q => s.qty = Math.max(1,q)"/></div>
        <button class="btn press" @click="add">加入购物袋 · ¥{{price*s.qty}}</button></div></template>
    </sheet>`,
  };

  /* ---------- 储值（全局） ---------- */
  const TeaRecharge = {
    setup() {
      const sel = ref(1);
      const tiers = D.member.rechargeTiers;
      const go = async () => {
        const t = tiers[sel.value];
        try { await MP.pay({ merchant: '山岚茶事 · 会员储值', amount: t.amount }); } catch (e) { return; }
        ov.recharge = false;
        st.balance = Math.round((st.balance + t.amount + t.bonus) * 100) / 100;
        MP.toast(`储值成功，已到账 ¥${t.amount + t.bonus}`, { icon: 'success' });
      };
      return { ov, sel, tiers, go, st };
    },
    template: `<sheet :show="ov.recharge" title="储值有礼" max="70%" @close="ov.recharge=false">
      <div style="padding:0 16px 10px;font-size:12px;color:var(--text-muted)">当前余额 <b class="num" style="color:var(--text-primary);font-size:14px">¥{{st.balance.toFixed(2)}}</b></div>
      <div class="tiers"><button v-for="(t,i) in tiers" :key="i" class="tier press" :class="{on:sel===i}" @click="sel=i"><i v-if="t.tag">{{t.tag}}</i><b><small>¥</small>{{t.amount}}</b><span>赠 ¥{{t.bonus}}</span></button></div>
      <template #foot><div class="sheet-foot"><button class="btn press" style="width:100%" @click="go">立即储值 ¥{{tiers[sel].amount}}</button></div></template>
    </sheet>`,
  };

  /* ---------- 门店选择 ---------- */
  const TeaStores = {
    name: 'TeaStores', props: ['route'],
    setup() {
      MP.useNavTheme(() => false);
      const kw = ref(''), tab = ref('near');
      const list = computed(() => D.stores.filter((s) => (tab.value === 'near' || s.isFrequent) && (!kw.value || (s.name + s.address + s.district).includes(kw.value))));
      const pick = (s) => {
        st.storeId = s.id;
        MP.toast('已切换至 ' + s.name);
        const stack = MP.router.stack;
        if (stack.length > 1 && stack[stack.length - 2].path === '/menu') MP.back(); else MP.tab('/menu');
      };
      const call = (s) => MP.confirm({ title: s.phone, content: s.name, ok: '呼叫' });
      const pins = { 'ts-01': [44, 46], 'ts-02': [64, 70], 'ts-03': [82, 30] };
      const busy = (s) => (s.queueCups >= 10 ? ['#C84B31', '较忙'] : s.queueCups >= 4 ? ['#C59B5F', '适中'] : ['#3E8A6E', '空闲']);
      return { st, kw, tab, list, pick, call, pins, busy, D };
    },
    template: `<div class="page"><nav-bar title="选择门店"/>
      <div class="ss-top"><div class="ss-search"><span class="city">上海市<ico n="down" :s="14"/></span>
        <label><ico n="search" :s="15"/><input v-model="kw" placeholder="搜索门店名称 / 商圈"></label></div></div>
      <div class="page-scroll" style="top:calc(var(--sb) + var(--nav) + 50px)">
        <div class="mapbox"><svg viewBox="0 0 390 168" width="100%" height="168" preserveAspectRatio="xMidYMid slice">
          <rect width="390" height="168" fill="#EEEBE3"/><path d="M-10 120C60 100 120 140 190 118s140-60 210-40v100H-10Z" fill="#DCE6E4"/>
          <rect x="250" y="20" width="70" height="44" rx="6" fill="#DDE7D6"/><rect x="40" y="18" width="52" height="34" rx="6" fill="#DDE7D6"/>
          <g stroke="#fff" stroke-linecap="round"><path d="M-10 78H400" stroke-width="9"/><path d="M130 -10V180" stroke-width="8"/><path d="M-10 30L400 60" stroke-width="5"/><path d="M220 -10l40 190" stroke-width="6"/><path d="M330 -10V180" stroke-width="4"/><path d="M-10 150L230 100" stroke-width="4"/></g>
          <g fill="#B7B2A6" font-size="9" font-family="sans-serif"><text x="140" y="74">南京西路</text><text x="232" y="146" transform="rotate(-12 232 146)">黄浦江</text><text x="262" y="45">静安公园</text></g></svg>
          <div class="me-dot" style="left:36%;top:52%"></div>
          <div v-for="s in D.stores" :key="s.id" class="pin" :class="{on:s.id===st.storeId}" :style="{left:pins[s.id][0]+'%',top:pins[s.id][1]+'%'}"><span class="pp">{{s.name.slice(0,4)}}</span><i></i></div>
        </div>
        <div class="tabs-line"><button :class="{on:tab==='near'}" @click="tab='near'">附近门店</button><button :class="{on:tab==='often'}" @click="tab='often'">常用门店</button></div>
        <button v-for="s in list" :key="s.id" class="store-card card press" :class="{on:s.id===st.storeId}" @click="pick(s)">
          <span v-if="s.id===st.storeId" class="cur">当前</span>
          <div class="h"><b>{{s.name}}</b><span class="st">{{s.statusText}}</span><span class="dist">{{s.distanceText}}</span></div>
          <div class="ad">{{s.district}} · {{s.address}}</div><div class="hr">营业时间 {{s.businessHours}}</div>
          <div class="tg"><span v-for="t in s.tags" :key="t" class="chip">{{t}}</span></div>
          <div class="busy"><span>当前制作 {{s.queueCups}} 杯 · 约 {{s.waitMinutes}} 分钟</span><span class="bb"><i :style="{width:Math.min(100,s.queueCups*8+10)+'%',background:busy(s)[0]}"></i></span><span :style="{color:busy(s)[0]}">{{busy(s)[1]}}</span></div>
          <div class="ops"><span class="ic" @click.stop="call(s)"><ico n="phone" :s="15"/></span><span class="ic" @click.stop="$MP.toast('正在打开地图导航')"><ico n="nav" :s="15"/></span><span class="btn sm">去下单</span></div>
        </button>
        <div v-if="!list.length" class="empty"><div class="e-ico"><ico n="store" :s="40"/></div>没有找到相关门店</div>
        <div style="height:40px"></div>
      </div></div>`,
  };

  /* ---------- 搜索 ---------- */
  const TeaSearch = {
    name: 'TeaSearch', props: ['route'], components: { ProdRow },
    setup() {
      MP.useNavTheme(() => false);
      const kw = ref(''), inp = ref(null);
      MP.useActive(() => setTimeout(() => inp.value && inp.value.focus(), 350));
      const res = computed(() => { const k = kw.value.trim(); if (!k) return []; const k2 = k.replace('0卡', '0卡').replace('纯茶', ''); return D.products.filter((p) => (p.name + p.subtitle + p.tags.join('') + p.desc).includes(k) || (k2 && (p.name + p.tags.join('')).includes(k2))); });
      const submit = () => { const k = kw.value.trim(); if (!k) return; const h = st.history.filter((x) => x !== k); h.unshift(k); st.history = h.slice(0, 8); inp.value && inp.value.blur(); };
      const use = (k) => { kw.value = k; submit(); };
      return { kw, inp, res, submit, use, st, hot: D.brand.hotSearches };
    },
    template: `<div class="page" style="background:#fff"><nav-bar title="搜索"/>
      <div class="search-head"><label><ico n="search" :s="16"/><input ref="inp" v-model="kw" placeholder="搜索茶饮、茶点、周边" enterkeyhint="search" @keyup.enter="submit"></label><button class="cancel" @click="$MP.back()">取消</button></div>
      <div class="page-scroll" style="top:calc(var(--sb) + var(--nav) + 52px)">
        <template v-if="!kw.trim()">
          <div class="kw-block"><h5>热门搜索</h5><div class="kws"><button v-for="(k,i) in hot" :key="k" :class="{hot:i<2}" @click="use(k)">{{i<2?'🔥 ':''}}{{k}}</button></div></div>
          <div v-if="st.history.length" class="kw-block"><h5>历史搜索<button @click="st.history=[]"><ico n="trash" :s="15"/></button></h5><div class="kws"><button v-for="k in st.history" :key="k" @click="use(k)">{{k}}</button></div></div>
        </template>
        <template v-else>
          <div style="padding:10px 12px 0;font-size:12px;color:var(--text-muted)">找到 {{res.length}} 款相关商品</div>
          <prod-row v-for="p in res" :key="p.id" :p="p"/>
          <div v-if="!res.length" class="empty"><div class="e-ico"><ico n="search" :s="38"/></div>暂无搜索结果</div>
        </template>
        <div style="height:60px"></div>
      </div></div>`,
  };

  /* ---------- 确认订单 ---------- */
  const TeaCheckout = {
    name: 'TeaCheckout', props: ['route'],
    setup() {
      MP.useNavTheme(() => false);
      const store = computed(() => STORE(st.storeId));
      const f = reactive({ time: 'now', coupon: bestCoupon.value ? bestCoupon.value.id : 'none', own: false, tags: [], text: '', showAll: false, remarkOpen: false, timeSheet: false, couponSheet: false });
      const timeOpts = computed(() => D.brand.pickupTimeOptions.map((o) => {
        const add = { now: 0, '15m': 15, '30m': 30, '60m': 60 }[o.id];
        return { id: o.id, label: o.label, sub: o.id === 'now' ? `预计约 ${store.value.waitMinutes} 分钟后可取` : `预约 ${hhmm(nowMin() + add)} 取餐` };
      }));
      const curTime = computed(() => timeOpts.value.find((t) => t.id === f.time));
      const coupon = computed(() => { const c = st.coupons.find((c) => c.id === f.coupon); return c && usable(c) ? c : null; });
      watch(cartSub, () => { if (!coupon.value) f.coupon = bestCoupon.value ? bestCoupon.value.id : 'none'; });
      const fees = computed(() => {
        const sub = cartSub.value, pack = cups.value * D.brand.deliveryConfig.packingFeePerCup;
        const dfee = st.mode === 'delivery' && sub < D.brand.deliveryConfig.freeThreshold ? D.brand.deliveryConfig.baseFee : 0;
        const disc = coupon.value ? coupon.value.value : 0;
        const own = st.mode === 'pickup' && f.own ? D.brand.deliveryConfig.bringOwnCupDiscount : 0;
        const total = Math.max(0.01, sub + pack + dfee - disc - own);
        return { sub, pack, dfee, disc, own, total, saved: disc + own };
      });
      const toggleOwn = (v) => { f.own = v; if (v) MP.toast('取餐时请将自带杯交予吧台茶师'); };
      const items = computed(() => (f.showAll ? st.cart : st.cart.slice(0, 3)));
      const tagToggle = (t) => { const i = f.tags.indexOf(t); i >= 0 ? f.tags.splice(i, 1) : f.tags.push(t); };
      const pay = async () => {
        if (!st.cart.length) return;
        const fe = fees.value;
        try { await MP.pay({ merchant: '山岚茶事 · ' + store.value.name, amount: fe.total }); } catch (e) { return; }
        const code = (st.mode === 'pickup' ? 'A' : 'W') + String(++st.codeSeq).padStart(3, '0');
        const m = nowMin();
        const steps = st.mode === 'pickup' ? ['已下单', '制作中', '待取餐', '已完成'] : ['已下单', '制作中', '配送中', '已送达'];
        const o = {
          id: 'SL20261202' + String(1000 + Math.floor(Math.random() * 8999)), pickupCode: code, mode: st.mode, storeId: store.value.id, storeName: store.value.name, storeAddress: store.value.address,
          status: 'making', statusStepIndex: 1, steps, queueHint: `前方还有 ${store.value.queueCups} 杯 · 预计 ${hhmm(m + store.value.waitMinutes)} 出餐`,
          createdAt: '2026-12-02 ' + hhmm(m), items: st.cart.map((x) => ({ productId: x.productId, name: x.name, specSummary: x.specSummary, unitPrice: x.unitPrice, qty: x.qty, imageKey: x.imageKey })),
          packingFee: fe.pack, deliveryFee: fe.dfee, discount: fe.disc, ownCup: fe.own, couponName: coupon.value ? coupon.value.title : '', totalPaid: Math.round(fe.total * 100) / 100,
          remark: [...f.tags, f.text].filter(Boolean).join('，'), paymentMethod: '微信支付', pickupTime: st.mode === 'pickup' ? curTime.value.label : '尽快送达', phone: st.phone,
        };
        st.orders.unshift(o);
        if (coupon.value) coupon.value.status = 'used';
        st.points += Math.floor(fe.total); st.growth += Math.floor(fe.total);
        st.cart.splice(0);
        MP.replace('/order?id=' + o.id);
      };
      const addr = D.brand.deliveryConfig.defaultAddress;
      return { st, store, f, timeOpts, curTime, coupon, fees, toggleOwn, items, tagToggle, pay, IMG, addr, D, usable, threshold, money, drinkSub };
    },
    template: `<div class="page"><nav-bar title="确认订单"/>
      <div class="page-scroll with-nav"><div class="co-wrap">
        <div class="co-card card">
          <div class="mode-tabs"><button :class="{on:st.mode==='pickup'}" @click="st.mode='pickup'">到店自取</button><button :class="{on:st.mode==='delivery'}" @click="st.mode='delivery'">岚送上门</button></div>
          <template v-if="st.mode==='pickup'">
            <button class="co-store press" style="width:100%;text-align:left" @click="$MP.go('/stores')"><div style="min-width:0"><div class="n">{{store.name}}<ico n="right" :s="14"/></div><div class="a">{{store.district}} · {{store.address}}</div></div><span class="d"><ico n="pin" :s="13"/>{{store.distanceText}}</span></button>
            <div class="co-line" @click="f.timeSheet=true"><span>取餐时间</span><span class="v">{{curTime.label}}<small>{{curTime.sub}}</small><ico n="right" :s="14"/></span></div>
            <div class="co-line"><span>预留手机</span><span class="v"><input v-model="st.phone" maxlength="13" aria-label="手机号"><ico n="edit" :s="14"/></span></div>
          </template>
          <template v-else>
            <div class="co-store"><span style="color:var(--brand);margin-top:2px"><ico n="pin" :s="18"/></span><div style="min-width:0;flex:1"><div class="n" style="font-size:15px">{{addr.detail}}</div><div class="a">{{addr.contact}} {{addr.phone}} <span class="chip green" style="margin-left:4px">{{addr.tag}}</span></div></div><ico n="right" :s="14"/></div>
            <div class="co-line"><span>送达时间</span><span class="v">尽快送达<small>预计 30 分钟</small></span></div>
            <div class="co-line"><span>出餐门店</span><span class="v">{{store.name}}<small>{{store.distanceText}}</small></span></div>
          </template>
        </div>
        <div class="co-card card">
          <div style="padding:12px 14px 2px;font-size:15px;font-weight:600">商品清单<span class="muted" style="font-weight:400;font-size:12px;margin-left:6px">共 {{st.cart.reduce((a,b)=>a+b.qty,0)}} 件</span></div>
          <div v-for="it in items" :key="it.key" class="co-item"><img :src="IMG(it.imageKey)" alt=""><div class="ci"><div class="cn ell">{{it.name}}</div><div class="cs ell">{{it.specSummary}}</div></div>
            <div class="cr"><span class="price"><small>¥</small>{{it.unitPrice*it.qty}}</span>x{{it.qty}}</div></div>
          <button v-if="st.cart.length>3" class="co-more" @click="f.showAll=!f.showAll">{{f.showAll?'收起':'展开其余 '+(st.cart.length-3)+' 件'}}<ico :n="f.showAll?'back':'down'" :s="13" :style="f.showAll?{transform:'rotate(90deg)'}:null"/></button>
        </div>
        <div class="co-card card">
          <div class="co-line" style="border-top:0" @click="f.couponSheet=true"><span>优惠券</span><span class="v" :class="{red:coupon}">{{coupon ? '-¥'+coupon.value+'（'+coupon.title.replace('专享券','券')+'）' : (st.coupons.some(usable)?'不使用优惠券':'暂无可用')}}<ico n="right" :s="14"/></span></div>
          <div v-if="st.mode==='pickup'" class="co-line"><span>环保自带杯<span class="chip gold" style="margin-left:6px">立减¥3</span></span><sw :on="f.own" @toggle="toggleOwn"/></div>
          <div class="co-line" @click="f.remarkOpen=!f.remarkOpen"><span>订单备注</span><span class="v"><small class="ell" style="max-width:170px">{{[...f.tags,f.text].filter(Boolean).join('，') || '口味、偏好等要求'}}</small><ico :n="f.remarkOpen?'down':'right'" :s="14"/></span></div>
          <div v-if="f.remarkOpen" class="remark-box"><div class="kws"><button v-for="t in D.brand.remarkPresets" :key="t" :class="{on:f.tags.includes(t)}" @click="tagToggle(t)">{{t}}</button></div>
            <textarea v-model="f.text" maxlength="50" placeholder="其他要求（选填，50 字以内）"></textarea></div>
        </div>
        <div class="co-card card"><div class="fee">
          <div><span>商品小计</span><b>¥{{money(fees.sub)}}</b></div>
          <div><span>保温袋打包费</span><b>¥{{money(fees.pack)}}</b></div>
          <div v-if="st.mode==='delivery'"><span>配送费<small class="muted" v-if="!fees.dfee">（满35免）</small></span><b>{{fees.dfee?'¥'+money(fees.dfee):'免配送费'}}</b></div>
          <div v-if="fees.disc"><span>优惠券抵扣</span><b class="red">-¥{{money(fees.disc)}}</b></div>
          <div v-if="fees.own"><span>环保自带杯立减</span><b class="red">-¥{{money(fees.own)}}</b></div>
          <div class="tot"><span>合计实付</span><span class="price"><small>¥</small>{{money(fees.total)}}</span></div></div></div>
        <div style="height:110px"></div>
      </div></div>
      <div class="paybar"><div class="pl"><span>实付 </span><span class="price"><small>¥</small>{{money(fees.total)}}</span><em v-if="fees.saved">已优惠 ¥{{fees.saved}}</em></div><button class="btn press" @click="pay">微信支付</button></div>
      <sheet :show="f.timeSheet" title="选择取餐时间" max="60%" @close="f.timeSheet=false">
        <button v-for="t in timeOpts" :key="t.id" class="time-opt" :class="{on:f.time===t.id}" @click="f.time=t.id; f.timeSheet=false"><div><b>{{t.label}}</b><span>{{t.sub}}</span></div><span class="ck" v-if="f.time===t.id"><ico n="check" :s="18"/></span></button>
      </sheet>
      <sheet :show="f.couponSheet" title="选择优惠券" max="72%" @close="f.couponSheet=false">
        <div style="padding-bottom:12px">
          <button v-for="c in st.coupons.filter(c=>c.status==='available')" :key="c.id" class="coupon press" :class="{on:f.coupon===c.id, dis:!usable(c)}" @click="usable(c) ? (f.coupon=c.id, f.couponSheet=false) : $MP.toast('满 ¥'+threshold(c)+' 可用，当前饮品 ¥'+drinkSub)">
            <div class="cv"><b><small>¥</small>{{c.value}}</b><span>满{{threshold(c)}}可用</span></div><div class="cb"><div class="t">{{c.title}}</div><div class="s">{{c.scope}}<br>有效期至 {{c.validUntil}}</div></div><span class="ck"><ico v-if="f.coupon===c.id" n="check" :s="13"/></span></button>
          <button class="coupon press" :class="{on:f.coupon==='none'}" style="padding:14px" @click="f.coupon='none'; f.couponSheet=false"><div class="cb" style="padding:0"><div class="t">不使用优惠券</div></div><span class="ck" style="margin-right:0"><ico v-if="f.coupon==='none'" n="check" :s="13"/></span></button>
        </div></sheet>
    </div>`,
  };

  /* ---------- 订单列表 ---------- */
  const TeaOrders = {
    name: 'TeaOrders', props: ['route'],
    setup() {
      MP.useNavTheme(() => false);
      const tab = ref('cur');
      const list = computed(() => st.orders.filter((o) => (tab.value === 'cur' ? o.statusStepIndex < 3 : o.statusStepIndex >= 3)));
      MP.useActive(() => { if (!currentOrders.value.length) tab.value = 'his'; else tab.value = 'cur'; });
      const again = (o) => {
        o.items.forEach((it) => addCart(it.productId, it.specSummary, it.unitPrice, it.qty));
        MP.toast('已将 ' + o.items.reduce((a, b) => a + b.qty, 0) + ' 件商品加入购物袋', { icon: 'success' });
        setTimeout(() => MP.tab('/menu'), 500);
      };
      const cnt = (o) => o.items.reduce((a, b) => a + b.qty, 0);
      return { tab, list, again, cnt, IMG };
    },
    template: `<div class="page"><nav-bar :back="false" title="订单"/>
      <div class="tabs-line" style="position:absolute;left:0;right:0;top:calc(var(--sb) + var(--nav));z-index:5"><button :class="{on:tab==='cur'}" @click="tab='cur'">当前订单</button><button :class="{on:tab==='his'}" @click="tab='his'">历史订单</button></div>
      <div class="page-scroll above-tab" style="top:calc(var(--sb) + var(--nav) + 44px)">
        <button v-for="o in list" :key="o.id" class="ord-card card press" @click="$MP.go('/order?id='+o.id)">
          <div class="h"><b><ico n="store" :s="15"/>{{o.storeName}}<ico n="right" :s="13"/></b><span class="s" :class="{done:o.statusStepIndex>=3}">{{o.steps[o.statusStepIndex]}}</span></div>
          <div v-if="tab==='his'" class="time">{{o.createdAt}} · {{o.mode==='pickup'?'到店自取':'岚送上门'}}</div>
          <template v-if="tab==='cur'">
            <div class="code"><small>{{o.mode==='pickup'?'取餐码':'订单号'}}</small><b>{{o.pickupCode}}</b></div>
            <div class="mini-steps"><i v-for="(s,i) in o.steps.slice(1)" :key="i" :class="{on:i<o.statusStepIndex}"></i></div>
            <div class="mini-steps-l"><span v-for="(s,i) in o.steps" :key="s" :class="{on:i===o.statusStepIndex}">{{s}}</span></div>
          </template>
          <div class="ims"><img v-for="it in o.items.slice(0,4)" :key="it.name+it.specSummary" :src="IMG(it.imageKey)" alt=""><div class="cnt">共 {{cnt(o)}} 件<span class="price"><small>¥</small>{{o.totalPaid}}</span></div></div>
          <div class="ft"><template v-if="tab==='cur'"><span class="btn sm">查看取餐码</span></template>
            <template v-else><span class="btn sm ghost" @click.stop="$MP.toast('电子发票将发送至预留邮箱')">开发票</span><span class="btn sm" @click.stop="again(o)">再来一单</span></template></div>
        </button>
        <div v-if="!list.length" class="empty"><div class="e-ico"><ico n="order" :s="40"/></div>{{tab==='cur'?'暂无进行中的订单':'暂无历史订单'}}<div style="margin-top:16px"><button class="btn sm" @click="$MP.tab('/menu')">去点一杯</button></div></div>
        <div class="tab-pad"></div>
      </div><tab-bar current="/orders"/></div>`,
  };

  /* ---------- 订单详情 ---------- */
  const TeaOrder = {
    name: 'TeaOrder', props: ['route'],
    setup(props) {
      const o = computed(() => st.orders.find((x) => x.id === props.route.query.id) || st.orders[0]);
      const scrolled = ref(false);
      MP.useNavTheme(() => !scrolled.value);
      const advance = () => {
        const x = o.value; if (x.statusStepIndex >= 3) return;
        x.statusStepIndex++;
        x.status = ['placed', 'making', 'ready', 'completed'][x.statusStepIndex];
        if (x.statusStepIndex === 2) {
          x.queueHint = x.mode === 'pickup' ? '茶饮已制作完成 · 请尽快到吧台取茶' : '骑手已取餐 · 预计 18 分钟送达';
          MP.notify({ title: x.mode === 'pickup' ? '您的茶饮已制作完成' : '骑手正在配送', text: x.mode === 'pickup' ? `请凭取餐码 ${x.pickupCode} 至「${x.storeName}」吧台取茶` : `订单 ${x.pickupCode} 已由骑手取走，请保持电话畅通`, icon: 'cup', color: '#1E4D40' });
        } else if (x.statusStepIndex === 3) { x.queueHint = '已取餐，期待与您再次相遇'; MP.toast('订单已完成', { icon: 'success' }); }
      };
      const copy = async (t) => { try { await navigator.clipboard.writeText(t); } catch (e) {} MP.toast('订单编号已复制'); };
      const store = computed(() => STORE(o.value.storeId));
      const again = () => { o.value.items.forEach((it) => addCart(it.productId, it.specSummary, it.unitPrice, it.qty)); MP.toast('已加入购物袋', { icon: 'success' }); setTimeout(() => MP.tab('/menu'), 500); };
      const sub = computed(() => o.value.items.reduce((a, b) => a + b.unitPrice * b.qty, 0));
      return { o, scrolled, advance, copy, store, again, sub, IMG, money };
    },
    template: `<div class="page"><nav-bar title="订单详情" :transparent="!scrolled" :dark="!scrolled"/>
      <div class="page-scroll" @scroll="scrolled=$event.target.scrollTop>60">
        <div class="od-head"><div class="card od-status">
          <div class="st"><ico :n="o.statusStepIndex>=3?'checkO':'clock'" :s="16"/>{{o.steps[o.statusStepIndex]}}<span class="muted" style="font-weight:400">· {{o.mode==='pickup'?'到店自取':'岚送上门'}}</span></div>
          <div class="cd">{{o.pickupCode}}</div>
          <div class="sub">{{o.mode==='pickup'?'请凭取餐码至吧台取茶':'外卖单号，骑手取餐时核对'}}</div>
          <div class="steps4"><div v-for="(s,i) in o.steps" :key="s" class="s" :class="{done:i<o.statusStepIndex, cur:i===o.statusStepIndex}"><i></i><span>{{s}}</span></div></div>
          <div class="od-hint"><ico n="info" :s="14"/>{{o.queueHint}}</div>
          <button v-if="o.statusStepIndex<3" class="demo-bar press" @click="advance"><b>模拟出餐进度</b><ico n="right" :s="13"/></button>
        </div></div>
        <div style="padding:10px 12px 0">
          <div class="card od-store"><div style="flex:1;min-width:0"><div class="n">{{o.storeName}}</div><div class="a ell">{{o.storeAddress}} · {{store.distanceText}}</div></div>
            <button class="ic" @click="$MP.toast('正在打开地图导航')"><ico n="nav" :s="17"/></button><button class="ic" @click="$MP.confirm({title:store.phone,content:store.name,ok:'呼叫'})"><ico n="phone" :s="17"/></button></div>
          <div class="card" style="margin-top:10px">
            <div v-for="it in o.items" :key="it.name+it.specSummary" class="co-item"><img :src="IMG(it.imageKey)" alt=""><div class="ci"><div class="cn ell">{{it.name}}</div><div class="cs ell">{{it.specSummary}}</div></div><div class="cr"><span class="price"><small>¥</small>{{it.unitPrice*it.qty}}</span>x{{it.qty}}</div></div>
            <div class="fee" style="border-top:.5px solid var(--border);padding-top:10px">
              <div><span>商品小计</span><b>¥{{money(sub)}}</b></div><div><span>打包费</span><b>¥{{money(o.packingFee)}}</b></div>
              <div v-if="o.deliveryFee"><span>配送费</span><b>¥{{money(o.deliveryFee)}}</b></div>
              <div v-if="o.discount"><span>{{o.couponName || '优惠'}}</span><b class="red">-¥{{money(o.discount)}}</b></div>
              <div v-if="o.ownCup"><span>环保自带杯立减</span><b class="red">-¥{{money(o.ownCup)}}</b></div>
              <div class="tot"><span>实付</span><span class="price"><small>¥</small>{{money(o.totalPaid)}}</span></div></div></div>
          <div class="card od-meta" style="margin-top:10px">
            <div><span>订单编号</span><span>{{o.id}}<button @click="copy(o.id)">复制</button></span></div>
            <div><span>下单时间</span><span>{{o.createdAt}}</span></div>
            <div v-if="o.pickupTime"><span>取餐时间</span><span>{{o.pickupTime}}</span></div>
            <div><span>支付方式</span><span>{{o.paymentMethod}}</span></div>
            <div v-if="o.remark"><span>备注</span><span>{{o.remark}}</span></div></div>
          <div style="height:96px"></div></div>
      </div>
      <div class="again-bar"><button class="btn sm ghost" @click="$MP.toast('电子发票将发送至预留邮箱')">开发票</button><button class="btn sm" @click="again">再来一单</button></div></div>`,
  };

  /* ---------- 会员中心 ---------- */
  const TeaMember = {
    name: 'TeaMember', props: ['route'],
    setup() {
      const scrolled = ref(false);
      MP.useNavTheme(() => !scrolled.value);
      const m = D.member;
      const sh = reactive({ code: false, coupons: false, perks: false, taste: false, ctab: 'ok' });
      const pct = computed(() => Math.min(100, (st.growth / m.growthTarget) * 100));
      const avail = computed(() => st.coupons.filter((c) => c.status === 'available'));
      const perkIcons = ['calendar', 'cup', 'gift', 'bean'];
      const tasteOpts = ['少冰', '去冰', '热饮', '三分糖', '五分糖', '不额外加糖', '燕麦奶', '加茶冻'];
      const tg = (t) => { const i = st.taste.indexOf(t); i >= 0 ? st.taste.splice(i, 1) : st.taste.push(t); };
      const menu = (k) => {
        if (k === 'addr') MP.alert({ title: '我的地址', content: '公司 · 静安区南京西路1515号嘉里中心二座 18F\n林清禾 138****6219' });
        else if (k === 'taste') sh.taste = true;
        else if (k === 'invoice') MP.toast('暂无可开票订单');
        else if (k === 'cs') MP.confirm({ title: '联系客服', content: '在线客服 9:00 - 22:00', ok: '好的', cancel: '' });
        else MP.alert({ title: '关于山岚茶事', content: '门店、商品与会员数据均为虚构。' });
      };
      return { st, m, sh, pct, avail, perkIcons, scrolled, menu, IMG, ov, tasteOpts, tg, MTN, qr: () => MP.qrSvg(m.memberCode, '#1E4D40'), bar: () => MP.barSvg(m.memberCode) };
    },
    template: `<div class="page"><nav-bar :back="false" :transparent="!scrolled" :dark="!scrolled" :line="scrolled"><span :style="{opacity:scrolled?1:0}">会员中心</span></nav-bar>
      <div class="page-scroll above-tab" @scroll="scrolled=$event.target.scrollTop>90">
        <div class="mem-head"><div class="mtn" v-html="MTN"></div>
          <div class="u"><img :src="IMG(m.avatarKey)" alt=""><div><div class="nm">{{m.nickname}}</div><div class="ph">{{m.phoneMasked}}</div></div>
            <button class="code" @click="sh.code=true"><span><ico n="qr" :s="20"/></span>会员码</button></div></div>
        <div class="vip-card"><div class="lvn">{{m.levelName}}</div>
          <button class="rt" style="color:inherit" @click="sh.perks=true">会员权益<ico n="right" :s="13"/></button>
          <div class="gbar"><i :style="{width:pct+'%'}"></i></div>
          <div class="gtx"><span>成长值 <b>{{st.growth}}</b> / {{m.growthTarget}}</span><span>{{st.growth>=m.growthTarget ? '已达成升级条件' : '再消费 ¥'+(m.growthTarget-st.growth)+' 升级'+m.nextLevelName.split(' ')[0]}}</span></div></div>
        <div class="assets card">
          <button @click="ov.recharge=true"><b><small>¥</small>{{st.balance.toFixed(2)}}</b><span>余额</span></button>
          <button @click="sh.coupons=true"><b>{{avail.length}}</b><span>优惠券</span></button>
          <button @click="$MP.toast('茶豆 ' + st.points)"><b>{{st.points}}</b><span>茶豆</span></button>
          <button @click="$MP.toast('礼品卡 1 张 · 面值 ¥100')"><b>{{st.giftCards}}</b><span>礼品卡</span></button></div>
        <div class="perks card"><h4>专属权益<span>{{m.levelName}}</span></h4><div class="g">
          <button v-for="(p,i) in m.perks" :key="p.id" @click="sh.perks=true"><span class="ic"><ico :n="perkIcons[i]" :s="20"/></span>{{p.title}}<small>{{p.desc}}</small></button></div></div>
        <button class="topup press" @click="ov.recharge=true"><span class="coin"></span><div><b>充 ¥200 赠 ¥30 券包</b></div><span class="go">去储值</span></button>
        <div class="menu-list card">
          <button @click="$MP.tab('/orders')"><span class="ic"><ico n="order" :s="19"/></span>我的订单<span class="r">全部<ico n="right" :s="14"/></span></button>
          <button @click="menu('addr')"><span class="ic"><ico n="pin" :s="19"/></span>我的地址<span class="r"><ico n="right" :s="14"/></span></button>
          <button @click="menu('taste')"><span class="ic"><ico n="cup" :s="19"/></span>我的口味偏好<span class="r">{{st.taste.join(' / ')}}<ico n="right" :s="14"/></span></button>
          <button @click="menu('invoice')"><span class="ic"><ico n="ticket" :s="19"/></span>开发票<span class="r"><ico n="right" :s="14"/></span></button>
          <button @click="menu('cs')"><span class="ic"><ico n="service" :s="19"/></span>联系客服<span class="r"><ico n="right" :s="14"/></span></button>
          <button @click="menu('about')"><span class="ic"><ico n="info" :s="19"/></span>关于山岚茶事<span class="r"><ico n="right" :s="14"/></span></button></div>
        <div class="tab-pad"></div>
      </div>
      <transition name="dlg"><div v-if="sh.code" class="code-modal"><div class="mask" style="z-index:0" @click="sh.code=false"></div>
        <div class="box"><h4>会员码</h4>
          <div class="bar" v-html="bar()"></div><div class="num">{{m.memberCode.replace(/(.{4})/g,'$1 ')}}</div>
          <div class="qr" v-html="qr()"></div><div class="tm"><ico n="reload" :s="12"/>每 60 秒自动刷新</div></div></div></transition>
      <sheet :show="sh.coupons" title="我的优惠券" max="78%" @close="sh.coupons=false">
        <template #top><div class="tabs-line" style="box-shadow:none"><button :class="{on:sh.ctab==='ok'}" @click="sh.ctab='ok'">可使用（{{avail.length}}）</button><button :class="{on:sh.ctab==='used'}" @click="sh.ctab='used'">已使用</button></div></template>
        <div style="padding-bottom:14px"><div v-for="c in st.coupons.filter(c => sh.ctab==='ok' ? c.status==='available' : c.status!=='available')" :key="c.id" class="coupon" :class="{dis:sh.ctab!=='ok'}">
          <div class="cv"><b><small>¥</small>{{c.value}}</b><span>{{c.type==='topping'?'满18可用':(c.threshold?'满'+c.threshold+'可用':'无门槛')}}</span></div>
          <div class="cb"><div class="t">{{c.title}}</div><div class="s">{{c.status==='available'?c.scope:'已使用'}} · 至 {{c.validUntil}}</div></div>
          <button v-if="sh.ctab==='ok'" class="btn sm" style="align-self:center;margin-right:12px" @click="sh.coupons=false; $MP.tab('/menu')">去使用</button></div>
          <div v-if="sh.ctab!=='ok' && !st.coupons.some(c=>c.status!=='available')" class="empty">暂无记录</div></div></sheet>
      <sheet :show="sh.perks" title="会员权益" max="70%" @close="sh.perks=false"><div class="perk-list">
        <div v-for="(p,i) in m.perks" :key="p.id"><span class="ic"><ico :n="perkIcons[i]" :s="20"/></span><div><b>{{p.title}}</b><span>{{p.desc}}</span></div></div></div></sheet>
      <sheet :show="sh.taste" title="我的口味偏好" max="60%" @close="sh.taste=false"><div class="remark-box" style="padding-top:4px"><div class="kws"><button v-for="t in tasteOpts" :key="t" :class="{on:st.taste.includes(t)}" @click="tg(t)">{{t}}</button></div></div></sheet>
      <tab-bar current="/member"/></div>`,
  };

  /* ---------- 启动 ---------- */
  const app = MP.mount({
    appName: '山岚茶事', brand: '#1E4D40', home: '/home', exitUrl: '../',
    caption: '山岚茶事 · 茶饮点单小程序',
    about: '门店、商品、订单与会员数据均为虚构。',
    reset: () => MP.wipe(KEY),
    routes: {
      '/home': { comp: TeaHome, tab: true }, '/menu': { comp: TeaMenu, tab: true }, '/orders': { comp: TeaOrders, tab: true }, '/member': { comp: TeaMember, tab: true },
      '/stores': { comp: TeaStores }, '/search': { comp: TeaSearch }, '/checkout': { comp: TeaCheckout }, '/order': { comp: TeaOrder },
    },
    tabs: () => [
      { path: '/home', text: '首页', icon: 'home', iconOn: 'homeF' },
      { path: '/menu', text: '点单', icon: 'cup', iconOn: 'cupF', badge: cartCount.value || 0 },
      { path: '/orders', text: '订单', icon: 'order', iconOn: 'orderF', dot: currentOrders.value.length > 0 },
      { path: '/member', text: '我的', icon: 'user', iconOn: 'userF' },
    ],
    overlays: { TeaSpec, TeaRecharge },
  });
  // checkout 无商品时回点单
  watch(() => MP.router.stack.length && MP.router.stack[MP.router.stack.length - 1].path, (p) => { if (p === '/checkout' && !st.cart.length) MP.tab('/menu'); }, { immediate: true });
})();
