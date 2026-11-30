// ============================================================
// 戰鬥：回合制，每回合先幫每個隊員下指令，再依速度順序行動
// 規則：沒有閃避；每人每回合只動一次；敵人依嘲諷值選目標
// 傷害 = 攻擊力 × 倍率 × 100/(100+防禦) × (1−減傷) × 屬性倍率 × 爆擊
// ============================================================
const B = { on: false };
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- 隊員數值 ----------
function heroStats(m) {
  const d = HEROES[m.id], st = {};
  for (const k in d.base) st[k] = Math.round(d.base[k] + d.grow[k] * (m.lv - 1));
  return { ...st, dr: 0, crit: 0.05, critDmg: 1.5, taunt: 100 };
}
function newHero(id, lv = 1) {
  const m = { id, lv, exp: 0 }; const st = heroStats(m);
  m.hp = st.hp; m.mp = st.mp; return m;
}

// ---------- 開始戰鬥 ----------
function startBattle(list) {
  const B_ = B;
  B_.on = true; B_.over = false; B_.turn = 0; B_.popups = []; B_.msgText = ''; B_.target = null;
  B_.enemies = list.map((id, i) => {
    const d = ENEMIES[id];
    return { side: 'enemy', id, def: d, name: d.name, hp: d.hp, maxhp: d.hp, st: { ...d, dr: 0, crit: 0.05, critDmg: 1.5 },
      img: IMG['mon_' + d.img], fw: d.fw, fh: d.fh, alive: true, alpha: 1, ox: 0, pose: 'idle', flash: 0, shake: 0, phase: Math.random() * 2 };
  });
  // 同名的怪加上 A、B、C
  const cnt = {}; for (const e of B_.enemies) cnt[e.id] = (cnt[e.id] || 0) + 1;
  const seen = {}; for (const e of B_.enemies) if (cnt[e.id] > 1) e.name += 'ＡＢＣＤ'[seen[e.id] = (seen[e.id] || 0) + 1, seen[e.id] - 1];
  B_.party = S.party.map(m => ({ side: 'party', m, name: HEROES[m.id].name, get hp() { return m.hp; }, set hp(v) { m.hp = v; },
    st: heroStats(m), alive: m.hp > 0, alpha: 1, ox: 0, pose: m.hp > 0 ? 'idle' : 'ko', flash: 0, shake: 0, phase: 0, buffs: {} }));
  for (const p of B_.party) p.maxhp = p.st.hp;
  B_.bg = null;
  $('battle-ui').classList.remove('hidden');
  for (const id of ['hud-left', 'hud-right', 'btn-a']) $(id).classList.add('b-hide');
  renderParty();
  startMusic('battle');
  const names = [...new Set(B_.enemies.map(e => e.def.name))].join('、');
  msg(`${names}出現了！`);
  setTimeout(() => battleLoop(), 900);
}

function msg(t) { B.msgText = t; $('b-msg').textContent = t; }

// ---------- 主流程 ----------
async function battleLoop() {
  while (B.on) {
    B.turn++;
    // 1. 下指令
    const orders = [];
    const alive = B.party.filter(p => p.alive);
    for (let i = 0; i < alive.length; i++) {
      const p = alive[i];
      p.guard = false;
      const o = await chooseCommand(p);
      if (o === 'back') { if (i > 0) { orders.pop(); i -= 2; } else i--; continue; }
      orders.push(o);
      if (o.type === 'escape') break;
    }
    menu(null);
    // 2. 依速度排序（速度一樣的隨機）
    const acts = [...orders];
    for (const e of B.enemies) if (e.alive) acts.push({ actor: e, type: 'enemy' });
    const esc = acts.find(a => a.type === 'escape');
    if (esc) {
      if (await tryEscape(esc.actor)) return endBattle('escape');
      acts.splice(acts.indexOf(esc), 1);
    }
    for (const a of acts) { a.r = a.actor.st.spd + Math.random() * 0.9; if (a.type === 'guard') a.r += 1000; }
    acts.sort((a, b) => b.r - a.r);
    // 防禦在回合一開始就生效
    for (const a of acts) if (a.type === 'guard') a.actor.guard = true;
    // 3. 依序行動
    for (const a of acts) {
      if (!a.actor.alive) continue;
      await doAction(a);
      renderParty();
      if (B.enemies.every(e => !e.alive)) return endBattle('win');
      if (B.party.every(p => !p.alive)) return endBattle('lose');
    }
    // 回合結束：持續效果倒數
    for (const p of B.party) for (const k in p.buffs) if (--p.buffs[k].turns <= 0) delete p.buffs[k];
    renderParty();
  }
}

// ---------- 下指令的選單 ----------
function chooseCommand(p) {
  return new Promise(done => {
    B.active = p; renderParty();
    const sk = HEROES[p.m.id].skills.map(id => ({ id, ...SKILLS[id] }));
    const main = () => {
      msg(`${p.name}要做什麼？`);
      menu(p.name, [
        { label: '攻擊', pick: () => pickEnemy(t => done({ actor: p, type: 'attack', target: t }), main) },
        { label: '技能', pick: skills },
        { label: '防禦', hint: '這回合受到的傷害減少 50%', pick: () => done({ actor: p, type: 'guard' }) },
        { label: '道具', pick: items },
        { label: '逃跑', pick: () => done({ actor: p, type: 'escape' }) },
      ], () => done('back'));
    };
    const skills = () => {
      msg('選擇技能');
      menu('技能', sk.map(s => ({ label: s.name, sub: `MP ${s.mp}`, hint: s.desc, disabled: p.m.mp < s.mp,
        pick: () => s.target === 'enemy' ? pickEnemy(t => done({ actor: p, type: 'skill', skill: s, target: t }), skills)
          : done({ actor: p, type: 'skill', skill: s, target: p }) })), main);
    };
    const items = () => {
      const have = Object.entries(S.bag).filter(([, n]) => n > 0);
      msg(have.length ? '選擇道具' : '沒有道具');
      menu('道具', have.map(([id, n]) => ({ label: ITEMS[id].name, sub: `×${n}`, hint: ITEMS[id].desc,
        pick: () => pickAlly(t => done({ actor: p, type: 'item', item: id, target: t }), items) })), main);
    };
    main();
  });
}
function pickEnemy(ok, back) {
  const list = B.enemies.filter(e => e.alive);
  msg('選擇目標');
  B.pickFrom = list;
  menu('目標', list.map(e => ({ label: e.name, sub: `${Math.ceil(e.hp / e.maxhp * 100)}%`, focus: () => B.target = e,
    pick: () => { B.target = null; B.pickFrom = null; ok(e); } })), () => { B.target = null; B.pickFrom = null; back(); });
}
function pickAlly(ok, back) {
  const list = B.party;
  if (list.length === 1) return ok(list[0]);
  msg('對誰使用？');
  menu('對象', list.map(p => ({ label: p.name, sub: `${p.hp}/${p.maxhp}`, focus: () => B.target = p,
    pick: () => { B.target = null; ok(p); } })), () => { B.target = null; back(); });
}

// 通用選單：items = [{label, sub, hint, disabled, pick, focus}]
function menu(title, items, back) {
  const el = $('b-menu');
  B.menu = items ? { items, back, sel: Math.max(0, items.findIndex(i => !i.disabled)) } : null;
  el.innerHTML = '';
  if (!items) return;
  el.insertAdjacentHTML('beforeend', `<div class="b-title">${title}${back && !document.body.classList.contains('touch') ? '　<span class="dim">（Esc 返回）</span>' : ''}</div>`);
  items.forEach((it, i) => {
    const b = document.createElement('button'); b.className = 'b-item'; b.disabled = !!it.disabled;
    b.innerHTML = `<span>${it.label}</span><small>${it.sub || ''}</small>`;
    b.onclick = () => { if (!it.disabled) { B.menu.sel = i; menuSel(); it.pick(); } };
    b.onmouseenter = () => { if (!it.disabled) { B.menu.sel = i; menuSel(); } };
    el.appendChild(b);
  });
  if (!items.length) el.insertAdjacentHTML('beforeend', '<div class="b-hint">（什麼都沒有）</div>');
  if (back && document.body.classList.contains('touch')) {
    const b = document.createElement('button'); b.className = 'b-item'; b.innerHTML = '<span class="dim">← 返回</span>'; b.onclick = back; el.appendChild(b);
  }
  el.insertAdjacentHTML('beforeend', '<div class="b-hint" id="b-hint"></div>');
  menuSel();
}
function menuSel() {
  const m = B.menu; if (!m) return;
  [...$('b-menu').querySelectorAll('.b-item')].forEach((b, i) => b.classList.toggle('sel', i === m.sel));
  const it = m.items[m.sel]; $('b-hint').textContent = it && it.hint || '';
  if (it && it.focus) it.focus();
}
function battleKey(k) {
  if (B.waitKey) { if ([' ', 'Enter', 'z', 'e', 'Escape', 'x'].includes(k)) { const f = B.waitKey; B.waitKey = null; f(); } return; }
  const m = B.menu; if (!m) return;
  const n = m.items.length, step = d => { if (!n) return; let i = m.sel; do { i = (i + d + n) % n; } while (m.items[i].disabled && i !== m.sel); m.sel = i; menuSel(); };
  if (['ArrowUp', 'w', 'ArrowLeft', 'a'].includes(k)) step(-1);
  else if (['ArrowDown', 's', 'ArrowRight', 'd'].includes(k)) step(1);
  else if ([' ', 'Enter', 'z', 'e'].includes(k)) { const it = m.items[m.sel]; if (it && !it.disabled) it.pick(); }
  else if (['Escape', 'x', 'Backspace'].includes(k) && m.back) m.back();
}
// 點畫面上的敵人也能選
function battleTap(cx, cy) {
  if (B.waitKey) { const f = B.waitKey; B.waitKey = null; f(); return; }
  if (!B.pickFrom || !B.menu) return;
  const x = cx * (window.devicePixelRatio || 1) / B.scale, y = cy * (window.devicePixelRatio || 1) / B.scale;
  for (const e of B.pickFrom) if (Math.abs(x - e.x) < e.fw / 2 + 6 && y > e.y - e.fh - 6 && y < e.y + 6) {
    const i = B.menu.items.findIndex(it => it.label === e.name);
    if (i >= 0) { B.menu.sel = i; menuSel(); B.menu.items[i].pick(); }
    return;
  }
}
function waitConfirm() { return new Promise(r => B.waitKey = r); }

// ---------- 行動 ----------
function calcDamage(a, t, power, kind = 'phys', elem = null) {
  const atk = kind === 'phys' ? a.st.atk : a.st.matk, def = kind === 'phys' ? t.st.def : t.st.mdef;
  let dr = t.st.dr || 0;
  if (t.guard) dr += 0.5;
  dr = Math.min(0.75, dr);                       // 減傷上限 75%
  const el = elem && t.st.elem && t.st.elem[elem] || 1;
  const crit = Math.random() < a.st.crit;
  let d = atk * power * 100 / (100 + def) * (1 - dr) * el * (crit ? a.st.critDmg : 1);
  d *= 0.92 + Math.random() * 0.16;              // 一點點浮動
  return { dmg: Math.max(1, Math.round(d)), crit, el };
}
function tauntOf(p) { return p.st.taunt * (p.buffs.provoke ? 3 : 1) * (p.guard ? 0.8 : 1); }
function pickTarget() {
  // 依嘲諷值加權抽選
  const list = B.party.filter(p => p.alive), sum = list.reduce((s, p) => s + tauntOf(p), 0);
  let r = Math.random() * sum;
  for (const p of list) if ((r -= tauntOf(p)) <= 0) return p;
  return list[list.length - 1];
}
function popup(x, y, text, color = '#fff', size = 1) { B.popups.push({ x, y, text, color, size, t: 0 }); }

async function strike(a, t, power, kind, label) {
  const dir = a.side === 'party' ? -1 : 1;
  if (label) msg(`${a.name}的${label}！`); else msg(`${a.name}的攻擊！`);
  // 往前衝
  for (let i = 1; i <= 5; i++) { a.ox = dir * i * 5; await wait(22); }
  a.pose = 'attack';
  if (a.side === 'party') { for (const f of [0, 1, 2]) { a.af = f; await wait(f === 2 ? 60 : 85); } }
  else await wait(140);
  const r = calcDamage(a, t, power, kind);
  t.hp = Math.max(0, t.hp - r.dmg);
  t.flash = 1; t.shake = 1; if (t.alive) t.pose = 'hurt';
  popup(t.x, t.y - (t.fh || 48) * 0.7, String(r.dmg), r.crit ? '#ffd75a' : '#fff', r.crit ? 1.5 : 1);
  if (r.crit) popup(t.x, t.y - (t.fh || 48) - 6, '爆擊！', '#ffd75a', 0.8);
  if (r.el > 1) popup(t.x, t.y - (t.fh || 48) - 18, '弱點！', '#ff9a6a', 0.8);
  renderParty();
  if (a.side === 'party') { a.af = 3; await wait(120); } else await wait(160);
  for (let i = 4; i >= 0; i--) { a.ox = dir * i * 5; await wait(22); }
  a.pose = 'idle';
  await wait(260);
  if (t.hp <= 0) await knockOut(t);
  else t.pose = t.guard ? 'guard' : 'idle';
}
async function knockOut(t) {
  t.alive = false;
  if (t.side === 'enemy') {
    msg(`打倒了${t.name}！`);
    for (let i = 0; i < 10; i++) { t.alpha = 1 - i / 10; t.flash = i % 2; await wait(45); }
    t.alpha = 0;
  } else {
    t.pose = 'ko'; msg(`${t.name}倒下了……`); await wait(600);
  }
  await wait(250);
}

async function doAction(a) {
  const p = a.actor;
  if (a.type === 'enemy') {
    const t = pickTarget();
    const moves = p.def.moves, sum = moves.reduce((s, m) => s + m.w, 0);
    let r = Math.random() * sum, mv = moves[0];
    for (const m of moves) if ((r -= m.w) <= 0) { mv = m; break; }
    return strike(p, t, mv.power, 'phys', mv.name);
  }
  if (a.type === 'guard') { p.pose = 'guard'; msg(`${p.name}擺出防禦姿勢。`); await wait(550); return; }
  if (a.type === 'attack' || a.type === 'skill' && a.skill.type === 'phys') {
    let t = a.target;
    if (!t.alive) t = B.enemies.find(e => e.alive);
    if (a.type === 'skill') { p.m.mp -= a.skill.mp; renderParty(); }
    return strike(p, t, a.type === 'skill' ? a.skill.power : 1, 'phys', a.type === 'skill' ? a.skill.name : null);
  }
  if (a.type === 'skill' && a.skill.type === 'taunt') {
    p.m.mp -= a.skill.mp; p.buffs.provoke = { turns: 3 };
    msg(`${p.name}使出挑釁！敵人的目光集中過來了。`);
    p.flash = 1; popup(p.x, p.y - 56, '嘲諷↑', '#ff9a6a', 0.9);
    renderParty(); await wait(800); return;
  }
  if (a.type === 'item') {
    const it = ITEMS[a.item], t = a.target;
    if (!S.bag[a.item]) { msg('道具用完了。'); await wait(500); return; }
    S.bag[a.item]--;
    const before = t.hp; t.hp = Math.min(t.maxhp, t.hp + it.heal);
    msg(`${p.name}使用了${it.name}。`);
    popup(t.x, t.y - 50, '+' + (t.hp - before), '#7fe07a');
    renderParty(); await wait(800); return;
  }
}
async function tryEscape(p) {
  const es = B.enemies.filter(e => e.alive), avg = es.reduce((s, e) => s + e.st.spd, 0) / es.length;
  const chance = Math.max(0.25, Math.min(0.95, 0.55 + (p.st.spd - avg) * 0.05 + (B.turn - 1) * 0.1));
  msg(`${p.name}想要逃跑……`); await wait(700);
  if (Math.random() < chance) {
    msg('成功逃走了！');
    for (const q of B.party) q.pose = 'idle';
    for (let i = 1; i <= 12; i++) { for (const q of B.party) if (q.alive) q.ox = i * 6; await wait(30); }
    await wait(300);
    return true;
  }
  msg('逃不掉！'); await wait(700); return false;
}

// ---------- 戰鬥結束 ----------
async function endBattle(result) {
  menu(null); B.active = null; renderParty();
  if (result === 'win') {
    const exp = B.enemies.reduce((s, e) => s + e.def.exp, 0), gold = B.enemies.reduce((s, e) => s + e.def.gold, 0);
    for (const p of B.party) if (p.alive) p.pose = 'win';
    S.gold += gold;
    msg(`勝利！獲得 ${exp} 經驗值、${gold} 金幣。`);
    await wait(500); await waitConfirm();
    for (const p of B.party) {
      if (!p.alive) continue;
      const m = p.m; m.exp += exp;
      while (m.exp >= expToNext(m.lv)) {
        const old = heroStats(m); m.exp -= expToNext(m.lv); m.lv++;
        const nw = heroStats(m);
        m.hp += nw.hp - old.hp; m.mp += nw.mp - old.mp; p.st = nw; p.maxhp = nw.hp;
        popup(p.x, p.y - 60, 'LEVEL UP!', '#ffd75a', 1);
        msg(`${p.name}升到 ${m.lv} 級了！ HP+${nw.hp - old.hp} 物攻+${nw.atk - old.atk} 物防+${nw.def - old.def} 速度+${nw.spd - old.spd}`);
        renderParty(); await wait(400); await waitConfirm();
      }
    }
    // 偶爾掉藥草
    if (Math.random() < 0.25) { S.bag.herb = (S.bag.herb || 0) + 1; msg('撿到了一株藥草。'); await wait(300); await waitConfirm(); }
  }
  if (result === 'lose') {
    msg('艾倫一行人全滅了……'); await wait(900); await waitConfirm();
  }
  B.on = false; B.menu = null; B.pickFrom = null;
  $('battle-ui').classList.add('hidden'); msg('');
  for (const id of ['hud-left', 'hud-right', 'btn-a']) $(id).classList.remove('b-hide');
  battleFinished(result);
}

// ---------- 右下：隊伍狀態 ----------
function renderParty() {
  if (!B.party) return;
  $('b-party').innerHTML = B.party.map(p => {
    const m = p.m, st = heroStats(m), hpPct = p.hp / p.maxhp * 100, mpPct = m.mp / st.mp * 100;
    const buffs = Object.keys(p.buffs).map(k => k === 'provoke' ? '挑釁' : k).concat(p.guard ? ['防禦'] : []).join(' ');
    return `<div class="pm ${B.active === p ? 'active' : ''} ${p.alive ? '' : 'ko'}">
      <div class="pm-name"><span>${p.name}${p.alive ? '' : '（瀕死）'}</span><small>${buffs}　Lv${m.lv} ${HEROES[m.id].job}</small></div>
      <div class="bar hp ${hpPct < 30 ? 'low' : ''}"><i style="width:${hpPct}%"></i><span>HP ${p.hp} / ${p.maxhp}</span></div>
      <div class="bar mp"><i style="width:${mpPct}%"></i><span>MP ${m.mp} / ${st.mp}</span></div>
    </div>`;
  }).join('');
}

// ---------- 畫面 ----------
function battleBackground(w, h, horizon) {
  // 用地圖的接邊系統畫一片草地，中間一塊泥土空地
  const cols = Math.ceil(w / T) + 1, rows = Math.ceil(h / T) + 1;
  const gy = Math.floor(horizon / T);
  const mini = { w: cols, h: rows, wide: [[1, gy + 1, cols - 2, rows - 2]], path: [], pond: [-9, -9, -9, -9] };
  const g = bakeGround(mini, B.tiles || (B.tiles = buildTileset(IMG)));
  const [c, x] = makeCanvas(w, h);
  x.drawImage(g.canvas, 0, 0);
  // 天空
  const sky = x.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#6fb4e8'); sky.addColorStop(1, '#cfe9f2');
  x.fillStyle = sky; x.fillRect(0, 0, w, horizon);
  // 遠山
  x.fillStyle = '#8fb3c9';
  x.beginPath(); x.moveTo(0, horizon);
  for (let i = 0; i <= w; i += 4) x.lineTo(i, horizon - 18 - Math.round(Math.sin(i / 37) * 10 + Math.sin(i / 13) * 4));
  x.lineTo(w, horizon); x.fill();
  // 一排樹當森林邊緣
  const trees = ['pine', 'oak', 'pine', 'cherry', 'pine', 'oak'];
  for (let i = 0, tx = -10; tx < w + 40; i++, tx += 50 + (i * 7) % 17) {
    const im = IMG[trees[i % trees.length]];
    x.drawImage(im, Math.round(tx - im.width / 2), Math.round(horizon + 10 + (i % 2) * 6 - im.height));
  }
  return c;
}
function battleSprite(a) {
  if (a.side === 'enemy') {
    let f = Math.floor((performance.now() / 1000 + a.phase) / 0.5) % 2;
    if (a.pose === 'attack') f = 2; if (a.pose === 'hurt') f = 3;
    return [a.img, f * a.fw, 0, a.fw, a.fh];
  }
  const im = IMG[HEROES[a.m.id].sheet];
  let r = 0, c = Math.floor(performance.now() / 220) % 4;
  if (a.pose === 'attack') { r = 1; c = a.af || 0; }
  else if (a.pose === 'hurt') { r = 2; c = 0; }
  else if (a.pose === 'guard') { r = 2; c = 1; }
  else if (a.pose === 'win') { r = 2; c = 2; }
  else if (a.pose === 'ko') { r = 2; c = 3; }
  else if (a.hp / a.maxhp < 0.25) { r = 2; c = 3; }   // 快死了：單膝跪地
  return [im, c * 64, r * 64, 64, 64];
}
function renderBattle(dt) {
  // 放大倍率：下方選單以外，至少留 150 像素高的戰場
  const dpr = window.devicePixelRatio || 1;
  B.scale = Math.max(1, Math.floor((cv.height - 158 * dpr) / 150));
  const sc = B.scale, w = cv.width / sc, h = cv.height / sc;
  const uiTop = h - (158 * dpr) / sc, horizon = Math.round(Math.min(h * 0.3, uiTop - 120));
  if (!B.bg || B.bg.width !== Math.ceil(w) || B.bg.height !== Math.ceil(h)) B.bg = battleBackground(Math.ceil(w), Math.ceil(h), horizon);
  ctx.setTransform(sc, 0, 0, sc, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(B.bg, 0, 0);
  // 站位
  const gT = horizon + 30, gB = Math.max(gT + 40, uiTop - 6), mid = w / 2;
  const slots = [[0.36, 0.3], [0.16, 0.6], [0.4, 0.95], [-0.02, 0.2]];
  B.enemies.forEach((e, i) => { const [sx, sy] = slots[i]; e.x = Math.round(mid - 70 - (0.34 - sx) * 260 - Math.max(0, w - 520) * 0.12); e.y = Math.round(gT + (gB - gT) * sy); });
  B.party.forEach((p, i) => { p.x = Math.round(mid + 80 + i * 14 + Math.max(0, w - 520) * 0.12); p.y = Math.round(gT + (gB - gT) * (0.5 + (i - (B.party.length - 1) / 2) * 0.28)); p.fh = 46; p.fw = 30; });
  // 依 y 排序畫
  const all = [...B.enemies, ...B.party].sort((a, b) => a.y - b.y);
  for (const a of all) {
    if (a.alpha <= 0) continue;
    const [im, sx, sy, sw, sh] = battleSprite(a);
    const shake = a.shake > 0 ? Math.round(Math.sin(a.shake * 40) * 3) : 0;
    const x = Math.round(a.x - sw / 2 + a.ox + shake), y = Math.round(a.y - sh + (a.side === 'party' ? 4 : 2));
    ctx.globalAlpha = a.alpha * 0.3; ctx.fillStyle = '#203010';
    ctx.beginPath(); ctx.ellipse(a.x + a.ox, a.y, a.side === 'party' ? 13 : sw * 0.32, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a.alpha;
    ctx.drawImage(im, sx, sy, sw, sh, x, y, sw, sh);
    if (a.flash > 0) {   // 被打中時閃白
      const [fc, fg] = B.flashC || (B.flashC = makeCanvas(96, 96));
      fg.clearRect(0, 0, 96, 96); fg.globalCompositeOperation = 'source-over'; fg.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
      fg.globalCompositeOperation = 'source-in'; fg.fillStyle = '#fff'; fg.fillRect(0, 0, 96, 96);
      ctx.globalAlpha = a.alpha * Math.min(1, a.flash) * 0.85; ctx.drawImage(fc, 0, 0, sw, sh, x, y, sw, sh);
    }
    ctx.globalAlpha = 1;
    a.flash = Math.max(0, a.flash - dt * 4); a.shake = Math.max(0, a.shake - dt * 3);
  }
  // 晚上變暗
  const [night] = lightLevel(hourNow());
  if (night > 0) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${255 - night * 150},${255 - night * 135},${255 - night * 80})`; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over'; }
  // 選目標的游標
  const tg = B.target;
  if (tg && tg.alive) {
    const b = Math.sin(performance.now() / 150) * 2, cx = tg.x, cy = tg.y - (tg.fh || 46) - 8 + b;
    ctx.fillStyle = '#1b1424'; ctx.beginPath(); ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 7, cy - 7); ctx.lineTo(cx, cy + 2); ctx.fill();
    ctx.fillStyle = '#ffd75a'; ctx.beginPath(); ctx.moveTo(cx - 5, cy - 6); ctx.lineTo(cx + 5, cy - 6); ctx.lineTo(cx, cy); ctx.fill();
  }
  // 傷害數字
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const p of B.popups) {
    p.t += dt;
    const rise = Math.min(1, p.t / 0.25), y = p.y - rise * 12 - p.t * 6;
    ctx.globalAlpha = Math.max(0, Math.min(1, (1.3 - p.t) / 0.3));
    ctx.font = `bold ${Math.round(14 * p.size)}px sans-serif`;
    ctx.lineWidth = 3; ctx.strokeStyle = '#1b1424'; ctx.strokeText(p.text, p.x, y);
    ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, y);
  }
  ctx.globalAlpha = 1;
  B.popups = B.popups.filter(p => p.t < 1.3);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
