// ============================================================
// 戰鬥：回合制，每回合先幫每個隊員下指令，再依速度順序行動
// 規則：沒有閃避；每人每回合只動一次；敵人依嘲諷值選目標
// 傷害 = 攻擊力 × 倍率 × 100/(100+防禦) × (1−減傷) × 屬性倍率 × 爆擊
// ============================================================
const B = { on: false };
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- 隊員數值 ----------
// 包含裝備；aff = 魔法親和度（0～100），魔法威力 ×0.8～×1.2
function heroStats(m) {
  const d = HEROES[m.id], st = {};
  for (const k in d.base) st[k] = Math.round(d.base[k] + d.grow[k] * (m.lv - 1));
  st.crit = d.crit || 0.05;
  addEquipStats(st, m);
  st.crit = Math.round(st.crit * 100) / 100;
  const aff = d.aff ?? 50;
  return { ...st, dr: 0, critDmg: 1.5, taunt: d.taunt || 100, aff, affMul: 0.8 + 0.4 * aff / 100 };
}
function newHero(id, lv = 1) {
  const m = { id, lv, exp: 0 }; const st = heroStats(m);
  m.hp = st.hp; m.mp = st.mp; return m;
}

// ---------- 開始戰鬥 ----------
function startBattle(list) {
  const B_ = B;
  B_.on = true; B_.over = false; B_.turn = 0; B_.popups = []; B_.parts = []; B_.projs = []; B_.bolts = []; B_.flashScreen = 0; B_.slashes = []; B_.quake = 0; B_.freeze = 0; B_.hurtFlash = 0; B_.msgText = ''; B_.target = null;
  B_.enemies = list.map((id, i) => {
    const d = ENEMIES[id];
    return { side: 'enemy', id, def: d, name: d.name, hp: d.hp, maxhp: d.hp, st: { ...d, dr: 0, crit: 0.05, critDmg: 1.5 },
      img: IMG['mon_' + d.img], fw: d.fw, fh: d.fh, alive: true, alpha: 1, ox: -260, oy: 0, pose: 'idle', flash: 0, shake: 0, phase: Math.random() * 2 };
  });
  // 同名的怪加上 A、B、C
  const cnt = {}; for (const e of B_.enemies) cnt[e.id] = (cnt[e.id] || 0) + 1;
  const seen = {}; for (const e of B_.enemies) if (cnt[e.id] > 1) e.name += 'ＡＢＣＤ'[seen[e.id] = (seen[e.id] || 0) + 1, seen[e.id] - 1];
  B_.party = S.party.map(m => ({ side: 'party', m, name: HEROES[m.id].name, get hp() { return m.hp; }, set hp(v) { m.hp = v; },
    st: heroStats(m), alive: m.hp > 0, alpha: 1, ox: 160, oy: 0, fw: 30, fh: 46, pose: m.hp > 0 ? 'idle' : 'ko', flash: 0, shake: 0, phase: 0, buffs: {} }));
  for (const p of B_.party) p.maxhp = p.st.hp;
  B_.bg = null;
  const bgs = (S.map.battleBgs || []).filter(n => IMG['bg_' + n]);
  B_.bgName = B_.forceBg || (bgs.length ? pick(bgs) : null); B_.forceBg = null;   // forceBg：測試用
  $('battle-ui').classList.remove('hidden');
  for (const id of ['hud-left', 'hud-right', 'btn-a', 'btn-menu']) $(id).classList.add('b-hide');
  renderParty();
  startMusic('battle', 0.25, 0);   // 戰鬥曲直接從前奏開始
  const names = [...new Set(B_.enemies.map(e => e.def.name))].join('、');
  msg(`${names}出現了！`);
  // 登場：怪物從左邊、隊伍從右邊滑進來
  (async () => {
    await tween(420, k => { for (const e of B_.enemies) e.ox = -260 * (1 - ease(k)); for (const p of B_.party) p.ox = 160 * (1 - ease(k)); });
    await wait(500); battleLoop();
  })();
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
          : s.target === 'ally' ? pickAlly(t => done({ actor: p, type: 'skill', skill: s, target: t }), skills)
          : done({ actor: p, type: 'skill', skill: s, target: s.target === 'self' ? p : null }) })), main);
    };
    const items = () => {
      const have = sortBag(S.bag.filter(s => typeOf(s) === 'use' || typeOf(s) === 'scroll'));
      msg(have.length ? '選擇道具' : '沒有道具');
      menu('道具', have.map(s => {
        const d = ITEMS[s.id], go = t => done({ actor: p, type: 'item', stack: s, target: t });
        const g = s.g ?? 1, label = g !== 1 ? `<span style="color:${GRADES[g].col}">${d.name}</span>` : d.name;
        return { label, sub: `×${s.n}`, hint: (g !== 1 ? `【${GRADES[g].name}】` : '') + d.desc,
          pick: () => d.target === 'enemy' ? pickEnemy(go, items) : d.target === 'all' ? go(null) : pickAlly(go, items) };
      }), main);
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
    b.onclick = () => { if (!it.disabled) { B.menu.sel = i; menuSel(); sfx('ok'); it.pick(); } };
    b.onmouseenter = () => { if (!it.disabled) { B.menu.sel = i; menuSel(); } };
    el.appendChild(b);
  });
  if (!items.length) el.insertAdjacentHTML('beforeend', '<div class="b-hint">（什麼都沒有）</div>');
  if (back && document.body.classList.contains('touch')) {
    const b = document.createElement('button'); b.className = 'b-item'; b.innerHTML = '<span class="dim">← 返回</span>'; b.onclick = () => { sfx('back'); back(); }; el.appendChild(b);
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
  const n = m.items.length, step = d => { if (!n) return; let i = m.sel; do { i = (i + d + n) % n; } while (m.items[i].disabled && i !== m.sel); m.sel = i; menuSel(); sfx('cursor'); };
  // 選單排成兩欄：上下一次跳兩格，左右一次一格
  if (['ArrowUp', 'w'].includes(k)) step(n > 2 ? -2 : -1);
  else if (['ArrowDown', 's'].includes(k)) step(n > 2 ? 2 : 1);
  else if (['ArrowLeft', 'a'].includes(k)) step(-1);
  else if (['ArrowRight', 'd'].includes(k)) step(1);
  else if ([' ', 'Enter', 'z', 'e'].includes(k)) { const it = m.items[m.sel]; if (it && !it.disabled) { sfx('ok'); it.pick(); } }
  else if (['Escape', 'x', 'Backspace'].includes(k) && m.back) { sfx('back'); m.back(); }
}
// 點畫面上的敵人也能選
function battleTap(cx, cy) {
  if (B.waitKey) { const f = B.waitKey; B.waitKey = null; f(); return; }
  if (!B.pickFrom || !B.menu) return;
  const x = cx * (window.devicePixelRatio || 1) / B.scale, y = cy * (window.devicePixelRatio || 1) / B.scale;
  for (const e of B.pickFrom) if (Math.abs(x - e.x) < e.fw / 2 + 6 && y > e.y - e.fh - 6 && y < e.y + 6) {
    const i = B.menu.items.findIndex(it => it.label === e.name);
    if (i >= 0) { B.menu.sel = i; menuSel(); sfx('ok'); B.menu.items[i].pick(); }
    return;
  }
}
function waitConfirm() { return new Promise(r => B.waitKey = r); }

// ---------- 行動 ----------
// matk：指定魔攻（卷軸用）；我方的魔法會乘上魔法親和度
function calcDamage(a, t, power, kind = 'phys', elem = null, matk = null) {
  let atk = kind === 'phys' ? a.st.atk : (matk ?? a.st.matk);
  if (kind !== 'phys') atk *= a.st.affMul || 1;
  const def = kind === 'phys' ? t.st.def : t.st.mdef;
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

// ---------- 動作與特效 ----------
const ease = k => 1 - Math.pow(1 - k, 3);
async function tween(ms, f) {
  const t0 = performance.now();
  while (true) { const k = Math.min(1, (performance.now() - t0) / ms); f(k); if (k >= 1) return; await wait(16); }
}
// 打中的那一瞬間：音效、閃白、震動、火花、劍光、傷害數字
function hitFx(a, t, r, style, col) {
  const dir = a.side === 'party' ? -1 : 1, h = t.fh || 46;
  const cx = t.x - dir * 4, cy = t.y - h * 0.5;
  sfx(t.guard ? 'guard' : r.crit ? 'crit' : style === 'magic' ? 'boom' : style === 'bite' ? 'bite' : style === 'blunt' ? 'thud' : 'hit');
  t.flash = 1; if (t.alive) t.pose = 'hurt';
  B.quake = Math.max(B.quake || 0, r.crit ? 7 : 3.5);
  B.freeze = r.crit ? 0.17 : 0.08;                     // 頓一下（打擊停頓）
  if (t.side === 'party') B.hurtFlash = r.crit ? 0.5 : 0.3;
  const cols = style === 'magic' ? [...col, '#fff'] : t.side === 'enemy' && t.id === 'slime' ? ['#b8f060', '#78d030', '#fff'] : ['#fff', '#ffe9a0', '#ffd75a'];
  for (let i = 0; i < (r.crit ? 16 : 10); i++) {
    const ang = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 2.2, sp = 60 + Math.random() * (r.crit ? 160 : 110);
    B.parts.push({ x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 40, t: 0, life: 0.35 + Math.random() * 0.25, c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1 });
  }
  B.slashes.push({ x: cx, y: cy, t: 0, kind: style, dir, crit: r.crit, col });
  B.popups.push({ x: t.x, y: t.y - h * 0.75, text: String(r.dmg), color: r.crit ? '#ffd75a' : t.side === 'party' ? '#ffb0a0' : '#fff', size: r.crit ? 1.5 : 1.1, t: 0 });
  if (r.crit) popup(t.x, t.y - h - 8, '爆擊！', '#ffd75a', 0.85);
  if (r.el > 1) popup(t.x, t.y - h - 20, '弱點！', '#ff9a6a', 0.85);
  if (t.guard) popup(t.x, t.y - h - 8, '防禦', '#9fd0ff', 0.8);
}
// 魔法：在原地詠唱，發射魔法彈（落雷則從天上打下來），可以一次打很多個
const ELEM_COLOR = { fire: ['#ff9a3a', '#ffe08a'], wind: ['#fff27a', '#ffffff'], null: ['#7ab8ff', '#e0f0ff'] };
async function cast(a, targets, power, elem, label, matk = null) {
  msg(label ? `${a.name}的${label}！` : `${a.name}的魔力彈！`);
  const col = ELEM_COLOR[elem] || ELEM_COLOR.null;
  a.pose = 'attack'; a.af = 0; a.glow = 1; sfx('charge');
  await wait(label ? 380 : 220);
  a.af = 1; await wait(label ? 260 : 120);
  a.af = 2; await wait(70); a.af = 3;
  const sx = a.x + a.ox - 22, sy = a.y - 30;
  if (elem === 'wind') {
    // 落雷：每個目標頭上打下一道閃電
    sfx('thunder'); B.flashScreen = 0.6; B.quake = 5;
    for (const t of targets) B.bolts.push({ x: t.x, y: t.y - (t.fh || 40) * 0.5, t: 0 });
    await wait(120);
  } else {
    sfx(elem === 'fire' ? 'fire' : 'zap');
    for (const t of targets) B.projs.push({ x0: sx, y0: sy, x1: t.x, y1: t.y - (t.fh || 40) * 0.5, t: 0, dur: 0.24, col });
    await wait(240);
  }
  for (const t of targets) {
    if (!t.alive) continue;
    const r = calcDamage(a, t, power, 'magic', elem, matk);
    t.hp = Math.max(0, t.hp - r.dmg);
    hitFx(a, t, r, 'magic', col);
  }
  renderParty();
  await wait(420);
  a.pose = 'idle'; a.glow = 0;
  for (const t of targets) if (t.hp <= 0 && t.alive) await knockOut(t); else if (t.alive) t.pose = 'idle';
  await wait(150);
}

async function strike(a, t, power, kind, label) {
  const dir = a.side === 'party' ? -1 : 1;
  msg(label ? `${a.name}的${label}！` : `${a.name}的攻擊！`);
  if (label) { a.flash = 0.7; a.glow = 1; sfx('buff'); await wait(300); }      // 技能：先蓄力
  // 預備動作：往後縮
  if (a.side === 'party') { a.pose = 'attack'; a.af = 0; }
  await tween(120, k => a.ox = -dir * 7 * ease(k));
  // 衝到目標面前
  const gap = (t.fw || 30) / 2 + (a.fw || 30) / 2 - 6;
  const dx = (t.x - dir * gap) - a.x, dy = t.y - a.y + 1;
  sfx('swing');
  await tween(140, k => { a.ox = -dir * 7 + (dx + dir * 7) * ease(k); a.oy = dy * ease(k); });
  // 揮下去
  if (a.side === 'party') { a.af = 1; await wait(35); a.af = 2; } else a.pose = 'attack';
  const style = a.side === 'party' ? 'slash' : a.id === 'hornwolf' ? 'bite' : a.id === 'goblin' ? 'blunt' : 'blunt';
  const r = calcDamage(a, t, power, kind);
  t.hp = Math.max(0, t.hp - r.dmg);
  hitFx(a, t, r, style);
  renderParty();
  await wait(r.crit ? 170 : 90);
  // 目標被擊退
  tween(260, k => t.ox = dir * (r.crit ? 14 : 8) * Math.sin(Math.PI * Math.min(1, k * 1.3)) * (1 - k * 0.5));
  if (a.side === 'party') a.af = 3;
  await wait(170);
  // 跳回原位
  const ox0 = a.ox, oy0 = a.oy;
  await tween(200, k => { a.ox = ox0 * (1 - ease(k)); a.oy = oy0 * (1 - ease(k)); });
  a.ox = 0; a.oy = 0; a.pose = 'idle'; a.glow = 0; t.ox = 0;
  await wait(200);
  if (t.hp <= 0) await knockOut(t);
  else t.pose = t.guard ? 'guard' : 'idle';
}
async function knockOut(t) {
  t.alive = false;
  if (t.side === 'enemy') {
    msg(`打倒了${t.name}！`);
    sfx('die');
    for (let i = 0; i < 6; i++) { t.flash = i % 2 ? 0 : 1; await wait(50); }
    // 化成光點消散
    const h = t.fh || 40;
    for (let i = 0; i < 26; i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * t.fw * 0.7, y: t.y - Math.random() * h, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 60, t: 0, life: 0.5 + Math.random() * 0.5, c: ['#fff', '#e8e0ff', '#c8b8ff'][i % 3], s: Math.random() < 0.4 ? 2 : 1, g: -20 });
    await tween(380, k => { t.alpha = 1 - k; t.sink = k * 6; t.flash = 1 - k; });
    t.alpha = 0;
  } else {
    sfx('down'); t.pose = 'ko'; msg(`${t.name}倒下了……`); await wait(700);
  }
  await wait(200);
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
  if (a.type === 'guard') { p.pose = 'guard'; sfx('guard'); p.flash = 0.5; msg(`${p.name}擺出防禦姿勢。`); await wait(550); return; }
  // 回復魔法
  if (a.type === 'skill' && a.skill.type === 'heal') {
    p.m.mp -= a.skill.mp; renderParty();
    const targets = a.skill.target === 'allAlly' ? B.party.filter(q => q.alive) : [a.target.alive ? a.target : p];
    msg(`${p.name}的${a.skill.name}！`);
    p.pose = 'attack'; p.af = 0; p.glow = 1; sfx('charge'); await wait(380); p.af = 1; await wait(200);
    sfx('heal');
    for (const t of targets) {
      const amt = Math.round((p.st.matk * a.skill.power + 10) * p.st.affMul), before = t.hp;
      t.hp = Math.min(t.maxhp, t.hp + amt);
      popup(t.x, t.y - 50, '+' + (t.hp - before), '#7fe07a');
      for (let i = 0; i < 12; i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * 24, y: t.y - Math.random() * 40, vx: 0, vy: -20 - Math.random() * 30, t: 0, life: 0.7, c: ['#fff6a0', '#fff'][i % 2], s: 1, g: -10 });
    }
    renderParty(); await wait(700); p.pose = 'idle'; p.glow = 0; return;
  }
  // 偷竊
  if (a.type === 'skill' && a.skill.type === 'steal') {
    let t = a.target; if (!t || !t.alive) t = B.enemies.find(e => e.alive);
    msg(`${p.name}想偷${t.name}的東西……`);
    const dir = -1, gap = (t.fw || 30) / 2 + 10, dx = t.x + gap - p.x, dy = t.y - p.y;
    p.pose = 'attack'; p.af = 1; sfx('swing');
    await tween(150, k => { p.ox = dx * ease(k); p.oy = dy * ease(k); });
    p.af = 2; await wait(200);
    if (t.stolen) msg(`${t.name}身上已經沒東西可偷了。`);
    else if (Math.random() < 0.65) {
      t.stolen = true; sfx('ok');
      const commons = (DROPS[t.id] && DROPS[t.id].common) || [];
      if (Math.random() < 0.5 && commons.length) {
        const s = makeStack(pick(commons)[0]), left = addItem(s);
        msg(left ? `偷到了${itemName(s)}……可是背包滿了。` : `偷到了${itemName(s)}！`); popup(t.x, t.y - 50, ITEMS[s.id].name, '#7fe07a', 0.9);
      }
      else { const g = t.def.gold * 2 + 3; S.gold += g; msg(`偷到了 ${g} 金幣！`); popup(t.x, t.y - 50, g + 'G', '#ffd75a', 0.9); }
    } else { msg('偷竊失敗了！'); sfx('back'); }
    await wait(500); p.af = 3;
    await tween(200, k => { p.ox = dx * (1 - ease(k)); p.oy = dy * (1 - ease(k)); });
    p.ox = 0; p.oy = 0; p.pose = 'idle'; await wait(200); return;
  }
  // 魔法（和魔法師的普通攻擊）
  const ranged = HEROES[p.m.id].ranged;
  if (a.type === 'skill' && a.skill.type === 'magic' || a.type === 'attack' && ranged) {
    let targets;
    if (a.type === 'skill' && a.skill.target === 'all') targets = B.enemies.filter(e => e.alive);
    else { let t = a.target; if (!t || !t.alive) t = B.enemies.find(e => e.alive); targets = [t]; }
    if (a.type === 'skill') { p.m.mp -= a.skill.mp; renderParty(); }
    return cast(p, targets, a.type === 'skill' ? a.skill.power : 1, a.type === 'skill' ? a.skill.elem : null, a.type === 'skill' ? a.skill.name : null);
  }
  if (a.type === 'attack' || a.type === 'skill' && a.skill.type === 'phys') {
    let t = a.target;
    if (!t.alive) t = B.enemies.find(e => e.alive);
    if (a.type === 'skill') { p.m.mp -= a.skill.mp; renderParty(); }
    const hits = a.type === 'skill' && a.skill.hits || 1;
    for (let h = 0; h < hits; h++) {
      if (!t || !t.alive) t = B.enemies.find(e => e.alive);
      if (!t) break;
      await strike(p, t, a.type === 'skill' ? a.skill.power : 1, 'phys', a.type === 'skill' ? a.skill.name : null);
    }
    return;
  }
  if (a.type === 'skill' && a.skill.type === 'taunt') {
    p.m.mp -= a.skill.mp; p.buffs.provoke = { turns: 3 };
    msg(`${p.name}使出挑釁！敵人的目光集中過來了。`);
    p.flash = 1; sfx('buff'); B.quake = 2; popup(p.x, p.y - 56, '嘲諷↑', '#ff9a6a', 0.9);
    renderParty(); await wait(800); return;
  }
  if (a.type === 'item') {
    const s = a.stack, d = ITEMS[s.id];
    if (!S.bag.includes(s) || s.n <= 0) { msg('道具用完了。'); await wait(500); return; }
    // 攻擊卷軸
    if (d.type === 'scroll' && d.kind === 'magic') {
      removeFrom(s, 1);
      const targets = d.target === 'all' ? B.enemies.filter(e => e.alive) : [a.target && a.target.alive ? a.target : B.enemies.find(e => e.alive)];
      return cast(p, targets, d.power, d.elem, d.name, scrollMatk(d, p.st) * GRADES[s.g ?? 1].stat);
    }
    const t = a.target;
    if (!t.alive) { msg(`${t.name}倒下了，${d.name}沒有效果……`); await wait(800); return; }
    removeFrom(s, 1);
    const r = useItemOn(s, p.m, t.m);
    t.maxhp = heroStats(t.m).hp;
    msg(`${p.name}使用了${d.name}。`);
    if (r.hp) popup(t.x, t.y - 50, '+' + r.hp, '#7fe07a');
    if (r.mp) popup(t.x, t.y - (r.hp ? 66 : 50), 'MP+' + r.mp, '#7ab8ff', 0.9);
    sfx('heal');
    for (let i = 0; i < 12; i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * 24, y: t.y - Math.random() * 40, vx: 0, vy: -20 - Math.random() * 30, t: 0, life: 0.7, c: ['#b8ffb0', '#fff'][i % 2], s: 1, g: -10 });
    renderParty(); await wait(800); return;
  }
}
async function tryEscape(p) {
  const es = B.enemies.filter(e => e.alive), avg = es.reduce((s, e) => s + e.st.spd, 0) / es.length;
  const chance = Math.max(0.25, Math.min(0.95, 0.55 + (p.st.spd - avg) * 0.05 + (B.turn - 1) * 0.1));
  msg(`${p.name}想要逃跑……`); await wait(700);
  if (Math.random() < chance) {
    msg('成功逃走了！'); sfx('run'); stopMusic(1.2);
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
    stopMusic(0.5);
    wait(350).then(() => playJingle('victory'));
    msg(`勝利！獲得 ${exp} 經驗值、${gold} 金幣。`);
    await wait(500); await waitConfirm();
    for (const p of B.party) {
      if (!p.alive) continue;
      const m = p.m; m.exp += exp;
      while (m.exp >= expToNext(m.lv)) {
        const old = heroStats(m); m.exp -= expToNext(m.lv); m.lv++;
        const nw = heroStats(m);
        m.hp += nw.hp - old.hp; m.mp += nw.mp - old.mp; p.st = nw; p.maxhp = nw.hp;
        popup(p.x, p.y - 60, 'LEVEL UP!', '#ffd75a', 1); sfx('levelup');
        msg(`${p.name}升到 ${m.lv} 級了！ HP+${nw.hp - old.hp} 物攻+${nw.atk - old.atk} 物防+${nw.def - old.def} 速度+${nw.spd - old.spd}`);
        renderParty(); await wait(400); await waitConfirm();
      }
    }
    // 掉落物
    const got = [];
    for (const e of B.enemies) got.push(...rollDrops(e.id));
    if (got.length) {
      const over = [];
      for (const s of got) { const left = addItem(s); if (left) over.push({ ...s, n: left }); }
      const names = {}; for (const s of got) names[itemName(s)] = (names[itemName(s)] || 0) + s.n;
      msg('獲得：' + Object.entries(names).map(([k, n]) => n > 1 ? `${k} ×${n}` : k).join('、'));
      sfx(got.some(s => ITEMS[s.id].rare || (s.g ?? 1) >= 2 || s.q >= 3) ? 'rare' : 'ok');
      await wait(300); await waitConfirm();
      if (over.length) { S.overflow = over; msg('背包滿了，有些東西放不下……'); await wait(300); await waitConfirm(); }
    }
  }
  if (result === 'lose') {
    stopMusic(2.0);
    msg('艾倫一行人全滅了……'); await wait(900); await waitConfirm();
  }
  B.on = false; B.menu = null; B.pickFrom = null;
  $('battle-ui').classList.add('hidden'); msg('');
  for (const id of ['hud-left', 'hud-right', 'btn-a', 'btn-menu']) $(id).classList.remove('b-hide');
  battleFinished(result);
}

// ---------- 右下：隊伍狀態 ----------
function renderParty() {
  if (!B.party) return;
  // 每個隊員一行：名字、HP 條、MP 條
  $('b-party').innerHTML = B.party.map(p => {
    const m = p.m, st = heroStats(m), hpPct = p.hp / p.maxhp * 100, mpPct = m.mp / st.mp * 100;
    const buffs = Object.keys(p.buffs).map(k => SKILLS[k] ? SKILLS[k].name : k).concat(p.guard ? ['防禦'] : []).join(' ');
    return `<div class="pm ${B.active === p ? 'active' : ''} ${p.alive ? '' : 'ko'}">
      <div class="pm-name"><span>${p.name}</span><small>${p.alive ? 'Lv' + m.lv : '瀕死'}${buffs ? '・' + buffs : ''}</small></div>
      <div class="bar hp ${hpPct < 30 ? 'low' : ''}"><i style="width:${hpPct}%"></i><span>${p.hp}/${p.maxhp}</span></div>
      <div class="bar mp"><i style="width:${mpPct}%"></i><span>${m.mp}</span></div>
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
  const H = HEROES[a.m.id];
  if (!H.sheet) {
    // 還沒有戰鬥圖：用走路圖面向左的那一排代替
    const im = IMG[H.walk];
    let c = 1;
    if (a.pose === 'attack') c = (a.af || 0) % 2 ? 2 : 0;
    else if (a.pose === 'win') c = Math.floor(performance.now() / 200) % 2 ? 0 : 2;
    return [im, c * 48, 48, 48, 48];
  }
  const im = IMG[H.sheet];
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
  // 打擊停頓：這段時間特效和震動都暫停
  const real = dt;
  if (B.freeze > 0) { B.freeze -= dt; dt = 0; }
  // 放大倍率：下方選單以外，至少留 150 像素高的戰場
  const dpr = window.devicePixelRatio || 1;
  B.scale = Math.max(1, Math.floor((cv.height - 158 * dpr) / 150));
  const sc = B.scale, w = cv.width / sc, h = cv.height / sc;
  const uiTop = h - (158 * dpr) / sc;
  let horizon = Math.round(Math.min(h * 0.3, uiTop - 120));
  // GPT 畫的背景：等比例放大蓋滿畫面，讓圖裡的泥土地對齊角色站的位置
  let bgDraw = null;
  if (B.bgName) {
    const im = IMG['bg_' + B.bgName], info = BATTLE_BGS[B.bgName];
    // 手機很寬：不硬放大，左右接鏡像的背景補滿
    // 角色站的那條線（泥土地的開始）：一般在畫面 30% 再往下一點，手機畫面矮的話往上提，留空間給下方選單
    const g = info.ground, yD = Math.min(h * 0.3 + 30, uiTop - 70);
    // 放大到：泥土地剛好對齊 yD，而且圖的上下都蓋得住畫面
    const k = Math.max((h + 16) / im.height, (w + 16) / (im.width * 1.7), (h + 8 - yD) / ((1 - g) * im.height), (yD + 8) / (g * im.height));
    const iw = im.width * k, ih = im.height * k, oy = yD - g * ih;
    horizon = Math.round(yD - 30);
    bgDraw = [im, (w - iw) / 2, oy, iw, ih];
  }
  if (!bgDraw && (!B.bg || B.bg.width !== Math.ceil(w) + 16 || B.bg.height !== Math.ceil(h) + 16)) B.bg = battleBackground(Math.ceil(w) + 16, Math.ceil(h) + 16, horizon + 8);
  // 畫面震動
  let qx = 0, qy = 0;
  if (B.quake > 0.2) { qx = Math.round((Math.random() - 0.5) * 2 * B.quake); qy = Math.round((Math.random() - 0.5) * 2 * B.quake * 0.6); B.quake *= Math.pow(0.0008, dt); }
  else B.quake = 0;
  if (bgDraw) {
    // 背景用平滑縮放（原圖很大，縮小時不會有鋸齒）
    const [im, x, y, iw, ih] = bgDraw;
    ctx.setTransform(1, 0, 0, 1, qx * sc, qy * sc); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const X = Math.round(x * sc), Y = Math.round(y * sc), IW = Math.round(iw * sc), IH = Math.round(ih * sc);
    ctx.drawImage(im, X, Y, IW, IH);
    if (X > -qx * sc) for (const side of [-1, 1]) {   // 左右鏡像
      ctx.save(); ctx.translate(side < 0 ? X : X + IW * 2, 0); ctx.scale(-1, 1); ctx.drawImage(im, 0, Y, IW, IH); ctx.restore();
    }
  }
  ctx.setTransform(sc, 0, 0, sc, qx * sc, qy * sc); ctx.imageSmoothingEnabled = false;
  if (!bgDraw) ctx.drawImage(B.bg, -8, -8);
  // 站位
  const gT = horizon + 30, gB = Math.max(gT + 40, uiTop - 6), mid = w / 2;
  const slots = [[0.36, 0.3], [0.16, 0.6], [0.4, 0.95], [-0.02, 0.2]];
  B.enemies.forEach((e, i) => { const [sx, sy] = slots[i]; e.x = Math.round(mid - 70 - (0.34 - sx) * 260 - Math.max(0, w - 520) * 0.12); e.y = Math.round(gT + (gB - gT) * sy); });
  // 隊伍斜斜排成一列：前面的人靠上、靠左，每人往右下錯開
  const pn = B.party.length, pgap = Math.min(30, (gB - gT - 10) / Math.max(1, pn - 1));
  B.party.forEach((p, i) => { p.x = Math.round(mid + 70 + i * 22 + Math.max(0, w - 520) * 0.12); p.y = Math.round((gT + gB) / 2 + (i - (pn - 1) / 2) * pgap); p.fh = HEROES[p.m.id].sheet ? 46 : 42; p.fw = 30; });
  // 依 y 排序畫
  const all = [...B.enemies, ...B.party].sort((a, b) => (a.y + (a.oy || 0)) - (b.y + (b.oy || 0)));
  for (const a of all) {
    if (a.alpha <= 0) continue;
    const [im, sx, sy, sw, sh] = battleSprite(a);
    const fx = a.x + a.ox, fy = a.y + (a.oy || 0);
    const x = Math.round(fx - sw / 2), y = Math.round(fy - sh + (a.side === 'party' ? 4 : 2) + (a.sink || 0));
    ctx.globalAlpha = a.alpha * 0.3; ctx.fillStyle = '#203010';
    ctx.beginPath(); ctx.ellipse(fx, fy, a.side === 'party' ? 13 : sw * 0.32, 4, 0, 0, Math.PI * 2); ctx.fill();
    // 技能蓄力：腳下的光
    if (a.glow) { ctx.globalAlpha = 0.5 + Math.sin(performance.now() / 40) * 0.2; ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.ellipse(fx, fy, 18, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = a.alpha * (a.side === 'party' && !a.alive && !HEROES[a.m.id].sheet ? 0.45 : 1);
    ctx.drawImage(im, sx, sy, sw, sh, x, y, sw, sh);
    if (a.flash > 0) {   // 被打中時閃白
      const [fc, fg] = B.flashC || (B.flashC = makeCanvas(96, 96));
      fg.clearRect(0, 0, 96, 96); fg.globalCompositeOperation = 'source-over'; fg.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
      fg.globalCompositeOperation = 'source-in'; fg.fillStyle = '#fff'; fg.fillRect(0, 0, 96, 96);
      ctx.globalAlpha = a.alpha * Math.min(1, a.flash); ctx.drawImage(fc, 0, 0, sw, sh, x, y, sw, sh);
    }
    ctx.globalAlpha = 1;
    a.flash = Math.max(0, a.flash - dt * 5);
  }
  // 劍光／爪痕／衝擊
  for (const s of B.slashes) {
    s.t += dt;
    const k = s.t / 0.2; if (k > 1) continue;
    ctx.save(); ctx.translate(s.x, s.y); ctx.globalAlpha = 1 - k;
    if (s.kind === 'slash') {
      const r = s.crit ? 26 : 20;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = (s.crit ? 5 : 3.5) * (1 - k * 0.6);
      ctx.beginPath(); ctx.arc(0, 0, r, -2.4 + k * 0.6, -0.4 + k * 1.4); ctx.stroke();
      ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r - 4, -2.2 + k * 0.6, -0.6 + k * 1.4); ctx.stroke();
      if (s.crit) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-24, 14); ctx.lineTo(24, -14); ctx.stroke(); }
    } else if (s.kind === 'magic') {
      ctx.strokeStyle = s.col ? s.col[0] : '#7ab8ff'; ctx.lineWidth = 4 * (1 - k);
      ctx.beginPath(); ctx.arc(0, 0, 6 + k * 22, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * (1 - k); ctx.beginPath(); ctx.arc(0, 0, 3 + k * 14, 0, Math.PI * 2); ctx.stroke();
    } else if (s.kind === 'bite') {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
      for (const o of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(o - 6, -14 + k * 4); ctx.lineTo(o + 6, 10 + k * 4); ctx.stroke(); }
    } else {
      // 鈍器：放射狀的衝擊
      const r = 6 + k * 16; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * (1 - k);
      for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(an) * r * 0.5, Math.sin(an) * r * 0.5); ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); ctx.stroke(); }
    }
    ctx.restore();
  }
  B.slashes = B.slashes.filter(s => s.t < 0.2);
  // 魔法彈
  for (const p of B.projs) {
    p.t += dt; const k = Math.min(1, p.t / p.dur), x = p.x0 + (p.x1 - p.x0) * k, y = p.y0 + (p.y1 - p.y0) * k - Math.sin(k * Math.PI) * 10;
    for (let i = 0; i < 5; i++) { const kk = Math.max(0, k - i * 0.05), xx = p.x0 + (p.x1 - p.x0) * kk, yy = p.y0 + (p.y1 - p.y0) * kk - Math.sin(kk * Math.PI) * 10;
      ctx.globalAlpha = 0.5 - i * 0.09; ctx.fillStyle = p.col[0]; ctx.beginPath(); ctx.arc(xx, yy, 5 - i * 0.7, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.fillStyle = p.col[1]; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
    if (Math.random() < 0.6) B.parts.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, t: 0, life: 0.3, c: p.col[Math.random() < 0.5 ? 0 : 1], s: 1, g: 0 });
  }
  B.projs = B.projs.filter(p => p.t < p.dur);
  // 閃電
  for (const b of B.bolts) {
    b.t += dt; if (b.t > 0.35) continue;
    ctx.globalAlpha = 1 - b.t / 0.35; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); let x = b.x, y = -10; ctx.moveTo(x, y);
    while (y < b.y) { y += 10; x = b.x + (Math.random() - 0.5) * 14; ctx.lineTo(x, Math.min(y, b.y)); }
    ctx.stroke(); ctx.strokeStyle = '#fff27a'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  B.bolts = B.bolts.filter(b => b.t < 0.35);
  // 火花、光點
  for (const p of B.parts) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g !== undefined ? p.g : 380) * dt; p.vx *= Math.pow(0.1, dt);
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life); ctx.fillStyle = p.c;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s + 1, p.s + 1);
  }
  ctx.globalAlpha = 1;
  B.parts = B.parts.filter(p => p.t < p.life);
  // 晚上變暗
  const [night] = lightLevel(hourNow());
  if (night > 0) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${255 - night * 150},${255 - night * 135},${255 - night * 80})`; ctx.fillRect(-10, -10, w + 20, h + 20); ctx.globalCompositeOperation = 'source-over'; }
  // 選目標的游標
  const tg = B.target;
  if (tg && tg.alive) {
    const b = Math.sin(performance.now() / 150) * 2, cx = tg.x, cy = tg.y - (tg.fh || 46) - 8 + b;
    ctx.fillStyle = '#1b1424'; ctx.beginPath(); ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 7, cy - 7); ctx.lineTo(cx, cy + 2); ctx.fill();
    ctx.fillStyle = '#ffd75a'; ctx.beginPath(); ctx.moveTo(cx - 5, cy - 6); ctx.lineTo(cx + 5, cy - 6); ctx.lineTo(cx, cy); ctx.fill();
  }
  // 傷害數字：彈出來、彈一下、停住、淡出
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const p of B.popups) {
    p.t += real;
    const t = p.t, up = t < 0.12 ? t / 0.12 * 16 : t < 0.3 ? 16 - (t - 0.12) / 0.18 * 7 : 9 + (t - 0.3) * 4;
    const pop = 1 + Math.max(0, 1 - t / 0.15) * 0.5;
    ctx.globalAlpha = Math.max(0, Math.min(1, (1.3 - t) / 0.3));
    ctx.font = `900 ${Math.round(13 * p.size * pop)}px "Arial Black", sans-serif`;
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#1b1424'; ctx.lineJoin = 'round'; ctx.strokeText(p.text, p.x, p.y - up);
    ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y - up);
  }
  ctx.globalAlpha = 1;
  B.popups = B.popups.filter(p => p.t < 1.3);
  if (B.flashScreen > 0) { ctx.fillStyle = `rgba(255,255,230,${B.flashScreen * 0.6})`; ctx.fillRect(-10, -10, w + 20, h + 20); B.flashScreen = Math.max(0, B.flashScreen - real * 3); }
  // 自己人被打：畫面邊緣閃紅
  if (B.hurtFlash > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, 'rgba(200,20,20,0)'); g.addColorStop(1, `rgba(200,20,20,${B.hurtFlash})`);
    ctx.fillStyle = g; ctx.fillRect(-10, -10, w + 20, h + 20); B.hurtFlash = Math.max(0, B.hurtFlash - real * 1.5);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
