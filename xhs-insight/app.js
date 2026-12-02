(function () {
  'use strict';

  var C = {
    text: '#eef0f4', text2: '#a2a8b4', text3: '#6f7684', surface: '#12151c', surface2: '#181c25',
    grid: 'rgba(255,255,255,0.06)', axis: 'rgba(255,255,255,0.18)', muted: '#3e4757',
    series: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
  };
  var FONT = 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
  var charts = [];

  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function md(d) { return d.slice(5).replace('-', '-'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function narrow() { return window.innerWidth < 560; }

  function base() {
    return {
      animationDuration: 700,
      textStyle: { fontFamily: FONT, color: C.text2 },
      tooltip: {
        backgroundColor: '#1d2230', borderColor: 'rgba(255,255,255,0.12)', borderWidth: 1,
        textStyle: { color: C.text, fontSize: 12, fontFamily: FONT }, extraCssText: 'border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.4);',
        confine: true
      }
    };
  }
  function valueAxis(extra) {
    return Object.assign({
      type: 'value', axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: C.text3, fontSize: 11 }, splitLine: { lineStyle: { color: C.grid } }
    }, extra || {});
  }
  function catAxis(data, extra) {
    return Object.assign({
      type: 'category', data: data, axisTick: { show: false },
      axisLine: { lineStyle: { color: C.axis } }, axisLabel: { color: C.text2, fontSize: 12 }
    }, extra || {});
  }
  function legend(extra) {
    return Object.assign({
      top: 0, left: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, itemGap: 14,
      textStyle: { color: C.text2, fontSize: 12 }, inactiveColor: '#3a404c'
    }, extra || {});
  }
  function make(id) {
    var el = document.getElementById(id);
    var ch = echarts.init(el, null, { renderer: 'canvas' });
    charts.push(ch);
    if (window.ResizeObserver) new ResizeObserver(function () { ch.resize(); }).observe(el);
    return ch;
  }

  function fill(key, val) {
    document.querySelectorAll('[data-k="' + key + '"]').forEach(function (el) { el.textContent = val; });
  }

  function tabs(name, onChange) {
    var box = document.querySelector('.tabs[data-for="' + name + '"]');
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      box.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      onChange(b.getAttribute('data-v'));
    });
  }

  // ------------------------------------------------------------------ summary + funnel
  function drawSummary(s) {
    fill('posts', fmt(s.posts)); fill('paid', fmt(s.paid)); fill('keywords', s.keywords); fill('batches', s.batches);
    fill('searches', s.searches); fill('categories', s.categories); fill('verdicts', fmt(s.verdicts));
    fill('cards', fmt(s.cards)); fill('opened', s.opened); fill('comments', fmt(s.comments));
    fill('human', s.human_corrections); fill('risk', s.risk_events); fill('days', s.collect_days);
    fill('range', s.first_day + ' 至 ' + s.last_day);

    var stages = s.funnel.map(function (f) { return f.stage; });
    var ch = make('c-funnel');
    ch.setOption(Object.assign(base(), {
      grid: { left: 4, right: 96, top: 6, bottom: 4, containLabel: true },
      tooltip: Object.assign(base().tooltip, {
        trigger: 'item',
        formatter: function (p) {
          var f = s.funnel[p.dataIndex];
          return '<b>' + esc(f.stage) + '</b><br>' + fmt(f.n) + (p.dataIndex > 1 ? '（占帖子 ' + (100 * f.n / s.posts).toFixed(1) + '%）' : '') +
            (f.note ? '<br><span style="color:' + C.text2 + '">' + esc(f.note) + '</span>' : '');
        }
      }),
      xAxis: valueAxis({ show: false, max: s.funnel[0].n }),
      yAxis: catAxis(stages, { inverse: true, axisLine: { show: false }, axisLabel: { color: C.text2, fontSize: 13 } }),
      series: [{
        type: 'bar', barWidth: 22, data: s.funnel.map(function (f, i) {
          return { value: f.n, itemStyle: { color: i === s.funnel.length - 1 ? C.series[1] : C.series[0], opacity: i === s.funnel.length - 1 ? 1 : 1 - i * 0.14, borderRadius: [0, 4, 4, 0] } };
        }),
        label: {
          show: true, position: 'right', color: C.text, fontSize: 13,
          formatter: function (p) { return fmt(p.value) + (p.dataIndex > 1 ? '  ' + (100 * p.value / s.posts).toFixed(1) + '%' : ''); }
        },
        showBackground: true, backgroundStyle: { color: 'rgba(255,255,255,0.03)', borderRadius: [0, 4, 4, 0] }
      }]
    }));
  }

  // ------------------------------------------------------------------ categories
  function drawCategories(rows) {
    var ch = make('c-cat');
    ch.setOption(Object.assign(base(), {
      legend: legend({ data: ['写明付费', '需求帖里没写明付费的'] }),
      grid: { left: 4, right: 64, top: 34, bottom: 4, containLabel: true },
      tooltip: Object.assign(base().tooltip, {
        trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,0.04)' } },
        formatter: function (ps) {
          var r = rows[ps[0].dataIndex];
          return '<b>' + esc(r.category) + '</b><br>需求帖 ' + r.demand + '<br>写明付费 ' + r.paid + '（' + Math.round(100 * r.paid / r.demand) + '%）';
        }
      }),
      xAxis: valueAxis(),
      yAxis: catAxis(rows.map(function (r) { return r.category; }), { inverse: true }),
      series: [
        { name: '写明付费', type: 'bar', stack: 'd', barWidth: 14, data: rows.map(function (r) { return r.paid; }),
          itemStyle: { color: C.series[0], borderColor: C.surface, borderWidth: 1 } },
        { name: '需求帖里没写明付费的', type: 'bar', stack: 'd', data: rows.map(function (r) { return r.demand - r.paid; }),
          itemStyle: { color: C.muted, borderColor: C.surface, borderWidth: 1, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: C.text2, fontSize: 11,
            formatter: function (p) { var r = rows[p.dataIndex]; return r.paid + ' / ' + r.demand; } } }
      ]
    }));
  }

  // ------------------------------------------------------------------ daily
  function drawDaily(d) {
    var focus = Object.keys(d.arrival);
    var tiles = document.getElementById('rate-tiles');
    tiles.innerHTML = focus.map(function (f, i) {
      var a = d.arrival[f];
      return '<div class="rate" style="--c:' + C.series[i] + '"><div class="rate-name">' + esc(f) + '</div>' +
        '<div class="rate-num">' + a.per_day + '<small>条 / 天</small></div>' +
        '<div class="rate-ci">95% 区间 ' + a.ci[0] + '–' + a.ci[1] + ' · ' + a.days.length + ' 个完整日</div></div>';
    }).join('');

    var dates = [];
    focus.forEach(function (f) { d.arrival[f].days.forEach(function (x) { if (dates.indexOf(x.date) < 0) dates.push(x.date); }); });
    dates.sort();
    var ch = make('c-arrival');
    ch.setOption(Object.assign(base(), {
      legend: legend({ data: focus }),
      grid: { left: 4, right: 22, top: 36, bottom: 4, containLabel: true },
      tooltip: Object.assign(base().tooltip, { trigger: 'axis', axisPointer: { type: 'line', lineStyle: { color: 'rgba(255,255,255,0.25)' } },
        valueFormatter: function (v) { return v == null ? '当天没有完整翻过' : v + ' 条'; } }),
      xAxis: catAxis(dates.map(md), { boundaryGap: false }),
      yAxis: valueAxis({ minInterval: 1 }),
      series: focus.map(function (f, i) {
        var m = {}; d.arrival[f].days.forEach(function (x) { m[x.date] = x.n; });
        return { name: f, type: 'line', data: dates.map(function (x) { return x in m ? m[x] : null; }),
          lineStyle: { width: 2, color: C.series[i] }, itemStyle: { color: C.series[i], borderColor: C.surface, borderWidth: 2 },
          symbol: 'circle', symbolSize: 8, connectNulls: false };
      })
    }));

    var ch2 = make('c-intake');
    var days = d.collect_days.map(md);
    ch2.setOption(Object.assign(base(), {
      legend: legend({ data: d.series, right: 0, itemGap: 10 }),
      grid: { left: 4, right: 8, top: narrow() ? 84 : 62, bottom: 4, containLabel: true },
      tooltip: Object.assign(base().tooltip, { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,0.04)' } },
        formatter: function (ps) {
          var i = ps[0].dataIndex, tot = 0, rows = '';
          ps.forEach(function (p) { tot += p.value; if (p.value) rows += p.marker + esc(p.seriesName) + '　' + p.value + '<br>'; });
          return '<b>' + d.collect_days[i] + '</b>　新入库帖子 ' + fmt(d.new_posts[i]) + '<br>其中写明付费的需求 ' + tot + '<br>' + rows;
        } }),
      xAxis: catAxis(days),
      yAxis: valueAxis({ minInterval: 1 }),
      series: d.series.map(function (f, i) {
        return { name: f, type: 'bar', stack: 'n', barWidth: '52%', data: d.stack[f],
          itemStyle: { color: C.series[i], borderColor: C.surface, borderWidth: 1 } };
      })
    }));
  }

  // ------------------------------------------------------------------ efficiency
  function drawEfficiency(e) {
    fill('overall', e.overall_per10);
    var ch = make('c-eff');
    var kw = e.keywords.filter(function (r) { return r.cards >= 30; }).slice(0, 20);

    function rowsFor(v) {
      if (v === 'groups') return e.groups.map(function (r) { return { name: r.group, per10: r.per10, ci: r.ci, r: r }; });
      return kw.map(function (r) { return { name: r.keyword + '（' + r.sort + '）', per10: r.per10, ci: r.ci, r: r }; });
    }
    function tip(v, r) {
      if (v === 'groups') {
        return '<b>' + esc(r.group) + '</b><br>每 10 张 ' + r.per10 + '（95% 区间 ' + r.ci[0] + '–' + r.ci[1] + '）<br>' +
          r.keywords + ' 个词 · ' + fmt(r.cards) + ' 张卡片 · ' + r.paid + ' 条付费需求' +
          (r.best ? '<br>最好的词：' + esc(r.best.keyword) + '（' + r.best.sort + '）' + r.best.per10 : '');
      }
      return '<b>' + esc(r.keyword) + '</b>（' + r.sort + '排序）<br>每 10 张 ' + r.per10 + '（95% 区间 ' + r.ci[0] + '–' + r.ci[1] + '）<br>' +
        '搜 ' + r.searches + ' 次 · ' + fmt(r.cards) + ' 张卡片 · ' + r.paid + ' 条付费需求<br><span style="color:' + C.text2 + '">' + esc(r.group) + '</span>';
    }
    function render(v) {
      var rows = rowsFor(v);
      ch.clear();
      ch.setOption(Object.assign(base(), {
        grid: { left: 4, right: 40, top: 8, bottom: 4, containLabel: true },
        tooltip: Object.assign(base().tooltip, { trigger: 'item', formatter: function (p) { return tip(v, rows[p.dataIndex].r); } }),
        xAxis: valueAxis({ max: v === 'groups' ? 4 : 6, interval: 1 }),
        yAxis: catAxis(rows.map(function (r) { return r.name; }), { inverse: true, axisLabel: { color: C.text2, fontSize: narrow() ? 11 : 12 } }),
        series: [
          { type: 'bar', barWidth: 12, data: rows.map(function (r) { return r.per10; }),
            itemStyle: { color: C.series[0], borderRadius: [0, 4, 4, 0] },
            markLine: { silent: true, symbol: 'none', label: { show: false },
              lineStyle: { color: 'rgba(255,255,255,0.35)', type: [4, 4], width: 1 }, data: [{ xAxis: e.overall_per10 }] } },
          { type: 'custom', silent: true, z: 3,
            data: rows.map(function (r, i) { return [r.ci[0], r.ci[1], i, r.per10]; }),
            encode: { x: [0, 1], y: 2 },
            renderItem: function (params, api) {
              var y = api.value(2), lo = api.coord([api.value(0), y]), hi = api.coord([api.value(1), y]);
              var h = 6, st = { stroke: 'rgba(238,240,244,0.55)', lineWidth: 1 };
              return { type: 'group', children: [
                { type: 'line', shape: { x1: lo[0], y1: lo[1], x2: hi[0], y2: hi[1] }, style: st },
                { type: 'line', shape: { x1: lo[0], y1: lo[1] - h / 2, x2: lo[0], y2: lo[1] + h / 2 }, style: st },
                { type: 'line', shape: { x1: hi[0], y1: hi[1] - h / 2, x2: hi[0], y2: hi[1] + h / 2 }, style: st },
                { type: 'text', x: hi[0] + 6, y: hi[1], style: { text: String(api.value(3)), fill: C.text, fontSize: 11, fontFamily: FONT, verticalAlign: 'middle' } }
              ] };
            } }
        ]
      }));
    }
    render('groups');
    tabs('eff', render);
  }

  // ------------------------------------------------------------------ AI mentions
  function drawAI(a) {
    var p = a.totals['帖子'], c = a.totals['评论'];
    var buyerUses = a.groups.reduce(function (s, g) { return s + a.data['帖子'][g][0]; }, 0);
    var sellerNo = a.groups.reduce(function (s, g) { return s + a.data['评论'][g][4]; }, 0);
    var pptNo = a.data['评论']['PPT'][4];
    document.getElementById('ai-facts').innerHTML = [
      ['' + Math.round(100 * p.none / p.all) + '%', '的电脑活帖子完全没提 AI（' + fmt(p.none) + ' / ' + fmt(p.all) + '）'],
      ['' + buyerUses, '篇买家帖明说要 AI 做，其中 ' + a.data['帖子']['AI'][0] + ' 篇本身就是 AI 类需求'],
      ['' + sellerNo, '条接单评论强调「不用 AI」，' + pptNo + ' 条在 PPT 帖下面']
    ].map(function (f) { return '<div class="fact"><div class="fact-num">' + f[0] + '</div><div class="fact-text">' + esc(f[1]) + '</div></div>'; }).join('');

    var ch = make('c-ai');
    function render(kind) {
      var sizes = a.group_sizes[kind];
      ch.setOption(Object.assign(base(), {
        legend: legend({ data: a.columns, right: 0, itemGap: 10 }),
        grid: { left: 4, right: 40, top: narrow() ? 84 : 40, bottom: 4, containLabel: true },
        tooltip: Object.assign(base().tooltip, { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,0.04)' } },
          formatter: function (ps) {
            var g = a.groups[ps[0].dataIndex], rows = '', tot = 0;
            ps.forEach(function (q) { tot += q.value; rows += q.marker + esc(q.seriesName) + '　' + q.value + '<br>'; });
            return '<b>' + esc(g) + '</b>　' + kind + ' ' + fmt(sizes[g]) + ' 条，提到 AI 的 ' + tot + ' 条<br>' + rows;
          } }),
        xAxis: valueAxis({ minInterval: 1 }),
        yAxis: catAxis(a.groups, { inverse: true }),
        series: a.columns.map(function (col, i) {
          return { name: col, type: 'bar', stack: 'a', barWidth: 16, data: a.groups.map(function (g) { return a.data[kind][g][i]; }),
            itemStyle: { color: C.series[i], borderColor: C.surface, borderWidth: 1 },
            label: i === a.columns.length - 1 ? { show: true, position: 'right', color: C.text2, fontSize: 11,
              formatter: function (q) { var g = a.groups[q.dataIndex]; return a.data[kind][g].reduce(function (s, x) { return s + x; }, 0); } } : { show: false } };
        })
      }), { replaceMerge: ['series'] });
    }
    render('帖子');
    tabs('ai', render);
  }

  // ------------------------------------------------------------------ sample cards
  function drawSamples(list) {
    fill('nsamples', list.length);
    var box = document.getElementById('cards');
    function color(s) {
      if (s.paid) return C.series[1];
      if (s.demand) return C.series[3];
      if (s.verdict.indexOf('接单') >= 0) return C.series[6];
      return C.text3;
    }
    function card(s) {
      var kv = [['角色', s.role], ['付费', s.paid ? null : s.payment], ['要什么', s.ask], ['AI', s.ai]].filter(function (x) { return x[1]; });
      return '<article class="card">' +
        '<div class="card-top"><span class="tag">' + esc(s.category) + '</span><span class="date">' + esc(s.published) + ' 发布</span></div>' +
        '<h3>' + esc(s.title) + '</h3>' +
        (s.summary ? '<p class="sum">' + esc(s.summary) + '</p>' : '<p class="sum"></p>') +
        '<div class="verdict"><span class="v" style="--c:' + color(s) + '">' + esc(s.verdict) + '</span>' +
        kv.map(function (x) { return '<span class="kv">' + esc(x[0]) + '：' + esc(x[1]) + '</span>'; }).join('') + '</div>' +
        '<div class="found">搜到它的词：' + esc(s.found_by) + (s.read_full ? ' · 读过全文' : '') + '</div>' +
        '</article>';
    }
    function render(v) {
      box.innerHTML = list.filter(function (s) { return v === 'all' || (v === 'paid' ? s.paid : !s.paid); }).map(card).join('');
    }
    render('all');
    tabs('samples', render);
  }

  // ------------------------------------------------------------------ load
  function get(name) {
    return fetch('data/' + name + '.json').then(function (r) {
      if (!r.ok) throw new Error(name + ' ' + r.status);
      return r.json();
    });
  }
  Promise.all(['summary', 'categories', 'daily', 'efficiency', 'ai', 'samples'].map(get)).then(function (d) {
    drawSummary(d[0]);
    drawCategories(d[1]);
    drawDaily(d[2]);
    drawEfficiency(d[3]);
    drawAI(d[4]);
    drawSamples(d[5]);
  }).catch(function (err) {
    console.error(err);
    var m = document.createElement('p');
    m.className = 'note wrap';
    m.textContent = '数据加载失败：' + err.message;
    document.querySelector('main').prepend(m);
  });

  var t;
  window.addEventListener('resize', function () {
    clearTimeout(t);
    t = setTimeout(function () { charts.forEach(function (c) { c.resize(); }); }, 120);
  });
})();
