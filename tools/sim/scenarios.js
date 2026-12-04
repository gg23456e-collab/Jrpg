// 存起來的模擬情境：node tools/sim.js <名字>
//
// 一個情境 = 幾段「戰場」(sections) × 幾種「點法／變化」(rows)，每一格跑 N 組
//   sections：{ name, lv, map（照這張地圖的出怪表抽）, period（'day'/'night'，草原用）, party, fights（連戰幾場，預設 3）,
//               foes（指定怪物，例 ['skeleton','gargoyle']；或每場不同 [['bat'],['ghost','ghost']]）, monLv（怪物等級固定成這個） }
//   party：['allen','lia'] 或 [{ id:'lia', lv:12 }]
//   rows：{ name, heroes: { lia: { tree, prof, slots } } }
//     tree：'rr'＝三條輪流點、[]＝只有中心、['w','p','c']＝照順序一條一條點滿、{ nodes:[...] }＝直接指定格子
//     prof：'none'／'a'（全部練滿選左邊）／'b'（選右邊）／{ base:'none', fireball:{ n:60, pick:[1,0,0] } }
//     slots：{ active:[...], passive:[...] }（不寫就自動排）
//   focus：表格裡「MP、傷害占比、招式」看哪個人
//
// 木樁模式（單測技能）：sections 寫 dummy: { like: 'skeleton'（防禦、弱點、最大 HP 照這隻怪）, n: 1（幾根）, lv, keepResist（保留狀態抗性，預設不保留） }，turns: 10
//   rows：{ name, hero, skill（只用這招，不能用就普攻；'attack'＝只普攻）, heroes }
const SC = {};

const RUIN_SECTIONS = [
  { name: 'Lv4 艾倫單人・草原（怪 Lv1～4）', lv: 4, map: 'field', period: 'day', party: ['allen'] },
  { name: 'Lv7 艾倫單人・遺跡上層（怪 Lv4～6）', lv: 7, map: 'ruin2', party: ['allen'] },
  { name: 'Lv7 三人・遺跡上層（怪 Lv4～6）', lv: 7, map: 'ruin2', party: ['allen', 'lia', 'bro'] },
  { name: 'Lv10 艾倫單人・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen'] },
  { name: 'Lv10 三人・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'lia', 'bro'] },
];

// 信任度：剛入隊（戒備，約一半回合自己行動）、配合（約 5 回合 1 次）、完全聽話，前期會不會難太多
SC['信任度'] = {
  desc: '隊友信任度高低對前期戰鬥的影響（艾倫一定聽話）',
  focus: 'lia',
  sections: [
    { name: 'Lv4 兩人・草原白天', lv: 4, map: 'field', period: 'day', party: ['allen', 'lia'] },
    { name: 'Lv5 三人・草原晚上', lv: 5, map: 'field', period: 'night', party: ['allen', 'lia', 'bro'] },
    { name: 'Lv7 三人・遺跡上層', lv: 7, map: 'ruin2', party: ['allen', 'lia', 'bro'] },
    { name: 'Lv7 四人・遺跡上層（菲）', lv: 7, map: 'ruin2', party: ['allen', 'lia', 'bro', 'fei'] },
  ],
  rows: [
    { name: '完全聽話', heroes: { allen: { tree: 'rr' }, lia: { tree: 'rr' }, bro: { tree: 'rr' }, fei: { tree: 'rr' } } },
    { name: '配合（信任 10）', heroes: { allen: { tree: 'rr' }, lia: { tree: 'rr', trust: 10 }, bro: { tree: 'rr', trust: 10 }, fei: { tree: 'rr', trust: 10 } } },
    { name: '剛入隊（信任 0）', heroes: { allen: { tree: 'rr' }, lia: { tree: 'rr', trust: 0 }, bro: { tree: 'rr', trust: 0 }, fei: { tree: 'rr', trust: 0 } } },
  ],
};

SC['劍士點法'] = {
  desc: '比較艾倫（劍士）的點法；莉雅固定平均點',
  focus: 'allen',
  sections: RUIN_SECTIONS,
  rows: [
    { name: '只有中心', heroes: { allen: { tree: [] }, lia: { tree: 'rr' } } },
    { name: '攻擊→技巧', heroes: { allen: { tree: ['a', 't', 'd'] }, lia: { tree: 'rr' } } },
    { name: '防守→攻擊', heroes: { allen: { tree: ['d', 'a', 't'] }, lia: { tree: 'rr' } } },
    { name: '平均點', heroes: { allen: { tree: 'rr' }, lia: { tree: 'rr' } } },
  ],
};

SC['魔法師點法'] = {
  desc: '比較莉雅（魔法師）的點法；艾倫固定平均點',
  focus: 'lia',
  sections: [
    RUIN_SECTIONS[2], RUIN_SECTIONS[4],
    { name: 'Lv10 艾倫＋莉雅・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'lia'] },
  ],
  rows: [
    { name: '只有中心', heroes: { lia: { tree: [] } } },
    { name: '破壞→殲滅', heroes: { lia: { tree: ['p', 'w', 'c'] } } },
    { name: '殲滅→破壞', heroes: { lia: { tree: ['w', 'p', 'c'] } } },
    { name: '控制→殲滅', heroes: { lia: { tree: ['c', 'w', 'p'] } } },
    { name: '平均點', heroes: { lia: { tree: 'rr' } } },
  ],
};

SC['莉雅木樁'] = {
  desc: '莉雅 Lv10 技能盤全點、熟練度沒練，每招單獨對木樁打 10 回合（木樁的防禦照 Lv8 骷髏兵）',
  focus: 'lia',
  sections: [
    { name: '單體木樁（像 Lv8 骷髏兵）', lv: 10, party: ['lia'], dummy: { like: 'skeleton', n: 1, lv: 8 }, turns: 10 },
    { name: '三根木樁（像 Lv8 骷髏兵）', lv: 10, party: ['lia'], dummy: { like: 'skeleton', n: 3, lv: 8 }, turns: 10 },
  ],
  rows: ['attack', 'fireball', 'thunder', 'iceLance', 'meteor', 'poisonMist'].map(id => ({
    name: id, hero: 'lia', skill: id, heroes: { lia: { tree: { nodes: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'core'] }, slots: { active: id === 'attack' ? [] : [id], passive: [] } } },
  })),
};

SC['神官點法'] = {
  desc: '比較布羅（神官）的點法；艾倫、莉雅固定平均點',
  focus: 'bro',
  sections: [
    RUIN_SECTIONS[2], RUIN_SECTIONS[4],
    { name: 'Lv10 艾倫＋布羅・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'bro'] },
  ],
  rows: [
    { name: '只有中心', heroes: { bro: { tree: [] } } },
    { name: '治癒→審判', heroes: { bro: { tree: ['h', 'j', 'g'] } } },
    { name: '審判→治癒', heroes: { bro: { tree: ['j', 'h', 'g'] } } },
    { name: '守護→治癒', heroes: { bro: { tree: ['g', 'h', 'j'] } } },
    { name: '平均點', heroes: { bro: { tree: 'rr' } } },
  ],
};

SC['布羅木樁'] = {
  desc: '布羅 Lv10 技能盤全點、熟練度沒練，攻擊招式單獨對木樁打 10 回合（木樁像 Lv8 骷髏兵：怕聖屬性）',
  focus: 'bro',
  sections: [{ name: '單體木樁（像 Lv8 骷髏兵）', lv: 10, party: ['bro'], dummy: { like: 'skeleton', n: 1, lv: 8 }, turns: 10 }],
  rows: ['attack', 'holyLight', 'divinePunish'].map(id => ({
    name: id, hero: 'bro', skill: id, heroes: { bro: { tree: { nodes: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h9', 'j1', 'j2', 'j3', 'j4', 'j5', 'j6', 'j7', 'j8', 'j9', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'g9', 'core'] }, slots: { active: id === 'attack' ? [] : [id], passive: [] } } },
  })),
};

SC['盜賊點法'] = {
  desc: '比較菲（盜賊）的點法；艾倫、布羅固定平均點',
  focus: 'fei',
  sections: [
    { name: 'Lv7 艾倫＋菲・遺跡上層（怪 Lv4～6）', lv: 7, map: 'ruin2', party: ['allen', 'fei'] },
    { name: 'Lv10 艾倫＋菲・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'fei'] },
    { name: 'Lv10 艾倫＋布羅＋菲・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'bro', 'fei'] },
  ],
  rows: [
    { name: '只有中心', heroes: { fei: { tree: [] } } },
    { name: '疾風→要害', heroes: { fei: { tree: ['f', 'v', 'k'] } } },
    { name: '要害→疾風', heroes: { fei: { tree: ['v', 'f', 'k'] } } },
    { name: '巧手→要害', heroes: { fei: { tree: ['k', 'v', 'f'] } } },
    { name: '平均點', heroes: { fei: { tree: 'rr' } } },
  ],
};

SC['菲木樁'] = {
  desc: '菲 Lv10 技能盤全點、熟練度沒練，攻擊招式單獨對木樁打 10 回合（木樁像 Lv8 骷髏兵）',
  focus: 'fei',
  sections: [
    { name: '單體木樁（像 Lv8 骷髏兵）', lv: 10, party: ['fei'], dummy: { like: 'skeleton', n: 1, lv: 8 }, turns: 10 },
    { name: '三根木樁（像 Lv8 骷髏兵）', lv: 10, party: ['fei'], dummy: { like: 'skeleton', n: 3, lv: 8 }, turns: 10 },
  ],
  rows: ['attack', 'double', 'backstab', 'bladeDance', 'deadly'].map(id => ({
    name: id, hero: 'fei', skill: id, heroes: { fei: { tree: { nodes: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8', 'k9', 'core'] }, slots: { active: id === 'attack' ? [] : [id], passive: ['quickHands'] } } },
  })),
};

SC['槍兵點法'] = {
  desc: '比較洛克（槍兵）的點法；其他人固定平均點。看過關率，也看隊伍挨的打有多少在洛克身上',
  focus: 'guard', showTaken: true,
  sections: [
    { name: 'Lv10 艾倫＋洛克・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'guard'] },
    { name: 'Lv10 艾倫＋莉雅＋洛克・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'lia', 'guard'] },
    { name: 'Lv10 艾倫＋莉雅＋布羅＋洛克・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'lia', 'bro', 'guard'] },
  ],
  rows: [
    { name: '只有中心', heroes: { guard: { tree: [] } } },
    { name: '長槍', heroes: { guard: { tree: ['l', 'w', 'x'] } } },
    { name: '迎擊', heroes: { guard: { tree: ['x', 'l', 'w'] } } },
    { name: '守護', heroes: { guard: { tree: ['w', 'l', 'x'] } } },
    { name: '平均點', heroes: { guard: { tree: 'rr' } } },
  ],
};

SC['洛克木樁'] = {
  desc: '洛克 Lv10 技能盤全點、熟練度沒練，攻擊招式單獨對木樁打 10 回合（木樁像 Lv8 骷髏兵）',
  focus: 'guard',
  sections: [
    { name: '單體木樁（像 Lv8 骷髏兵）', lv: 10, party: ['guard'], dummy: { like: 'skeleton', n: 1, lv: 8 }, turns: 10 },
    { name: '三根木樁（像 Lv8 骷髏兵）', lv: 10, party: ['guard'], dummy: { like: 'skeleton', n: 3, lv: 8 }, turns: 10 },
  ],
  rows: ['attack', 'pierce', 'impale'].map(id => ({
    name: id, hero: 'guard', skill: id, heroes: { guard: { tree: { nodes: ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9', 'x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'core'] }, slots: { active: id === 'attack' ? [] : [id], passive: [] } } },
  })),
};

SC['鐵匠點法'] = {
  desc: '比較葛倫（鐵匠）的點法；其他人固定平均點。鍛造路不影響戰鬥，所以不比',
  focus: 'smith',
  sections: [
    { name: 'Lv10 艾倫＋葛倫・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'smith'] },
    { name: 'Lv10 艾倫＋莉雅＋葛倫・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'lia', 'smith'] },
    { name: 'Lv10 艾倫＋莉雅＋布羅＋葛倫・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'lia', 'bro', 'smith'] },
  ],
  rows: [
    { name: '只有中心', heroes: { smith: { tree: [] } } },
    { name: '重錘', heroes: { smith: { tree: ['h', 'b', 'f'] } } },
    { name: '破甲', heroes: { smith: { tree: ['b', 'h', 'f'] } } },
    { name: '鍛冶', heroes: { smith: { tree: ['f', 'h', 'b'] } } },
    { name: '平均點', heroes: { smith: { tree: 'rr' } } },
  ],
};

SC['葛倫木樁'] = {
  desc: '葛倫 Lv10 技能盤全點、熟練度沒練，攻擊招式單獨對木樁打 10 回合（木樁像 Lv8 骷髏兵）',
  focus: 'smith',
  sections: [
    { name: '單體木樁（像 Lv8 骷髏兵）', lv: 10, party: ['smith'], dummy: { like: 'skeleton', n: 1, lv: 8 }, turns: 10 },
  ],
  rows: ['attack', 'smash', 'crushArmor', 'mightyHammer', 'shatter'].map(id => ({
    name: id, hero: 'smith', skill: id, heroes: { smith: { tree: { nodes: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h9', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'core'] }, slots: { active: id === 'attack' ? [] : [id], passive: [] } } },
  })),
};

// 壓力測試：同一件事用三種不同的壓力測，三種結論一樣才算數（只當警報，不能單獨拿來決定數字）
//   等級：怪物硬拉高等（Lv15／Lv20，遊戲裡沒有，是用成長公式推的）
//   數量：怪物原本的等級，但每場都是 5 隻（上限）
//   連戰：怪物原本的等級和數量，但連打 10 場中間不休息
const FIVE = [['gargoyle', 'skeleton', 'ghost', 'skeleton'], ['ghost', 'ghost', 'ghost', 'skeleton'], ['gargoyle', 'gargoyle', 'skeleton', 'ghost']];   // 遊戲裡最多 4 隻（名字沿用 FIVE）
const PRESSURE = who => [
  { name: `等級：${who.name} Lv10・怪 Lv15`, lv: 10, map: 'ruin3', party: who.party, monLv: 15 },
  { name: `等級：${who.name} Lv10・怪 Lv20`, lv: 10, map: 'ruin3', party: who.party, monLv: 20 },
  { name: `數量：${who.name} Lv10・每場 4 隻（怪 Lv7～9）`, lv: 10, map: 'ruin3', party: who.party, foes: FIVE },
  { name: `連戰：${who.name} Lv10・連打 10 場（怪 Lv7～9）`, lv: 10, map: 'ruin3', party: who.party, fights: 10 },
];
SC['神官壓力測試'] = {
  desc: '艾倫＋布羅，三種壓力（等級／數量／連戰）看布羅各點法；艾倫固定平均點',
  focus: 'bro',
  sections: PRESSURE({ name: '艾倫＋布羅', party: ['allen', 'bro'] }),
  // 每種點法跑兩次：原本的 AI、聰明 AI（留 2 次治療的 MP、聖盾只開給艾倫、快打完就普攻）
  rows: SC['神官點法'].rows.filter(r => r.name !== '平均點').flatMap(r => [r, { ...r, name: r.name + '（聰明）', ai: 'smart' }]),
};

SC['盜賊壓力測試'] = {
  desc: '艾倫＋菲，三種壓力（等級／數量／連戰）看菲各點法；艾倫固定平均點',
  focus: 'fei',
  sections: PRESSURE({ name: '艾倫＋菲', party: ['allen', 'fei'] }),
  rows: SC['盜賊點法'].rows.filter(r => r.name !== '平均點'),
};

// MP 續航：打贏後回 MP 的比例，連打 10 場（中間不休息）
SC['MP續航'] = {
  desc: '打贏後回最大 MP 的 0%／10%／20%／30%，連打 10 場；大家平均點、模擬 AI 照原本的',
  focus: 'allen',
  sections: [
    { name: 'Lv7 艾倫單人・遺跡上層 連打 10 場（怪 Lv4～6）', lv: 7, map: 'ruin2', party: ['allen'], fights: 10 },
    { name: 'Lv10 艾倫＋布羅・遺跡深處 連打 10 場（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'bro'], fights: 10 },
    { name: 'Lv10 三人・遺跡深處 連打 10 場（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'lia', 'bro'], fights: 10 },
  ],
  rows: [0, 0.1, 0.2, 0.3].map(r => ({ name: `回 ${r * 100}%`, mpRegen: r, heroes: { allen: { tree: 'rr' }, lia: { tree: 'rr' }, bro: { tree: 'rr' } } })),
};

// 驗證：加速版和照真實時間跑的慢速版，結果要完全一致（不同隊伍 × 不同怪物，約 10 種）
SC['驗證'] = {
  desc: '加速版 vs 慢速版的對照組合',
  focus: 'allen', fights: 1,
  sections: [
    { name: 'Lv2 艾倫單人・草原白天', lv: 2, map: 'field', period: 'day', party: ['allen'], fights: 1 },
    { name: 'Lv4 艾倫單人・草原晚上', lv: 4, map: 'field', period: 'night', party: ['allen'], fights: 1 },
    { name: 'Lv5 艾倫＋莉雅・遺跡入口', lv: 5, map: 'ruin1', party: ['allen', 'lia'], fights: 1 },
    { name: 'Lv6 三人・遺跡上層', lv: 6, map: 'ruin2', party: ['allen', 'lia', 'bro'], fights: 1 },
    { name: 'Lv9 三人・遺跡深處', lv: 9, map: 'ruin3', party: ['allen', 'lia', 'bro'], fights: 1 },
    { name: 'Lv10 艾倫＋布羅 vs 石像鬼＋骷髏兵', lv: 10, party: ['allen', 'bro'], foes: ['gargoyle', 'skeleton'], map: 'ruin3', fights: 1 },
    { name: 'Lv10 莉雅單人 vs 幽靈×2', lv: 10, party: ['lia'], foes: ['ghost', 'ghost'], map: 'ruin3', fights: 1 },
    { name: 'Lv8 三人 vs 遺跡史萊姆×3', lv: 8, party: ['allen', 'lia', 'bro'], foes: ['ruinslime', 'ruinslime', 'ruinslime'], map: 'ruin2', fights: 1 },
    { name: 'Lv10 三人 vs 守衛（頭目）', lv: 10, party: ['allen', 'lia', 'bro'], foes: ['guardian'], map: 'ruin3', fights: 1 },
    { name: 'Lv7 艾倫＋莉雅 vs 蝙蝠×3（莉雅熟練度全滿）', lv: 7, party: ['allen', { id: 'lia', prof: 'a' }], foes: ['bat', 'bat', 'bat'], map: 'ruin2', fights: 1 },
  ],
  rows: [{ name: '平均點', heroes: { allen: { tree: 'rr' }, lia: { tree: 'rr' } } }],
};

module.exports = SC;

SC['槍兵壓力測試'] = {
  desc: '艾倫＋莉雅＋洛克，三種壓力（等級／數量／連戰）看洛克各點法；艾倫、莉雅固定平均點',
  focus: 'guard', showTaken: true,
  sections: PRESSURE({ name: '艾倫＋莉雅＋洛克', party: ['allen', 'lia', 'guard'] }),
  rows: SC['槍兵點法'].rows.filter(r => r.name !== '平均點'),
};

SC['鐵匠壓力測試'] = {
  desc: '艾倫＋莉雅＋葛倫，三種壓力（等級／數量／連戰）看葛倫各點法；艾倫、莉雅固定平均點',
  focus: 'smith',
  sections: PRESSURE({ name: '艾倫＋莉雅＋葛倫', party: ['allen', 'lia', 'smith'] }),
  rows: SC['鐵匠點法'].rows.filter(r => r.name !== '平均點'),
};

// 頭目：頭目房門前的存檔點會回滿 HP、MP，所以都是滿血打
SC['頭目'] = {
  desc: '滿血打頭目遺跡守衛（門前的存檔點會回滿）；大家平均點',
  focus: 'allen',
  sections: [
    { name: 'Lv10 艾倫＋莉雅＋布羅 vs 遺跡守衛', lv: 10, map: 'ruin3', party: ['allen', 'lia', 'bro'], fights: 1, lastFoes: ['guardian'] },
    { name: 'Lv10 四人（＋洛克）vs 遺跡守衛', lv: 10, map: 'ruin3', party: ['allen', 'lia', 'bro', 'guard'], fights: 1, lastFoes: ['guardian'] },
    { name: 'Lv10 艾倫＋布羅 vs 遺跡守衛', lv: 10, map: 'ruin3', party: ['allen', 'bro'], fights: 1, lastFoes: ['guardian'] },
  ],
  rows: [{ name: '平均點', heroes: { allen: { tree: 'rr' }, lia: { tree: 'rr' }, bro: { tree: 'rr' }, guard: { tree: 'rr' } } }],
};

// 頭目 × 各條路：控制、打斷在頭目戰（有蓄力、會動兩次）是不是比較有用
const BOSS = (name, party) => [{ name: `Lv10 ${name} vs 遺跡守衛（滿血）`, lv: 10, map: 'ruin3', party, fights: 1, lastFoes: ['guardian'] }];
const bossRows = (id, rows) => rows.map(r => ({ ...r, heroes: { allen: { tree: 'rr' }, lia: { tree: 'rr' }, bro: { tree: 'rr' }, ...r.heroes } }));
SC['頭目點法'] = {
  desc: '滿血打遺跡守衛，比較各職業的點法（其他人平均點）',
  focus: 'allen',
  sections: [
    ...BOSS('艾倫＋莉雅＋布羅（比莉雅）', ['allen', 'lia', 'bro']),
  ],
  rows: bossRows('lia', SC['魔法師點法'].rows),
};
SC['頭目點法2'] = {
  desc: '滿血打遺跡守衛，比較菲、洛克、葛倫的點法（第四人；其他人平均點）',
  focus: 'allen',
  sections: [
    ...BOSS('艾倫＋布羅＋菲', ['allen', 'bro', 'fei']),
    ...BOSS('艾倫＋布羅＋洛克', ['allen', 'bro', 'guard']),
    ...BOSS('艾倫＋布羅＋葛倫', ['allen', 'bro', 'smith']),
  ],
  rows: [
    { name: '只有中心', heroes: { allen: { tree: 'rr' }, bro: { tree: 'rr' }, fei: { tree: [] }, guard: { tree: [] }, smith: { tree: [] } } },
    { name: '第一條路', heroes: { allen: { tree: 'rr' }, bro: { tree: 'rr' }, fei: { tree: ['f', 'v', 'k'] }, guard: { tree: ['l', 'w', 'x'] }, smith: { tree: ['h', 'b', 'f'] } } },
    { name: '第二條路', heroes: { allen: { tree: 'rr' }, bro: { tree: 'rr' }, fei: { tree: ['v', 'f', 'k'] }, guard: { tree: ['x', 'l', 'w'] }, smith: { tree: ['b', 'h', 'f'] } } },
    { name: '第三條路（輔助）', heroes: { allen: { tree: 'rr' }, bro: { tree: 'rr' }, fei: { tree: ['k', 'v', 'f'] }, guard: { tree: ['w', 'l', 'x'] }, smith: { tree: ['f', 'h', 'b'] } } },
  ],
};
SC['頭目點法3'] = {
  desc: '滿血打遺跡守衛，比較布羅的點法',
  focus: 'bro',
  sections: [...BOSS('艾倫＋莉雅＋布羅（比布羅）', ['allen', 'lia', 'bro'])],
  rows: bossRows('bro', SC['神官點法'].rows),
};

// 草原怪重做：前期（艾倫單人、找到莉雅、布羅之後），白天晚上都看
SC['草原'] = {
  desc: '草原白天、晚上，各種人數（怪物重做前後對照）',
  focus: 'allen',
  sections: [
    { name: 'Lv2 艾倫單人・草原白天', lv: 2, map: 'field', period: 'day', party: ['allen'] },
    { name: 'Lv4 艾倫單人・草原晚上', lv: 4, map: 'field', period: 'night', party: ['allen'] },
    { name: 'Lv4 艾倫＋莉雅・草原白天', lv: 4, map: 'field', period: 'day', party: ['allen', 'lia'] },
    { name: 'Lv5 艾倫＋莉雅・草原晚上', lv: 5, map: 'field', period: 'night', party: ['allen', 'lia'] },
    { name: 'Lv6 三人・草原晚上', lv: 6, map: 'field', period: 'night', party: ['allen', 'lia', 'bro'] },
  ],
  rows: [{ name: '平均點', heroes: { allen: { tree: 'rr' }, lia: { tree: 'rr' }, bro: { tree: 'rr' } } }],
};
