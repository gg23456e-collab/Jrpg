// ============================================================
// 熟練度：用 10／30／60 次升到 1／2／3 級（一場戰鬥同一招最多算 3 次）
// 每升一級二選一；1、2 級是數值，3 級是質變。被動：裝著打一場 +1、觸發一次 +1
// m.prof[招式] = { n: 用了幾次, pick: [第 1 級選 0 或 1, 第 2 級…] }
// ============================================================
const PROF_NEED = [10, 30, 60], PROF_CAP = 3;
const PO = (n, d, m) => ({ n, d, m });
const PROF = {
  attack: [
    [PO('威力 +10%', '普攻的傷害 +10%', { pow: 0.1 }), PO('爆擊率 +8%', '普攻的爆擊率 +8%', { crit: 0.08 })],
    [PO('必中', '普攻不會被閃開', { sure: 1 }), PO('斬殺', '對 HP 低於 30% 的敵人傷害 +25%', { exec: 0.25 })],
    [PO('回收', '普攻打中時回 1 MP', { mpHit: 1 }), PO('追擊', '20% 機率多打一下（威力 50%）', { follow: 0.2 })],
  ],
  slash: [
    [PO('威力 +12%', '強力斬的傷害 +12%', { pow: 0.12 }), PO('MP −1', '強力斬少花 1 MP', { mpCut: 1 })],
    [PO('爆擊率 +10%', '強力斬的爆擊率 +10%', { crit: 0.1 }), PO('無視防禦 20%', '計算傷害時，敵人的物防只算 80%', { pierce: 0.2 })],
    [PO('暈眩', '20% 機率讓敵人暈眩，下一次行動不能動', { stun: 0.2 }), PO('破甲', '打中後敵人物防 −15%（2 回合）', { armor: 0.15 })],
  ],
  provoke: [
    [PO('多 1 回合', '挑釁持續 4 回合', { turns: 1 }), PO('MP −1', '挑釁少花 1 MP', { mpCut: 1 })],
    [PO('減傷', '挑釁期間受到的傷害 −10%', { tauntDr: 0.1 }), PO('回血', '挑釁期間每回合回 3% HP', { tauntRegen: 0.03 })],
    [PO('護盾', '施放時得到護盾，擋下一次受到傷害的 20%', { shield: 0.2 }), PO('免疫', '挑釁期間不會中異常狀態', { immune: 1 })],
  ],
  ironWall: [
    [PO('反擊威力 +20%', '反擊從物攻 ×1.2 變 ×1.44', { counter: 0.2 }), PO('MP −1', '鐵壁反擊少花 1 MP', { mpCut: 1 })],
    [PO('物防 ×2.2', '期間物防 ×2 變 ×2.2', { wallDef: 0.2 }), PO('回血', '期間每回合回 3% HP', { wallRegen: 0.03 })],
    [PO('魔防也加', '期間魔防也 ×1.5', { wallMdef: 0.5 }), PO('震退', '反擊有 15% 機率讓敵人暈眩', { counterStun: 0.15 })],
  ],
  steelBreak: [
    [PO('威力 +12%', '斷鋼斬的傷害 +12%', { pow: 0.12 }), PO('MP −2', '斷鋼斬少花 2 MP', { mpCut: 2 })],
    [PO('無視防禦 25%', '計算傷害時，敵人的物防只算 75%', { pierce: 0.25 }), PO('爆擊傷害 +30%', '斷鋼斬爆擊時傷害更高', { critDmg: 0.3 })],
    [PO('一刀了結', '用斷鋼斬打倒敵人時，下回合不會累', { killFresh: 1 }), PO('硬撐', '累的那回合受到的傷害 −30%', { tiredDr: 0.3 })],
  ],
  galeCombo: [
    [PO('威力 +12%', '每刀的傷害 +12%', { pow: 0.12 }), PO('破甲加深', '每刀破甲 −10% 變 −12%（最多 −36%）', { shred: 0.02 })],
    [PO('爆擊率 +7%', '每刀的爆擊率 +7%', { crit: 0.07 }), PO('吸血 10%', '造成傷害的 10% 變成自己的 HP', { drain: 0.1 })],
    [PO('第 4 刀', '最後多砍一刀（威力 50%）', { extra: 0.5 }), PO('亂斬', '3 刀可以分別砍不同的敵人', { spread: 1 })],
  ],
  lastStand: [
    [PO('更猛', '物攻 +30% 變 +36%', { lsPow: 0.06 }), PO('門檻放寬', 'HP 低於 38% 就生效', { lsTh: 0.08 })],
    [PO('喘口氣', '每場第一次進入低血時，回 8% HP', { lsHeal: 0.08 }), PO('餘勁', 'HP 回到門檻以上後，效果多留 1 回合', { lsLinger: 1 })],
    [PO('咬牙', '生效時受到的傷害 −15%', { lsDr: 0.15 }), PO('殺紅眼', '生效時爆擊率 +15%', { lsCrit: 0.15 })],
  ],
  insight: [   // 看出破綻：敵人物防被降低時爆擊率 +15%
    [PO('爆擊率 +19%', '看破的爆擊率 +15% 變 +19%', { insCrit: 0.04 }), PO('爆擊更痛', '看破生效時，爆擊傷害 +15%', { insCd: 0.15 })],
    [PO('冷靜', '看破生效時打出爆擊，回 2 MP', { insMp: 2 }), PO('破綻擴大', '看破生效時打出爆擊，讓敵人物防再 −10%（2 回合）', { insShred: 0.1 })],
    [PO('必中要害', '看破生效時，這次行動的第一下必定爆擊', { insFirst: 1 }), PO('乘勝追擊', '打出爆擊後，下一次攻擊威力 +15%', { insNext: 0.15 })],
  ],
  // ---- 神官 ----
  maceAttack: [
    [PO('威力 +10%', '普攻的傷害 +10%', { pow: 0.1 }), PO('爆擊率 +8%', '普攻的爆擊率 +8%', { crit: 0.08 })],
    [PO('回魔', '普攻打中時回 1 MP', { mpHit: 1 }), PO('破甲', '普攻讓敵人物防 −10%（2 回合）', { armor: 0.1 })],
    [PO('震暈', '普攻 15% 機率讓敵人暈眩', { stun: 0.15 }), PO('聖擊', '普攻變成聖屬性（不死系怕）', { holy: 1 })],
  ],
  cure: [
    [PO('治療量 +12%', '治療回復的 HP +12%', { pow: 0.12 }), PO('MP −1', '治療少花 1 MP', { mpCut: 1 })],
    [PO('大成功', '15% 機率治療量 ×1.5', { hcrit: 0.15 }), PO('驅毒', '治療時順便解除中毒', { cleansePsn: 1 })],
    [PO('先手', '用治療的這回合最先行動', { first: 1 }), PO('振奮', '被治療的人下一次行動傷害 +10%', { cheer: 0.1 })],
  ],
  blessAll: [
    [PO('治療量 +10%', '祝福回復的 HP +10%', { pow: 0.1 }), PO('MP −2', '祝福少花 2 MP', { mpCut: 2 })],
    [PO('大成功', '15% 機率治療量 ×1.5', { hcrit: 0.15 }), PO('魔防加護', '全隊魔防 +10%（2 回合）', { mdefUp: 0.1 })],
    [PO('先手', '用祝福的這回合最先行動', { first: 1 }), PO('鼓舞', '全隊下一次行動傷害 +10%', { cheer: 0.1 })],
  ],
  rescue: [
    [PO('MP −4', '救援少花 4 MP', { mpCut: 4 }), PO('救得更好', '救起來時 HP 20% 變 30%', { rvHp: 0.1 })],
    [PO('護住', '救起來的人 1 回合受到的傷害 −30%', { rvDr: 0.3 }), PO('回神', '救起來的人回 20% MP', { rvMp: 0.2 })],
    [PO('再一次', '一場可以用 2 次', { rvTimes: 1 }), PO('馬上起身', '救起來的人馬上可以行動一次', { rvAct: 1 })],
  ],
  holyLight: [
    [PO('威力 +12%', '聖光的傷害 +12%', { pow: 0.12 }), PO('MP −1', '聖光少花 1 MP', { mpCut: 1 })],
    [PO('爆擊率 +10%', '聖光的爆擊率 +10%', { crit: 0.1 }), PO('無視魔防 20%', '計算傷害時，敵人的魔防只算 80%', { pierce: 0.2 })],
    [PO('削弱', '25% 機率讓敵人物攻 −15%（2 回合）', { weakCh: 0.25 }), PO('餘波', '打中後，再打另一隻敵人（威力 30%）', { splash: 0.3 })],
  ],
  divinePunish: [
    [PO('威力 +10%', '神罰的傷害 +10%', { pow: 0.1 }), PO('MP −2', '神罰少花 2 MP', { mpCut: 2 })],
    [PO('爆擊率 +10%', '神罰的爆擊率 +10%', { crit: 0.1 }), PO('淨化不死', '打不死系必定爆擊', { undeadCrit: 1 })],
    [PO('冷卻 −1', '神罰的冷卻 2 變 1', { cdCut: 1 }), PO('斬殺', '對 HP 低於 30% 的敵人傷害 +30%', { exec: 0.3 })],
  ],
  holyShield: [
    [PO('護盾 +15%', '聖盾吸收的傷害 +15%', { pow: 0.15 }), PO('MP −2', '聖盾少花 2 MP', { mpCut: 2 })],
    [PO('多 1 回合', '聖盾持續 3 回合變 4 回合', { turns: 1 }), PO('冷卻 −1', '聖盾的冷卻 2 變 1', { cdCut: 1 })],
    [PO('反彈', '聖盾被打破時，對攻擊者造成魔攻 ×1.0 的聖傷害', { reflect: 1 }), PO('雙重', '布羅自己也得到一半的護盾', { twin: 0.5 })],
  ],
  blessing: [
    [PO('效果 +38%', '神佑的治療加成 +30% 變 +38%', { bsPow: 0.08 }), PO('門檻放寬', 'HP 低於 38% 就生效', { bsTh: 0.08 })],
    [PO('穩住', '被神佑治療的人 1 回合受到的傷害 −15%', { bsDr: 0.15 }), PO('感恩', '神佑生效時回 2 MP', { bsMp: 2 })],
    [PO('奇蹟', '每場第一次生效，治療量 ×2', { bsMiracle: 1 }), PO('庇護', '被神佑治療的人 1 回合不會中異常狀態', { bsWard: 1 })],
  ],
  // ---- 魔法師 ----
  staffAttack: [
    [PO('威力 +10%', '普攻的傷害 +10%', { pow: 0.1 }), PO('爆擊率 +8%', '普攻的爆擊率 +8%', { crit: 0.08 })],
    [PO('回魔', '普攻打中時回 1 MP', { mpHit: 1 }), PO('無視魔防 15%', '計算傷害時，敵人的魔防只算 85%', { pierce: 0.15 })],
    [PO('回收', '普攻打倒敵人時回 3 MP', { killMp: 3 }), PO('連發', '20% 機率多打一發（威力 50%）', { follow: 0.2 })],
  ],
  fireball: [
    [PO('威力 +12%', '火焰彈的傷害 +12%', { pow: 0.12 }), PO('MP −1', '火焰彈少花 1 MP', { mpCut: 1 })],
    [PO('爆擊率 +10%', '火焰彈的爆擊率 +10%', { crit: 0.1 }), PO('無視魔防 20%', '計算傷害時，敵人的魔防只算 80%', { pierce: 0.2 })],
    [PO('灼燒', '30% 機率讓敵人灼燒（2 回合，每回合 −5% HP）', { burnCh: 0.3 }), PO('貫穿', '打中後，餘波打另一隻敵人（威力 40%）', { splash: 0.4 })],
  ],
  thunder: [
    [PO('威力 +8%', '落雷的傷害 +8%', { pow: 0.08 }), PO('MP −2', '落雷少花 2 MP', { mpCut: 2 })],
    [PO('爆擊率 +7%', '落雷的爆擊率 +7%', { crit: 0.07 }), PO('麻痺 10%', '打中的敵人 10% 機率麻痺', { para: 0.1 })],
    [PO('雷暴', '打完後再隨機落一道雷（威力 50%）', { storm: 0.5 }), PO('集中', '敵人只剩 1 隻時，威力 ×1.6', { focus: 0.6 })],
  ],
  iceLance: [
    [PO('威力 +12%', '冰槍的傷害 +12%', { pow: 0.12 }), PO('MP −2', '冰槍少花 2 MP', { mpCut: 2 })],
    [PO('無視魔防 25%', '計算傷害時，敵人的魔防只算 75%', { pierce: 0.25 }), PO('爆擊傷害 +30%', '冰槍爆擊時傷害更高', { critDmg: 0.3 })],
    [PO('凍傷', '打中的敵人緩速 2 回合', { frost: 1 }), PO('碎冰', '用冰槍打倒敵人時，碎片打另一隻（威力 100%）', { shatter: 1 })],
  ],
  meteor: [
    [PO('威力 +8%', '隕石的傷害 +8%', { pow: 0.08 }), PO('MP −3', '隕石少花 3 MP', { mpCut: 3 })],
    [PO('爆擊率 +7%', '隕石的爆擊率 +7%', { crit: 0.07 }), PO('灼燒 30%', '打中的敵人 30% 機率灼燒（2 回合）', { burnCh: 0.3 })],
    [PO('冷卻 −1', '隕石的冷卻 3 變 2', { cdCut: 1 }), PO('餘震', '下一次輪到莉雅時，自動再打全體（威力 40%）', { quake: 0.4 })],
  ],
  poisonMist: [
    [PO('成功率 +15%', '中毒機率 70% 變 85%', { chance: 0.15 }), PO('毒傷 +30%', '每回合 −6% 變 −7.8%', { psnPow: 0.3 })],
    [PO('多 1 回合', '中毒持續 4 回合', { psnTurns: 1 }), PO('MP −2', '劇毒之霧少花 2 MP', { mpCut: 2 })],
    [PO('衰弱', '中毒的敵人物攻 −15%', { weaken: 0.15 }), PO('擴散', '中毒的敵人倒下時，毒會傳給一隻還沒中毒的', { spread: 1 })],
  ],
  weakPoint: [
    [PO('更痛', '打到弱點時 +20% 變 +25%', { wpPow: 0.05 }), PO('回魔', '打到弱點時回 1 MP', { wpMp: 1 })],
    [PO('看穿', '戰鬥一開始就知道敵人的弱點（查看時顯示）', { wpSee: 1 }), PO('乘勝追擊', '打到弱點後，下一招威力 +10%', { wpNext: 0.1 })],
    [PO('連鎖', '打到弱點時，冷卻中的技能冷卻 −1', { wpChain: 1 }), PO('破綻', '打到弱點時 25% 機率讓敵人暈眩 1 次', { wpStun: 0.25 })],
  ],
  exploit: [
    [PO('更痛', '+20% 變 +26%', { exPow: 0.06 }), PO('回魔', '觸發時回 1 MP', { exMp: 1 })],
    [PO('減益也算', '敵人身上有減益（例如物攻下降）也會觸發', { exDebuff: 1 }), PO('趁勢', '觸發時爆擊率 +10%', { exCrit: 0.1 })],
    [PO('延長', '打中時，那個異常狀態多 1 回合（每隻每場一次）', { exExtend: 1 }), PO('收割', '打倒有異常狀態的敵人時回 4 MP', { exReap: 4 })],
  ],
};
const profName = id => id === 'attack' || /Attack$/.test(id) ? '普攻' : SKILLS[id] ? SKILLS[id].name : PASSIVES[id] ? PASSIVES[id].name : id;
const profOf = (m, id) => { m.prof = m.prof || {}; return m.prof[id] = m.prof[id] || { n: 0, pick: [] }; };
const profLv = (m, id) => { const p = m.prof && m.prof[id]; return p ? PROF_NEED.filter(x => p.n >= x).length : 0; };
const profPending = (m, id) => !!PROF[id] && profLv(m, id) > ((m.prof && m.prof[id] && m.prof[id].pick.length) || 0);
const profPendingList = m => Object.keys(PROF).filter(id => profPending(m, id));
// 選好的熟練度加起來：u＝戰鬥中的角色或隊伍資料
function pm(u, id, key) {
  const m = u && (u.m || u), p = m && m.prof && m.prof[id]; if (!p || !PROF[id]) return 0;
  let v = 0; p.pick.forEach((c, i) => { const o = PROF[id][i] && PROF[id][i][c]; if (o && o.m[key]) v += o.m[key]; });
  return v;
}
// 累積：一場同一招最多算 3 次（只有有技能盤的角色）
function profGain(u, id, k = 1) {
  if (!PROF[id] || !u || !u.m || !treeOf(u.m)) return;
  B.profCnt = B.profCnt || {};
  const key = u.m.id + ':' + id, c = B.profCnt[key] || 0; if (c >= PROF_CAP) return;
  const add = Math.min(k, PROF_CAP - c); B.profCnt[key] = c + add; profOf(u.m, id).n += add;
}
function profPick(m, id, c) { const p = profOf(m, id); if (profLv(m, id) > p.pick.length) { p.pick.push(c); return true; } return false; }
// 技能實際花的 MP（熟練度可以省）
const skillMp = (m, s) => s.mp > 0 ? Math.max(1, s.mp - pm(m, s.id, 'mpCut')) : 0;
// 說明文字：熟練度 Lv1（12/30）
function profLine(m, id) {
  const p = (m.prof && m.prof[id]) || { n: 0, pick: [] }, lv = profLv(m, id);
  return lv >= 3 ? `熟練度 Lv3（練滿）` : `熟練度 Lv${lv}（${p.n}/${PROF_NEED[lv]}）`;
}
// 選項按鈕：已選的、可以選的
function profHtml(m, id, attr = 'data-pp') {
  if (!PROF[id]) return '';
  const p = (m.prof && m.prof[id]) || { n: 0, pick: [] }, lv = profLv(m, id);
  let h = `<div class="pf"><div class="pf-h">${profLine(m, id)}</div>`;
  p.pick.forEach((c, i) => { const o = PROF[id][i][c]; h += `<div class="pf-got">Lv${i + 1}　<b>${o.n}</b>　<small>${o.d}</small></div>`; });
  if (lv > p.pick.length) {
    const i = p.pick.length;
    h += `<div class="pf-ask">Lv${i + 1} 二選一：</div><div class="pf-opts">${PROF[id][i].map((o, c) => `<button class="pf-opt" ${attr}="${m.id}:${id}:${c}"><b>${o.n}</b><small>${o.d}</small></button>`).join('')}</div>`;
  } else if (lv < 3) h += `<div class="pf-next">下一級：${PROF[id][lv].map(o => o.n).join('／')}</div>`;
  return h + '</div>';
}
