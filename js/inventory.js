// ============================================================
// 背包、掉落、裝備、商店、倉庫
// 背包是一個陣列，每一格是 { id, n, q（素材品質 1～4）, g（品級）, aff（附加屬性）, lock }
// ============================================================

// ---------- 小工具 ----------
// 固定種子的亂數：同一天、同一家店，收購清單一定一樣
function srand(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hashStr(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function shuffled(arr, r) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function rollQuality() { let x = Math.random(); for (let i = 0; i < 4; i++) if ((x -= QUALITY_ROLL[i]) < 0) return i + 1; return 1; }
function rollDropGrade() { let x = Math.random(); for (const [g, p] of DROP_GRADE_ROLL) if ((x -= p) < 0) return g; return 0; }
const typeOf = s => ITEMS[s.id].type;

// ---------- 建立物品 ----------
function rollAffixes(g) {
  const keys = Object.keys(AFFIXES), out = [];
  while (out.length < AFFIX_COUNT[g]) {
    const k = pick(keys); if (out.some(a => a.k === k)) continue;
    const v = AFFIXES[k] * AFFIX_SCALE[g];
    out.push({ k, v: k === 'crit' ? Math.round(v * 100) / 100 : Math.round(v) });
  }
  return out;
}
function makeStack(id, n = 1, opt = {}) {
  const d = ITEMS[id];
  if (d.type === 'equip') { const g = opt.g ?? 1; return { id, n: 1, g, aff: opt.aff || rollAffixes(g) }; }
  const s = { id, n };
  if (d.type === 'mat') s.q = opt.q ?? rollQuality();
  if (d.type === 'use' || d.type === 'scroll') s.g = opt.g ?? 1;
  return s;
}

// ---------- 名稱與說明 ----------
// 道具圖示（還沒有圖的就留一個空格，讓名字對齊）
function iconHtml(s) {
  const ic = ICON_OF[s.id];
  if (!ic || !ICON_READY.includes(ic[0])) return '<i class="ico"></i>';
  // 發光：上等 ★★★ 金色、極上 ★★★★ 粉紫色加閃光；精良以上的裝備、道具用品級的顏色
  let cls = s.g === 0 ? ' broken' : '', glow = '';
  if (s.q >= 3) cls += ' glow q' + s.q;
  else if ((s.g ?? 1) >= 2) { cls += ' glow'; glow = `;--glow:${GRADES[s.g].col}`; }
  return `<i class="ico${cls}" style="background-image:url(assets/icons/icons-${ic[0]}.png?${VERSION});--i:${ic[1]}${glow}"></i>`;
}
const stars = q => q ? '★'.repeat(q) : '';
function itemName(s) {
  const d = ITEMS[s.id];
  const pre = (d.type === 'equip' || d.type === 'use' || d.type === 'scroll') && s.g !== 1 && s.g != null ? `［${GRADES[s.g].name}］` : '';
  return pre + d.name + (s.q ? ' ' + stars(s.q) : '');
}
function itemLabel(s) {
  const col = s.g != null && s.g !== 1 ? GRADES[s.g].col : s.q >= 3 ? '#ffd75a' : '';
  const st = s.q ? `<span class="star q${s.q}">${stars(s.q)}</span>` : '';
  const d = ITEMS[s.id], pre = (d.type === 'equip' || d.type === 'use' || d.type === 'scroll') && s.g !== 1 && s.g != null ? `［${GRADES[s.g].name}］` : '';
  return `${iconHtml(s)}<span${col ? ` style="color:${col}"` : ''}>${pre}${d.rare ? '⭐' : ''}${d.name}</span>${st ? ' ' + st : ''}${s.lock ? ' 🔒' : ''}`;
}
function statText(st) {
  return Object.entries(st).filter(([, v]) => v).map(([k, v]) => `${STAT_NAME[k]} ${v > 0 ? '+' : ''}${k === 'crit' ? Math.round(v * 100) + '%' : v}`).join('　');
}
function equipStats(e) {
  const d = ITEMS[e.id], gm = GRADES[e.g].stat, st = {};
  for (const k in d.stats) {
    const v = d.stats[k];
    st[k] = v < 0 ? v : k === 'crit' ? Math.round(v * gm * 100) / 100 : Math.max(1, Math.round(v * gm));   // 負的數值（例如鎖子甲的速度 −1）不隨品級變
  }
  for (const a of e.aff || []) st[a.k] = Math.round(((st[a.k] || 0) + a.v) * 100) / 100;
  return st;
}
function itemDesc(s) {
  const d = ITEMS[s.id];
  if (d.type === 'equip') {
    const parts = [`${SLOTS[d.slot] || '飾品'}　${statText(equipStats(s))}`];
    if (s.aff && s.aff.length) parts.push(`附加：${statText(Object.fromEntries(s.aff.map(a => [a.k, a.v])))}`);
    if (s.g === 0) parts.push('破損：數值只有一半，可以找葛倫修理');
    return parts.join('　');
  }
  let t = d.desc || '';
  if (d.cat && d.type !== 'use') t = `【${d.cat}】` + t;
  if (s.q) t += `　品質：${QUALITY[s.q].name}`;
  if (s.g != null && s.g > 1) t += `　（效果 ×${GRADES[s.g].stat}）`;
  return t;
}

// ---------- 背包：放入、取出 ----------
const bagCap = () => S.bagCap || BAG_START;
const usedSlots = (bag = S.bag) => bag.filter(s => typeOf(s) !== 'key').length;
const sameStack = (a, b) => a.id === b.id && (a.q || 0) === (b.q || 0) && (a.g ?? 1) === (b.g ?? 1) && typeOf(a) !== 'equip';
const countItem = (id, bag = S.bag) => bag.reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
// 還能放幾個
function roomFor(s, bag = S.bag, cap = bagCap()) {
  const t = typeOf(s), max = STACK[t];
  if (t === 'key') return 999;
  let room = (cap - usedSlots(bag)) * max;
  for (const b of bag) if (sameStack(b, s)) room += max - b.n;
  if (t === 'scroll' && bag === S.bag) room = Math.min(room, STACK.scroll - countItem(s.id, bag));
  return Math.max(0, room);
}
// 放進背包，回傳放不下的數量
function addItem(s, bag = S.bag, cap = bagCap()) {
  const t = typeOf(s), max = STACK[t];
  let n = Math.min(s.n, roomFor(s, bag, cap)), left = s.n - n;
  for (const b of bag) { if (!n) break; if (sameStack(b, s) && b.n < max) { const k = Math.min(n, max - b.n); b.n += k; n -= k; } }
  while (n > 0) { const k = Math.min(n, max); bag.push({ ...s, n: k, lock: false }); n -= k; }
  if (t === 'key' && ITEMS[s.id].bagCap) S.bagCap = Math.max(bagCap(), ITEMS[s.id].bagCap);
  return left;
}
function removeFrom(s, n = s.n, bag = S.bag) {
  s.n -= n;
  if (s.n <= 0) { const i = bag.indexOf(s); if (i >= 0) bag.splice(i, 1); }
}
// 依 id 拿走 n 個（先拿品質差的），回傳拿走的平均品質
function takeById(id, n) {
  const list = S.bag.filter(s => s.id === id && !s.lock).sort((a, b) => (a.q || 0) - (b.q || 0));
  let qs = 0, got = 0;
  for (const s of list) { const k = Math.min(n - got, s.n); qs += (s.q || 1) * k; got += k; removeFrom(s, k); if (got >= n) break; }
  return got ? qs / got : 1;
}
const countFree = id => S.bag.reduce((n, s) => n + (s.id === id && !s.lock ? s.n : 0), 0);

// ---------- 怪物掉落 ----------
function rollDrops(enemyId, bonus = 0) {
  const t = DROPS[enemyId], out = [], max = 2 + bonus;
  if (!t) return out;
  const roll = (list, mk) => { for (const [x, p] of list || []) if (out.length < max && Math.random() < p) out.push(mk(x)); };
  roll(t.rare, id => makeStack(id));
  roll(t.equip, ids => makeStack(pick(ids), 1, { g: rollDropGrade() }));
  roll(t.loot, ids => makeStack(pick(ids)));
  roll(t.common, id => makeStack(id));
  return out;
}

// ---------- 裝備 ----------
const equipList = m => Object.values(m.eq || {}).filter(Boolean);
function addEquipStats(st, m) {
  for (const e of equipList(m)) { const es = equipStats(e); for (const k in es) st[k] = (st[k] || 0) + es[k]; }
  return st;
}
const affName = a => ['排斥', '遲鈍', '普通', '親近', '共鳴'][Math.min(4, Math.floor(a / 20))];
function slotFor(m, d) {
  if (d.slot !== 'acc') return d.slot;
  m.eq = m.eq || {};
  return !m.eq.acc1 ? 'acc1' : !m.eq.acc2 ? 'acc2' : 'acc1';
}
// 把背包裡的 s 裝到 m 的 slot（s = null 表示卸下），成功回傳 true
function equipTo(m, slot, s) {
  m.eq = m.eq || {};
  const old = m.eq[slot];
  if (!s && old && roomFor(old) < 1) return false;
  if (s) removeFrom(s, 1);
  if (old) addItem({ ...old, n: 1, lock: false });
  m.eq[slot] = s ? { id: s.id, g: s.g, aff: s.aff || [] } : null;
  const st = heroStats(m); m.hp = Math.min(m.hp, st.hp); m.mp = Math.min(m.mp, st.mp);
  return true;
}

// ---------- 清單選單（背包、商店都用這個）----------
// opts: { title, info, tabs, tab, sel, items: tab => [{label, right, desc, disabled}], buttons: [{label, key}] }
// 回傳 { tab, i, item } 或 { extra } 或 null（取消）
function listMenu(opts) {
  return new Promise(done => {
    const el = $('lm'), list = $('lm-list');
    let tab = opts.tab || 0, sel = opts.sel || 0, items = [];
    const finish = r => { S.choice = null; el.classList.add('hidden'); done(r); };
    const draw = () => {
      $('lm-title').innerHTML = opts.title || '';
      $('lm-info').innerHTML = typeof opts.info === 'function' ? opts.info() : opts.info || '';
      const tb = $('lm-tabs'); tb.innerHTML = '';
      tb.classList.toggle('hidden', !opts.tabs);
      (opts.tabs || []).forEach((t, i) => {
        const b = document.createElement('button'); b.className = 'lm-tab' + (i === tab ? ' sel' : ''); b.textContent = t;
        b.onclick = () => { tab = i; sel = 0; sfx('cursor'); draw(); }; tb.appendChild(b);
      });
      items = opts.items(tab);
      sel = Math.max(0, Math.min(sel, items.length - 1));
      list.innerHTML = '';
      items.forEach((it, i) => {
        const b = document.createElement('button'); b.className = 'b-item'; b.disabled = !!it.disabled;
        b.innerHTML = `<span class="lm-l">${it.label}</span><small>${it.right || ''}</small>`;
        b.onclick = () => { if (!it.disabled) { sfx('ok'); finish({ tab, i, item: it }); } };
        b.onmouseenter = () => { sel = i; mark(); };
        list.appendChild(b);
      });
      if (!items.length) list.innerHTML = '<div class="b-hint">（什麼都沒有）</div>';
      const ft = $('lm-foot'); ft.innerHTML = '';
      for (const bt of [...(opts.buttons || []), { label: '關閉', key: null }]) {
        const b = document.createElement('button'); b.className = 'b-item lm-btn'; b.innerHTML = bt.label + (bt.hotkey ? `<small>${bt.hotkey}</small>` : '');
        b.onclick = () => { sfx(bt.key ? 'ok' : 'back'); finish(bt.key ? { extra: bt.key, tab, i: sel } : null); };
        ft.appendChild(b);
      }
      mark();
    };
    const mark = () => {
      [...list.querySelectorAll('.b-item')].forEach((b, i) => b.classList.toggle('sel', i === sel));
      const it = items[sel]; $('lm-desc').innerHTML = it && it.desc || '';
      const cur = list.children[sel]; if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
    };
    const key = k => {
      const n = items.length;
      if (['ArrowUp', 'w'].includes(k) && n) { sel = (sel - 1 + n) % n; mark(); sfx('cursor'); }
      else if (['ArrowDown', 's'].includes(k) && n) { sel = (sel + 1) % n; mark(); sfx('cursor'); }
      else if (['ArrowLeft', 'a'].includes(k) && opts.tabs) { tab = (tab - 1 + opts.tabs.length) % opts.tabs.length; sel = 0; sfx('cursor'); draw(); }
      else if (['ArrowRight', 'd'].includes(k) && opts.tabs) { tab = (tab + 1) % opts.tabs.length; sel = 0; sfx('cursor'); draw(); }
      else if ([' ', 'Enter', 'z', 'e'].includes(k)) { const it = items[sel]; if (it && !it.disabled) { sfx('ok'); finish({ tab, i: sel, item: it }); } }
      else if (['Escape', 'x', 'Backspace'].includes(k)) { sfx('back'); finish(null); }
      else { const bt = (opts.buttons || []).find(b => b.hotkey && b.hotkey.toLowerCase() === k); if (bt) { sfx('ok'); finish({ extra: bt.key, tab, i: sel }); } }
    };
    S.choice = { key, list: true };
    el.classList.remove('hidden'); draw();
  });
}
// 選數量
async function chooseQty(title, max, unitPrice, verb = '') {
  if (max <= 1) return max;
  const qs = [...new Set([1, 5, 10, max].filter(q => q <= max))];
  const i = await choose(title, qs.map(q => ({ label: `${q} 個${q === max && q > 1 ? '（全部）' : ''}`, sub: unitPrice ? `${verb}${q * unitPrice} G` : '' })));
  return i < 0 ? 0 : qs[i];
}

// ---------- 地圖上的選單 ----------
async function fieldMenu() {
  if (S.choice || S.busy || S.dialog || B.on) return;
  sfx('ok');
  while (true) {
    const i = await choose(`選單　　${S.gold} G　　背包 ${usedSlots()}/${bagCap()}`, ['背包', '裝備', '隊伍狀態', '怪物筆記', '關閉']);
    if (i === 0) await bagMenu();
    else if (i === 1) await equipMenu();
    else if (i === 2) await statusMenu();
    else if (i === 3) await bookMenu();
    else return;
  }
}
function bagTabOf(s) { const t = typeOf(s); return t === 'use' || t === 'scroll' ? 0 : t === 'mat' || t === 'loot' ? 1 : t === 'equip' ? 2 : 3; }
function sortBag(list) {
  const cat = s => { const i = CAT_ORDER.indexOf(ITEMS[s.id].cat); return i < 0 ? 99 : i; };
  return list.sort((a, b) => S.sortQ
    ? (b.q || b.g || 0) - (a.q || a.g || 0) || cat(a) - cat(b) || ITEMS[a.id].name.localeCompare(ITEMS[b.id].name)
    : cat(a) - cat(b) || (ITEMS[a.id].slot || '').localeCompare(ITEMS[b.id].slot || '') || ITEMS[a.id].name.localeCompare(ITEMS[b.id].name) || (b.q || b.g || 0) - (a.q || a.g || 0));
}
const bagInfo = () => `${S.gold} G　背包 ${usedSlots()}/${bagCap()}`;
async function bagMenu() {
  const state = { tab: 0, sel: 0 };
  while (true) {
    const r = await listMenu({
      title: '背包', info: bagInfo, tabs: BAG_TABS, tab: state.tab, sel: state.sel,
      items: t => sortBag(S.bag.filter(s => bagTabOf(s) === t)).map(s => ({ label: itemLabel(s), right: '×' + s.n, desc: itemDesc(s), s })),
      buttons: [{ label: `排序：${S.sortQ ? '品質' : '種類'}`, key: 'sort', hotkey: 'Q' }],
    });
    if (!r) return;
    state.tab = r.tab; state.sel = r.i;
    if (r.extra === 'sort') { S.sortQ = !S.sortQ; continue; }
    if (r.item) await itemAction(r.item.s);
  }
}
async function itemAction(s) {
  const d = ITEMS[s.id], opts = [];
  const usable = (d.type === 'use' || d.type === 'scroll' && d.kind === 'heal');
  if (usable) opts.push('使用');
  if (d.type === 'equip') opts.push('裝備');
  if (d.type !== 'key') opts.push(s.lock ? '解除上鎖' : '上鎖（不會被賣掉、丟掉）', '丟掉');
  opts.push('取消');
  const i = await choose(itemName(s) + (s.n > 1 ? ` ×${s.n}` : ''), opts);
  const o = opts[i];
  if (o === '使用') {
    const who = await choose('對誰使用？', S.party.map(m => { const st = heroStats(m); return { label: HEROES[m.id].name, sub: `HP ${m.hp}/${st.hp}　MP ${m.mp}/${st.mp}` }; }));
    if (who < 0) return;
    const m = S.party[who], st = heroStats(m), wasPoison = !!m.poison, r = useItemOn(s, S.party[0], m);
    removeFrom(s, 1); sfx('heal');
    const cured = wasPoison && !m.poison;
    await say(null, [`${HEROES[m.id].name}${r.hp ? `回復了 ${r.hp} HP` : ''}${r.hp && r.mp ? '、' : ''}${r.mp ? `回復了 ${r.mp} MP` : ''}${cured ? `${r.hp || r.mp ? '，' : ''}毒解掉了` : ''}${!r.hp && !r.mp && !cured ? '……好像沒什麼效果' : ''}。（HP ${m.hp}/${st.hp}）`]);
  } else if (o === '裝備') {
    const who = await choose(`誰要裝備${itemName(s)}？`, S.party.map(m => ({ label: HEROES[m.id].name, sub: equipCompare(m, s) })));
    if (who < 0) return;
    const m = S.party[who];
    equipTo(m, slotFor(m, d), s); sfx('equip');
  } else if (o && o.startsWith('上鎖') || o === '解除上鎖') { s.lock = !s.lock; sfx('ok'); }
  else if (o === '丟掉') {
    if (s.lock) return say(null, ['上鎖的東西不能丟。']);
    const n = await chooseQty(`要丟掉幾個${itemName(s)}？`, s.n);
    if (!n) return;
    if (await choose(`真的要丟掉 ${itemName(s)} ×${n}？`, ['丟掉', '取消']) === 0) removeFrom(s, n);
  }
}
// 使用道具：回傳回復量（user 是使用的人，卷軸會參考他的魔攻）
function useItemOn(s, user, m) {
  const d = ITEMS[s.id], st = heroStats(m), gm = GRADES[s.g ?? 1].stat;
  let hp = 0, mp = 0;
  if (d.type === 'scroll') { const us = heroStats(user); hp = Math.round((scrollMatk(d, us) * d.power + 10) * gm * us.affMul); }
  else { hp = Math.round((d.heal || 0) * gm); mp = Math.round((d.mpHeal || 0) * gm); }
  if (d.cure && m.poison && (d.cure === 'all' || d.cure.includes('poison'))) { delete m.poison; }
  const h0 = m.hp, m0 = m.mp;
  m.hp = Math.min(st.hp, m.hp + hp); m.mp = Math.min(st.mp, m.mp + mp);
  return { hp: m.hp - h0, mp: m.mp - m0 };
}
// 卷軸的威力：卷軸本身 70%、使用者魔攻 30%
const scrollMatk = (d, st) => d.pow * 0.7 + st.matk * 0.3;

function equipCompare(m, s) {
  const d = ITEMS[s.id], cur = (m.eq || {})[slotFor(m, d)];
  const a = equipStats(s), b = cur ? equipStats(cur) : {};
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  const diff = keys.map(k => { const v = Math.round(((a[k] || 0) - (b[k] || 0)) * 100) / 100; return v ? `${STAT_NAME[k]}${v > 0 ? '+' : ''}${k === 'crit' ? Math.round(v * 100) + '%' : v}` : ''; }).filter(Boolean);
  return diff.join(' ') || '沒有變化';
}
async function equipMenu() {
  let who = 0;
  if (S.party.length > 1) { who = await choose('誰要換裝備？', S.party.map(m => ({ label: HEROES[m.id].name, sub: `Lv${m.lv}　${HEROES[m.id].job}` }))); if (who < 0) return; }
  const m = S.party[who], keys = Object.keys(SLOTS);
  let sel = 0;
  while (true) {
    m.eq = m.eq || {};
    const r = await listMenu({
      title: `${HEROES[m.id].name}的裝備`, info: () => statLine(m), sel,
      items: () => keys.map(k => ({ label: `<span class="dim">${SLOTS[k]}</span>　${m.eq[k] ? itemLabel(m.eq[k]) : '<span class="dim">（沒有）</span>'}`, desc: m.eq[k] ? itemDesc(m.eq[k]) : '', k })),
    });
    if (!r) return; sel = r.i;
    const slot = r.item.k, want = slot.startsWith('acc') ? 'acc' : slot;
    const cands = sortBag(S.bag.filter(s => typeOf(s) === 'equip' && ITEMS[s.id].slot === want));
    const r2 = await listMenu({
      title: `${HEROES[m.id].name}的${SLOTS[slot]}`, info: () => statLine(m),
      items: () => [...(m.eq[slot] ? [{ label: '<span class="dim">卸下</span>', desc: `把${itemName(m.eq[slot])}放回背包`, off: true }] : []),
        ...cands.map(s => ({ label: itemLabel(s), right: equipCompareSlot(m, slot, s), desc: itemDesc(s), s }))],
    });
    if (!r2) continue;
    if (r2.item.off) { if (!equipTo(m, slot, null)) await say(null, ['背包滿了，沒辦法卸下。']); else sfx('equip'); }
    else { equipTo(m, slot, r2.item.s); sfx('equip'); }
  }
}
function equipCompareSlot(m, slot, s) {
  const cur = (m.eq || {})[slot], a = equipStats(s), b = cur ? equipStats(cur) : {};
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return keys.map(k => { const v = Math.round(((a[k] || 0) - (b[k] || 0)) * 100) / 100; return v ? `<span class="${v > 0 ? 'up' : 'down'}">${STAT_NAME[k]}${v > 0 ? '+' : ''}${k === 'crit' ? Math.round(v * 100) + '%' : v}</span>` : ''; }).filter(Boolean).join(' ');
}
function statLine(m) {
  const st = heroStats(m);
  return `物攻 ${st.atk}　魔攻 ${st.matk}　物防 ${st.def}　魔防 ${st.mdef}　速度 ${st.spd}`;
}
async function statusMenu() {
  const pages = S.party.map(m => {
    const d = HEROES[m.id], st = heroStats(m);
    return `${d.name}　${d.race || ''}・${d.job}　Lv${m.lv}（經驗 ${m.exp}/${expToNext(m.lv)}）\n` +
      `HP ${m.hp}/${st.hp}　MP ${m.mp}/${st.mp}　物攻 ${st.atk}　魔攻 ${st.matk}\n` +
      `物防 ${st.def}　魔防 ${st.mdef}　速度 ${st.spd}　爆擊率 ${Math.round(st.crit * 100)}%\n` +
      `魔法親和度：${affName(st.aff)}（${st.aff}）　魔法威力 ×${st.affMul.toFixed(2)}` +
      (m.poison ? `\n中毒中：大約還有 ${Math.ceil(m.poison.min)} 分鐘（遊戲時間）才會退` : '');
  });
  const rep = S.rep || {};
  if (rep.mercy || rep.ruthless) pages.push(`名聲\n放過求饒的怪物：${rep.mercy || 0} 次\n打倒求饒的怪物：${rep.ruthless || 0} 次`);
  await say(null, pages);
}

// ---------- 商店 ----------
const marcoHere = (day = S.day) => day % MARCO_CYCLE < MARCO_STAY;
const shopNpc = id => S.npcs.find(n => n.id === SHOPS[id].npc);
const shopOfNpc = n => Object.keys(SHOPS).find(k => SHOPS[k].npc === n.id);
const shortName = n => n.name.split(' ').pop();
function shopState(id) {
  S.shops = S.shops || {};
  const sh = SHOPS[id];
  let st = S.shops[id];
  if (!st) st = S.shops[id] = { funds: sh.funds ? sh.funds[0] : 0, day: S.day };
  if (sh.funds && S.day > st.day) st.funds = Math.min(sh.funds[0], st.funds + sh.funds[1] * (S.day - st.day));
  st.day = S.day;
  return st;
}
// 現在能不能交易：可以就回傳 null，不行就回傳原因
function shopClosed(id) {
  const sh = SHOPS[id], n = shopNpc(id);
  if (sh.marco && !marcoHere()) return '篷車不在。';
  if (S.fallen && S.fallen[n.id]) return '店門緊閉著。門口放著一束已經乾掉的花……';
  if (n.inParty) return `${shortName(n)}跟你一起去冒險了，店暫時沒開。`;
  if (!inSpan(hourNow(), sh.hours[0], sh.hours[1])) return `現在不是營業時間。（${sh.hours[0]}:00～${sh.hours[1]}:00）`;
  if (!n.visible || (n.map || 'village') !== S.mapId) return `${shortName(n)}不在這裡。`;
  return null;
}
// 今天收購的類別和高價收購的東西（同一天同一家店結果固定）
function buyList(id, day = S.day) {
  const sh = SHOPS[id];
  if (!sh.buys && !sh.marco) return { cats: [], hot: null };
  const r = srand(hashStr(id + ':' + day));
  let cats;
  if (sh.marco) cats = ['戰利品', ...shuffled(['金屬', '皮革', '布料', '骨牙', '黏液', '液體', '魔力核心', '增益', '食材', '討伐證明', '裝備'], r).slice(0, 4)];
  else { cats = sh.buys.filter(() => r() < 0.7); if (!cats.length) cats = [sh.buys[Math.floor(r() * sh.buys.length)]]; }
  const pool = Object.keys(ITEMS).filter(k => cats.includes(ITEMS[k].cat) && ITEMS[k].type !== 'use');
  return { cats, hot: pool.length ? pool[Math.floor(r() * pool.length)] : null };
}
const isRareStack = s => ITEMS[s.id].rare || (s.g ?? 0) >= 2 || typeOf(s) === 'loot';
function sellPrice(id, s) {
  const d = ITEMS[s.id], sh = SHOPS[id], bl = buyList(id);
  if (!d.cat || !bl.cats.includes(d.cat)) return 0;
  if ((s.g ?? 1) >= 5) return 0;                       // 傳說、神秘：店家不敢收
  const rate = sh.marco ? (isRareStack(s) ? MARCO_RARE_RATE : MARCO_RATE) : SELL_RATE;
  let p = d.price * rate * (s.q ? QUALITY[s.q].price : 1) * (s.g != null ? GRADES[s.g].price : 1);
  if (bl.hot === s.id) p *= HOT_RATE;
  return Math.max(1, Math.floor(p));
}
const buyPrice = (id, g = 1) => Math.round(ITEMS[id].price * GRADES[g].price);
function shopSign(id) {
  const sh = SHOPS[id], why = shopClosed(id), bl = buyList(id);
  const lines = [`「${sh.name}」\n營業時間 ${sh.hours[0]}:00～${sh.hours[1]}:00　${why ? '（休息中）' : '（營業中）'}`];
  if (bl.cats.length) lines.push(`今天收購：${bl.cats.join('、')}${bl.hot ? `\n高價收購：${ITEMS[bl.hot].name}（×${HOT_RATE}）` : ''}`);
  return lines;
}
const shopClosedLine = (n, why) => why.startsWith('現在不是') ? `現在休息中喔。${why.slice(8)}` : why;
// 走到店門口（招牌）
async function shopDoor(id, extra) {
  await say(null, [...(extra || []), ...shopSign(id)]);
  const why = shopClosed(id);
  if (why) return;
  if (await choose(SHOPS[id].name, ['交易', '離開']) === 0) await shopMenu(id);
}
async function shopMenu(id) {
  const sh = SHOPS[id], n = shopNpc(id);
  const why = shopClosed(id);
  if (why) return say(null, [why]);
  if (sh.marco) marcoVisit();
  while (true) {
    const opts = ['買東西'];
    if (sh.buys || sh.marco) opts.push('賣東西', '買回');
    if (sh.services) opts.push('修理', '分解');
    if (sh.marco) opts.push('以物易物', '買情報（30 G）');
    opts.push('離開');
    const i = await choose(`${sh.name}　　${S.gold} G`, opts), o = opts[i];
    if (i < 0 || o === '離開') return;
    if (o === '買東西') await shopBuy(id);
    if (o === '賣東西') await shopSell(id);
    if (o === '買回') await shopBuyback(id);
    if (o === '修理') await smithRepair(n);
    if (o === '分解') await smithSalvage(n);
    if (o === '以物易物') await marcoTrade(n);
    if (o.startsWith('買情報')) await marcoInfo(n);
  }
}
function shopGoods(id) {
  const sh = SHOPS[id];
  if (sh.marco) return marcoVisit().stock.map(x => ({ id: x.id, g: x.g, left: x.n, ref: x }));
  return sh.sells.map(k => ({ id: k, g: 1, left: Infinity }));
}
async function shopBuy(id) {
  const sh = SHOPS[id]; let sel = 0;
  while (true) {
    const goods = shopGoods(id);
    const r = await listMenu({
      title: `${sh.name}・買東西`, info: bagInfo, sel,
      items: () => goods.map(gd => {
        const s = { id: gd.id, g: ITEMS[gd.id].type === 'mat' ? undefined : gd.g, q: ITEMS[gd.id].type === 'mat' ? 1 : undefined };
        const own = countItem(gd.id);
        return { label: itemLabel(s), right: `${buyPrice(gd.id, gd.g)} G`, disabled: gd.left <= 0,
          desc: itemDesc(s) + (gd.left < Infinity ? `　（剩 ${gd.left}）` : '') + (own ? `　（已有 ${own}）` : ''), gd };
      }),
    });
    if (!r) return; sel = r.i;
    const gd = r.item.gd, price = buyPrice(gd.id, gd.g), d = ITEMS[gd.id];
    const proto = d.type === 'mat' ? makeStack(gd.id, 1, { q: 1 }) : makeStack(gd.id, 1, { g: gd.g });
    if (d.type === 'key' && countItem(gd.id)) { await say(null, ['這個已經有了。']); continue; }
    const room = roomFor(proto), max = Math.min(Math.floor(S.gold / price), gd.left, room);
    if (max <= 0) {
      await say(null, [S.gold < price ? `錢不夠……（要 ${price} G）` : d.type === 'scroll' && countItem(gd.id) >= STACK.scroll ? `${d.name}最多只能帶 ${STACK.scroll} 張。` : '背包滿了。']);
      continue;
    }
    const q = await chooseQty(`要買幾個${d.name}？（一個 ${price} G）`, max, price, '');
    if (!q) continue;
    S.gold -= price * q;
    if (d.type === 'equip') for (let k = 0; k < q; k++) addItem(makeStack(gd.id, 1, { g: gd.g }));
    else addItem({ ...proto, n: q });
    if (gd.ref) gd.ref.n -= q;
    sfx('coin');
  }
}
async function shopSell(id) {
  const sh = SHOPS[id]; let sel = 0;
  while (true) {
    const st = shopState(id), bl = buyList(id);
    const list = sortBag(S.bag.filter(s => sellPrice(id, s) > 0));
    const r = await listMenu({
      title: `${sh.name}・賣東西`, sel,
      info: () => `店裡的錢 ${st.funds} G　你有 ${S.gold} G<br><span class="dim">今天收購：${bl.cats.join('、')}${bl.hot ? `　高價：${ITEMS[bl.hot].name}` : ''}</span>`,
      items: () => list.map(s => ({ label: itemLabel(s) + (bl.hot === s.id ? ' <span class="hot">高價</span>' : ''), right: `${sellPrice(id, s)} G ×${s.n}`, desc: itemDesc(s), disabled: s.lock, s })),
      buttons: [{ label: '一鍵賣出普通 ★ 素材', key: 'bulk', hotkey: 'Q' }],
    });
    if (!r) return;
    sel = r.i || 0;
    if (r.extra === 'bulk') { await bulkSell(id); continue; }
    const s = r.item.s, price = sellPrice(id, s);
    if (st.funds < price) { await say(null, ['店裡的錢不夠了……', '（店家的錢每天會慢慢補回來）']); continue; }
    const max = Math.min(s.n, Math.floor(st.funds / price));
    const q = await chooseQty(`要賣幾個${itemName(s)}？（一個 ${price} G）`, max, price, '');
    if (!q) continue;
    sellStack(id, s, q, price);
    sfx('coin');
  }
}
function sellStack(id, s, q, price) {
  const st = shopState(id);
  S.gold += price * q; st.funds -= price * q;
  S.buyback = S.buyback || {};
  const bb = S.buyback[id] && S.buyback[id].day === S.day ? S.buyback[id] : (S.buyback[id] = { day: S.day, list: [] });
  bb.list.push({ s: { ...s, n: q, lock: false }, price });
  removeFrom(s, q);
}
async function bulkSell(id) {
  const st = shopState(id);
  const list = S.bag.filter(s => typeOf(s) === 'mat' && s.q === 1 && !s.lock && sellPrice(id, s) > 0);
  if (!list.length) return say(null, ['沒有今天能賣的普通 ★ 素材。（上鎖的不會被賣掉）']);
  let total = 0, count = 0;
  const plan = [];
  for (const s of list) { const p = sellPrice(id, s), q = Math.min(s.n, Math.floor((st.funds - total) / p)); if (q > 0) { plan.push([s, q, p]); total += q * p; count += q; } }
  if (!count) return say(null, ['店裡的錢不夠了……']);
  if (await choose(`賣出 ${count} 個普通 ★ 素材，共 ${total} G？`, ['賣出', '取消']) !== 0) return;
  for (const [s, q, p] of plan) sellStack(id, s, q, p);
  sfx('coin');
  await say(null, [`賣了 ${total} G。${count < list.reduce((n, s) => n + s.n, 0) ? '（店裡的錢不夠，沒有全部賣完）' : ''}`]);
}
async function shopBuyback(id) {
  S.buyback = S.buyback || {};
  while (true) {
    const bb = S.buyback[id];
    const list = bb && bb.day === S.day ? bb.list : [];
    const r = await listMenu({
      title: `${SHOPS[id].name}・買回`, info: () => `${S.gold} G<br><span class="dim">今天賣掉的東西，可以用賣出的價格買回來</span>`,
      items: () => list.map(x => ({ label: itemLabel(x.s), right: `${x.price * x.s.n} G（×${x.s.n}）`, desc: itemDesc(x.s), x })),
    });
    if (!r) return;
    const x = r.item.x, cost = x.price * x.s.n;
    if (S.gold < cost) { await say(null, ['錢不夠。']); continue; }
    if (roomFor(x.s) < x.s.n) { await say(null, ['背包放不下。']); continue; }
    S.gold -= cost; shopState(id).funds += cost; addItem(x.s); list.splice(list.indexOf(x), 1); sfx('coin');
  }
}
// ---- 鐵匠：修理、分解 ----
const repairCost = s => Math.max(5, Math.ceil(ITEMS[s.id].price * 0.3));
async function smithRepair(n) {
  while (true) {
    const list = S.bag.filter(s => typeOf(s) === 'equip' && s.g === 0);
    const r = await listMenu({
      title: '修理破損的裝備', info: () => `${S.gold} G<br><span class="dim">大部分會修成「一般」，偶爾會有驚喜</span>`,
      items: () => list.map(s => ({ label: itemLabel(s), right: `${repairCost(s)} G`, desc: itemDesc(s), s })),
    });
    if (!r) return;
    const s = r.item.s, cost = repairCost(s);
    if (S.gold < cost) { await say(n.name, ['錢不夠就別來找我修。'], n); continue; }
    S.gold -= cost;
    const x = Math.random(), g = ITEMS[s.id].repairRare && x < 0.02 ? 3 : x < 0.15 ? 2 : 1;
    s.g = g; s.aff = rollAffixes(g);
    sfx(g > 1 ? 'levelup' : 'anvil');
    await say(n.name, g === 3 ? ['……喂，這是什麼？', `這把${ITEMS[s.id].name}的底子不得了。修好了，是「稀有」等級的好東西。`, `（${itemName(s)}）`]
      : g === 2 ? ['喔？這東西底子不錯，以前應該是好貨。', `修好了，「精良」等級。`, `（${itemName(s)}　${itemDesc(s)}）`]
      : ['修好了。普通的貨色，堪用。', `（${itemName(s)}）`], n);
  }
}
async function smithSalvage(n) {
  while (true) {
    const list = sortBag(S.bag.filter(s => typeOf(s) === 'equip'));
    const r = await listMenu({
      title: '分解裝備', info: () => '<span class="dim">把用不到的裝備拆成素材（免費）</span>',
      items: () => list.map(s => ({ label: itemLabel(s), right: ITEMS[s.id].salvage.map(([k, c]) => `${ITEMS[k].name}×${c}`).join(' '), desc: itemDesc(s), disabled: s.lock, s })),
    });
    if (!r) return;
    const s = r.item.s;
    if (await choose(`把${itemName(s)}拆掉？`, ['分解', '取消']) !== 0) continue;
    removeFrom(s, 1);
    const got = ITEMS[s.id].salvage.map(([k, c]) => makeStack(k, c, { q: s.g >= 2 ? 2 : 1 }));
    for (const x of got) { const left = addItem(x); if (left) await say(null, [`背包滿了，${ITEMS[x.id].name}放不下，只好丟掉了。`]); }
    sfx('anvil');
    await say(n.name, ['拆好了。', `（得到 ${got.map(x => itemName(x) + ' ×' + x.n).join('、')}）`], n);
  }
}
// ---- 旅行商人馬可 ----
function marcoVisit() {
  const visit = Math.floor(S.day / MARCO_CYCLE);
  if (!S.marco || S.marco.visit !== visit) {
    const r = srand(hashStr('marco:' + visit));
    const stock = shuffled(MARCO_POOL, r).slice(0, 6).map(([id, n, g]) => ({ id, n, g: g || 1 }));
    const trades = shuffled(MARCO_TRADES.map((_, i) => i), r).slice(0, 3);
    S.marco = { visit, stock, trades, used: {}, info: (S.marco && S.marco.info) || 0 };
  }
  return S.marco;
}
const tradeText = list => list.map(([k, c]) => `${ITEMS[k].name}×${c}`).join('＋');
async function marcoTrade(n) {
  const mv = marcoVisit();
  while (true) {
    const r = await listMenu({
      title: '以物易物', info: () => '<span class="dim">每一組這次來最多換 3 次。換到的素材品質，看你給的素材品質</span>',
      items: () => mv.trades.map(ti => {
        const t = MARCO_TRADES[ti], ok = t.give.every(([k, c]) => countFree(k) >= c), used = mv.used[ti] || 0;
        return { label: `${tradeText(t.give)} → ${t.get ? tradeText(t.get) : '（自己選一樣）'}`, right: `${3 - used}/3`, disabled: !ok || used >= 3,
          desc: (t.choose ? '可以選：' + tradeText(t.choose) + '　' : '') + '你有：' + t.give.map(([k]) => `${ITEMS[k].name} ${countFree(k)}`).join('、'), ti };
      }),
    });
    if (!r) return;
    const t = MARCO_TRADES[r.item.ti];
    let get = t.get;
    if (t.choose) {
      const c = await choose('想換什麼？', t.choose.map(([k, c]) => ({ label: `${ITEMS[k].name} ×${c}`, sub: ITEMS[k].desc })));
      if (c < 0) continue;
      get = [t.choose[c]];
    }
    const protos = get.map(([k, c]) => makeStack(k, c, { q: 1 }));
    if (protos.some(p => roomFor(p) < p.n)) { await say(null, ['背包放不下。']); continue; }
    let qsum = 0, qn = 0;
    for (const [k, c] of t.give) { qsum += takeById(k, c) * c; qn += c; }
    const q = Math.max(1, Math.min(4, Math.floor(qsum / qn)));
    for (const p of protos) { if (p.q) p.q = q; addItem(p); }
    mv.used[r.item.ti] = (mv.used[r.item.ti] || 0) + 1;
    sfx('coin');
    await say(n.name, ['成交！', `（換到了 ${protos.map(p => itemName(p) + ' ×' + p.n).join('、')}）`], n);
  }
}
async function marcoInfo(n) {
  if (S.gold < 30) return say(n.name, ['情報可是要收錢的。30 G，一毛都不能少。'], n);
  if (await choose('付 30 G 買情報？', ['付錢', '算了']) !== 0) return;
  S.gold -= 30; sfx('coin');
  const mv = marcoVisit(), info = MARCO_INFO[mv.info % MARCO_INFO.length]; mv.info++;
  const lines = info.filter(x => typeof x === 'string'), extra = info.find(x => typeof x === 'object');
  await say(n.name, ['嘿嘿，謝啦。告訴你喔……', ...lines], n);
  if (extra && extra.lore) bookLore(extra.lore);
}
// 馬可的行程（告示板、他自己的台詞用）
function marcoSchedule() {
  const d = S.day % MARCO_CYCLE;
  return marcoHere() ? { here: true, days: MARCO_STAY - d } : { here: false, days: MARCO_CYCLE - d };
}

// ---------- 倉庫（村長家的儲藏室）----------
async function storageMenu() {
  S.storage = S.storage || [];
  const state = { tab: 0, sel: 0 };
  while (true) {
    const r = await listMenu({
      title: '倉庫（村長家的儲藏室）', info: () => `背包 ${usedSlots()}/${bagCap()}　倉庫 ${usedSlots(S.storage)} 格`, tabs: ['存進倉庫', '從倉庫拿出'], tab: state.tab, sel: state.sel,
      items: t => sortBag((t === 0 ? S.bag : S.storage).filter(s => typeOf(s) !== 'key')).map(s => ({ label: itemLabel(s), right: '×' + s.n, desc: itemDesc(s), s })),
    });
    if (!r) return;
    state.tab = r.tab; state.sel = r.i;
    const s = r.item.s, from = r.tab === 0 ? S.bag : S.storage, to = r.tab === 0 ? S.storage : S.bag, cap = r.tab === 0 ? 300 : bagCap();
    const room = roomFor(s, to, cap);
    if (!room) { await say(null, [r.tab === 0 ? '倉庫滿了。' : typeOf(s) === 'scroll' ? '卷軸最多只能帶 5 張。' : '背包滿了。']); continue; }
    const q = await chooseQty(`要${r.tab === 0 ? '存' : '拿'}幾個${itemName(s)}？`, Math.min(s.n, room));
    if (!q) continue;
    addItem({ ...s, n: q }, to, cap); removeFrom(s, q, from); sfx('ok');
  }
}

// ---------- 戰鬥後：背包滿了 ----------
async function handleOverflow() {
  const list = S.overflow || []; S.overflow = null;
  for (const x of list) {
    while (x.n > 0) {
      const i = await choose(`背包滿了！放不下「${itemName(x)}」×${x.n}`, ['丟掉它', '丟掉背包裡的東西，換它進來'], false);
      if (i === 0) break;
      const r = await listMenu({
        title: '要丟掉什麼？', info: bagInfo, tabs: BAG_TABS,
        items: t => sortBag(S.bag.filter(s => bagTabOf(s) === t && typeOf(s) !== 'key')).map(s => ({ label: itemLabel(s), right: '×' + s.n, desc: itemDesc(s), disabled: s.lock, s })),
      });
      if (!r || !r.item) continue;
      removeFrom(r.item.s, r.item.s.n);
      x.n = addItem(x);
    }
  }
}
