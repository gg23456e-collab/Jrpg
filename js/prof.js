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
  insight: [
    [PO('更常看破', '反擊機率 15% 變 19%', { insChance: 0.04 }), PO('反擊更痛', '反擊從物攻 ×0.8 變 ×0.96', { insPow: 0.16 })],
    [PO('乘勝追擊', '看破後，下一次攻擊威力 +15%', { insNext: 0.15 }), PO('冷靜', '看破時回 2 MP', { insMp: 2 })],
    [PO('一擊必中', '看破的反擊必定爆擊', { insCrit: 1 }), PO('卸力', '看破時，那一下受到的傷害減半', { insHalf: 0.5 })],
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
const profName = id => id === 'attack' || id === 'staffAttack' ? '普攻' : SKILLS[id] ? SKILLS[id].name : PASSIVES[id] ? PASSIVES[id].name : id;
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
