// 静态演示版入口：没有服务器的准入与存档接口，对局引擎在浏览器 Worker 里运行（execution=client），存档留在本机浏览器。
const url = new URL(location.href);
if (url.searchParams.get('execution') !== 'client') {
  url.searchParams.set('execution', 'client');
  history.replaceState(null, '', url);
}
await import('/demos/stronghold/play/js/independent/main.js');
