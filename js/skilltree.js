// ============================================================
// 技能盤（星座）：每個職業一張盤，從中心往外點，只能點相連的格子
// 格子：start（一開始就有）、stat（小點）、mid（中型點）、skill（主動技）、passive（被動技）、big（大技）
// m.tree = [學會的格子 id]；技能點 = 等級 − 1 − 花掉的點數
// 技能欄：同時最多帶 主動 3＋被動 1（不看等級，只有上限）；m.slots = { active: [], passive: [] }
// ============================================================
const SLOT_MAX = { active: 3, passive: 1 };
// 天賦：角色天生的能力（不用學、不佔技能格、不是戰鬥加成）
const TALENTS = {
  sharpEye: { name: '眼尖', desc: '菲在隊上時，打贏後有機率多撿到一樣東西' },
};
const TSTAT_NAME = { hp: 'HP', mp: 'MP', atk: '物攻', matk: '魔攻', def: '物防', mdef: '魔防', spd: '速度', crit: '爆擊率', critDmg: '爆擊傷害', dr: '受到的傷害' };
const treeStatText = (k, v) => k === 'crit' || k === 'critDmg' ? `${TSTAT_NAME[k]} +${Math.round(v * 100)}%` : k === 'dr' ? `${TSTAT_NAME[k]} −${Math.round(v * 100)}%` : `${TSTAT_NAME[k]} +${v}`;

const PASSIVES = {
  lastStand: { name: '背水一戰', desc: 'HP 低於 30% 時，物攻 +30%' },
  insight: { name: '看破', desc: '看出破綻：敵人物防被降低時，打牠的爆擊率 +15%' },
  blessing: { name: '神佑', desc: '治療 HP 低於 30% 的隊友時，效果 +30%' },
  weakPoint: { name: '弱點專精', desc: '打到弱點時，傷害再 +20%' },
  exploit: { name: '趁虛而入', desc: '敵人身上有異常狀態時，魔法打牠傷害 +20%' },
  stagger: { name: '震擊', desc: '葛倫的物理攻擊有 15% 機率讓敵人暈眩' },
  intercept: { name: '迎擊', desc: '敵人要打隊友時，25% 機率洛克先刺牠一下（物攻 ×0.6，每回合 1 次）；刺倒的敵人來不及出手' },
  heavyArmor: { name: '重甲', desc: '被盯上（堅守、不動如山）的那幾回合，物防、魔防 +30%' },
  quickHands: { name: '快手', desc: '比目標快越多，物理傷害越高：每快 5 點 +5%，最多 +30%' },
};

// 一條路：9 格的直線（第 4 格中段技能、第 7 格中型點、第 9 格大技）
function treePath(dir, list) {
  return list.map((n, i) => ({ id: `${dir}${i + 1}`, path: dir, i: i + 1, prev: i ? `${dir}${i}` : 'root', ...n }));
}
const TREES = {
  swordsman: {
    name: '劍士', emblem: 'e0', nodes: [
      { id: 'attack', type: 'start', path: 'core', i: 0, name: '普攻', free: true },
      { id: 'slash0', type: 'start', path: 'core', i: 0, skill: 'slash', free: true },
      { id: 'core', type: 'stat', path: 'core', i: 0, prev: 'root', stat: { hp: 5 } },
      ...treePath('a', [{ type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { hp: 5 } }, { type: 'stat', stat: { atk: 1 } },
        { type: 'passive', passive: 'lastStand' }, { type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { crit: 0.01 } },
        { type: 'mid', stat: { critDmg: 0.15 } }, { type: 'stat', stat: { atk: 1 } }, { type: 'big', skill: 'steelBreak' }]),
      ...treePath('d', [{ type: 'stat', stat: { def: 1 } }, { type: 'stat', stat: { hp: 6 } }, { type: 'stat', stat: { mdef: 1 } },
        { type: 'skill', skill: 'provoke' }, { type: 'stat', stat: { def: 1 } }, { type: 'stat', stat: { hp: 6 } },
        { type: 'mid', stat: { dr: 0.05 } }, { type: 'stat', stat: { def: 1 } }, { type: 'big', skill: 'ironWall' }]),
      ...treePath('t', [{ type: 'stat', stat: { spd: 1 } }, { type: 'stat', stat: { crit: 0.01 } }, { type: 'stat', stat: { atk: 1 } },
        { type: 'passive', passive: 'insight' }, { type: 'stat', stat: { spd: 1 } }, { type: 'stat', stat: { crit: 0.01 } },
        { type: 'mid', stat: { crit: 0.05 } }, { type: 'stat', stat: { spd: 1 } }, { type: 'big', skill: 'galeCombo' }]),
    ],
    center: ['attack', 'slash0', 'core'],
    // 三個方向（角度，0 = 右）：攻擊往上、防守左下、技巧右下
    dirs: { a: { ang: -90, name: '攻擊', desc: '物攻、爆擊傷害，單體打很痛；大技：斷鋼斬' }, d: { ang: 150, name: '防守', desc: 'HP、物防、挑釁，替隊友擋攻擊；大技：鐵壁反擊' }, t: { ang: 30, name: '技巧', desc: '速度、爆擊率、連砍和破甲；大技：疾風連斬' } },
    // 星座版面：每條路排成一個圖案（u, v＝在線稿圖裡的位置 0～1）
    //   rect＝線稿放在盤上的位置；pts＝第 1～9 格；deco＝只是裝飾的小星星；dl＝裝飾連線（數字＝第幾格，'d0'＝第幾顆裝飾星）
    //   tx＝哪幾格的名字放哪邊（r 右、l 左、b 下）；label＝方向名稱的位置
    shapes: {
      a: { img: 'sk-sword', rect: [-38.75, -233, 77.5, 208], label: [-78, -150],   // 劍：大技在劍尖
        pts: [[0.5, 0.935], [0.5, 0.84], [0.04, 0.733], [0.96, 0.733], [0.5, 0.62], [0.5, 0.48], [0.5, 0.34], [0.5, 0.2], [0.5, 0]], tx: { 4: 'r', 9: 'r' } },
      d: { img: 'sk-shield', rect: [-284, 22, 166, 196], label: [-215, 240],   // 盾：沿著盾邊繞一圈，大技在盾中心
        pts: [[1, 0.17], [0.5, 0], [0, 0.17], [0, 0.4], [0.16, 0.74], [0.5, 0.99], [0.84, 0.74], [1, 0.4], [0.5, 0.47]], tx: { 4: 'l', 9: 'b' } },
      t: { img: 'sk-bird', rect: [118, 4, 199, 220], label: [205, 240],   // 燕子：頭→身體→尾巴→翅膀，大技在翅膀尖
        pts: [[0.006, 0.36], [0.177, 0.554], [0.405, 0.657], [0.671, 0.703], [0.38, 0.43], [0.47, 0.33], [0.62, 0.24], [0.8, 0.13], [0.956, 0.006]],
        deco: [[0.218, 0.006], [0.911, 0.989], [0.994, 0.743]], dl: [[5, 'd0'], [4, 'd1'], [4, 'd2']], tx: { 4: 'b', 9: 'l' } },
    },
  },
};
// 魔法師：破壞（單體、弱點）往上／殲滅（全體）左下／控制（異常狀態）右下
TREES.mage = {
  name: '魔法師', emblem: 'e2', center: ['attack', 'fire0', 'core'],
  nodes: [
    { id: 'attack', type: 'start', path: 'core', i: 0, name: '普攻', free: true, icon: 'staffAttack', prof: 'staffAttack' },
    { id: 'fire0', type: 'start', path: 'core', i: 0, skill: 'fireball', free: true },
    { id: 'core', type: 'stat', path: 'core', i: 0, prev: 'root', stat: { mp: 4 } },
    ...treePath('p', [{ type: 'stat', stat: { matk: 1 } }, { type: 'stat', stat: { crit: 0.01 } }, { type: 'stat', stat: { matk: 1 } },
      { type: 'passive', passive: 'weakPoint' }, { type: 'stat', stat: { matk: 1 } }, { type: 'stat', stat: { crit: 0.01 } },
      { type: 'mid', stat: { critDmg: 0.15 } }, { type: 'stat', stat: { matk: 1 } }, { type: 'big', skill: 'iceLance' }]),
    ...treePath('w', [{ type: 'stat', stat: { matk: 1 } }, { type: 'stat', stat: { mp: 4 } }, { type: 'stat', stat: { matk: 1 } },
      { type: 'skill', skill: 'thunder' }, { type: 'stat', stat: { mp: 4 } }, { type: 'stat', stat: { matk: 1 } },
      { type: 'mid', stat: { mp: 12 } }, { type: 'stat', stat: { matk: 1 } }, { type: 'big', skill: 'meteor' }]),
    ...treePath('c', [{ type: 'stat', stat: { spd: 1 } }, { type: 'stat', stat: { mdef: 1 } }, { type: 'stat', stat: { hp: 4 } },
      { type: 'passive', passive: 'exploit' }, { type: 'stat', stat: { spd: 1 } }, { type: 'stat', stat: { mdef: 1 } },
      { type: 'mid', stat: { spd: 3 } }, { type: 'stat', stat: { hp: 4 } }, { type: 'big', skill: 'poisonMist' }]),
  ],
  dirs: { p: { ang: -90, name: '破壞', desc: '單體高傷害、專打弱點；大技：冰槍' }, w: { ang: 150, name: '殲滅', desc: '全體魔法、MP 上限，一次清一群；大技：隕石' }, c: { ang: 30, name: '控制', desc: '速度、魔防，用中毒等異常狀態削弱敵人；大技：劇毒之霧' } },
  // 星座：冰槍（大技在槍尖）／彗星（大技在隕石頭）／毒蛇（大技在蛇頭）
  shapes: {
    p: { img: 'sk-spear', rect: [-24.5, -248, 49, 224], label: [-62, -150],
      pts: [[0.5, 0.95], [0.5, 0.83], [0.5, 0.71], [0.5, 0.57], [0.5, 0.43], [0.03, 0.28], [0.97, 0.28], [0.5, 0.16], [0.5, 0]], tx: { 4: 'r', 9: 'r' } },
    w: { img: 'sk-comet', rect: [-300, 32, 200, 196], label: [-60, 205],
      pts: [[0.96, 0.04], [0.85, 0.15], [0.75, 0.23], [0.63, 0.33], [0.53, 0.44], [0.43, 0.52], [0.33, 0.61], [0.25, 0.71], [0.17, 0.83]], tx: { 4: 'r', 9: 'b' } },
    c: { img: 'sk-snake', rect: [100, -50, 215, 218], label: [250, 205],
      pts: [[0.05, 0.93], [0.28, 0.87], [0.52, 0.84], [0.68, 0.68], [0.55, 0.5], [0.33, 0.4], [0.27, 0.24], [0.5, 0.13], [0.84, 0.08]], tx: { 4: 'r', 9: 'b' } },
  },
};
// 神官：治癒（補血、救援）往上／審判（聖屬性攻擊）左下／守護（護盾、保住快倒的隊友）右下
TREES.priest = {
  name: '神官', emblem: 'e3', center: ['attack', 'cure0', 'core'],
  nodes: [
    { id: 'attack', type: 'start', path: 'core', i: 0, name: '普攻', free: true, icon: 'maceAttack', prof: 'maceAttack' },
    { id: 'cure0', type: 'start', path: 'core', i: 0, skill: 'cure', free: true },
    { id: 'core', type: 'stat', path: 'core', i: 0, prev: 'root', stat: { mp: 4 } },
    ...treePath('h', [{ type: 'stat', stat: { matk: 1 } }, { type: 'stat', stat: { mp: 4 } }, { type: 'stat', stat: { matk: 1 } },
      { type: 'skill', skill: 'blessAll' }, { type: 'stat', stat: { mp: 4 } }, { type: 'stat', stat: { matk: 1 } },
      { type: 'mid', stat: { mp: 12 } }, { type: 'stat', stat: { matk: 1 } }, { type: 'big', skill: 'rescue' }]),
    ...treePath('j', [{ type: 'stat', stat: { matk: 1 } }, { type: 'stat', stat: { crit: 0.01 } }, { type: 'stat', stat: { matk: 1 } },
      { type: 'skill', skill: 'holyLight' }, { type: 'stat', stat: { matk: 1 } }, { type: 'stat', stat: { crit: 0.01 } },
      { type: 'mid', stat: { matk: 3 } }, { type: 'stat', stat: { matk: 1 } }, { type: 'big', skill: 'divinePunish' }]),
    ...treePath('g', [{ type: 'stat', stat: { mdef: 1 } }, { type: 'stat', stat: { def: 1 } }, { type: 'stat', stat: { hp: 5 } },
      { type: 'passive', passive: 'blessing' }, { type: 'stat', stat: { mdef: 1 } }, { type: 'stat', stat: { def: 1 } },
      { type: 'mid', stat: { dr: 0.05 } }, { type: 'stat', stat: { hp: 5 } }, { type: 'big', skill: 'holyShield' }]),
  ],
  // 星座：聖杯（救援在杯口）／天秤（神罰在頂端的環）／城塔（聖盾在塔頂的旗子）
  shapes: {
    h: { img: 'sk-chalice', rect: [-80, -250, 160, 201], label: [-118, -150],
      pts: [[0.5, 0.95], [0.5, 0.8], [0.5, 0.62], [0.5, 0.46], [0.22, 0.34], [0.05, 0.1], [0.5, 0.24], [0.95, 0.1], [0.5, 0.02]], tx: { 4: 'r', 9: 'r' } },
    j: { img: 'sk-scales', rect: [-312, 44, 216, 178], label: [-60, 212],
      pts: [[0.5, 0.95], [0.5, 0.76], [0.5, 0.5], [0.5, 0.22], [0.17, 0.22], [0.18, 0.66], [0.82, 0.66], [0.83, 0.22], [0.5, 0.05]], tx: { 4: 'b', 9: 'r' } },
    g: { img: 'sk-tower', rect: [150, 14, 110, 222], label: [300, 236],
      pts: [[0.48, 0.9], [0.1, 0.8], [0.2, 0.45], [0.49, 0.53], [0.8, 0.45], [0.9, 0.22], [0.1, 0.22], [0.68, 0.2], [0.85, 0.06]], tx: { 4: 'b', 9: 'r' } },
  },
  dirs: { h: { ang: -90, name: '治癒', desc: '魔攻、MP，補得多也補得久；大技：救援（讓倒下的隊友站起來）' }, j: { ang: 150, name: '審判', desc: '魔攻、爆擊，聖屬性攻擊、不死系特別痛；大技：神罰' }, g: { ang: 30, name: '守護', desc: '魔防、物防、HP，保住快倒的隊友；大技：聖盾' } },
};
// 盜賊：疾風（速度變傷害）往上／要害（爆擊）左下／巧手（讓敵人失明）右下
TREES.thief = {
  name: '盜賊', emblem: 'e4', center: ['attack', 'double0', 'core'],
  nodes: [
    { id: 'attack', type: 'start', path: 'core', i: 0, name: '普攻', free: true, icon: 'daggerAttack', prof: 'daggerAttack' },
    { id: 'double0', type: 'start', path: 'core', i: 0, skill: 'double', free: true },
    { id: 'core', type: 'stat', path: 'core', i: 0, prev: 'root', stat: { hp: 4 } },
    ...treePath('f', [{ type: 'stat', stat: { spd: 1 } }, { type: 'stat', stat: { hp: 3 } }, { type: 'stat', stat: { spd: 1 } },
      { type: 'passive', passive: 'quickHands' }, { type: 'stat', stat: { spd: 1 } }, { type: 'stat', stat: { hp: 3 } },
      { type: 'mid', stat: { spd: 3 } }, { type: 'stat', stat: { spd: 1 } }, { type: 'big', skill: 'bladeDance' }]),
    ...treePath('v', [{ type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { crit: 0.01 } }, { type: 'stat', stat: { atk: 1 } },
      { type: 'skill', skill: 'backstab' }, { type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { crit: 0.01 } },
      { type: 'mid', stat: { critDmg: 0.1 } }, { type: 'stat', stat: { atk: 1 } }, { type: 'big', skill: 'deadly' }]),
    ...treePath('k', [{ type: 'stat', stat: { mp: 3 } }, { type: 'stat', stat: { mdef: 1 } }, { type: 'stat', stat: { mp: 3 } },
      { type: 'skill', skill: 'sand' }, { type: 'stat', stat: { mdef: 1 } }, { type: 'stat', stat: { mp: 3 } },
      { type: 'mid', stat: { mp: 10 } }, { type: 'stat', stat: { mdef: 1 } }, { type: 'big', skill: 'smokeBomb' }]),
  ],
  // 星座：獵鷹（往上衝，亂舞在爪子）／蠍子（致命一擊在尾刺）／貓（煙霧彈在尾巴尖）
  shapes: {
    f: { img: 'sk-falcon', rect: [-62, -240, 124, 212], label: [-104, -140],
      pts: [[0.5, 0.95], [0.5, 0.82], [0.5, 0.68], [0.5, 0.55], [0.5, 0.43], [0.55, 0.32], [0.62, 0.21], [0.33, 0.12], [0.56, 0.03]],
      deco: [[0.04, 0.93], [0.97, 0.93]], dl: [[3, 'd0'], [3, 'd1']], tx: { 4: 'r', 9: 'r' } },
    v: { img: 'sk-scorpion', rect: [-290, 4, 156, 206], label: [-108, 214],
      pts: [[0.8, 0.87], [0.5, 0.78], [0.5, 0.62], [0.5, 0.46], [0.62, 0.33], [0.71, 0.18], [0.6, 0.04], [0.4, 0.07], [0.29, 0.24]],
      deco: [[0.05, 0.57], [0.97, 0.57]], dl: [[3, 'd0'], [3, 'd1']], tx: { 4: 'r', 9: 'l' } },
    k: { img: 'sk-cat', rect: [128, 6, 162, 210], label: [110, 228],
      pts: [[0.14, 0.34], [0.22, 0.55], [0.2, 0.88], [0.45, 0.66], [0.62, 0.88], [0.85, 0.8], [0.97, 0.56], [0.95, 0.32], [0.68, 0.3]], tx: { 4: 'b', 9: 'b' } },
  },
  dirs: { f: { ang: -90, name: '疾風', desc: '速度、HP，比敵人快越多打越痛；大技：亂舞' }, v: { ang: 150, name: '要害', desc: '物攻、爆擊，一刀打在要害上；大技：致命一擊' }, k: { ang: 30, name: '巧手', desc: 'MP、魔防，撒沙讓敵人失明；大技：煙霧彈' } },
};
// 槍兵：長槍（主動攻擊）往上／迎擊（敵人打隊友時先刺）左下／守護（把攻擊吸過來）右下
TREES.lancer = {
  name: '槍兵', emblem: 'e1', center: ['attack', 'guardAll0', 'core'],
  nodes: [
    { id: 'attack', type: 'start', path: 'core', i: 0, name: '普攻', free: true, icon: 'spearAttack', prof: 'spearAttack' },
    { id: 'guardAll0', type: 'start', path: 'core', i: 0, skill: 'guardAll', free: true },
    { id: 'core', type: 'stat', path: 'core', i: 0, prev: 'root', stat: { hp: 6 } },
    ...treePath('l', [{ type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { crit: 0.01 } }, { type: 'stat', stat: { atk: 1 } },
      { type: 'skill', skill: 'pierce' }, { type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { crit: 0.01 } },
      { type: 'mid', stat: { critDmg: 0.1 } }, { type: 'stat', stat: { atk: 1 } }, { type: 'big', skill: 'impale' }]),
    ...treePath('x', [{ type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { def: 1 } }, { type: 'stat', stat: { atk: 1 } },
      { type: 'passive', passive: 'intercept' }, { type: 'stat', stat: { def: 1 } }, { type: 'stat', stat: { atk: 1 } },
      { type: 'mid', stat: { atk: 3 } }, { type: 'stat', stat: { def: 1 } }, { type: 'big', skill: 'spearWall' }]),
    ...treePath('w', [{ type: 'stat', stat: { hp: 6 } }, { type: 'stat', stat: { def: 1 } }, { type: 'stat', stat: { mdef: 1 } },
      { type: 'passive', passive: 'heavyArmor' }, { type: 'stat', stat: { hp: 6 } }, { type: 'stat', stat: { def: 1 } },
      { type: 'mid', stat: { dr: 0.05 } }, { type: 'stat', stat: { mdef: 1 } }, { type: 'big', skill: 'immovable' }]),
  ],
  // 星座：獨角獸（貫穿在角尖）／刺蝟（槍林在最長的刺）／烏龜（不動如山在龜殼頂）
  shapes: {
    l: { img: 'sk-unicorn', rect: [-51, -238, 102, 212], label: [-112, -120],
      pts: [[0.5, 0.97], [0.25, 0.8], [0.3, 0.56], [0.06, 0.36], [0.68, 0.43], [0.72, 0.26], [0.42, 0.29], [0.42, 0.15], [0.41, 0.01]],
      deco: [[0.97, 0.55], [0.88, 0.9]], dl: [[5, 'd0'], [5, 'd1']], tx: { 4: 'l', 9: 'r' } },
    x: { img: 'sk-hedgehog', rect: [-300, 40, 200, 145], label: [-150, 214],
      pts: [[0.99, 0.68], [0.95, 0.5], [0.88, 0.31], [0.75, 0.16], [0.6, 0.48], [0.32, 0.56], [0.23, 0.29], [0.37, 0.17], [0.55, 0.01]],
      deco: [[0.02, 0.66], [0.35, 0.96]], dl: [[6, 'd0'], [6, 'd1']], tx: { 4: 'r', 9: 'l' } },
    w: { img: 'sk-tortoise', rect: [100, 60, 210, 114], label: [150, 214],
      pts: [[0.02, 0.62], [0.17, 0.96], [0.45, 0.84], [0.68, 0.96], [0.96, 0.45], [0.69, 0.21], [0.45, 0.68], [0.2, 0.21], [0.45, 0.02]], tx: { 4: 'b', 9: 'r' } },
  },
  dirs: { l: { ang: -90, name: '長槍', desc: '物攻、爆擊，主動刺過去；大技：貫穿（一槍刺穿一排）' }, x: { ang: 150, name: '迎擊', desc: '物攻、物防，敵人要打隊友時先刺牠；大技：槍林' }, w: { ang: 30, name: '守護', desc: 'HP、物防、魔防，把攻擊吸到自己身上；大技：不動如山' } },
};
// 鐵匠：重錘（重擊、暈眩）往上／破甲（降物防）左下／鍛冶（幫隊友加工武器）右下／鍛造（修理、分解，非戰鬥）往下
// 手藝格（craft）：不是技能也不是被動，不佔技能欄；點了就有效
const CRAFTS = {
  fieldRepair: { name: '野外修理', desc: '在冒險手記的背包裡，葛倫可以修理破損的裝備、補滿耐久（費用跟鐵匠鋪一樣）', big: true },
  repairCost: { name: '修理費 −20%', desc: '葛倫在隊上時，修理費 −20%（鐵匠鋪也算）' },
  fieldSalvage: { name: '野外分解', desc: '在冒險手記的背包裡，葛倫可以把裝備分解成素材', big: true },
  salvageBonus: { name: '多拆一點', desc: '葛倫分解時，30% 機率多拿 1 個素材' },
  fineRepair: { name: '巧手修復', desc: '葛倫修理破損裝備時，修出精良以上的機率提高（15% → 30%）', big: true },
};
const hasCraft = id => (S.party || []).some(m => m.id === 'smith' && treeOf(m) && learnedNodes(m).some(n => n.craft === id));
TREES.smith = {
  name: '鐵匠', center: ['attack', 'smash0', 'core'],
  nodes: [
    { id: 'attack', type: 'start', path: 'core', i: 0, name: '普攻', free: true, icon: 'hammerAttack', prof: 'hammerAttack' },
    { id: 'smash0', type: 'start', path: 'core', i: 0, skill: 'smash', free: true },
    { id: 'core', type: 'stat', path: 'core', i: 0, prev: 'root', stat: { hp: 6 } },
    ...treePath('h', [{ type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { hp: 5 } }, { type: 'stat', stat: { atk: 1 } },
      { type: 'passive', passive: 'stagger' }, { type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { hp: 5 } },
      { type: 'mid', stat: { atk: 3 } }, { type: 'stat', stat: { atk: 1 } }, { type: 'big', skill: 'mightyHammer' }]),
    ...treePath('b', [{ type: 'stat', stat: { atk: 1 } }, { type: 'stat', stat: { spd: 1 } }, { type: 'stat', stat: { atk: 1 } },
      { type: 'skill', skill: 'crushArmor' }, { type: 'stat', stat: { spd: 1 } }, { type: 'stat', stat: { atk: 1 } },
      { type: 'mid', stat: { spd: 3 } }, { type: 'stat', stat: { atk: 1 } }, { type: 'big', skill: 'shatter' }]),
    ...treePath('f', [{ type: 'stat', stat: { mp: 2 } }, { type: 'stat', stat: { def: 1 } }, { type: 'stat', stat: { mp: 2 } },
      { type: 'skill', skill: 'sharpen' }, { type: 'stat', stat: { def: 1 } }, { type: 'stat', stat: { mp: 2 } },
      { type: 'mid', stat: { mp: 6 } }, { type: 'stat', stat: { def: 1 } }, { type: 'big', skill: 'forgeWeapon' }]),
    ...treePath('z', [{ type: 'craft', craft: 'fieldRepair' }, { type: 'craftS', craft: 'repairCost' }, { type: 'craft', craft: 'fieldSalvage' },
      { type: 'craftS', craft: 'salvageBonus' }, { type: 'craft', craft: 'fineRepair' }]).map((n, i) => i ? n : { ...n, prev: 'core' }),
  ],
  // 星座：熊（千鈞錘在高舉的熊掌）／犀牛（粉碎在角）／火蜥蜴（臨陣鍛造在尾巴的火焰）／鐵砧（巧手修復在砧頂）；圖是 GPT 第十七批
  shapes: {
    h: { img: 'sk-bear', rect: [-52, -240, 102, 214], label: [-115, -60],
      pts: [[0.6, 0.99], [0.3, 0.86], [0.4, 0.62], [0.05, 0.56], [0.2, 0.37], [0.5, 0.28], [0.92, 0.6], [0.93, 0.3], [0.76, 0.02]], tx: { 4: 'l', 9: 'r' } },
    b: { img: 'sk-rhino', rect: [-340, 30, 190, 125], label: [-250, 2],
      pts: [[0.99, 0.5], [0.95, 0.97], [0.75, 0.85], [0.55, 0.97], [0.85, 0.3], [0.6, 0.25], [0.33, 0.27], [0.12, 0.5], [0.04, 0.02]], tx: { 4: 'b', 9: 'r' } },
    f: { img: 'sk-salamander', rect: [150, 30, 190, 149], label: [245, 205],
      pts: [[0.3, 0.75], [0.45, 0.95], [0.65, 0.95], [0.98, 0.68], [0.82, 0.55], [0.55, 0.65], [0.02, 0.5], [0.2, 0.25], [0.28, 0.02]], tx: { 4: 'b', 9: 'r' } },
    z: { img: 'sk-anvil', rect: [-118, 110, 236, 105], label: [-150, 215],
      pts: [[0.5, 0.02], [0.01, 0.1], [0.38, 0.6], [0.6, 0.98], [0.98, 0.05]], tx: { 1: 'r', 2: 'b', 3: 'b', 5: 'b' } },
  },
  dirs: { h: { ang: -90, name: '重錘', desc: '物攻、HP，砸得重還會讓敵人暈眩；大技：千鈞錘（蓄力一回合再砸）' }, b: { ang: 150, name: '破甲', desc: '物攻、速度，敲碎敵人的盔甲讓大家打更痛；大技：粉碎' }, f: { ang: 30, name: '鍛冶', desc: 'MP、物防，當場幫隊友磨刀、加工武器；大技：臨陣鍛造' }, z: { ang: 90, name: '鍛造', desc: '不是戰鬥用的：在野外修理、分解裝備' } },
};
// 普攻的熟練度：每個職業的普攻不一樣（魔法師＝法杖）
const atkProf = m => { const tr = treeOf(m), n = tr && nodeOf(tr, 'attack'); return (n && n.prof) || 'attack'; };
const treeOf = m => HEROES[m.id].tree && TREES[HEROES[m.id].tree];
const nodeOf = (tr, id) => tr.nodes.find(n => n.id === id);
const nodeName = n => n.name || (n.skill ? SKILLS[n.skill].name : n.passive ? PASSIVES[n.passive].name : n.craft ? CRAFTS[n.craft].name : Object.entries(n.stat).map(([k, v]) => treeStatText(k, v)).join('、'));
// 學會的格子（一開始就有的也算）
function learnedNodes(m) {
  const tr = treeOf(m); if (!tr) return [];
  m.tree = m.tree || [];
  return tr.nodes.filter(n => n.free || m.tree.includes(n.id));
}
const spentPoints = m => (m.tree || []).length;
const skillPoints = m => treeOf(m) ? Math.max(0, m.lv - 1 - spentPoints(m)) : 0;
// 可以點：還沒學、前一格已經學會（或在 pending 裡）
function canLearn(m, n, pending = []) {
  if (n.free || (m.tree || []).includes(n.id) || pending.includes(n.id)) return false;
  const has = id => id === 'root' || (m.tree || []).includes(id) || pending.includes(id);
  return has(n.prev || 'root');
}
// 技能盤給的數值
function treeStats(m) {
  const st = {};
  for (const n of learnedNodes(m)) if (n.stat) for (const k in n.stat) st[k] = (st[k] || 0) + n.stat[k];
  return st;
}
// 學會的主動技、被動技
function learnedSkills(m) {
  if (!treeOf(m)) return HEROES[m.id].skills || [];
  return learnedNodes(m).filter(n => n.skill).map(n => n.skill);
}
const learnedPassives = m => learnedNodes(m).filter(n => n.passive).map(n => n.passive);
// 帶上場的技能：欄位有空就自動放進去
// 照順序自動點技能盤（模擬工具和測試網址用）：order＝'rr'（三條輪流）／['g','h','j']（一條點滿再下一條）
function autoTree(m, order = 'rr') {
  const tr = treeOf(m); m.tree = [];
  if (!tr) return;
  const pts = m.lv - 1, dirs = Object.keys(tr.dirs);
  const ok = id => !!nodeOf(tr, id);   // 鍛造路只有 5 格
  if (order === 'rr') dirs.splice(0, dirs.length, ...dirs.filter(d => !tr.nodes.some(n => n.path === d && n.craft)));   // 輪流點只點戰鬥路
  else if (order.includes('z') && pts > 0) m.tree.push('core');                                               // 鍛造路接在中心小點後面
  if (order === 'rr') { for (let i = 1; m.tree.length < pts && i <= 9; i++) for (const d of dirs) if (m.tree.length < pts && ok(d + i)) m.tree.push(d + i); }
  else for (const d of order) for (let i = 1; i <= 9 && m.tree.length < pts; i++) if (ok(d + i)) m.tree.push(d + i);
  if (m.tree.length < pts && !m.tree.includes('core')) m.tree.push('core');
}
function slotsOf(m) {
  if (!treeOf(m)) return { active: HEROES[m.id].skills || [], passive: [] };
  m.slots = m.slots || { active: [], passive: [] };
  const sk = learnedSkills(m), pa = learnedPassives(m);
  m.slots.active = m.slots.active.filter(id => sk.includes(id));
  m.slots.passive = m.slots.passive.filter(id => pa.includes(id));
  for (const id of sk) if (!m.slots.active.includes(id) && m.slots.active.length < SLOT_MAX.active && !(m.slotOff || []).includes(id)) m.slots.active.push(id);
  for (const id of pa) if (!m.slots.passive.includes(id) && m.slots.passive.length < SLOT_MAX.passive && !(m.slotOff || []).includes(id)) m.slots.passive.push(id);
  return m.slots;
}
// 換技能欄：放上去或拿下來
function toggleSlot(m, id) {
  const kind = PASSIVES[id] ? 'passive' : 'active', sl = slotsOf(m)[kind];
  m.slotOff = m.slotOff || [];
  if (sl.includes(id)) { sl.splice(sl.indexOf(id), 1); if (!m.slotOff.includes(id)) m.slotOff.push(id); return true; }
  if (sl.length >= SLOT_MAX[kind]) return false;
  sl.push(id); m.slotOff = m.slotOff.filter(x => x !== id); return true;
}
const hasPassive = (u, id) => !!(u.m && treeOf(u.m) && slotsOf(u.m).passive.includes(id));

// ============================================================
// 冒險手記「技能」頁：星座盤（GPT 的圖還沒來，先用圓圈）
// 點一格＝預定（半亮）；按「確定學習」才真的學會；有預定時離開會先問
// ============================================================
const SKUI = { pending: [], sel: null, who: null };
function treeLayout(tr) {
  const [c0, c1, c2] = tr.center || ['attack', 'slash0', 'core'], pos = { [c0]: [0, 0], [c1]: [0, 40], [c2]: [0, 70] };
  const at = (sh, [u, v]) => [Math.round(sh.rect[0] + u * sh.rect[2]), Math.round(sh.rect[1] + v * sh.rect[3])];
  for (const n of tr.nodes) if (tr.dirs[n.path]) {
    const sh = tr.shapes && tr.shapes[n.path];
    if (sh) { pos[n.id] = at(sh, sh.pts[n.i - 1]); continue; }
    const a = tr.dirs[n.path].ang * Math.PI / 180, r = 52 + (n.i - 1) * 24;
    pos[n.id] = [Math.round(Math.cos(a) * r * 1.3), Math.round(Math.sin(a) * r * 0.85)];
  }
  for (const [k, sh] of Object.entries(tr.shapes || {})) (sh.deco || []).forEach((d, i) => pos[k + 'd' + i] = at(sh, d));
  return pos;
}
// 星星背景（固定的亂數）
const SK_STARS = (() => { let x = 7; const r = () => (x = (x * 9301 + 49297) % 233280) / 233280; return Array.from({ length: 110 }, () => [r() * 690 - 345, r() * 490 - 250, r() < 0.15 ? 1.4 : 0.7, 0.25 + r() * 0.5, r() < 0.3 ? 1 + Math.floor(r() * 3) : 0, (r() * 4).toFixed(1)]); })();
// 星雲：幾團很淡的彩色霧
// 星雲：用柔邊的放射漸層（不用模糊濾鏡——濾鏡會讓星星每閃一下就整片重算，很卡）
const SK_NEBULA = (() => {
  const blobs = [[-190, 120, 120, 70, '#3a2a6a'], [210, 110, 130, 60, '#1e4a6a'], [0, -140, 80, 110, '#4a2a52'], [40, 40, 90, 40, '#22305a']];
  const defs = blobs.map(([, , , , c], i) => `<radialGradient id="sk-neb${i}"><stop offset="0" stop-color="${c}"/><stop offset=".45" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('');
  return `<defs>${defs}</defs><g opacity=".55">${blobs.map(([x, y, rx, ry], i) => `<ellipse cx="${x}" cy="${y}" rx="${rx + 50}" ry="${ry + 50}" fill="url(#sk-neb${i})"/>`).join('')}</g>`;
})();
function nodeState(m, n) {
  if (n.free || (m.tree || []).includes(n.id)) return 'on';
  if (SKUI.pending.includes(n.id)) return 'pend';
  return canLearn(m, n, SKUI.pending) ? 'can' : 'off';
}
const NODE_R = { start: 20, stat: 9, mid: 15, skill: 20, passive: 20, big: 25, craft: 18, craftS: 12 };
// GPT 畫的外框（小點／中型點／技能／大技 × 鎖住／可以點／學會）和圖示
const NODE_FRAME = { stat: 'fs', mid: 'fm', skill: 'fk', passive: 'fk', start: 'fk', big: 'fb', craft: 'fk', craftS: 'fm' };
const NODE_ICON = n => n.icon || (n.id === 'attack' ? 'attack' : n.skill || n.passive || n.craft || Object.keys(n.stat || {})[0]);
const ICON_K = { stat: 0.52, mid: 0.5, skill: 0.62, passive: 0.62, start: 0.62, big: 0.6, craft: 0.62, craftS: 0.56 };
const NODE_KIND = { start: '起點', stat: '小點', mid: '中型點', skill: '主動技', passive: '被動技', big: '大技', craft: '手藝（非戰鬥）', craftS: '手藝（非戰鬥）' };
function icon(n, x, y, r, st) {
  const id = NODE_ICON(n); if (!id) return '';
  const k = r * 2 * ICON_K[n.type];
  return `<image href="assets/ui/sk/${id}.png" x="${(x - k / 2).toFixed(1)}" y="${(y - k / 2).toFixed(1)}" width="${k.toFixed(1)}" height="${k.toFixed(1)}" class="sk-ic ${st}"/>`;
}
// 冷卻：技能可以有 cd（用完要等幾回合）；現在的招都沒有冷卻，斷鋼斬是用完下回合休息
// 實際的冷卻（熟練度可以減）
const skillCd = (m, s) => Math.max(0, (s.cd || 0) - (m && s.id ? pm(m, s.id, 'cdCut') : 0));
const skillCdText = (k, m) => { const c = m ? skillCd(m, k) : k.cd; return c ? `冷卻 ${c} 回合${c < k.cd ? `（原本 ${k.cd}）` : ''}` : k.exhaust ? '冷卻：用完下回合休息' : '冷卻：無'; };
// 技能的詳細規格：種類、打誰、屬性、威力、MP、冷卻
const SK_KIND = { phys: '物理', magic: '魔法', heal: '治療', mist: '魔法（異常狀態）', taunt: '輔助', ironwall: '輔助', spearWall: '架勢', immovable: '輔助', sharpen: '輔助', forge: '輔助', charge: '物理（蓄力一回合）', blind: '物理＋異常狀態' };
const SK_TARGET = { enemy: '一個敵人', all: '全部敵人', self: '自己', ally: '一個隊友', allAlly: '全體隊友' };
function skillSpec(id, m) {
  const k = { id, ...SKILLS[id] }, rows = [];
  rows.push(['種類', SK_KIND[k.type] || '其他'], ['對象', SK_TARGET[k.target] || '—']);
  if (k.elem) rows.push(['屬性', ELEM_NAME[k.elem] || k.elem]);
  if (k.power) rows.push(['威力', `${k.type === 'phys' || k.type === 'blind' || k.type === 'spearWall' || k.type === 'charge' ? '物攻' : '魔攻'} ×${k.power}${k.hits ? `，${k.hits} 下` : ''}${k.type === 'heal' ? ' + 10' : ''}`]);
  const mp = m ? skillMp(m, k) : k.mp;
  rows.push(['MP', `${mp}${mp < k.mp ? `（原本 ${k.mp}）` : ''}`], ['冷卻', skillCdText(k, m).replace(/^冷卻[ ：]?/, '')]);
  if (PROF[id] && m) rows.push(['熟練度', `Lv ${profLv(m, id)}`]);
  return `<div class="sk-spec">${rows.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('')}</div>`;
}
// 點了之後數值的變化（例：魔攻 15 → 16）
function nodeGain(m, n) {
  if (!n.stat) return '';
  const a = heroStats(m), b = heroStats({ ...m, tree: [...(m.tree || []), ...SKUI.pending.filter(x => x !== n.id), n.id] });
  const f = (k, v) => k === 'crit' || k === 'critDmg' ? Math.round(v * 100) + '%' : k === 'dr' ? Math.round(v * 100) + '%' : v;
  return Object.keys(n.stat).filter(k => a[k] !== b[k]).map(k => `${TSTAT_NAME[k]} ${f(k, a[k])} → <b>${f(k, b[k])}</b>`).join('、');
}
function nodeDesc(n) {
  if (n.id === 'attack') return '普通攻擊。一開始就會。';
  if (n.skill) { const k = SKILLS[n.skill], m = SKUI.who, mp = m ? skillMp(m, { id: n.skill, ...k }) : k.mp; return `${k.desc}（MP ${mp}${mp < k.mp ? `，原本 ${k.mp}` : ''}；${skillCdText({ id: n.skill, ...k }, m)}）`; }
  if (n.passive) return PASSIVES[n.passive].desc;
  if (n.craft) return CRAFTS[n.craft].desc;
  return Object.entries(n.stat).map(([k, v]) => treeStatText(k, v)).join('、');
}
// 還不能點的格子：沿這條路還差幾格（每格 1 點）
function offWhy(m, tr, n) {
  let k = 0, c = n;
  while (c && nodeState(m, c) !== 'on' && nodeState(m, c) !== 'pend') { k++; c = c.prev && c.prev !== 'root' ? nodeOf(tr, c.prev) : null; }
  const dir = tr.dirs[n.path] ? tr.dirs[n.path].name : '';
  return `還不能點：沿${dir}這條路還差 ${k} 格（要 ${k} 點）`;
}
function skillCommit(m) { m.tree = [...(m.tree || []), ...SKUI.pending]; SKUI.pending = []; slotsOf(m); }

// 技能盤（放在冒險手記的隊伍頁裡：角色卡按「技能盤」展開）
// 有預定的格子時，離開前先問
async function skillLeave(W) {
  if (!SKUI.pending.length) return true;
  let i = 2;
  await W.suspend(async () => { i = await choose(`還有 ${SKUI.pending.length} 格預定中，要學嗎？`, ['確定學習', '不學了（取消預定）', '繼續點'], false); });
  const m = SKUI.who;
  if (i === 0 && m) { skillCommit(m); sfx('levelup'); return true; }
  if (i === 1) { SKUI.pending = []; return true; }
  return false;
}
// 第一次打開技能盤的教學（看過就不再出現；系統設定裡可以再看一次）
const SK_TUT = `<div class="sk-tut"><b>技能盤怎麼用</b><ol>
  <li>每升 1 級得到 <b>1 個技能點</b>。</li>
  <li>從中心往外點，只能點<b>跟學會的格子相連</b>的那一格。每條路第 4 格是技能、第 9 格是大技。</li>
  <li>點格子只是<b>預定</b>，按「確定學習」才真的學會；不滿意可以「全部取消」。</li>
  <li>鍵盤：↑←→ 沿著那個方向的路走，反方向往回；在中心按 ↓ 換格子。</li></ol>
  <button class="sk-tutok" data-sktut="1">知道了</button></div>`;
const SKILL_LINE = '點格子預定，按「確定學習」才會學會。右下角可以換帶上場的技能。';
const skillBoard = {
    sheet: (m, back) => {
      if (!treeOf(m)) return '<div class="pw-empty">這個人沒有技能盤。</div>';
      if (SKUI.who !== m) { SSUI.pick = null; SKUI.who = m; SKUI.pending = []; SKUI.sel = (treeOf(m).center || ['attack'])[0]; }
      const tr = treeOf(m), pos = treeLayout(tr), pts = skillPoints(m) - SKUI.pending.length;
      const lines = tr.nodes.filter(n => n.prev && n.prev !== 'root').map(n => {
        const [x1, y1] = pos[n.prev], [x2, y2] = pos[n.id], st = nodeState(m, n);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="sk-ln ${st}"/>`;
      });
      for (const n of tr.nodes) if (n.prev === 'root' && n.id !== 'core') { const [x, y] = pos[n.id], st = nodeState(m, n); lines.push(`<line x1="0" y1="0" x2="${x}" y2="${y}" class="sk-ln ${st}"/>`); }
      const [, c1, c2] = tr.center || ['attack', 'slash0', 'core'];
      lines.push(`<line x1="0" y1="0" x2="${pos[c1][0]}" y2="${pos[c1][1]}" class="sk-ln on"/>`, `<line x1="${pos[c1][0]}" y1="${pos[c1][1]}" x2="${pos[c2][0]}" y2="${pos[c2][1]}" class="sk-ln ${nodeState(m, nodeOf(tr, c2))}"/>`);
      // 相連的格子（鍵盤移動時優先走連線）：中心 普攻—強力斬—中心小點，普攻—三條路的第 1 格
      const nbs = {}, link = (a, b) => { (nbs[a] = nbs[a] || []).push(b); (nbs[b] = nbs[b] || []).push(a); };
      for (const n of tr.nodes) if (n.prev && n.id !== 'core') link(n.prev === 'root' ? 'attack' : n.prev, n.id);
      { const [c0, c1, c2] = tr.center || ['attack', 'slash0', 'core']; link(c0, c1); link(c1, c2); }
      const nodes = tr.nodes.map(n => {
        const [x, y] = pos[n.id], st = nodeState(m, n), r = NODE_R[n.type], sel = SKUI.sel === n.id;
        // 名字放哪邊：圖案裡有指定就照指定，沒有的話中心的放右邊、其他放下面
        const sh = tr.shapes && tr.shapes[n.path], side = (sh && sh.tx && sh.tx[n.i]) || (n.path === 'core' || n.path === 'a' ? 'r' : 'b');
        const nm = nodeName(n);
        const label = !(n.skill || n.passive || n.id === 'attack' || (n.craft && CRAFTS[n.craft].big)) ? ''
          : side === 'r' ? `<text x="${x + r + 7}" y="${y + 5}" class="sk-tx ${st}" style="text-anchor:start">${nm}</text>`
          : side === 'l' ? `<text x="${x - r - 7}" y="${y + 5}" class="sk-tx ${st}" style="text-anchor:end">${nm}</text>`
          : `<text x="${x}" y="${y + r + 14}" class="sk-tx ${st}">${nm}</text>`;
        return `<g class="sk-n ${st} ${n.type}${sel ? ' sel' : ''}" data-node="${n.id}" data-nb="${(nbs[n.id] || []).join(',')}"><circle cx="${x}" cy="${y}" r="${Math.max(16, r + 6)}" class="sk-hit"/>${st === 'can' ? `<circle cx="${x}" cy="${y}" r="${r + 5}" class="sk-can"/>` : ''}${st === 'on' || st === 'pend' ? `<circle cx="${x}" cy="${y}" r="${r + 4}" class="sk-glow"/>` : ''}<image href="assets/ui/sk/${NODE_FRAME[n.type]}-${st === 'pend' ? 'can' : st}.png" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" class="sk-fr"/>${icon(n, x, y, r, st)}${sel ? `<circle cx="${x}" cy="${y}" r="${r + 5}" class="sk-sel"/>` : ''}${st === 'on' && profPending(m, NODE_ICON(n)) ? `<circle cx="${x + r * 0.75}" cy="${y - r * 0.75}" r="5" class="sk-pdot"/>` : ''}</g>${label}`;
      });
      // 方向名稱、背後的線稿（這條路學越多格越亮）、裝飾星和裝飾線
      const learned = k => tr.nodes.filter(n => n.path === k && nodeState(m, n) === 'on').length;
      const dirs = [], art = [], deco = [];
      for (const [k, d] of Object.entries(tr.dirs)) {
        const sh = tr.shapes && tr.shapes[k];
        if (!sh) { const a = d.ang * Math.PI / 180, [x, y] = pos[k + '2']; dirs.push(`<text x="${Math.round(x - Math.sin(a) * 34)}" y="${Math.round(y + Math.cos(a) * 34) + 5}" class="sk-dir">${d.name}</text>`); continue; }
        const lit = learned(k) / tr.nodes.filter(n => n.path === k).length;
        dirs.push(`<text x="${sh.label[0]}" y="${sh.label[1]}" class="sk-dir">${d.name}</text>`);
        if (sh.img) art.push(`<image href="assets/ui/${sh.img}.png" x="${sh.rect[0]}" y="${sh.rect[1]}" width="${sh.rect[2]}" height="${sh.rect[3]}" preserveAspectRatio="none" class="sk-art" opacity="${(0.1 + lit * 0.35).toFixed(2)}"/>`);
        for (const [a, b] of sh.dl || []) {
          const P = q => typeof q === 'number' ? pos[k + q] : pos[k + q], on = typeof a === 'number' && nodeState(m, nodeOf(tr, k + a)) === 'on';
          const [x1, y1] = P(a), [x2, y2] = P(b); deco.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="sk-dl${on ? ' on' : ''}"/>`);
        }
        (sh.deco || []).forEach((_, i) => { const [x, y] = pos[k + 'd' + i]; deco.push(`<circle cx="${x}" cy="${y}" r="2.5" class="sk-ds"/>`); });
      }
      const stars = SK_STARS.map(([x, y, r, o, tw, dl]) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r}" fill="#fff" opacity="${o.toFixed(2)}"${tw ? ` class="sk-tw${tw}" style="animation-delay:-${dl}s"` : ''}/>`).join('');
      // 右邊：選到的格子、點數、技能欄
      const n = SKUI.sel && nodeOf(tr, SKUI.sel), st = n && nodeState(m, n);
      const info = n ? `${NODE_ICON(n) ? `<img class="sk-bigic" src="assets/ui/sk/${NODE_ICON(n)}.png" alt="">` : ''}<b class="sk-name">${nodeName(n)}</b> <small class="sk-kind">${NODE_KIND[n.type]}</small>${tr.dirs[n.path] ? `<p class="sk-path"><b>${tr.dirs[n.path].name}</b>這條路：${tr.dirs[n.path].desc}</p>` : ''}<p class="sk-desc">${nodeDesc(n)}</p>${n.skill ? skillSpec(n.skill, m) : ''}${n.stat && st !== 'on' && nodeGain(m, n) ? `<p class="sk-gain">點了之後：${nodeGain(m, n)}</p>` : ''}<p class="sk-st ${st}">${{ on: '已學會', pend: '預定中（再點一次取消）', can: pts > 0 ? '可以點（點一下預定）' : '點數不夠', off: offWhy(m, tr, n) }[st]}</p>${st === 'on' && PROF[NODE_ICON(n)] ? profHtml(m, NODE_ICON(n)) : ''}`
        : '<p class="sk-desc">點星星看說明。</p>';
      const sl = slotsOf(m), chip = (id, kind) => { const on = sl[kind].includes(id), nm = kind === 'passive' ? PASSIVES[id].name : SKILLS[id].name; return `<button class="sk-slot${on ? ' on' : ''}" data-slot="${id}">${nm}</button>`; };
      const act = learnedSkills(m), pas = learnedPassives(m);
      return `<div class="sk-wrap"><div class="sk-board"><svg class="sk-sky" viewBox="-345 -268 690 518" preserveAspectRatio="xMidYMid meet">${SK_NEBULA}${stars}</svg><svg viewBox="-345 -268 690 518" preserveAspectRatio="xMidYMid meet">${art.join('')}${deco.join('')}${lines.join('')}${nodes.join('')}${dirs.join('')}</svg></div>
        <div class="sk-side">${back || ''}<div class="sk-pts">${tr.emblem ? `<img class="sk-emb" src="assets/ui/sk/${tr.emblem}.png" alt="">` : ''}<span class="sk-job">${tr.name}</span>技能點 <b>${pts}</b>${SKUI.pending.length ? `　<small>（預定 ${SKUI.pending.length}）</small>` : ''}</div>
          ${S.flags.skTut ? `<div class="sk-info">${info}</div>` : SK_TUT}
          <div class="sk-btns"><button class="sk-ok" data-skok="1" ${SKUI.pending.length ? '' : 'disabled'}>確定學習<kbd class="kb-only">C</kbd></button><button class="sk-cancel" data-skcancel="1" ${SKUI.pending.length ? '' : 'disabled'}>全部取消</button></div>
          <div class="sk-slots">${slotUI(m)}</div></div></div>`;
    },
    after: (m, W) => {
      const box = $('pw-sheet'); if (!treeOf(m)) return;
      // 鍵盤游標移到格子上：右邊顯示那一格的說明（不會學）
      box.querySelectorAll('[data-node]').forEach(g => g.addEventListener('kfocus', () => { if (SKUI.sel !== g.dataset.node) { SKUI.sel = g.dataset.node; W.refresh(); } }));
      box.querySelectorAll('[data-node]').forEach(g => g.onclick = e => {
        e.stopPropagation();
        const id = g.dataset.node, n = nodeOf(treeOf(m), id), st = nodeState(m, n);
        SKUI.sel = id;
        if (st === 'can' && skillPoints(m) - SKUI.pending.length > 0) { SKUI.pending.push(id); sfx('ok'); }
        else if (st === 'pend') {
          // 取消這格：後面接著它的預定也一起取消
          const drop = new Set([id]); let more = true;
          while (more) { more = false; for (const p of SKUI.pending) { const pn = nodeOf(treeOf(m), p); if (!drop.has(p) && drop.has(pn.prev)) { drop.add(p); more = true; } } }
          SKUI.pending = SKUI.pending.filter(p => !drop.has(p)); sfx('back');
        } else sfx('cursor');
        W.refresh();
      });
      box.querySelectorAll('[data-pp]').forEach(b => b.onclick = e => { e.stopPropagation(); const [, id, c] = b.dataset.pp.split(':'); if (profPick(m, id, +c)) { sfx('levelup'); W.say(`${profName(id)}的熟練度升級了！`); } W.refresh(); });
      const ok = box.querySelector('[data-skok]'); if (ok) ok.onclick = e => { e.stopPropagation(); if (!SKUI.pending.length) return; skillCommit(m); sfx('levelup'); W.say('學會了！'); W.refresh(); };
      const tut = box.querySelector('[data-sktut]'); if (tut) tut.onclick = e => { e.stopPropagation(); S.flags.skTut = true; sfx('ok'); W.refresh(); };
      const cc = box.querySelector('[data-skcancel]'); if (cc) cc.onclick = e => { e.stopPropagation(); SKUI.pending = []; sfx('back'); W.refresh(); };
      slotBind(m, W, box);
    },
};

// ---------- 技能盤的方向鍵：照「路」走 ----------
// 中心：↑←→ 進那個方向的路（照路的角度判斷），↓ 在中心三格輪流；在路上：同方向往前、反方向往回（第 1 格再往回＝普攻）
// 沒有意義的 →（往上那條路、右邊的路走到底）＝到右邊的說明欄；往上那條路走到底再按 ↑＝分頁；右邊說明欄最左邊按 ←＝回到選到的格子
(window.KN_RULES = window.KN_RULES || []).push((cur, dx, dy, box) => {
  const board = box.querySelector('.sk-board'), m = SKUI.who, tr = m && treeOf(m); if (!board || !tr) return;
  const node = id => board.querySelector(`[data-node="${id}"]`), center = tr.center || ['attack', 'slash0', 'core'];
  const side = box.querySelector('.sk-side'), tab = box.querySelector('.pw-tab.on');
  const sideFirst = () => side && (side.querySelector('[data-pp]') || side.querySelector('[data-skok]:not([disabled])') || side.querySelector('[data-sslot], [data-spick]') || side.querySelector('button'));
  if (cur.dataset.tab != null) return dy > 0 ? node(center[0]) : undefined;
  if (side && side.contains(cur)) {
    if (dy) {   // 上下：只在說明欄裡走，沒有了就停（往上＝分頁）
      const r = cur.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      let best = null, bs = 1e9;
      for (const e of knList(side)) { const q = e.getBoundingClientRect(), vy = (q.y + q.height / 2 - cy) * dy; if (vy <= 4) continue; const sc = vy + Math.abs(q.x + q.width / 2 - cx) * 0.5; if (sc < bs) { bs = sc; best = e; } }
      return best || (dy < 0 ? tab : null);
    }
    if (dx > 0) return;
    const r = cur.getBoundingClientRect();
    const left = knList(side).some(e => { const q = e.getBoundingClientRect(); return q.right <= r.left + 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 4; });
    return left ? undefined : (node(SKUI.sel) || node(center[0]));
  }
  if (!cur.dataset.node) return;
  const dirOf = k => { const a = tr.dirs[k].ang * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; };
  const n = nodeOf(tr, cur.dataset.node); if (!n) return null;
  if (center.includes(n.id)) {
    const k = Object.keys(tr.dirs).find(k => { const [x, y] = dirOf(k); return x * dx + y * dy > 0.6; });
    if (k) return node(k + '1');
    if (dy > 0) return node(center[(center.indexOf(n.id) + 1) % center.length]);
    return null;
  }
  const [fx, fy] = dirOf(n.path), dot = fx * dx + fy * dy;
  if (dot > 0.6) return n.i < 9 ? node(n.path + (n.i + 1)) : (dx > 0 ? sideFirst() : dy < 0 ? tab : null);
  if (dot < -0.6) return n.i > 1 ? node(n.path + (n.i - 1)) : node(center[0]);
  return dx > 0 ? sideFirst() : null;
});

// ---------- 攜帶技能欄（技能盤右邊、角色卡都用這個） ----------
// 格子：主動 3＋被動 1。點清單裡的技能＝放進空格；欄位滿了＝先選要換掉哪一格；點格子裡的技能＝拿下來
const SSUI = { pick: null };   // 'active:thunder'：欄位滿了，等你選要換掉哪一格
const skIcon = id => `<img class="ss-ic" src="assets/ui/sk/${id}.png" alt="" onerror="this.style.visibility='hidden'">`;
function skBrief(m, id) {
  if (PASSIVES[id]) return '被動';
  const k = { id, ...SKILLS[id] }, c = skillCd(m, k);
  return `MP ${skillMp(m, k)}${c ? `・冷卻 ${c}` : k.exhaust ? '・用完休息' : ''}`;
}
const skName = id => PASSIVES[id] ? PASSIVES[id].name : SKILLS[id].name;
const skFull = (m, id) => PASSIVES[id] ? PASSIVES[id].desc : `${SKILLS[id].desc}（${skBrief(m, id)}${PROF[id] ? `；熟練度 Lv${profLv(m, id)}` : ''}）`;
function slotUI(m) {
  if (!treeOf(m)) return '';
  const sl = slotsOf(m), learned = { active: learnedSkills(m), passive: learnedPassives(m) };
  const row = kind => Array.from({ length: SLOT_MAX[kind] }, (_, i) => {
    const id = sl[kind][i], swap = SSUI.pick && SSUI.pick.startsWith(kind + ':');
    if (!id) return `<button class="ss-slot empty${swap ? ' swap' : ''}" data-sslot="${kind}:${i}"><i class="ss-empty">空</i><small>${kind === 'active' ? '主動' : '被動'}</small></button>`;
    return `<button class="ss-slot${swap ? ' swap' : ''}" data-sslot="${kind}:${i}" data-sid="${id}" title="${skFull(m, id)}">${skIcon(id)}<b>${skName(id)}</b><small>${skBrief(m, id)}</small>${profPending(m, id) ? '<i class="pw-dot"></i>' : ''}</button>`;
  }).join('');
  const rest = kind => learned[kind].filter(id => !sl[kind].includes(id)).map(id => `<button class="ss-pick${SSUI.pick === kind + ':' + id ? ' on' : ''}" data-spick="${kind}:${id}" data-sid="${id}" title="${skFull(m, id)}">${skIcon(id)}<span>${skName(id)}</span><small>${skBrief(m, id)}</small></button>`).join('');
  const others = rest('active') + rest('passive');
  return `<div class="ss">
    <div class="ss-h">主動技能 <small>${sl.active.length}/${SLOT_MAX.active}</small><span class="ss-h2">被動 <small>${sl.passive.length}/${SLOT_MAX.passive}</small></span></div>
    <div class="ss-row">${row('active')}<span class="ss-gap"></span>${row('passive')}</div>
    <div class="ss-h">還沒帶上的 <small>${SSUI.pick ? '選一格要換掉的技能' : '點一下放進技能欄；點格子裡的拿下來'}</small></div>
    <div class="ss-list">${others || '<small class="ss-none">學會的技能都帶上了</small>'}</div>
    <p class="ss-det">${SSUI.pick ? '欄位滿了：選一格要換掉的（Esc 取消）' : '移到技能上看說明'}</p></div>`;
}
function slotBind(m, W, box) {
  const det = box.querySelector('.ss-det');
  box.querySelectorAll('[data-sid]').forEach(b => { const show = () => { if (det) det.innerHTML = `<b>${skName(b.dataset.sid)}</b>：${skFull(m, b.dataset.sid)}`; }; b.addEventListener('mouseenter', show); b.addEventListener('kfocus', show); });
  const sl = () => slotsOf(m), off = () => (m.slotOff = m.slotOff || []);
  const put = (kind, id, i) => { const a = sl()[kind]; const old = a[i]; if (old) off().push(old); a[i] = id; m.slotOff = off().filter(x => x !== id); sl()[kind] = a.filter(Boolean); };
  box.querySelectorAll('[data-spick]').forEach(b => b.onclick = e => {
    e.stopPropagation(); const [kind, id] = b.dataset.spick.split(':');
    if (sl()[kind].length < SLOT_MAX[kind]) { put(kind, id, sl()[kind].length); SSUI.pick = null; sfx('ok'); W.say(`${skName(id)}放進技能欄了。`); }
    else { SSUI.pick = SSUI.pick === b.dataset.spick ? null : b.dataset.spick; sfx('cursor'); W.say(SSUI.pick ? `技能欄滿了：選一格要換成${skName(id)}的。` : '取消了。'); }
    W.refresh();
  });
  box.querySelectorAll('[data-sslot]').forEach(b => b.onclick = e => {
    e.stopPropagation(); const [kind, i] = b.dataset.sslot.split(':'), id = b.dataset.sid;
    if (SSUI.pick && SSUI.pick.startsWith(kind + ':')) { const nid = SSUI.pick.split(':')[1]; put(kind, nid, +i); SSUI.pick = null; sfx('equip'); W.say(`換成${skName(nid)}了。`); }
    else if (id) { sl()[kind] = sl()[kind].filter(x => x !== id); off().push(id); sfx('back'); W.say(`${skName(id)}拿下來了。`); }
    else return;
    W.refresh();
  });
}
