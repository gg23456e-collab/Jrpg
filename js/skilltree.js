// ============================================================
// 技能盤（星座）：每個職業一張盤，從中心往外點，只能點相連的格子
// 格子：start（一開始就有）、stat（小點）、mid（中型點）、skill（主動技）、passive（被動技）、big（大技）
// m.tree = [學會的格子 id]；技能點 = 等級 − 1 − 花掉的點數
// 技能欄：同時最多帶 主動 3＋被動 1（不看等級，只有上限）；m.slots = { active: [], passive: [] }
// ============================================================
const SLOT_MAX = { active: 3, passive: 1 };
const TSTAT_NAME = { hp: 'HP', mp: 'MP', atk: '物攻', matk: '魔攻', def: '物防', mdef: '魔防', spd: '速度', crit: '爆擊率', critDmg: '爆擊傷害', dr: '受到的傷害' };
const treeStatText = (k, v) => k === 'crit' || k === 'critDmg' ? `${TSTAT_NAME[k]} +${Math.round(v * 100)}%` : k === 'dr' ? `${TSTAT_NAME[k]} −${Math.round(v * 100)}%` : `${TSTAT_NAME[k]} +${v}`;

const PASSIVES = {
  lastStand: { name: '背水一戰', desc: 'HP 低於 30% 時，物攻 +30%' },
  insight: { name: '看破', desc: '被攻擊時，有 15% 機率自動反擊（物攻 ×0.8）' },
  weakPoint: { name: '弱點專精', desc: '打到弱點時，傷害再 +20%' },
  exploit: { name: '趁虛而入', desc: '敵人身上有異常狀態時，魔法打牠傷害 +20%' },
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
    dirs: { a: { ang: -90, name: '攻擊' }, d: { ang: 150, name: '防守' }, t: { ang: 30, name: '技巧' } },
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
  name: '魔法師', emblem: 'e1', center: ['attack', 'fire0', 'core'],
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
  dirs: { p: { ang: -90, name: '破壞' }, w: { ang: 150, name: '殲滅' }, c: { ang: 30, name: '控制' } },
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
// 普攻的熟練度：每個職業的普攻不一樣（魔法師＝法杖）
const atkProf = m => { const tr = treeOf(m), n = tr && nodeOf(tr, 'attack'); return (n && n.prof) || 'attack'; };
const treeOf = m => HEROES[m.id].tree && TREES[HEROES[m.id].tree];
const nodeOf = (tr, id) => tr.nodes.find(n => n.id === id);
const nodeName = n => n.name || (n.skill ? SKILLS[n.skill].name : n.passive ? PASSIVES[n.passive].name : Object.entries(n.stat).map(([k, v]) => treeStatText(k, v)).join('、'));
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
const NODE_R = { start: 20, stat: 9, mid: 15, skill: 20, passive: 20, big: 25 };
// GPT 畫的外框（小點／中型點／技能／大技 × 鎖住／可以點／學會）和圖示
const NODE_FRAME = { stat: 'fs', mid: 'fm', skill: 'fk', passive: 'fk', start: 'fk', big: 'fb' };
const NODE_ICON = n => n.icon || (n.id === 'attack' ? 'attack' : n.skill || n.passive || Object.keys(n.stat || {})[0]);
const ICON_K = { stat: 0.52, mid: 0.5, skill: 0.62, passive: 0.62, start: 0.62, big: 0.6 };
const NODE_KIND = { start: '起點', stat: '小點', mid: '中型點', skill: '主動技', passive: '被動技', big: '大技' };
function icon(n, x, y, r, st) {
  const id = NODE_ICON(n); if (!id) return '';
  const k = r * 2 * ICON_K[n.type];
  return `<image href="assets/ui/sk/${id}.png" x="${(x - k / 2).toFixed(1)}" y="${(y - k / 2).toFixed(1)}" width="${k.toFixed(1)}" height="${k.toFixed(1)}" class="sk-ic ${st}"/>`;
}
// 冷卻：技能可以有 cd（用完要等幾回合）；現在的招都沒有冷卻，斷鋼斬是用完下回合休息
// 實際的冷卻（熟練度可以減）
const skillCd = (m, s) => Math.max(0, (s.cd || 0) - (m && s.id ? pm(m, s.id, 'cdCut') : 0));
const skillCdText = (k, m) => { const c = m ? skillCd(m, k) : k.cd; return c ? `冷卻 ${c} 回合${c < k.cd ? `（原本 ${k.cd}）` : ''}` : k.exhaust ? '冷卻：用完下回合休息' : '冷卻：無'; };
function nodeDesc(n) {
  if (n.id === 'attack') return '普通攻擊。一開始就會。';
  if (n.skill) { const k = SKILLS[n.skill], m = SKUI.who, mp = m ? skillMp(m, { id: n.skill, ...k }) : k.mp; return `${k.desc}（MP ${mp}${mp < k.mp ? `，原本 ${k.mp}` : ''}；${skillCdText({ id: n.skill, ...k }, m)}）`; }
  if (n.passive) return PASSIVES[n.passive].desc;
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
const SKILL_LINE = '點格子預定，按「確定學習」才會學會。學會的技能點一下可以放上／拿下技能欄。';
const skillBoard = {
    sheet: (m, back) => {
      if (!treeOf(m)) return '<div class="pw-empty">這個人沒有技能盤。</div>';
      if (SKUI.who !== m) { SKUI.who = m; SKUI.pending = []; SKUI.sel = null; }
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
        const label = !(n.skill || n.passive || n.id === 'attack') ? ''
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
        const lit = learned(k) / 9;
        dirs.push(`<text x="${sh.label[0]}" y="${sh.label[1]}" class="sk-dir">${d.name}</text>`);
        art.push(`<image href="assets/ui/${sh.img}.png" x="${sh.rect[0]}" y="${sh.rect[1]}" width="${sh.rect[2]}" height="${sh.rect[3]}" preserveAspectRatio="none" class="sk-art" opacity="${(0.1 + lit * 0.35).toFixed(2)}"/>`);
        for (const [a, b] of sh.dl || []) {
          const P = q => typeof q === 'number' ? pos[k + q] : pos[k + q], on = typeof a === 'number' && nodeState(m, nodeOf(tr, k + a)) === 'on';
          const [x1, y1] = P(a), [x2, y2] = P(b); deco.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="sk-dl${on ? ' on' : ''}"/>`);
        }
        (sh.deco || []).forEach((_, i) => { const [x, y] = pos[k + 'd' + i]; deco.push(`<circle cx="${x}" cy="${y}" r="2.5" class="sk-ds"/>`); });
      }
      const stars = SK_STARS.map(([x, y, r, o, tw, dl]) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r}" fill="#fff" opacity="${o.toFixed(2)}"${tw ? ` class="sk-tw${tw}" style="animation-delay:-${dl}s"` : ''}/>`).join('');
      // 右邊：選到的格子、點數、技能欄
      const n = SKUI.sel && nodeOf(tr, SKUI.sel), st = n && nodeState(m, n);
      const info = n ? `${NODE_ICON(n) ? `<img class="sk-bigic" src="assets/ui/sk/${NODE_ICON(n)}.png" alt="">` : ''}<b class="sk-name">${nodeName(n)}</b> <small class="sk-kind">${NODE_KIND[n.type]}</small><p class="sk-desc">${nodeDesc(n)}</p><p class="sk-st ${st}">${{ on: '已學會', pend: '預定中（再點一次取消）', can: pts > 0 ? '可以點（點一下預定）' : '點數不夠', off: offWhy(m, tr, n) }[st]}</p>${st === 'on' && PROF[NODE_ICON(n)] ? profHtml(m, NODE_ICON(n)) : ''}`
        : '<p class="sk-desc">點星星看說明。</p>';
      const sl = slotsOf(m), chip = (id, kind) => { const on = sl[kind].includes(id), nm = kind === 'passive' ? PASSIVES[id].name : SKILLS[id].name; return `<button class="sk-slot${on ? ' on' : ''}" data-slot="${id}">${nm}</button>`; };
      const act = learnedSkills(m), pas = learnedPassives(m);
      return `<div class="sk-wrap"><div class="sk-board"><svg class="sk-sky" viewBox="-345 -268 690 518" preserveAspectRatio="xMidYMid meet">${SK_NEBULA}${stars}</svg><svg viewBox="-345 -268 690 518" preserveAspectRatio="xMidYMid meet">${art.join('')}${deco.join('')}${lines.join('')}${nodes.join('')}${dirs.join('')}</svg></div>
        <div class="sk-side">${back || ''}<div class="sk-pts">${tr.emblem ? `<img class="sk-emb" src="assets/ui/sk/${tr.emblem}.png" alt="">` : ''}<span class="sk-job">${tr.name}</span>技能點 <b>${pts}</b>${SKUI.pending.length ? `　<small>（預定 ${SKUI.pending.length}）</small>` : ''}</div>
          <div class="sk-info">${info}</div>
          <div class="sk-btns"><button class="sk-ok" data-skok="1" ${SKUI.pending.length ? '' : 'disabled'}>確定學習<kbd class="kb-only">C</kbd></button><button class="sk-cancel" data-skcancel="1" ${SKUI.pending.length ? '' : 'disabled'}>全部取消</button></div>
          <div class="sk-slots"><div>主動技能欄 ${sl.active.length}/${SLOT_MAX.active}</div>${act.map(id => chip(id, 'active')).join('') || '<small>還沒有</small>'}
            <div>被動技能欄 ${sl.passive.length}/${SLOT_MAX.passive}</div>${pas.map(id => chip(id, 'passive')).join('') || '<small>還沒有</small>'}</div></div></div>`;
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
      const cc = box.querySelector('[data-skcancel]'); if (cc) cc.onclick = e => { e.stopPropagation(); SKUI.pending = []; sfx('back'); W.refresh(); };
      box.querySelectorAll('[data-slot]').forEach(b => b.onclick = e => { e.stopPropagation(); if (toggleSlot(m, b.dataset.slot)) sfx('ok'); else { sfx('back'); W.say('技能欄滿了，先拿下一個。'); } W.refresh(); });
    },
};
