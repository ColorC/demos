/* 陈默主页 · 可交互终端（xterm.js）：用 ls / cd / cat / open 浏览项目，Tab 补全，↑↓ 历史，项目名可点击 */
window.MochenTerm = function (host, api) {
  const css = (k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
  const theme = () => {
    const dark = document.documentElement.dataset.theme !== 'light';
    return { background: css('--code-bg'), foreground: css('--text'), cursor: css('--accent'), cursorAccent: css('--code-bg'), selectionBackground: dark ? 'rgba(94,234,212,.25)' : 'rgba(13,148,136,.2)',
      cyan: css('--accent'), brightCyan: css('--accent'), yellow: css('--amber'), brightYellow: css('--amber'), magenta: dark ? '#C084FC' : '#7C3AED', brightBlack: css('--text-muted'), green: dark ? '#4ADE80' : '#15803D', red: dark ? '#F87171' : '#B91C1C', white: css('--text') };
  };
  const term = new Terminal({ fontFamily: '"JetBrains Mono", ui-monospace, monospace', fontSize: innerWidth < 640 ? 12 : 13, lineHeight: 1.35, cursorBlink: true, cursorStyle: 'bar', theme: theme(), scrollback: 400, allowProposedApi: true });
  const fit = new FitAddon.FitAddon(); term.loadAddon(fit); term.open(host); fit.fit();
  new ResizeObserver(() => { try { fit.fit(); } catch {} }).observe(host);
  new MutationObserver(() => { term.options.theme = theme(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const C = { a: (s) => `\x1b[36m${s}\x1b[0m`, y: (s) => `\x1b[33m${s}\x1b[0m`, m: (s) => `\x1b[35m${s}\x1b[0m`, d: (s) => `\x1b[90m${s}\x1b[0m`, g: (s) => `\x1b[32m${s}\x1b[0m`, r: (s) => `\x1b[31m${s}\x1b[0m`, b: (s) => `\x1b[1m${s}\x1b[0m` };
  const P = api.projects; const slug = (p) => p.name.toLowerCase();
  const FS = {
    '~': ['about.md', 'contact.txt', 'projects/', 'lab/'],
    '~/projects': P.map((p) => slug(p) + '.md'),
    '~/lab': ['spring', 'keys', 'contrast', 'field'],
  };
  const FILES = {
    '~/about.md': () => [C.b('陈默 / Mo Chen'), '全栈与创意前端工程师，坐标深圳，6 年工程经验。', '白天做高并发 Web 应用架构与前端基础设施，', '业余用 Rust 和 WebAssembly 写渲染内核与小工具。'],
    '~/contact.txt': () => [`email   ${C.a('mo@chenmo.dev')}`, `github  ${C.a('github.com/mochen-dev')}`, C.d('输入 contact 复制邮箱')],
  };
  P.forEach((p) => { FILES[`~/projects/${slug(p)}.md`] = () => [C.b(`${p.name} · ${p.zh}`), p.desc, `${C.d('stack')}  ${p.stack.join(' · ')}`, `${C.d('stars')}  ${C.y('★ ' + p.stars)}`, C.d(`open ${slug(p)} 查看架构`)]; });

  let cwd = '~', line = '', hist = [], hi = 0, busy = false;
  const prompt = () => term.write(`\r\n${C.g('mo@chenmo')} ${C.a(cwd)} ${C.d('$')} `);
  const resolve = (arg = '') => {
    if (!arg || arg === '~') return '~';
    if (arg === '..') return cwd === '~' ? '~' : '~';
    let p = arg.replace(/\/$/, ''); if (!p.startsWith('~')) p = (cwd === '~' ? '~/' : cwd + '/') + p; return p.replace(/^~\/\.\.\/?/, '~/');
  };
  const out = (lines) => lines.forEach((l) => term.write('\r\n' + l));
  const findProj = (n) => P.find((p) => slug(p) === String(n || '').toLowerCase().replace(/\.md$/, '').replace(/^.*\//, ''));
  const SECTIONS = { about: '#about', projects: '#projects', lab: '#lab', experience: '#experience', contact: '#contact' };

  const CMDS = {
    help: () => out([
      `${C.a('ls')} [dir]       列出目录      ${C.a('cd')} <dir>     进入目录`,
      `${C.a('cat')} <file>     查看文件      ${C.a('open')} <name>  打开项目或章节`,
      `${C.a('whoami')}  ${C.a('skills')}  ${C.a('neofetch')}  ${C.a('contact')}  ${C.a('theme')}  ${C.a('field')} <1-6>  ${C.a('history')}  ${C.a('clear')}`,
      C.d('Tab 补全 · ↑↓ 历史 · 点击项目名直接打开'),
    ]),
    ls: (a) => { const d = resolve(a[0]); const l = FS[d]; if (!l) return out([C.r(`ls: ${a[0]}: 没有这个目录`)]); out([l.map((f) => (f.endsWith('/') ? C.a(f) : d === '~/projects' ? C.y(f) : f)).join('   ')]); },
    cd: (a) => { const d = resolve(a[0]); if (!FS[d]) return out([C.r(`cd: ${a[0]}: 没有这个目录`)]); cwd = d; },
    pwd: () => out([cwd.replace('~', '/home/mo')]),
    cat: (a) => { if (!a[0]) return out([C.r('cat: 需要文件名')]); const f = FILES[resolve(a[0])]; if (!f) return out([C.r(`cat: ${a[0]}: 没有这个文件`)]); out(f()); },
    open: (a) => {
      const p = findProj(a[0]); if (p) { out([C.d(`正在打开 ${p.name}…`)]); setTimeout(() => api.openProj(p.id), 250); return; }
      const s = SECTIONS[String(a[0] || '').replace(/\/$/, '')]; if (s) { api.go(s); return; }
      out([C.r(`open: ${a[0] || ''}: 找不到`), C.d('试试 ls projects')]);
    },
    whoami: () => out(['陈默 / Mo Chen — 全栈与创意前端工程师']),
    skills: () => out([`${C.d('lang     ')} TypeScript · Rust · Go · GLSL`, `${C.d('frontend ')} React · Vue · Canvas · WebGL2`, `${C.d('infra    ')} Node.js · Postgres · ClickHouse · Docker`]),
    neofetch: () => {
      const logo = ['  __  __    ', ' |  \\/  |   ', ' | |\\/| |   ', ' | |  | |   ', ' |_|  |_|   ', '            '];
      const info = [`${C.g('mo')}@${C.g('chenmo')}`, C.d('-------------'), `${C.a('role')}    fullstack / creative frontend`, `${C.a('base')}    Shenzhen, CN`, `${C.a('uptime')}  6 years`, `${C.a('repos')}   ${P.length} open source · ${C.y('★ 4.2k')}`];
      out(logo.map((l, i) => C.a(l) + (info[i] || '')));
    },
    contact: () => { api.copyEmail(); out([`${C.g('✓')} 已复制 mo@chenmo.dev`]); },
    theme: (a) => { const t = a[0] === 'light' || a[0] === 'dark' ? a[0] : null; api.toggleTheme(t); out([C.d(`theme → ${document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'}`)]); },
    field: (a) => { const v = parseFloat(a[0]); if (!(v >= 1 && v <= 6)) return out([C.r('field: 取值 1–6')]); api.field(v); out([C.d(`field.scale = ${v}`)]); },
    history: () => out(hist.map((h, i) => `${C.d(String(i + 1).padStart(3))}  ${h}`)),
    clear: () => { term.clear(); },
    date: () => out([new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })]),
    echo: (a) => out([a.join(' ')]),
  };
  const names = Object.keys(CMDS);

  function run(raw) {
    const v = raw.trim(); if (v) { hist.push(v); hi = hist.length; }
    const [cmd, ...args] = v.split(/\s+/);
    if (cmd) { const f = CMDS[cmd]; f ? f(args) : out([`${C.r('command not found:')} ${cmd}`, C.d('输入 help 查看命令')]); }
    if (cmd === 'clear') { term.write('\x1b[2J\x1b[H'); term.write(`${C.g('mo@chenmo')} ${C.a(cwd)} ${C.d('$')} `); return; }
    prompt();
  }
  const width = (s) => [...s].reduce((n, c) => n + (/[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(c) ? 2 : 1), 0);
  const setLine = (s) => { term.write('\b \b'.repeat(0)); term.write('\x1b[2K\r' + `${C.g('mo@chenmo')} ${C.a(cwd)} ${C.d('$')} ` + s); line = s; };
  function complete() {
    const parts = line.split(/\s+/);
    if (parts.length === 1) { const m = names.filter((n) => n.startsWith(parts[0])); if (m.length === 1) setLine(m[0] + ' '); else if (m.length) { out([m.join('   ')]); prompt(); term.write(line); } return; }
    const last = parts[parts.length - 1]; const dir = last.includes('/') ? resolve(last.slice(0, last.lastIndexOf('/'))) : cwd; const base = last.slice(last.lastIndexOf('/') + 1);
    let pool = (FS[dir] || []).slice(); if (parts[0] === 'open') pool = pool.concat(P.map(slug), Object.keys(SECTIONS));
    const m = [...new Set(pool)].filter((f) => f.startsWith(base));
    if (m.length === 1) setLine(parts.slice(0, -1).concat(last.slice(0, last.lastIndexOf('/') + 1) + m[0]).join(' '));
    else if (m.length) { out([m.join('   ')]); prompt(); term.write(line); }
  }
  term.onData((d) => {
    if (busy) return;
    if (d === '\r') { const v = line; line = ''; run(v); return; }
    if (d === '\x7f') { if (line) { const ch = [...line].pop(); line = [...line].slice(0, -1).join(''); term.write('\b \b'.repeat(width(ch))); } return; }
    if (d === '\t') { complete(); return; }
    if (d === '\x1b[A') { if (hi > 0) { hi--; setLine(hist[hi]); } return; }
    if (d === '\x1b[B') { if (hi < hist.length - 1) { hi++; setLine(hist[hi]); } else { hi = hist.length; setLine(''); } return; }
    if (d === '\x03') { line = ''; term.write('^C'); prompt(); return; }
    if (d === '\x0c') { term.clear(); return; }
    const clean = d.replace(/[\x00-\x1f]|\x1b\[[0-9;]*[A-Za-z]/g, ''); if (clean) { line += clean; term.write(clean); }
  });
  // 项目名可点击
  term.registerLinkProvider({ provideLinks(y, cb) {
    const l = term.buffer.active.getLine(y - 1); if (!l) return cb(undefined);
    const s = l.translateToString(true); const links = [];
    for (const p of P) { const re = new RegExp(`\\b${slug(p)}(\\.md)?\\b`, 'g'); let m; while ((m = re.exec(s))) { if (s.slice(0, m.index).match(/[^\x00-\x7f]/)) continue; links.push({ range: { start: { x: m.index + 1, y }, end: { x: m.index + m[0].length, y } }, text: m[0], activate: () => api.openProj(p.id) }); } }
    cb(links);
  } });
  // 自动演示：进入视口时敲一条 neofetch
  async function typeRun(cmd) {
    busy = true; for (const ch of cmd) { line += ch; term.write(ch); await new Promise((r) => setTimeout(r, api.reduce ? 0 : 55)); } busy = false;
    const v = line; line = ''; run(v);
  }
  term.write(`${C.d('Last login: ' + new Date().toDateString() + ' on ttys001')}`); prompt();
  return { term, typeRun, run: (c) => { if (busy) return; setLine(c); const v = line; line = ''; run(v); }, focus: () => term.focus() };
};
