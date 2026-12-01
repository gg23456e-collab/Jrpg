// ============================================================
// 地下城：地面與牆、物件（寶箱、樓梯、陷阱、機關、存檔點、傳送陣）、黑暗與光
// 地圖資料在 ruin.js
// ============================================================
const DTILE = { floor: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]], face: [0, 1], torch: [1, 1], rune: [2, 1], top: [3, 1],
  N: [0, 2], S: [1, 2], W: [2, 2], E: [3, 2], NW: [4, 2], NE: [5, 2], SW: [6, 2], SE: [7, 2], iNW: [0, 3], iNE: [1, 3], iSW: [2, 3], iSE: [3, 3] };
const SPIKE_PERIOD = 2.2, SPIKE_UP = 0.9;
const nowMin = () => S.minutes + S.day * 1440;
const dunState = d => (S.dun = S.dun || {}, S.dun[d] = S.dun[d] || { left: null, seeded: false, chests: {} });

// 哪些格子是地板
function dungeonGrid(map) {
  const f = new Set(), k = (x, y) => x + ',' + y;
  for (const [x0, y0, x1, y1] of map.rooms) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f.add(k(x, y));
  if (map.secret && S.flags[map.secret.flag]) f.add(k(map.secret.x, map.secret.y));
  if (map.bigDoor && S.flags[map.bigDoor.flag]) for (const [x, y] of map.bigDoor.tiles) f.add(k(x, y));
  for (const o of map.objs) if (o.t === 'door' && S.flags[o.flag]) f.add(k(o.x, o.y));
  return f;
}
function bakeDungeon(map) {
  const W = map.w, H = map.h, floor = dungeonGrid(map), k = (x, y) => x + ',' + y;
  const isF = (x, y) => floor.has(k(x, y)), isW = (x, y) => !isF(x, y);
  const [c, g] = makeCanvas(W * T, H * T), src = IMG.ruinTiles;
  const put = (t, x, y) => g.drawImage(src, t[0] * T, t[1] * T, T, T, x * T, y * T, T, T);
  const torch = new Set(map.torch.map(([x, y]) => k(x, y))), rune = new Set(map.rune.map(([x, y]) => k(x, y)));
  const blocked = new Set();
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const r = rnd();
    if (isF(x, y)) {
      put(DTILE.floor[r < 0.7 ? Math.floor(r / 0.7 * 4) : r < 0.85 ? 4 : 5], x, y);
      const w = isW(x - 1, y), e = isW(x + 1, y), s = isW(x, y + 1);
      if (s && w) put(DTILE.SW, x, y); else if (w) put(DTILE.W, x, y);
      if (s && e) put(DTILE.SE, x, y); else if (e) put(DTILE.E, x, y);
      if (s && !w && !e) put(DTILE.S, x, y);
      if (!w && !s && isW(x - 1, y + 1)) put(DTILE.iSW, x, y);
      if (!e && !s && isW(x + 1, y + 1)) put(DTILE.iSE, x, y);
      if (isW(x, y - 1)) { const gr = g.createLinearGradient(0, y * T, 0, y * T + 8); gr.addColorStop(0, 'rgba(8,10,20,0.55)'); gr.addColorStop(1, 'rgba(8,10,20,0)'); g.fillStyle = gr; g.fillRect(x * T, y * T, T, 8); }
    } else {
      blocked.add(k(x, y));
      if (isF(x, y + 1)) put(torch.has(k(x, y)) ? DTILE.torch : rune.has(k(x, y)) || (map.secret && map.secret.x === x && map.secret.y === y) ? DTILE.rune : DTILE.face, x, y);
      else put(DTILE.top, x, y);
    }
  }
  if (map.barrier && !S.flags[map.barrier.flag]) for (const [x, y] of map.barrier.tiles) blocked.add(k(x, y));
  return { canvas: c, blocked };
}
// 物件：把 ruin.js 的 objs 變成跟村子一樣的物件（有圖、位置、碰撞框）
function dungeonObjects(map, mapId) {
  const list = [];
  const add = (o, extra = {}) => {
    const def = DOBJ[o.t] || {}, key = extra.img !== undefined ? extra.img : def.img, im = key ? IMG[key] : null;
    const w = im ? im.width : T, h = im ? im.height : T, fx = (o.x + 0.5) * T;
    let fy = (o.y + 0.9) * T;
    if (def.flat) fy = (o.y + 1) * T - Math.max(0, (T - h) / 2);
    if (def.wall) fy = (o.y + 1) * T + 2;
    let box = [fx - w * 0.38, fy - Math.min(h * 0.4, 22), w * 0.76, Math.min(h * 0.4, 22) - 2];
    if (o.t === 'pillar' || o.t === 'pillar-broken' || o.t === 'statue' || o.t === 'brazier') box = [fx - 11, fy - 14, 22, 12];
    if (o.t === 'knight') box = [fx - 20, fy - 16, 40, 14];
    if (def.flat || def.wall) box = [0, 0, 0, 0];
    // 調查用的範圍：牆上的門、地上的魔法陣（碰撞另外算）
    const tw = def.big ? 2 : 1, ibox = def.wall || o.t === 'save' ? [Math.floor(o.x - (tw - 1) / 2) * T, Math.floor(o.y) * T, T * tw, T] : null;
    list.push({ ...o, ...extra, kind: def.flat ? 'flat' : 'prop', im, w, h, fx, fy, box, ibox, light: def.light, dobj: o.t });
  };
  for (const o of map.objs) {
    if (o.t === 'circle' && !S.flags[o.flag]) continue;
    if (o.t === 'door' && S.flags[o.flag]) continue;
    if (o.t === 'bigdoor' && S.flags[o.flag]) continue;
    if (o.t === 'chest') { add(o, { img: S.flags['chest_' + o.id] ? 'chest-open' : 'chest', act: openChest }); continue; }
    if (o.t === 'door') { add(o, { act: doorAct }); continue; }
    if (o.t === 'bigdoor') { add(o, { act: bigDoorAct }); continue; }
    if (o.t === 'altar') { add(o, { act: altarAct }); continue; }
    if (o.t === 'save') { add(o, { act: dungeonSaveMenu }); continue; }
    if (o.t === 'knight') { add(o, S.flags.ruin_boss ? { img: 'rubble', act: knightAct } : { act: knightAct, glowIm: IMG.guardian_statue_lit }); continue; }
    add(o);
  }
  // 隨機寶箱（跟著怪物一起重生）
  const ch = map.dungeon && dunState(map.dungeon).chests[mapId] || [];
  ch.forEach((c, i) => add({ t: 'chest', x: c.x, y: c.y, rnd: i }, { img: c.open ? 'chest-open' : 'chest', act: openRandomChest }));
  // 牆上的字、可以調查的符文牆（看不見的物件，只用來調查）
  const wallSpot = (x, y, extra) => list.push({ x, y, kind: 'flat', im: null, w: T, h: T, fx: (x + 0.5) * T, fy: (y + 1) * T, box: [x * T, y * T, T, T], hidden: true, ...extra });
  for (const [key, tx] of Object.entries(map.texts || {})) { const [x, y] = key.split(',').map(Number); wallSpot(x, y, { text: RUIN_TEXT[tx] }); }
  if (map.secret && !S.flags[map.secret.flag]) wallSpot(map.secret.x, map.secret.y, { act: secretAct, glow: true });
  return list;
}
function dungeonBuild(map, mapId) {
  const g = bakeDungeon(map);
  return { ground: g.canvas, blocked: g.blocked, objects: dungeonObjects(map, mapId) };
}
// 機關動了：重畫這張地圖（還有同一座地下城的其他層）
function dungeonRefresh() {
  for (const id in MAPS) if (MAPS[id].dungeon && MAPS[id].dungeon === S.map.dungeon) delete S.mapCache[id];
  const p = { ...S.player }; useMap(S.mapId); Object.assign(S.player, p);
}

// ---------- 寶箱 ----------
async function giveLoot(loot) {
  const got = [];
  for (const [id, n, g] of loot) {
    if (id === 'gold') { S.gold += n; got.push(`${n} 金幣`); continue; }
    const s = makeStack(id, n, g ? { g } : {}); const left = addItem(s);
    got.push(itemName(s) + (n > 1 ? ` ×${n}` : ''));
    if (left) { S.overflow = (S.overflow || []).concat([{ ...s, n: left }]); }
  }
  sfx('rare');
  await say(null, ['打開了寶箱！', '獲得：' + got.join('、')]);
  if (S.overflow) await handleOverflow();
}
async function openChest(o) {
  if (S.flags['chest_' + o.id]) return say(null, ['寶箱是空的。']);
  S.flags['chest_' + o.id] = true; o.im = IMG['chest-open']; sfx('equip');
  await giveLoot(o.loot);
}
const RANDOM_LOOT = [[['herb', 2], 3], [['potion', 1], 2], [['antidote', 1], 2], [['gold', 30], 2], [['gel', 2], 1], [['cider', 1], 1.5], [['firescroll', 1], 0.6], [['curescroll', 1], 0.6]];
async function openRandomChest(o) {
  const c = dunState(S.map.dungeon).chests[S.mapId][o.rnd];
  if (c.open) return say(null, ['寶箱是空的。']);
  c.open = true; o.im = IMG['chest-open']; sfx('equip');
  const sum = RANDOM_LOOT.reduce((s, x) => s + x[1], 0); let r = Math.random() * sum, it = RANDOM_LOOT[0][0];
  for (const [l, w] of RANDOM_LOOT) if ((r -= w) <= 0) { it = l; break; }
  await giveLoot([it]);
}
// ---------- 機關 ----------
async function secretAct() {
  await say(null, ['這面牆的符文，比其他地方亮一點……', '好像在等人碰它。']);
  if (await choose('要碰碰看嗎？', ['碰符文', '算了']) !== 0) return;
  S.flags[S.map.secret.flag] = true; sfx('charge'); S.quake = 0.5;
  await wait(500); sfx('thud');
  dungeonRefresh();
  await say(null, ['轟隆隆……', '牆壁沉進地裡，後面出現一個小房間！']);
}
async function doorAct(o) {
  if (S.flags[o.flag]) return;
  if (o.side === 'far') return say(null, ['厚重的門。', '好像從另一邊閂住了，打不開。']);
  await say(null, ['門閂在這一邊。']);
  if (await choose('要拉開門閂嗎？', ['拉開', '算了']) !== 0) return;
  S.flags[o.flag] = true; sfx('anvil');
  dungeonRefresh();
  await say(null, ['嘎——門打開了。', '後面的樓梯好像通往上面……（打通了一條捷徑）']);
}
async function altarAct(o) {
  if (S.flags[o.flag]) return say(null, ['水晶靜靜地發著光。', '遠處的結界已經消失了。']);
  await say(null, ['石台上放著一顆藍色的水晶。', '水晶裡好像有東西在流動。']);
  if (await choose('要觸碰水晶嗎？', ['觸碰', '算了']) !== 0) return;
  S.flags[o.flag] = true; sfx('levelup'); S.flashMap = 1;
  dungeonRefresh();
  await say(null, ['水晶亮了起來！', '遠處傳來「嗡——」的聲音……結界好像消失了。']);
}
async function bigDoorAct(o) {
  await say(null, ['巨大的木門。門縫裡吹出冰冷的風。', '門後面，有很強大的東西在等著。']);
  if (await choose('要進去嗎？', ['進去', '還沒準備好']) !== 0) return;
  S.flags[o.flag] = true; sfx('anvil'); S.quake = 0.6;
  dungeonRefresh();
}
async function knightAct() {
  if (S.flags.ruin_boss) return say(null, ['碎成一地的石頭。', '騎士最後的命令，終於結束了。']);
  startBossFight();
}
// ---------- 頭目：走近雕像，雕像醒過來 ----------
async function startBossFight() {
  if (S.bossStarting) return;
  S.bossStarting = true; S.busy = true; S.keys.clear(); S.input.x = S.input.y = 0;
  const seen = !!S.flags.ruin_boss_seen, fast = seen ? 0.5 : 1;
  // 畫面震動、天花板掉灰塵
  sfx('thud'); S.quake = 1.4 * fast; S.dust = 1;
  await wait(900 * fast);
  // 裂縫一條一條亮起藍光，眼睛亮起來
  sfx('charge');
  const t0 = performance.now(); while (performance.now() - t0 < 1300 * fast) { S.statueGlow = (performance.now() - t0) / (1300 * fast); await wait(16); }
  S.statueGlow = 1; sfx('alert'); S.quake = 0.3;
  await wait(400);
  S.busy = false;
  await say('遺跡守衛', ['……入侵者。', '直到最後一人倒下，此門不開。']);
  S.busy = true;
  // 藍光轉場（不閃白光）
  sfx('encounter');
  await fadeTo(1, 700, '#0b1a3a');
  S.dust = 0; S.statueGlow = 0;
  startBattle(['guardian'], { boss: { title: '遺跡守衛', sub: '銀鷹騎士團最後的守門人', seenFlag: 'ruin_boss_seen' }, music: 'boss' });
  await fadeTo(0, 400, '#0b1a3a');
  S.busy = false; S.bossStarting = false;
}
async function bossDefeated() {
  S.flags.ruin_boss = true;
  dungeonRefresh();
  sfx('levelup'); S.flashMap = 1;
  await say(null, ['守衛碎成了一地的石頭。', '……大廳深處，亮起了一個藍色的魔法陣。', '（站上魔法陣，可以直接回到遺跡入口；之後也能從入口傳送回來）']);
}
async function dungeonSaveMenu() {
  await say(null, ['地上的魔法陣發著溫暖的光。', '站在上面，覺得全身都輕鬆了。']);
  for (const m of S.party) { const st = heroStats(m); m.hp = st.hp; m.mp = st.mp; delete m.poison; }
  sfx('heal'); toast('HP、MP 全部回復了');
  while (true) {
    const o = await choose('魔法陣', ['存檔', '離開']);
    if (o !== 0) return;
    const slot = await choose('要存在哪一格？', [1, 2, 3].map(slotLabel));
    if (slot < 0) continue;
    if (readSave(slot + 1) && await choose(`存檔 ${slot + 1} 已經有資料了，要覆蓋嗎？`, ['覆蓋', '取消']) !== 0) continue;
    if (writeSave(slot + 1)) { sfx('levelup'); await say(null, [`已經存在「存檔 ${slot + 1}」。`]); }
    else await say(null, ['存檔失敗了……']);
    return;
  }
}
// ---------- 踩到東西：樓梯、尖刺、傳送陣 ----------
const spikeUp = o => ((performance.now() / 1000 + o.ph * SPIKE_PERIOD) % SPIKE_PERIOD) < SPIKE_UP;
function dungeonStep() {
  if (!S.map.dungeon) return false;
  const p = S.player, tx = Math.floor(p.x / T), ty = Math.floor((p.y - 3) / T), here = tx + ',' + ty;
  // 走近頭目的雕像：開打
  if (!S.flags.ruin_boss) { const k = S.objects.find(o => o.dobj === 'knight'); if (k && Math.hypot(p.x - k.fx, p.y - k.fy) < 2.6 * T) { startBossFight(); return true; } }
  if (S.stepLock && S.stepLock !== here) S.stepLock = null;
  S.spikeInv = Math.max(0, (S.spikeInv || 0) - 1 / 60);
  for (const o of S.objects) {
    if (o.kind !== 'flat' || o.hidden) continue;
    const ox = Math.floor(o.x), oy = Math.floor(o.y);
    if (ox !== tx || oy !== ty) continue;
    if (o.dobj === 'spikes' && spikeUp(o) && !S.spikeInv) { spikeHit(); continue; }
    if (S.stepLock === here) continue;
    if (o.to || o.warp) { S.stepLock = here; useStairs(o); return true; }
  }
  return false;
}
function spikeHit() {
  S.spikeInv = 1.2; sfx('hit'); S.mapHurt = 0.5; S.quake = 0.25;
  for (const m of S.party) { const st = heroStats(m), d = Math.max(1, Math.round(st.hp * 0.08)); if (m.hp > 1) m.hp = Math.max(1, m.hp - d); }
  toast('被尖刺刺到了！');
}
async function useStairs(o) {
  if (o.ask) { S.keys.clear(); const ok = await say(null, o.ask).then(() => choose('', ['下去', '再想想'])); if (ok !== 0) { S.player.y -= 10; return; } }
  if (o.warp) { sfx('charge'); S.flashMap = 0.8; }
  changeMap(o.to || o.warp, o.at);
}
// 進出地下城：離開後過一段時間，怪物和隨機寶箱才會重生
function dungeonTransit(fromMap, toMap) {
  const a = fromMap.dungeon, b = toMap.dungeon;
  if (a && a !== b) dunState(a).left = nowMin();
  if (b && a !== b) {
    const st = dunState(b);
    if (!st.seeded || (st.left != null && nowMin() - st.left >= DUNGEON_RESPAWN)) dungeonReseed(b);
    st.left = null;
  }
}
function dungeonReseed(d) {
  const st = dunState(d); st.seeded = true; st.chests = {};
  for (const id in MAPS) {
    const m = MAPS[id]; if (m.dungeon !== d) continue;
    if (S.mobs) delete S.mobs[id];
    const spots = [...(m.randomChests || [])].sort(() => Math.random() - 0.5).slice(0, m.randomCount || 0);
    st.chests[id] = spots.map(([x, y]) => ({ x, y, open: false }));
    delete S.mapCache[id];
  }
}
// ---------- 畫面：黑暗、光、陷阱、傳送陣 ----------
function drawFlatExtra(o) {
  const t = performance.now() / 1000;
  if (o.dobj === 'spikes') { const im = IMG[spikeUp(o) ? 'spikes-on' : 'spikes-off']; ctx.drawImage(im, Math.round(o.fx - im.width / 2), Math.round(o.fy - im.height)); return true; }
  if (o.dobj === 'save' || o.dobj === 'circle') {
    const gold = o.dobj === 'save', c1 = gold ? '255,215,110' : '120,190,255';
    const cx = o.fx, cy = o.fy - T / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.55);
    for (let i = 0; i < 2; i++) { ctx.strokeStyle = `rgba(${c1},${0.55 + 0.25 * Math.sin(t * 3 + i)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 20 - i * 7, 0, Math.PI * 2); ctx.stroke(); }
    ctx.rotate(t * 0.6); ctx.strokeStyle = `rgba(${c1},0.7)`; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); ctx.lineTo(Math.cos(a + 2.1) * 13, Math.sin(a + 2.1) * 13); }
    ctx.stroke(); ctx.restore();
    if (Math.random() < 0.15) (S.sparks = S.sparks || []).push({ x: cx + (Math.random() - 0.5) * 30, y: cy + (Math.random() - 0.5) * 10, t: 0, c: gold ? '#ffe9a0' : '#bfe0ff' });
    return true;
  }
  return false;
}
function drawBarrier(map) {
  if (!map.barrier || S.flags[map.barrier.flag]) return;
  const t = performance.now() / 1000;
  for (const [x, y] of map.barrier.tiles) {
    const a = 0.35 + 0.15 * Math.sin(t * 4 + x);
    ctx.fillStyle = `rgba(110,180,255,${a})`; ctx.fillRect(x * T, y * T - 30, T, T + 30);
    ctx.fillStyle = `rgba(220,240,255,${a + 0.2})`;
    for (let i = 0; i < 4; i++) ctx.fillRect(x * T + ((i * 13 + t * 20) % T), y * T - 30 + ((i * 29 + t * 35) % (T + 30)), 2, 6);
  }
}
let darkC = null;
function drawDungeonLight() {
  const vw = Math.ceil(cv.width / S.scale), vh = Math.ceil(cv.height / S.scale), t = performance.now() / 1000;
  if (!darkC || darkC[0].width !== vw || darkC[0].height !== vh) darkC = makeCanvas(vw, vh);
  const [c, g] = darkC, ox = S.cam.x, oy = S.cam.y;
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, vw, vh);
  g.fillStyle = `rgba(4,6,16,${S.map.dark})`; g.fillRect(0, 0, vw, vh);
  g.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, k = 1) => { const gr = g.createRadialGradient(x - ox, y - oy, 0, x - ox, y - oy, r); gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - ox - r, y - oy - r, r * 2, r * 2); };
  const lights = [];
  hole(S.player.x, S.player.y - 20, 120, 0.85);
  for (const [x, y] of S.map.torch) { const f = 1 + Math.sin(t * 9 + x * 3) * 0.05 + Math.sin(t * 23 + y) * 0.03; hole((x + 0.5) * T, (y + 0.6) * T, 95 * f); lights.push([(x + 0.5) * T, (y + 0.45) * T, 46 * f, '255,170,80', 0.28]); }
  for (const [x, y] of S.map.rune) { hole((x + 0.5) * T, (y + 0.5) * T, 50, 0.6); lights.push([(x + 0.5) * T, (y + 0.5) * T, 26, '90,200,255', 0.22]); }
  if (S.map.secret && !S.flags[S.map.secret.flag]) { const x = S.map.secret.x, y = S.map.secret.y, k = 0.3 + 0.12 * Math.sin(t * 3); lights.push([(x + 0.5) * T, (y + 0.5) * T, 30, '120,230,255', k]); hole((x + 0.5) * T, (y + 0.5) * T, 55, 0.7); }
  for (const o of S.objects) {
    if (o.light) { const f = 1 + Math.sin(t * 8 + o.fx) * 0.06; hole(o.fx, o.fy - o.h + 10, 105 * f); lights.push([o.fx, o.fy - o.h + 12, 40 * f, '255,170,80', 0.3]); }
    if (o.dobj === 'altar') { const on = S.flags[o.flag]; hole(o.fx, o.fy - 30, on ? 110 : 60, on ? 1 : 0.6); lights.push([o.fx, o.fy - 34, on ? 40 : 22, '110,190,255', on ? 0.35 : 0.2]); }
    if (o.dobj === 'save' || o.dobj === 'circle') { hole(o.fx, o.fy - 24, 80, 0.8); lights.push([o.fx, o.fy - 24, 30, o.dobj === 'save' ? '255,215,110' : '120,190,255', 0.25]); }
  }
  if (S.map.barrier && !S.flags[S.map.barrier.flag]) for (const [x, y] of S.map.barrier.tiles) { hole((x + 0.5) * T, (y + 0.3) * T, 60, 0.7); }
  ctx.drawImage(c, ox, oy);
  // 暖色、藍色的光暈
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, col, a] of lights) { const gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  ctx.globalCompositeOperation = 'source-over';
  // 頭目醒來時：天花板掉灰塵
  if (S.dust) { for (let i = 0; i < 3; i++) (S.sparks = S.sparks || []).push({ x: ox + Math.random() * vw, y: oy + Math.random() * vh * 0.6, t: 0, c: '#9a98a8', fall: true }); }
  // 魔法陣的光點
  S.sparks = (S.sparks || []).filter(s => (s.t += 1 / 60) < 1);
  for (const s of S.sparks) { ctx.globalAlpha = 1 - s.t; ctx.fillStyle = s.c; ctx.fillRect(Math.round(s.x), Math.round(s.fall ? s.y + s.t * 60 : s.y - s.t * 18), s.fall ? 2 : 1, 2); }
  ctx.globalAlpha = 1;
}
