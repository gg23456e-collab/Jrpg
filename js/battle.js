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
  // 技能盤的小點、中型點
  const ts = treeStats(m);
  for (const k of ['hp', 'mp', 'atk', 'matk', 'def', 'mdef', 'spd', 'crit']) if (ts[k]) st[k] = (st[k] || 0) + ts[k];
  st.critDmg = (st.critDmg || 0) + (ts.critDmg || 0); st.dr = (st.dr || 0) + (ts.dr || 0);
  st.crit = Math.round(st.crit * 100) / 100;
  const aff = d.aff ?? 50;
  return { ...st, dr: Math.round((st.dr || 0) * 100) / 100, critDmg: Math.round((1.5 + (st.critDmg || 0)) * 100) / 100, taunt: d.taunt || 100, aff, affMul: 0.8 + 0.4 * aff / 100 };   // 爆擊傷害：基本 150%，裝備可以再加
}
function newHero(id, lv = 1) {
  const m = { id, lv, exp: 0 }; const st = heroStats(m);
  m.hp = st.hp; m.mp = st.mp; return m;
}

// ---------- 開始戰鬥 ----------
function startBattle(list, opt = {}) {
  // 進戰鬥前：把地圖上的對話框、提示收掉
  if (S.dialog) { S.dialog = null; $('dialog').classList.add('hidden'); }
  S.toast = 0; $('toast').classList.add('hidden'); S.goto = null;
  const B_ = B;
  B_.boss = !!opt.boss; B_.smoke = null; B_.forceLose = false; B_.order = null; B_.dim = 0; B_.banner = null; B_.skip = false; B_.canSkip = false;
  B_.on = true; B_.over = false; B_.turn = 0; B_.popups = []; B_.parts = []; B_.projs = []; B_.bolts = []; B_.flashScreen = 0; B_.slashes = []; B_.quake = 0; B_.freeze = 0; B_.hurtFlash = 0; B_.msgText = ''; B_.target = null;
  // 偶爾史萊姆會換成金色史萊姆
  list = list.map(id => id === 'slime' && Math.random() < GOLDSLIME_RATE ? 'goldslime' : id);
  B_.enemies = list.map(id => makeEnemy(id, -260));
  nameEnemies();
  B_.party = S.party.map(m => ({ side: 'party', m, name: HEROES[m.id].name, get hp() { return m.hp; }, set hp(v) { m.hp = v; },
    st: heroStats(m), alive: m.hp > 0, alpha: 1, ox: 160, oy: 0, fw: 30, fh: 46, pose: m.hp > 0 ? 'idle' : 'ko', flash: 0, shake: 0, phase: 0, sts: {}, cool: {} }));
  for (const p of B_.party) {
    p.maxhp = p.st.hp;
    if (p.m.poison && p.alive) { p.sts.poison = { pow: p.m.poison.pow, turns: 3, src: p.m.poison.src, at: 0 }; }   // 帶進戰鬥的毒
    delete p.m.poison;
  }
  B_.spareExp = 0; B_.events = []; B_.profCnt = {};
  B_.seeWeak = B_.party.some(p => hasPassive(p, 'weakPoint') && pm(p, 'weakPoint', 'wpSee'));   // 弱點專精「看穿」
  for (const e of B_.enemies) bookSee(e.id);
  B_.bg = null;
  const bgs = (S.map.battleBgs || []).filter(n => IMG['bg_' + n]);
  B_.bgName = B_.forceBg || (bgs.length ? pick(bgs) : null); B_.forceBg = null;   // forceBg：測試用
  $('battle-ui').classList.remove('hidden');
  for (const id of ['hud-left', 'hud-right', 'btn-a', 'btn-menu', 'ver-corner']) $(id).classList.add('b-hide');
  renderParty();
  // 連續戰鬥（上一場結束 10 秒內）：戰鬥曲接著上次的地方播，不從前奏重來
  AUDIO.chained = !opt.music && chainBattle();
  if (AUDIO.chained) startMusic('battle', 0.25, 0.6, (AUDIO.pos || {}).battle || 0);
  else startMusic(opt.music || 'battle', 0.25, 0);   // 戰鬥曲直接從前奏開始
  const names = [...new Set(B_.enemies.map(e => e.def.name))].join('、');
  msg(`${names}出現了！`);
  if (opt.boss) { bossIntro(opt.boss); return; }
  // 登場：怪物從左邊、隊伍從右邊滑進來
  (async () => {
    await tween(420, k => { for (const e of B_.enemies) e.ox = -260 * (1 - ease(k)); for (const p of B_.party) p.ox = 160 * (1 - ease(k)); });
    await wait(500);
    await sparedEvent();
    battleLoop();
  })();
}

function msg(t) { B.msgText = t; $('b-msg').textContent = t; layoutMsg(); }
// 上方的訊息框不要蓋到（或被蓋到）左上角的行動順序：左右有空就置中變窄（太長會換行），沒空就排到行動順序下面
function layoutMsg() {
  const el = $('b-msg'), ob = $('b-order'); if (!el || !ob) return;
  const o = ob.innerHTML ? ob.getBoundingClientRect() : null, W = innerWidth, side = 70;   // 右上角有音樂、全螢幕按鈕
  const half = Math.min(W / 2 - (o ? o.right + 8 : 8), W / 2 - side);
  // 手機比較窄：訊息框窄一點也擺在最上面，不要掉下來蓋住角色的頭
  if (half * 2 >= (document.body.classList.contains('touch') ? 220 : 300)) { el.style.top = ''; el.style.maxWidth = Math.floor(half * 2) + 'px'; }
  else { el.style.top = Math.ceil(o.bottom + 6) + 'px'; el.style.maxWidth = (W - side * 2) + 'px'; }
  el.style.minWidth = Math.min(260, parseInt(el.style.maxWidth)) + 'px';
  // 戰鬥中的小提示（例：筆記本記下了…）排在訊息框下面，不要蓋住台詞
  const tb = $('toast'); if (!tb) return;
  if (B.on && el.textContent) { const r = el.getBoundingClientRect(); tb.style.top = Math.ceil(r.bottom + 8) + 'px'; }
  else tb.style.top = '';
}
// 建立一隻怪物（prefix：個體差異）
// 怪物的基本等級（ENEMIES 的數值就是這個等級的數值）
const MON_LV = { slime: 1, goldslime: 3, goblin: 2, hornwolf: 3, skeleton: 4, bat: 4, ruinslime: 5, gargoyle: 7, ghost: 7, guardian: 10, bluecrystal: 10 };
// 這一隻的等級：基本等級 ～ +2，不超過這一區的上限；頭目固定
function rollMonLv(id) {
  const base = MON_LV[id] || 1, d = ENEMIES[id];
  if (d.boss || d.shieldBoss) return base;
  if (window.__monLv) return Math.max(base, window.__monLv);   // 模擬用：怪物等級跟隊伍一樣
  const zone = (SPAWNS[S.mapId] || {}).lv || [base, base + 2];
  return Math.max(base, Math.min(zone[1], base + Math.floor(Math.random() * 3)));
}
// 等級差的顏色：低很多＝灰、差不多＝白、高＝紅
function lvClass(lv) {
  const me = Math.max(...S.party.map(m => m.lv)), d = lv - me;
  return d <= -4 ? 'low' : d >= 3 ? 'high' : d >= 1 ? 'mid' : '';
}
function makeEnemy(id, ox = 0) {
  const d = ENEMIES[id];
  const prefix = !d.noPrefix && Math.random() < PREFIX_RATE ? pick(Object.keys(PREFIXES)) : null, P = prefix ? PREFIXES[prefix] : {};
  const lv = rollMonLv(id), up = lv - (MON_LV[id] || 1), k = 1 + 0.12 * up;   // 每高 1 級，數值 +12%
  const hp = Math.round(d.hp * (P.hp || 1) * k);
  const st = { ...d, dr: 0, crit: 0.05, critDmg: 1.5 };
  for (const key of ['atk', 'matk', 'def', 'mdef']) if (st[key] != null) st[key] = Math.round(st[key] * k);
  const exp = Math.round(d.exp * (1 + 0.2 * up)), gold = Math.round(d.gold * (1 + 0.1 * up));
  return { side: 'enemy', id, def: d, lv, exp, gold, prefix, baseName: (prefix ? P.name : '') + d.name, name: '', hp, maxhp: hp, mp: d.mp || 0, st,
    img: IMG['mon_' + d.img], fw: d.fw, fh: d.fh, alive: true, alpha: 1, ox, oy: 0, pose: 'idle', flash: 0, shake: 0, phase: Math.random() * 2, sts: {}, cool: {}, scale: 1 };
}
// 同名的怪加上 Ａ、Ｂ、Ｃ
function nameEnemies() {
  const cnt = {}; for (const e of B.enemies) cnt[e.baseName] = (cnt[e.baseName] || 0) + 1;
  const seen = {};
  for (const e of B.enemies) { if (e.named) continue; e.name = e.baseName + (cnt[e.baseName] > 1 ? 'ＡＢＣＤＥＦ'[seen[e.baseName] = (seen[e.baseName] || 0) + 1, seen[e.baseName] - 1] : ''); }
}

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
      if (hasSt(p, 'sleep')) { orders.push({ actor: p, type: 'sleep' }); continue; }   // 睡著了：不用下指令
      if (p.exhausted) { p.exhausted = false; p.restTurn = B.turn; orders.push({ actor: p, type: 'rest' }); continue; }   // 斷鋼斬之後：喘口氣
      if (p.charging) { orders.push({ actor: p, type: 'slam' }); continue; }                                              // 千鈞錘：上回合舉起來了，這回合砸下
      const o = (await trustTurn(p)) || await chooseCommand(p);   // 信任度：這回合不聽 → 不開選單，自己行動
      if (o === 'back') {   // 返回：跳過自己行動的人（他們不用選）
        let k = i - 1; while (k >= 0 && orders[k] && orders[k].auto) k--;
        if (k >= 0) { orders.length = k; i = k - 1; } else i--;
        continue;
      }
      orders.push(o);
      if (o.type === 'escape') break;
    }
    menu(null);
    // 2. 依速度排序（速度一樣的隨機）
    const acts = [...orders];
    for (const e of B.enemies) if (e.alive) { acts.push({ actor: e, type: 'enemy' }); if (e.phase2 && e.def.twice) acts.push({ actor: e, type: 'enemy' }); }   // 頭目第二階段：一回合動兩次
    const esc = acts.find(a => a.type === 'escape');
    if (esc) {
      if (await tryEscape(esc.actor)) return endBattle('escape');
      acts.splice(acts.indexOf(esc), 1);
    }
    for (const a of acts) { a.r = eff(a.actor).spd + Math.random() * 0.9; if (a.type === 'guard') a.r += 1000; if (a.type === 'skill' && a.actor.m && pm(a.actor, a.skill.id, 'first')) a.r += 900; /* 治療、祝福「先手」 */ if (a.actor.hidden) a.r += 500; if (a.actor.downed) { a.r -= 1000; a.actor.downed = false; } }
    acts.sort((a, b) => b.r - a.r);
    B.order = acts.map(a => a.actor); B.orderAt = -1; renderOrder();
    // 防禦在回合一開始就生效
    for (const a of acts) if (a.type === 'guard') a.actor.guard = true;
    // 3. 依序行動
    for (const a of acts) {
      B.orderAt = acts.indexOf(a); renderOrder();
      if (!a.actor.alive) continue;
      const up = hasSt(a.actor, 'dmgUp');   // 振奮、鼓舞：用在「下一次行動」，用完就消失
      if ((a.type === 'guard' && !hasSt(a.actor, 'stun')) || await canAct(a.actor)) { await doAction(a); if (up && (a.type === 'attack' || a.type === 'skill') && a.actor.sts) delete a.actor.sts.dmgUp; }
      a.actor.actedTurn = B.turn;   // 背刺：這回合輪過了（動不了也算）
      // 這個人的這一次結束了：持續傷害發作、效果倒數（看自己輪到幾次）
      if (a.actor.alive) await endTurn(a.actor);
      renderParty();
      if (await onlyBeggars() || enemiesGone()) return endBattle('win');
      if (wiped()) return endBattle('lose');
    }
    B.orderAt = acts.length; renderOrder();
    await reassemble();
    if (await onlyBeggars(true) || enemiesGone()) return endBattle('win');
    if (wiped()) return endBattle('lose');
  }
}

// 全滅：大家都倒了，或艾倫傷痕滿了
const wiped = () => B.forceLose || B.party.every(p => !p.alive);

// ---------- 傷痕與真正死亡 ----------
// 瀕死的人不會被單體攻擊打，但範圍攻擊會掃到他，每次留 1 道傷痕；3 道＝真正死亡（艾倫則是強制全滅）
const SCAR_MAX = 3;
const downedOf = () => B.party.filter(p => !p.alive && !p.dead);
async function scarDowned(list) {
  for (const p of list) {
    if (p.alive || p.dead || B.forceLose) continue;
    p.m.scars = (p.m.scars || 0) + 1; p.flash = 1; B.quake = 3; sfx('thud');
    popup(p.x, p.y - 44, `傷痕 ${p.m.scars}/${SCAR_MAX}`, '#ff6a6a', 0.95);
    msg(`倒下的${p.name}也被掃到了……（傷痕 ${p.m.scars}/${SCAR_MAX}）`); renderParty(); await wait(800);
    if (p.m.scars >= SCAR_MAX) await trueDeath(p);
  }
}
async function trueDeath(p) {
  if (p.m.id === 'allen') { msg(`${p.name}傷得太重，再也撐不住了……`); await wait(1000); B.forceLose = true; return; }
  p.dead = true; p.m.dead = true; sfx('die');
  msg(`${p.name}……再也沒有站起來。`);
  await tween(900, k => p.alpha = 1 - 0.75 * k);
  renderParty(); await wait(400); await waitConfirm();
}

// 敵人都倒了（散架中的骷髏不算）
const enemiesGone = () => B.enemies.every(e => !e.alive && !e.collapsed);
const targetable = e => e.alive && !e.hidden;
async function reassemble() {
  for (const e of B.enemies) if (e.collapsed) {
    e.collapsed = false; e.revived = true; e.alive = true; e.hp = Math.ceil(e.maxhp / 2); e.sink = 0; e.pose = 'idle'; e.flash = 1;
    msg(`骨頭喀啦喀啦地動了起來……${e.name}又站起來了！`); sfx('charge'); B.quake = 2;
    popup(e.x, e.y - e.fh - 6, '復活', '#c8b8ff', 1); await wait(900);
  }
}
// ---------- 下指令的選單 ----------
function chooseCommand(p) {
  return new Promise(done => {
    B.active = p; renderParty(); predictOrder();
    const sk = slotsOf(p.m).active.map(id => ({ id, ...SKILLS[id] }));
    const main = () => {
      msg(`${p.name}要做什麼？`);
      menu(`${faceImg(p.m.id)}${p.name}`, [
        { label: '攻擊', pick: () => pickEnemy(t => done({ actor: p, type: 'attack', target: t }), main) },
        { label: '技能', pick: skills },
        { label: '防禦', hint: '這回合受到的傷害減少 50%', pick: () => done({ actor: p, type: 'guard' }) },
        { label: '道具', pick: items },
        { label: '查看', hint: '看大家身上的狀態（不花回合）', pick: () => inspect(main) },
        { label: '逃跑', disabled: B.boss, hint: B.boss ? '頭目戰不能逃跑' : '', pick: () => done({ actor: p, type: 'escape' }) },
      ], () => done('back'));
    };
    const skills = () => {
      msg('選擇技能');
      const cdLeft = s => Math.max(0, ((p.cdAt || {})[s.id] || 0) - B.turn);   // 還要等幾次輪到自己
      const cdOf = s => skillCd(p.m, s);
      // 救援：要有倒下的隊友、這場還能用（一場一次；熟練度「再一次」＝兩次）
      const fallen = B.party.filter(q => !q.alive && !q.dead), rvLeft = s => s.type !== 'revive' ? 1 : 1 + pm(p, 'rescue', 'rvTimes') - (p.rescues || 0);
      const why = s => s.type === 'revive' && rvLeft(s) <= 0 ? '這場用過了' : s.type === 'revive' && !fallen.length ? '沒有倒下的人' : '';
      menu('技能', sk.map(s => ({ label: s.name, sub: s.type === 'sharpen' && p.sharpFree === B.turn ? '磨過了' : hasSt(p, 'silence') && s.mp > 0 ? '沉默' : cdLeft(s) ? `冷卻 ${cdLeft(s)}` : why(s) || `MP ${skillMp(p.m, s)}`, hint: s.desc + (cdOf(s) ? `（冷卻 ${cdOf(s)} 回合）` : ''), disabled: (s.type === 'sharpen' && p.sharpFree === B.turn) || p.m.mp < skillMp(p.m, s) || hasSt(p, 'silence') && s.mp > 0 || cdLeft(s) > 0 || !!why(s),
        pick: () => s.target === 'enemy' ? pickEnemy(t => done({ actor: p, type: 'skill', skill: s, target: t }), skills)
          : s.target === 'ally' ? pickAlly(t => done({ actor: p, type: 'skill', skill: s, target: t }), skills)
          : s.target === 'fallen' ? pickAlly(t => done({ actor: p, type: 'skill', skill: s, target: t }), skills, fallen)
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
// 敵人的 HP：認識的怪（打倒 8 次）顯示數字，不認識的只顯示血條
function enemyHpText(e) {
  if (knows(e.id) && !e.def.boss) return `${e.hp}/${e.maxhp}`;
  const n = Math.ceil(e.hp / e.maxhp * 5);
  return '▰'.repeat(n) + '▱'.repeat(5 - n);
}
function pickEnemy(ok, back) {
  // 照畫面上的位置「由上到下」排（同高度的由左到右），清單和方向鍵都照這個順序
  const list = B.enemies.filter(targetable).sort((a, b) => (a.y - b.y) || (a.x - b.x));
  msg('選擇目標');
  B.pickFrom = list;
  menu('目標', list.map(e => ({ label: e.name, sub: enemyHpText(e), focus: () => B.target = e,
    pick: () => { B.target = null; B.pickFrom = null; ok(e); } })), () => { B.target = null; B.pickFrom = null; back(); }, { cols: 1 });
}
function pickAlly(ok, back, only) {
  const list = only || B.party;
  if (list.length === 1) return ok(list[0]);
  msg('對誰使用？');
  menu('對象', list.map(p => ({ label: p.name, sub: `${p.hp}/${p.maxhp}`, focus: () => B.target = p,
    pick: () => { B.target = null; ok(p); } })), () => { B.target = null; back(); }, { cols: 1 });
}
// 查看：看任何人身上的狀態（不花回合）
function inspect(back) {
  const list = [...B.party, ...B.enemies.filter(e => e.alive)];
  msg('要看誰？');
  menu('查看', list.map(u => ({ label: u.name, sub: u.side === 'enemy' ? enemyHpText(u) : `${u.hp}/${u.maxhp}`, focus: () => { B.target = u; showInfo(u); },
    pick: () => { B.target = u; showInfo(u); } })), () => { B.target = null; hideInfo(); back(); }, { cols: 1 });
}
function showInfo(u) {
  const el = $('b-info'), lines = statusLines(u).map(x => x.html);
  if (u.charging) lines.unshift('<b style="color:#ff9a6a">正在蓄力！</b>　下一次行動會打出強力攻擊');
  if (u.downed) lines.unshift('<b>被撲倒了</b>　這回合排到最後');
  if (u.begging) lines.unshift('<b>正在求饒</b>');
  const traits = u.side === 'enemy' ? Object.keys(TRAITS).filter(k => u.def[k] && knows(u.id)).map(k => `<span class="dim">${TRAITS[k]}</span>`) : [];
  // 弱點：認識的怪，或弱點專精「看穿」
  if (u.side === 'enemy' && (knows(u.id) || B.seeWeak)) { const w = Object.entries(u.st.elem || {}).filter(([, v]) => v > 1).map(([k]) => ELEM_NAME[k] || k); traits.unshift(`<span style="color:#ff9a6a">弱點：${w.join('、') || '沒有'}</span>`); }
  const hp = u.side === 'enemy' ? enemyHpText(u) : `HP ${u.hp}/${u.maxhp}　MP ${u.m.mp}/${heroStats(u.m).mp}`;
  el.innerHTML = `<div class="bi-name">${u.side === 'enemy' ? `<b class="lv ${lvClass(u.lv)}">Lv${u.lv}</b> ` : ''}${u.name}　<small>${hp}</small></div>${[...lines, ...traits].map(l => `<div>${l}</div>`).join('') || '<div class="dim">沒有任何狀態</div>'}`;
  el.classList.remove('hidden');
}
function hideInfo() { $('b-info').classList.add('hidden'); B.tapInfo = null; }

// 通用選單：items = [{label, sub, hint, disabled, pick, focus}]
function menu(title, items, back, opt = {}) {
  const el = $('b-menu');
  B.menu = items ? { items, back, sel: Math.max(0, items.findIndex(i => !i.disabled)), cols: opt.cols || 2 } : null;
  el.innerHTML = '';
  el.classList.toggle('one-col', (opt.cols || 2) === 1);
  if (title !== '查看') hideInfo();
  if (!items) return;
  el.insertAdjacentHTML('beforeend', `<div class="b-title">${title}${back && !document.body.classList.contains('touch') ? '　<span class="dim">（Esc 返回）</span>' : ''}</div>`);
  items.forEach((it, i) => {
    const b = document.createElement('button'); b.className = 'b-item'; b.disabled = !!it.disabled;
    const ic = BATTLE_ICON[it.label] != null ? `<i class="bico" style="--i:${BATTLE_ICON[it.label]}"></i>` : '';
    b.innerHTML = `<span>${ic}${it.label}</span><small>${it.sub || ''}</small>`;
    b.onclick = () => { if (!it.disabled) { B.menu.sel = i; menuSel(); sfx('ok'); it.pick(); } };
    b.onmouseenter = () => { if (!it.disabled) { B.menu.sel = i; menuSel(); } };
    el.appendChild(b);
  });
  if (!items.length) el.insertAdjacentHTML('beforeend', '<div class="b-hint">（什麼都沒有）</div>');
  if (back && document.body.classList.contains('touch')) {
    const b = document.createElement('button'); b.className = 'b-item b-back'; b.innerHTML = '<span class="dim">← 返回</span>'; b.onclick = () => { sfx('back'); back(); }; el.appendChild(b);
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
  if (B.waitKey) {
    // 結算畫面的熟練度二選一：方向鍵選、Enter 決定；沒有游標時 Enter 就是繼續
    const pf = document.querySelector('#b-result .br-prof');
    if (pf && pf.querySelector('[data-pp]')) {
      const dir = KN_DIR[k]; if (dir) return knMove(pf, dir[0], dir[1], '[data-pp]');
      if ([' ', 'Enter', 'z', 'e'].includes(k) && knPress(pf)) return;
    }
    if ([' ', 'Enter', 'z', 'e', 'Escape', 'x', 'Backspace'].includes(k)) { knReset(); const f = B.waitKey; B.waitKey = null; f(); }
    return;
  }
  const m = B.menu; if (!m) return;
  const n = m.items.length, step = d => { if (!n) return; let i = m.sel; do { i = (i + d + n) % n; } while (m.items[i].disabled && i !== m.sel); m.sel = i; menuSel(); sfx('cursor'); };
  // 選單排成兩欄：上下一次跳兩格，左右一次一格
  const two = m.cols === 2 && n > 2;
  if (['ArrowUp', 'w'].includes(k)) step(two ? -2 : -1);
  else if (['ArrowDown', 's'].includes(k)) step(two ? 2 : 1);
  else if (['ArrowLeft', 'a'].includes(k)) step(-1);
  else if (['ArrowRight', 'd'].includes(k)) step(1);
  else if ([' ', 'Enter', 'z', 'e'].includes(k)) { const it = m.items[m.sel]; if (it && !it.disabled) { sfx('ok'); it.pick(); } }
  else if (['Escape', 'x', 'Backspace'].includes(k) && m.back) { sfx('back'); m.back(); }
}
// 點畫面上的敵人也能選
function battleTap(cx, cy) {
  if (B.waitKey) { const f = B.waitKey; B.waitKey = null; f(); return; }
  const x = cx * (window.devicePixelRatio || 1) / B.scale, y = cy * (window.devicePixelRatio || 1) / B.scale;
  // 手機沒有滑鼠移上去：不是在選目標時，點角色或怪物就顯示他的狀態，再點一次或點空白處收起來
  if (!B.pickFrom && document.body.classList.contains('touch')) {
    const u = [...B.enemies, ...B.party].find(u => u.alive && u.x && Math.abs(x - u.x) < (u.fw || 30) / 2 + 6 && y > u.y - (u.fh || 46) - 16 && y < u.y + 8);
    return tapInfo(u);
  }
  if (!B.pickFrom || !B.menu) return;
  for (const e of B.pickFrom) if (Math.abs(x - e.x) < e.fw / 2 + 6 && y > e.y - e.fh - 6 && y < e.y + 6) {
    const i = B.menu.items.findIndex(it => it.label === e.name);
    if (i >= 0) { B.menu.sel = i; menuSel(); sfx('ok'); B.menu.items[i].pick(); }
    return;
  }
}
// 手機點一下看狀態（「查看」選單開著時不動它）
function tapInfo(u) {
  if (B.menu && $('b-menu').querySelector('.b-title')?.textContent.startsWith('查看')) return;
  if (!u || B.tapInfo === u) { B.tapInfo = null; hideInfo(); return; }
  B.tapInfo = u; showInfo(u);
}
function waitConfirm() { return new Promise(r => B.waitKey = r); }

// ---------- 行動 ----------
// 背水一戰生效中？（HP 低於門檻；「餘勁」：回到門檻以上後多留幾回合）
function lsOn(u) {
  if (!u || u.side !== 'party' || !hasPassive(u, 'lastStand')) return false;
  if (u.hp < u.maxhp * (0.3 + pm(u, 'lastStand', 'lsTh'))) { u.lsTurn = B.turn; return true; }
  const ln = pm(u, 'lastStand', 'lsLinger'); return !!ln && u.lsTurn != null && B.turn - u.lsTurn <= ln;
}
// 背水一戰「喘口氣」：每場第一次進入低血回一點
function lsHealCheck(t) {
  const h = t.side === 'party' && t.hp > 0 && !t.lsHealed && hasPassive(t, 'lastStand') && pm(t, 'lastStand', 'lsHeal');
  if (!h || t.hp >= t.maxhp * (0.3 + pm(t, 'lastStand', 'lsTh'))) return;
  t.lsHealed = true; const amt = Math.round(t.maxhp * h); t.hp = Math.min(t.maxhp, t.hp + amt); popup(t.x, t.y - 66, '+' + amt, '#7fe07a', 0.9);
}
// matk：指定魔攻（卷軸用）；我方的魔法會乘上魔法親和度
function calcDamage(a, t, power, kind = 'phys', elem = null, matk = null, o = {}) {
  const A = eff(a), D = eff(t);
  let atk = kind === 'phys' ? A.atk : (matk ?? A.matk);
  const lsA = kind === 'phys' && lsOn(a);
  if (lsA) { atk *= 1.3 + pm(a, 'lastStand', 'lsPow'); profGain(a, 'lastStand'); }   // 背水一戰
  if (a.nextBoost) { power *= 1 + a.nextBoost; a.nextBoost = 0; }                    // 看破後的下一招
  if (kind !== 'phys') atk *= a.st.affMul || 1;
  // 快手（盜賊）：比目標快越多，物理傷害越高（每快 5 點 +5%，最多 +30%）
  let qh = 0, qhPierce = 0;
  if (kind === 'phys' && a.side === 'party' && hasPassive(a, 'quickHands')) {
    const Q = k => pm(a, 'quickHands', k), gap = A.spd - D.spd;
    if (gap >= 5) {
      qh = Math.min(0.3 + Q('qhCap'), Math.floor(gap / 5) * (0.05 + Q('qhPer'))) * (Q('qhOpen') && B.turn === 1 ? 2 : 1);
      if (gap >= 20) qhPierce = Q('qhPierce');
      profGain(a, 'quickHands');
      if (Q('qhMp') && !a.qhMpUsed) { a.qhMpUsed = true; gainMp(a, Q('qhMp')); }
    }
  }
  const qhFast = kind === 'phys' && a.side === 'party' && pm(a, 'quickHands', 'qhFast') && hasPassive(a, 'quickHands') && B.enemies.every(e => !e.alive || eff(e).spd < A.spd) ? pm(a, 'quickHands', 'qhFast') : 0;
  const blindCrit = t.side === 'enemy' && hasSt(t, 'blind') ? pm(a, 'sand', 'blindCrit') : 0;   // 撒沙「迷眼」
  const def = (kind === 'phys' ? D.def : D.mdef) * (1 - Math.min(0.9, (o.pierce || 0) + qhPierce));
  let dr = t.st.dr || 0;
  if (kind === 'phys' && t.side === 'party' && B.smoke && B.turn <= B.smoke.end) dr += B.smoke.dr;   // 煙霧彈「煙幕」
  if (t.guard) dr += 0.5;
  if (t.tauntDr && hasSt(t, 'taunt')) dr += t.tauntDr;                 // 挑釁：減傷
  if (hasSt(t, 'drUp')) dr += stPow(t, 'drUp');
  if (hasSt(t, 'immovable')) dr += stPow(t, 'immovable');               // 不動如山
  if (t.side === 'party' && t.charging) dr += pm(t, 'mightyHammer', 'chargeDr');   // 千鈞錘「穩住」                         // 救援「護住」、神佑「穩住」
  if (t.tiredDr && t.restTurn === B.turn) dr += t.tiredDr;             // 斷鋼斬：硬撐
  if (lsOn(t)) dr += pm(t, 'lastStand', 'lsDr');                       // 背水一戰：咬牙
  dr = Math.min(0.75, dr);                       // 減傷上限 75%
  const el = elem && t.st.elem && t.st.elem[elem] || 1;
  const blind = kind === 'phys' && hasSt(a, 'blind');
  // 魔法師的被動：弱點專精（打到弱點）、趁虛而入（敵人有異常狀態，只有魔法）
  const wp = el > 1 && hasPassive(a, 'weakPoint'), ex = kind !== 'phys' && hasPassive(a, 'exploit') && afflicted(t, pm(a, 'exploit', 'exDebuff'));
  if (a.boostNow) power *= 1 + a.boostNow;
  // 看破（看出破綻）：敵人物防被降低時，爆擊率 +15%（熟練度：必中要害＝這次行動第一下必定爆擊）
  const ins = a.side === 'party' && hasPassive(a, 'insight') && hasSt(t, 'defDown');
  const insFirst = ins && pm(a, 'insight', 'insFirst') && !a.insFirstUsed;
  if (insFirst) a.insFirstUsed = true;
  const noCrit = t.side === 'party' && heavyOn(t) >= 1 && pm(t, 'heavyArmor', 'haNoCrit');   // 重甲：不會被爆擊
  const sharpCrit = (a.sts && a.sts.dmgUp && a.sts.dmgUp.crit) || 0, forgeCrit = (a.sts && a.sts.forged && a.sts.forged.crit) || 0;   // 磨刀、臨陣鍛造的爆擊率
  const stunned = t.side === 'enemy' && hasSt(t, 'stun');
  const crit = !blind && !noCrit && (o.forceCrit || insFirst || Math.random() < a.st.crit + (o.crit || 0) + (lsA ? pm(a, 'lastStand', 'lsCrit') : 0) + (ex ? pm(a, 'exploit', 'exCrit') : 0) + (ins ? 0.15 + pm(a, 'insight', 'insCrit') : 0) + qhFast + blindCrit + sharpCrit + forgeCrit + (o.undeadCrit && t.def && t.def.undead ? 1 : 0));
  let d = atk * power * 100 / (100 + def) * (1 - dr) * el * (crit ? a.st.critDmg + (o.critDmg || 0) + (ins ? pm(a, 'insight', 'insCd') : 0) + (t.crack && hasSt(t, 'defDown') ? t.crack : 0) : 1);   // 碎甲擊「裂縫」
  if (qh) d *= 1 + qh;                                                 // 快手
  if (a.icWeak) d *= 1 - a.icWeak;                                     // 迎擊「牽制」
  if (stunned && kind === 'phys' && t.stVuln) d *= 1 + t.stVuln;      // 震擊「站不穩」
  if (stunned && a.side === 'party' && a.m && a.m.id === 'smith') d *= 1 + pm(a, 'stagger', 'stPress');   // 震擊「重壓」
  if (hasSt(a, 'dmgUp')) d *= 1 + stPow(a, 'dmgUp');                  // 振奮、鼓舞：下一次行動傷害 +
  if (o.exec && t.hp < t.maxhp * 0.3) d *= 1 + o.exec;                // 斬殺
  if (wp) d *= 1.2 + pm(a, 'weakPoint', 'wpPow');                      // 弱點專精
  if (ex) d *= 1.2 + pm(a, 'exploit', 'exPow');                        // 趁虛而入
  if (o.half) d *= 0.5;                                                // 看破：卸力
  if (t.shieldPct) { d *= 1 - t.shieldPct; t.shieldPct = 0; popup(t.x, t.y - (t.fh || 46) - 18, '護盾', '#9fd0ff', 0.8); }
  if (blind) d *= 1 - stPow(a, 'blind');
  d *= 0.92 + Math.random() * 0.16;              // 一點點浮動
  if (kind === 'phys') {
    if (t.def && t.def.physMul) d *= t.def.physMul;               // 虛體
    if (hasSt(t, 'stone')) d *= 1 - stPow(t, 'stone');           // 石化
    if (hasSt(t, 'guardUp')) { d *= 1 - stPow(t, 'guardUp'); delete t.sts.guardUp; popup(t.x, t.y - (t.fh || 46) - 18, '擋住了', '#9fd0ff', 0.8); }
  } else if (hasSt(t, 'mbarrier')) d *= 1 - stPow(t, 'mbarrier');
  if (t.def && t.def.boss && B.enemies.some(x => x.alive && x.def.shieldBoss)) d *= 0.3;   // 藍水晶在：守衛幾乎打不動
  if (t.def && t.def.hard && kind === 'phys' && !crit) d = 1;   // 很硬：只有爆擊、魔法打得動
  let dmg = Math.max(1, Math.round(d)), shieldHit = 0;
  // 聖盾：先扣護盾，扣完才扣 HP
  const sh = t.sts && t.sts.holyShield;
  if (sh && sh.pow > 0) { shieldHit = Math.min(sh.pow, dmg); sh.pow -= shieldHit; dmg -= shieldHit; popup(t.x, t.y - (t.fh || 46) - 18, `護盾 −${shieldHit}`, '#ffe08a', 0.8); if (sh.pow <= 0) { delete t.sts.holyShield; if (sh.reflect) t.reflectTo = { who: a, matk: sh.reflect }; } }
  return { dmg, crit, el, wp, ex, ins, shieldHit, qh };
}
function tauntOf(p) { return p.st.taunt * (hasSt(p, 'taunt') ? stPow(p, 'taunt') : 1) * (p.guard ? 0.8 : 1) * (hasSt(p, 'spearWall') ? 0.5 : 1); }   // 槍林：架槍時比較不會被盯上
// 敵人選目標：one＝照嘲諷加權　back＝打後排（不受嘲諷）　random＝隨機
function pickTarget(e, how = 'one') {
  const list = B.party.filter(p => p.alive);
  // 嘲諷：打單體的招一律打嘲諷中的人（打全體、打後排、隨機的招不管）
  const taunters = how === 'one' ? list.filter(p => hasSt(p, 'taunt')) : [];
  if (taunters.length) return taunters.reduce((a, b) => tauntOf(a) >= tauntOf(b) ? a : b);
  if (e && e.def.hunt && how === 'one') {   // 獵殺本能：優先咬快倒的人
    const weak = list.filter(p => p.hp < p.maxhp * 0.3).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp);
    if (weak.length) return weak[0];
  }
  if (how === 'random') return pick(list);
  if (how === 'back' && list.length > 1) { const top = list.reduce((a, b) => tauntOf(a) >= tauntOf(b) ? a : b); return pick(list.filter(p => p !== top)); }
  const sum = list.reduce((s, p) => s + tauntOf(p), 0);
  let r = Math.random() * sum;
  for (const p of list) if ((r -= tauntOf(p)) <= 0) return p;
  return list[list.length - 1];
}
// 被打到：睡著的會醒
function onHit(t) { if (t.m && t.side === 'party') wearEq(t.m, 'armor'); if (hasSt(t, 'sleep')) { clearStatus(t, 'sleep'); popup(t.x, t.y - (t.fh || 46) - 14, '醒了！', '#7ab8ff', 0.8); } }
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
  const cols = style === 'magic' ? [...col, '#fff'] : t.side === 'enemy' && t.id === 'slime' ? ['#b8f060', '#78d030', '#fff'] : t.side === 'enemy' && t.id === 'ruinslime' ? ['#8ac8ff', '#4a90e0', '#fff'] : ['#fff', '#ffe9a0', '#ffd75a'];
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
const ELEM_COLOR = { light: ['#fff3b0', '#ffffff'], fire: ['#ff9a3a', '#ffe08a'], wind: ['#fff27a', '#ffffff'], water: ['#8fdcff', '#ffffff'], null: ['#7ab8ff', '#e0f0ff'] };
async function cast(a, targets, power, elem, label, matk = null, o = {}) {
  wearWeapon(a);
  msg(label ? `${a.name}的${label}！` : `${a.name}的魔力彈！`);
  const col = ELEM_COLOR[elem] || ELEM_COLOR.null;
  a.pose = 'attack'; a.af = 0; a.glow = 1; sfx('charge');
  await wait(label ? 380 : 220);
  a.af = 1; await wait(label ? 260 : 120);
  a.af = 2; await wait(70); a.af = 3;
  const sx = a.x + a.ox + (a.side === 'party' ? -22 : 22), sy = a.y - 30;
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
  const res = [];
  for (const t of targets) {
    if (!t.alive) continue;
    const r = calcDamage(a, t, power, 'magic', elem, matk, o);
    t.hp = Math.max(0, t.hp - r.dmg);
    hitFx(a, t, r, 'magic', col);
    onHit(t);
    if (t.hp > 0) {
      if (o.burnCh && Math.random() < o.burnCh) applyStatus(t, { type: 'burn', pow: 0.05, turns: 2 }, `${a.name}的${label || '魔法'}`, (o.sid || '') + 'Burn');
      if (o.para && Math.random() < o.para) applyStatus(t, { type: 'paralyze', turns: 2 }, `${a.name}的${label || '魔法'}`, (o.sid || '') + 'Para');
      if (o.frost) applyStatus(t, { type: 'slow', pow: 0.3, turns: 2 }, `${a.name}的${label || '魔法'}`, (o.sid || '') + 'Frost');
      if (o.weakCh && Math.random() < o.weakCh) applyStatus(t, { type: 'atkDown', pow: 0.15, turns: 2 }, `${a.name}的${label || '魔法'}（削弱）`, (o.sid || '') + 'Weak');
    }
    if (o.mpHit) gainMp(a, o.mpHit);
    afterPassives(a, t, r);
    res.push({ t, r, killed: t.hp <= 0 });
  }
  renderParty();
  await wait(420);
  a.pose = 'idle'; a.glow = 0;
  for (const t of targets) if (t.hp <= 0 && t.alive) { t.lastFire = elem === 'fire'; await knockOut(t); } else if (t.alive) t.pose = 'idle';
  for (const t of targets) await reflectCheck(t);
  await wait(150);
  return res;
}
// 回 MP（隊友才有 MP 上限）
function gainMp(a, n) {
  if (!a.m || !n) return; const mx = heroStats(a.m).mp; if (a.m.mp >= mx) return;
  a.m.mp = Math.min(mx, a.m.mp + n); popup(a.x, a.y - (a.fh || 46) - 4, 'MP+' + n, '#7ab8ff', 0.8); renderParty();
}
// 敵人身上有沒有「異常狀態」（趁虛而入；熟練度「減益也算」時，數值下降也算）
const afflicted = (t, debuff) => Object.keys(t.sts || {}).some(k => STATUS[k].bad) || (debuff && (t.mods || []).some(m => STATUS[m.type].bad));
// 打中之後：弱點專精、趁虛而入的附帶效果（熟練度）
function afterPassives(a, t, r) {
  if (r.ins) {
    profGain(a, 'insight');
    if (r.crit) {
      const P = k => pm(a, 'insight', k);
      if (P('insMp')) gainMp(a, P('insMp'));
      if (P('insShred') && t.hp > 0) applyStatus(t, { type: 'defDown', pow: P('insShred'), turns: 2 }, `${a.name}的看破（破綻擴大）`, 'insShred');
    }
  }
  if (r.crit && a.side === 'party' && hasPassive(a, 'insight') && pm(a, 'insight', 'insNext')) a.nextBoost = pm(a, 'insight', 'insNext');   // 看破「乘勝追擊」
  if (r.wp) {
    const P = k => pm(a, 'weakPoint', k); profGain(a, 'weakPoint');
    if (P('wpMp')) gainMp(a, P('wpMp'));
    if (P('wpNext')) a.boostNext = Math.max(a.boostNext || 0, P('wpNext'));
    if (P('wpChain') && !a.chainUsed && a.cdAt) { a.chainUsed = true; for (const k in a.cdAt) if (a.cdAt[k] > B.turn) a.cdAt[k]--; }
    if (P('wpStun') && t.hp > 0 && Math.random() < P('wpStun')) applyStatus(t, { type: 'stun', turns: 1 }, `${a.name}的弱點專精`, 'wpStun');
  }
  if (r.ex) {
    const P = k => pm(a, 'exploit', k); profGain(a, 'exploit');
    if (P('exMp')) gainMp(a, P('exMp'));
    if (P('exExtend') && !t.exExt && t.hp > 0) { const k = Object.keys(t.sts || {}).find(x => STATUS[x].bad && x !== 'stun'); if (k) { t.sts[k].turns++; t.exExt = true; popup(t.x, t.y - (t.fh || 40) - 26, STATUS[k].name + ' +1', STATUS[k].col, 0.8); } }
    if (P('exReap') && t.hp <= 0) gainMp(a, P('exReap'));
  }
}

// 出手一次武器磨損 1（同一回合打很多下只算一次）
function wearWeapon(a) { if (a.m && a.side === 'party' && a.woreAt !== B.turn) { a.woreAt = B.turn; wearEq(a.m, 'weapon'); } }
async function strike(a, t, power, kind, label, status = null, o = {}) {
  wearWeapon(a);
  if (a.side === 'enemy' && t.side === 'party' && await interceptCheck(a, [t])) return;   // 迎擊、槍林：刺倒了就來不及出手
  const dir = a.side === 'party' ? -1 : 1;
  if (!o.noMsg) msg(label ? `${a.name}的${label}！` : `${a.name}的攻擊！`);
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
  if (a.side === 'party') { a.af = 1; await wait(35); a.af = 2; } else a.pose = a.useSpecial ? 'special' : 'attack';
  const style = a.side === 'party' ? 'slash' : ['hornwolf', 'bat', 'gargoyle'].includes(a.id) ? 'bite' : a.id === 'skeleton' ? 'slash' : 'blunt';
  // 飛行的怪：物理攻擊可能被閃開
  const miss = a.side === 'party' && kind === 'phys' && !o.sure && t.def && t.def.evade && Math.random() < t.def.evade;
  let r = { dmg: 0 };
  if (miss) { sfx('swing'); popup(t.x, t.y - (t.fh || 40) - 6, '閃開了', '#c8d0e0', 0.9); tween(200, k => t.ox = -14 * Math.sin(Math.PI * k)); }
  else {
    r = calcDamage(a, t, power, kind, o.elem || null, null, o);
    t.hp = Math.max(0, t.hp - r.dmg);
    lsHealCheck(t);
    hitFx(a, t, r, style);
    onHit(t);
    if (status && t.hp > 0) applyStatus(t, status, label ? `${a.name}的${label}` : a.name, label || 'attack');
    // 吸血：招式本身（大蝙蝠）或裝備的附加屬性
    if (o.stun && t.hp > 0 && Math.random() < o.stun) applyStatus(t, { type: 'stun' }, a.name, 'profStun');
    if (o.armor && t.hp > 0) applyStatus(t, { type: 'defDown', pow: o.armor, turns: 2 }, `${a.name}的破甲`, 'slashArmor');
    if (a.side === 'party' && kind === 'phys' && t.hp > 0 && hasSt(a, 'forged') && t.side === 'enemy') applyStatus(t, { type: 'defDown', pow: stPow(a, 'forged'), turns: 2 }, `${a.name}的鍛造武器`, 'forged');   // 臨陣鍛造
    if (a.side === 'party' && kind === 'phys' && t.hp > 0 && t.side === 'enemy' && hasPassive(a, 'stagger')) await staggerCheck(a, t);   // 震擊
    if (o.critArmor && r.crit && t.hp > 0) applyStatus(t, { type: 'defDown', pow: o.critArmor, turns: 2 }, `${a.name}的割傷`, 'daggerCut');
    if (t.hp >= 0) afterPassives(a, t, r);
    if (t.side === 'party' && t.hp > 0 && a.side === 'enemy') tauntedHit(t);
    if (o.mpHit && a.m) { const mx = heroStats(a.m).mp; if (a.m.mp < mx) { a.m.mp = Math.min(mx, a.m.mp + o.mpHit); popup(a.x, a.y - (a.fh || 46) - 4, 'MP+' + o.mpHit, '#7ab8ff', 0.8); } }
    const dr = a.side === 'enemy' ? (a.drainNow || 0) : (a.st.drain || 0) + (o.drain || 0);
    if (dr > 0 && a.alive) { const h = Math.max(1, Math.round(r.dmg * dr)); a.hp = Math.min(a.maxhp, a.hp + h); popup(a.x, a.y - (a.fh || 46) - 4, '+' + h, '#7fe07a', 0.9); }
  }
  a.lastDmg = r.dmg;
  renderParty();
  await wait(r.crit ? 170 : 90);
  // 目標被擊退
  tween(260, k => t.ox = dir * (r.crit ? 14 : 8) * Math.sin(Math.PI * Math.min(1, k * 1.3)) * (1 - k * 0.5));
  if (a.side === 'party') a.af = 3;
  await wait(170);
  // 跳回原位
  const ox0 = a.ox, oy0 = a.oy;
  await tween(200, k => { a.ox = ox0 * (1 - ease(k)); a.oy = oy0 * (1 - ease(k)); });
  a.ox = 0; a.oy = 0; a.pose = 'idle'; a.glow = 0; t.ox = 0; a.useSpecial = false; a.drainNow = 0;
  await wait(200);
  if (t.hp <= 0) { t.lastFire = false; await knockOut(t); }
  else t.pose = t.guard ? 'guard' : 'idle';
  await reflectCheck(t);
  // 反擊：鐵壁反擊（必定）
  const wall = hasSt(t, 'ironwall');
  if (!miss && a.side === 'enemy' && t.side === 'party' && t.alive && a.alive && !B.countering && wall) {
    B.countering = true; popup(t.x, t.y - 60, '反擊', '#ffd75a', 0.9);
    try { await strike(t, a, 1.2 * (1 + pm(t, 'ironWall', 'counter')), 'phys', null, null, { stun: pm(t, 'ironWall', 'counterStun') }); }   // 鐵壁反擊 ×1.2（熟練度會加）
    finally { B.countering = false; }
  }
}
// 聖盾「反彈」：護盾被打破時，對攻擊者造成魔攻 ×1.0 的聖傷害
async function reflectCheck(t) {
  const rf = t.reflectTo; if (!rf) return; t.reflectTo = null;
  const e = rf.who; if (!e || !e.alive || e.side !== 'enemy') return;
  const el = (e.st.elem && e.st.elem.light) || 1, d = Math.max(1, Math.round(rf.matk * 100 / (100 + eff(e).mdef) * el));
  e.hp = Math.max(0, e.hp - d); e.flash = 1; sfx('zap'); popup(e.x, e.y - (e.fh || 40) - 6, String(d), '#ffe08a', 1);
  msg(`聖盾碎裂的光反彈到${e.name}身上！`); renderParty(); await wait(450);
  if (e.hp <= 0) await knockOut(e);
}
// 震擊（葛倫的被動）：物理攻擊 15% 機率讓敵人暈眩（熟練度：機率、站不穩、回氣、震裂、餘波）
async function staggerCheck(a, t) {
  const Q = k => pm(a, 'stagger', k);
  if (Math.random() >= 0.15 + Q('stCh')) return;
  if (!applyStatus(t, { type: 'stun' }, `${a.name}的震擊`, 'stagger')) return;
  profGain(a, 'stagger');
  if (Q('stVuln')) t.stVuln = Q('stVuln');
  if (Q('stMp')) gainMp(a, Q('stMp'));
  if (Q('stDef')) applyStatus(t, { type: 'defDown', pow: Q('stDef'), turns: 2 }, `${a.name}的震裂`, 'stDef');
  if (Q('stEcho')) { const ls = B.enemies.filter(targetable), n = ls[(ls.indexOf(t) + 1) % ls.length]; if (n && n !== t) applyStatus(n, { type: 'stun', chance: Q('stEcho') }, `${a.name}的餘波`, 'stagger'); }
}
// 被盯上（堅守、不動如山）時被打：回氣（熟練度）、重甲的熟練度累積
function tauntedHit(t) {
  if (!hasSt(t, 'taunt')) return;
  if (t.tauntMp) gainMp(t, t.tauntMp);
  if (heavyOn(t) >= 1) {
    profGain(t, 'heavyArmor');
    if (pm(t, 'heavyArmor', 'haMp') && t.haMpTurn !== B.turn) { t.haMpTurn = B.turn; gainMp(t, pm(t, 'heavyArmor', 'haMp')); }
  }
}
// 迎擊（洛克的被動）／槍林（架勢）：敵人要打隊友時，洛克先刺牠一下；刺倒的敵人來不及出手（回傳 true）
async function interceptCheck(e, targets) {
  if (B.countering || !e.alive || e.side !== 'enemy' || !B.party) return false;
  for (const p of B.party) {
    if (!p.alive || !p.m || !targets.some(t => t.side === 'party' && t !== p)) continue;
    if (hasSt(p, 'sleep') || hasSt(p, 'stun')) continue;
    const wall = hasSt(p, 'spearWall') && (p.swLeft || 0) > 0;
    let pow, o;
    if (wall) {
      p.swLeft--; pow = stPow(p, 'spearWall'); o = { crit: pm(p, 'spearWall', 'crit'), noMsg: true };
    } else {
      if (!hasPassive(p, 'intercept')) continue;
      const Q = k => pm(p, 'intercept', k);
      if (p.icTurn !== B.turn) { p.icTurn = B.turn; p.icN = 0; }
      if (p.icN >= 1 + Q('icTimes')) continue;
      if (Math.random() >= 0.25 + Q('icCh') + (p.spearReady ? pm(p, 'spearAttack', 'spearReady') : 0)) continue;
      p.icN++; pow = 0.6 + Q('icPow'); o = { crit: Q('crit'), noMsg: true }; profGain(p, 'intercept');
    }
    B.countering = true; popup(p.x, p.y - 60, wall ? '槍林' : '迎擊', '#ffd75a', 0.9);
    msg(`${e.name}衝向隊友——${p.name}的長槍先刺了過去！`);
    p.icNow = wall ? 'spearWall' : 'intercept';
    try { await strike(p, e, pow, 'phys', null, null, o); } finally { B.countering = false; p.icNow = null; }
    if (!e.alive) { msg(`${e.name}還沒出手就被刺倒了！`); await wait(400); return true; }
    if (!wall) {
      if (pm(p, 'intercept', 'icWeak')) e.icWeak = pm(p, 'intercept', 'icWeak');
      if (pm(p, 'intercept', 'icBreak')) applyStatus(e, { type: 'defDown', pow: pm(p, 'intercept', 'icBreak'), turns: 2 }, `${p.name}的破勢`, 'icBreak');
    }
    return false;
  }
  return false;
}
async function knockOut(t) {
  // 劇毒之霧「擴散」：倒下時毒傳給一隻還沒中毒的
  const sp = t.side === 'enemy' && t.sts && t.sts.poison && t.sts.poison.spread;
  if (sp) { const n = B.enemies.find(e => e !== t && targetable(e) && !hasSt(e, 'poison')); if (n) { const ok = applyStatus(n, { type: 'poison', pow: sp.pow, turns: sp.turns }, '擴散的毒', 'poisonMist'); if (ok && n.sts.poison) n.sts.poison.spread = sp; } }
  t.alive = false; t.sts = {}; t.mods = []; t.charging = null; t.downed = false;
  // 骷髏兵：散架，下一回合可能組回來（被火打倒的不會）
  if (t.side === 'enemy' && t.def.revive && !t.revived && !t.lastFire && !t.begging && Math.random() < t.def.revive) {
    t.collapsed = true; t.pose = 'hurt'; sfx('thud');
    msg(`${t.name}散成了一堆骨頭……`); await tween(300, k => t.sink = k * 6); await wait(500);
    return;
  }
  if (t.side === 'enemy') {
    t.killed = true;
    bookOf(t.id).kills++;
    if (typeof questKill === 'function') questKill(t.id);
    if (t.begging) { S.rep = S.rep || {}; S.rep.ruthless = (S.rep.ruthless || 0) + 1; }
    msg(`打倒了${t.name}！`);
    if (t.def.boss) for (const c of B.enemies) if (c.alive && c.def.shieldBoss) { c.alive = false; c.alpha = 0.4; tween(400, k => c.alpha = 0.4 * (1 - k)); }   // 頭目倒下，水晶跟著碎掉
    if (t.def.shieldBoss && !B.enemies.some(x => x.alive && x.def.shieldBoss)) { await wait(500); msg('藍水晶全碎了！守衛的保護消失了！'); sfx('crit'); B.flashScreen = 0.5; await wait(700); }
    if (t.stolen) { S.gold += t.stolen; popup(t.x, t.y - 40, '+' + t.stolen + 'G', '#ffd75a', 0.9); }
    sfx('die');
    for (let i = 0; i < 6; i++) { t.flash = i % 2 ? 0 : 1; await wait(50); }
    // 化成光點消散
    const h = t.fh || 40;
    for (let i = 0; i < 26; i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * t.fw * 0.7, y: t.y - Math.random() * h, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 60, t: 0, life: 0.5 + Math.random() * 0.5, c: ['#fff', '#e8e0ff', '#c8b8ff'][i % 3], s: Math.random() < 0.4 ? 2 : 1, g: -20 });
    await tween(380, k => { t.alpha = 1 - k; t.sink = k * 6; t.flash = 1 - k; });
    t.alpha = 0;
    if (t.stolen) { msg(`拿回了被偷走的 ${t.stolen} 金幣！`); t.stolen = 0; await wait(500); }
    await allyReact(t);
  } else {
    sfx('down'); t.pose = 'ko'; msg(`${t.name}倒下了……`); await wait(700);
  }
  await wait(200);
}

async function doAction(a) {
  const p = a.actor;
  if (a.type === 'enemy') return enemyAct(p);
  if (a.type === 'sleep') return;
  if (a.type === 'rest') { msg(`${p.name}還在喘氣，動不了。`); await wait(600); return; }
  // 冷卻：cd 1＝下一次輪到自己不能用，再下一次就可以（記「第幾回合起可以再用」）
  if (a.type === 'skill' && p.m && skillCd(p.m, a.skill)) { p.cdAt = p.cdAt || {}; p.cdAt[a.skill.id] = B.turn + skillCd(p.m, a.skill) + 1; }
  // 弱點專精「乘勝追擊」：上一招打到弱點，這一招威力 +；「連鎖」一次行動只算一次
  if (p.side === 'party') { p.boostNow = p.boostNext || 0; p.boostNext = 0; p.chainUsed = false; p.insFirstUsed = false; p.qhMpUsed = false; p.spearReady = false; }
  // 槍林：輪到洛克就收槍（熟練度「餘勢」：下一次攻擊 +20%）
  if (p.side === 'party' && hasSt(p, 'spearWall')) { delete p.sts.spearWall; p.swLeft = 0; if (pm(p, 'spearWall', 'swAfter')) p.nextBoost = pm(p, 'spearWall', 'swAfter'); }
  // 隕石「餘震」：上一次的隕石，這次輪到時自動再打一次全體
  if (p.aftershock) { const q = p.aftershock; p.aftershock = null; const ts = B.enemies.filter(targetable); if (ts.length) await cast(p, ts, q.power, q.elem, '餘震'); if (enemiesGone()) return; }
  // 混亂：可能打到隨機的人（包括自己人）
  if (hasSt(p, 'confuse') && (a.type === 'attack' || a.type === 'skill' && a.skill.target === 'enemy') && Math.random() < stPow(p, 'confuse')) {
    a.target = pick([...B.party, ...B.enemies].filter(u => u.alive && u !== p));
    msg(`${p.name}混亂了，搞不清楚方向！`); popup(p.x, p.y - 56, '混亂', STATUS.confuse.col, 0.85); await wait(500);
  }
  if (a.type === 'attack') profGain(p, p.m ? atkProf(p.m) : 'attack'); else if (a.type === 'skill') profGain(p, a.skill.id);
  if (a.type === 'guard') { p.pose = 'guard'; sfx('guard'); p.flash = 0.5; msg(`${p.name}擺出防禦姿勢。`); await wait(550); return; }
  // 回復魔法（治療、祝福；熟練度：治療量、大成功、驅毒、振奮、魔防加護、鼓舞；被動：神佑）
  if (a.type === 'skill' && a.skill.type === 'heal') {
    p.m.mp -= skillMp(p.m, a.skill); renderParty();
    const sid = a.skill.id, P = k => pm(p, sid, k), all = a.skill.target === 'allAlly';
    const targets = all ? B.party.filter(q => q.alive) : [a.target && a.target.alive ? a.target : p];
    msg(`${p.name}的${a.skill.name}！`);
    p.pose = 'attack'; p.af = 0; p.glow = 1; sfx('charge'); await wait(380); p.af = 1; await wait(200);
    sfx('heal');
    const big = P('hcrit') && Math.random() < P('hcrit');
    if (big) popup(p.x, p.y - 70, '大成功', '#ffe08a', 0.9);
    for (const t of targets) {
      let amt = (p.st.matk * a.skill.power + 10) * p.st.affMul * (1 + P('pow')) * (big ? 1.5 : 1);
      // 神佑：治療 HP 低於 30% 的隊友 +30%
      const bs = hasPassive(p, 'blessing') && t.hp < t.maxhp * (0.3 + pm(p, 'blessing', 'bsTh'));
      if (bs) {
        const Q = k => pm(p, 'blessing', k); profGain(p, 'blessing');
        amt *= 1.3 + Q('bsPow');
        if (Q('bsMiracle') && !p.miracleUsed) { p.miracleUsed = true; amt *= 2; popup(t.x, t.y - 72, '奇蹟', '#ffe08a', 0.9); }
        if (Q('bsDr')) applyStatus(t, { type: 'drUp', pow: Q('bsDr'), turns: 1 }, `${p.name}的神佑`, 'bsDr');
        if (Q('bsWard')) applyStatus(t, { type: 'ward', pow: 1, turns: 1 }, `${p.name}的神佑`, 'bsWard');
        if (Q('bsMp')) gainMp(p, Q('bsMp'));
      }
      const before = t.hp; t.hp = Math.min(t.maxhp, t.hp + Math.round(amt));
      popup(t.x, t.y - 50, '+' + (t.hp - before), '#7fe07a');
      for (let i = 0; i < 12; i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * 24, y: t.y - Math.random() * 40, vx: 0, vy: -20 - Math.random() * 30, t: 0, life: 0.7, c: ['#fff6a0', '#fff'][i % 2], s: 1, g: -10 });
      if (P('cleansePsn') && hasSt(t, 'poison')) { clearStatus(t, 'poison'); popup(t.x, t.y - 66, '毒解掉了', '#c08aff', 0.8); }
      if (P('cheer')) applyStatus(t, { type: 'dmgUp', pow: P('cheer'), turns: 2 }, `${p.name}的${a.skill.name}`, sid + 'Cheer');
      if (P('mdefUp')) applyStatus(t, { type: 'mdefUp', pow: P('mdefUp'), turns: 2 }, `${p.name}的${a.skill.name}`, sid + 'Mdef');
    }
    renderParty(); await wait(700); p.pose = 'idle'; p.glow = 0; return;
  }
  // 救援：倒下（還沒真正死亡）的隊友站起來（傷痕不清；一場一次）
  if (a.type === 'skill' && a.skill.type === 'revive') {
    const P = k => pm(p, 'rescue', k);
    let t = a.target; if (!t || t.alive || t.dead) t = B.party.find(q => !q.alive && !q.dead);
    p.m.mp -= skillMp(p.m, a.skill); renderParty();
    msg(`${p.name}的${a.skill.name}！`);
    p.pose = 'attack'; p.af = 0; p.glow = 1; sfx('charge'); await wait(500); p.af = 1;
    if (!t) { msg('沒有倒下的隊友……'); await wait(500); p.pose = 'idle'; p.glow = 0; return; }
    p.rescues = (p.rescues || 0) + 1;
    sfx('heal'); B.flashScreen = 0.3;
    t.alive = true; t.hp = Math.max(1, Math.round(t.maxhp * (0.2 + P('rvHp')))); t.pose = 'idle'; t.flash = 1; t.sts = {}; t.mods = [];
    trustAdd(t.m, 2);   // 倒下時被救起來：信任 +2
    for (let i = 0; i < 20; i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * 30, y: t.y - Math.random() * 50, vx: 0, vy: -30 - Math.random() * 40, t: 0, life: 0.9, c: ['#fff6a0', '#fff', '#ffe08a'][i % 3], s: 1, g: -10 });
    popup(t.x, t.y - 50, '+' + t.hp, '#7fe07a');
    msg(`${t.name}站起來了！`);
    if (P('rvDr')) applyStatus(t, { type: 'drUp', pow: P('rvDr'), turns: 1 }, `${p.name}的救援`, 'rvDr');
    if (P('rvMp') && t.m) gainMp(t, Math.round(heroStats(t.m).mp * P('rvMp')));
    renderParty(); await wait(800); p.pose = 'idle'; p.glow = 0;
    // 熟練度「馬上起身」：救起來的人馬上行動一次
    if (P('rvAct')) { const o = await chooseCommand(t); menu(null); if (o && o !== 'back' && o.type !== 'escape') { await doAction(o); if (t.alive) await endTurn(t); } }
    return;
  }
  // 聖盾：一個隊友的護盾（吸收魔攻 ×2.5 的傷害），同時解除異常狀態
  if (a.type === 'skill' && a.skill.type === 'shield') {
    const P = k => pm(p, 'holyShield', k);
    let t = a.target; if (!t || !t.alive) t = p;
    p.m.mp -= skillMp(p.m, a.skill); renderParty();
    msg(`${p.name}的${a.skill.name}！`);
    p.pose = 'attack'; p.af = 0; p.glow = 1; sfx('charge'); await wait(380); p.af = 1; sfx('buff');
    const hp = Math.round(p.st.matk * a.skill.power * p.st.affMul * (1 + P('pow'))), turns = 3 + P('turns'), reflect = P('reflect') ? Math.round(p.st.matk * p.st.affMul) : 0;
    const give = (u, v) => { applyStatus(u, { type: 'holyShield', pow: v, turns }, `${p.name}的聖盾`, 'holyShield'); if (u.sts.holyShield) u.sts.holyShield.reflect = reflect; u.flash = 1; };
    for (const k of Object.keys(t.sts || {})) if (STATUS[k] && STATUS[k].bad) clearStatus(t, k);
    t.mods = (t.mods || []).filter(m => !STATUS[m.type].bad);
    give(t, hp);
    if (P('twin') && t !== p) give(p, Math.round(hp * P('twin')));
    renderParty(); await wait(700); p.pose = 'idle'; p.glow = 0; return;
  }
  // 撒沙、煙霧彈：讓敵人失明（熟練度：成功率、回合、瞇眼、擴散、煙幕、嗆咳）
  if (a.type === 'skill' && a.skill.type === 'blind') {
    const sid = a.skill.id, P = k => pm(p, sid, k), all = a.skill.target === 'all';
    const targets = all ? B.enemies.filter(targetable) : [a.target && targetable(a.target) ? a.target : B.enemies.find(targetable)].filter(Boolean);
    if (!targets.length) { msg(`${p.name}找不到目標……`); await wait(500); return; }
    p.m.mp -= skillMp(p.m, a.skill); renderParty();
    msg(`${p.name}的${a.skill.name}！`);
    p.pose = 'attack'; p.af = 0; await wait(200); p.af = 2; sfx(all ? 'boom' : 'swing');
    if (all) B.flashScreen = 0.15;
    const cols = all ? ['#9a9aa8', '#c8c8d0', '#6a6a78'] : ['#e8d08a', '#c8a860', '#fff0b8'];
    for (const t of targets) for (let i = 0; i < (all ? 14 : 12); i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * (all ? 50 : 30), y: t.y - (t.fh || 40) * 0.6 + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 20, t: 0, life: 0.6 + Math.random() * 0.4, c: cols[i % 3], s: all ? 2 : 1, g: all ? -10 : 30 });
    await wait(300);
    const turns = a.skill.turns + P('turns'), src = `${p.name}的${a.skill.name}`;
    const blindOne = (t, ch) => {
      if (!applyStatus(t, { type: 'blind', turns, chance: ch }, src, sid)) return false;
      if (P('blindSlow')) applyStatus(t, { type: 'slow', pow: P('blindSlow'), turns }, src, 'sandSlow');     // 撒沙「瞇眼」
      if (P('choke')) applyStatus(t, { type: 'atkDown', pow: P('choke'), turns }, src, 'smokeChoke');        // 煙霧彈「嗆咳」
      return true;
    };
    // 先造成傷害（撒沙 ×0.8、煙霧彈 ×0.4；物理，吃快手、爆擊），活著的再失明
    const knocked = [];
    for (const t of targets) {
      if (a.skill.power) {
        const r = calcDamage(p, t, a.skill.power * (1 + P('pow')), 'phys', null, null, {});
        t.hp = Math.max(0, t.hp - r.dmg); hitFx(p, t, r, 'slash'); onHit(t); renderParty();
        if (t.hp <= 0) { knocked.push(t); continue; }
      }
      blindOne(t, a.skill.chance + P('chance')); await wait(140);
    }
    await wait(250);
    for (const t of knocked) await knockOut(t);
    if (P('sandSpread')) { const o2 = B.enemies.find(e => targetable(e) && !targets.includes(e) && !hasSt(e, 'blind')); if (o2) { blindOne(o2, P('sandSpread')); await wait(140); } }   // 撒沙「擴散」
    if (P('smokeDr')) B.smoke = { dr: P('smokeDr'), end: B.turn + turns };                                                                     // 煙霧彈「煙幕」
    renderParty(); await wait(450); p.pose = 'idle'; return;
  }
  // 魔法（和魔法師的普通攻擊）
  const ranged = HEROES[p.m.id].ranged;
  if (a.type === 'skill' && a.skill.type === 'magic' || a.type === 'attack' && ranged) {
    let targets;
    if (a.type === 'skill' && a.skill.target === 'all') targets = B.enemies.filter(targetable);
    else { let t = a.target; if (!t || !targetable(t)) t = B.enemies.find(targetable); targets = t ? [t] : []; }
    if (!targets.length) { msg(`${p.name}找不到目標……`); await wait(500); return; }
    if (a.type === 'skill') { p.m.mp -= skillMp(p.m, a.skill); renderParty(); }
    // 熟練度（魔法師）：威力、爆擊、無視魔防、附帶狀態、打倒之後的效果
    const sid = a.type === 'skill' ? a.skill.id : atkProf(p.m), P = k => pm(p, sid, k), all = a.type === 'skill' && a.skill.target === 'all';
    const elem = a.type === 'skill' ? a.skill.elem : null, label = a.type === 'skill' ? a.skill.name : null;
    let power = (a.type === 'skill' ? a.skill.power : 1) * (1 + P('pow'));
    if (all && P('focus') && targets.length === 1) power *= 1 + P('focus');   // 落雷「集中」
    const o = { crit: P('crit'), pierce: P('pierce'), critDmg: P('critDmg'), burnCh: P('burnCh'), para: P('para'), frost: P('frost'), mpHit: P('mpHit'), weakCh: P('weakCh'), undeadCrit: P('undeadCrit'), exec: P('exec'), sid };
    const res = await cast(p, targets, power, elem, label, null, o);
    const kills = res.filter(h => h.killed);
    if (P('killMp') && kills.length) gainMp(p, P('killMp') * kills.length);                          // 普攻「回收」
    const others = () => B.enemies.filter(targetable);
    const pickOther = () => { const l = others().filter(t => !targets.includes(t)); return l.length ? pick(l) : others()[0]; };
    if (P('splash') && others().length > (targets.some(targetable) ? 1 : 0)) { const t2 = pickOther(); if (t2) await cast(p, [t2], power * P('splash'), elem, '餘波', null, { sid }); }   // 火焰彈「貫穿」
    if (P('storm') && others().length) await cast(p, [pick(others())], power * P('storm'), elem, '雷暴', null, { sid });                           // 落雷「雷暴」
    if (P('shatter') && kills.length && others().length) await cast(p, [pick(others())], power, elem, '碎冰', null, { sid });                      // 冰槍「碎冰」
    if (P('follow') && Math.random() < P('follow') && others().length) await cast(p, [targets.find(targetable) || others()[0]], power * 0.5, elem, null, null, { sid });   // 普攻「連發」
    if (P('quake')) p.aftershock = { power: power * P('quake'), elem };                              // 隕石「餘震」
    return;
  }
  // 劇毒之霧：全部敵人中毒（熟練度：成功率、毒傷、回合、衰弱、擴散）
  if (a.type === 'skill' && a.skill.type === 'mist') {
    p.m.mp -= skillMp(p.m, a.skill); renderParty();
    const P = k => pm(p, a.skill.id, k);
    msg(`${p.name}的${a.skill.name}！`);
    p.pose = 'attack'; p.af = 0; p.glow = 1; sfx('charge'); await wait(380); p.af = 2; sfx('poison'); B.flashScreen = 0.25;
    for (const t of B.enemies.filter(targetable)) for (let i = 0; i < 10; i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * 40, y: t.y - Math.random() * 40, vx: (Math.random() - 0.5) * 20, vy: -10 - Math.random() * 20, t: 0, life: 0.8 + Math.random() * 0.4, c: ['#8fd16a', '#b07ad8', '#5ea84a'][i % 3], s: 2, g: -10 });
    await wait(350);
    const turns = 3 + P('psnTurns'), pow = Math.round(0.06 * (1 + P('psnPow')) * 1000) / 1000;
    for (const t of B.enemies.filter(targetable)) {
      if (!applyStatus(t, { type: 'poison', pow, turns, chance: 0.7 + P('chance') }, `${p.name}的${a.skill.name}`, 'poisonMist')) continue;
      if (P('weaken')) applyStatus(t, { type: 'atkDown', pow: P('weaken'), turns }, `${a.skill.name}（衰弱）`, 'mistWeak');
      if (P('spread') && t.sts.poison) t.sts.poison.spread = { pow, turns };
      if (t.sts.poison) t.sts.poison.burst = 0.2;   // 毒發：毒自然結束時，再扣目前 HP 的 20%
      await wait(120);
    }
    renderParty(); await wait(400); p.pose = 'idle'; p.glow = 0; return;
  }
  if (a.type === 'attack' || a.type === 'skill' && a.skill.type === 'phys') {
    let t = a.target;
    if (!t || !targetable(t)) t = B.enemies.find(targetable);
    if (!t) { msg(`${p.name}找不到目標……`); await wait(500); return; }
    if (a.type === 'skill') { p.m.mp -= skillMp(p.m, a.skill); renderParty(); }
    // 熟練度：威力、爆擊、無視防禦……
    const sid = a.type === 'skill' ? a.skill.id : atkProf(p.m), P = k => pm(p, sid, k);
    const o = { crit: P('crit'), critDmg: P('critDmg'), pierce: P('pierce'), sure: P('sure'), exec: P('exec'), drain: P('drain'), stun: P('stun'), armor: P('armor'), mpHit: P('mpHit'), critArmor: P('critArmor'), elem: P('holy') ? 'light' : null };
    const sk = a.type === 'skill' ? a.skill : {};
    let power = (sk.power || 1) * (1 + P('pow')), hits = sk.hits || 1;
    if (a.type === 'attack') { p.spearReady = true; if (heavyOn(p) >= 1) power *= 1 + pm(p, 'heavyArmor', 'haHeavy'); }   // 槍兵普攻「架槍」；重甲「沉重」
    // 貫穿：選的那隻 ×1.4，排在後面的兩隻 ×1.0、×0.6（排尾就從頭接）；怪不夠不補
    if (sk.impale) {
      const ls = B.enemies.filter(targetable), i0 = ls.indexOf(t), row = [...ls.slice(i0), ...ls.slice(0, i0)].slice(0, sk.impale.length);
      for (let i = 0; i < row.length; i++) {
        if (!targetable(row[i])) continue;
        await strike(p, row[i], (sk.impale[i] + (i ? P('tailUp') : 0)) * (1 + P('pow')), 'phys', i === 0 ? sk.name : null, null, o);
      }
      return;
    }
    if (P('triple')) { hits = 3; power = 0.7 * (1 + P('pow')); }                                    // 二連擊「三連擊」
    hits += P('hitsUp');                                                                             // 亂舞「第 5 下」
    if (sk.random && P('focus') && B.enemies.filter(targetable).length === 1) power *= 1 + P('focus');   // 亂舞「集中」
    // 致命一擊：一定爆擊；背刺：敵人這回合還沒行動就一定爆擊（熟練度「連鎖」：上次背刺打倒敵人，這次也一定爆擊）
    if (sk.forceCrit) o.forceCrit = true;
    if (P('stunCrit') && hasSt(t, 'stun')) o.forceCrit = true;   // 重錘「碎骨」
    if (sk.backstab && (t.actedTurn !== B.turn || p.bsChain)) {
      o.forceCrit = true; p.bsChain = false; popup(p.x, p.y - 64, '背後！', '#ffd75a', 0.85);
      if (P('bsMp')) gainMp(p, P('bsMp'));
    }
    const shred = sk.shred ? sk.shred + P('shred') : 0;
    if (sk.random) { const ls = B.enemies.filter(targetable); if (ls.length) t = pick(ls); }
    let killed = false, landed = 0, t0 = t;
    for (let h = 0; h < hits; h++) {
      if (sk.random && h > 0) { const ls = B.enemies.filter(targetable); if (ls.length) t = pick(ls); }   // 亂舞：每下打隨機敵人
      else if (P('spread') && h > 0) { const ls = B.enemies.filter(targetable); if (ls.length) t = ls[(ls.indexOf(t) + 1) % ls.length]; }   // 亂斬、分砍：換下一個敵人
      if (!t || !targetable(t)) t = B.enemies.find(targetable);
      if (!t) break;
      await strike(p, t, power, 'phys', a.type === 'skill' && h === 0 ? a.skill.name : null, null, o);
      if (p.lastDmg > 0) landed++;
      if (!t.alive) killed = true;
      // 疾風連斬：每刀破甲（物防 −10%，最多 −30%）
      if (shred && t.alive) applyStatus(t, { type: 'defDown', pow: shred, turns: 3, stack: Math.round(shred * 3 * 100) / 100 }, a.skill.name, 'galeCombo');   // 這招自己可以疊
    }
    // 第 4 刀、普攻的追擊
    const more = P('extra') || (P('follow') && Math.random() < P('follow') ? P('followPow') || 0.5 : 0);
    if (more) { if (!t || !targetable(t)) t = B.enemies.find(targetable); if (t) { popup(p.x, p.y - 60, '追擊', '#ffd75a', 0.85); await strike(p, t, power * more, 'phys', null, null, o); if (!t.alive) killed = true; } }
    if (a.type === 'skill' && a.skill.exhaust && !(killed && P('killFresh'))) { p.exhausted = true; p.tiredDr = P('tiredDr'); }
    // 碎甲擊、粉碎：打中後物防下降（熟練度：更多、更久、裂縫、擴散、碎裂）
    if (sk.armorDown && landed) {
      const [pw, tn] = sk.armorDown, turns = tn + P('armorTurns');
      if (t0.alive) { applyStatus(t0, { type: 'defDown', pow: pw + P('armorUp'), turns }, `${p.name}的${sk.name}`, sk.id); if (P('crack')) t0.crack = P('crack'); }
      const ls = B.enemies.filter(targetable), nb = ls.find(e => e !== t0);
      if (P('armorSpread') && nb) applyStatus(nb, { type: 'defDown', pow: P('armorSpread'), turns }, `${p.name}的${sk.name}（擴散）`, sk.id + 'Spread');
      if (P('shard') && killed && nb) applyStatus(nb, { type: 'defDown', pow: P('shard'), turns: 3 }, `${p.name}的碎裂`, 'shard');
    }
    if (P('killMp') && killed) gainMp(p, P('killMp'));   // 重錘「回力」
    if (P('reach')) { const ls = B.enemies.filter(targetable), t2 = ls[(ls.indexOf(t0) + 1) % ls.length]; if (t2 && t2 !== t0 && ls.indexOf(t0) >= 0) await strike(p, t2, P('reach'), 'phys', null, null, o); }   // 槍兵普攻「長柄」
    if (P('trip') && landed >= hits && t0.alive) applyStatus(t0, { type: 'slow', pow: P('trip'), turns: 2 }, `${p.name}的絆步`, 'doubleTrip');   // 二連擊「絆步」
    if (sk.backstab && killed && P('bsChain')) p.bsChain = true;                                                                                 // 背刺「連鎖」
    if (killed && P('killReset') && p.cdAt) { delete p.cdAt[sk.id]; popup(p.x, p.y - 64, '冷卻歸零', '#ffd75a', 0.85); }                       // 致命一擊「收尾」
    return;
  }
  if (a.type === 'skill' && a.skill.type === 'ironwall') {
    p.m.mp -= skillMp(p.m, a.skill);
    msg(`${p.name}的${a.skill.name}！舉起盾牌，準備還手。`);
    p.flash = 1; p.pose = 'guard'; sfx('guard'); B.quake = 2; p.wallDef = pm(p, 'ironWall', 'wallDef'); p.wallMdef = pm(p, 'ironWall', 'wallMdef'); p.wallRegen = pm(p, 'ironWall', 'wallRegen'); applyStatus(p, { type: 'ironwall', pow: 1, turns: 2 }, a.skill.name);
    renderParty(); await wait(800); p.pose = 'idle'; return;
  }
  // 磨刀（鐵匠）：一個隊友下一次攻擊 +25%（熟練度：更多、爆擊率、順手、雙刃）
  if (a.type === 'skill' && a.skill.type === 'sharpen') {
    p.m.mp -= skillMp(p.m, a.skill);
    const Q = k => pm(p, a.skill.id, k), t = a.target && a.target.alive ? a.target : p;
    msg(`${p.name}的${a.skill.name}！幫${t === p ? '自己' : t.name}把武器磨得閃閃發亮。`); sfx('anvil'); p.pose = 'attack'; p.af = 1;
    const give = u => { applyStatus(u, { type: 'dmgUp', pow: 0.4 + Q('shPow'), turns: 2 }, `${p.name}的${a.skill.name}`, 'sharpen'); if (Q('shCrit') && u.sts.dmgUp) u.sts.dmgUp.crit = Q('shCrit'); };
    give(t);
    if (Q('twin')) { const o2 = B.party.filter(q => q.alive && q !== t && q !== p).sort((x, y) => eff(y).atk - eff(x).atk)[0]; if (o2) give(o2); }
    if (Q('shSelf') && t !== p) applyStatus(p, { type: 'dmgUp', pow: Q('shSelf'), turns: 2 }, `${p.name}的順手`, 'sharpenSelf');
    renderParty(); await wait(700); p.pose = 'idle';
    // 磨刀不佔行動：磨完同一回合還能再做一件事（不能再磨刀、不能逃跑）
    if (p.sharpFree !== B.turn && p.alive && !enemiesGone()) {
      p.sharpFree = B.turn;
      const o = await chooseCommand(p); menu(null);
      if (o && o !== 'back' && o.type !== 'escape') { if (o.type === 'guard') p.guard = true; else await doAction(o); }
    }
    return;
  }
  // 臨陣鍛造（鐵匠）：一個隊友 3 回合物攻 +20%、攻擊附帶物防 −10%
  if (a.type === 'skill' && a.skill.type === 'forge') {
    p.m.mp -= skillMp(p.m, a.skill);
    const Q = k => pm(p, a.skill.id, k), t = a.target && a.target.alive ? a.target : p, turns = 4 + Q('turns');
    msg(`${p.name}的${a.skill.name}！叮叮噹噹——${t === p ? '自己' : t.name}的武器燒得通紅。`); sfx('anvil'); B.quake = 1; p.glow = 1;
    for (let i = 0; i < 12; i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * 24, y: t.y - 20 - Math.random() * 20, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, t: 0, life: 0.5, c: ['#ffb347', '#ff6a2a', '#fff3b0'][i % 3], s: 1, g: 60 });
    applyStatus(t, { type: 'atkUp', pow: 0.3 + Q('fwPow'), turns }, `${p.name}的${a.skill.name}`, 'forgeWeapon');
    applyStatus(t, { type: 'forged', pow: 0.1 + Q('fwArmor'), turns }, `${p.name}的${a.skill.name}`, 'forgeWeapon');
    if (Q('fwCrit') && t.sts.forged) t.sts.forged.crit = Q('fwCrit');
    renderParty(); await wait(800); p.glow = 0; return;
  }
  // 千鈞錘（鐵匠）：這回合舉錘蓄力，下回合砸下
  if (a.type === 'skill' && a.skill.type === 'charge') {
    p.m.mp -= skillMp(p.m, a.skill);
    p.charging = { skill: a.skill, target: a.target };
    msg(`${p.name}高高舉起鍛造錘……！（下一回合砸下）`); sfx('charge'); p.glow = 1; p.flash = 0.6;
    popup(p.x, p.y - (p.fh || 46) - 6, '蓄力', '#ff9a6a', 0.9);
    renderParty(); await wait(800); return;
  }
  if (a.type === 'slam') {
    const c = p.charging; p.charging = null; p.glow = 0;
    if (!c) return;
    const sk = c.skill, P = k => pm(p, sk.id, k);
    let t = c.target; if (!t || !targetable(t)) t = B.enemies.find(targetable);
    if (!t) { msg(`${p.name}把錘子放了下來……沒有目標了。`); await wait(500); return; }
    B.quake = 4;
    await strike(p, t, sk.power * (1 + P('pow')), 'phys', sk.name, { type: 'stun' }, { crit: P('crit') });
    if (P('quake')) for (const e of B.enemies.filter(e => targetable(e) && e !== t)) {
      const r = calcDamage(p, e, sk.power * (1 + P('pow')) * P('quake'), 'phys', null, null, {}); e.hp = Math.max(0, e.hp - r.dmg); hitFx(p, e, r, 'blunt'); onHit(e);
      if (e.hp <= 0) await knockOut(e); else applyStatus(e, { type: 'stun', chance: 0.3 }, `${p.name}的震地`, 'quake');
    }
    renderParty(); return;
  }
  // 挑釁（劍士）、堅守（槍兵）：熟練度照各自的招
  if (a.type === 'skill' && a.skill.type === 'taunt') {
    p.m.mp -= skillMp(p.m, a.skill);
    const Q = k => pm(p, a.skill.id, k);
    msg(`${p.name}使出${a.skill.name}！敵人的目光集中過來了。`);
    p.flash = 1; sfx('buff'); B.quake = 2; applyStatus(p, { type: 'taunt', pow: 3, turns: 3 + Q('turns') }, a.skill.name);
    p.tauntDr = Q('tauntDr'); p.tauntRegen = Q('tauntRegen'); p.tauntImmune = !!Q('immune'); p.tauntMp = Q('tauntMp');
    if (Q('shield')) { p.shieldPct = Q('shield'); popup(p.x, p.y - 70, '護盾', '#9fd0ff', 0.85); }
    if (Q('tauntHeal') && p.hp < p.maxhp) { const h = Math.max(1, Math.round(p.maxhp * Q('tauntHeal'))); p.hp = Math.min(p.maxhp, p.hp + h); popup(p.x, p.y - 50, '+' + h, '#7fe07a'); }
    renderParty(); await wait(800); return;
  }
  // 不動如山（槍兵）：嘲諷 ×5、受到的傷害 −40%
  if (a.type === 'skill' && a.skill.type === 'immovable') {
    p.m.mp -= skillMp(p.m, a.skill);
    const Q = k => pm(p, a.skill.id, k), turns = 2 + Q('turns');
    msg(`${p.name}的${a.skill.name}！站穩腳步，一步也不退。`);
    p.flash = 1; p.pose = 'guard'; sfx('guard'); B.quake = 3;
    applyStatus(p, { type: 'taunt', pow: 5, turns }, a.skill.name);
    applyStatus(p, { type: 'immovable', pow: 0.4 + Q('imDr'), turns }, a.skill.name);
    p.sts.immovable.breath = Q('imBreath');
    p.tauntDr = 0; p.tauntRegen = 0; p.tauntImmune = false; p.tauntMp = Q('tauntMp');
    renderParty(); await wait(800); p.pose = 'idle'; return;
  }
  // 槍林（槍兵的架勢）：到下次輪到洛克前，要打隊友的敵人都先被刺
  if (a.type === 'skill' && a.skill.type === 'spearWall') {
    p.m.mp -= skillMp(p.m, a.skill);
    const Q = k => pm(p, a.skill.id, k);
    msg(`${p.name}的${a.skill.name}！長槍一字排開，誰敢靠近隊友就刺過去。`);
    p.flash = 1; p.pose = 'guard'; sfx('guard'); B.quake = 2;
    applyStatus(p, { type: 'spearWall', pow: a.skill.power * (1 + Q('pow')), turns: 2 }, a.skill.name);
    p.swLeft = 3 + Q('swCap');
    renderParty(); await wait(800); return;
  }
  if (a.type === 'item') {
    const s = a.stack, d = ITEMS[s.id];
    if (!S.bag.includes(s) || s.n <= 0) { msg('道具用完了。'); await wait(500); return; }
    // 攻擊卷軸
    if (d.type === 'scroll' && d.kind === 'magic') {
      removeFrom(s, 1);
      const targets = d.target === 'all' ? B.enemies.filter(targetable) : [a.target && targetable(a.target) ? a.target : B.enemies.find(targetable)].filter(Boolean);
      if (!targets.length) { msg('找不到目標……'); await wait(500); return; }
      return cast(p, targets, d.power, d.elem, d.name, scrollMatk(d, p.st) * GRADES[s.g ?? 1].stat);
    }
    const t = a.target;
    if (!t.alive) { msg(`${t.name}倒下了，${d.name}沒有效果……`); await wait(800); return; }
    removeFrom(s, 1);
    const r = useItemOn(s, p.m, t.m);
    if (d.cure) cureUnit(t, d.cure);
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

// ============================================================
// 怪物的行動：看狀況出招
// ============================================================
function condOk(e, c) {
  if (c === 'slimes3') return !B.merged && B.enemies.filter(x => x.alive && x.id === e.id && !x.big).length >= 3;
  if (c === 'gold') return S.gold > 0 && !e.stolen;
  if (c === 'downed') return !e.executing && downedOf().some(p => p.m.id !== 'allen');
  if (c === 'aloneLow') return !e.called && B.enemies.filter(x => x.alive).length === 1 && e.hp < e.maxhp * 0.4 && B.enemies.length < 6;
  return true;
}
async function enemyAct(e) {
  const d = e.def, P = e.prefix ? PREFIXES[e.prefix] : {};
  e.icWeak = 0;   // 迎擊「牽制」只算被刺的那一次
  if (e.begging) { msg(`${e.name}縮成一團，發著抖……`); await wait(600); return; }
  if (d.passive) { msg(d.passive); e.flash = 0.5; await wait(600); return; }
  if (d.phase2At && !e.phase2 && e.hp <= e.maxhp * d.phase2At) return bossPhase2(e);
  // 隱身的幽靈現身
  if (e.hidden) { e.hidden = false; msg(`${e.name}突然出現了！`); sfx('alert'); await wait(500); }
  // 石像鬼：每隔一回合變成石頭
  if (d.stone) {
    if (hasSt(e, 'stone')) { delete e.sts.stone; e.flash = 0.6; }
    else if (e.stoneNext) { e.stoneNext = false; applyStatus(e, { type: 'stone', pow: 0.8, turns: 2 }, '石化'); sfx('thud'); msg(`${e.name}變成了石頭，一動也不動……`); await wait(800); return; }
  }
  // 快死了：野獸會逃跑
  if (d.fleeLow && e.hp < e.maxhp * 0.25 && Math.random() < d.fleeLow) return enemyFlee(e);
  // 逃跑：偷了錢的、很會逃的、嚇壞的
  if (e.fleeNext || (d.flee && Math.random() < d.flee) || (e.scared && Math.random() < 0.5)) return enemyFlee(e);
  // 蓄力完成：打出強力攻擊
  if (e.charging && e.chargeTurn === B.turn) { msg(`${e.name}還在蓄力……`); await wait(500); return; }   // 一回合動兩次：同一回合不能蓄力完馬上放
  if (e.charging) return enemyRelease(e);
  // 處決：上一回合預告過，倒下的人還沒被救起來就真正死亡
  if (e.executing) {
    const t = e.executing; e.executing = null; e.glow = 0;
    if (!t.alive && !t.dead) {
      msg(`${e.name}的處決！`); e.pose = 'attack'; sfx('crit'); B.flashScreen = 0.4;
      await tween(160, k => e.ox = 60 * ease(k)); t.flash = 1; await wait(300);
      await tween(200, k => e.ox = 60 * (1 - ease(k))); e.ox = 0; e.pose = 'idle';
      return trueDeath(t);
    }
  }
  // 快輸了：有智慧的會求饒
  if (d.smart && !e.begged && e.hp < e.maxhp * 0.25 && Math.random() < 0.7) return enemyBeg(e);
  const night = inSpan(hourNow(), 19, 6);
  const ok = d.moves.filter(m => (!m.cond || condOk(e, m.cond)) && (m.mp || 0) <= (e.mp || 0) && !(m.special === 'mbarrier' && hasSt(e, 'mbarrier')) && !(m.special === 'shield' && hasSt(e, 'guardUp')));
  const wOf = m => {
    let w = (night && m.nightW) || m.w;
    if (P.fierce && (m.power > 1 || m.special === 'charge')) w *= 2;
    if (P.sly && (m.special === 'steal' || m.special === 'call' || m.target === 'random')) w *= 2;
    if (m.special === 'howl' && B.enemies.some(x => x.alive && hasSt(x, 'atkUp'))) w *= 0.15;
    return w;
  };
  const sum = ok.reduce((s, m) => s + wOf(m), 0);
  let r = Math.random() * sum, mv = ok[0];
  for (const m of ok) if ((r -= wOf(m)) <= 0) { mv = m; break; }
  if (mv.name) bookOf(e.id).moves[mv.name] = true;
  let target = null;
  if (hasSt(e, 'confuse') && Math.random() < stPow(e, 'confuse')) {
    target = pick([...B.party, ...B.enemies].filter(u => u.alive && u !== e));
    msg(`${e.name}混亂了！`); await wait(400);
  }
  if (mv.special === 'charge') {
    if (mv.mp) e.mp -= mv.mp;
    e.charging = mv; e.chargeTurn = B.turn; e.glow = 1; sfx('charge'); renderOrder();
    msg(mv.chargeText ? `${e.name}${mv.chargeText}` : `${e.name}高高舉起棍子……！`); popup(e.x, e.y - e.fh - 6, '蓄力', '#ff9a6a', 0.9);
    await wait(900); return;
  }
  if (mv.special === 'steal') return enemySteal(e);
  if (mv.special === 'execute') {
    const t = pick(downedOf().filter(p => p.m.id !== 'allen'));
    e.executing = t; e.glow = 1; sfx('charge');
    msg(`${e.name}盯上了倒下的${t.name}……！（下一回合前沒救起來就會被處決）`); popup(t.x, t.y - 50, '處決預告', '#ff4a4a', 1);
    await wait(1100); return;
  }
  if (mv.special === 'call') return enemyCall(e);
  if (mv.special === 'howl') return enemyHowl(e, mv);
  if (mv.special === 'merge') return enemyMerge(e);
  if (mv.special === 'sweep') return enemySweep(e, mv);
  if (d.stone) e.stoneNext = true;
  if (mv.mp) e.mp -= mv.mp;
  if (mv.special === 'shield') { applyStatus(e, { type: 'guardUp', pow: 0.5, turns: 3 }, mv.name); sfx('guard'); msg(`${e.name}舉起了盾牌。`); await wait(800); return; }
  if (mv.special === 'mbarrier') { e.glow = 1; sfx('buff'); msg(`${e.name}的魔力屏障！`); await wait(400); applyStatus(e, { type: 'mbarrier', pow: 0.5, turns: 2 }, mv.name); e.glow = 0; await wait(600); return; }
  if (mv.special === 'hide') { msg(`${e.name}的身影慢慢變淡……消失了！`); sfx('back'); e.hidden = true; await wait(900); return; }
  if (mv.special === 'drainmp') {
    const t = target || pickTarget(e), m = t.m, amt = m ? Math.min(mv.amount, m.mp) : 0;
    msg(`${e.name}的吸魔！`); e.glow = 1; sfx('zap'); await wait(400);
    for (let i = 0; i < 10; i++) B.parts.push({ x: t.x + (Math.random() - 0.5) * 20, y: t.y - 30, vx: (e.x - t.x) * 1.6, vy: -20 + Math.random() * 40, t: 0, life: 0.6, c: ['#7ab8ff', '#fff'][i % 2], s: 1, g: 0 });
    if (m) m.mp -= amt; e.mp = Math.min(d.mp, e.mp + amt);
    popup(t.x, t.y - 50, amt ? `MP-${amt}` : 'MP 沒了', '#7ab8ff', 0.95); renderParty();
    await wait(700); e.glow = 0; return;
  }
  // 魔法：魔力彈、碎石、冷觸、詛咒……
  if (mv.magic || mv.power === 0) {
    const n = mv.hits || 1, alive = B.party.filter(p => p.alive);
    const targets = target ? [target] : n > 1 ? alive.sort(() => Math.random() - 0.5).slice(0, n) : [pickTarget(e, mv.target || 'one')];
    if (mv.power > 0 && await interceptCheck(e, targets)) return;   // 迎擊：念咒前先被刺倒
    if (mv.power > 0) await cast(e, targets, mv.power, mv.elem || null, mv.name);
    else { msg(`${e.name}的${mv.name}！`); e.pose = 'attack'; e.glow = 1; sfx(mv.magic ? 'zap' : 'howl'); await wait(500); e.pose = 'idle'; e.glow = 0; }
    if (mv.status) for (const t of targets) if (t.alive) applyStatus(t, mv.status, `${e.name}的${mv.name}`, mv.name);
    renderParty(); await wait(mv.power > 0 ? 200 : 700); return;
  }
  if (mv.drain) { e.useSpecial = true; e.drainNow = mv.drain; }
  target = target || pickTarget(e, mv.target || 'one');
  await strike(e, target, mv.power, 'phys', mv.name, mv.status);
  if (mv.special === 'down' && target.alive) { target.downed = true; popup(target.x, target.y - 62, '撲倒', '#ffb0a0', 0.85); }
}
// 蓄力完成：打出大招（物理單體照嘲諷走；幽靈的怨念爆發打全體）
async function enemyRelease(e) {
  const mv = e.charging, name = mv.hitName || mv.name; e.charging = null; e.glow = 0; renderOrder();
  if (e.def.stone) e.stoneNext = true;   // 石像鬼：大招之後也要變回石頭
  if (mv.aoe && !mv.magic) return enemySweep(e, { ...mv, name });   // 頭目的符文震地：物理打全體
  if (mv.aoe) {
    const targets = B.party.filter(p => p.alive);
    await cast(e, targets, mv.power, mv.elem || null, name);
    if (mv.status) for (const t of targets) if (t.alive) applyStatus(t, mv.status, `${e.name}的${name}`, name);
    renderParty(); await wait(200); return;
  }
  return strike(e, pickTarget(e), mv.power, mv.magic ? 'magic' : 'phys', name);
}
// 暈眩、睡著：正在蓄力的怪被打斷
function interruptCharge(u) {
  if (u.side !== 'enemy' || !u.charging) return;
  u.charging = null; u.glow = 0; popup(u.x, u.y - (u.fh || 40) - 22, '打斷了！', '#ffd75a', 1.05); sfx('crit'); renderOrder();
}
async function enemyFlee(e) {
  msg(`${e.name}逃走了！`); sfx('run'); e.pose = 'idle';
  await tween(380, k => { e.ox = -280 * ease(k); e.alpha = 1 - k; });
  e.alive = false; e.fled = true; e.alpha = 0;
  if (e.stolen) { await wait(300); msg(`被偷走的 ${e.stolen} 金幣也被帶走了……`); await wait(700); }
  await wait(200);
}
async function enemySteal(e) {
  const t = pickTarget(e, 'random'), amt = Math.min(S.gold, Math.max(3, Math.min(30, Math.round(S.gold * 0.1))));
  msg(`${e.name}偷偷摸摸地靠近${t.name}……`);
  const dx = t.x - 20 - e.x, dy = t.y - e.y;
  sfx('swing'); await tween(160, k => { e.ox = dx * ease(k); e.oy = dy * ease(k); });
  S.gold -= amt; e.stolen = (e.stolen || 0) + amt; e.fleeNext = true;
  sfx('coin'); popup(t.x, t.y - 50, '-' + amt + 'G', '#ffd75a', 0.95);
  await wait(250);
  await tween(200, k => { e.ox = dx * (1 - ease(k)); e.oy = dy * (1 - ease(k)); });
  e.ox = 0; e.oy = 0;
  msg(`${e.name}偷走了 ${amt} 金幣！牠想逃跑！`); await wait(900);
}
function addEnemy(id) {
  const n = makeEnemy(id, -260);
  const same = B.enemies.filter(x => x.baseName === n.baseName);
  if (same.length === 1 && !/[Ａ-Ｆ]$/.test(same[0].name)) same[0].name = same[0].baseName + 'Ａ';
  n.name = n.baseName + (same.length ? 'ＡＢＣＤＥＦ'[same.length] : '');
  n.named = true; B.enemies.push(n); bookSee(id);
  tween(380, k => n.ox = -260 * (1 - ease(k)));
  return n;
}
async function enemyCall(e) {
  e.called = true;
  msg(`${e.name}大聲呼叫同伴！`); sfx('encounter'); e.shake = 1; await wait(700);
  const n = addEnemy(e.id); await wait(450);
  msg(`${n.name}跑過來了！`); await wait(700);
}
async function enemyHowl(e, mv) {
  msg(`${e.name}仰天長嚎！`); sfx('howl'); B.quake = 3; await wait(500);
  for (const x of B.enemies) if (x.alive && x.def.pack) applyStatus(x, mv.status, `${e.name}的嚎叫`, 'howl');
  bookLore('hornwolf');
  await wait(700);
}
async function enemyMerge(e) {
  const o = B.enemies.find(x => x.alive && x.id === e.id && x !== e && !x.big);
  if (!o) return strike(e, pickTarget(e), 1, 'phys', null);
  B.merged = true;
  msg(`${e.name}和${o.name}黏在一起……合體了！`); sfx('charge');
  const dx = e.x - o.x, dy = e.y - o.y;
  await tween(500, k => { o.ox = dx * ease(k); o.oy = dy * ease(k); o.alpha = 1 - k * 0.8; });
  o.alive = false; o.merged = true; o.alpha = 0;
  e.big = true; e.flash = 1; e.scale = 1.5; e.baseName = e.name = '大' + e.def.name; e.named = true;
  e.maxhp += o.maxhp; e.hp += o.hp; e.st.atk = Math.round(e.st.atk * 1.3); e.st.def += 3; e.expBonus = (e.expBonus || 0) + o.exp;
  B.quake = 3; sfx('thud'); popup(e.x, e.y - 50, '合體！', '#b8f060', 1.1);
  await wait(800);
}
// 求饒：玩家選放過或不理
async function enemyBeg(e) {
  e.begged = true; e.begging = true; e.begTurn = B.turn; e.pose = 'hurt'; e.charging = null;
  msg(`${e.name}丟下武器，跪在地上求饒……`); sfx('back'); await wait(900);
  const choice = await new Promise(res => menu(`${e.name}在求饒`, [
    { label: '放過牠', hint: '經驗值只拿一半、沒有掉落。牠會記得你', pick: () => res(0) },
    { label: '不理牠', hint: '繼續戰鬥。牠不會再攻擊；下一回合不動手的話牠會逃走', pick: () => res(1) },
  ], null, { cols: 1 }));
  menu(null);
  if (choice === 0) await spareEnemy(e);
  else { msg(`${e.name}還在發抖……`); await wait(600); }
}
const MERCY_REACT = {
  bro: '布羅：「做得好。慈悲也是一種力量。」',
  fei: '菲：「……真是天真喵。牠下次說不定會帶同伴回來喔。」',
  guard: '洛克：「放走魔物……我不太贊成。至少該抓起來。」',
  lia: '莉雅：「……你真是個奇怪的人類呢。」',
  smith: '葛倫：「哼，隨你吧。」',
};
async function spareEnemy(e) {
  S.rep = S.rep || {}; S.rep.mercy = (S.rep.mercy || 0) + 1;
  S.spared = S.spared || []; S.spared.push({ id: e.id, sly: e.prefix === 'sly' });
  B.spareExp += Math.round(e.exp / 2);
  e.spared = true; e.begging = false;
  msg(`你放過了${e.name}。`); sfx('ok');
  if (Math.random() < 0.45) {   // 贖命的東西
    await wait(500);
    const loot = DROPS[e.id] && DROPS[e.id].loot && DROPS[e.id].loot[0];
    if (loot && Math.random() < 0.5) { const s = makeStack(pick(loot[0])); addItem(s); msg(`${e.name}留下了${itemName(s)}，頭也不回地跑了。`); }
    else { const g = 5 + Math.floor(Math.random() * 16); S.gold += g; msg(`${e.name}丟下 ${g} 金幣，頭也不回地跑了。`); }
  }
  e.pose = 'idle';
  await tween(500, k => { e.ox = -300 * ease(k); e.alpha = 1 - k; });
  e.alive = false; e.alpha = 0;
  bookLore(e.id);
  await wait(400);
  for (const p of B.party) if (p.alive && MERCY_REACT[p.m.id] && p !== B.party[0]) { msg(MERCY_REACT[p.m.id]); await wait(300); await waitConfirm(); }
}
// 剩下的都在求饒：牠們趁機逃走，戰鬥結束
async function onlyBeggars(roundEnd = false) {
  const left = B.enemies.filter(e => e.alive);
  if (!left.length || !left.every(e => e.begging)) return false;
  // 選了「不理牠」：給玩家下一整個回合可以決定要不要動手，回合結束才逃走
  if (!roundEnd || left.some(e => e.begTurn >= B.turn)) return false;
  for (const e of left) { e.alive = false; e.fled = true; e.begging = false; }
  msg('剩下的怪物趁機逃走了。'); await tween(400, k => { for (const e of left) { e.ox = -300 * k; e.alpha = 1 - k; } });
  await wait(400);
  return true;
}
// 同伴倒下：膽小的會想逃，其他的可能會生氣
async function allyReact(dead) {
  for (const e of B.enemies) {
    if (!e.alive || e.begging || e === dead) continue;
    if (e.prefix === 'timid' && !e.scared) { e.scared = true; msg(`${e.name}嚇得發抖，想要逃跑！`); await wait(600); }
    else if (!e.angry && (e.def.smart || e.def.pack) && Math.random() < 0.3) {
      e.angry = true; msg(`${e.name}看到同伴倒下，生氣了！`);
      applyStatus(e, { type: 'atkUp', pow: 0.2, turns: 2 }, '憤怒'); await wait(700);
    }
  }
}
// 之前放過的哥布林再出現：報恩或背叛
async function sparedEvent() {
  if (!S.spared || !S.spared.length || !B.enemies.some(e => e.id === 'goblin') || Math.random() > 0.15) return;
  const ev = S.spared.shift();
  if (ev.sly && Math.random() < 0.6) {
    msg('……是之前被你放過的哥布林！牠帶著同伴回來報仇了！'); sfx('encounter'); await wait(400); await waitConfirm();
    for (let i = 0; i < 2 && B.enemies.filter(e => e.alive).length < 4; i++) { addEnemy('goblin'); await wait(300); }
  } else {
    msg('之前被你放過的哥布林跑過來了！'); await wait(400); await waitConfirm();
    if (Math.random() < 0.5) {
      const t = pick(B.enemies.filter(e => e.alive)), dmg = 15 + Math.floor(Math.random() * 10);
      t.hp = Math.max(1, t.hp - dmg); t.flash = 1; sfx('thud'); popup(t.x, t.y - 40, String(dmg), '#fff', 1.1);
      msg(`牠朝${t.name}丟了一顆大石頭，然後跑掉了！`);
    } else {
      const s = makeStack(pick(['herb', 'herb', 'potion'])); addItem(s); sfx('ok');
      msg(`牠塞給你${itemName(s)}，然後跑掉了。`);
    }
    await wait(400); await waitConfirm();
  }
}
// ---------- 頭目 ----------
// 可以跳過的等待（輸了重打時，入場動畫可以按一下跳過）
async function skippable(ms) { const t0 = performance.now(); while (performance.now() - t0 < ms && !B.skip) await wait(16); }
async function bossIntro(info) {
  const e = B.enemies[0];
  B.canSkip = !!S.flags[info.seenFlag]; B.dim = 1; e.oy = -340; e.ox = 0;
  for (const p of B.party) p.ox = 0;
  msg('');
  await skippable(700);
  // 從上方重重落地
  if (!B.skip) { sfx('swing'); await tween(380, k => e.oy = -340 * (1 - k * k)); }
  e.oy = 0; sfx('thud'); B.quake = 9; B.freeze = 0.12;
  for (let i = 0; i < 40; i++) B.parts.push({ x: e.x + (Math.random() - 0.5) * 120, y: e.y - Math.random() * 8, vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 90, t: 0, life: 0.6 + Math.random() * 0.6, c: ['#a8a6b8', '#8a8898', '#cfcde0'][i % 3], s: Math.random() < 0.4 ? 2 : 1 });
  await skippable(600);
  B.banner = { title: info.title, sub: info.sub, t: 0 };
  msg(`${e.name}出現了！`);
  await skippable(1800);
  B.banner = null;
  await tween(B.skip ? 100 : 400, k => B.dim = 1 - k); B.dim = 0;
  S.flags[info.seenFlag] = true; B.canSkip = false;
  battleLoop();
}
async function bossPhase2(e) {
  e.phase2 = true; e.charging = null; e.glow = 0;
  msg(`${e.name}單膝跪了下來……`); e.pose = 'hurt'; sfx('thud'); B.quake = 4; await wait(1000);
  msg('「……此門……不開……」'); await wait(600); await waitConfirm();
  sfx('charge'); e.glow = 1; B.dim = 0.6;
  for (let i = 0; i < 30; i++) B.parts.push({ x: e.x + (Math.random() - 0.5) * 60, y: e.y - Math.random() * 90, vx: 0, vy: -30 - Math.random() * 40, t: 0, life: 0.9, c: ['#7ab8ff', '#bfe0ff', '#fff'][i % 3], s: 1, g: -20 });
  msg('全身的符文亮了起來！'); await wait(900);
  for (let i = 0; i < 2; i++) {
    const n = addEnemy(e.def.summon); n.ox = 0; n.oy = 30; n.alpha = 0;
    tween(500, k => { n.oy = 30 * (1 - k); n.alpha = k; });
    await wait(300);
  }
  sfx('levelup'); await wait(500);
  B.dim = 0; e.glow = 0; e.pose = 'idle';
  msg('藍水晶浮了起來，守護著守衛！（水晶在的時候，守衛幾乎打不動）'); await wait(600); await waitConfirm();
  if (e.def.twice) { msg(`${e.name}的動作變快了！（之後一回合動兩次）`); sfx('alert'); await wait(700); await waitConfirm(); }
}
async function enemySweep(e, mv) {
  msg(`${e.name}的${mv.name}！`);
  e.glow = 1; sfx('charge'); await wait(350);
  e.pose = 'attack'; sfx('swing');
  await tween(160, k => e.ox = 50 * ease(k));
  const hit = B.party.filter(p => p.alive), down = downedOf();
  for (const t of hit) { const r = calcDamage(e, t, mv.power, 'phys'); t.hp = Math.max(0, t.hp - r.dmg); hitFx(e, t, r, 'slash'); onHit(t); }
  B.quake = 6; renderParty(); await wait(450);
  await tween(220, k => e.ox = 50 * (1 - ease(k)));
  e.ox = 0; e.pose = 'idle'; e.glow = 0;
  for (const t of hit) if (t.hp <= 0 && t.alive) await knockOut(t); else if (t.alive) t.pose = 'idle';
  await scarDowned(down);
  await wait(200);
}
// 解除狀態（道具、技能）：types 是陣列，或 'all'（全部負面狀態）
function cureUnit(u, types) {
  for (const t of Object.keys(u.sts || {})) if (types === 'all' ? STATUS[t].bad : types.includes(t)) { delete u.sts[t]; popup(u.x, u.y - 60, STATUS[t].name + '解除', '#7fe07a', 0.8); }
  const gone = [...new Set((u.mods || []).filter(m => types === 'all' ? STATUS[m.type].bad : types.includes(m.type)).map(m => m.type))];
  for (const t of gone) { clearStatus(u, t); popup(u.x, u.y - 60, STATUS[t].name + '解除', '#7fe07a', 0.8); }
}

var MP_REGEN_WIN = 0.2;   // 打贏後回最大 MP 的 20%（2026-12-02 暫定；var：模擬工具可以換）
// ---------- 戰鬥結算畫面 ----------
// 經驗條慢慢漲；升級時跳 LEVEL UP 和數值變化；下面列出掉落物。按一下（或 Enter）關掉
// 天賦「眼尖」：有這個天賦的人在隊上（沒有真正死亡），打贏後有機率多撿一樣（照那隻怪的掉落表、依機率加權抽一樣）
const SHARP_EYE = 0.35;
function sharpEyeFind(killed) {
  const f = B.party.find(p => !p.dead && HEROES[p.m.id].talent === 'sharpEye');
  if (!f || !killed.length || Math.random() >= SHARP_EYE) return null;
  const e = pick(killed), t = DROPS[e.id]; if (!t) return null;
  const pool = [...(t.rare || []).map(([x, w]) => [() => makeStack(x), w]), ...(t.equip || []).map(([x, w]) => [() => makeStack(pick(x), 1, { g: rollDropGrade() }), w]),
    ...(t.loot || []).map(([x, w]) => [() => makeStack(pick(x)), w]), ...(t.common || []).map(([x, w]) => [() => makeStack(x), w])];
  let r = Math.random() * pool.reduce((a, [, w]) => a + w, 0);
  for (const [mk, w] of pool) if ((r -= w) <= 0) { const s = mk(); bookOf(e.id).drops[s.id] = true; return { who: f.name, s }; }
  return null;
}
async function showResult(exp, gold, got, found = null) {
  const box = $('b-result');
  const rows = B.party.map((p, i) => `<div class="br-row${p.alive ? '' : ' dead'}"><canvas width="48" height="48" data-f="${i}"></canvas>
    <div class="br-mid"><div><b>${p.name}</b> <span class="br-lv" id="br-lv${i}">Lv ${p.m.lv}</span> <span class="br-up" id="br-up${i}"></span></div>
    <div class="br-bar"><i id="br-bar${i}"></i></div><div class="br-exp" id="br-exp${i}"></div></div></div>`).join('');
  const names = {}; for (const s of got.filter(x => !found || x !== found.s)) { const k = iconHtml(s) + itemName(s); names[k] = (names[k] || 0) + s.n; }
  box.innerHTML = `<div class="br-title">勝利！</div><div class="br-sum">獲得 <b>${exp}</b> 經驗值　<b>${gold}</b> G　<span class="br-mp">全員回復 ${Math.round(MP_REGEN_WIN * 100)}% MP</span></div>${rows}
    ${found ? `<div class="br-find">🐾 ${found.who}找到了：${iconHtml(found.s)}${itemName(found.s)}</div>` : ''}
    <div class="br-drops">${got.length > (found ? 1 : 0) ? '<div class="br-h">戰利品</div>' + Object.entries(names).map(([k, n]) => `<span class="br-item">${k}${n > 1 ? ` ×${n}` : ''}</span>`).join('') : '<div class="br-h dim">沒有掉落物</div>'}</div>
    <div class="br-next">▼ 點一下繼續</div>`;
  box.querySelectorAll('canvas[data-f]').forEach(c => drawFace(c.getContext('2d'), { id: B.party[+c.dataset.f].m.id, sheet: HEROES[B.party[+c.dataset.f].m.id].sheet }, 48));
  box.classList.remove('hidden');
  if (got.some(s => ITEMS[s.id].rare || (s.g ?? 1) >= 2 || s.q >= 3)) sfx('rare');
  let skip = false; box.onclick = () => { if (B.waitKey) { const f = B.waitKey; B.waitKey = null; f(); } else skip = true; };
  const setBar = (i, m) => { const need = expToNext(m.lv); $('br-bar' + i).style.width = Math.min(100, m.exp / need * 100) + '%'; $('br-exp' + i).textContent = `經驗 ${m.exp} / ${need}（還差 ${need - m.exp}）`; };
  B.party.forEach((p, i) => { setBar(i, p.m); if (!p.alive) $('br-exp' + i).textContent = '倒下了，沒有得到經驗'; });
  await wait(300);
  // 每個人的經驗一起慢慢加上去
  const left = B.party.map(p => p.alive ? exp : 0);
  const step = Math.max(1, Math.ceil(exp / 40));
  while (left.some(x => x > 0)) {
    for (const [i, p] of B.party.entries()) {
      if (left[i] <= 0) continue;
      const m = p.m, add = skip ? left[i] : Math.min(step, left[i]);
      left[i] -= add; m.exp += add;
      while (m.exp >= expToNext(m.lv)) {
        const old = heroStats(m); m.exp -= expToNext(m.lv); m.lv++;
        const nw = heroStats(m);
        m.hp += nw.hp - old.hp; m.mp += nw.mp - old.mp; p.st = nw; p.maxhp = nw.hp;
        popup(p.x, p.y - 60, 'LEVEL UP!', '#ffd75a', 1); sfx('levelup');
        $('br-lv' + i).textContent = 'Lv ' + m.lv;
        p.gotSp = (p.gotSp || 0) + (treeOf(m) ? 1 : 0);
        $('br-up' + i).innerHTML = `<b>LEVEL UP!</b> HP+${nw.hp - old.hp} 物攻+${nw.atk - old.atk} 物防+${nw.def - old.def} 速度+${nw.spd - old.spd}${p.gotSp ? `　<b class="br-sp">得到 ${p.gotSp} 技能點！</b>` : ''}`;
        renderParty();
      }
      setBar(i, m);
    }
    if (!skip) await wait(30);
  }
  skip = false;
  // 熟練度升級：在結算畫面直接二選一（也可以之後到技能盤再選）
  const pf = B.party.filter(p => treeOf(p.m) && profPendingList(p.m).length);
  if (pf.length) {
    const sec = document.createElement('div'); sec.className = 'br-prof'; box.querySelector('.br-next').before(sec);
    const draw = () => {
      const rows = pf.flatMap(p => profPendingList(p.m).map(id => `<div class="br-pf"><b>${p.name}・${profName(id)}</b> 熟練度升到 Lv${profOf(p.m, id).pick.length + 1}！${profHtml(p.m, id)}</div>`));
      sec.innerHTML = rows.length ? '<div class="br-h">熟練度升級</div>' + rows.join('') + '<small class="dim">也可以先不選，之後到技能盤再選。</small>' : '<div class="br-h">熟練度選好了！</div>';
      sec.querySelectorAll('[data-pp]').forEach(b => b.onclick = e => { e.stopPropagation(); const [mid, id, c] = b.dataset.pp.split(':'); const m = S.party.find(x => x.id === mid); if (m && profPick(m, id, +c)) sfx('levelup'); draw(); });
    };
    draw(); sfx('levelup'); sec.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  await waitConfirm();
  box.classList.add('hidden'); box.onclick = null;
}

// ---------- 戰鬥結束 ----------
async function endBattle(result) {
  menu(null); B.active = null; renderParty();
  for (const p of B.party) for (const id of treeOf(p.m) ? slotsOf(p.m).passive : []) profGain(p, id);   // 被動：裝著打一場 +1
  if (result === 'win') {
    const killed = B.enemies.filter(e => e.killed);
    // 比自己低很多級的怪（灰色）：經驗只有 3 成
    const exp = killed.reduce((s, e) => s + Math.round((e.exp + (e.expBonus || 0)) * (lvClass(e.lv) === 'low' ? 0.3 : 1)), 0) + B.spareExp;
    const gold = killed.reduce((s, e) => s + Math.round(e.gold * (e.prefix === 'strong' ? 1.5 : 1)), 0);
    for (const p of B.party) if (p.alive) p.pose = 'win';
    // 打贏後每個人回最大 MP 的一部分（倒下的人也回；只回 MP，不回 HP）
    for (const p of B.party) { const mx = heroStats(p.m).mp; p.m.mp = Math.min(mx, p.m.mp + Math.round(mx * MP_REGEN_WIN)); }
    renderParty();
    S.gold += gold;
    stopMusic(0.5);
    if (killed.length || exp) wait(350).then(() => playJingle('victory'));
    msg(killed.length || exp ? '勝利！' : '敵人都離開了。');
    await wait(500);
    // 掉落物先算好，結算畫面一起列出來
    const got = [];
    for (const e of killed) { const ds = [...rollDrops(e.id, e.prefix === 'strong' ? 1 : 0), ...(e.def.bossLoot ? e.def.bossLoot() : [])]; for (const d of ds) bookOf(e.id).drops[d.id] = true; got.push(...ds); }
    const found = sharpEyeFind(killed); if (found) got.push(found.s);   // 菲的天賦「眼尖」
    const over = [];
    for (const s of got) { const left = addItem(s); if (left) over.push({ ...s, n: left }); }
    if (killed.length || exp || got.length) await showResult(exp, gold, got, found);
    else await waitConfirm();
    for (const t of trustWin()) { msg(t); await wait(300); await waitConfirm(); }   // 信任度升階段
    if (got.length) {
      if (over.length) { S.overflow = over; msg('背包滿了，有些東西放不下……'); await wait(300); await waitConfirm(); }
      // 第一次撿到有故事的戰利品：唸出它的小故事
      for (const s of got) {
        const d = ITEMS[s.id]; if (!d.story || S.flags['story_' + s.id]) continue;
        S.flags['story_' + s.id] = true;
        msg(`📜 ${d.name}：${d.desc}`); await wait(300); await waitConfirm();
        if (s.id === 'fadedbadge') bookLore('skeleton');
        if (s.id === 'commanderbadge') bookLore('guardian');
      }
    }
  }
  if (result === 'lose') {
    stopMusic(2.0);
    msg('艾倫一行人全滅了……'); await wait(900); await waitConfirm();
  }
  // 真正死亡的隊友離開隊伍
  for (const p of B.party.filter(q => q.dead)) {
    S.party.splice(S.party.indexOf(p.m), 1);
    S.fallen = S.fallen || {}; S.fallen[p.m.id] = { day: S.day, lv: p.m.lv };
    const n = S.npcs.find(x => x.id === p.m.id); if (n) { n.inParty = false; n.visible = false; }
  }
  // 中毒會帶出戰鬥：在地圖上持續一段時間（每剩 1 回合 = 遊戲裡 12 分鐘）
  for (const p of B.party) if (p.alive && hasSt(p, 'poison')) p.m.poison = { pow: p.sts.poison.pow, min: p.sts.poison.turns * 12, src: p.sts.poison.src };
  B.on = false; B.menu = null; B.pickFrom = null; hideInfo(); B.order = null; renderOrder(); $('b-tags').innerHTML = '';
  $('battle-ui').classList.add('hidden'); msg('');
  for (const id of ['hud-left', 'hud-right', 'btn-a', 'btn-menu', 'ver-corner']) $(id).classList.remove('b-hide');
  battleFinished(result);
}

// ---------- 頭像、行動順序、敵人名牌 ----------
const faceImg = id => IMG['por_' + id] ? `<img class="b-face" src="assets/portraits/${id}.png?${VERSION}" alt="">` : '';
const BATTLE_ICON = { 攻擊: 0, 技能: 1, 防禦: 2, 道具: 3, 查看: 4, 逃跑: 5, 放過牠: 6, 不理牠: 0, 等待: 7 };
// 下指令的時候：照速度預測這回合的順序（實際會有一點隨機）
function predictOrder() {
  const us = [...B.party, ...B.enemies].filter(u => u.alive);
  B.order = us.sort((a, b) => (b.downed ? -1000 : 0) + eff(b).spd - ((a.downed ? -1000 : 0) + eff(a).spd));
  B.orderAt = null; renderOrder();
}
function renderOrder() {
  const el = $('b-order'); if (!B.order) { el.innerHTML = ''; layoutMsg(); return; }
  el.innerHTML = `<b>${B.orderAt == null ? '預測順序' : '行動順序'}</b>` + B.order.map((u, i) => {
    const now = B.orderAt == null ? u === B.active : i === B.orderAt, done = B.orderAt != null && i < B.orderAt;
    return `<span class="${u.side === 'party' ? 'p' : 'e'}${u.side === 'enemy' && u.charging ? ' chg' : ''}${now ? ' now' : ''}${done || !u.alive ? ' done' : ''}">${u.side === 'party' ? u.name : u.name.replace(/^(強壯的|膽小的|兇暴的|狡猾的)/, '')}</span>`;
  }).join('');
}
// 敵人名牌（DOM，跟著畫面上的敵人位置）
function renderTags() {
  const box = $('b-tags'), k = (B.scale || 1) / (window.devicePixelRatio || 1);
  const list = B.enemies.filter(e => e.alive && !e.hidden && e.alpha > 0.5 && e.tagX != null);
  if (box.children.length !== list.length) box.innerHTML = list.map(() => '<span class="b-tag"></span>').join('');
  list.forEach((e, i) => { const t = box.children[i], h = `<b class="lv ${lvClass(e.lv)}">Lv${e.lv}</b>${e.name}`; if (t.innerHTML !== h) t.innerHTML = h;
    t.style.transform = `translate(${Math.round(e.tagX * k)}px, ${Math.round(e.tagY * k)}px) translateX(-50%)`; t.classList.toggle('sel', B.target === e); });
}

// ---------- 右下：隊伍狀態 ----------
function renderParty() {
  if (!B.party) return;
  // 每個隊員一行：名字、HP 條、MP 條
  $('b-party').innerHTML = B.party.map(p => {
    const m = p.m, st = heroStats(m), hpPct = p.hp / p.maxhp * 100, mpPct = m.mp / st.mp * 100;
    const state = p.dead ? '死亡' : p.alive ? `Lv${m.lv} ${HEROES[m.id].job}` : '瀕死';
    return `<div class="pm ${B.active === p ? 'active' : ''} ${p.alive ? '' : 'ko'}">
      ${faceImg(m.id)}
      <div class="pm-name"><span>${p.name}${m.scars && !p.dead ? `<b class="scar">傷${m.scars}</b>` : ''}</span><small>${state}${p.guard ? '・防禦' : ''}${statusIcons(p)}</small></div>
      <div class="pm-bars"><div class="bar hp ${hpPct < 30 ? 'low' : ''}"><i style="width:${hpPct}%"></i></div><div class="bar mp"><i style="width:${mpPct}%"></i></div></div>
      <div class="pm-num">${p.hp}/${p.maxhp}<small>${m.mp}/${st.mp}</small></div>
    </div>`;
  }).join('');
  $('b-party').querySelectorAll('.pm').forEach((el, i) => el.onclick = () => tapInfo(B.party[i]));   // 點隊員那一行：看狀態（手機沒有滑鼠移上去）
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
    if (a.def.frames5 && (a.pose === 'special' || a.hidden || hasSt(a, 'guardUp') || hasSt(a, 'stone'))) f = 4;
    const fm = a.def.fmap;   // 頭目：自己的格子順序
    if (fm) { f = a.pose === 'attack' ? fm.attack : a.pose === 'hurt' ? fm.hurt : a.charging ? fm.charge : f; }
    if (a.def.shieldBoss) f = a.hp < a.maxhp / 2 ? 1 : 0;   // 水晶：只有兩格，血少了就裂開
    if (a.collapsed) f = 3;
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
  renderTags();
  // 打擊停頓：這段時間特效和震動都暫停
  const real = dt;
  if (B.freeze > 0) { B.freeze -= dt; dt = 0; }
  // 放大倍率：下方選單以外，至少留 150 像素高的戰場
  const dpr = window.devicePixelRatio || 1;
  // 手機橫放（很寬很矮）：選單在左下、狀態在右下，中間是空的，下方只要留一點點
  const wide = cv.width / cv.height > 2.4, resv = (wide ? 64 : 158) * dpr;
  B.scale = Math.max(1, Math.floor((cv.height - resv) / 150));
  const sc = B.scale, w = cv.width / sc, h = cv.height / sc;
  const uiTop = h - resv / sc;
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
  if (B.dim > 0) { ctx.fillStyle = `rgba(4,8,22,${B.dim * 0.78})`; ctx.fillRect(-10, -10, w + 20, h + 20); }
  // 站位
  const gT = horizon + 30, gB = Math.max(gT + 40, uiTop - 6), mid = w / 2;
  const slots = B.boss ? [[0.3, 0.42], [0.0, 0.9], [0.6, 0.95], [-0.02, 0.2], [0.68, 0.6], [0.7, 0.15]] : [[0.36, 0.3], [0.16, 0.6], [0.4, 0.95], [-0.02, 0.2], [0.6, 0.62], [0.62, 0.1]];   // 頭目戰：水晶在頭目的左前、右前
  const pn = B.party.length;
  if (wide) {
    // 手機橫放：角色站在左邊選單和右邊狀態欄中間的空地，上下用整個畫面高度
    const k = dpr / sc, mr = $('b-menu').getBoundingClientRect(), pr = $('b-party').getBoundingClientRect();
    const L = (mr.width ? mr.right : 0) * k + 24, R = (pr.width ? pr.left : cv.width / dpr) * k - 18, top = gT, bot = h - 24;
    // 怪多的時候（4 隻以上）：分前後兩排、上下拉開，名牌才不會疊在一起
    // 怪多的時候（4 隻以上）：後排借用左邊選單上方的空地，名牌才不會疊在一起
    if (!B.boss && B.enemies.length >= 4) {
      const Mr = mr.width ? mr.right * k : L - 24, F = top + (bot - top) * 0.42;
      const pos = [[Mr + 74, F], [Mr + 40, bot], [Mr + 32, top + 2], [Mr - 88, top + 2], [Mr - 28, top + 10], [Mr + 92, bot - 6]];
      B.enemies.forEach((e, i) => { const [x, y] = pos[i]; e.x = Math.round(x); e.y = Math.round(y); });
    } else
    B.enemies.forEach((e, i) => { const [sx, sy] = slots[i]; e.x = Math.round(L + (R - L) * (0.1 + sx * 0.55)); e.y = Math.round(top + (bot - top) * sy); });
    const pg = Math.min(30, (bot - top - 10) / Math.max(1, pn - 1));
    B.party.forEach((p, i) => { p.x = Math.round(R - 12 - (pn - 1 - i) * 22); p.y = Math.round((top + bot) / 2 + (i - (pn - 1) / 2) * pg); p.fh = HEROES[p.m.id].sheet ? 46 : 42; p.fw = 30; });
  } else {
  B.enemies.forEach((e, i) => { const [sx, sy] = slots[i]; e.x = Math.round(mid - 70 - (0.34 - sx) * 260 - Math.max(0, w - 520) * 0.12); e.y = Math.round(gT + (gB - gT) * sy); });
  // 手機（不是超寬螢幕）4 隻怪：後排兩隻站在「預測順序」下面、選單上面，前排兩隻斜斜錯開（名牌在腳下，不能壓到別人和選單）
  if (document.body.classList.contains('touch') && !B.boss && B.enemies.length >= 4) {
    const k = dpr / sc, mr = $('b-menu').getBoundingClientRect();
    if (mr.width) {
      const Mr = mr.right * k, yB = mr.top * k - 30;
      const pos = [[Mr - 20, yB - 46], [Mr - 80, yB], [Mr + 56, yB + 14], [Mr - 176, yB]];
      B.enemies.forEach((e, i) => { if (pos[i]) { e.x = Math.round(pos[i][0]); e.y = Math.round(pos[i][1]); } });
    }
  }
  // 隊伍斜斜排成一列：前面的人靠上、靠左，每人往右下錯開
  const pgap = Math.min(30, (gB - gT - 10) / Math.max(1, pn - 1));
  B.party.forEach((p, i) => { p.x = Math.round(mid + 70 + i * 22 + Math.max(0, w - 520) * 0.12); p.y = Math.round((gT + gB) / 2 + (i - (pn - 1) / 2) * pgap); p.fh = HEROES[p.m.id].sheet ? 46 : 42; p.fw = 30; });
  }
  // 依 y 排序畫
  const all = [...B.enemies, ...B.party].sort((a, b) => (a.y + (a.oy || 0)) - (b.y + (b.oy || 0)));
  for (const a of all) {
    if (a.alpha <= 0) continue;
    const [im, sx, sy, sw, sh] = battleSprite(a);
    const fx = a.x + a.ox, fy = a.y + (a.oy || 0);
    const lift = a.side === 'enemy' && a.def.fly && !a.collapsed ? 10 + Math.round(Math.sin(performance.now() / 300 + a.phase) * 2) : 0;
    const x = Math.round(fx - sw / 2), y = Math.round(fy - sh + (a.side === 'party' ? 4 : 2) + (a.sink || 0) - lift);
    ctx.globalAlpha = a.alpha * 0.3; ctx.fillStyle = '#203010';
    ctx.beginPath(); ctx.ellipse(fx, fy, a.side === 'party' ? 13 : sw * 0.32, 4, 0, 0, Math.PI * 2); ctx.fill();
    // 技能蓄力：腳下的光
    if (a.glow) { ctx.globalAlpha = 0.5 + Math.sin(performance.now() / 40) * 0.2; ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.ellipse(fx, fy, 18, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = a.alpha * (a.side === 'party' && !a.alive && !HEROES[a.m.id].sheet ? 0.45 : 1) * (a.side === 'enemy' && a.def.ghostly ? (a.hidden ? 0.3 : 0.85) : 1) * (a.collapsed ? 0.6 : 1);
    const sc2 = a.scale || 1;
    if (sc2 !== 1) { const dw = sw * sc2, dh = sh * sc2; ctx.drawImage(im, sx, sy, sw, sh, Math.round(fx - dw / 2), Math.round(fy - dh + 2 - lift), dw, dh); }
    else ctx.drawImage(im, sx, sy, sw, sh, x, y, sw, sh);
    if (a.flash > 0) {   // 被打中時閃白
      const [fc, fg] = B.flashC || (B.flashC = makeCanvas(96, 96));
      fg.clearRect(0, 0, 96, 96); fg.globalCompositeOperation = 'source-over'; fg.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
      fg.globalCompositeOperation = 'source-in'; fg.fillStyle = '#fff'; fg.fillRect(0, 0, 96, 96);
      ctx.globalAlpha = a.alpha * Math.min(1, a.flash); ctx.drawImage(fc, 0, 0, sw, sh, x, y, sw, sh);
    }
    ctx.globalAlpha = 1;
    a.flash = Math.max(0, a.flash - dt * 5);
    // 敵人腳下的血條（會魔法的怪多一條 MP 條）
    if (a.side === 'enemy' && a.alive && a.alpha > 0.5 && !a.hidden) {
      const bw = a.def.boss ? 80 : Math.max(22, Math.min(40, sw * (a.scale || 1) * 0.6)), bx = Math.round(fx - bw / 2), by = Math.round(fy + 4), k = Math.max(0, a.hp / a.maxhp);
      ctx.fillStyle = '#11152b'; ctx.fillRect(bx - 1, by - 1, bw + 2, a.def.mp ? 7 : 5);
      ctx.fillStyle = k < 0.3 ? '#ff6a4a' : k < 0.6 ? '#ffd75a' : '#7fe07a'; ctx.fillRect(bx, by, Math.round(bw * k), 3);
      if (a.def.mp) { ctx.fillStyle = '#7ab8ff'; ctx.fillRect(bx, by + 4, Math.round(bw * (a.mp ?? a.def.mp) / a.def.mp), 1); }
      a.tagX = fx; a.tagY = by + (a.def.mp ? 8 : 6);
    }
    // 頭上的狀態圖示
    const sts = a.alive ? stView(a) : [];
    if (sts.length && IMG.status) {
      // 頭上：狀態圖示＋右下角剩幾回合（控制類＝還會少動幾次）
      const top = Math.round(fy - (a.side === 'party' ? 50 : sh * (a.scale || 1) + 4)) - 10, n = sts.length, gap = 14;
      ctx.imageSmoothingEnabled = true;
      sts.forEach((v, i) => {
        const x = Math.round(fx - n * gap / 2 + i * gap);
        ctx.drawImage(IMG.status, STATUS[v.t].icon * 24, 0, 24, 24, x, top, 10, 10);
        ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'left'; ctx.lineWidth = 2; ctx.strokeStyle = '#11152b'; ctx.fillStyle = '#fff';
        ctx.strokeText(String(v.turns), x + 9, top + 10); ctx.fillText(String(v.turns), x + 9, top + 10);
      });
      ctx.imageSmoothingEnabled = false;
    }
    if (a.charging && a.alive) { ctx.fillStyle = `rgba(255,154,106,${0.4 + Math.sin(performance.now() / 90) * 0.3})`; ctx.beginPath(); ctx.ellipse(fx, fy, sw * 0.4, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    // 怪在蓄力：頭上一個一閃一閃的紅色「蓄力！」（在狀態圖示上面）
    if (a.side === 'enemy' && a.charging && a.alive && !a.hidden) {
      // 跟狀態圖示同一排（手機上面有訊息框，再往上會被蓋住）；有圖示時放在圖示右邊
      const ty = Math.round(fy - sh * (a.scale || 1) - 4) - 10 + 9, pul = 0.75 + Math.sin(performance.now() / 120) * 0.25;
      ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; const w = ctx.measureText('蓄力！').width + 8;
      const cx = sts.length ? fx + sts.length * 7 + w / 2 + 2 : fx;
      ctx.globalAlpha = pul; ctx.fillStyle = '#c0302a'; ctx.fillRect(Math.round(cx - w / 2), ty - 9, Math.round(w), 12);
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.fillText('蓄力！', cx, ty);
    }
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
  const [night] = S.map.dungeon ? [0] : lightLevel(hourNow());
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
  // 頭目的名牌
  if (B.banner) {
    const bn = B.banner; bn.t += real;
    const k = Math.min(1, bn.t / 0.35), x = w / 2 + (1 - ease(k)) * w * 0.6, y = h * 0.3;
    ctx.globalAlpha = k; ctx.fillStyle = 'rgba(8,12,30,0.85)'; ctx.fillRect(x - 170, y - 34, 340, 66);
    ctx.fillStyle = '#7ab8ff'; ctx.fillRect(x - 170, y - 34, 340, 2); ctx.fillRect(x - 170, y + 30, 340, 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 24px "Arial Black", sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = '#0a0f24'; ctx.strokeText(bn.title, x, y - 9); ctx.fillStyle = '#eaf4ff'; ctx.fillText(bn.title, x, y - 9);
    ctx.font = '600 12px sans-serif'; ctx.fillStyle = '#9fc8ff'; ctx.fillText(bn.sub, x, y + 16);
    if (B.canSkip) { ctx.font = '11px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillText('（按一下跳過）', x, y + 46); }
    ctx.globalAlpha = 1;
  }
  if (B.flashScreen > 0) { ctx.fillStyle = `rgba(255,255,230,${B.flashScreen * 0.6})`; ctx.fillRect(-10, -10, w + 20, h + 20); B.flashScreen = Math.max(0, B.flashScreen - real * 3); }
  // 自己人被打：畫面邊緣閃紅
  if (B.hurtFlash > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, 'rgba(200,20,20,0)'); g.addColorStop(1, `rgba(200,20,20,${B.hurtFlash})`);
    ctx.fillStyle = g; ctx.fillRect(-10, -10, w + 20, h + 20); B.hurtFlash = Math.max(0, B.hurtFlash - real * 1.5);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

