// ============================================================
// 道具、素材、裝備、掉落表、商店的資料
// 規則都寫在 DESIGN.md 的 8.5、8.6
// ============================================================

// 裝備、道具的品級（索引就是品級）
const GRADES = [
  { name: '破損', col: '#9a9a9a', price: 0.3, stat: 0.5 },
  { name: '一般', col: '#f2efe4', price: 1, stat: 1 },
  { name: '精良', col: '#7fe07a', price: 1.6, stat: 1.15 },
  { name: '稀有', col: '#6aaeff', price: 3, stat: 1.3 },
  { name: '史詩', col: '#c08aff', price: 6, stat: 1.5 },
  { name: '傳說', col: '#ffb347', price: 0, stat: 1.8 },
  { name: '神秘', col: '#ff5a5a', price: 0, stat: 1 },
];
// 素材品質（1～4 顆星）
const QUALITY = [null,
  { name: '普通', price: 1 },
  { name: '良好', price: 1.5 },
  { name: '上等', price: 2.5 },
  { name: '極上', price: 5 },
];
const QUALITY_ROLL = [0.68, 0.25, 0.06, 0.01];          // 普通／良好／上等／極上
const DROP_GRADE_ROLL = [[0, 0.70], [1, 0.25], [2, 0.05]]; // 掉落裝備的品級

// 背包分頁與排序用的類別順序
const BAG_TABS = ['道具', '素材', '裝備', '貴重品'];
const CAT_ORDER = ['金屬', '石材', '皮革', '布料', '骨牙', '黏液', '液體', '魔力核心', '增益', '食材', '戰利品'];
// 疊加上限
const STACK = { use: 20, scroll: 5, mat: 99, loot: 99, equip: 1, key: 999 };
const BAG_START = 40;

// 裝備欄
// 角色身上的 9 個裝備格
const SLOTS = { weapon: '主手', offhand: '副手', head: '頭盔', body: '護甲', legs: '護腿', ring1: '戒指', ring2: '戒指', neck: '項鍊', charm: '護身符' };
// 裝備本身的種類（ring 可以放戒指 1 或 2）；twoHand：雙手武器，會佔掉副手
const SLOT_KIND = { weapon: '武器', offhand: '副手', head: '頭盔', body: '護甲', legs: '護腿', ring: '戒指', neck: '項鍊', charm: '護身符' };
const kindOfSlot = slot => slot.startsWith('ring') ? 'ring' : slot;
const STAT_NAME = { hp: 'HP', mp: 'MP', atk: '物攻', matk: '魔攻', def: '物防', mdef: '魔防', spd: '速度', crit: '爆擊率', drain: '吸血' };

// type：use＝消耗品　scroll＝卷軸　mat＝素材　loot＝戰利品（只能賣）　equip＝裝備　key＝貴重品（不佔格子）
// price：基本價格（商店賣的價錢；賣出約 40%）　rare：稀有素材（⭐）
const ITEMS = {
  // ---- 消耗品 ----
  herb: { name: '藥草', type: 'use', price: 12, heal: 35, target: 'ally', desc: '回復 35 HP' },
  potion: { name: '回復藥水', type: 'use', price: 40, heal: 90, target: 'ally', desc: '回復 90 HP' },
  carrot: { name: '紅蘿蔔', type: 'use', cat: '食材', price: 5, heal: 15, target: 'ally', desc: '羅莎婆婆種的。回復 15 HP' },
  stew: { name: '醉月亭燉肉', type: 'use', price: 28, heal: 60, mpHeal: 5, target: 'ally', desc: '回復 60 HP、5 MP' },
  antidote: { name: '解毒藥', type: 'use', price: 15, cure: ['poison'], target: 'ally', desc: '解除中毒' },
  panacea: { name: '萬能藥', type: 'use', price: 90, cure: 'all', heal: 20, target: 'ally', desc: '解除所有負面狀態，回復 20 HP' },
  cider: { name: '蘋果汁', type: 'use', price: 20, mpHeal: 15, target: 'ally', desc: '用村裡的蘋果榨的。回復 15 MP' },
  // ---- 卷軸（一次性的魔法，誰都能用，不花 MP）----
  // pow：卷軸本身的威力（相當於魔攻）；實際威力 ＝ pow×70% ＋ 使用者魔攻×30%，再乘魔法親和度
  curescroll: { name: '治癒卷軸', type: 'scroll', price: 45, pow: 20, power: 2.2, kind: 'heal', target: 'ally', desc: '治癒魔法。誰都能用，不花 MP' },
  firescroll: { name: '火球卷軸', type: 'scroll', price: 60, pow: 22, power: 1.5, kind: 'magic', elem: 'fire', target: 'enemy', desc: '火屬性攻擊魔法。誰都能用，不花 MP' },
  thunderscroll: { name: '落雷卷軸', type: 'scroll', price: 110, pow: 22, power: 0.95, kind: 'magic', elem: 'wind', target: 'all', desc: '打全部敵人的雷魔法。誰都能用，不花 MP' },

  // ---- 素材 ----
  gel: { name: '史萊姆凝膠', type: 'mat', cat: '黏液', price: 10, desc: '黏黏的。藥水的輔料' },
  water: { name: '清澈的水滴', type: 'mat', cat: '液體', price: 8, desc: '藥水的基底' },
  ore: { name: '碎礦石', type: 'mat', cat: '金屬', price: 6, desc: '史萊姆吞下去的石頭。最便宜的金屬' },
  slimecore: { name: '史萊姆核', type: 'mat', cat: '魔力核心', price: 60, rare: true, desc: '微微發光的核。可以做治癒卷軸' },
  ironscrap: { name: '粗糙鐵片', type: 'mat', cat: '金屬', price: 15, desc: '哥布林拿來當武器的鐵片。裝備的主料' },
  rag: { name: '破布', type: 'mat', cat: '布料', price: 5, desc: '髒兮兮的布' },
  bone: { name: '獸骨', type: 'mat', cat: '骨牙', price: 8, desc: '不知道是什麼動物的骨頭' },
  charm: { name: '哥布林的護身符', type: 'mat', cat: '增益', price: 70, rare: true, desc: '製作時稍微提高升級機率' },
  pelt: { name: '狼皮', type: 'mat', cat: '皮革', price: 18, desc: '做成裝備容易帶有「速度」' },
  fang: { name: '狼牙', type: 'mat', cat: '骨牙', price: 14, desc: '做成裝備容易帶有「爆擊」' },
  claw: { name: '狼爪', type: 'mat', cat: '骨牙', price: 12, desc: '做成裝備容易帶有「物攻」' },
  meat: { name: '狼肉', type: 'mat', cat: '食材', price: 10, desc: '有點硬的肉' },
  horn: { name: '角狼的角', type: 'mat', cat: '魔力核心', price: 90, rare: true, desc: '帶著雷的魔力。落雷卷軸、匕首的主料' },
  wolfeye: { name: '角狼的眼睛', type: 'mat', cat: '魔力核心', price: 80, rare: true, desc: '在黑暗中會發光。照明卷軸的核心' },
  silverore: { name: '銀礦', type: 'mat', cat: '金屬', price: 50, desc: '遠方礦山的銀。偏向魔攻、光屬性' },
  firecrystal: { name: '火焰結晶', type: 'mat', cat: '魔力核心', price: 75, rare: true, desc: '摸起來暖暖的。火球卷軸的核心' },

  // ---- 戰利品（只能賣錢）----
  rustycoin: { name: '生鏽的硬幣', type: 'loot', cat: '戰利品', price: 15, desc: '看不出是哪個國家的' },
  glassbead: { name: '玻璃珠', type: 'loot', cat: '戰利品', price: 20, desc: '史萊姆肚子裡找到的' },
  pebble: { name: '漂亮的小石頭', type: 'loot', cat: '戰利品', price: 8, desc: '圓圓的，很好摸' },
  silverring: { name: '銀戒指', type: 'loot', cat: '戰利品', price: 60, desc: '哥布林從誰那裡搶來的？' },
  oldcoin: { name: '古錢幣', type: 'loot', cat: '戰利品', price: 35, desc: '上面刻著陌生的國王' },
  feather: { name: '漂亮的羽毛', type: 'loot', cat: '戰利品', price: 12, desc: '哥布林拿來裝飾的' },
  crackedgem: { name: '裂開的寶石', type: 'loot', cat: '戰利品', price: 45, desc: '可惜裂了' },

  // ---- 貴重品（不佔格子）----
  freshherb: { name: '鮮採藥草', type: 'key', cat: '委託', price: 0, desc: '在草原採的新鮮藥草。委託要的東西' },
  parcel_cloth: { name: '安娜的包裹', type: 'key', cat: '委託', price: 0, desc: '要送到酒館給瑪莎。輕輕的，有淡淡的花香' },
  parcel_flour: { name: '貝克的麵粉袋', type: 'key', cat: '委託', price: 0, desc: '要送到酒館給瑪莎。比麵粉該有的重量沉一點' },
  goblinear: { name: '哥布林的耳朵', type: 'key', cat: '討伐證明', price: 6, desc: '討伐證明。之後可以交給公會' },
  bag60: { name: '旅行背包', type: 'key', price: 300, bagCap: 60, desc: '背包變成 60 格' },
  bag80: { name: '大型旅行背包', type: 'key', price: 900, bagCap: 80, desc: '背包變成 80 格' },

  // ---- 古代遺跡的素材 ----
  oldbone: { name: '古老的骨頭', type: 'mat', cat: '骨牙', price: 12, desc: '泛黃的骨頭。做成裝備容易帶有「物防」' },
  soulfire: { name: '魂火', type: 'mat', cat: '魔力核心', price: 85, rare: true, desc: '讓骷髏動起來的藍色火焰。聖系卷軸的核心' },
  batwing: { name: '蝙蝠翅膀', type: 'mat', cat: '皮革', price: 12, desc: '又薄又輕。做成裝備容易帶有「速度」' },
  batfang: { name: '蝙蝠牙', type: 'mat', cat: '骨牙', price: 10, desc: '細細尖尖的牙。做成裝備容易帶有「吸血」' },
  bloodcrystal: { name: '血晶', type: 'mat', cat: '魔力核心', price: 80, rare: true, desc: '蝙蝠吸了太多血結成的紅色結晶。吸血裝備的核心' },
  managel: { name: '魔力凝膠', type: 'mat', cat: '黏液', price: 18, desc: '會發藍光的凝膠。回復 MP 藥水的輔料' },
  manacore: { name: '魔力核', type: 'mat', cat: '魔力核心', price: 80, rare: true, desc: '充滿魔力的藍色核心。魔攻裝備、回復 MP 卷軸的核心' },
  statuechip: { name: '石像碎片', type: 'mat', cat: '石材', price: 14, desc: '做成裝備容易帶有「物防」，但速度會下降' },
  stonedust: { name: '碎石粉', type: 'mat', cat: '石材', price: 10, desc: '之後可以拿給鐵匠修理裝備，修理費會便宜一點' },
  stoneeye: { name: '石化之眼', type: 'mat', cat: '魔力核心', price: 95, rare: true, desc: '石像鬼的眼睛，還在盯著你。防禦提升卷軸的核心' },
  ghostgauze: { name: '幽靈的薄紗', type: 'mat', cat: '布料', price: 20, desc: '很輕、半透明的布。法袍的輔料，容易帶有「魔防」' },
  spiritdew: { name: '靈氣露', type: 'mat', cat: '液體', price: 15, desc: '冰冰涼涼的水珠。萬能藥的輔料' },
  obsession: { name: '執念結晶', type: 'mat', cat: '魔力核心', price: 100, rare: true, desc: '放不下的心願結成的結晶。防沉默、防詛咒飾品的核心' },
  guardheart: { name: '守衛之心', type: 'mat', cat: '魔力核心', price: 300, rare: true, desc: '讓遺跡守衛動起來的核心。好裝備的主料' },
  crystalshard: { name: '藍水晶碎片', type: 'mat', cat: '魔力核心', price: 40, desc: '還帶著一點魔力。魔法裝備的輔料' },
  // 遺跡的戰利品：每一個都有小故事（story）
  fadedbadge: { name: '褪色的徽章', type: 'loot', cat: '戰利品', price: 30, story: true, desc: '一面盾上停著一隻銀鷹。很久以前守在這裡的騎士們，每個人胸前都別著它。這副骨頭，大概也曾經是其中一個。' },
  runechip: { name: '刻字的石片', type: 'loot', cat: '戰利品', price: 30, story: true, desc: '上面的古代文字幾乎都看不懂，只認得出一個字：「守」。王都的學者也許讀得懂。' },
  namelessring: { name: '沒有名字的戒指', type: 'loot', cat: '戰利品', price: 60, story: true, desc: '從石像鬼的石頭身體裡找到的。戒指內側原本刻著名字，卻被人磨掉了。是誰把它藏進石像裡的？' },
  fadedletter: { name: '褪色的信', type: 'loot', cat: '戰利品', price: 10, story: true, desc: '「等這次輪值結束，我就回村子。替我跟小米說，木馬已經刻好了。」署名被水暈開，看不清楚。' },
  toyhorse: { name: '小木馬', type: 'loot', cat: '戰利品', price: 25, story: true, desc: '手工刻的小木馬，背上刻著「給小米」。一直沒有送出去。' },
  commanderbadge: { name: '騎士團長的徽章', type: 'loot', cat: '戰利品', price: 120, story: true, desc: '比一般騎士的徽章大，銀鷹的眼睛鑲著藍色寶石。背面刻著一行小字：「直到最後一人倒下，此門不開。」' },

  // ---- 裝備 ----（salvage：分解得到的素材）
  club: { name: '木棍', type: 'equip', cat: '裝備', slot: 'weapon', price: 30, stats: { atk: 3 }, salvage: [['bone', 1]] },
  shortsword: { name: '短劍', type: 'equip', cat: '裝備', slot: 'weapon', price: 60, stats: { atk: 5 }, salvage: [['ironscrap', 1]], repairRare: true },
  ironsword: { name: '鐵劍', type: 'equip', cat: '裝備', slot: 'weapon', price: 150, stats: { atk: 9 }, salvage: [['ironscrap', 2]] },
  dagger: { name: '匕首', type: 'equip', cat: '裝備', slot: 'weapon', price: 90, stats: { atk: 5, spd: 2 }, salvage: [['ironscrap', 1]] },
  staff: { name: '木杖', type: 'equip', cat: '裝備', slot: 'weapon', twoHand: true, price: 80, stats: { atk: 1, matk: 5 }, salvage: [['bone', 1]] },
  buckler: { name: '小圓盾', type: 'equip', cat: '裝備', slot: 'offhand', price: 50, stats: { def: 3 }, salvage: [['ironscrap', 1]] },
  leathercap: { name: '皮帽', type: 'equip', cat: '裝備', slot: 'head', price: 35, stats: { def: 2 }, salvage: [['rag', 1]] },
  leatherarmor: { name: '皮甲', type: 'equip', cat: '裝備', slot: 'body', price: 90, stats: { def: 5 }, salvage: [['pelt', 1]] },
  robe: { name: '布袍', type: 'equip', cat: '裝備', slot: 'body', price: 70, stats: { def: 1, mdef: 4 }, salvage: [['rag', 2]] },
  boots: { name: '皮靴', type: 'equip', cat: '裝備', slot: 'legs', price: 45, stats: { def: 1, spd: 1 }, salvage: [['pelt', 1]] },
  ironshield: { name: '鐵盾', type: 'equip', cat: '裝備', slot: 'offhand', price: 140, stats: { def: 6 }, salvage: [['ironscrap', 2]] },
  chainmail: { name: '鎖子甲', type: 'equip', cat: '裝備', slot: 'body', price: 240, stats: { def: 9, spd: -1 }, salvage: [['ironscrap', 3]] },
  wizardhat: { name: '法師帽', type: 'equip', cat: '裝備', slot: 'head', price: 75, stats: { matk: 2, mdef: 2 }, salvage: [['rag', 1]] },
  knightsword: { name: '古代騎士劍', type: 'equip', cat: '裝備', slot: 'weapon', price: 600, stats: { atk: 14 }, salvage: [['ironscrap', 3], ['crystalshard', 1]], desc: '銀鷹騎士團的長劍。劍柄上的藍寶石還在發光' },
  knightshield: { name: '古代騎士盾', type: 'equip', cat: '裝備', slot: 'offhand', price: 520, stats: { def: 8, mdef: 3 }, salvage: [['ironscrap', 3]], desc: '刻著銀鷹的高盾' },
  knighthelm: { name: '古代騎士盔', type: 'equip', cat: '裝備', slot: 'head', price: 480, stats: { def: 5, hp: 20 }, salvage: [['ironscrap', 2]], desc: '插著藍色羽飾的頭盔' },
  luckycharm: { name: '幸運符', type: 'equip', cat: '裝備', slot: 'charm', price: 160, stats: { crit: 0.03 }, salvage: [['rag', 1]] },
};

// 隨機附加屬性（精良以上才有）：每一條的基本數值，品級越高越強
const AFFIXES = { atk: 2, def: 2, matk: 2, mdef: 2, spd: 1, hp: 10, crit: 0.02, drain: 0.02 };   // drain：吸血（打人時回復傷害的 %）
const AFFIX_COUNT = [0, 0, 1, 1, 2, 2, 0];     // 依品級
const AFFIX_SCALE = [0, 0, 1, 1.5, 2, 2.5, 0];

// ---------- 怪物掉落 ----------
// 每一樣各自抽機率，一隻最多掉 2 樣；順序：稀有 → 裝備 → 戰利品 → 常見
const DROPS = {
  slime: {
    rare: [['slimecore', 0.05]],
    loot: [[['rustycoin', 'glassbead', 'pebble'], 0.10]],
    common: [['gel', 0.5], ['water', 0.35], ['ore', 0.3]],
  },
  goblin: {
    rare: [['charm', 0.05]],
    equip: [[['shortsword', 'club', 'leathercap', 'buckler'], 0.08]],
    loot: [[['silverring', 'oldcoin', 'feather', 'crackedgem'], 0.10]],
    common: [['goblinear', 0.45], ['ironscrap', 0.4], ['rag', 0.4], ['bone', 0.3]],
  },
  goldslime: {
    rare: [['slimecore', 1]],
    loot: [[['oldcoin', 'glassbead', 'crackedgem'], 0.6]],
  },
  skeleton: {
    rare: [['soulfire', 0.04]],
    equip: [[['shortsword', 'ironsword', 'buckler', 'leathercap'], 0.08]],
    loot: [[['rustycoin', 'oldcoin', 'fadedbadge'], 0.10]],
    common: [['oldbone', 0.45], ['ironscrap', 0.35], ['rag', 0.3]],
  },
  bluecrystal: { rare: [['crystalshard', 0.3]] },
  bat: { rare: [['bloodcrystal', 0.05]], common: [['batwing', 0.5], ['batfang', 0.35]] },
  ruinslime: { rare: [['manacore', 0.05]], loot: [[['glassbead', 'runechip'], 0.10]], common: [['gel', 0.45], ['managel', 0.4], ['water', 0.3]] },
  gargoyle: { rare: [['stoneeye', 0.04]], loot: [[['crackedgem', 'namelessring'], 0.08]], common: [['statuechip', 0.5], ['stonedust', 0.35]] },
  ghost: { rare: [['obsession', 0.04]], loot: [[['fadedletter', 'toyhorse'], 0.12]], common: [['ghostgauze', 0.45], ['spiritdew', 0.35]] },
  hornwolf: {
    rare: [['horn', 0.05], ['wolfeye', 0.05]],
    common: [['pelt', 0.5], ['meat', 0.4], ['fang', 0.35], ['claw', 0.3]],
  },
};

// ---------- 商店 ----------
// hours：營業時間　sells：賣的東西　buys：可能收購的類別（每天早上抽今天收哪些）
// funds：資金上限、每天回補
const SHOPS = {
  smith: {
    npc: 'smith', name: '葛倫的鐵匠鋪', hours: [8, 18],
    sells: ['club', 'shortsword', 'ironsword', 'dagger', 'staff', 'buckler', 'ironshield', 'leathercap', 'wizardhat', 'leatherarmor', 'chainmail', 'robe', 'boots'],
    buys: ['金屬', '骨牙', '裝備'], funds: [500, 100], services: ['repair', 'salvage'],
  },
  church: { npc: 'elvin', name: '教會', hours: [6, 21], sells: ['herb', 'potion', 'antidote', 'curescroll'] },
  rosa: { npc: 'rosa', name: '羅莎的蔬果攤', hours: [10, 16], sells: ['carrot', 'herb'], buys: ['食材', '液體', '黏液'], funds: [200, 50] },
  tavern: { npc: 'martha', name: '酒館「醉月亭」', hours: [7, 23], sells: ['stew', 'cider'] },
  marco: { npc: 'marco', name: '馬可的篷車', hours: [7, 19], sells: [], marco: true, funds: [1000, 200] },
};
const SELL_RATE = 0.4, MARCO_RATE = 0.45, MARCO_RARE_RATE = 0.6, HOT_RATE = 1.3;
// 馬可：在村裡待 5 天，離開 5 天
const MARCO_CYCLE = 10, MARCO_STAY = 5;
// 馬可每次帶來的貨（隨機挑幾樣，數量有限）
const MARCO_POOL = [
  ['potion', 4], ['panacea', 2], ['antidote', 4], ['curescroll', 2], ['firescroll', 2], ['thunderscroll', 1], ['silverore', 3], ['firecrystal', 1],
  ['bag60', 1], ['luckycharm', 1], ['dagger', 1, 2], ['leatherarmor', 1, 2], ['staff', 1, 2],   // 第三個數字：品級（精良）
];
// 以物易物（give：要給的、get：換到的；choose：可以自己選一樣）
const MARCO_TRADES = [
  { give: [['pelt', 5]], get: [['silverore', 1]] },
  { give: [['slimecore', 2]], get: [['firecrystal', 1]] },
  { give: [['gel', 8]], get: [['potion', 2]] },
  { give: [['ironscrap', 6]], get: [['silverore', 1]] },
  { give: [['fang', 4], ['claw', 4]], get: [['luckycharm', 1]] },
  { give: [['horn', 1]], choose: [['silverore', 3], ['firecrystal', 1], ['thunderscroll', 1], ['potion', 4]] },
  { give: [['wolfeye', 1]], choose: [['silverore', 2], ['curescroll', 2], ['potion', 3]] },
];
const MARCO_INFO = [
  ['草原上偶爾會有金色的史萊姆。', '那傢伙很硬，一般的攻擊只能打一點點，但爆擊和魔法有用。', '跑得很快，要趁牠逃走前解決喔。', { lore: 'goldslime' }],
  ['角狼只在晚上出現。', '牠們的角帶著雷的魔力，是很值錢的稀有素材。'],
  ['哥布林偶爾會掉能用的裝備。', '破掉的別急著丟，拿去給葛倫修，說不定會修出好東西。'],
  ['史萊姆很怕火。', '沒有法師的話，帶幾張火球卷軸就輕鬆多了。'],
  ['草原南邊的古代遺跡，聽說是座地下城。', '最近晚上會發出奇怪的光……我是不會靠近啦。'],
  ['各家店每天收的東西都不一樣。', '門口的招牌上會寫，跑之前先看一眼，省得白跑。'],
  ['素材的星星越多越值錢。', '四顆星的「極上」……我做這行十年，也只見過幾次。'],
];

// ---------- 道具圖示（assets/icons/icons-?.png，每張 16 個、32x32 橫排）----------
const ICON_SHEETS = {
  a: ['gel', 'water', 'ore', 'slimecore', 'ironscrap', 'rag', 'bone', 'charm', 'pelt', 'fang', 'claw', 'meat', 'horn', 'wolfeye', 'silverore', 'firecrystal'],
  b: ['herb', 'potion', 'carrot', 'stew', 'cider', 'curescroll', 'firescroll', 'thunderscroll', 'rustycoin', 'glassbead', 'pebble', 'silverring', 'oldcoin', 'feather', 'crackedgem', 'goblinear'],
  d: ['antidote', 'panacea'],
  e: ['oldbone', 'soulfire', 'batwing', 'batfang', 'bloodcrystal', 'managel', 'manacore', 'statuechip', 'stonedust', 'stoneeye', 'ghostgauze', 'spiritdew', 'obsession', 'guardheart', 'crystalshard', '_pouch'],
  f: ['fadedbadge', 'runechip', 'namelessring', 'fadedletter', 'toyhorse', 'commanderbadge', 'knightsword', 'knightshield', 'knighthelm', '_manapotion', '_holywater', '_returnscroll'],
  c: ['club', 'shortsword', 'ironsword', 'dagger', 'staff', 'buckler', 'leathercap', 'leatherarmor', 'robe', 'boots', 'luckycharm', 'bag60', 'bag80', 'ironshield', 'chainmail', 'wizardhat'],
};
const ICON_READY = ['a', 'b', 'c', 'd', 'e', 'f'];   // 已經有圖的那幾張
const ICON_OF = {};
for (const k in ICON_SHEETS) ICON_SHEETS[k].forEach((id, i) => ICON_OF[id] = [k, i]);
