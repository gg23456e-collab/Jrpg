// ============================================================
// 狀態異常、增益，以及怪物圖鑑（艾倫的筆記本）
// 狀態是「種類」，強度（pow）和回合數由造成它的技能決定；下面是預設值
// 每個角色／怪物身上：u.sts = { 種類: { pow, turns, src, at } }（異常狀態、特殊狀態：同一種只有一個）
//                     u.mods = [{ type, pow, turns, at, key, src }]（數值增減：不同招各一筆，加總有上限）
//                     u.cool = { 種類: 還要輪到幾次才會再中 }
// 回合數＝「身上帶著效果的那個人」輪到幾次：放上去的那一輪不算（at＝放上去時的 B.turn），之後每輪到一次（行動完）扣 1
// 控制類（暈眩、睡眠、麻痺、混亂）：回合數＝少動幾次，每輪到一次就扣，不管哪一輪放的
// 持續傷害／回復：那個人每次行動完就發作（所以看時機，1 回合的灼燒可能發作兩次）
// ============================================================
const pc = v => Math.round(v * 100) + '%';
const STATUS = {
  poison: { name: '中毒', icon: 0, bad: true, pow: 0.08, turns: 5, col: '#c08aff', text: s => `每回合 −${pc(s.pow)} HP` },
  paralyze: { name: '麻痺', icon: 1, bad: true, ctrl: true, pow: 0.4, turns: 3, col: '#ffe14a', text: s => `每回合 ${pc(s.pow)} 機率不能行動` },
  sleep: { name: '睡眠', icon: 2, bad: true, ctrl: true, pow: 1, turns: 3, col: '#7ab8ff', text: () => '不能行動，被打就會醒' },
  burn: { name: '灼燒', icon: 3, bad: true, pow: 0.06, turns: 3, col: '#ff8a4a', text: s => `每回合 −${pc(s.pow)} HP，物攻 −20%` },
  slow: { mod: 'spd', name: '緩速', icon: 4, bad: true, pow: 0.4, turns: 3, col: '#7ab8ff', text: s => `速度 −${pc(s.pow)}` },
  confuse: { name: '混亂', icon: 5, bad: true, ctrl: true, pow: 0.5, turns: 3, col: '#ff8af0', text: s => `${pc(s.pow)} 機率攻擊隨機目標` },
  silence: { name: '沉默', icon: 6, bad: true, pow: 1, turns: 3, col: '#ff8a9a', text: () => '不能用花 MP 的技能' },
  blind: { name: '失明', icon: 7, bad: true, pow: 0.5, turns: 3, col: '#a8a6c0', text: s => `物理傷害 −${pc(s.pow)}，不會爆擊` },
  atkUp: { mod: 'atk', name: '攻擊提升', icon: 8, pow: 0.25, turns: 3, col: '#ff9a6a', text: s => `物攻 +${pc(s.pow)}` },
  defUp: { mod: 'def', name: '防禦提升', icon: 9, pow: 0.25, turns: 3, col: '#7ab8ff', text: s => `物防 +${pc(s.pow)}` },
  spdUp: { mod: 'spd', name: '速度提升', icon: 10, pow: 0.25, turns: 3, col: '#ffe14a', text: s => `速度 +${pc(s.pow)}` },
  matkUp: { mod: 'matk', name: '魔攻提升', icon: 11, pow: 0.25, turns: 3, col: '#c08aff', text: s => `魔攻 +${pc(s.pow)}` },
  atkDown: { mod: 'atk', name: '攻擊下降', icon: 12, bad: true, pow: 0.25, turns: 3, col: '#ff8a7a', text: s => `物攻 −${pc(s.pow)}` },
  defDown: { mod: 'def', name: '防禦下降', icon: 13, bad: true, pow: 0.25, turns: 3, col: '#ff8a7a', text: s => `物防 −${pc(s.pow)}` },
  taunt: { name: '嘲諷', icon: 14, pow: 3, turns: 3, col: '#ff9a6a', text: s => `被敵人盯上的機率 ×${s.pow}` },
  guardUp: { name: '舉盾', icon: 9, pow: 0.5, turns: 3, col: '#9fd0ff', text: s => `下一次受到的物理傷害 −${pc(s.pow)}` },
  mbarrier: { name: '魔力屏障', icon: 11, pow: 0.5, turns: 2, col: '#b8a0ff', text: s => `受到的魔法傷害 −${pc(s.pow)}` },
  stone: { name: '石化', icon: 9, pow: 0.8, turns: 2, col: '#c8c8d0', text: s => `受到的物理傷害 −${pc(s.pow)}，這回合不攻擊` },
  forged: { name: '臨陣鍛造', icon: 8, pow: 0.1, turns: 3, col: '#ff9a4a', text: s => `攻擊時讓敵人物防 −${pc(s.pow)}` },
  spearWall: { name: '槍林', icon: 9, pow: 0.8, turns: 2, col: '#ffd75a', text: () => '要打隊友的敵人會先被刺一下' },
  immovable: { name: '不動如山', icon: 9, pow: 0.4, turns: 2, col: '#9fd0ff', text: s => `受到的傷害 −${pc(s.pow)}` },
  ironwall: { name: '鐵壁', icon: 9, pow: 1, turns: 2, col: '#ffd75a', text: () => '物防 ×2，被打就反擊' },
  stun: { name: '暈眩', icon: 1, bad: true, ctrl: true, pow: 1, turns: 1, col: '#ffd75a', text: () => '下一次行動不能動' },
  mdefUp: { mod: 'mdef', name: '魔防提升', icon: 11, pow: 0.1, turns: 2, col: '#b8a0ff', text: s => `魔防 +${pc(s.pow)}` },
  dmgUp: { name: '振奮', icon: 8, pow: 0.1, turns: 2, col: '#ffb86a', text: s => `下一次行動的傷害 +${pc(s.pow)}` },
  drUp: { name: '守護', icon: 9, pow: 0.15, turns: 1, col: '#9fd0ff', text: s => `受到的傷害 −${pc(s.pow)}` },
  holyShield: { name: '聖盾', icon: 9, pow: 30, turns: 3, col: '#ffe08a', text: s => `護盾：還能吸收 ${s.pow} 傷害` },
  ward: { name: '庇護', icon: 15, pow: 1, turns: 1, col: '#fff3b0', text: () => '不會中異常狀態' },
  regen: { name: '再生', icon: 15, pow: 0.06, turns: 3, col: '#7fe07a', text: s => `每回合回復 ${pc(s.pow)} HP` },
};
const CTRL_COOL = 2;   // 控制類結束後，那個人再輪到 2 次之前，不會再中同一種
const MOD_CAP = 0.5;   // 數值增減的上限：增益加總最多 +50%、減益加總最多 −50%（分開算，再互相抵銷）

// 套用狀態：成功回傳 true。key＝哪一招（同一招重複放＝刷新；不同招的數值增減可以相加）
function applyStatus(u, spec, src, key) {
  const d = STATUS[spec.type]; if (!d || !u.alive) return false;
  if (d.bad && u.sts && u.sts.ward) { popup(u.x, u.y - (u.fh || 46) - 6, '庇護', '#fff3b0', 0.8); return false; }   // 神佑「庇護」
  if (d.bad && u.tauntImmune && hasSt(u, 'taunt')) { popup(u.x, u.y - (u.fh || 46) - 6, '免疫', '#f2efe4', 0.8); return false; }   // 挑釁：免疫
  u.sts = u.sts || {}; u.cool = u.cool || {}; u.mods = u.mods || [];
  const pow = spec.pow ?? d.pow, turns = spec.turns ?? d.turns, at = B.turn || 0;
  const res = (u.def && u.def.resist && u.def.resist[spec.type]) || 0;
  const fail = () => { if (d.bad) popup(u.x, u.y - (u.fh || 46) - 6, '沒有效果', '#a8a6c0', 0.75); return false; };
  const hw = d.bad && heavyOn(u) >= 1 ? pm(u, 'heavyArmor', 'haWard') : 0;   // 重甲「不倒」
  if (u.cool[spec.type] > 0 || Math.random() >= (spec.chance ?? 1) * (1 - res) * (1 - hw)) return fail();
  if (d.mod) {
    // 數值增減：同一招刷新（spec.stack＝這招可以疊到多少），不同招各一筆
    const k = key || spec.key || src || spec.type, ex = u.mods.find(m => m.type === spec.type && m.key === k);
    if (ex) { ex.pow = spec.stack ? Math.min(spec.stack, Math.round((ex.pow + pow) * 100) / 100) : pow; ex.turns = turns; ex.at = at; ex.src = src; }
    else u.mods.push({ type: spec.type, pow, turns, at, key: k, src });
  } else {
    // 異常狀態：同一種只留一個。比總量（效果量 × 剩下回合），大的整組留下；控制類直接比剩幾次
    const ex = u.sts[spec.type];
    if (ex && d.bad) {
      const oldV = d.ctrl ? ex.turns : ex.pow * ex.turns, newV = d.ctrl ? turns : pow * turns;
      if (newV < oldV) return fail();
    }
    u.sts[spec.type] = { pow, turns, src, at };
  }
  popup(u.x, u.y - (u.fh || 46) - 6, d.name, d.col, 0.85);
  if (spec.type === 'stun' || spec.type === 'sleep') interruptCharge(u);   // 蓄力中被暈、被弄睡：大招沒了
  return true;
}
function clearStatus(u, type) {
  if (STATUS[type] && STATUS[type].mod) { u.mods = (u.mods || []).filter(m => m.type !== type); return; }
  if (!u.sts || !u.sts[type]) return;
  delete u.sts[type];
  if (STATUS[type].ctrl) { u.cool = u.cool || {}; u.cool[type] = CTRL_COOL; }
}
const hasSt = (u, t) => STATUS[t] && STATUS[t].mod ? !!(u.mods && u.mods.some(m => m.type === t)) : !!(u.sts && u.sts[t]);
const stPow = (u, t) => STATUS[t] && STATUS[t].mod ? (u.mods || []).filter(m => m.type === t).reduce((a, m) => a + m.pow, 0) : (u.sts && u.sts[t] ? u.sts[t].pow : 0);
// 某個數值的增減倍率：增益、減益各自最多 50%，再相減
function modMul(u, stat) {
  let up = 0, dn = 0;
  for (const m of u.mods || []) { const d = STATUS[m.type]; if (d.mod !== stat) continue; if (d.bad) dn += m.pow; else up += m.pow; }
  return 1 + Math.min(MOD_CAP, up) - Math.min(MOD_CAP, dn);
}
// 重甲（槍兵被動）：被盯上時 1（全效），熟練度「一直穿著」平常 0.5，其他 0
const heavyOn = u => !u || !u.m || typeof hasPassive !== 'function' || !hasPassive(u, 'heavyArmor') ? 0 : hasSt(u, 'taunt') ? 1 : pm(u, 'heavyArmor', 'haHalf') ? 0.5 : 0;
// 加上狀態以後的數值
function eff(u) {
  const st = { ...u.st };
  const ha = heavyOn(u); if (ha) { const k = 1 + (0.3 + pm(u, 'heavyArmor', 'haPow')) * ha; st.def *= k; st.mdef *= k; }
  st.atk *= modMul(u, 'atk') * (hasSt(u, 'burn') ? 0.8 : 1);
  st.def *= modMul(u, 'def') * (hasSt(u, 'ironwall') ? 2 + (u.wallDef || 0) : 1);
  if (hasSt(u, 'ironwall') && u.wallMdef) st.mdef *= 1 + u.wallMdef;
  st.spd *= modMul(u, 'spd');
  st.matk *= modMul(u, 'matk');
  st.mdef *= modMul(u, 'mdef');
  if (u.def && u.def.pack && B.enemies) st.atk *= 1 + 0.1 * (B.enemies.filter(e => e.alive && e.def.pack).length - 1);
  if (u.prefix) st.atk *= PREFIXES[u.prefix].atk || 1;
  return st;
}
// 輪到的人行動完（或輪到了但動不了）：持續傷害／回復發作，再倒數回合
async function endTurn(u) {
  if (!u.alive) return;
  u.sts = u.sts || {}; u.mods = u.mods || []; u.cool = u.cool || {};
  for (const t of ['poison', 'burn']) if (u.sts[t]) {
    const dmg = Math.max(1, Math.round(u.maxhp * u.sts[t].pow));
    u.hp = Math.max(0, u.hp - dmg); u.flash = 0.6;
    popup(u.x, u.y - (u.fh || 46) * 0.7, String(dmg), STATUS[t].col, 1);
    sfx(t === 'poison' ? 'poison' : 'fire');
    msg(`${u.name}受到${STATUS[t].name}的傷害！`); renderParty(); await wait(450);
    if (u.hp <= 0) { await knockOut(u); return; }
  }
  // 熟練度：挑釁、鐵壁期間回血；再生
  const rg = (hasSt(u, 'taunt') ? u.tauntRegen || 0 : 0) + (hasSt(u, 'ironwall') ? u.wallRegen || 0 : 0);
  if (rg && u.hp < u.maxhp) { const h = Math.max(1, Math.round(u.maxhp * rg)); u.hp = Math.min(u.maxhp, u.hp + h); popup(u.x, u.y - 40, '+' + h, '#7fe07a'); }
  if (u.sts.regen) { const h = Math.max(1, Math.round(u.maxhp * u.sts.regen.pow)); u.hp = Math.min(u.maxhp, u.hp + h); popup(u.x, u.y - 40, '+' + h, '#7fe07a'); }
  // 控制後的免疫先倒數（剛結束的控制，從下一次開始算）
  for (const t in u.cool) if (--u.cool[t] <= 0) delete u.cool[t];
  const now = B.turn || 0;
  for (const t in u.sts) {
    const s = u.sts[t], d = STATUS[t];
    if (t === 'stun') continue;   // 暈眩在跳過行動時扣（canAct）
    if (d.ctrl || (s.at ?? -1) < now) if (--s.turns <= 0) {
      if (t === 'immovable' && s.breath && u.hp < u.maxhp) { const h = Math.max(1, Math.round(u.maxhp * s.breath)); u.hp = Math.min(u.maxhp, u.hp + h); popup(u.x, u.y - 40, '+' + h, '#7fe07a'); }   // 不動如山「喘息」
      const burst = t === 'poison' && u.side === 'enemy' && s.burst && u.hp > 1 ? Math.max(1, Math.round(u.hp * s.burst)) : 0;
      clearStatus(u, t);
      if (burst) {   // 劇毒之霧「毒發」
        u.hp = Math.max(0, u.hp - burst); u.flash = 0.8; u.shake = 1;
        popup(u.x, u.y - (u.fh || 46) * 0.7, String(burst), STATUS.poison.col, 1.2); sfx('poison');
        msg(`${u.name}體內的毒發作了！`); renderParty(); await wait(500);
        if (u.hp <= 0) { await knockOut(u); return; }
      }
    }
  }
  u.mods = u.mods.filter(m => (m.at ?? -1) >= now || --m.turns > 0);
  renderParty();
}
// 行動前：睡著、麻痺就不能動；回傳 false 表示這回合不能行動
async function canAct(u) {
  if (hasSt(u, 'stun')) { msg(`${u.name}頭昏眼花，動不了！`); popup(u.x, u.y - (u.fh || 46) - 4, '暈眩', '#ffd75a', 0.9); u.shake = 1; await wait(600); if (--u.sts.stun.turns <= 0) { clearStatus(u, 'stun'); u.cool.stun++; } return false; }   // 這次的行動完還會倒數一次免疫，先補回來
  if (hasSt(u, 'sleep')) { msg(`${u.name}睡得正熟……`); popup(u.x, u.y - (u.fh || 46) - 4, 'Zzz', '#7ab8ff', 0.9); await wait(600); return false; }
  if (hasSt(u, 'paralyze') && Math.random() < stPow(u, 'paralyze')) { msg(`${u.name}全身麻痺，動不了！`); sfx('zap'); u.shake = 1; await wait(600); return false; }
  return true;
}
// 顯示用：異常狀態各一個；數值增減同一種合成一個（數字＝最快消失的那筆還剩幾次，明細另外列）
function stView(u) {
  const out = Object.entries(u.sts || {}).map(([t, s]) => ({ t, turns: s.turns, pow: s.pow, list: [s] }));
  const g = {};
  for (const m of u.mods || []) (g[m.type] = g[m.type] || []).push(m);
  for (const [t, l] of Object.entries(g)) out.push({ t, turns: Math.min(...l.map(m => m.turns)), pow: Math.min(MOD_CAP, l.reduce((a, m) => a + m.pow, 0)), list: l });
  return out;
}
function statusLines(u) {
  return stView(u).map(v => {
    const d = STATUS[v.t], many = v.list.length > 1;
    const det = many ? `<br><span class="dim">　${v.list.map(m => `${m.src || ''} ${d.text(m)}（剩 ${m.turns}）`).join('、')}${v.pow < v.list.reduce((a, m) => a + m.pow, 0) ? '，最多 ' + pc(MOD_CAP) : ''}</span>` : '';
    return { t: v.t, html: `<i class="sti" style="--i:${d.icon}"></i><b style="color:${d.col}">${d.name}</b>　${d.text(v)}　<span class="dim">${d.ctrl ? `還會少動 ${v.turns} 次` : `還剩 ${v.turns} 回合`}${!many && v.list[0].src ? '（' + v.list[0].src + '）' : ''}</span>${det}` };
  });
}
const statusIcons = u => stView(u).map(v => `<i class="sti" style="--i:${STATUS[v.t].icon}" title="${STATUS[v.t].name}　剩 ${v.turns}"><b class="stn">${v.turns}</b></i>`).join('');
// 招式說明裡的狀態文字：中毒（每回合 5%，4 回合，成功率 60%）
function statusSpecText(sp) {
  const d = STATUS[sp.type], s = { pow: sp.pow ?? d.pow };
  return `${d.name}（${d.text(s)}，${sp.turns ?? d.turns} 回合${sp.chance != null && sp.chance < 1 ? `，成功率 ${pc(sp.chance)}` : ''}）`;
}

// ============================================================
// 怪物圖鑑（艾倫的筆記本）
// S.book[怪物] = { kills, places: { 'field:day': true }, moves: { 招式: true }, drops: { 道具: true }, lore }
// ============================================================
const KNOW_KILLS = 8;   // 打倒幾次之後看得到 HP 數字、弱點
const bookOf = id => (S.book = S.book || {}, S.book[id] = S.book[id] || { kills: 0, places: {}, moves: {}, drops: {} });
const knows = id => S.book && S.book[id] && S.book[id].kills >= KNOW_KILLS;
function bookSee(id) { const b = bookOf(id); b.places[S.mapId + ':' + (S.map.dungeon ? 'all' : inSpan(hourNow(), 19, 6) ? 'night' : 'day')] = true; }
function bookLore(id) {
  const b = bookOf(id); if (b.lore) return false;
  b.lore = true; toast(`筆記本：記下了「${ENEMIES[id].name}」的小故事`); return true;
}
function bookPages(id) {
  const d = ENEMIES[id], b = bookOf(id), pages = [];
  const places = Object.keys(b.places).map(k => { const [m, t] = k.split(':'), lv = (SPAWNS[m] && SPAWNS[m].lv) || MAPS[m].lv; return `${MAPS[m].name}${t === 'all' ? '' : t === 'night' ? '・晚上' : '・白天'}${lv ? `（Lv${lv[0]}～${lv[1]}）` : ''}`; });
  pages.push(`【${d.name}】　打倒 ${b.kills} 次\n出沒：${places.join('、') || '？？？'}`);
  const traits = Object.keys(TRAITS).filter(k => d[k]).map(k => TRAITS[k]);
  if (knows(id)) {
    const weak = Object.entries(d.elem || {}).filter(([, v]) => v > 1).map(([k]) => ELEM_NAME[k] || k);
    pages.push(`HP ${d.hp}${d.mp ? '　MP ' + d.mp : ''}　物攻 ${d.atk}　物防 ${d.def}　速度 ${d.spd}\n弱點：${weak.join('、') || '沒有'}${traits.length ? '\n' + traits.join('\n') : ''}`);
  } else pages.push(`（再打倒 ${KNOW_KILLS - b.kills} 次，就能看清楚牠的能力）${traits.length && b.kills ? '\n' + traits.join('\n') : ''}`);
  const mv = d.moves.filter(m => m.name).map(m => b.moves[m.name] ? `${m.name}：${m.desc || ''}${m.status ? '　' + statusSpecText(m.status) : ''}` : '？？？');
  if (mv.length) pages.push('招式\n' + mv.join('\n'));
  const dr = DROPS[id];
  if (dr) {
    const ids = [...(dr.rare || []).map(x => x[0]), ...(dr.equip || []).flatMap(x => x[0]), ...(dr.loot || []).flatMap(x => x[0]), ...(dr.common || []).map(x => x[0])];
    pages.push('掉落物\n' + [...new Set(ids)].map(k => b.drops[k] ? ITEMS[k].name : '？？？').join('、'));
  }
  pages.push(b.lore ? LORE[id].text.join('\n') : `小故事：？？？\n（提示：${LORE[id] ? LORE[id].how : '還沒有線索'}）`);
  return pages;
}
async function bookMenu() {
  let sel = 0;
  while (true) {
    const ids = Object.keys(ENEMIES).filter(id => S.book && S.book[id]);
    const r = await listMenu({
      title: '艾倫的筆記本・怪物', sel, info: `記錄了 ${ids.length} 種`,
      items: () => ids.map(id => ({ label: ENEMIES[id].name, right: `打倒 ${S.book[id].kills} 次${S.book[id].lore ? '　📖' : ''}`, desc: knows(id) ? '已經很了解了' : `再打倒 ${KNOW_KILLS - S.book[id].kills} 次就能看清楚`, id })),
    });
    if (!r) return; sel = r.i;
    await say(null, bookPages(r.item.id));
  }
}
const ELEM_NAME = { fire: '火', water: '水', wind: '風（雷）', earth: '土', light: '聖（光）', dark: '暗' };
