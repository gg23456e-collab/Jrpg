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
    v: 1, savedAt: Date.now(), mapId: S.mapId,
    player: { x: S.player.x, y: S.player.y, dir: S.player.dir },
    minutes: S.minutes, day: S.day, flags: S.flags,
    party: S.party, bag: S.bag, gold: S.gold, encounter: S.encounter,
    npcs: S.npcs.map(n => ({ id: n.id, x: n.x, y: n.y, dir: n.dir, visible: n.visible, pi: n.pi || 0 })),
  };
}
function writeSave(i) {
  try { localStorage.setItem(saveKey(i), JSON.stringify(makeSave())); return true; } catch (e) { return false; }
}
function applySave(d) {
  S.minutes = d.minutes; S.day = d.day; S.flags = d.flags || {};
  S.party = d.party; S.bag = d.bag; S.gold = d.gold; S.encounter = d.encounter || 600;
  for (const sn of d.npcs || []) { const n = S.npcs.find(x => x.id === sn.id); if (n) Object.assign(n, sn, { target: null, wait: 0 }); }
  useMap(d.mapId);
  Object.assign(S.player, d.player, { moving: false });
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
async function churchMenu(obj) {
  const elvin = S.npcs.find(n => n.id === 'elvin');
  await say(null, obj.text);
  while (true) {
    const i = await choose('教會', ['休息（回復 HP、MP）', '存檔', '離開']);
    if (i === 0) {
      for (const m of S.party) { const st = heroStats(m); m.hp = st.hp; m.mp = st.mp; }
      sfx('heal');
      await say(null, ['你在長椅上靜靜休息了一會兒……', '（HP、MP 全部回復了）']);
    } else if (i === 1) {
      const slot = await choose('要存在哪一格？', [1, 2, 3].map(slotLabel));
      if (slot < 0) continue;
      if (readSave(slot + 1)) {
        const ok = await choose(`存檔 ${slot + 1} 已經有資料了，要覆蓋嗎？`, ['覆蓋', '取消']);
        if (ok !== 0) continue;
      }
      if (writeSave(slot + 1)) { sfx('levelup'); await say(null, [`已經存在「存檔 ${slot + 1}」。`, '願光指引你的旅途。']); }
      else await say(null, ['存檔失敗了……（瀏覽器可能關閉了儲存功能，例如無痕模式）']);
    } else return;
  }
}

// ---------- 標題畫面 ----------
async function titleStart() {
  initAudio();
  let load = null;
  if (hasAnySave()) {
    $('btn-start').classList.add('hidden');
    while (true) {
      const i = await choose(null, ['繼續（讀取存檔）', '新的遊戲'], false);
      if (i === 1) break;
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
