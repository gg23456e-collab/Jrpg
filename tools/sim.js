// 戰鬥模擬：用真正的戰鬥程式自動打，比較點法和數值（設計見 DESIGN「模擬工具」）
//
//   node tools/sim.js <情境名字> [選項]          情境在 tools/sim/scenarios.js
//   node tools/sim.js --json '{...情境...}' [選項]   臨時的情境（格式同上）
//   node tools/sim.js --list                       列出存起來的情境
//
// 選項：
//   --n 50          每格跑幾組（預設 50）
//   --seed 12345    指定種子（不寫就隨機抽一個，印在結果最上面）
//   --vs last       和這個情境上一次的結果對照（或給 .json 路徑）；沒寫 --seed 時沿用那次的種子
//   --workers 4     同時開幾個瀏覽器（預設 4）
//   --slow          照真實時間跑（驗證用，很慢）
//   --verify        驗證：同一個種子，加速版 vs 慢速版，每一場要完全一致（預設用「驗證」情境、每格 1 組）
//   --check         快速自我檢查：驗證的前 3 種組合
//   --no-save       不存檔
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'concept', 'sim');
const SCENARIOS = require('./sim/scenarios.js');

// ---------- 參數 ----------
const argv = process.argv.slice(2), opt = { n: 50, workers: 4 }, pos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) { const k = a.slice(2); if (['slow', 'verify', 'check', 'list', 'no-save'].includes(k)) opt[k] = true; else opt[k] = argv[++i]; }
  else pos.push(a);
}
if (opt.list) { for (const [k, v] of Object.entries(SCENARIOS)) console.log(`${k}　${v.desc || ''}`); process.exit(0); }
let scName = pos[0] || ((opt.verify || opt.check) ? '驗證' : null), SC = opt.json ? JSON.parse(opt.json) : SCENARIOS[scName];
if (opt.json) scName = SC.name || '自訂';
if (!SC) { console.error('找不到情境：' + scName + '（用 --list 看有哪些）'); process.exit(1); }
if (opt.check) SC = { ...SC, sections: SC.sections.slice(0, 3) };
const groups = argv.includes('--n') ? +opt.n : (opt.verify || opt.check) ? 1 : 50;

// --vs：找上一次的結果
let VS = null;
if (opt.vs) {
  let f = opt.vs;
  if (f === 'last') {
    const safe = scName.replace(/[\\/:*?"<>|]/g, '_');
    const cands = fs.existsSync(OUT) ? fs.readdirSync(OUT).filter(x => x.endsWith('.json') && x.includes('-' + safe + '-')).sort() : [];
    f = cands.length ? path.join(OUT, cands[cands.length - 1]) : null;
    if (!f) { console.error('找不到「' + scName + '」上一次的結果'); process.exit(1); }
  }
  VS = JSON.parse(fs.readFileSync(f, 'utf8')); VS.file = path.basename(f);
}
const seed = opt.seed != null ? (+opt.seed >>> 0) : VS ? VS.seed : Math.floor(Math.random() * 1e9);

// ---------- 小型網頁伺服器（不用另外開） ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

// ---------- 開一個瀏覽器、進遊戲 ----------
async function openWorker(port) {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', e => console.error('頁面錯誤：', e.message));
  await p.addInitScript({ path: path.join(__dirname, 'sim', 'clock.js') });
  await p.goto(`http://127.0.0.1:${port}/?hour=10`);
  await p.waitForSelector('#btn-start:not(.hidden)', { timeout: 60000 });
  await p.evaluate(() => { titleStart(); }); await p.waitForTimeout(300);
  await p.evaluate(() => S.choice.finish(1)); await p.waitForTimeout(1500);
  for (let i = 0; i < 10; i++) if (await p.evaluate(() => !!S.dialog)) { await p.evaluate(() => advanceDialog()); await p.waitForTimeout(100); }
  await p.addScriptTag({ path: path.join(__dirname, 'sim', 'harness.js') });
  return { b, p };
}

// ---------- 分工跑 ----------
async function runAll(sc, mode, nGroups, workers, trace = false) {
  const tasks = [];
  for (let k = 0; k < nGroups; k++) sc.sections.forEach((sec, s) => sc.rows.forEach((row, r) => tasks.push({ s, r, k })));
  const port = server.address().port, W = Math.max(1, Math.min(workers, tasks.length));
  const ws = await Promise.all(Array.from({ length: W }, () => openWorker(port)));
  const res = {}; let done = 0, next = 0, lastPct = -1; const t0 = Date.now();
  await Promise.all(ws.map(async w => {
    while (next < tasks.length) {
      const t = tasks[next++];
      const sec = { fights: sc.fights, ...sc.sections[t.s] };
      // 看門狗：一組超過時間還沒跑完＝卡住了，印出當時的戰鬥狀態再停（不然只會安靜地停在某個百分比）
      const run = w.p.evaluate(a => SIMH.runGroup(a), { seed, sec: t.s, k: t.k, sc: { ...sec, focus: sc.focus }, row: sc.rows[t.r], mode, trace });
      let dog; const hang = new Promise(r => dog = setTimeout(() => r('HANG'), mode === 'real' ? 600000 : 60000));
      const out = await Promise.race([run, hang]); clearTimeout(dog);
      if (out === 'HANG') {
        const st = await w.p.evaluate(() => JSON.stringify({ on: B.on, turn: B.turn, msg: B.msgText, choice: !!S.choice, waitKey: !!B.waitKey,
          party: B.party.map(u => ({ id: u.m.id, hp: u.hp, alive: u.alive, sts: Object.keys(u.sts || {}) })),
          enemies: B.enemies.map(u => ({ id: u.id, hp: u.hp, alive: u.alive, charging: u.charging && u.charging.name, hidden: u.hidden, sts: Object.keys(u.sts || {}) })) })).catch(e => String(e));
        console.error(`\n⚠️ 卡住了：段 ${t.s}「${sc.sections[t.s].name}」、點法「${sc.rows[t.r].name}」、第 ${t.k} 組（種子 ${seed}）\n${st}`);
        process.exit(3);
      }
      res[`${t.s}|${t.r}|${t.k}`] = out;
      const pct = Math.floor(++done / tasks.length * 20) * 5;
      if (pct !== lastPct) { lastPct = pct; process.stderr.write(`\r進度 ${pct}%（${done}/${tasks.length} 組，${Math.round((Date.now() - t0) / 1000)} 秒）`); }
    }
  }));
  process.stderr.write('\n');
  await Promise.all(ws.map(w => w.b.close()));
  return res;
}

// ---------- 統計 ----------
const Z = 1.96;
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const ci = a => a.length ? Z * sd(a) / Math.sqrt(a.length) : 0;
// 比例（過關率）：Wilson 區間的半寬
const ciP = (x, n) => { if (!n) return 0; const p = x / n, d = 1 + Z * Z / n; return Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d; };

// 每一格：把 N 組整理成「每組一個數字」的陣列（對照時一組對一組）
function cellOf(sc, res, s, r, n) {
  const gs = Array.from({ length: n }, (_, k) => res[`${s}|${r}|${k}`]);
  if (sc.sections[s].dummy) {
    const focus = sc.rows[r].hero || sc.focus, f = k => k.startsWith(focus + '|');
    // 每回合傷害＝全部（冷卻中、MP 不夠時用普攻補）；這招的傷害＝扣掉普攻（含它造成的灼燒、中毒）
    const sum = (o, ok) => Object.entries(o).filter(([k]) => ok(k)).reduce((s, [, v]) => s + v, 0);
    const per = gs.map(g => { const d = g.dummy, all = sum(d.dmg, f), sk = sum(d.dmg, k => f(k) && !k.endsWith('|attack')), mp = sum(d.mp, f), n = sum(d.uses, k => f(k) && !k.endsWith('|attack'));
      return { dpt: all / Math.max(1, d.turn), dpu: n ? sk / n : null, dpm: mp ? sk / mp : null, mpOut: d.mpOutTurn, uses: n }; });
    return { dummy: true, per: { dpt: per.map(x => x.dpt), dpu: per.map(x => x.dpu), dpm: per.map(x => x.dpm), mpOut: per.map(x => x.mpOut), uses: per.map(x => x.uses) } };
  }
  const focus = sc.focus;
  const per = {
    win: gs.map(g => g.ok ? 1 : 0),
    turns: gs.map(g => { const w = g.fights.filter(f => f.res === 'win'); return w.length ? mean(w.map(f => f.turns)) : null; }),
    hp: gs.map(g => g.hp), minHp: gs.map(g => g.minHp), mp: gs.map(g => g.mp),
    share: gs.map(g => { const all = Object.values(g.rec.dmg).reduce((s, v) => s + v, 0); const me = Object.entries(g.rec.dmg).filter(([k]) => k.startsWith(focus + '|')).reduce((s, [, v]) => s + v, 0); return all ? me / all : null; }),
    ko: gs.map(g => g.rec.ko / Math.max(1, g.fights.length)),
  };
  // 招式：每場用幾次、占 focus 傷害多少
  const uses = {}, dmg = {}, heal = {}; let fights = 0, myDmg = 0, absorb = 0, takenMe = 0, takenAll = 0;
  for (const g of gs) { fights += g.fights.length; absorb += g.rec.absorb || 0; for (const [k, v] of Object.entries(g.rec.taken || {})) { takenAll += v; if (k === focus) takenMe += v; } for (const [k, v] of Object.entries(g.rec.uses)) if (k.startsWith(focus + '|')) uses[k] = (uses[k] || 0) + v; for (const [k, v] of Object.entries(g.rec.dmg)) if (k.startsWith(focus + '|')) { dmg[k] = (dmg[k] || 0) + v; myDmg += v; } for (const [k, v] of Object.entries(g.rec.heal || {})) if (k.startsWith(focus + '|')) heal[k] = (heal[k] || 0) + v; }
  const skills = [...new Set([...Object.keys(uses), ...Object.keys(dmg)])].map(k => ({ id: k.split('|')[1], perFight: (uses[k] || 0) / Math.max(1, fights), share: myDmg ? (dmg[k] || 0) / myDmg : 0, heal: heal[k] ? heal[k] / Math.max(1, fights) : 0 })).sort((a, b) => (b.share + b.heal / 1e4) - (a.share + a.heal / 1e4));
  return { per, skills, taken: takenAll ? takenMe / takenAll : null, absorb: absorb / Math.max(1, fights), fails: gs.reduce((o, g) => { for (const f of g.fights) if (f.res !== 'win') o[f.res] = (o[f.res] || 0) + 1; return o; }, {}) };
}

const NAME = { smash: '重錘', crushArmor: '碎甲擊', sharpen: '磨刀', mightyHammer: '千鈞錘', shatter: '粉碎', forgeWeapon: '臨陣鍛造', intercept: '迎擊（刺）', spearWall: '槍林', impale: '貫穿', pierce: '突刺', guardAll: '堅守', immovable: '不動如山', attack: '普攻', '反擊／其他': '反擊／其他', '中毒（持續）': '中毒（持續）', '灼燒（持續）': '灼燒（持續）' };
const skName = id => NAME[id] || id;
// 數字＋誤差＋對照
function fmt(cur, prev, kind, paired) {
  const val = cur.filter(x => x != null);
  if (!val.length) return '-';
  const m = mean(val);
  let e = kind === 'p' ? ciP(val.reduce((s, x) => s + x, 0), val.length) : ci(val);
  const show = v => kind === 'p' || kind === '%' ? Math.round(v * 100) + '%' : (+v.toFixed(kind === 'n2' ? 2 : 1)).toString();
  const showE = v => kind === 'p' || kind === '%' ? Math.round(v * 100) : (+v.toFixed(kind === 'n2' ? 2 : 1)).toString();
  let s = `${show(m)} ±${showE(e)}`;
  if (prev) {
    const pv = prev.filter(x => x != null); if (!pv.length) return s + ' (上次 -)';
    const pm = mean(pv); let margin;
    if (paired && prev.length === cur.length) {
      const d = cur.map((x, i) => x != null && prev[i] != null ? x - prev[i] : null).filter(x => x != null);
      margin = d.length ? ci(d) : Infinity;   // 成對：看「每組的差」平均起來是不是明顯不是 0
    } else {
      const pe = kind === 'p' ? ciP(pv.reduce((a, x) => a + x, 0), pv.length) : ci(pv);
      margin = Math.sqrt(e * e + pe * pe);
    }
    const diff = m - pm, mark = Math.abs(diff) > margin && Math.abs(diff) > 1e-9 ? (diff > 0 ? '▲' : '▼') : '≈';
    s += ` ${mark}(${show(pm)})`;
  }
  return s;
}

function report(sc, res, n) {
  const lines = [], json = { scenario: scName, seed, n, date: new Date().toISOString(), cells: {} };
  const paired = VS && VS.seed === seed && VS.n === n;
  const focusName = { allen: '艾倫', lia: '莉雅', bro: '布羅', fei: '菲', guard: '洛克', smith: '葛倫' }[sc.focus] || sc.focus;
  lines.push(`# 模擬：${scName}${sc.desc ? '（' + sc.desc + '）' : ''}`);
  lines.push(`種子 ${seed}　每格 ${n} 組　${new Date().toISOString().slice(0, 10)}` + (VS ? `　對照：${VS.file}（${paired ? '同一個種子，一組對一組比' : '種子或組數不同，只比平均'}）` : ''));
  lines.push('數字後面的 ± 是誤差範圍（95%）；▲▼＝和上次的差距超出誤差，≈＝看不出差別，括號是上次的值');
  sc.sections.forEach((sec, s) => {
    lines.push('', '## ' + sec.name);
    const dummy = !!sec.dummy;
    lines.push(dummy ? '招式\t每回合傷害（含普攻補位）\t這招每次傷害\t這招每點MP傷害\t用了幾次\tMP用完（第幾回合）' : `點法\t三連戰過關\t每場回合\t剩HP\t最慘一組HP\t${focusName}剩MP\t${focusName}傷害占比\t每場倒下`);
    const extra = [];
    sc.rows.forEach((row, r) => {
      const key = sec.name + '｜' + row.name, c = cellOf(sc, res, s, r, n), pv = VS && VS.cells[key];
      json.cells[key] = c;
      if (dummy) {
        const mo = c.per.mpOut.filter(x => x != null);
        lines.push(`${skName(row.skill) || row.name}\t${fmt(c.per.dpt, pv && pv.per.dpt, 'n', paired)}\t${fmt(c.per.dpu, pv && pv.per.dpu, 'n', paired)}\t${fmt(c.per.dpm, pv && pv.per.dpm, 'n', paired)}\t${mean(c.per.uses).toFixed(1)}\t${mo.length ? (mo.length < c.per.mpOut.length ? '有時 ' : '') + mean(mo).toFixed(1) : '沒用完'}`);
        return;
      }
      const P = c.per, Q = pv && pv.per;
      lines.push([row.name, fmt(P.win, Q && Q.win, 'p', paired), fmt(P.turns, Q && Q.turns, 'n', paired), fmt(P.hp, Q && Q.hp, '%', paired),
        P.minHp.some(x => x != null) ? Math.round(Math.min(...P.minHp.filter(x => x != null)) * 100) + '%' : '-',
        fmt(P.mp, Q && Q.mp, '%', paired), fmt(P.share, Q && Q.share, '%', paired), fmt(P.ko, Q && Q.ko, 'n2', paired)].join('\t') + (Object.keys(c.fails).length ? '\t失敗：' + JSON.stringify(c.fails) : ''));
      extra.push(`　${row.name}：` + c.skills.map(x => /持續|反擊|intercept/.test(x.id) ? `${skName(x.id)} ${Math.round(x.share * 100)}%` : x.heal ? `${skName(x.id)} ${x.perFight.toFixed(1)}次/場 每場補 ${Math.round(x.heal)}` : `${skName(x.id)} ${x.perFight.toFixed(1)}次/場 ${Math.round(x.share * 100)}%`).join('｜') + (c.absorb ? `｜護盾每場擋下 ${Math.round(c.absorb)}` : '') + (sc.showTaken && c.taken != null ? `｜敵人的攻擊有 ${Math.round(c.taken * 100)}% 打在${focusName}身上` : ''));
    });
    if (extra.length) lines.push(`（${focusName}的招式：每場用幾次、占${focusName}傷害多少）`, ...extra);
  });
  return { text: lines.join('\n'), json };
}

// 招式名稱：從遊戲資料拿（在 node 這邊用簡單的對照表，沒有的就顯示 id）
async function loadNames(port) {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => typeof SKILLS !== 'undefined');
  const n = await p.evaluate(() => Object.fromEntries(Object.entries(SKILLS).map(([k, v]) => [k, v.name])));
  await b.close(); Object.assign(NAME, n);
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  await loadNames(server.address().port);
  const workers = +opt.workers || 4;
  if (opt.verify || opt.check) {
    console.log(`驗證：種子 ${seed}，${SC.sections.length} 種組合 × ${groups} 組，加速版 vs 慢速版`);
    const t1 = Date.now(); const fast = await runAll(SC, 'virt', groups, workers, true); const tf = (Date.now() - t1) / 1000;
    const t2 = Date.now(); const slow = await runAll(SC, 'real', groups, workers, true); const ts = (Date.now() - t2) / 1000;
    let bad = 0, total = 0;
    for (const k of Object.keys(fast)) {
      const [s] = k.split('|'), a = fast[k], b = slow[k];
      a.fights.forEach((f, i) => {
        total++; const g = b.fights[i];
        const same = g && f.res === g.res && f.turns === g.turns && f.foes === g.foes && f.hp.join() === g.hp.join() && f.trace === g.trace;
        if (!same) bad++;
        console.log(`${same ? '✅' : '❌'} ${SC.sections[s].name} 第${i + 1}場：怪物 ${f.foes}　加速 ${f.res}/${f.turns}回合/HP ${f.hp.join(',')}　慢速 ${g ? `${g.res}/${g.turns}回合/HP ${g.hp.join(',')}` : '（沒有）'}　傷害記錄 ${f.trace.split(',').length} 筆${same ? '一致' : (g && f.trace !== g.trace ? '不一致' : '')}`);
      });
    }
    console.log(`\n結果：${total - bad}/${total} 場完全一致　加速版 ${tf.toFixed(1)} 秒、慢速版 ${ts.toFixed(1)} 秒`);
    server.close(); process.exit(bad ? 1 : 0);
  }
  const t0 = Date.now();
  const res = await runAll(SC, opt.slow ? 'real' : 'virt', groups, workers);
  const { text, json } = report(SC, res, groups);
  const sec = ((Date.now() - t0) / 1000).toFixed(0);
  console.log(text + `\n\n（${sec} 秒）`);
  if (!opt['no-save']) {
    fs.mkdirSync(OUT, { recursive: true });
    const stamp = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', ''), safe = scName.replace(/[\\/:*?"<>|]/g, '_');
    const base = path.join(OUT, `${stamp.slice(0, 10)}-${safe}-${stamp.slice(11)}`);
    fs.writeFileSync(base + '.txt', text + '\n'); fs.writeFileSync(base + '.json', JSON.stringify(json));
    console.log('存檔：' + path.relative(ROOT, base) + '.txt / .json');
  }
  server.close();
})();
