import { t } from '/demos/stronghold/play/shared/i18n.js';
// 卫戍协议：工坊 HTTP client (server/modes/independent/http.js). Paths are relative to the page, so the same build
// works on the local server (/independent.html) and behind the Workshop gateway (/stronghold/independent.html).
// The display catalog is fetched once; actions ask for the state only (`catalog: false`).

const base = () => new URL('independent/api/', globalThis.location.href);

async function call(path, init = {}) {
  let response;
  try {
    response = await fetch(new URL(path, base()), { credentials: 'same-origin', ...init, headers: { 'content-type': 'application/json', ...(init.headers || {}) } });
  } catch {
    return { ok: false, status: 0, error: { code: 'NETWORK', message: t('连接中断，请检查网络后重试') } };
  }
  let body = null;
  try { body = await response.json(); } catch { /* an empty or non-JSON answer */ }
  if (!body) return { ok: false, status: response.status, error: { code: 'BAD_RESPONSE', message: t('服务器没有返回有效内容') } };
  return { ...body, status: response.status };
}

const serverApi = {
  catalog: () => call('catalog'),
  create: ({ seed, difficulty, roundLimit }) => call('sessions', { method: 'POST', body: JSON.stringify({ seed, difficulty, roundLimit }) }),
  load: (id) => call(`sessions/${encodeURIComponent(id)}?catalog=0`),
  act: (id, expectedRevision, action) => call(`sessions/${encodeURIComponent(id)}/actions`, { method: 'POST', body: JSON.stringify({ expectedRevision, action, catalog: false }) }),
  async replay(id, round) {
    try {
      const response = await fetch(new URL(`sessions/${encodeURIComponent(id)}/replays/${round}`, base()));
      return response.ok ? await response.json() : null;
    } catch { return null; }
  },
};

let worker;
let workerReady;
let nextRequest = 0;
const pending = new Map();
const rawStates = new Map();

function resetWorker(error = t('本地引擎启动失败')) {
  const current = worker;
  worker = null;
  workerReady = null;
  current?.terminate();
  for (const item of pending.values()) {
    clearTimeout(item.timer);
    item.resolve({ ok: false, error: { code: 'WORKER', message: error } });
  }
  pending.clear();
}

function getWorker() {
  if (worker) return workerReady;
  const instance = new Worker(new URL('/demos/stronghold/play/js/independent/client-worker.js', globalThis.location.href), { type: 'module', name: 'independent-session-engine' });
  worker = instance;
  workerReady = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { resetWorker(t('本地引擎启动超时')); reject(new Error('本地引擎启动超时')); }, 30000);
    instance.addEventListener('message', ({ data }) => {
      if (data?.type === 'ready') { clearTimeout(timer); resolve(instance); return; }
      const item = pending.get(data?.requestId);
      if (!item) return;
      pending.delete(data.requestId);
      clearTimeout(item.timer);
      item.resolve(data);
    });
    instance.addEventListener('error', (event) => {
      clearTimeout(timer);
      resetWorker(event.message || t('本地引擎启动失败'));
      reject(new Error(event.message || '本地引擎启动失败'));
    });
  });
  return workerReady;
}

async function engine(op, args) {
  try {
    const instance = await getWorker();
    return await new Promise((resolve) => {
      const requestId = ++nextRequest;
      const timer = setTimeout(() => { pending.delete(requestId); resetWorker(t('本地引擎操作超时')); resolve({ ok: false, error: { code: 'WORKER', message: t('本地引擎操作超时') } }); }, 120000);
      pending.set(requestId, { resolve, timer });
      try { instance.postMessage({ requestId, op, args }); }
      catch (error) { pending.delete(requestId); clearTimeout(timer); resolve({ ok: false, error: { code: 'WORKER', message: error?.message || t('本地引擎无法接收操作') } }); }
    });
  } catch (error) {
    return { ok: false, error: { code: 'WORKER', message: error?.message || t('本地引擎启动失败') } };
  }
}

async function restore(rawState) {
  return engine('restore', { rawState });
}

const serverError = (response, fallback = t('存档没有保存')) => response?.error || { code: 'BAD_RESPONSE', message: fallback };
function topLevelChanges(current, next) {
  const changes = {};
  for (const [key, value] of Object.entries(next)) {
    const before = Object.hasOwn(current, key) ? JSON.stringify(current[key]) : undefined;
    if (before !== JSON.stringify(value)) changes[key] = value;
  }
  return changes;
}
// 静态演示版：存档不经服务器，保存在本机浏览器（localStorage，留最近 3 局；存不下时只留在本页内存）。
const LOCAL_KEY = 'sp-static:sessions';
const memorySaves = new Map();
function readSaves() {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}') || {}; } catch { return {}; }
}
function writeSave(id, rawState) {
  memorySaves.set(id, rawState);
  try {
    const saves = readSaves();
    delete saves[id];
    saves[id] = { at: Date.now(), rawState };
    const ids = Object.keys(saves).sort((a, b) => (saves[b].at || 0) - (saves[a].at || 0));
    for (const old of ids.slice(3)) delete saves[old];
    localStorage.setItem(LOCAL_KEY, JSON.stringify(saves));
  } catch { /* quota or private mode: the in-page copy stays */ }
}
function readSave(id) {
  return memorySaves.get(id) || readSaves()[id]?.rawState || null;
}
const clientApi = {
  async catalog() {
    const result = await engine('catalog');
    return result.ok ? { ok: true, catalog: result.catalog } : { ...result, status: 503 };
  },
  async create(options) {
    const created = await engine('create', options);
    if (!created.ok) return { ...created, status: 422 };
    const saved = { ok: true, status: 201, id: `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` };
    writeSave(saved.id, created.rawState);
    rawStates.set(saved.id, created.rawState);
    return { ok: true, status: saved.status || 201, id: saved.id, state: created.state };
  },
  async load(id) {
    const rawState = readSave(id);
    if (!rawState) return { ok: false, status: 404, error: { code: 'NOT_FOUND', message: t('这一局不存在或已过期') } };
    const saved = { ok: true, status: 200, rawState };
    const loaded = await restore(saved.rawState);
    if (!loaded.ok) return { ...loaded, status: 422 };
    rawStates.set(id, loaded.rawState);
    return { ok: true, status: saved.status, id, state: loaded.state };
  },
  async act(id, expectedRevision, action) {
    let current = rawStates.get(id);
    if (!current) {
      const loaded = await this.load(id);
      if (!loaded.ok) return loaded;
      current = rawStates.get(id);
    }
    if (expectedRevision !== current.revision) return { ok: false, status: 409, state: (await restore(current)).state, error: { code: 'REVISION', message: t('对局已更新，请重试当前操作') } };
    const changed = await engine('act', { rawState: current, action });
    if (!changed.ok) return { ...changed, status: 422 };
    const saved = { ok: true, status: 200 };
    writeSave(id, changed.rawState);
    rawStates.set(id, changed.rawState);
    if (changed.replay) {
      const { saveClientReplay } = await import('/demos/stronghold/play/js/independent/client-replays.js');
      await saveClientReplay(id, changed.replay);
    }
    return { ok: true, status: saved.status, state: changed.state, events: changed.events };
  },
  async replay(id, round) {
    const { loadClientReplay } = await import('/demos/stronghold/play/js/independent/client-replays.js');
    return loadClientReplay(id, round);
  },
};

// 静态演示版只有浏览器内引擎
export const executionMode = 'client';
export const api = clientApi;
