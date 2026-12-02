// 静态演示版的接口：把页面对 ../api/* 的请求改为读 shared/static-api/ 下预先导出的 JSON。
// 由 tools/build_pages_demo.py 注入到 yaobao/、manage/ 页面，原页面代码不改。
(function () {
  var BASE = new URL("static-api/", document.currentScript.src).href;
  var realFetch = window.fetch.bind(window);
  var cache = {};
  function load(name) {
    if (!cache[name]) cache[name] = realFetch(BASE + name).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
    return cache[name];
  }
  function reply(code, body) {
    return new Response(JSON.stringify(body), { status: code, headers: { "content-type": "application/json; charset=utf-8" } });
  }
  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // 与后端 pickRound 相同：每局至少一味有毒药材
  function pickRound(herbs, count) {
    var toxic = shuffle(herbs.filter(function (h) { return h.toxic; }));
    var rest = shuffle(herbs.filter(function (h) { return !h.toxic; }));
    var picked = toxic.length ? [toxic[0]] : [];
    shuffle(toxic.slice(1).concat(rest)).forEach(function (h) { if (picked.length < count) picked.push(h); });
    return shuffle(picked);
  }
  // 与后端 searchLibrary 相同的打分
  function searchLibrary(library, query, limit) {
    var q = String(query || "").trim();
    if (!q) return [];
    var ql = q.toLowerCase();
    function score(it) {
      if (it.name === q) return 100;
      if (it.latin.toLowerCase() === ql || it.en.toLowerCase() === ql) return 95;
      if (it.name.indexOf(q) === 0 || q.indexOf(it.name) === 0) return 70 - Math.abs(it.name.length - q.length);
      if (it.name.indexOf(q) >= 0 || q.indexOf(it.name) >= 0) return 50 - Math.abs(it.name.length - q.length);
      if (it.latin.toLowerCase().indexOf(ql) >= 0 || it.en.toLowerCase().indexOf(ql) >= 0) return 40;
      var common = Array.from(new Set(q)).filter(function (c) { return it.name.indexOf(c) >= 0; }).length;
      return common >= Math.min(2, q.length) ? 10 + common : 0;
    }
    return library.map(function (it) { return { it: it, s: score(it) }; }).filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s; }).slice(0, limit)
      .map(function (x) { return Object.assign({}, x.it, { score: x.s }); });
  }

  async function handle(url, init) {
    var method = String((init && init.method) || "GET").toUpperCase();
    var p = url.pathname.replace(/^.*\/api\//, "");
    if (p === "health") return reply(200, { ok: true });
    if (p === "herbs") {
      var all = (await load("herbs-all.json")).herbs;
      var count = Math.min(Math.max(Number(url.searchParams.get("count")) || 4, 1), all.length);
      return reply(200, { source: "药材库", herbs: pickRound(all, count) });
    }
    if (p === "herb-db") return reply(200, await load("herb-db.json"));
    if (p === "library") {
      var lib = (await load("library.json")).items;
      var q = url.searchParams.get("q");
      return reply(200, { items: q ? searchLibrary(lib, q, 30) : lib });
    }
    var m = p.match(/^herb\/([a-z0-9-]+)$/);
    if (m && method === "GET") {
      try { return reply(200, await load("herb/" + m[1] + ".json")); } catch (e) { return reply(404, { error: "没有这味药" }); }
    }
    if (m && method === "DELETE") return reply(403, { error: "这是静态演示版，药材库只读，不能删除。" });
    if (p === "herb/generate" && method === "POST") {
      var body = {};
      try { body = JSON.parse((init && init.body) || "{}"); } catch (e) { /* 空 */ }
      var name = String(body.name || "").trim().slice(0, 30);
      if (!name) return reply(400, { error: "请输入药材名" });
      var items = (await load("library.json")).items;
      var hits = searchLibrary(items, name, 6);
      var exact = hits.find(function (h) { return h.score >= 95; }) || (hits[0] && hits[0].score >= 60 && hits[0]);
      if (!exact) return reply(200, { status: "notfound", query: name, suggestions: hits.map(function (h) { return h.name; }) });
      var db = await load("herb-db.json");
      var have = db.herbs.find(function (h) { return h.key === exact.key; });
      if (have) return reply(200, { status: "exists", herb: have });
      return reply(503, { error: "「" + exact.name + "」在药典全库中。静态演示版不连接生成服务（完整版会整理药典资料与科普、检索原植物和饮片实拍、生成一张全株插图）；可以先看已收录的 " + db.herbs.length + " 味。" });
    }
    return reply(404, { error: "not found" });
  }

  window.fetch = function (input, init) {
    var raw = typeof input === "string" ? input : (input && input.url) || String(input);
    var url = new URL(raw, location.href);
    if (url.origin === location.origin && /\/api\//.test(url.pathname) && url.pathname.indexOf("/static-api/") < 0) {
      return handle(url, init);
    }
    return realFetch(input, init);
  };
})();
