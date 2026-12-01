// ============================================================
// 狀態異常、增益，以及怪物圖鑑（艾倫的筆記本）
// 狀態是「種類」，強度（pow）和回合數由造成它的技能決定；下面是預設值
// 每個角色／怪物身上：u.sts = { 種類: { pow, turns, src } }，u.cool = { 種類: 剩幾回合不會再中 }
// ============================================================
const pc = v => Math.round(v * 100) + '%';
const STATUS = {
  poison: { name: '中毒', icon: 0, bad: true, pow: 0.08, turns: 5, col: '#c08aff', text: s => `每回合 −${pc(s.pow)} HP` },
  paralyze: { name: '麻痺', icon: 1, bad: true, ctrl: true, pow: 0.4, turns: 3, col: '#ffe14a', text: s => `每回合 ${pc(s.pow)} 機率不能行動` },
  sleep: { name: '睡眠', icon: 2, bad: true, ctrl: true, pow: 1, turns: 3, col: '#7ab8ff', text: () => '不能行動，被打就會醒' },
  burn: { name: '灼燒', icon: 3, bad: true, pow: 0.06, turns: 3, col: '#ff8a4a', text: s => `每回合 −${pc(s.pow)} HP，物攻 −20%` },
  slow: { name: '緩速', icon: 4, bad: true, pow: 0.4, turns: 3, col: '#7ab8ff', text: s => `速度 −${pc(s.pow)}` },
  confuse: { name: '混亂', icon: 5, bad: true, ctrl: true, pow: 0.5, turns: 3, col: '#ff8af0', text: s => `${pc(s.pow)} 機率攻擊隨機目標` },
  silence: { name: '沉默', icon: 6, bad: true, pow: 1, turns: 3, col: '#ff8a9a', text: () => '不能用花 MP 的技能' },
  blind: { name: '失明', icon: 7, bad: true, pow: 0.5, turns: 3, col: '#a8a6c0', text: s => `物理傷害 −${pc(s.pow)}，不會爆擊` },
  atkUp: { name: '攻擊提升', icon: 8, pow: 0.25, turns: 3, opp: 'atkDown', col: '#ff9a6a', text: s => `物攻 +${pc(s.pow)}` },
  defUp: { name: '防禦提升', icon: 9, pow: 0.25, turns: 3, opp: 'defDown', col: '#7ab8ff', text: s => `物防 +${pc(s.pow)}` },
  spdUp: { name: '速度提升', icon: 10, pow: 0.25, turns: 3, col: '#ffe14a', text: s => `速度 +${pc(s.pow)}` },
  matkUp: { name: '魔攻提升', icon: 11, pow: 0.25, turns: 3, col: '#c08aff', text: s => `魔攻 +${pc(s.pow)}` },
  atkDown: { name: '攻擊下降', icon: 12, bad: true, pow: 0.25, turns: 3, opp: 'atkUp', col: '#ff8a7a', text: s => `物攻 −${pc(s.pow)}` },
  defDown: { name: '防禦下降', icon: 13, bad: true, pow: 0.25, turns: 3, opp: 'defUp', col: '#ff8a7a', text: s => `物防 −${pc(s.pow)}` },
  taunt: { name: '嘲諷', icon: 14, pow: 3, turns: 3, col: '#ff9a6a', text: s => `被敵人盯上的機率 ×${s.pow}` },
  guardUp: { name: '舉盾', icon: 9, pow: 0.5, turns: 3, col: '#9fd0ff', text: s => `下一次受到的物理傷害 −${pc(s.pow)}` },
  mbarrier: { name: '魔力屏障', icon: 11, pow: 0.5, turns: 2, col: '#b8a0ff', text: s => `受到的魔法傷害 −${pc(s.pow)}` },
  stone: { name: '石化', icon: 9, pow: 0.8, turns: 2, col: '#c8c8d0', text: s => `受到的物理傷害 −${pc(s.pow)}，這回合不攻擊` },
  ironwall: { name: '鐵壁', icon: 9, pow: 1, turns: 2, col: '#ffd75a', text: () => '物防 ×2，被打就反擊' },
  stun: { name: '暈眩', icon: 1, bad: true, ctrl: true, pow: 1, turns: 2, col: '#ffd75a', text: () => '下一次行動不能動' },
  regen: { name: '再生', icon: 15, pow: 0.06, turns: 3, col: '#7fe07a', text: s => `每回合回復 ${pc(s.pow)} HP` },
};
const CTRL_COOL = 2;   // 睡眠、麻痺、混亂結束後，幾回合內不會再中同一種

// 套用狀態：成功回傳 true
function applyStatus(u, spec, src) {
  const d = STATUS[spec.type]; if (!d || !u.alive) return false;
  if (d.bad && u.tauntImmune && hasSt(u, 'taunt')) { popup(u.x, u.y - (u.fh || 46) - 6, '免疫', '#f2efe4', 0.8); return false; }   // 挑釁：免疫
  u.sts = u.sts || {}; u.cool = u.cool || {};
  const pow = spec.pow ?? d.pow, turns = spec.turns ?? d.turns;
  const res = (u.def && u.def.resist && u.def.resist[spec.type]) || 0;
  if (u.cool[spec.type] > 0 || Math.random() >= (spec.chance ?? 1) * (1 - res)) {
    if (d.bad) popup(u.x, u.y - (u.fh || 46) - 6, '沒有效果', '#a8a6c0', 0.75);
    return false;
  }
  if (d.opp && u.sts[d.opp]) {   // 提升和下降互相抵消
    delete u.sts[d.opp]; popup(u.x, u.y - (u.fh || 46) - 6, '抵消', '#f2efe4', 0.8); return true;
  }
  const ex = u.sts[spec.type];
  if (ex && ex.pow > pow) ex.turns = Math.max(ex.turns, turns);   // 比較弱：只補回合數
  else u.sts[spec.type] = { pow, turns, src };
  popup(u.x, u.y - (u.fh || 46) - 6, d.name, d.col, 0.85);
  return true;
}
function clearStatus(u, type) {
  if (!u.sts || !u.sts[type]) return;
  delete u.sts[type];
  if (STATUS[type].ctrl) { u.cool = u.cool || {}; u.cool[type] = CTRL_COOL; }
}
const hasSt = (u, t) => !!(u.sts && u.sts[t]);
const stPow = (u, t) => (u.sts && u.sts[t] ? u.sts[t].pow : 0);
// 加上狀態以後的數值
function eff(u) {
  const st = { ...u.st };
  st.atk *= (1 + stPow(u, 'atkUp') - stPow(u, 'atkDown')) * (hasSt(u, 'burn') ? 0.8 : 1);
  st.def *= (1 + stPow(u, 'defUp') - stPow(u, 'defDown')) * (hasSt(u, 'ironwall') ? 2 + (u.wallDef || 0) : 1);
  if (hasSt(u, 'ironwall') && u.wallMdef) st.mdef *= 1 + u.wallMdef;
  st.spd *= (1 + stPow(u, 'spdUp')) * (1 - stPow(u, 'slow'));
  st.matk *= 1 + stPow(u, 'matkUp');
  if (u.def && u.def.pack && B.enemies) st.atk *= 1 + 0.1 * (B.enemies.filter(e => e.alive && e.def.pack).length - 1);
  if (u.prefix) st.atk *= PREFIXES[u.prefix].atk || 1;
  return st;
}
// 回合結束：中毒、灼燒扣血，再生回血，回合數倒數
async function tickStatuses() {
  for (const u of [...B.party, ...B.enemies]) {
    if (!u.alive || !u.sts) continue;
    for (const t of ['poison', 'burn']) if (u.sts[t]) {
      const dmg = Math.max(1, Math.round(u.maxhp * u.sts[t].pow));
      u.hp = Math.max(0, u.hp - dmg); u.flash = 0.6;
      popup(u.x, u.y - (u.fh || 46) * 0.7, String(dmg), STATUS[t].col, 1);
      sfx(t === 'poison' ? 'poison' : 'fire');
      msg(`${u.name}受到${STATUS[t].name}的傷害！`); renderParty(); await wait(450);
      if (u.hp <= 0) { await knockOut(u); break; }
    }
    if (!u.alive) continue;
    // 熟練度：挑釁、鐵壁期間回血
    const rg = (hasSt(u, 'taunt') ? u.tauntRegen || 0 : 0) + (hasSt(u, 'ironwall') ? u.wallRegen || 0 : 0);
    if (rg && u.hp < u.maxhp) { const h = Math.max(1, Math.round(u.maxhp * rg)); u.hp = Math.min(u.maxhp, u.hp + h); popup(u.x, u.y - 40, '+' + h, '#7fe07a'); }
    if (u.sts.regen) { const h = Math.max(1, Math.round(u.maxhp * u.sts.regen.pow)); u.hp = Math.min(u.maxhp, u.hp + h); popup(u.x, u.y - 40, '+' + h, '#7fe07a'); }
    for (const t in u.sts) if (--u.sts[t].turns <= 0) clearStatus(u, t);
    for (const t in u.cool || {}) if (--u.cool[t] <= 0) delete u.cool[t];
  }
  renderParty();
}
// 行動前：睡著、麻痺就不能動；回傳 false 表示這回合不能行動
async function canAct(u) {
  if (hasSt(u, 'stun')) { msg(`${u.name}頭昏眼花，動不了！`); popup(u.x, u.y - (u.fh || 46) - 4, '暈眩', '#ffd75a', 0.9); u.shake = 1; await wait(600); clearStatus(u, 'stun'); return false; }
  if (hasSt(u, 'sleep')) { msg(`${u.name}睡得正熟……`); popup(u.x, u.y - (u.fh || 46) - 4, 'Zzz', '#7ab8ff', 0.9); await wait(600); return false; }
  if (hasSt(u, 'paralyze') && Math.random() < stPow(u, 'paralyze')) { msg(`${u.name}全身麻痺，動不了！`); sfx('zap'); u.shake = 1; await wait(600); return false; }
  return true;
}
// 狀態清單的文字（查看、圖鑑用）
function statusLines(u) {
  return Object.entries(u.sts || {}).map(([t, s]) => ({ t, html: `<i class="sti" style="--i:${STATUS[t].icon}"></i><b style="color:${STATUS[t].col}">${STATUS[t].name}</b>　${STATUS[t].text(s)}　<span class="dim">還剩 ${s.turns} 回合${s.src ? '（' + s.src + '）' : ''}</span>` }));
}
const statusIcons = u => Object.keys(u.sts || {}).map(t => `<i class="sti" style="--i:${STATUS[t].icon}" title="${STATUS[t].name}"></i>`).join('');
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
