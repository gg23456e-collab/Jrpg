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
};
const profName = id => id === 'attack' ? '普攻' : SKILLS[id] ? SKILLS[id].name : PASSIVES[id] ? PASSIVES[id].name : id;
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
