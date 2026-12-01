// ============================================================
// 選單、存檔、讀檔
// 存檔只能在教會（之後加旅館），三個存檔位，存在瀏覽器裡
// ============================================================
const SAVE_SLOTS = 3;
const saveKey = i => 'jrpg-save-' + i;

// ---------- 通用選單：choose(標題, [選項...]) → 回傳選到第幾個（取消回傳 -1） ----------
// 選項可以是文字，或 { label, sub, disabled }
function choose(title, options, canCancel = true) {
  return new Promise(done => {
    const el = $('choice'), list = $('choice-list');
    $('choice-title').textContent = title || '';
    $('choice-title').style.display = title ? '' : 'none';
    list.innerHTML = '';
    const items = options.map(o => typeof o === 'string' ? { label: o } : o);
    const finish = i => { S.choice = null; el.classList.add('hidden'); sfx(i < 0 ? 'back' : 'ok'); done(i); };
    items.forEach((it, i) => {
      const b = document.createElement('button'); b.className = 'b-item'; b.disabled = !!it.disabled;
      b.innerHTML = `<span>${it.label}</span><small>${it.sub || ''}</small>`;
      b.onclick = () => { if (!it.disabled) finish(i); };
      b.onmouseenter = () => { if (!it.disabled) { S.choice.sel = i; mark(); } };
      list.appendChild(b);
    });
    const mark = () => [...list.children].forEach((b, i) => b.classList.toggle('sel', i === S.choice.sel));
    S.choice = { items, sel: Math.max(0, items.findIndex(i => !i.disabled)), finish, mark, canCancel };
    el.classList.remove('hidden'); mark();
  });
}
function choiceKey(k) {
  const c = S.choice, n = c.items.length;
  const step = d => { let i = c.sel; do { i = (i + d + n) % n; } while (c.items[i].disabled && i !== c.sel); c.sel = i; c.mark(); sfx('cursor'); };
  if (['ArrowUp', 'w', 'ArrowLeft', 'a'].includes(k)) step(-1);
  else if (['ArrowDown', 's', 'ArrowRight', 'd'].includes(k)) step(1);
  else if ([' ', 'Enter', 'z', 'e'].includes(k)) { if (!c.items[c.sel].disabled) c.finish(c.sel); }
  else if (['Escape', 'x', 'Backspace'].includes(k) && c.canCancel) c.finish(-1);
}
// 對話框，看完才繼續
function say(name, pages, npc) {
  return new Promise(r => { openDialog(name, pages, npc); S.dialog.done = r; });
}

// ---------- 存檔內容 ----------
function readSave(i) {
  try { const s = localStorage.getItem(saveKey(i)); return s ? JSON.parse(s) : null; } catch (e) { return null; }
}
function hasAnySave() { for (let i = 1; i <= SAVE_SLOTS; i++) if (readSave(i)) return true; return false; }
function makeSave() {
  return {
    v: 2, savedAt: Date.now(), mapId: S.mapId,
    player: { x: S.player.x, y: S.player.y, dir: S.player.dir },
    minutes: S.minutes, day: S.day, flags: S.flags,
    party: S.party, left: S.left || {}, bag: S.bag, gold: S.gold, encounter: S.encounter,
    bagCap: S.bagCap, storage: S.storage, shops: S.shops, buyback: S.buyback, marco: S.marco, sortQ: !!S.sortQ,
    book: S.book || {}, rep: S.rep || {}, fallen: S.fallen || {}, spared: S.spared || [], dun: S.dun || {},
    npcs: S.npcs.map(n => ({ id: n.id, x: n.x, y: n.y, dir: n.dir, visible: n.visible, pi: n.pi || 0, map: n.map || 'village' })),
  };
}
function writeSave(i) {
  try { localStorage.setItem(saveKey(i), JSON.stringify(makeSave())); return true; } catch (e) { return false; }
}
function applySave(d) {
  S.minutes = d.minutes; S.day = d.day; S.flags = d.flags || {};
  S.party = d.party; S.left = d.left || {}; S.gold = d.gold; S.encounter = d.encounter || 600;
  // 舊版存檔的背包是 { herb: 3 } 這種格式，轉成新的
  S.bag = Array.isArray(d.bag) ? d.bag : Object.entries(d.bag || {}).filter(([k, n]) => ITEMS[k] && n > 0).map(([k, n]) => makeStack(k, n));
  S.bag = S.bag.filter(x => ITEMS[x.id]);
  S.bagCap = d.bagCap || BAG_START; S.storage = d.storage || []; S.shops = d.shops || {}; S.buyback = d.buyback || {}; S.marco = d.marco || null; S.sortQ = !!d.sortQ;
  S.book = d.book || {}; S.rep = d.rep || {}; S.fallen = d.fallen || {}; S.spared = d.spared || []; S.mobs = {}; S.lastMob = null;
  S.dun = d.dun || {}; S.mapCache = {};
  for (const n of S.npcs) n.inParty = S.party.some(m => m.id === n.id);
  for (const sn of d.npcs || []) { const n = S.npcs.find(x => x.id === sn.id); if (n) Object.assign(n, sn, { target: null, wait: 0 }); }
  useMap(d.mapId);
  Object.assign(S.player, d.player, { moving: false });
  resetTrail();
}
// 存檔位的說明文字：艾倫 Lv3　春 第2日 14:20　邊境村 艾爾菲
function slotLabel(i) {
  const d = readSave(i);
  if (!d) return { label: `存檔 ${i}`, sub: '（空）' };
  const m = d.party && d.party[0], mm = Math.floor(d.minutes), season = SEASONS[Math.floor(d.day / 30) % 4];
  const time = `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
  const when = new Date(d.savedAt), real = `${when.getMonth() + 1}/${when.getDate()} ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`;
  return { label: `存檔 ${i}　${m ? HEROES[m.id].name + ' Lv' + m.lv : ''}`, sub: `${season} 第${d.day % 30 + 1}日 ${time}　${MAPS[d.mapId].name}　（${real}）` };
}

// ---------- 教會 ----------
// 救瀕死免費；治療 HP／MP 看實際恢復多少收奉獻金；清傷痕另外收費（數字暫定）
const repMul = () => 1;   // 聲望倍率：聲望系統還沒做，先固定 ×1（之後：很好 0.7／普通 1／不好 1.5／很差 2）
function healCost() {
  let hp = 0, mp = 0;
  for (const m of S.party) { const st = heroStats(m); hp += st.hp - Math.max(m.hp, 1); mp += st.mp - m.mp; }
  return Math.ceil((hp * 0.2 + mp * 1) * repMul());
}
const scarCost = m => Math.ceil((m.scars || 0) * 30 * Math.max(1, m.lv / 5) * repMul());
async function churchHeal(elvin) {
  const downed = S.party.filter(m => m.hp <= 0), cost = healCost(), poisoned = S.party.some(m => m.poison);
  if (!downed.length && !cost && !poisoned) return say('神父 艾爾文', ['大家看起來都很健康。願光守護你們。'], elvin);
  const opts = [], acts = [];
  if (cost || poisoned) { opts.push(`全部治好（奉獻 ${cost} 金）`); acts.push('all'); }
  if (downed.length) { opts.push('只救起倒下的人（免費）'); acts.push('revive'); }
  opts.push('算了'); acts.push(null);
  const lines = [downed.length ? `${downed.map(m => HEROES[m.id].name).join('、')}倒下了……我先把他們救起來，這不用錢。` : '要治療嗎？']
    .concat(cost ? [`要把大家的傷和魔力都補滿的話，需要奉獻 ${cost} 金。（你有 ${S.gold} 金）`] : []);
  await say('神父 艾爾文', lines, elvin);
  const a = acts[await choose('治療', opts)];
  if (!a) return;
  if (a === 'all' && S.gold < cost) return say('神父 艾爾文', ['……奉獻金好像不太夠呢。', downed.length ? '倒下的人我還是可以免費救起來。' : '等手頭寬裕一點再來吧。'], elvin);
  for (const m of downed) m.hp = 1;
  if (a === 'all') { S.gold -= cost; for (const m of S.party) { const st = heroStats(m); m.hp = st.hp; m.mp = st.mp; delete m.poison; } }
  sfx('heal');
  await say(null, a === 'all' ? ['神父為大家祈禱，溫暖的光包住了身體……', '（HP、MP 全部回復了，身上的毒也解了）'] : ['神父把倒下的人扶了起來。', '（瀕死的隊友回到 1 HP。傷痕還在）']);
}
async function churchScars(elvin) {
  const list = S.party.filter(m => m.scars);
  await say('神父 艾爾文', ['傷痕是靈魂上的裂縫。再多幾道，就算是我也救不回來了。', '要清掉的話，需要舉行一個小小的儀式。'], elvin);
  const total = list.reduce((t, m) => t + scarCost(m), 0);
  const opts = list.map(m => `${HEROES[m.id].name}（傷痕 ${m.scars}）　${scarCost(m)} 金`);
  if (list.length > 1) opts.push(`全部（${total} 金）`);
  opts.push('算了');
  const k = await choose(`清除傷痕（你有 ${S.gold} 金）`, opts);
  if (k < 0 || k === opts.length - 1) return;
  const who = k < list.length ? [list[k]] : list, cost = who.reduce((t, m) => t + scarCost(m), 0);
  if (S.gold < cost) return say('神父 艾爾文', ['……奉獻金好像不太夠呢。'], elvin);
  S.gold -= cost; for (const m of who) delete m.scars;
  sfx('levelup');
  await say(null, [`神父低聲唸著禱詞……${who.map(m => HEROES[m.id].name).join('、')}身上的傷痕消失了。`]);
}
async function churchMenu(obj) {
  const elvin = S.npcs.find(n => n.id === 'elvin');
  await say(null, obj.text);
  while (true) {
    const scarred = S.party.some(m => m.scars);
    const opts = ['治療', ...(scarred ? ['清除傷痕'] : []), '買東西', '存檔', '存檔碼（匯出／匯入）', '離開'];
    const o = opts[await choose('教會', opts)];
    const i = ['治療', '存檔', '存檔碼（匯出／匯入）'].indexOf(o);
    if (o === '買東西') { const why = shopClosed('church'); if (why) await say(null, [why]); else await shopMenu('church'); continue; }
    if (o === '清除傷痕') { await churchScars(elvin); continue; }
    if (i === 0) {
      await churchHeal(elvin);
    } else if (i === 1) {
      const slot = await choose('要存在哪一格？', [1, 2, 3].map(slotLabel));
      if (slot < 0) continue;
      if (readSave(slot + 1)) {
        const ok = await choose(`存檔 ${slot + 1} 已經有資料了，要覆蓋嗎？`, ['覆蓋', '取消']);
        if (ok !== 0) continue;
      }
      if (writeSave(slot + 1)) { sfx('levelup'); await say(null, [`已經存在「存檔 ${slot + 1}」。`, '願光指引你的旅途。']); }
      else await say(null, ['存檔失敗了……（瀏覽器可能關閉了儲存功能，例如無痕模式）']);
    } else if (i === 2) {
      const j = await choose('存檔碼', ['匯出存檔碼', '匯入存檔碼']);
      if (j === 0) await exportCode();
      if (j === 1) {
        const d = await importCode(); if (!d) continue;
        const slot = await choose('匯入的存檔要放在哪一格？', [1, 2, 3].map(slotLabel));
        if (slot < 0) continue;
        if (readSave(slot + 1) && await choose(`存檔 ${slot + 1} 已經有資料了，要覆蓋嗎？`, ['覆蓋', '取消']) !== 0) continue;
        try { localStorage.setItem(saveKey(slot + 1), JSON.stringify(d)); await say(null, [`匯入完成，放在「存檔 ${slot + 1}」。`, '（要讀取的話：重新整理網頁，在標題畫面選「繼續」）']); }
        catch (e) { await say(null, ['存檔失敗了……']); }
      }
    } else return;
  }
}

// ---------- 標題畫面 ----------
async function titleStart() {
  initAudio();
  let load = null;
  $('btn-start').classList.add('hidden');
  while (true) {
    const has = hasAnySave();
    const i = await choose(null, [{ label: '繼續（讀取存檔）', disabled: !has }, '新的遊戲', '輸入存檔碼'], false);
    if (i === 1) break;
    if (i === 2) { const d = await importCode(); if (d) { load = d; break; } continue; }
    {
      const slot = await choose('讀取哪一個存檔？', [1, 2, 3].map(n => ({ ...slotLabel(n), disabled: !readSave(n) })));
      if (slot >= 0) { load = readSave(slot + 1); break; }
    }
  }
  $('title').classList.add('hidden');
  if (load) {
    applySave(load);
    startMusic(S.map.music);
    toast('讀取完成');
    return;
  }
  startMusic(S.map.music);
  if (Q.get('map')) return;
  setTimeout(() => openDialog(null, ['……', '（好亮。這裡是……哪裡？）', '（記得最後看到的是卡車的大燈……然後——）', '（總之，先四處看看吧。）']), 400);
}

// ---------- 存檔碼：把存檔變成一段文字，可以貼到別的裝置，或自己留著備份 ----------
function encodeSave(d) {
  const bytes = new TextEncoder().encode(JSON.stringify(d));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return 'JRPG1:' + btoa(bin);
}
function decodeSave(code) {
  try {
    code = code.trim().replace(/\s+/g, '');
    if (!code.startsWith('JRPG1:')) return null;
    const bin = atob(code.slice(6)), bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    const d = JSON.parse(new TextDecoder().decode(bytes));
    return d && d.v && d.party && MAPS[d.mapId] ? d : null;
  } catch (e) { return null; }
}
// 顯示文字框：mode = 'export'（顯示存檔碼）或 'import'（貼上存檔碼），回傳貼上的文字（取消 = null）
function codeBox(mode, text = '') {
  return new Promise(done => {
    const el = $('codebox'), ta = $('code-text');
    $('code-title').textContent = mode === 'export' ? '存檔碼（複製起來，貼到別的裝置就能接著玩）' : '把存檔碼貼在這裡';
    ta.value = text; ta.readOnly = mode === 'export';
    $('code-copy').classList.toggle('hidden', mode !== 'export');
    $('code-dl').classList.toggle('hidden', mode !== 'export');
    $('code-ok').textContent = mode === 'export' ? '關閉' : '讀取';
    $('code-cancel').classList.toggle('hidden', mode === 'export');
    $('code-msg').textContent = '';
    S.choice = { items: [], codebox: true };   // 擋住其他按鍵
    el.classList.remove('hidden');
    if (mode === 'import') setTimeout(() => ta.focus(), 50);
    const close = v => { el.classList.add('hidden'); S.choice = null; done(v); };
    $('code-ok').onclick = () => { sfx('ok'); close(mode === 'export' ? '' : ta.value); };
    $('code-cancel').onclick = () => { sfx('back'); close(null); };
    $('code-copy').onclick = async () => {
      try { await navigator.clipboard.writeText(ta.value); $('code-msg').textContent = '已經複製了！'; }
      catch (e) { ta.select(); $('code-msg').textContent = '請長按或按 Ctrl+C 手動複製'; }
    };
    $('code-dl').onclick = () => {
      const a = document.createElement('a'), d = new Date();
      a.href = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' }));
      a.download = `jrpg-存檔-${d.getMonth() + 1}${String(d.getDate()).padStart(2, '0')}.txt`; a.click();
      $('code-msg').textContent = '已經下載了';
    };
  });
}
async function exportCode() {
  const slot = await choose('要匯出哪一格？', [{ label: '目前的進度', sub: '（現在這一刻）' }, ...[1, 2, 3].map(n => ({ ...slotLabel(n), disabled: !readSave(n) }))]);
  if (slot < 0) return;
  await codeBox('export', encodeSave(slot === 0 ? makeSave() : readSave(slot)));
}
async function importCode() {
  while (true) {
    const text = await codeBox('import');
    if (text === null) return null;
    const d = decodeSave(text);
    if (d) return d;
    await say(null, ['這段存檔碼讀不出來……', '請確認有沒有完整複製（開頭是「JRPG1:」）。']);
  }
}
