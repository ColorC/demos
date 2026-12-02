/* 白电上市公司财务分析看板：纯前端，数据来自 data.json（由 financials.csv 转换） */
(function () {
  'use strict';

  // ---------- 常量 ----------
  var CO_COLOR = { SZ000333: '#2459B0', SZ000651: '#C96A08', SH600690: '#0F9670', SZ000921: '#8A5CF0' };
  var MET_COLOR = ['#2459B0', '#0EA5E9', '#64748B', '#C96A08'];
  var INK2 = '#4a5568', INK3 = '#8a94a6', GRID = '#eef1f5', AXIS = '#cfd6e0';
  var STORE = 'acc-dashboard:v1';
  var YEARS = [2021, 2022, 2023, 2024, 2025];

  // 指标元数据：n 名称，u 单位，d 小数位，b 方向（1 越大越好，-1 越小越好，0 不判断）
  var M = {
    operate_income: { n: '营业收入', u: '亿元', d: 2, b: 1 },
    total_operate_income: { n: '营业总收入', u: '亿元', d: 2, b: 1 },
    parent_net_profit: { n: '归母净利润', u: '亿元', d: 2, b: 1 },
    net_profit: { n: '合并净利润', u: '亿元', d: 2, b: 1 },
    ocf: { n: '经营活动现金流量净额', u: '亿元', d: 2, b: 1 },
    current_ratio: { n: '流动比率', u: '', d: 2, b: 0 },
    quick_ratio: { n: '速动比率', u: '', d: 2, b: 0 },
    cash_ratio: { n: '现金比率', u: '', d: 2, b: 0 },
    debt_to_asset_pct: { n: '资产负债率', u: '%', d: 2, b: 0 },
    equity_multiplier: { n: '权益乘数', u: '', d: 2, b: 0 },
    ocf_to_current_liab_pct: { n: '现金流量比率', u: '%', d: 2, b: 1 },
    interest_coverage: { n: '利息保障倍数', u: '倍', d: 2, b: 1 },
    opm_liab_share_pct: { n: '经营性无息负债占比', u: '%', d: 2, b: 0 },
    ar_turnover: { n: '应收账款周转率', u: '次', d: 2, b: 1 },
    ar_days: { n: '应收账款周转天数', u: '天', d: 1, b: -1 },
    inv_turnover: { n: '存货周转率', u: '次', d: 2, b: 1 },
    inv_days: { n: '存货周转天数', u: '天', d: 1, b: -1 },
    current_asset_turnover: { n: '流动资产周转率', u: '次', d: 2, b: 1 },
    total_asset_turnover: { n: '总资产周转率', u: '次', d: 2, b: 1 },
    gross_margin_pct: { n: '毛利率', u: '%', d: 2, b: 1 },
    net_margin_pct: { n: '销售净利率', u: '%', d: 2, b: 1 },
    roa_pct: { n: '总资产净利率', u: '%', d: 2, b: 1 },
    roe_dupont_pct: { n: 'ROE（合并平均）', u: '%', d: 2, b: 1 },
    reported_weighted_roe_pct: { n: 'ROE（年报加权）', u: '%', d: 2, b: 1 },
    sale_exp_ratio_pct: { n: '销售费用率', u: '%', d: 2, b: -1 },
    manage_exp_ratio_pct: { n: '管理费用率', u: '%', d: 2, b: -1 },
    rd_exp_ratio_pct: { n: '研发费用率', u: '%', d: 2, b: 0 },
    fin_exp_ratio_pct: { n: '财务费用率', u: '%', d: 2, b: -1 },
    period_exp_ratio_pct: { n: '期间费用率', u: '%', d: 2, b: -1 },
    rev_yoy_pct: { n: '营业收入增长率', u: '%', d: 2, b: 1 },
    parent_np_yoy_pct: { n: '归母净利润增长率', u: '%', d: 2, b: 1 },
    total_assets_yoy_pct: { n: '总资产增长率', u: '%', d: 2, b: 0 },
    total_equity_yoy_pct: { n: '净资产增长率', u: '%', d: 2, b: 0 },
    ocf_to_net_profit: { n: '净现比', u: '倍', d: 2, b: 1 },
    cash_to_rev_ratio: { n: '收现比', u: '倍', d: 2, b: 1 },
    goodwill_to_equity_pct: { n: '商誉占净资产比', u: '%', d: 2, b: -1 }
  };
  var PICK_GROUPS = [
    ['偿债能力', ['debt_to_asset_pct', 'current_ratio', 'quick_ratio', 'cash_ratio', 'equity_multiplier', 'ocf_to_current_liab_pct', 'interest_coverage', 'opm_liab_share_pct']],
    ['营运能力', ['total_asset_turnover', 'current_asset_turnover', 'ar_turnover', 'ar_days', 'inv_turnover', 'inv_days']],
    ['盈利能力', ['roe_dupont_pct', 'reported_weighted_roe_pct', 'roa_pct', 'gross_margin_pct', 'net_margin_pct', 'period_exp_ratio_pct', 'sale_exp_ratio_pct', 'manage_exp_ratio_pct', 'rd_exp_ratio_pct', 'fin_exp_ratio_pct']],
    ['成长与现金流', ['rev_yoy_pct', 'parent_np_yoy_pct', 'total_assets_yoy_pct', 'total_equity_yoy_pct', 'ocf_to_net_profit', 'cash_to_rev_ratio', 'goodwill_to_equity_pct']],
    ['规模', ['operate_income', 'parent_net_profit', 'net_profit', 'ocf']]
  ];

  // ---------- 状态 ----------
  var D, CO = {}, state = { co: 'SZ000333', year: 2025, route: 'overview', peerSort: { k: 'roe_dupont_pct', dir: -1 }, wf: { a: 2021, b: 2025 }, pick: 'roe_dupont_pct', stmt: 'is', views: {} };
  try {
    var saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved) {
      if (CO_COLOR[saved.co]) state.co = saved.co;
      if (YEARS.indexOf(saved.year) >= 0) state.year = saved.year;
      if (saved.pick && M[saved.pick]) state.pick = saved.pick;
      if (saved.stmt) state.stmt = saved.stmt;
    }
  } catch (e) { /* 忽略本地存储异常 */ }
  function persist() {
    try { localStorage.setItem(STORE, JSON.stringify({ co: state.co, year: state.year, pick: state.pick, stmt: state.stmt })); } catch (e) { /* 忽略 */ }
  }

  // ---------- 工具 ----------
  var $ = function (id) { return document.getElementById(id); };
  function v(code, year, k) { var r = D.data[code][String(year)]; return r ? r[k] : null; }
  function name(code) { return CO[code].name; }
  function fmt(x, d) {
    if (x === null || x === undefined || isNaN(x)) return '—';
    d = d === undefined ? 2 : d;
    var s = Math.abs(x).toFixed(d).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (x < 0 ? '-' : '') + s.join('.');
  }
  function fm(k, x) { var m = M[k]; return fmt(x, m.d) + (m.u === '%' ? '%' : (m.u ? ' ' + m.u : '')); }
  function signed(x, d, suf) { if (x === null || isNaN(x)) return '—'; return (x > 0 ? '+' : '') + fmt(x, d) + (suf || ''); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function avg(code, year, k) { var a = v(code, year, k), b = v(code, year - 1, k); return (a === null || b === null) ? null : (a + b) / 2; }
  function series(code, k, years) { return (years || YEARS).map(function (y) { return v(code, y, k); }); }
  function rankOf(year, k, dir) {
    var list = D.companies.map(function (c) { return { c: c.code, x: v(c.code, year, k) }; });
    list.sort(function (a, b) { return dir > 0 ? b.x - a.x : a.x - b.x; });
    for (var i = 0; i < list.length; i++) if (list[i].c === state.co) return i + 1;
    return 0;
  }
  // 连环替代：ROE = 销售净利率 × 总资产周转率 × 权益乘数，替代顺序同论文
  function chain(code, ya, yb) {
    // 用原始金额重算三因子，避免比率四舍五入带来的误差
    var f = function (y) {
      var ata = avg(code, y, 'total_assets'), ate = avg(code, y, 'total_equity'), rev = v(code, y, 'operate_income');
      return [v(code, y, 'net_profit') / rev, rev / ata, ata / ate];
    };
    var A = f(ya), B = f(yb);
    var n0 = A[0], t0 = A[1], e0 = A[2], n1 = B[0], t1 = B[1], e1 = B[2];
    var r0 = n0 * t0 * e0 * 100, s1 = n1 * t0 * e0 * 100, s2 = n1 * t1 * e0 * 100, r1 = n1 * t1 * e1 * 100;
    return { r0: r0, s1: s1, s2: s2, r1: r1, npm: s1 - r0, tat: s2 - s1, em: r1 - s2, n0: n0, n1: n1, t0: t0, t1: t1, e0: e0, e1: e1 };
  }

  // ---------- 图表 ----------
  var charts = [];
  function mount(el, option) {
    var c = echarts.init(el, null, { renderer: 'canvas' });
    c.setOption(option);
    charts.push(c);
    return c;
  }
  function disposeAll() { charts.forEach(function (c) { c.dispose(); }); charts = []; }
  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (state.route === 'dupont' && !!$('dp') === narrow()) { render(); return; }
      charts.forEach(function (c) { c.resize(); }); if (state.route === 'dupont') drawLinks();
    }, 120);
  });

  var narrow = function () { return window.innerWidth < 760; };
  function baseOpt() {
    return {
      animationDuration: 500,
      textStyle: { fontFamily: getComputedStyle(document.body).fontFamily },
      grid: { left: 6, right: 18, top: 40, bottom: 4, containLabel: true },
      legend: { top: 0, left: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 8, itemGap: 14, textStyle: { color: INK2, fontSize: 12 } },
      tooltip: {
        trigger: 'axis', confine: true, backgroundColor: 'rgba(255,255,255,.97)', borderColor: '#dfe5ee', borderWidth: 1,
        textStyle: { color: '#16202e', fontSize: 12 }, extraCssText: 'box-shadow:0 6px 18px rgba(16,24,40,.12);border-radius:8px;'
      }
    };
  }
  function catAxis(cats) {
    return { type: 'category', data: cats, axisLine: { lineStyle: { color: AXIS } }, axisTick: { show: false }, axisLabel: { color: INK3, fontSize: 12 } };
  }
  function valAxis(unit, extra) {
    var a = { type: 'value', splitLine: { lineStyle: { color: GRID } }, axisLabel: { color: INK3, fontSize: 11 }, axisLine: { show: false }, axisTick: { show: false } };
    for (var k in extra) a[k] = extra[k];
    return a;
  }
  function yearBand() {
    return { silent: true, itemStyle: { color: 'rgba(36,89,176,.06)' }, data: [[{ xAxis: String(state.year) }, { xAxis: String(state.year) }]] };
  }

  /* 通用 xy 规格：{ cats, unit, d, series:[{name,data,type,color,stack,emph,dim}], horizontal, band } */
  function xyOption(sp) {
    var o = baseOpt();
    var hasBar = sp.series.some(function (s) { return s.type === 'bar'; });
    o.tooltip.axisPointer = hasBar ? { type: 'shadow', shadowStyle: { color: 'rgba(36,89,176,.06)' } } : { type: 'line', lineStyle: { color: '#9aa8bb', type: 'dashed' } };
    o.tooltip.valueFormatter = function (x) { return fmt(x, sp.d === undefined ? 2 : sp.d) + (sp.unit === '%' ? '%' : (sp.unit ? ' ' + sp.unit : '')); };
    var cats = sp.cats.map(String);
    o.xAxis = sp.horizontal ? valAxis(sp.unit) : catAxis(cats);
    o.yAxis = sp.horizontal ? catAxis(cats) : valAxis(sp.unit === '%' ? '%' : sp.unit, sp.yExtra);
    if (sp.horizontal) { o.yAxis.inverse = true; }
    else if (!hasBar) o.yAxis.scale = true;
    if (sp.endLabels) { o.grid.right = narrow() ? 58 : 72; o.labelLayout = { moveOverlap: 'shiftY' }; }
    if (sp.series.length < 2) o.legend.show = false;
    o.series = sp.series.map(function (s, i) {
      var color = s.color || MET_COLOR[i % MET_COLOR.length];
      var out = { name: s.name, type: s.type || 'line', data: s.data, stack: s.stack, z: s.emph ? 5 : 2 };
      if (out.type === 'bar') {
        out.barMaxWidth = sp.barMax || 26;
        out.barGap = '18%';
        out.itemStyle = { color: color, borderRadius: sp.horizontal ? [0, 4, 4, 0] : (s.stack ? 0 : [4, 4, 0, 0]), borderColor: s.stack ? '#fff' : undefined, borderWidth: s.stack ? 1 : 0, opacity: s.dim ? 0.38 : 1 };
        if (s.labels) out.label = { show: true, position: sp.horizontal ? 'right' : 'top', color: INK2, fontSize: 11, formatter: function (p) { return fmt(p.value, sp.d === undefined ? 2 : sp.d); } };
      } else {
        out.smooth = false;
        out.symbol = 'circle';
        out.symbolSize = s.emph ? 8 : 6;
        out.lineStyle = { width: s.emph ? 3 : 2, color: color, opacity: s.dim ? 0.45 : 1 };
        out.itemStyle = { color: color, borderColor: '#fff', borderWidth: 2, opacity: s.dim ? 0.55 : 1 };
        out.emphasis = { focus: 'series' };
        if (sp.endLabels) out.endLabel = { show: true, formatter: function (p) { return p.seriesName.replace(/(集团|电器|智家|家电)$/, ''); }, color: INK2, fontSize: 12, fontWeight: s.emph ? 'bold' : 'normal', distance: 6 };
      }
      if (i === 0 && sp.band !== false && !sp.horizontal && cats.indexOf(String(state.year)) >= 0) out.markArea = yearBand();
      return out;
    });
    if (sp.legendShow === false) o.legend.show = false;
    return o;
  }
  function xyTable(sp) {
    var u = sp.unit === '%' ? '%' : (sp.unit || '');
    var h = '<table class="t"><thead><tr><th>' + (u ? '单位：' + esc(u) : '') + '</th>' + sp.cats.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    sp.series.forEach(function (s) {
      h += '<tr><td><span class="dot" style="background:' + (s.color || '#999') + '"></span>' + esc(s.name) + '</td>' + s.data.map(function (x) { return '<td>' + fmt(x && typeof x === 'object' ? x.value : x, sp.d === undefined ? 2 : sp.d) + '</td>'; }).join('') + '</tr>';
    });
    return h + '</tbody></table>';
  }

  /* 面板：id、标题、说明、chart 规格（xy 规格或 {option, table}），尺寸 */
  function panel(id, title, note, cls, extraHead) {
    return '<section class="panel" id="p-' + id + '"><div class="p-h"><div><h3>' + title + '</h3>' + (note ? '<p>' + note + '</p>' : '') + '</div>' +
      (extraHead || '') + '<div class="vt" data-vt="' + id + '"><button data-m="c" class="on">图</button><button data-m="t">表</button></div></div>' +
      '<div class="chart ' + (cls || '') + '" id="c-' + id + '"></div><div class="tbl-wrap" id="t-' + id + '" hidden></div></section>';
  }
  function fill(id, sp) {
    var opt = sp.option || xyOption(sp);
    var tbl = sp.table || xyTable(sp);
    var el = $('c-' + id), tb = $('t-' + id);
    if (!el) return;
    tb.innerHTML = tbl;
    var mode = state.views[id] || 'c';
    el.hidden = mode !== 'c'; tb.hidden = mode !== 't';
    var bt = document.querySelectorAll('[data-vt="' + id + '"] button');
    for (var i = 0; i < bt.length; i++) bt[i].classList.toggle('on', bt[i].getAttribute('data-m') === mode);
    var c = mount(el, opt);
    if (mode !== 'c') { el.hidden = true; }
    return c;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.vt button');
    if (!b) return;
    var id = b.parentNode.getAttribute('data-vt'), m = b.getAttribute('data-m');
    state.views[id] = m;
    $('c-' + id).hidden = m !== 'c'; $('t-' + id).hidden = m !== 't';
    var bs = b.parentNode.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i] === b);
    if (m === 'c') { var inst = echarts.getInstanceByDom($('c-' + id)); if (inst) inst.resize(); }
  });

  // 四家公司同一指标折线
  function peerLines(k, years) {
    return {
      cats: years || YEARS, unit: M[k].u, d: M[k].d, endLabels: true,
      series: D.companies.map(function (c) { return { name: c.name, data: series(c.code, k, years), color: CO_COLOR[c.code], emph: c.code === state.co, dim: c.code !== state.co }; })
    };
  }
  // 某年四家公司对比柱
  function peerBars(k, year, horizontal) {
    var cs = D.companies.slice();
    return {
      cats: cs.map(function (c) { return c.name; }), unit: M[k].u, d: M[k].d, horizontal: horizontal, band: false,
      series: [{ name: M[k].n, type: 'bar', labels: true, data: cs.map(function (c) { return { value: v(c.code, year, k), itemStyle: { color: CO_COLOR[c.code], opacity: c.code === state.co ? 1 : 0.5 } }; }), color: CO_COLOR[state.co] }]
    };
  }

  // ---------- 指标卡 ----------
  function spark(code, k) {
    var ys = YEARS.map(function (y) { return v(code, y, k); });
    var w = 200, h = 30, pad = 4;
    var mn = Math.min.apply(null, ys), mx = Math.max.apply(null, ys);
    if (mx === mn) { mx += 1; mn -= 1; }
    var pts = ys.map(function (y, i) { return [pad + i * (w - 2 * pad) / (ys.length - 1), h - pad - (y - mn) / (mx - mn) * (h - 2 * pad)]; });
    var path = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var area = path + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + h + ' L' + pts[0][0].toFixed(1) + ' ' + h + ' Z';
    var si = YEARS.indexOf(state.year), sp = pts[si];
    var col = CO_COLOR[code];
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + area + '" fill="' + col + '" opacity=".08"/><path d="' + path + '" fill="none" stroke="' + col + '" stroke-width="1.6" vector-effect="non-scaling-stroke"/>' +
      '<circle cx="' + sp[0].toFixed(1) + '" cy="' + sp[1].toFixed(1) + '" r="2.6" fill="#fff" stroke="' + col + '" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>';
  }
  /* kind: 'amt' 金额（同比 %）| 'pct' 比率（同比 pct）| 'x' 倍数（同比差额） */
  function kpi(k, opts) {
    opts = opts || {};
    var c = state.co, y = state.year, x = v(c, y, k), p = v(c, y - 1, k), m = M[k];
    var delta = '';
    if (p !== null && x !== null) {
      var dd, txt;
      if (opts.kind === 'amt') { dd = (x - p) / Math.abs(p) * 100; txt = signed(dd, 2, '%'); }
      else if (m.u === '%') { dd = x - p; txt = signed(dd, 2, ' pct'); }
      else { dd = x - p; txt = signed(dd, m.d === 1 ? 1 : 2, m.u === '天' ? ' 天' : ''); }
      delta = '较上年 <b class="' + (dd > 0 ? 'up' : dd < 0 ? 'dn' : '') + '">' + (dd > 0 ? '▲ ' : dd < 0 ? '▼ ' : '') + txt.replace(/^[+-]/, '') + '</b>';
    }
    var val = fmt(x, m.d), unit = m.u;
    return '<div class="kpi"><div class="k-l"><span>' + (opts.label || m.n) + '</span>' + (opts.em ? '<em>' + opts.em + '</em>' : '') + '</div>' +
      '<div class="k-v">' + val + '<small>' + unit + '</small></div><div class="k-d">' + (opts.sub || delta) + '</div>' + spark(c, k) + '</div>';
  }
  function head(title) {
    return '<div class="page-head"><h1>' + title + '<small>' + esc(name(state.co)) + ' · ' + state.year + ' 年</small></h1></div>';
  }

  // ---------- 页面：总览 ----------
  function pgOverview() {
    var c = state.co, y = state.year;
    var h = head('财务总览');
    h += '<div class="kpis">' +
      kpi('operate_income', { kind: 'amt' }) +
      kpi('parent_net_profit', { kind: 'amt' }) +
      kpi('roe_dupont_pct', { label: 'ROE', em: '年报加权 ' + fmt(v(c, y, 'reported_weighted_roe_pct')) + '%' }) +
      kpi('ocf', { kind: 'amt', label: '经营现金流净额', em: '净现比 ' + fmt(v(c, y, 'ocf_to_net_profit')) }) +
      kpi('debt_to_asset_pct') +
      kpi('gross_margin_pct') + '</div>';
    h += '<div class="grid g21">' + panel('scale', '营业收入与归母净利润', '亿元', 'tall') + panel('yoy', '同比增速', '%', 'tall') + '</div>';
    h += '<div class="grid g12">' + panel('struct', '资本结构', '亿元', 'tall') +
      panel('roeov', 'ROE（合并平均）· 四家对比', '%', 'tall') + '</div>';
    h += '<section class="panel" style="margin-bottom:16px"><div class="p-h"><div><h3>' + y + ' 年同业排名</h3></div></div><div class="ranks" id="ranks"></div></section>';
    $('main').innerHTML = h;

    var cats = [2020].concat(YEARS);
    fill('scale', {
      cats: cats, unit: '亿元', d: 2,
      series: [
        { name: '营业收入', type: 'bar', data: series(c, 'operate_income', cats), color: CO_COLOR[c] },
        { name: '归母净利润', type: 'bar', data: series(c, 'parent_net_profit', cats), color: '#0EA5E9' }
      ]
    });
    fill('yoy', {
      cats: YEARS, unit: '%', d: 2,
      series: [
        { name: '营业收入增长率', data: series(c, 'rev_yoy_pct'), color: CO_COLOR[c] },
        { name: '归母净利润增长率', data: series(c, 'parent_np_yoy_pct'), color: '#0EA5E9' }
      ]
    });
    var cl = series(c, 'current_liab', cats), ncl = series(c, 'noncurrent_liab', cats), eq = series(c, 'total_equity', cats);
    fill('struct', {
      cats: cats, unit: '亿元', d: 2, barMax: 34,
      series: [
        { name: '流动负债', type: 'bar', stack: 's', data: cl, color: '#2459B0' },
        { name: '非流动负债', type: 'bar', stack: 's', data: ncl, color: '#7FA6DC' },
        { name: '所有者权益', type: 'bar', stack: 's', data: eq, color: '#C96A08' }
      ]
    });

    fill('roeov', peerLines('roe_dupont_pct'));

    var rk = [['偿债', '资产负债率（低者靠前）', 'debt_to_asset_pct', -1], ['营运', '总资产周转率', 'total_asset_turnover', 1], ['盈利', 'ROE（合并平均）', 'roe_dupont_pct', 1], ['成长', '营业收入增长率', 'rev_yoy_pct', 1], ['现金流', '净现比', 'ocf_to_net_profit', 1]];
    $('ranks').innerHTML = rk.map(function (r) {
      var n = rankOf(y, r[2], r[3]), pips = '';
      for (var i = 1; i <= 4; i++) pips += '<i class="' + (i <= 5 - n ? 'on' : '') + '"></i>';
      return '<div class="rank"><div class="r-l">' + r[0] + ' · ' + r[1] + '</div><div class="r-n">第 ' + n + ' <small>/ 4</small></div><div class="r-v">' + fm(r[2], v(state.co, y, r[2])) + '</div><div class="pips">' + pips + '</div></div>';
    }).join('');
  }

  // ---------- 页面：偿债 ----------
  function pgSolvency() {
    var c = state.co, y = state.year;
    var h = head('偿债能力');
    h += '<div class="kpis">' + kpi('current_ratio') + kpi('quick_ratio') + kpi('cash_ratio') + kpi('debt_to_asset_pct') + kpi('interest_coverage') + kpi('opm_liab_share_pct', { label: '经营性无息负债占比' }) + '</div>';
    h += '<div class="grid g2">' + panel('dar', '资产负债率 · 四家对比', '%') + panel('short', '短期偿债比率 · ' + name(c), '倍') + '</div>';
    h += '<div class="grid g2">' + panel('liab', '负债构成 · ' + name(c), '亿元；经营性无息负债 = 应付票据及应付账款 + 合同负债') + panel('shortpeer', y + ' 年短期偿债比率 · 四家对比', '倍') + '</div>';
    $('main').innerHTML = h;
    fill('dar', peerLines('debt_to_asset_pct'));
    fill('short', {
      cats: YEARS, unit: '', d: 2, series: [
        { name: '流动比率', type: 'bar', data: series(c, 'current_ratio'), color: '#2459B0' },
        { name: '速动比率', type: 'bar', data: series(c, 'quick_ratio'), color: '#0EA5E9' },
        { name: '现金比率', type: 'bar', data: series(c, 'cash_ratio'), color: '#94A3B8' }]
    });
    var opm = YEARS.map(function (yy) { return v(c, yy, 'notes_and_ap') + v(c, yy, 'contract_liab'); });
    var sl = series(c, 'short_loan'), ll = YEARS.map(function (yy) { return v(c, yy, 'long_loan') + v(c, yy, 'bond_payable'); });
    var oth = YEARS.map(function (yy, i) { return v(c, yy, 'total_liab') - opm[i] - sl[i] - ll[i]; });
    fill('liab', {
      cats: YEARS, unit: '亿元', d: 2, barMax: 34, series: [
        { name: '经营性无息负债', type: 'bar', stack: 'l', data: opm, color: '#2459B0' },
        { name: '短期借款', type: 'bar', stack: 'l', data: sl, color: '#C96A08' },
        { name: '长期借款及应付债券', type: 'bar', stack: 'l', data: ll, color: '#E3A35B' },
        { name: '其他负债', type: 'bar', stack: 'l', data: oth, color: '#B8C4D6' }]
    });
    var cs = D.companies;
    fill('shortpeer', {
      cats: cs.map(function (x) { return x.name; }), unit: '', d: 2, band: false, series: [
        { name: '流动比率', type: 'bar', data: cs.map(function (x) { return v(x.code, y, 'current_ratio'); }), color: '#2459B0' },
        { name: '速动比率', type: 'bar', data: cs.map(function (x) { return v(x.code, y, 'quick_ratio'); }), color: '#0EA5E9' },
        { name: '现金比率', type: 'bar', data: cs.map(function (x) { return v(x.code, y, 'cash_ratio'); }), color: '#94A3B8' }]
    });
  }

  // ---------- 页面：营运 ----------
  function pgEfficiency() {
    var c = state.co, y = state.year;
    var h = head('营运能力');
    h += '<div class="kpis">' + kpi('total_asset_turnover') + kpi('current_asset_turnover') + kpi('ar_turnover') + kpi('ar_days') + kpi('inv_turnover') + kpi('inv_days') + '</div>';
    h += '<div class="grid g2">' + panel('days', '周转天数 · ' + name(c), '天') + panel('tat', '总资产周转率 · 四家对比', '次') + '</div>';
    h += '<div class="grid g2">' + panel('wc', '营运资金占用 · ' + name(c), '期末余额，亿元') + panel('invpeer', y + ' 年存货周转天数 · 四家对比', '天') + '</div>';
    $('main').innerHTML = h;
    fill('days', { cats: YEARS, unit: '天', d: 1, series: [
      { name: '存货周转天数', data: series(c, 'inv_days'), color: CO_COLOR[c] },
      { name: '应收账款周转天数', data: series(c, 'ar_days'), color: '#0EA5E9' }] });
    fill('tat', peerLines('total_asset_turnover'));
    fill('wc', { cats: YEARS, unit: '亿元', d: 2, series: [
      { name: '存货', type: 'bar', data: series(c, 'inventory'), color: '#2459B0' },
      { name: '应收账款', type: 'bar', data: series(c, 'accounts_receivable'), color: '#0EA5E9' },
      { name: '应付票据及应付账款', type: 'bar', data: series(c, 'notes_and_ap'), color: '#94A3B8' },
      { name: '合同负债', type: 'bar', data: series(c, 'contract_liab'), color: '#C96A08' }] });
    fill('invpeer', peerBars('inv_days', y, true));
  }

  // ---------- 页面：盈利 ----------
  function pgProfit() {
    var c = state.co, y = state.year;
    var h = head('盈利能力');
    h += '<div class="kpis">' + kpi('gross_margin_pct') + kpi('net_margin_pct') + kpi('roa_pct') + kpi('roe_dupont_pct', { label: 'ROE（合并平均）' }) + kpi('reported_weighted_roe_pct', { label: 'ROE（年报加权）' }) + kpi('period_exp_ratio_pct') + '</div>';
    h += '<div class="grid g2">' + panel('margins', '利润率 · ' + name(c), '%') + panel('exp', '期间费用率 · ' + name(c), '%') + '</div>';
    h += '<div class="grid g2">' + panel('npmpeer', '销售净利率 · 四家对比', '%') + panel('roepeer', 'ROE（合并平均）· 四家对比', '%') + '</div>';
    $('main').innerHTML = h;
    fill('margins', { cats: YEARS, unit: '%', d: 2, series: [
      { name: '毛利率', data: series(c, 'gross_margin_pct'), color: CO_COLOR[c] },
      { name: 'ROE（合并平均）', data: series(c, 'roe_dupont_pct'), color: '#0EA5E9' },
      { name: '销售净利率', data: series(c, 'net_margin_pct'), color: '#64748B' }] });
    fill('exp', { cats: YEARS, unit: '%', d: 2, barMax: 34, series: [
      { name: '销售费用率', type: 'bar', stack: 'e', data: series(c, 'sale_exp_ratio_pct'), color: '#2459B0' },
      { name: '管理费用率', type: 'bar', stack: 'e', data: series(c, 'manage_exp_ratio_pct'), color: '#7FA6DC' },
      { name: '研发费用率', type: 'bar', stack: 'e', data: series(c, 'rd_exp_ratio_pct'), color: '#0EA5E9' },
      { name: '财务费用率', type: 'bar', stack: 'e', data: series(c, 'fin_exp_ratio_pct'), color: '#C96A08' }] });
    fill('npmpeer', peerLines('net_margin_pct'));
    fill('roepeer', peerLines('roe_dupont_pct'));
  }

  // ---------- 页面：成长与现金流 ----------
  function pgGrowth() {
    var c = state.co;
    var h = head('成长与现金流');
    h += '<div class="kpis">' + kpi('rev_yoy_pct') + kpi('parent_np_yoy_pct') + kpi('total_assets_yoy_pct') + kpi('total_equity_yoy_pct') + kpi('ocf_to_net_profit') + kpi('cash_to_rev_ratio') + '</div>';
    h += '<div class="grid g2">' + panel('revpeer', '营业收入增长率 · 四家对比', '%') + panel('nppeer', '归母净利润增长率 · 四家对比', '%') + '</div>';
    h += '<div class="grid g2">' + panel('cf', '三类现金流量净额 · ' + name(c), '亿元') + panel('ocfnp', '经营现金流与净利润 · ' + name(c), '亿元；柱顶为净现比', '') + '</div>';
    $('main').innerHTML = h;
    fill('revpeer', peerLines('rev_yoy_pct'));
    fill('nppeer', peerLines('parent_np_yoy_pct'));
    fill('cf', { cats: YEARS, unit: '亿元', d: 2, series: [
      { name: '经营活动', type: 'bar', data: series(c, 'ocf'), color: '#2459B0' },
      { name: '投资活动', type: 'bar', data: series(c, 'icf'), color: '#94A3B8' },
      { name: '筹资活动', type: 'bar', data: series(c, 'fcf'), color: '#C96A08' }] });
    var sp = { cats: YEARS, unit: '亿元', d: 2, series: [
      { name: '经营活动现金流量净额', type: 'bar', data: series(c, 'ocf'), color: CO_COLOR[c] },
      { name: '合并净利润', type: 'bar', data: series(c, 'net_profit'), color: '#B8C4D6' }] };
    var o = xyOption(sp);
    o.series[0].label = { show: true, position: 'top', color: INK2, fontSize: 11, formatter: function (p) { return fmt(v(c, YEARS[p.dataIndex], 'ocf_to_net_profit')) + ' 倍'; } };
    sp.option = o;
    sp.table = xyTable({ cats: YEARS, d: 2, unit: '', series: sp.series.concat([{ name: '净现比（倍）', data: series(c, 'ocf_to_net_profit'), color: '#64748B' }]) });
    fill('ocfnp', sp);
  }

  // ---------- 页面：杜邦 ----------
  var links = [], NODES = {};
  function dnode(id, cls, t, val, sub) {
    NODES[id] = '<div class="dpn ' + (cls || '') + '" id="dn-' + id + '"><div class="t">' + t + '</div><div class="v">' + val + '</div><div class="s">' + (sub || '&nbsp;') + '</div></div>';
    return NODES[id];
  }
  function chg(cur, prev, kind) {
    if (prev === null || cur === null || isNaN(prev)) return '';
    if (kind === 'pct') return '较上年 ' + signed(cur - prev, 2, ' pct');
    if (kind === 'x') return '较上年 ' + signed(cur - prev, 4);
    return '较上年 ' + signed((cur - prev) / Math.abs(prev) * 100, 2, '%');
  }
  function pgDupont() {
    var c = state.co, y = state.year, p = y - 1;
    var h = head('杜邦分析');
    var ata = avg(c, y, 'total_assets'), ate = avg(c, y, 'total_equity'), aca = avg(c, y, 'current_assets'), anca = avg(c, y, 'noncurrent_assets');
    var pata = y > 2021 ? avg(c, p, 'total_assets') : null, pate = y > 2021 ? avg(c, p, 'total_equity') : null;
    var pv = function (k) { return y > 2021 ? v(c, p, k) : null; };
    var opex = v(c, y, 'sale_expense') + v(c, y, 'manage_expense') + v(c, y, 'research_expense') + v(c, y, 'finance_expense');
    var tax = v(c, y, 'income_tax'), tp = v(c, y, 'total_profit');
    var tree = '<div class="dp" id="dp"><svg class="links" id="dpLinks"></svg>' +
      '<div class="dp-row" style="grid-template-columns:1fr 1.25fr 1fr">' + dnode('e1', 'empty', '', '') + dnode('roe', 'l1', '净资产收益率 ROE（合并平均）', fmt(v(c, y, 'roe_dupont_pct')) + '%', '年报归母加权 ROE ' + fmt(v(c, y, 'reported_weighted_roe_pct')) + '%  ·  ' + chg(v(c, y, 'roe_dupont_pct'), pv('roe_dupont_pct'), 'pct')) + dnode('e2', 'empty', '', '') + '</div>' +
      '<div class="dp-row" style="grid-template-columns:repeat(4,1fr)">' + dnode('roa', 'l2', '总资产净利率 ROA', fmt(v(c, y, 'roa_pct')) + '%', chg(v(c, y, 'roa_pct'), pv('roa_pct'), 'pct')) + dnode('e3', 'empty', '', '') + dnode('e4', 'empty', '', '') + dnode('em', 'l2', '权益乘数 EM', fmt(v(c, y, 'equity_multiplier'), 4), '资产负债率 ' + fmt(v(c, y, 'debt_to_asset_pct')) + '%') + '</div>' +
      '<div class="dp-row" style="grid-template-columns:repeat(4,1fr)">' + dnode('npm', 'l3', '销售净利率', fmt(v(c, y, 'net_margin_pct')) + '%', chg(v(c, y, 'net_margin_pct'), pv('net_margin_pct'), 'pct')) + dnode('tat', 'l3', '总资产周转率', fmt(v(c, y, 'total_asset_turnover'), 4) + ' 次', '营业收入 ÷ 平均总资产 · ' + chg(v(c, y, 'total_asset_turnover'), pv('total_asset_turnover'), 'x')) + dnode('ata', 'l3', '平均总资产', fmt(ata) + ' 亿', chg(ata, pata)) + dnode('ate', 'l3', '平均所有者权益', fmt(ate) + ' 亿', chg(ate, pate)) + '</div>' +
      '<div class="dp-row" style="grid-template-columns:repeat(6,1fr)">' + dnode('np', '', '合并净利润', fmt(v(c, y, 'net_profit')) + ' 亿', '归母 ' + fmt(v(c, y, 'parent_net_profit')) + ' 亿') + dnode('rev', '', '营业收入', fmt(v(c, y, 'operate_income')) + ' 亿', '同比 ' + signed(v(c, y, 'rev_yoy_pct'), 2, '%')) + dnode('aca', '', '平均流动资产', fmt(aca) + ' 亿', '存货 ' + fmt(v(c, y, 'inventory'), 1) + ' / 应收 ' + fmt(v(c, y, 'accounts_receivable'), 1)) + dnode('anca', '', '平均非流动资产', fmt(anca) + ' 亿', '商誉 ' + fmt(v(c, y, 'goodwill')) + ' 亿') + dnode('e5', 'empty', '', '') + dnode('te', '', '期末所有者权益', fmt(v(c, y, 'total_equity')) + ' 亿', '期末负债 ' + fmt(v(c, y, 'total_liab')) + ' 亿') + '</div>' +
      '<div class="dp-row" style="grid-template-columns:repeat(4,1fr)">' + dnode('cost', '', '营业成本', fmt(v(c, y, 'operate_cost')) + ' 亿', '毛利率 ' + fmt(v(c, y, 'gross_margin_pct')) + '%') + dnode('opex', '', '四项期间费用', fmt(opex) + ' 亿', '销售 ' + fmt(v(c, y, 'sale_expense'), 1) + ' · 管理 ' + fmt(v(c, y, 'manage_expense'), 1) + ' · 研发 ' + fmt(v(c, y, 'research_expense'), 1) + ' · 财务 ' + fmt(v(c, y, 'finance_expense'), 1)) + dnode('tax', '', '所得税费用', fmt(tax) + ' 亿', '利润总额 ' + fmt(tp) + ' 亿 · 税率 ' + fmt(tax / tp * 100) + '%') + dnode('ocf', '', '经营活动现金流量净额', fmt(v(c, y, 'ocf')) + ' 亿', '净现比 ' + fmt(v(c, y, 'ocf_to_net_profit'))) + '</div>' +
      '</div>';
    links = [['roe', ['roa', 'em'], '×'], ['roa', ['npm', 'tat'], '×'], ['em', ['ata', 'ate'], '÷'], ['npm', ['np', 'rev'], '÷'], ['ata', ['aca', 'anca'], '＋'], ['ate', ['te'], ''], ['np', ['cost', 'opex', 'tax'], '－']];
    var yopts = function (sel) { return YEARS.map(function (yy) { return '<option' + (yy === sel ? ' selected' : '') + '>' + yy + '</option>'; }).join(''); };
    if (state.wf.b <= state.wf.a) { state.wf.a = 2021; state.wf.b = state.year > 2021 ? state.year : 2025; }
    var ctl = '<div class="wf-ctl">基期 <select id="wfA">' + yopts(state.wf.a) + '</select> → 报告期 <select id="wfB">' + yopts(state.wf.b) + '</select></div>';
    if (narrow()) {
      var grab = function (id) { return NODES[id]; };
      var groups = [['ROE = 总资产净利率 × 权益乘数', ['roa', 'em']], ['总资产净利率 = 销售净利率 × 总资产周转率', ['npm', 'tat']], ['权益乘数 = 平均总资产 ÷ 平均所有者权益', ['ata', 'ate']],
        ['销售净利率 = 合并净利润 ÷ 营业收入', ['np', 'rev']], ['平均总资产 = 平均流动资产 + 平均非流动资产', ['aca', 'anca']], ['利润与现金流', ['cost', 'opex', 'tax', 'ocf']]];
      tree = '<div class="dpm">' + grab('roe') + groups.map(function (g) { return '<div class="dpm-f">' + g[0] + '</div><div class="dpm-g">' + g[1].map(grab).join('') + '</div>'; }).join('') + '</div>';
      links = [];
    }
    h += '<section class="panel" style="margin-bottom:16px"><div class="p-h"><div><h3>' + y + ' 年杜邦分析体系 · ' + esc(name(c)) + '</h3></div></div><div class="dp-scroll">' + tree + '</div></section>';
    h += '<div class="grid g21">' + panel('wf', 'ROE 连环替代分析', '百分点', 'tall', ctl) +
      '<section class="panel"><div class="p-h"><div><h3>替代步骤</h3><p id="wfNote"></p></div></div><div class="tbl-wrap" id="wfTable"></div></section></div>';
    h += '<div class="grid g3">' + panel('f1', '销售净利率 · 四家', '%', 'short') + panel('f2', '总资产周转率 · 四家', '次', 'short') + panel('f3', '权益乘数 · 四家', '倍', 'short') + '</div>';
    h += '<section class="panel" style="margin-bottom:16px"><div class="p-h"><div><h3>' + y + ' 年杜邦三因子对比</h3></div></div><div class="tbl-wrap" id="mtx"></div></section>';
    $('main').innerHTML = h;
    drawLinks();
    $('wfA').onchange = function () { state.wf.a = +this.value; renderWf(); };
    $('wfB').onchange = function () { state.wf.b = +this.value; renderWf(); };
    renderWf();
    var f1 = peerLines('net_margin_pct'), f2 = peerLines('total_asset_turnover'), f3 = peerLines('equity_multiplier');
    [f1, f2, f3].forEach(function (s) { s.legendShow = false; });
    fill('f1', f1); fill('f2', f2); fill('f3', f3);
    var mk = [['net_margin_pct', '销售净利率', '%', 2], ['total_asset_turnover', '总资产周转率', '次', 4], ['equity_multiplier', '权益乘数', '', 4], ['roe_dupont_pct', 'ROE（合并平均）', '%', 2]];
    var mx = {}; mk.forEach(function (m) { mx[m[0]] = Math.max.apply(null, D.companies.map(function (x) { return v(x.code, y, m[0]); })); });
    var t = '<table class="t mtx"><thead><tr><th>公司</th>' + mk.map(function (m) { return '<th>' + m[1] + '</th>'; }).join('') + '<th>模式</th></tr></thead><tbody>';
    D.companies.forEach(function (x) {
      var n = v(x.code, y, 'net_margin_pct'), tt = v(x.code, y, 'total_asset_turnover'), e = v(x.code, y, 'equity_multiplier');
      var tag = [];
      if (n === mx.net_margin_pct) tag.push('净利率最高');
      if (tt === mx.total_asset_turnover) tag.push('周转最快');
      if (e === mx.equity_multiplier) tag.push('杠杆最高');
      t += '<tr class="' + (x.code === c ? 'me' : '') + '"><td><span class="dot" style="background:' + CO_COLOR[x.code] + '"></span>' + x.name + '</td>' + mk.map(function (m) {
        var val = v(x.code, y, m[0]);
        return '<td>' + fmt(val, m[3]) + (m[2] === '%' ? '%' : '') + '<span class="bar" style="width:' + Math.round(val / mx[m[0]] * 60) + 'px"></span></td>';
      }).join('') + '<td style="color:#4a5568">' + (tag.join('、') || '—') + '</td></tr>';
    });
    $('mtx').innerHTML = t + '</tbody></table>';
  }
  function renderWf() {
    var c = state.co, a = state.wf.a, b = state.wf.b;
    var inst = echarts.getInstanceByDom($('c-wf'));
    if (inst) { charts.splice(charts.indexOf(inst), 1); inst.dispose(); }
    if (b <= a) {
      $('c-wf').innerHTML = '<div style="height:100%;display:grid;place-items:center;color:#8a94a6">报告期需晚于基期</div>';
      $('wfTable').innerHTML = ''; $('wfNote').textContent = ''; $('t-wf').innerHTML = '';
      return;
    }
    var ch = chain(c, a, b);
    var labels = [a + ' 年\nROE', '销售\n净利率', '总资产\n周转率', '权益\n乘数', b + ' 年\nROE'];
    var vals = [ch.r0, ch.npm, ch.tat, ch.em, ch.r1];
    var cum = [0, ch.r0, ch.s1, ch.s2, 0];
    var base = [], up = [], dn = [], tot = [];
    for (var i = 0; i < 5; i++) {
      if (i === 0 || i === 4) { base.push(0); tot.push(vals[i]); up.push('-'); dn.push('-'); }
      else { var d = vals[i]; base.push(d >= 0 ? cum[i] : cum[i] + d); up.push(d >= 0 ? d : '-'); dn.push(d < 0 ? -d : '-'); tot.push('-'); }
    }
    var o = baseOpt();
    o.legend.show = false;
    o.tooltip = { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(36,89,176,.06)' } }, confine: true, backgroundColor: 'rgba(255,255,255,.97)', borderColor: '#dfe5ee', textStyle: { color: '#16202e', fontSize: 12 },
      formatter: function (ps) { var i = ps[0].dataIndex; return '<b>' + labels[i].replace('\n', ' ') + '</b><br>' + (i === 0 || i === 4 ? 'ROE ' + fmt(vals[i]) + '%' : '影响 ' + signed(vals[i], 2, ' 个百分点')); } };
    o.grid.top = 26;
    o.xAxis = catAxis(labels);
    o.xAxis.axisLabel.interval = 0;
    o.xAxis.axisLabel.lineHeight = 16;
    o.yAxis = valAxis('%', { min: function (x) { return Math.max(0, Math.floor(x.min - 3)); } });
    var lab = function (pos, f) { return { show: true, position: pos, fontSize: 12, fontWeight: 600, color: INK2, formatter: f }; };
    o.series = [
      { type: 'bar', stack: 'w', data: base, itemStyle: { color: 'transparent' }, emphasis: { disabled: true }, barMaxWidth: 64 },
      { name: 'ROE', type: 'bar', stack: 'w', data: tot, itemStyle: { color: CO_COLOR[c], borderRadius: [4, 4, 0, 0] }, label: lab('top', function (p) { return fmt(p.value) + '%'; }), barMaxWidth: 64 },
      { name: '正向', type: 'bar', stack: 'w', data: up, itemStyle: { color: '#0F9670', borderRadius: [4, 4, 0, 0] }, label: lab('top', function (p) { return '+' + fmt(p.value); }), barMaxWidth: 64 },
      { name: '负向', type: 'bar', stack: 'w', data: dn, itemStyle: { color: '#B4232A', borderRadius: [0, 0, 4, 4] }, label: lab('bottom', function (p) { return '-' + fmt(p.value); }), barMaxWidth: 64 }
    ];
    var rows = [
      ['基期 ' + a, fmt(ch.n0 * 100) + '% × ' + fmt(ch.t0, 4) + ' × ' + fmt(ch.e0, 4), ch.r0, null],
      ['替代销售净利率', fmt(ch.n1 * 100) + '% × ' + fmt(ch.t0, 4) + ' × ' + fmt(ch.e0, 4), ch.s1, ch.npm],
      ['替代总资产周转率', fmt(ch.n1 * 100) + '% × ' + fmt(ch.t1, 4) + ' × ' + fmt(ch.e0, 4), ch.s2, ch.tat],
      ['替代权益乘数', fmt(ch.n1 * 100) + '% × ' + fmt(ch.t1, 4) + ' × ' + fmt(ch.e1, 4), ch.r1, ch.em]
    ];
    var t = '<table class="t"><thead><tr><th>步骤</th><th>净利率 × 周转率 × 权益乘数</th><th>ROE</th><th>影响</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + fmt(r[2]) + '%</td><td>' + (r[3] === null ? '—' : signed(r[3], 2)) + '</td></tr>'; }).join('') +
      '<tr class="sec"><td>合计变动</td><td></td><td>' + fmt(ch.r1) + '%</td><td>' + signed(ch.r1 - ch.r0, 2) + '</td></tr></tbody></table>';
    $('wfTable').innerHTML = t;
    $('t-wf').innerHTML = t;
    $('wfNote').textContent = name(c) + '，' + a + ' 年 → ' + b + ' 年，单位：百分点';
    var mode = state.views.wf || 'c';
    $('c-wf').hidden = mode !== 'c'; $('t-wf').hidden = mode !== 't';
    mount($('c-wf'), o);
  }
  function drawLinks() {
    var box = $('dp'), svg = $('dpLinks');
    if (!box || !svg) return;
    var R = box.getBoundingClientRect();
    var pos = function (id) { var r = $('dn-' + id).getBoundingClientRect(); return { x: r.left - R.left + r.width / 2, top: r.top - R.top, bot: r.bottom - R.top }; };
    var paths = '', ops = '';
    box.querySelectorAll('.op').forEach(function (n) { n.remove(); });
    links.forEach(function (l) {
      if (!l[1].length) return;
      var p = pos(l[0]), kids = l[1].map(pos);
      var midY = (p.bot + kids[0].top) / 2;
      paths += 'M' + p.x + ' ' + p.bot + ' V' + midY + ' ';
      var xs = kids.map(function (k) { return k.x; }).concat([p.x]);
      paths += 'M' + Math.min.apply(null, xs) + ' ' + midY + ' H' + Math.max.apply(null, xs) + ' ';
      kids.forEach(function (k) { paths += 'M' + k.x + ' ' + midY + ' V' + k.top + ' '; });
      if (l[2]) ops += '<div class="op" style="left:' + p.x + 'px;top:' + midY + 'px">' + l[2] + '</div>';
    });
    svg.innerHTML = '<path d="' + paths + '" fill="none" stroke="#9aa8bb" stroke-width="1.3"/>';
    box.insertAdjacentHTML('beforeend', ops);
  }

  // ---------- 页面：同业对标 ----------
  var PEER_COLS = [
    ['operate_income', '营业收入（亿元）'], ['rev_yoy_pct', '营收增速'], ['parent_net_profit', '归母净利润（亿元）'], ['gross_margin_pct', '毛利率'], ['net_margin_pct', '销售净利率'],
    ['total_asset_turnover', '总资产周转率'], ['equity_multiplier', '权益乘数'], ['roe_dupont_pct', 'ROE（合并平均）'], ['debt_to_asset_pct', '资产负债率'], ['inv_days', '存货周转天数'], ['ocf_to_net_profit', '净现比']
  ];
  function pgPeers() {
    var y = state.year;
    var h = head('同业对标');
    h += '<section class="panel" style="margin-bottom:16px"><div class="p-h"><div><h3>' + y + ' 年核心指标</h3></div></div><div class="tbl-wrap" id="peerTbl"></div></section>';
    var opts = PICK_GROUPS.map(function (g) { return '<optgroup label="' + g[0] + '">' + g[1].map(function (k) { return '<option value="' + k + '"' + (k === state.pick ? ' selected' : '') + '>' + M[k].n + '</option>'; }).join('') + '</optgroup>'; }).join('');
    h += '<div class="grid g12">' + panel('radar', y + ' 年综合能力', '四家内归一化，满分 100；偿债稳健度 = 100 − 资产负债率', 'tall') +
      panel('pick', '指标对比', '', 'tall', '<select class="picker" id="pick" aria-label="选择指标">' + opts + '</select>') + '</div>';
    $('main').innerHTML = h;
    renderPeerTable();
    $('pick').onchange = function () { state.pick = this.value; persist(); var inst = echarts.getInstanceByDom($('c-pick')); if (inst) { charts.splice(charts.indexOf(inst), 1); inst.dispose(); } fill('pick', peerLines(state.pick)); };
    fill('pick', peerLines(state.pick));

    var dims = [['ROE', 'roe_dupont_pct', 1], ['销售净利率', 'net_margin_pct', 1], ['总资产周转率', 'total_asset_turnover', 1], ['营收增速', 'rev_yoy_pct', 1], ['净现比', 'ocf_to_net_profit', 1], ['偿债稳健度', 'debt_to_asset_pct', -1]];
    var norm = function (k, dir, code) {
      var xs = D.companies.map(function (c) { return dir > 0 ? v(c.code, y, k) : 100 - v(c.code, y, k); });
      var mx = Math.max.apply(null, xs), mn = Math.min.apply(null, xs.concat([0]));
      var x = dir > 0 ? v(code, y, k) : 100 - v(code, y, k);
      return Math.max(5, Math.round((x - mn) / (mx - mn) * 100));
    };
    var o = baseOpt();
    o.tooltip = { trigger: 'item', confine: true, backgroundColor: 'rgba(255,255,255,.97)', borderColor: '#dfe5ee', textStyle: { color: '#16202e', fontSize: 12 },
      formatter: function (p) { var code = D.companies[p.dataIndex].code; return '<b>' + p.name + '</b><br>' + dims.map(function (d) { return d[0] + '：' + fm(d[1], v(code, y, d[1])) + (d[2] < 0 ? '（资产负债率）' : ''); }).join('<br>'); } };
    o.legend.data = D.companies.map(function (c) { return c.name; });
    o.radar = { indicator: dims.map(function (d) { return { name: d[0], max: 100 }; }), radius: narrow() ? '58%' : '64%', center: ['50%', '56%'], splitNumber: 4,
      axisName: { color: INK2, fontSize: 12 }, splitLine: { lineStyle: { color: GRID } }, splitArea: { show: false }, axisLine: { lineStyle: { color: GRID } } };
    o.series = [{ type: 'radar', symbolSize: 6, data: D.companies.map(function (c) {
      var me = c.code === state.co;
      return { name: c.name, value: dims.map(function (d) { return norm(d[1], d[2], c.code); }), lineStyle: { color: CO_COLOR[c.code], width: me ? 3 : 1.5, opacity: me ? 1 : 0.7 }, itemStyle: { color: CO_COLOR[c.code] }, areaStyle: me ? { color: CO_COLOR[c.code], opacity: 0.12 } : undefined, z: me ? 5 : 2 };
    }) }];
    var tb = '<table class="t"><thead><tr><th>维度</th>' + D.companies.map(function (c) { return '<th>' + c.name + '</th>'; }).join('') + '</tr></thead><tbody>' +
      dims.map(function (d) { return '<tr><td>' + d[0] + '</td>' + D.companies.map(function (c) { return '<td>' + norm(d[1], d[2], c.code) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    fill('radar', { option: o, table: tb });
  }
  function renderPeerTable() {
    var y = state.year, s = state.peerSort;
    var rows = D.companies.slice().sort(function (a, b) { return (v(a.code, y, s.k) - v(b.code, y, s.k)) * s.dir; });
    var best = {};
    PEER_COLS.forEach(function (col) {
      var b = M[col[0]].b; if (!b) return;
      var xs = D.companies.map(function (c) { return v(c.code, y, col[0]); });
      best[col[0]] = b > 0 ? Math.max.apply(null, xs) : Math.min.apply(null, xs);
    });
    var t = '<table class="t"><thead><tr><th>公司</th>' + PEER_COLS.map(function (col) {
      return '<th class="sort' + (s.k === col[0] ? ' on ' + (s.dir < 0 ? 'desc' : 'asc') : '') + '" data-k="' + col[0] + '">' + col[1] + '</th>';
    }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (c) {
      t += '<tr class="' + (c.code === state.co ? 'me' : '') + '"><td><span class="dot" style="background:' + CO_COLOR[c.code] + '"></span>' + c.name + ' <span style="color:#8a94a6;font-size:11.5px">' + c.ticker + '</span></td>' + PEER_COLS.map(function (col) {
        var k = col[0], x = v(c.code, y, k), m = M[k];
        return '<td class="' + (best[k] === x ? 'best' : '') + '">' + fmt(x, k === 'total_asset_turnover' || k === 'equity_multiplier' ? 4 : m.d) + (m.u === '%' ? '%' : '') + '</td>';
      }).join('') + '</tr>';
    });
    $('peerTbl').innerHTML = t + '</tbody></table>';
    $('peerTbl').querySelectorAll('th.sort').forEach(function (th) {
      th.onclick = function () {
        var k = th.getAttribute('data-k');
        state.peerSort = { k: k, dir: state.peerSort.k === k ? -state.peerSort.dir : -1 };
        renderPeerTable();
      };
    });
  }

  // ---------- 页面：报表数据 ----------
  var STMTS = {
    is: ['利润表', [
      ['total_operate_income', '营业总收入'], ['operate_income', '其中：营业收入', 1], ['operate_cost', '营业成本'], ['sale_expense', '销售费用'], ['manage_expense', '管理费用'], ['research_expense', '研发费用'], ['finance_expense', '财务费用'], ['interest_expense', '其中：利息费用', 1],
      ['operate_profit', '营业利润'], ['total_profit', '利润总额'], ['income_tax', '所得税费用'], ['net_profit', '净利润'], ['parent_net_profit', '归属于母公司股东的净利润', 1], ['deduct_parent_net_profit', '扣除非经常性损益后的归母净利润', 1], ['basic_eps', '基本每股收益（元）']]],
    bs: ['资产负债表', [
      ['#', '资产'], ['monetary_funds', '货币资金', 1], ['accounts_receivable', '应收账款', 1], ['notes_and_ar', '应收票据及应收账款', 1], ['inventory', '存货', 1], ['current_assets', '流动资产合计', 1], ['fixed_assets', '固定资产', 1], ['intangible_assets', '无形资产', 1], ['goodwill', '商誉', 1], ['noncurrent_assets', '非流动资产合计', 1], ['total_assets', '资产总计'],
      ['#', '负债'], ['short_loan', '短期借款', 1], ['notes_and_ap', '应付票据及应付账款', 1], ['accounts_payable', '其中：应付账款', 1], ['contract_liab', '合同负债', 1], ['current_liab', '流动负债合计', 1], ['long_loan', '长期借款', 1], ['bond_payable', '应付债券', 1], ['noncurrent_liab', '非流动负债合计', 1], ['total_liab', '负债合计'],
      ['#', '所有者权益'], ['parent_equity', '归属于母公司股东权益', 1], ['minority_equity', '少数股东权益', 1], ['total_equity', '所有者权益合计']]],
    cf: ['现金流量表', [
      ['cash_from_sales', '销售商品、提供劳务收到的现金'], ['ocf', '经营活动产生的现金流量净额'], ['icf', '投资活动产生的现金流量净额'], ['fcf', '筹资活动产生的现金流量净额'], ['capex', '购建固定资产、无形资产等支付的现金'], ['cash_dividends_interest', '分配股利、利润或偿付利息支付的现金']]]
  };
  var SY = [2020, 2021, 2022, 2023, 2024, 2025];
  function pgStatements() {
    var c = state.co;
    var h = head('报表数据');
    h += '<section class="panel" style="margin-bottom:16px"><div class="toolbar"><div class="seg" id="stSeg" style="display:inline-flex">' +
      Object.keys(STMTS).map(function (k) { return '<button data-s="' + k + '" class="' + (k === state.stmt ? 'on' : '') + '">' + STMTS[k][0] + '</button>'; }).join('') +
      '</div><button class="btn" id="csvBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 4v12M6 11l6 6 6-6M5 20h14"/></svg>导出 CSV</button></div><div class="tbl-wrap" id="stTbl"></div></section>';
    $('main').innerHTML = h;
    $('stSeg').onclick = function (e) { var b = e.target.closest('[data-s]'); if (!b) return; state.stmt = b.getAttribute('data-s'); persist(); pgStatements(); };
    var def = STMTS[state.stmt];
    var t = '<table class="t"><thead><tr><th>' + esc(name(c)) + ' · ' + def[0] + '</th>' + SY.map(function (y) { return '<th>' + y + '</th>'; }).join('') + '<th>' + state.year + ' 同比</th></tr></thead><tbody>';
    def[1].forEach(function (r) {
      if (r[0] === '#') { t += '<tr class="sec"><td colspan="' + (SY.length + 2) + '">' + r[1] + '</td></tr>'; return; }
      var cur = v(c, state.year, r[0]), prev = v(c, state.year - 1, r[0]);
      var yoy = (prev && cur !== null) ? signed((cur - prev) / Math.abs(prev) * 100, 2, '%') : '—';
      t += '<tr><td class="' + (r[2] ? 'ind' : '') + '">' + r[1] + '</td>' + SY.map(function (y) { return '<td>' + fmt(v(c, y, r[0]), 2) + '</td>'; }).join('') + '<td>' + yoy + '</td></tr>';
    });
    $('stTbl').innerHTML = t + '</tbody></table>';
    $('csvBtn').onclick = function () {
      var lines = [['项目'].concat(SY).join(',')];
      def[1].forEach(function (r) { if (r[0] !== '#') lines.push(['"' + r[1] + '"'].concat(SY.map(function (y) { var x = v(c, y, r[0]); return x === null ? '' : x; })).join(',')); });
      var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name(c) + '-' + def[0] + '-2020-2025.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    };
  }

  // ---------- 路由与筛选 ----------
  var PAGES = { overview: pgOverview, solvency: pgSolvency, efficiency: pgEfficiency, profit: pgProfit, growth: pgGrowth, dupont: pgDupont, peers: pgPeers, statements: pgStatements };
  function render() {
    disposeAll();
    var m = /^#\/(\w+)/.exec(location.hash);
    state.route = m && PAGES[m[1]] ? m[1] : 'overview';
    var as = $('tabs').querySelectorAll('a');
    for (var i = 0; i < as.length; i++) as[i].classList.toggle('on', as[i].getAttribute('data-r') === state.route);
    var on = $('tabs').querySelector('a.on');
    if (on && on.scrollIntoView && narrow()) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    $('segCo').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-c') === state.co); b.setAttribute('aria-checked', b.getAttribute('data-c') === state.co); });
    $('segYear').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-y') === state.year); b.setAttribute('aria-checked', +b.getAttribute('data-y') === state.year); });
    $('selCo').value = state.co; $('selYear').value = state.year;
    PAGES[state.route]();
  }
  function setCo(c) { state.co = c; persist(); var sy = window.scrollY; render(); window.scrollTo(0, sy); }
  function setYear(y) { state.year = y; state.wf = { a: 2021, b: y > 2021 ? y : 2025 }; persist(); var sy = window.scrollY; render(); window.scrollTo(0, sy); }

  function boot(data) {
    D = data;
    D.companies.forEach(function (c) { CO[c.code] = c; });
    $('segCo').innerHTML = D.companies.map(function (c) { return '<button role="radio" data-c="' + c.code + '"><i style="background:' + CO_COLOR[c.code] + '"></i>' + c.name + '</button>'; }).join('');
    $('segYear').innerHTML = YEARS.map(function (y) { return '<button role="radio" data-y="' + y + '">' + y + '</button>'; }).join('');
    $('selCo').innerHTML = D.companies.map(function (c) { return '<option value="' + c.code + '">' + c.name + '</option>'; }).join('');
    $('selYear').innerHTML = YEARS.map(function (y) { return '<option value="' + y + '">' + y + ' 年</option>'; }).join('');
    $('segCo').onclick = function (e) { var b = e.target.closest('[data-c]'); if (b) setCo(b.getAttribute('data-c')); };
    $('segYear').onclick = function (e) { var b = e.target.closest('[data-y]'); if (b) setYear(+b.getAttribute('data-y')); };
    $('selCo').onchange = function () { setCo(this.value); };
    $('selYear').onchange = function () { setYear(+this.value); };
    state.wf = { a: 2021, b: state.year > 2021 ? state.year : 2025 };
    window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); });
    render();
  }
  fetch('data.json').then(function (r) { return r.json(); }).then(boot).catch(function (e) {
    $('main').innerHTML = '<p style="padding:40px;text-align:center;color:#8a94a6">数据加载失败：' + esc(e.message) + '</p>';
  });
})();
