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
};

// 一條路：9 格的直線（第 4 格中段技能、第 7 格中型點、第 9 格大技）
function treePath(dir, list) {
  return list.map((n, i) => ({ id: `${dir}${i + 1}`, path: dir, i: i + 1, prev: i ? `${dir}${i}` : 'root', ...n }));
}
const TREES = {
  swordsman: {
    name: '劍士', nodes: [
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
    // 三個方向（角度，0 = 右）：攻擊往上、防守左下、技巧右下
    dirs: { a: { ang: -90, name: '攻擊' }, d: { ang: 150, name: '防守' }, t: { ang: 30, name: '技巧' } },
  },
};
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
  const pos = { attack: [0, 0], slash0: [0, 40], core: [0, 70] };
  for (const n of tr.nodes) if (tr.dirs[n.path]) {
    const a = tr.dirs[n.path].ang * Math.PI / 180, r = 52 + (n.i - 1) * 24;
    pos[n.id] = [Math.round(Math.cos(a) * r * 1.3), Math.round(Math.sin(a) * r * 0.85)];   // 橫向拉寬，比較適合手機橫放
  }
  return pos;
}
// 星星背景（固定的亂數）
const SK_STARS = (() => { let x = 7; const r = () => (x = (x * 9301 + 49297) % 233280) / 233280; return Array.from({ length: 70 }, () => [r() * 690 - 345, r() * 470 - 240, r() < 0.15 ? 1.4 : 0.7, 0.3 + r() * 0.5]); })();
function nodeState(m, n) {
  if (n.free || (m.tree || []).includes(n.id)) return 'on';
  if (SKUI.pending.includes(n.id)) return 'pend';
  return canLearn(m, n, SKUI.pending) ? 'can' : 'off';
}
const NODE_R = { start: 12, stat: 5, mid: 8, skill: 11, passive: 11, big: 15 };
const NODE_KIND = { start: '起點', stat: '小點', mid: '中型點', skill: '主動技', passive: '被動技', big: '大技' };
function nodeDesc(n) {
  if (n.id === 'attack') return '普通攻擊。一開始就會。';
  if (n.skill) { const k = SKILLS[n.skill]; return `${k.desc}（MP ${k.mp}）`; }
  if (n.passive) return PASSIVES[n.passive].desc;
  return Object.entries(n.stat).map(([k, v]) => treeStatText(k, v)).join('、');
}
function skillCommit(m) { m.tree = [...(m.tree || []), ...SKUI.pending]; SKUI.pending = []; slotsOf(m); }

function jTabSkill() {
  const heroes = S.party.filter(m => treeOf(m));
  const who = c => heroes[c] || heroes[0];
  return {
    name: '技能', sub: '技能盤', line: '點格子預定，按「確定學習」才會學會。學會的技能點一下可以放上／拿下技能欄。',
    chips: heroes.map(heroName),
    leave: async W => {
      if (!SKUI.pending.length) return true;
      let i = 2;
      await W.suspend(async () => { i = await choose(`還有 ${SKUI.pending.length} 格預定中，要學嗎？`, ['確定學習', '不學了（取消預定）', '繼續點'], false); });
      const m = SKUI.who;
      if (i === 0 && m) { skillCommit(m); sfx('levelup'); return true; }
      if (i === 1) { SKUI.pending = []; return true; }
      return false;
    },
    sheet: c => {
      const m = who(c); if (!m) return '<div class="pw-empty">沒有人有技能盤。</div>';
      if (SKUI.who !== m) { SKUI.who = m; SKUI.pending = []; SKUI.sel = null; }
      const tr = treeOf(m), pos = treeLayout(tr), pts = skillPoints(m) - SKUI.pending.length;
      const lines = tr.nodes.filter(n => n.prev && n.prev !== 'root').map(n => {
        const [x1, y1] = pos[n.prev], [x2, y2] = pos[n.id], st = nodeState(m, n);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="sk-ln ${st}"/>`;
      });
      for (const n of tr.nodes) if (n.prev === 'root' && n.id !== 'core') { const [x, y] = pos[n.id], st = nodeState(m, n); lines.push(`<line x1="0" y1="0" x2="${x}" y2="${y}" class="sk-ln ${st}"/>`); }
      lines.push(`<line x1="0" y1="0" x2="${pos.slash0[0]}" y2="${pos.slash0[1]}" class="sk-ln on"/>`, `<line x1="${pos.slash0[0]}" y1="${pos.slash0[1]}" x2="${pos.core[0]}" y2="${pos.core[1]}" class="sk-ln ${nodeState(m, nodeOf(tr, 'core'))}"/>`);
      const nodes = tr.nodes.map(n => {
        const [x, y] = pos[n.id], st = nodeState(m, n), r = NODE_R[n.type], sel = SKUI.sel === n.id;
        const side = n.path === 'a' || n.id === 'attack' || n.id === 'slash0';   // 直的那條路：名字放右邊，不壓到線
        const label = n.skill || n.passive || n.id === 'attack' ? (side ? `<text x="${x + r + 7}" y="${y + 5}" class="sk-tx ${st}" style="text-anchor:start">${nodeName(n)}</text>` : `<text x="${x}" y="${y + r + 14}" class="sk-tx ${st}">${nodeName(n)}</text>`) : '';
        return `<g class="sk-n ${st} ${n.type}${sel ? ' sel' : ''}" data-node="${n.id}"><circle cx="${x}" cy="${y}" r="${r + 7}" class="sk-hit"/>${st === 'on' || st === 'pend' ? `<circle cx="${x}" cy="${y}" r="${r + 4}" class="sk-glow"/>` : ''}<circle cx="${x}" cy="${y}" r="${r}" class="sk-c"/>${sel ? `<circle cx="${x}" cy="${y}" r="${r + 5}" class="sk-sel"/>` : ''}</g>${label}`;
      });
      // 方向名稱：放在每條路第 2 格旁邊（往上或往右偏），不會壓到大技的名字
      const dirs = Object.entries(tr.dirs).map(([k, d]) => {
        const a = d.ang * Math.PI / 180, [x, y] = pos[k + '2'];
        let px = -Math.sin(a), py = Math.cos(a); if (py > 0.01 || (Math.abs(py) < 0.01 && px < 0)) { px = -px; py = -py; }
        return `<text x="${Math.round(x + px * 34)}" y="${Math.round(y + py * 34) + 5}" class="sk-dir">${d.name}</text>`;
      });
      const stars = SK_STARS.map(([x, y, r, o]) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r}" fill="#fff" opacity="${o.toFixed(2)}"/>`).join('');
      // 右邊：選到的格子、點數、技能欄
      const n = SKUI.sel && nodeOf(tr, SKUI.sel), st = n && nodeState(m, n);
      const info = n ? `<b class="sk-name">${nodeName(n)}</b> <small class="sk-kind">${NODE_KIND[n.type]}</small><p class="sk-desc">${nodeDesc(n)}</p><p class="sk-st ${st}">${{ on: '已學會', pend: '預定中（再點一次取消）', can: pts > 0 ? '可以點（點一下預定）' : '點數不夠', off: '還不能點：要先點前一格' }[st]}</p>`
        : '<p class="sk-desc">點星星看說明。</p>';
      const sl = slotsOf(m), chip = (id, kind) => { const on = sl[kind].includes(id), nm = kind === 'passive' ? PASSIVES[id].name : SKILLS[id].name; return `<button class="sk-slot${on ? ' on' : ''}" data-slot="${id}">${nm}</button>`; };
      const act = learnedSkills(m), pas = learnedPassives(m);
      return `<div class="sk-wrap"><div class="sk-board"><svg viewBox="-345 -240 690 470" preserveAspectRatio="xMidYMid meet">${stars}${lines.join('')}${nodes.join('')}${dirs.join('')}</svg></div>
        <div class="sk-side"><div class="sk-pts">技能點 <b>${pts}</b>${SKUI.pending.length ? `　<small>（預定 ${SKUI.pending.length}）</small>` : ''}</div>
          <div class="sk-info">${info}</div>
          <div class="sk-btns"><button class="sk-ok" data-skok="1" ${SKUI.pending.length ? '' : 'disabled'}>確定學習</button><button class="sk-cancel" data-skcancel="1" ${SKUI.pending.length ? '' : 'disabled'}>全部取消</button></div>
          <div class="sk-slots"><div>主動技能欄 ${sl.active.length}/${SLOT_MAX.active}</div>${act.map(id => chip(id, 'active')).join('') || '<small>還沒有</small>'}
            <div>被動技能欄 ${sl.passive.length}/${SLOT_MAX.passive}</div>${pas.map(id => chip(id, 'passive')).join('') || '<small>還沒有</small>'}</div></div></div>`;
    },
    after: (c, W) => {
      const m = who(c), box = $('pw-sheet'); if (!m) return;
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
      const ok = box.querySelector('[data-skok]'); if (ok) ok.onclick = e => { e.stopPropagation(); if (!SKUI.pending.length) return; skillCommit(m); sfx('levelup'); W.say('學會了！'); W.refresh(); };
      const cc = box.querySelector('[data-skcancel]'); if (cc) cc.onclick = e => { e.stopPropagation(); SKUI.pending = []; sfx('back'); W.refresh(); };
      box.querySelectorAll('[data-slot]').forEach(b => b.onclick = e => { e.stopPropagation(); if (toggleSlot(m, b.dataset.slot)) sfx('ok'); else { sfx('back'); W.say('技能欄滿了，先拿下一個。'); } W.refresh(); });
    },
  };
}
