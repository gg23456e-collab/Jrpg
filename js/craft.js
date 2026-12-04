// ============================================================
// 製作（第一版）＋採集點
// 規則見 DESIGN.md §8.5「素材、品級與製作」和「製作系統：怎麼玩」
// - 找村裡的工匠做：葛倫（裝備；米洛顧店時也能做，大成功機率減半）、薩比（藥水）、艾爾文（卷軸）
// - 素材交出去、付手工費（售價約 25%，好感高打折）→ 排隊；只在工匠的工作時間做，交件時就算好哪天幾點能拿
// - 素材品質 → 分數（主料 70%、輔料 30%）→ 裝備數值加成、大成功（升一級）機率；沒升級有保底
// - 取件時才揭曉大成功
// ============================================================

// ---------- 新素材 ----------
Object.assign(ITEMS, {
  wildherb: { name: '野藥草', type: 'mat', cat: '藥草', price: 8, desc: '草原上採的藥草。藥水的主料' },
  dewherb: { name: '露水草', type: 'mat', cat: '藥草', price: 16, desc: '瀑布邊沾著水氣長大的藥草。藥效比較好' },
  copperore: { name: '銅礦', type: 'mat', cat: '金屬', price: 10, desc: '山腳挖到的銅。軟軟的，好加工' },
  ironore: { name: '鐵礦', type: 'mat', cat: '金屬', price: 20, desc: '山腳挖到的鐵。裝備的主料' },
  paper: { name: '樹皮紙', type: 'mat', cat: '紙', price: 6, desc: '粗糙的紙。卷軸的主料' },
  parchment: { name: '羊皮紙', type: 'mat', cat: '紙', price: 18, desc: '光滑耐用的紙。做出來的卷軸比較好' },
  ink: { name: '墨水', type: 'mat', cat: '墨水', price: 6, desc: '普通的墨水。卷軸的輔料' },
  manaink: { name: '魔力墨水', type: 'mat', cat: '墨水', price: 20, desc: '混了魔力粉末的墨水，微微發光' },
});
// 紙和墨水：艾爾文便宜賣普通的；馬可偶爾帶比較好的
SHOPS.church.sells.push('paper', 'ink');
if (typeof MARCO_POOL !== 'undefined') MARCO_POOL.push(['parchment', 3], ['manaink', 2]);

// ---------- 工匠 ----------
const CRAFTERS = {
  smith: { npc: 'smith', name: '葛倫', kind: '裝備', hours: [8, 18], line: '「材料拿來，我幫你打。急不得喔。」' },
  sabi: { npc: 'sabi', name: '薩比', kind: '藥水', hours: [7, 18], line: '「藥草要新鮮的喔。慢慢熬才有效。」' },
  elvin: { npc: 'elvin', name: '艾爾文', kind: '卷軸', hours: [6, 21], line: '「卷軸要一筆一筆寫，請耐心等候。」' },
};
const CRAFT_QUEUE = 3;
// 配方：mats 的每一格寫 cat（類別）或 id（指定素材）；role：main 主料／sub 輔料；h：要做幾個（工作）小時；n：做出幾個
const RECIPES = [
  { id: 'shortsword', by: 'smith', out: 'shortsword', h: 6, mats: [{ cat: '金屬', n: 2, role: 'main' }, { cat: '骨牙', n: 1, role: 'sub' }] },
  { id: 'buckler', by: 'smith', out: 'buckler', h: 6, mats: [{ cat: '金屬', n: 2, role: 'main' }, { cat: '皮革', n: 1, role: 'sub' }] },
  { id: 'leatherarmor', by: 'smith', out: 'leatherarmor', h: 7, mats: [{ cat: '皮革', n: 3, role: 'main' }, { cat: '骨牙', n: 1, role: 'sub' }] },
  { id: 'ironsword', by: 'smith', out: 'ironsword', h: 9, mats: [{ cat: '金屬', n: 4, role: 'main' }, { cat: '皮革', n: 1, role: 'sub' }] },
  { id: 'potion', by: 'sabi', out: 'potion', n: 2, h: 2, mats: [{ cat: '藥草', n: 2, role: 'main' }, { cat: '液體', n: 1, role: 'sub' }] },
  { id: 'antidote', by: 'sabi', out: 'antidote', n: 2, h: 1, mats: [{ cat: '藥草', n: 1, role: 'main' }, { cat: '黏液', n: 1, role: 'sub' }] },
  { id: 'curescroll', by: 'elvin', out: 'curescroll', h: 3, mats: [{ cat: '紙', n: 1, role: 'main' }, { id: 'slimecore', n: 1, role: 'main' }, { cat: '墨水', n: 1, role: 'sub' }] },
  { id: 'firescroll', by: 'elvin', out: 'firescroll', h: 4, mats: [{ cat: '紙', n: 1, role: 'main' }, { id: 'firecrystal', n: 1, role: 'main' }, { cat: '墨水', n: 1, role: 'sub' }] },
  // 進階配方：工匠好感到「熟人」（need 2）、「朋友」（need 3）時教
  { id: 'dagger', by: 'smith', out: 'dagger', h: 7, need: 2, mats: [{ id: 'horn', n: 1, role: 'main' }, { cat: '金屬', n: 1, role: 'main' }, { cat: '皮革', n: 1, role: 'sub' }] },
  { id: 'ironshield', by: 'smith', out: 'ironshield', h: 8, need: 2, mats: [{ cat: '金屬', n: 3, role: 'main' }, { cat: '皮革', n: 1, role: 'sub' }] },
  { id: 'chainmail', by: 'smith', out: 'chainmail', h: 10, need: 3, mats: [{ cat: '金屬', n: 5, role: 'main' }, { cat: '皮革', n: 2, role: 'sub' }] },
  { id: 'panacea', by: 'sabi', out: 'panacea', h: 3, need: 2, mats: [{ id: 'dewherb', n: 2, role: 'main' }, { cat: '液體', n: 1, role: 'sub' }] },
  { id: 'potionpot', by: 'sabi', out: 'potion', n: 4, h: 3, need: 3, name: '大鍋熬', mats: [{ cat: '藥草', n: 4, role: 'main' }, { cat: '液體', n: 1, role: 'sub' }] },
  { id: 'thunderscroll', by: 'elvin', out: 'thunderscroll', h: 6, need: 2, mats: [{ cat: '紙', n: 1, role: 'main' }, { id: 'horn', n: 1, role: 'main' }, { cat: '墨水', n: 1, role: 'sub' }] },
  { id: 'curebook', by: 'elvin', out: 'curescroll', n: 3, h: 6, need: 3, name: '祝福抄本', mats: [{ id: 'parchment', n: 1, role: 'main' }, { id: 'slimecore', n: 1, role: 'main' }, { id: 'manaink', n: 1, role: 'sub' }] },
];
const RECIPE_NEED = ['', '', '熟人', '朋友'];
const TEACH_LINES = {
  smith: n => [`你這小子也算熟客了。`, `${n}的做法，教你也無妨。材料自己準備啊！`],
  sabi: n => [`你常來陪老太婆聊天，送你一個方子吧。`, `${n}……以前我在學院也教過這個呢。`],
  elvin: n => [`你的心意，我感受到了。`, `${n}的寫法，原本只傳給教會的人……就當作是神的安排吧。`],
};
const crafterStage = c => typeof favorStage === 'function' ? favorStage(CRAFTERS[c].npc) : 1;
const recipeKnown = r => !r.need || crafterStage(r.by) >= r.need;
const recipeName = r => (r.name ? r.name + '：' : '') + ITEMS[r.out].name + (r.n > 1 ? ` ×${r.n}` : '');
// 新學會的配方（還沒教過的）
function craftNewlyTaught(c) {
  const Q = craftState(); Q.taught = Q.taught || {};
  const fresh = RECIPES.filter(r => r.by === c && r.need && recipeKnown(r) && !Q.taught[r.id]);
  for (const r of fresh) Q.taught[r.id] = true;
  return fresh;
}
const GREAT_BY_SCORE = [5, 5, 15, 30, 50];   // 分數 1～4 的大成功機率（%），中間照比例
const PITY_STEP = 5, GREAT_CAP = 90, BOOST_PCT = 10;

function craftState() {
  if (!S.craft) S.craft = { orders: [], pity: {}, seq: 0, best: true };
  return S.craft;
}
const absNow = () => S.day * 1440 + Math.floor(S.minutes);
const absText = t => { const d = Math.floor(t / 1440), m = t % 1440; return `${SEASONS[Math.floor(d / 30) % 4]} 第${d % 30 + 1}日 ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
// 從 start 開始，只在工作時間做 mins 分鐘，回傳做完的時間
function addWork(start, mins, [a, b]) {
  let t = start;
  while (mins > 0) {
    const m = t % 1440;
    if (m < a * 60) { t += a * 60 - m; continue; }
    if (m >= b * 60) { t += 1440 - m + a * 60; continue; }
    const step = Math.min(mins, b * 60 - m);
    t += step; mins -= step;
  }
  return t;
}
const crafterOf = n => n.id === 'milo' ? (miloShop() ? 'smith' : null) : Object.keys(CRAFTERS).find(k => CRAFTERS[k].npc === n.id) || null;
const craftWorker = c => c === 'smith' && miloShop() ? 'milo' : CRAFTERS[c].npc;
const craftOpen = c => inSpan(hourNow(), CRAFTERS[c].hours[0], CRAFTERS[c].hours[1]);

// 挑素材：每一格照品質排（先用好的／先用普通的），同一疊不會重複用
function pickMats(r, best = craftState().best) {
  const used = new Map(), out = [];
  for (const slot of r.mats) {
    const cands = S.bag.filter(s => !s.lock && typeOf(s) === 'mat' && (slot.id ? s.id === slot.id : ITEMS[s.id].cat === slot.cat))
      .sort((x, y) => best ? (y.q || 1) - (x.q || 1) : (x.q || 1) - (y.q || 1));
    let need = slot.n; const got = [];
    for (const s of cands) {
      const left = s.n - (used.get(s) || 0); if (left <= 0) continue;
      const k = Math.min(left, need); used.set(s, (used.get(s) || 0) + k); got.push({ s, n: k }); need -= k;
      if (!need) break;
    }
    out.push({ slot, got, ok: need === 0 });
  }
  return out;
}
const slotName = sl => sl.id ? ITEMS[sl.id].name : sl.cat;
function craftScore(picks) {
  const avg = role => { let q = 0, n = 0; for (const p of picks) if (p.slot.role === role) for (const g of p.got) { q += (g.s.q || 1) * g.n; n += g.n; } return n ? q / n : null; };
  const m = avg('main'), s = avg('sub');
  return m == null ? 1 : s == null ? m : m * 0.7 + s * 0.3;
}
const boostStack = () => S.bag.find(s => !s.lock && typeOf(s) === 'mat' && ITEMS[s.id].cat === '增益');
function greatChance(c, score, boost) {
  const i = Math.max(1, Math.min(4, score)), lo = Math.floor(i), f = i - lo;
  let p = GREAT_BY_SCORE[lo] + (lo < 4 ? (GREAT_BY_SCORE[lo + 1] - GREAT_BY_SCORE[lo]) * f : 0);
  p += craftState().pity[c] || 0;
  const st = crafterStage(c);
  p += st >= 3 ? 6 : st >= 2 ? 3 : 0;   // 工匠好感：熟人 +3%、朋友 +6%
  if (boost) p += BOOST_PCT;
  if (craftWorker(c) === 'milo') p *= 0.5;   // 米洛手藝還不夠
  return Math.min(GREAT_CAP, Math.round(p));
}
function craftFee(r) {
  const st = crafterStage(r.by);
  return Math.max(1, Math.ceil(ITEMS[r.out].price * 0.25 * (st >= 3 ? 0.8 : st >= 2 ? 0.9 : 1)));
}
const scoreBonus = score => Math.round((1 + 0.06 * (Math.max(1, score) - 1)) * 100) / 100;   // 裝備數值加成（分數 4 → +18%）
const queueOf = c => craftState().orders.filter(o => o.by === c);
function etaFor(r) {
  const q = queueOf(r.by), start = Math.max(absNow(), ...q.map(o => o.done));
  return addWork(start, r.h * 60, CRAFTERS[r.by].hours);
}

// ---------- 製作視窗 ----------
async function craftMenu(n) {
  const c = crafterOf(n); if (!c) return;
  const fresh = craftNewlyTaught(c);
  if (fresh.length) {
    const names = fresh.map(r => `「${recipeName(r)}」`).join('、');
    await say(n.name, n.id === 'milo' ? ['師、師傅說過，可以幫你做' + names + '！', '我會照師傅教的做的！'] : TEACH_LINES[c](names), n);
    sfx('levelup'); await say(null, [`學會了新的配方：${names}`]);
  }
  const holder = {}, proxy = { say: t => holder.real && holder.real.say(t) };
  const tabs = [tabCraft(c, n, proxy), tabPickup(c, n, proxy)];
  const start = queueOf(c).some(o => o.done <= absNow()) ? 1 : 0;
  await npcWindow({ title: `${CRAFTERS[c].name === '葛倫' && n.id === 'milo' ? '米洛' : CRAFTERS[c].name}的製作`, npc: n, accent: c === 'smith' ? 'smith' : c === 'elvin' ? 'church' : 'journal', start,
    money: () => `你的錢 <b>${S.gold}</b> G<br><small>排隊 ${queueOf(c).length}/${CRAFT_QUEUE}</small>`, tabs: tabs.map(t => wrapTab(t, holder)) });
}
function tabCraft(c, n, W) {
  const milo = craftWorker(c) === 'milo';
  return {
    name: '製作', sub: CRAFTERS[c].kind, line: milo ? '「我、我會照師傅教的做！大成功的機會可能……比較少。」' : CRAFTERS[c].line,
    extra: () => ({ label: `素材：${craftState().best ? '先用好的' : '先用普通的'}`, run: () => { craftState().best = !craftState().best; } }),
    items: () => RECIPES.filter(r => r.by === c && (recipeKnown(r) || !RECIPES.some(x => x.by === c && x.need && x.need < r.need && !recipeKnown(x)))).map(r => {
      if (!recipeKnown(r)) return { label: '<span style="opacity:.5">？？？</span>', right: `<span style="opacity:.6">「${RECIPE_NEED[r.need]}」時教</span>`, r, locked: true, off: true };
      const ok = pickMats(r).every(p => p.ok);
      return { label: (r.name ? `<small>${r.name}</small> ` : '') + pwLabel(makeStack(r.out, r.n || 1, { q: 1 })) + (r.n > 1 ? ` <small>×${r.n}</small>` : ''), right: ok ? `${r.h} 小時` : '<span style="opacity:.6">素材不夠</span>', r, off: !ok };
    }),
    empty: '還沒有會做的東西。',
    detail: (it, W2) => {
      if (it.locked) return `<b class="pw-n">？？？</b><span class="pw-d">還沒學會。跟${CRAFTERS[c].name}的關係到「${RECIPE_NEED[it.r.need]}」時，他會教你新的配方。</span><span class="pw-d" style="opacity:.7">（常常聊天、幫忙做委託，關係就會變好）</span>`;
      const r = it.r, picks = pickMats(r), ok = picks.every(p => p.ok), score = craftScore(picks);
      const boost = W2.pick === 1 && !!boostStack();
      let h = `<b class="pw-n">${recipeName(r)}</b>`;
      h += `<span class="pw-d">要用的素材：</span>` + picks.map(p => `<span class="pw-d">　${p.slot.role === 'main' ? '主料' : '輔料'}　${slotName(p.slot)} ×${p.slot.n}：${p.got.length ? p.got.map(g => `${itemName(g.s)}${g.n > 1 ? ' ×' + g.n : ''}`).join('、') : ''}${p.ok ? '' : `　<b style="color:#c0302a">還差 ${p.slot.n - p.got.reduce((t, g) => t + g.n, 0)}</b>`}</span>`).join('');
      if (!ok) return h;
      const proto = makeStack(r.out, 1, { g: 1, aff: [] });
      if (ITEMS[r.out].type === 'equip') { proto.cb = scoreBonus(score); h += `<span class="pw-d">預計數值：${statText(equipStats(proto))}${proto.cb > 1 ? `（素材加成 +${Math.round((proto.cb - 1) * 100)}%）` : ''}</span>`; }
      h += `<span class="pw-d">素材分數：${score.toFixed(1)}　大成功（升一級）：<b>${greatChance(c, score, boost)}%</b>${milo ? '（米洛做：機率減半）' : ''}</span>`;
      if (boostStack()) h += `<div class="pw-picks"><button class="pw-chip${W2.pick !== 1 ? ' on' : ''}" data-pick="0">不加增益素材</button><button class="pw-chip${W2.pick === 1 ? ' on' : ''}" data-pick="1">加一個${ITEMS[boostStack().id].name}（+${BOOST_PCT}%）</button></div>`;
      h += `<span class="pw-d">做 ${r.h} 小時 → 預計 <b>${absText(etaFor(r))}</b> 可以拿</span>`;
      return h;
    },
    action: (it, W2) => {
      if (it.locked) return null;
      const r = it.r, picks = pickMats(r), fee = craftFee(r), boost = W2.pick === 1 && !!boostStack();
      const why = !picks.every(p => p.ok) ? '素材不夠' : queueOf(c).length >= CRAFT_QUEUE ? `最多排 ${CRAFT_QUEUE} 件` : !craftOpen(c) ? `現在不是工作時間（${CRAFTERS[c].hours[0]}:00～${CRAFTERS[c].hours[1]}:00）` : S.gold < fee ? '錢不夠' : null;
      return { label: '交件', total: () => `手工費 <b>${fee}</b> G`, why, run: async () => {
        const score = craftScore(picks), chance = greatChance(c, score, boost), done = etaFor(r);
        for (const p of picks) for (const g of p.got) removeFrom(g.s, g.n);
        if (boost) removeFrom(boostStack(), 1);
        S.gold -= fee;
        const Q = craftState();
        Q.orders.push({ seq: ++Q.seq, by: c, rid: r.id, done, score: Math.round(score * 100) / 100, chance, milo: craftWorker(c) === 'milo' });
        sfx('coin');
        W.say(`好，交給${craftWorker(c) === 'milo' ? '米洛' : CRAFTERS[c].name}了。預計 ${absText(done)} 可以拿。`);
      } };
    },
  };
}
function tabPickup(c, n, W) {
  return {
    name: '取件', sub: '做好的東西', line: '做好的東西在這裡拿。還沒好的會寫預計時間。',
    items: () => queueOf(c).map(o => { const r = RECIPES.find(x => x.id === o.rid), ready = o.done <= absNow();
      return { label: pwLabel(makeStack(r.out, r.n || 1, { q: 1 })) + (r.n > 1 ? ` <small>×${r.n}</small>` : ''), right: ready ? '<b>做好了</b>' : absText(o.done), o, r, ready }; }),
    empty: '沒有訂單。',
    detail: it => `<b class="pw-n">${recipeName(it.r)}</b><span class="pw-d">${it.ready ? '做好了，可以拿了。' : `預計 ${absText(it.o.done)} 可以拿。`}</span><span class="pw-d">大成功機率：${it.o.chance}%（拿的時候揭曉）</span>`,
    action: it => {
      const r = it.r, proto = makeStack(r.out, r.n || 1, { g: 2 });
      return { label: '拿取', why: !it.ready ? '還沒做好' : roomFor(proto) < (r.n || 1) ? '背包放不下' : null, run: async () => {
        const res = craftCollect(it.o);
        sfx(res.great ? 'levelup' : 'coin');
        W.say(res.great ? `✨ 大成功！做出了 ${res.items.map(s => itemName(s) + (s.n > 1 ? ' ×' + s.n : '')).join('、')}！` : `拿到了 ${res.items.map(s => itemName(s) + (s.n > 1 ? ' ×' + s.n : '')).join('、')}。`);
      } };
    },
  };
}
// 取件：這時候才擲大成功（沒升級 → 保底 +5%，升級 → 歸零）
function craftCollect(o) {
  const Q = craftState(), r = RECIPES.find(x => x.id === o.rid), d = ITEMS[r.out];
  const great = Math.random() * 100 < o.chance;
  Q.pity[o.by] = great ? 0 : (Q.pity[o.by] || 0) + PITY_STEP;
  const g = great ? 2 : 1, items = [];
  if (d.type === 'equip') { const s = makeStack(r.out, 1, { g }); s.cb = scoreBonus(o.score); items.push(s); }
  else items.push(makeStack(r.out, r.n || 1, { g }));
  for (const s of items) addItem(s);
  Q.orders.splice(Q.orders.indexOf(o), 1);
  return { great, items };
}

// 冒險手記「任務」頁：訂單
function craftJournalItems() {
  return craftState().orders.map(o => { const r = RECIPES.find(x => x.id === o.rid), ready = o.done <= absNow();
    return { label: `【訂單】${recipeName(r)}`, right: ready ? '可以拿了' : absText(o.done), order: o, r }; });
}
const craftJournalDetail = it => `<span class="pw-d">交給：${it.order.milo ? '米洛' : CRAFTERS[it.order.by].name}</span><span class="pw-d">${it.order.done <= absNow() ? '做好了，去找他拿吧。' : `預計 ${absText(it.order.done)} 可以拿。`}</span>`;

// ============================================================
// 採集點：藥草（半天～1 天長回來）、礦脈（5～7 天）
// ============================================================
const GATHER = {
  f_herb1: { map: 'field', x: 10.4, y: 7.4, type: 'herb' },
  f_herb2: { map: 'field', x: 19.8, y: 14.2, type: 'herb' },
  f_herb3: { map: 'field', x: 7.6, y: 11.2, type: 'herb' },
  v_dew1: { map: 'village', x: 25.6, y: 6.0, type: 'dew' },
  v_dew2: { map: 'village', x: 29.4, y: 7.4, type: 'dew' },
  v_ore1: { map: 'village', x: 6.6, y: 5.4, type: 'ore' },
  v_ore2: { map: 'village', x: 11.3, y: 7.8, type: 'ore' },
};
const GATHER_TYPE = {
  herb: { img: 'herb-spot', empty: 'herb-spot-empty', regrow: [12, 24], verb: '採', yields: () => [['wildherb', 1 + (Math.random() < 0.5)]] },
  dew: { img: 'herb-spot', empty: 'herb-spot-empty', regrow: [12, 24], verb: '採', yields: () => [['dewherb', 1], ...(Math.random() < 0.4 ? [['wildherb', 1]] : [])] },
  ore: { img: 'ore-vein', empty: 'rock', regrow: [24 * 5, 24 * 7], verb: '挖', yields: () => [[Math.random() < 0.35 ? 'ironore' : 'copperore', 1 + (Math.random() < 0.5)]] },
};
const gatherReady = id => !S.gather || !S.gather[id] || S.gather[id] <= absNow();
async function gatherAt(o) {
  const id = o.gather, t = GATHER_TYPE[GATHER[id].type];
  if (!gatherReady(id)) return say(null, [t.verb === '挖' ? '礦脈被挖過了。要過好幾天才會再露出礦石。' : '藥草被採光了。過一陣子會再長出來。']);
  const got = t.yields().map(([k, n]) => makeStack(k, n));
  const lost = []; for (const s of got) { const left = addItem(s); if (left) lost.push(ITEMS[s.id].name); }
  if (lost.length === got.length) return say(null, ['背包滿了，放不下。']);
  S.gather = S.gather || {};
  const [a, b] = t.regrow; S.gather[id] = absNow() + Math.round((a + Math.random() * (b - a)) * 60);
  sfx(got.some(s => s.q >= 3) ? 'rare' : 'ok');
  await say(null, [`${t.verb}到了 ${got.map(s => itemName(s) + ' ×' + s.n).join('、')}。${lost.length ? `（${lost.join('、')}放不下）` : ''}`]);
}
// 放進地圖（地圖物件在進地圖時才建，所以這裡直接加到地圖資料裡）
for (const [id, g] of Object.entries(GATHER)) {
  const t = GATHER_TYPE[g.type];
  MAPS[g.map].objects.push({ img: t.img, x: g.x, y: g.y, kind: 'prop', gather: id, emptyImg: t.empty, act: o => gatherAt(o) });
}
// 畫的時候：還沒長回來 → 換成「採過」的圖；長好了 → 偶爾閃一下
function gatherImg(o) { return gatherReady(o.gather) ? IMG[o.img] : IMG[o.emptyImg] || IMG[o.img]; }
function drawGatherSpark(ctx, o) {
  if (!gatherReady(o.gather)) return;
  const t = performance.now() / 1000, ph = (t * 0.8 + (o.fx * 0.013)) % 1.6;
  if (ph > 0.6) return;
  const a = Math.sin(ph / 0.6 * Math.PI), x = o.fx - o.w * 0.2 + ((o.fx * 7) % 13), y = o.fy - o.h * 0.75;
  ctx.globalAlpha = a; ctx.fillStyle = '#fffbe0';
  ctx.fillRect(x - 1, y - 4, 2, 8); ctx.fillRect(x - 4, y - 1, 8, 2);
  ctx.globalAlpha = 1;
}
