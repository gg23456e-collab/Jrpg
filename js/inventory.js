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
  if (e.cb > 1) {   // 製作：素材加成；小數值四捨五入後沒變的話，最高的那項 +1
    let up = false, top = null;
    for (const k in st) if (st[k] > 0 && k !== 'crit') { const v = Math.round(st[k] * e.cb); if (v > st[k]) up = true; st[k] = v; if (!top || st[k] > st[top]) top = k; }
    if (!up && top) st[top]++;
  }
  for (const a of e.aff || []) st[a.k] = Math.round(((st[a.k] || 0) + a.v) * 100) / 100;
  const f = durFactor(e);   // 磨損：耐久 ≤30% 數值 −20%、歸零 −40%（負的數值不變）
  if (f < 1) for (const k in st) if (st[k] > 0) st[k] = k === 'crit' ? Math.round(st[k] * f * 100) / 100 : Math.max(1, Math.round(st[k] * f));
  return st;
}
// ---------- 耐久度 ----------（舊存檔沒有 dur 就當作滿的）
const DUR_MAX = [50, 50, 70, 100, 150, 200, 200];
const durMax = e => DUR_MAX[e.g ?? 1];
const durOf = e => Math.min(durMax(e), e.dur ?? durMax(e));
const durFactor = e => durOf(e) <= 0 ? 0.6 : durOf(e) / durMax(e) <= 0.3 ? 0.8 : 1;
const durCol = e => durOf(e) <= 0 ? '#c0302a' : durFactor(e) < 1 ? '#c0661a' : '';
const durText = e => `${durOf(e)}/${durMax(e)}`;
const hasDur = s => !['charm', 'ring'].includes(ITEMS[s.id].slot);   // 飾品、戒指不會磨損
const durRight = s => `<span class="pw-dur"${durCol(s) ? ` style="color:${durCol(s)}"` : ''}>耐久 ${durText(s)}</span>`;
const durBar = e => `<i class="cs-dur${durOf(e) <= 0 ? ' zero' : ''}" title="耐久 ${durText(e)}"><b style="width:${Math.round(durOf(e) / durMax(e) * 100)}%${durCol(e) ? ';background:' + durCol(e) : ''}"></b></i>`;
const ARMOR_SLOTS = ['head', 'body', 'legs', 'offhand'];
// 武器：每次出手 −1；防具（頭、身、腳、副手）：每被打一下 −1
function wearEq(m, kind) {
  if (!m || !m.eq) return;
  for (const k of kind === 'weapon' ? ['weapon'] : ARMOR_SLOTS) { const e = m.eq[k]; if (e && durOf(e) > 0) e.dur = durOf(e) - 1; }
}
function itemDesc(s) {
  const d = ITEMS[s.id];
  if (d.type === 'equip') {
    const parts = [`${SLOT_KIND[d.slot] || '飾品'}${d.twoHand ? '（雙手）' : ''}　${statText(equipStats(s))}`];
    if (s.aff && s.aff.length) parts.push(`附加：${statText(Object.fromEntries(s.aff.map(a => [a.k, a.v])))}`);
    if (hasDur(s)) parts.push(`耐久 ${durText(s)}${durOf(s) <= 0 ? '（壞掉了：數值 −40%）' : durFactor(s) < 1 ? '（磨損：數值 −20%）' : ''}`);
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
  if (d.slot !== 'ring') return d.slot;
  m.eq = m.eq || {};
  return !m.eq.ring1 ? 'ring1' : !m.eq.ring2 ? 'ring2' : 'ring1';
}
// 把背包裡的 s 裝到 m 的 slot（s = null 表示卸下），成功回傳 true；背包放不下回傳 false
// 雙手武器：裝上時副手會卸下；裝副手時雙手武器會卸下
function equipTo(m, slot, s) {
  m.eq = m.eq || {};
  const old = m.eq[slot], d = s && ITEMS[s.id];
  const bump = [];
  if (d && slot === 'weapon' && d.twoHand && m.eq.offhand) bump.push('offhand');
  if (d && slot === 'offhand' && m.eq.weapon && ITEMS[m.eq.weapon.id].twoHand) bump.push('weapon');
  const out = [old, ...bump.map(k => m.eq[k])].filter(Boolean);
  if (out.length - (s ? 1 : 0) > bagCap() - usedSlots()) return false;   // 換下來的東西背包放不下
  if (s) removeFrom(s, 1);
  for (const o of out) addItem({ ...o, n: 1, lock: false });
  for (const k of bump) m.eq[k] = null;
  m.eq[slot] = s ? { id: s.id, g: s.g, aff: s.aff || [], ...(s.dur != null ? { dur: s.dur } : {}) } : null;
  const st = heroStats(m); m.hp = Math.min(m.hp, st.hp); m.mp = Math.min(m.mp, st.mp);
  return true;
}
// 舊存檔：腳→護腿、飾品 1／2→依道具種類放到戒指／項鍊／護身符
function migrateEq(m) {
  const e = m.eq; if (!e) return;
  if (e.feet !== undefined) { if (e.feet && !e.legs) e.legs = e.feet; delete e.feet; }
  for (const k of ['acc1', 'acc2']) {
    const x = e[k]; delete e[k]; if (!x || !ITEMS[x.id]) continue;
    const kind = ITEMS[x.id].slot, to = kind === 'ring' ? (!e.ring1 ? 'ring1' : 'ring2') : kind;
    if (SLOTS[to] && !e[to]) e[to] = x; else addItem({ ...x, n: 1, lock: false });
  }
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
    S.choice = { key, list: true, t0: performance.now() };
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

function bagTabOf(s) { const t = typeOf(s); return t === 'use' || t === 'scroll' ? 0 : t === 'mat' || t === 'loot' ? 1 : t === 'equip' ? 2 : 3; }
function sortBag(list) {
  const cat = s => { const i = CAT_ORDER.indexOf(ITEMS[s.id].cat); return i < 0 ? 99 : i; };
  return list.sort((a, b) => S.sortQ
    ? (b.q || b.g || 0) - (a.q || a.g || 0) || cat(a) - cat(b) || ITEMS[a.id].name.localeCompare(ITEMS[b.id].name)
    : cat(a) - cat(b) || (ITEMS[a.id].slot || '').localeCompare(ITEMS[b.id].slot || '') || ITEMS[a.id].name.localeCompare(ITEMS[b.id].name) || (b.q || b.g || 0) - (a.q || a.g || 0));
}
const bagInfo = () => `${S.gold} G　背包 ${usedSlots()}/${bagCap()}`;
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
function equipCompareSlot(m, slot, s) {
  const cur = (m.eq || {})[slot], a = equipStats(s), b = cur ? equipStats(cur) : {};
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return keys.map(k => { const v = Math.round(((a[k] || 0) - (b[k] || 0)) * 100) / 100; return v ? `<span class="${v > 0 ? 'up' : 'down'}">${STAT_NAME[k]}${v > 0 ? '+' : ''}${k === 'crit' ? Math.round(v * 100) + '%' : v}</span>` : ''; }).filter(Boolean).join(' ');
}
function statLine(m) {
  const st = heroStats(m);
  return `物攻 ${st.atk}　魔攻 ${st.matk}　物防 ${st.def}　魔防 ${st.mdef}　速度 ${st.spd}`;
}
// ---------- 商店 ----------
const marcoHere = (day = S.day) => day % MARCO_CYCLE < MARCO_STAY;
// 葛倫入隊時，鐵匠鋪由徒弟米洛顧（DESIGN「好感度」→ 鐵匠入隊後徒弟顧店）
const miloShop = () => { const s = S.npcs.find(n => n.id === 'smith'), m = S.npcs.find(n => n.id === 'milo'); return !!(s && s.inParty && m && IMG.apprentice); };
const shopNpc = id => S.npcs.find(n => n.id === (id === 'smith' && miloShop() ? 'milo' : SHOPS[id].npc));
const shopOfNpc = n => n.id === 'milo' ? (miloShop() ? 'smith' : null) : Object.keys(SHOPS).find(k => SHOPS[k].npc === n.id);
const shopKey = id => id === 'smith' && miloShop() ? 'milo' : id;   // 店主台詞用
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
function shopGoods(id) {
  const sh = SHOPS[id];
  if (sh.marco) return marcoVisit().stock.map(x => ({ id: x.id, g: x.g, left: x.n, ref: x }));
  return sh.sells.map(k => ({ id: k, g: 1, left: Infinity }));
}
function sellStack(id, s, q, price) {
  const st = shopState(id);
  S.gold += price * q; st.funds -= price * q;
  S.buyback = S.buyback || {};
  const bb = S.buyback[id] && S.buyback[id].day === S.day ? S.buyback[id] : (S.buyback[id] = { day: S.day, list: [] });
  bb.list.push({ s: { ...s, n: q, lock: false }, price });
  removeFrom(s, q);
}
// ---- 鐵匠：修理、分解 ----
// 要修的：破損品級，或耐久沒滿（背包裡的＋隊伍身上穿的）
const needRepair = s => s.g === 0 || (hasDur(s) && durOf(s) < durMax(s));
function repairTargets() {
  const out = S.bag.filter(s => typeOf(s) === 'equip' && needRepair(s)).map(s => ({ s, m: null }));
  for (const m of S.party) for (const e of equipList(m)) if (needRepair(e)) out.push({ s: e, m });
  return out;
}
// 破損：原價 30%；只是磨損：補多少耐久付多少（原價 10% × 缺的比例）。葛倫「修理費 −20%」
const baseRepairCost = s => repairCost(s);   // 別名：tabRepair 裡面有同名的區域函式（米洛顧店時加價）
function repairCost(s) {
  const p = ITEMS[s.id].price;
  const c = s.g === 0 ? Math.max(5, Math.ceil(p * 0.3)) : Math.max(1, Math.ceil(p * 0.1 * (durMax(s) - durOf(s)) / durMax(s)));
  return hasCraft('repairCost') ? Math.max(1, Math.ceil(c * 0.8)) : c;
}
// 修好：耐久補滿；破損的會重新決定品級（fine＝葛倫「巧手修復」：精良以上 15% → 30%）。回傳新品級（只是補耐久回傳 null）
function doRepair(s, fine = false) {
  delete s.dur;
  if (s.g !== 0) return null;
  const x = Math.random(), good = fine ? 0.3 : 0.15;
  const g = ITEMS[s.id].repairRare && x < 0.02 ? 3 : x < good ? 2 : 1;
  s.g = g; s.aff = rollAffixes(g);
  return g;
}
// 分解得到的素材（bonus＝葛倫「多拆一點」：30% 多 1 個）
function salvageOut(s, bonus = false) {
  const got = ITEMS[s.id].salvage.map(([k, c]) => makeStack(k, c, { q: s.g >= 2 ? 2 : 1 }));
  if (bonus && Math.random() < 0.3) got[Math.floor(Math.random() * got.length)].n++;
  return got;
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
// 馬可的行程（告示板、他自己的台詞用）
function marcoSchedule() {
  const d = S.day % MARCO_CYCLE;
  return marcoHere() ? { here: true, days: MARCO_STAY - d } : { here: false, days: MARCO_CYCLE - d };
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

// ---------- 睡覺：旅館、艾倫的家 ----------
// 睡到隔天早上 7 點：站著的人 HP、MP 全滿、解毒；倒下的人要去教會
async function sleepUntilMorning(where) {
  S.busy = true;
  await fadeTo(1, 500);
  if (S.minutes >= 7 * 60) S.day++;
  S.minutes = 7 * 60;
  const downed = [];
  for (const m of S.party) {
    if (m.hp <= 0) { downed.push(heroName(m)); continue; }
    const st = heroStats(m); m.hp = st.hp; m.mp = st.mp; delete m.poison;
  }
  for (const n of S.npcs) { n.path = null; n.target = null; }
  await fadeTo(0, 500); S.busy = false;
  sfx('heal');
  await say(null, [`${where}睡了一晚。早上了，精神飽滿！`, ...(downed.length ? [`（${downed.join('、')}還倒著，要去教會才能救起來）`] : [])]);
}
const INN_PRICE = 30;
async function innMenu() {
  const i = await choose(`旅館「月眠亭」：「歡迎！住一晚 ${INN_PRICE} G，附早餐喔。」`, [`住一晚（${INN_PRICE} G）`, '不用了']);
  if (i !== 0) return;
  if (S.gold < INN_PRICE) return say(null, ['「哎呀，錢好像不太夠呢……」']);
  S.gold -= INN_PRICE; sfx('coin');
  await sleepUntilMorning('在旅館');
}
// 艾倫的家：① 清理（只要錢）→ 可以睡覺；② 修屋頂和牆、③ 擺設（之後：錢＋素材＋村民的小任務）
const HOME_CLEAN = 100;
async function homeMenu() {
  const st = S.flags.home || 0;
  if (st === 0) {
    await say(null, ['這是你的家……說是家，其實是村長借你的破木屋。', '屋頂破了好幾個洞，地上全是灰塵，窗戶也用木板釘死了。']);
    const i = await choose(`要花 ${HOME_CLEAN} G 請人幫忙清理嗎？（清理好就能在這裡睡覺）`, [`清理（${HOME_CLEAN} G）`, '先不要']);
    if (i !== 0) return;
    if (S.gold < HOME_CLEAN) return say(null, ['錢不夠……先去賺點錢吧。']);
    S.gold -= HOME_CLEAN; S.flags.home = 1; sfx('levelup');
    return say(null, ['掃掉灰塵、搬走破掉的木板，總算有個能睡覺的地方了。', '（之後可以免費在家裡睡覺。屋頂和牆壁還要再修）']);
  }
  const next = st === 1 ? '修屋頂和牆壁（之後開放）' : st === 2 ? '布置房間（之後開放）' : null;
  const opts = ['睡到早上（免費）', ...(next ? [next] : []), '離開'];
  const i = await choose('你的家。', opts);
  if (i === 0) return sleepUntilMorning('在家裡');
  if (next && i === 1) return say(null, ['要修房子，除了錢，還需要木材、礦石這些素材，', '也得找村民幫忙才行。（這部分之後開放）']);
}
