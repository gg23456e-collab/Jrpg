// ============================================================
// 第一座地下城：古代遺跡（銀鷹騎士團的城堡）
// 地圖用「挖房間」的方式寫：rooms 是要挖成地板的長方形 [x0, y0, x1, y1]（含頭尾）
// 牆的正面（下面是地板的牆）會自動畫成磚牆；torch／rune 是牆面上的火把、符文
// objs：t＝種類，x、y＝格子座標（物件的腳底在格子下緣往上一點）
// ============================================================
const RUIN_TEXT = {
  eagle: ['石壁上刻著一隻展翅的銀鷹。', '鷹的腳下有一行字，已經磨得看不清楚了。'],
  warn: ['樓梯旁的石碑上刻著：', '「再往下，就回不了頭了。」', '（第 3 層以下不能用回城卷軸傳送出去）'],
  order: ['石碑上刻著騎士團的誓言：', '「銀鷹的騎士，守護此門，直到最後一人倒下。」', '下面有好幾排名字，大部分都被劃掉了。'],
  oath: ['牆上的符文微微發著藍光。', '好像在呼應著什麼。'],
};
const RUIN1 = {
  name: '古代遺跡・入口大廳', dungeon: 'ruin', floor: 1, shallow: true, dark: 0.42,
  w: 24, h: 24, music: 'ruin', battleBgs: ['ruin1'],
  rooms: [[4, 2, 6, 3], [3, 5, 20, 9], [11, 10, 12, 14], [11, 15, 12, 15], [4, 16, 19, 21], [11, 22, 12, 23], [5, 13, 7, 14]],
  torch: [[8, 4], [17, 4], [4, 15], [19, 15], [4, 1], [6, 1]],
  rune: [[13, 4], [9, 15], [14, 15]],
  secret: { x: 5, y: 4, flag: 'ruin1_secret' },
  links: [{ x: 11, y: 23, w: 2, h: 1, to: 'field', at: [22.5, 16.4] }],
  objs: [
    { t: 'stairs-down', x: 18, y: 6, to: 'ruin2', at: [5.5, 3.9], ask: null },
    { t: 'chest', x: 5, y: 2, id: 'ruin1_a', loot: [['curescroll', 1], ['potion', 1]] },
    { t: 'chest', x: 3, y: 9, id: 'ruin1_b', loot: [['shortsword', 1, 2]] },
    { t: 'pillar', x: 6, y: 6 }, { t: 'pillar', x: 15, y: 6 }, { t: 'pillar-broken', x: 9, y: 8 },
    { t: 'spikes', x: 11, y: 11, ph: 0 }, { t: 'spikes', x: 12, y: 11, ph: 0 },
    { t: 'spikes', x: 11, y: 13, ph: 0.5 }, { t: 'spikes', x: 12, y: 13, ph: 0.5 },
    { t: 'rubble', x: 7, y: 17 }, { t: 'skeleton-sit', x: 18, y: 21, text: ['靠著牆坐著的白骨。', '手裡緊緊握著一枚生鏽的徽章……已經和骨頭黏在一起了。'] },
    { t: 'pots', x: 5, y: 21 }, { t: 'pot', x: 7, y: 21 },
    { t: 'brazier', x: 4, y: 16 }, { t: 'brazier', x: 19, y: 16 },
    { t: 'pillar', x: 8, y: 19 }, { t: 'pillar', x: 15, y: 19 },
    { t: 'stairs-down', x: 6, y: 13, shortcut: true, to: 'ruin2', at: [24.5, 10.6] },
    { t: 'door', x: 6, y: 15, flag: 'ruin_shortcut', side: 'far' },
    { t: 'circle', x: 11.5, y: 19, warp: 'ruin4', at: [9.5, 6.2], flag: 'ruin_boss' },
  ],
  texts: { '13,4': 'eagle', '9,15': 'oath', '14,15': 'oath' },
  randomChests: [[19, 18], [4, 18], [20, 8], [3, 6]], randomCount: 2,
  noSpawn: [[4, 2, 6, 3], [5, 13, 7, 14], [8, 18, 15, 23]],
};
const RUIN2 = {
  name: '古代遺跡・迴廊', dungeon: 'ruin', floor: 2, shallow: true, dark: 0.5,
  w: 30, h: 24, music: 'ruin', battleBgs: ['ruin1'],
  rooms: [[2, 2, 9, 7], [10, 4, 20, 5], [21, 2, 27, 7], [5, 8, 6, 12], [2, 13, 14, 20], [15, 16, 21, 17], [22, 12, 27, 21], [23, 9, 25, 10]],
  torch: [[3, 1], [8, 1], [22, 1], [27, 1], [3, 12], [13, 12], [22, 11], [27, 11]],
  rune: [[6, 1], [25, 1], [8, 12], [26, 11]],
  objs: [
    { t: 'stairs-up', x: 5, y: 2, to: 'ruin1', at: [18.5, 7.6] },
    { t: 'stairs-down', x: 25, y: 13, to: 'ruin3', at: [13.5, 4.6], ask: ['樓梯通往更深的地方。', '再往下就不能用回城卷軸傳送出去了。要下去嗎？'] },
    { t: 'stairs-up', x: 24, y: 9, shortcut: true, to: 'ruin1', at: [6.5, 14.7] },
    { t: 'door', x: 24, y: 11, flag: 'ruin_shortcut', side: 'near' },
    { t: 'chest', x: 26, y: 3, id: 'ruin2_a', loot: [['firescroll', 2]] },
    { t: 'chest', x: 3, y: 19, id: 'ruin2_b', loot: [['buckler', 1, 2], ['antidote', 2]] },
    { t: 'spikes', x: 14, y: 4, ph: 0 }, { t: 'spikes', x: 14, y: 5, ph: 0 },
    { t: 'spikes', x: 17, y: 16, ph: 0 }, { t: 'spikes', x: 17, y: 17, ph: 0 },
    { t: 'spikes', x: 19, y: 16, ph: 0.5 }, { t: 'spikes', x: 19, y: 17, ph: 0.5 },
    { t: 'pillar', x: 5, y: 15 }, { t: 'pillar', x: 11, y: 15 }, { t: 'pillar', x: 5, y: 18 }, { t: 'pillar-broken', x: 11, y: 18 },
    { t: 'pillar', x: 23, y: 3 }, { t: 'rubble', x: 8, y: 6 }, { t: 'pots', x: 2, y: 7 }, { t: 'skeleton-sit', x: 27, y: 20 },
    { t: 'brazier', x: 22, y: 12 }, { t: 'brazier', x: 27, y: 12 }, { t: 'pot', x: 14, y: 20 }, { t: 'rubble', x: 23, y: 18 },
  ],
  texts: { '26,11': 'warn', '6,1': 'eagle', '25,1': 'oath', '8,12': 'oath' },
  randomChests: [[8, 3], [13, 14], [22, 20], [27, 6], [2, 14]], randomCount: 2,
  noSpawn: [[23, 9, 25, 10], [2, 2, 9, 4]],
};
const RUIN3 = {
  name: '古代遺跡・符文大殿', dungeon: 'ruin', floor: 3, shallow: false, dark: 0.62,
  w: 28, h: 26, music: 'ruin', battleBgs: ['ruin2'],
  rooms: [[3, 3, 24, 14], [5, 15, 6, 16], [3, 17, 9, 22], [18, 15, 19, 19], [15, 20, 23, 23]],
  torch: [[5, 2], [11, 2], [16, 2], [22, 2], [4, 16], [8, 16], [16, 19], [22, 19]],
  rune: [[8, 2], [19, 2], [13, 2], [7, 16]],
  barrier: { tiles: [[18, 16], [19, 16]], flag: 'ruin3_altar' },
  objs: [
    { t: 'stairs-up', x: 13, y: 3, to: 'ruin2', at: [25.5, 14.6] },
    { t: 'stairs-down', x: 20, y: 21, to: 'ruin4', at: [9.5, 25.6] },
    { t: 'altar', x: 6, y: 18, flag: 'ruin3_altar' },
    { t: 'chest', x: 8, y: 21, id: 'ruin3_a', loot: [['thunderscroll', 1], ['potion', 2]] },
    { t: 'chest', x: 24, y: 4, id: 'ruin3_b', loot: [['panacea', 1], ['curescroll', 2]] },
    { t: 'statue', x: 6, y: 6 }, { t: 'statue', x: 10, y: 6 }, { t: 'statue', x: 17, y: 6 }, { t: 'statue', x: 21, y: 6 },
    { t: 'statue', x: 6, y: 11 }, { t: 'statue', x: 21, y: 11 },
    { t: 'pillar', x: 10, y: 11 }, { t: 'pillar', x: 17, y: 11 },
    { t: 'spikes', x: 5, y: 15, ph: 0 }, { t: 'spikes', x: 6, y: 15, ph: 0 },
    { t: 'spikes', x: 18, y: 18, ph: 0.5 }, { t: 'spikes', x: 19, y: 18, ph: 0.5 },
    { t: 'brazier', x: 3, y: 3 }, { t: 'brazier', x: 15, y: 20 }, { t: 'brazier', x: 23, y: 20 },
    { t: 'skeleton-sit', x: 3, y: 22, text: ['倒在祭壇旁的白骨。', '旁邊散落著一張紙：「水晶……亮了……門……」'] },
    { t: 'rubble', x: 23, y: 13 }, { t: 'pots', x: 9, y: 17 },
  ],
  texts: { '8,2': 'eagle', '19,2': 'oath', '13,2': 'oath', '7,16': 'oath' },
  randomChests: [[3, 13], [24, 13], [16, 22], [3, 18]], randomCount: 2,
  noSpawn: [[15, 17, 23, 23], [10, 3, 16, 5]],
};
const RUIN4 = {
  name: '古代遺跡・守衛之間', dungeon: 'ruin', floor: 4, shallow: false, dark: 0.55,
  w: 20, h: 28, music: 'ruin', battleBgs: ['ruin2'],
  rooms: [[3, 3, 16, 19], [8, 22, 11, 26]],
  torch: [[5, 2], [9, 2], [10, 2], [14, 2], [8, 21], [11, 21]],
  rune: [[7, 2], [12, 2]],
  bigDoor: { tiles: [[9, 20], [10, 20], [9, 21], [10, 21]], flag: 'ruin4_door' },
  objs: [
    { t: 'stairs-up', x: 9.5, y: 26, to: 'ruin3', at: [20.5, 22.8] },
    { t: 'save', x: 10.5, y: 24 },
    { t: 'bigdoor', x: 9.5, y: 21, flag: 'ruin4_door' },
    { t: 'knight', x: 9.5, y: 9, boss: true },
    { t: 'circle', x: 9.5, y: 5, warp: 'ruin1', at: [11.5, 20.2], flag: 'ruin_boss' },
    { t: 'pillar', x: 5, y: 6 }, { t: 'pillar', x: 14, y: 6 }, { t: 'pillar', x: 5, y: 12 }, { t: 'pillar', x: 14, y: 12 },
    { t: 'pillar-broken', x: 5, y: 17 }, { t: 'pillar', x: 14, y: 17 },
    { t: 'brazier', x: 3, y: 3 }, { t: 'brazier', x: 16, y: 3 }, { t: 'brazier', x: 8, y: 22 }, { t: 'brazier', x: 11, y: 22 },
  ],
  texts: { '7,2': 'order', '12,2': 'oath' },
  randomChests: [], randomCount: 0,
};
// 物件的圖和碰撞：flat＝平的（踩得過去，畫在角色下面）
const DOBJ = {
  'chest': { img: 'chest' }, 'pillar': { img: 'pillar' }, 'pillar-broken': { img: 'pillar-broken' },
  'stairs-down': { img: 'stairs-down', flat: true }, 'stairs-up': { img: 'stairs-up', flat: true },
  'rubble': { img: 'rubble' }, 'skeleton-sit': { img: 'skeleton-sit' }, 'pot': { img: 'pot' }, 'pots': { img: 'pots' },
  'spikes': { img: 'spikes-off', flat: true }, 'brazier': { img: 'brazier', light: true }, 'altar': { img: 'altar' },
  'statue': { img: 'garg_statue' }, 'knight': { img: 'guardian_statue' }, 'door': { img: 'big-door', wall: true },
  'bigdoor': { img: 'big-door', wall: true, big: true }, 'save': { img: null, flat: true }, 'circle': { img: null, flat: true },
};
for (const m of [RUIN1, RUIN2, RUIN3, RUIN4]) { m.exits = []; m.objects = []; m.lv = m.floor < 3 ? [4, 6] : [7, 9]; }
MAPS.ruin1 = RUIN1; MAPS.ruin2 = RUIN2; MAPS.ruin3 = RUIN3; MAPS.ruin4 = RUIN4;
BATTLE_BGS.ruin1 = { ground: 0.39 }; BATTLE_BGS.ruin2 = { ground: 0.39 };
// 草原往南的路通到遺跡
FIELD.exits = FIELD.exits.filter(e => !(e.x === 22 && e.y === 17));
FIELD.links.push({ x: 22, y: 17, w: 1, h: 1, to: 'ruin1', at: [11.5, 22.6] });
// 遺跡的怪（地下城沒有白天晚上，all 是全天）
Object.assign(SPAWNS, {
  ruin1: { lv: [4, 6], count: 5, all: [[['skeleton'], 3], [['bat', 'bat'], 3], [['skeleton', 'bat'], 2], [['bat', 'bat', 'bat'], 1], [['skeleton', 'skeleton'], 1]] },
  ruin2: { lv: [4, 6], count: 6, all: [[['ruinslime'], 2], [['ruinslime', 'ruinslime'], 1.5], [['skeleton', 'ruinslime'], 2], [['skeleton'], 2], [['bat', 'bat'], 2], [['ruinslime', 'ruinslime', 'ruinslime'], 0.7], [['bat', 'ruinslime'], 1.5]] },
  ruin3: { lv: [7, 9], count: 5, all: [[['gargoyle'], 3], [['ghost'], 3], [['ghost', 'ghost'], 1.5], [['gargoyle', 'skeleton'], 1.5], [['ghost', 'skeleton'], 1.5]] },
});
const DUNGEON_RESPAWN = 720;   // 離開地下城後，遊戲時間 12 小時（現實 15 分鐘）才重生

// ---------- 遺跡的怪物 ----------
// 新的特性：undead／revive（散架）、fly＋evade（飛行，物理被閃開）、fleeLow（快死時逃跑）、
//   stone（每隔一回合變石頭）、ghostly＋physMul（虛體）、frames5（第 5 格是特殊動作）
// 招式：magic（魔法，花 mp）、drain（吸血）、special：shield 舉盾／drainmp 吸魔／mbarrier 魔力屏障／hide 隱身
Object.assign(ENEMIES, {
  skeleton: {
    name: '骷髏兵', img: 'skeleton', fw: 64, fh: 48, frames5: true,
    hp: 120, atk: 26, matk: 4, def: 10, mdef: 3, spd: 8, exp: 40, gold: 20, tough: true,
    elem: { fire: 1.5, light: 1.5 }, resist: { poison: 1, paralyze: 1 }, undead: true, revive: 0.3,
    moves: [
      { w: 60, name: null, power: 1 },
      { w: 25, name: '舉盾', special: 'shield', desc: '舉起盾牌，下一次受到的物理傷害減半' },
      { w: 15, name: '重砍', power: 1.3, desc: '用力砍下去，傷害 ×1.3' },
    ],
  },
  bat: {
    name: '大蝙蝠', img: 'bat', fw: 72, fh: 40, frames5: true,
    hp: 70, atk: 20, matk: 4, def: 4, mdef: 5, spd: 18, exp: 28, gold: 10, tough: true,
    elem: {}, fly: true, evade: 0.25, fleeLow: 0.4,
    moves: [
      { w: 50, name: '吸血', power: 0.8, drain: 1, desc: '咬一口，造成多少傷害就回多少 HP' },
      { w: 35, name: null, power: 1 },
      { w: 15, name: '超音波', power: 0, status: { type: 'confuse', pow: 0.5, turns: 2, chance: 0.25 }, desc: '刺耳的叫聲，可能讓一個人混亂' },
    ],
  },
  ruinslime: {
    name: '遺跡史萊姆', img: 'ruinslime', fw: 48, fh: 24,
    hp: 85, mp: 20, atk: 12, matk: 24, def: 3, mdef: 12, spd: 7, exp: 36, gold: 16, tough: true,
    elem: { fire: 1.2 },
    moves: [
      { w: 40, name: '魔力彈', magic: true, mp: 4, power: 1, desc: '發射魔力彈（魔法傷害）' },
      { w: 25, name: '吸魔', special: 'drainmp', amount: 6, desc: '吸走一個人 6 MP，加到自己身上' },
      { w: 20, name: '魔力屏障', special: 'mbarrier', mp: 6, desc: '2 回合內受到的魔法傷害減半' },
      { w: 15, name: null, power: 1 },
      { w: 30, name: '合體', special: 'merge', cond: 'slimes3', desc: '同種的史萊姆有 3 隻以上時，兩隻合成一隻' },
    ],
  },
  gargoyle: {
    name: '石像鬼', img: 'gargoyle', fw: 72, fh: 48, frames5: true,
    hp: 150, mp: 16, atk: 30, matk: 16, def: 12, mdef: 6, spd: 11, exp: 60, gold: 28, tough: true,
    elem: {}, stone: true,
    moves: [
      { w: 35, name: '俯衝', power: 1.2, target: 'back', desc: '從上面撲下來，可以打到後排' },
      { w: 30, name: null, power: 1 },
      { w: 20, name: '展翅', special: 'charge', power: 2.2, hitName: '石翼重擊', chargeText: '張開石翼，身上的碎石嘎嘎作響……！', desc: '這回合張開翅膀，下一回合「石翼重擊」一個人（物理 ×2.2；會被嘲諷拉走，防禦可以減半，暈眩能打斷）' },
      { w: 15, name: '碎石', magic: true, mp: 6, power: 0.8, hits: 2, desc: '讓碎石落下，隨機打 2 個人（魔法傷害）' },
    ],
  },
  ghost: {
    name: '幽靈', img: 'ghost', fw: 64, fh: 56, frames5: true,
    hp: 100, mp: 30, atk: 16, matk: 30, def: 6, mdef: 10, spd: 14, exp: 56, gold: 24, tough: true,
    elem: { fire: 1.5, light: 1.5 }, ghostly: true, physMul: 0.5, fly: true, resist: { poison: 1 },
    moves: [
      { w: 30, name: '冷觸', magic: true, mp: 0, power: 1, desc: '冰冷的手，魔法傷害' },
      { w: 20, name: '凝聚怨念', special: 'charge', mp: 8, magic: true, aoe: true, power: 0.9, hitName: '怨念爆發', status: { type: 'atkDown', pow: 0.2, turns: 2, chance: 0.3 }, chargeText: '的身邊捲起黑色的怨念……！', desc: '這回合聚集怨念，下一回合「怨念爆發」打全體（魔法 ×0.9、30% 攻擊下降；暈眩能打斷）' },
      { w: 20, name: '詛咒', magic: true, mp: 6, power: 0, status: { type: 'atkDown', pow: 0.25, turns: 3, chance: 1 }, desc: '讓一個人的攻擊力下降' },
      { w: 15, name: '沉默', magic: true, mp: 8, power: 0, status: { type: 'silence', pow: 1, turns: 2, chance: 0.4 }, desc: '可能讓一個人不能用魔法' },
      { w: 15, name: '隱身', special: 'hide', desc: '消失一回合，選不到牠；下一回合最先行動' },
    ],
  },
});
Object.assign(TRAITS, {
  undead: '不死：被打倒時可能重新組起來（被火打倒的不會）', fly: '飛行：物理攻擊比較容易被閃開',
  stone: '石化：每隔一回合變成石頭，物理攻擊幾乎打不動', ghostly: '虛體：物理傷害減半',
});
Object.assign(LORE, {
  skeleton: { how: '在遺跡裡找找看騎士的遺物', text: ['骷髏兵身上的破盾，刻著跟徽章一樣的銀鷹。', '牠們也許是騎士團的人。死了以後，還在守著這裡。'] },
});

// ---------- 頭目：遺跡守衛 ----------
Object.assign(ENEMIES, {
  guardian: {
    name: '遺跡守衛', img: 'guardian', fw: 136, fh: 128, boss: true, noPrefix: true,
    fmap: { attack: 3, hurt: 4, charge: 2 },
    hp: 900, atk: 38, matk: 10, def: 16, mdef: 10, spd: 7, exp: 200, gold: 150,
    elem: {}, resist: { poison: 1, paralyze: 1, sleep: 1, confuse: 1 }, phase2At: 0.5, summon: 'bluecrystal', twice: true,
    moves: [
      { w: 40, name: null, power: 1 },
      { w: 25, name: '橫掃', special: 'sweep', power: 0.7, desc: '大劍橫掃，打我方全體' },
      { w: 15, name: '符文震地', special: 'charge', aoe: true, power: 1.3, chargeText: '把巨劍插進地面，地上的符文一圈一圈亮起來……！', desc: '這回合把劍插進地面，下一回合震擊全體（物理 ×1.3；防禦可以減半，暈眩能打斷）' },
      { w: 20, name: '舉劍蓄力', special: 'charge', power: 2.2, chargeText: '把巨劍高高舉起，符文越來越亮……！', desc: '這回合舉劍，下一回合重擊一個人（傷害 ×2.2，防禦可以減半）' },
    ],
    bossLoot: () => [makeStack('guardheart', 1), makeStack('statuechip', 3 + Math.floor(Math.random() * 3)), makeStack('commanderbadge', 1),
      makeStack(pick(['knightsword', 'knightshield', 'knighthelm']), 1, { g: 3 })],
  },
  bluecrystal: {
    name: '藍水晶', img: 'crystal', fw: 32, fh: 56, noPrefix: true, shieldBoss: true, fly: true,
    hp: 40, atk: 0, matk: 0, def: 20, mdef: 4, spd: 1, exp: 10, gold: 0, elem: {},
    passive: '藍水晶發出藍色的光，守護著遺跡守衛。', moves: [],
  },
});
Object.assign(TRAITS, { boss: '頭目：不能逃跑', shieldBoss: '守護：水晶在的時候，頭目受到的傷害大幅降低' });
LORE.guardian = { how: '讀懂騎士團長留下的話', text: ['騎士團長的徽章背面刻著：「直到最後一人倒下，此門不開。」', '騎士團消失了，石頭做的守衛卻一直守著這道命令。', '它守著的門後面，到底有什麼？'] };
