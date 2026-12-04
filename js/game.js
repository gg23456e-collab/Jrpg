// ============================================================
// 主程式：載入、移動、碰撞、NPC 作息、對話、時鐘、晝夜、音樂
// ============================================================
const $ = id => document.getElementById(id);
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
const cv = $('game'), ctx = cv.getContext('2d');
const IMG = {};
const SPEED = 132;           // 主角每秒走幾像素
const DAY_SECONDS = 30 * 60; // 遊戲裡一天 = 現實 30 分鐘
const FRAME = [0, 1, 2, 1];  // 走路動畫順序（1 是站著）
const DIR_ROW = { down: 0, left: 1, right: 2, up: 3 };

// ---------- 載入素材 ----------
const FILES = {
  grassDirt: 'assets/tiles/grass-dirt.png', dirtPath: 'assets/tiles/dirt-path.png', pond: 'assets/tiles/pond.png', river: 'assets/tiles/river.png', cliff: 'assets/tiles/cliff.png',
  allen: 'assets/chars/allen-walk.png', chief: 'assets/chars/chief-walk.png', smith: 'assets/chars/smith-walk.png',
  tavernkeeper: 'assets/chars/tavernkeeper-walk.png', priest: 'assets/chars/priest-walk.png', guard: 'assets/chars/guard-walk.png',
  merchant: 'assets/chars/merchant-walk.png', foxgirl: 'assets/chars/foxgirl-walk.png', granny: 'assets/chars/granny-walk.png',
  allen_b: 'assets/chars/allen-battle.png', lia: 'assets/chars/lia-walk.png', lia_b: 'assets/chars/lia-battle.png',
  bro: 'assets/chars/bro-walk.png', bro_b: 'assets/chars/bro-battle.png', fei: 'assets/chars/fei-walk.png', fei_b: 'assets/chars/fei-battle.png',
  guard_b: 'assets/chars/guard-battle.png', smith_b: 'assets/chars/smith-battle.png',
};
for (const m of ['slime', 'goblin', 'hornwolf', 'skeleton', 'bat', 'gargoyle', 'ghost', 'guardian', 'crystal']) FILES['mon_' + m] = `assets/monsters/${m}.png`;
FILES.ruinTiles = 'assets/tiles/ruin.png';
// 半身頭像（GPT 第六批）：角色卡、對話框、店家視窗
const PORTRAITS = ['allen', 'lia', 'bro', 'fei', 'guard', 'smith', 'elvin', 'marco', 'rosa', 'martha', 'chief', 'aoi'];
for (const n of PORTRAITS) FILES['por_' + n] = `assets/portraits/${n}.png`;
for (const o of ['chest', 'chest-open', 'pillar', 'pillar-broken', 'stairs-down', 'stairs-up', 'rubble', 'skeleton-sit', 'pot', 'pots', 'spikes-off', 'spikes-on', 'brazier', 'big-door', 'altar', 'knight-statue']) FILES[o] = `assets/objects/${o}.png`;
FILES.status = 'assets/icons/status.png';
for (const b in BATTLE_BGS) FILES['bg_' + b] = `assets/battle/${b}.png`;
for (const b of ['cottage', 'tavern', 'smith', 'church']) FILES[b] = `assets/buildings/${b}.png`;
for (const b of ['inn', 'herb', 'mill', 'barn', 'house1', 'house2', 'house3', 'allen1', 'allen2', 'allen3', 'hunter', 'workshop', 'weaver', 'shepherd']) FILES['bld_' + b] = `assets/buildings/${b}.png`;
for (const o of ['bridge', 'field-sprout', 'field-cabbage', 'field-wheat', 'scarecrow', 'hen', 'hen-chicks', 'trough', 'laundry', 'firewood', 'wheelbarrow', 'haycart', 'planter', 'mailbox', 'stone-lantern', 'herb-rack', 'herb-spot', 'herb-spot-empty', 'ore-vein']) FILES[o] = `assets/objects/${o}.png`;
for (const o of ['well', 'lamp', 'barrel', 'crates', 'signpost', 'haybale', 'rock', 'bench', 'market-stall', 'wagon', 'noticeboard',
  'flowerbed', 'fence', 'campfire', 'oak', 'pine', 'cherry', 'apple', 'bush', 'berry-bush', 'stump', 'dead-tree']) FILES[o] = `assets/objects/${o}.png`;
FILES.smith_building = FILES.smith; FILES.smith = 'assets/chars/smith-walk.png';
Object.assign(FILES, INT_FILES);   // 室內的地磚和家具（interior.js）

// 換色版的怪物（不用另外畫圖）：金色史萊姆
function recolorMonsters() {
  const src = IMG.mon_slime, [c, g] = makeCanvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i], gg = a[i + 1], b = a[i + 2];
    if (gg > r + 10 && gg > b) { const l = gg / 255; a[i] = Math.min(255, 90 + l * 190); a[i + 1] = Math.min(255, 60 + l * 160); a[i + 2] = Math.min(255, 10 + l * 50); }
  }
  g.putImageData(d, 0, 0); IMG.mon_goldslime = c;
  // 遺跡史萊姆：綠色換成藍色
  {
    const [c2, g2] = makeCanvas(src.width, src.height); g2.drawImage(src, 0, 0);
    const d2 = g2.getImageData(0, 0, c2.width, c2.height), b2 = d2.data;
    for (let i = 0; i < b2.length; i += 4) { const r = b2[i], gg = b2[i + 1], b = b2[i + 2]; if (gg > r + 10 && gg > b) { b2[i] = Math.round(r * 0.5); b2[i + 1] = Math.round(gg * 0.75); b2[i + 2] = Math.min(255, Math.round(gg * 1.15 + 30)); } }
    g2.putImageData(d2, 0, 0); IMG.mon_ruinslime = c2;
  }
  // 石像鬼縮成一團的那一格：當成地圖上的雕像
  { const im = IMG.mon_gargoyle, fw = im.width / 5, w = Math.round(fw * 0.62), h = Math.round(im.height * 0.62), [c3, g3] = makeCanvas(w, h); g3.drawImage(im, fw * 4, 0, fw, im.height, 0, 0, w, h); IMG.garg_statue = c3; }   // 跟地圖上的石像鬼一樣大
  // 頭目房的騎士雕像：遺跡守衛的待機格，平常是灰色（符文不亮），醒來時疊上原本的顏色
  {
    const im = IMG.mon_guardian, fw = im.width / 5, w = Math.round(fw * 0.62), h = Math.round(im.height * 0.62);
    const [c4, g4] = makeCanvas(w, h); g4.drawImage(im, 0, 0, fw, im.height, 0, 0, w, h); IMG.guardian_statue_lit = c4;
    const [c5, g5] = makeCanvas(w, h); g5.drawImage(c4, 0, 0);
    const d5 = g5.getImageData(0, 0, w, h), b5 = d5.data;
    for (let i = 0; i < b5.length; i += 4) { const l = (b5[i] * 0.3 + b5[i + 1] * 0.5 + b5[i + 2] * 0.2) * 0.85; b5[i] = b5[i + 1] = l; b5[i + 2] = l * 1.05; }
    g5.putImageData(d5, 0, 0); IMG.guardian_statue = c5;
  }
}
function loadAll() {
  return Promise.all(Object.entries(FILES).map(([k, src]) => new Promise((ok, err) => {
    const im = new Image(); im.onload = () => { IMG[k] = im; ok(); }; im.onerror = () => err(src); im.src = src + '?' + VERSION;   // 加版本號：圖片更新後不會讀到舊的快取
  })));
}

// ---------- 遊戲狀態 ----------
const S = {
  map: VILLAGE, mapId: 'village', ground: null, blocked: null, objects: [], npcs: [], mapCache: {},
  party: [], bag: [], bagCap: BAG_START, storage: [], shops: {}, buyback: {}, marco: null,
  gold: 20, encounter: 600, fade: 0, busy: false,
  player: { x: 21.5 * T, y: 14.2 * T, dir: 'down', moving: false, anim: 0 },
  minutes: 8 * 60,           // 從第 1 天 08:00 開始
  day: 0, flags: {},
  dialog: null, toast: 0, cam: { x: 0, y: 0 }, scale: 2,
  input: { x: 0, y: 0 }, keys: new Set(),
};

function setupWorld() {
  S.npcs = NPCS.map(d => ({ ...d, x: d.start[0] * T, y: d.start[1] * T, dir: 'down', moving: false, anim: 0, visible: true, wait: 0, target: null }));
  S.party = [newHero('allen', Math.max(1, Math.min(50, +Q.get('lv') || 1)))];   // 測試：網址加 ?lv=20 直接用 20 級開始
  S.bag = [makeStack('herb', 3)];
  // 測試：?party=bro,lia 一開始就帶這些隊友（等級跟主角一樣）
  //       ?build=bro:gh,lia:rr 照順序點技能盤（填路線代號，一條點滿再下一條；rr＝輪流；不寫＝輪流）
  //       ?monlv=20 野外的怪物等級固定成這個（頭目不變）
  const builds = Object.fromEntries((Q.get('build') || '').split(',').filter(x => x.includes(':')).map(x => x.split(':')));
  for (const id of (Q.get('party') || '').split(',')) {
    if (!HEROES[id] || S.party.some(m => m.id === id) || S.party.length >= 4) continue;
    S.party.push(newHero(id, S.party[0].lv));
    const n = S.npcs.find(x => x.id === id); if (n) n.inParty = true;
  }
  if (Q.has('build')) for (const m of S.party) if (treeOf(m)) { const b = builds[m.id]; autoTree(m, !b || b === 'rr' ? 'rr' : [...b]); const st = heroStats(m); m.hp = st.hp; m.mp = st.mp; }
  if (+Q.get('monlv')) window.__monLv = +Q.get('monlv');
  useMap('village');
  resetTrail();
}
function useMap(id) {
  S.mapId = id; S.map = MAPS[id];
  if (!S.mapCache[id]) S.mapCache[id] = S.map.dungeon ? dungeonBuild(S.map, id) : S.map.interior ? interiorBuild(S.map) : buildMap(S.map);
  Object.assign(S, S.mapCache[id]);
  $('loc').textContent = S.map.name;
}
function buildMap(map) {
  const ts = S.tiles || (S.tiles = buildTileset(IMG));
  const g = bakeGround(map, ts);
  const out = { ground: g.canvas, blocked: g.blocked };
  // 物件：算出圖片位置、碰撞範圍
  const objs = map.objects.map(o => ({ ...o }));
  // 地圖邊緣的樹（出口留空）
  const tr = ['oak', 'pine', 'cherry', 'pine', 'oak', 'apple', 'pine'];
  let n = 0; const op = map.border.openings, W = map.w, H = map.h;
  const near = (list, v) => list.some(o => Math.abs(o - v) <= 1);
  if (!map.border.noTop) for (let x = 0.6; x < W; x += 1.7) if (!near(op.top, x)) objs.push({ img: tr[n++ % tr.length], x, y: 1.6 + (n % 2) * 0.6, kind: 'tree' });
  for (let x = 0.8; x < W; x += 1.9) if (!near(op.bottom, x)) objs.push({ img: tr[n++ % tr.length], x, y: H + 0.4, kind: 'tree' });
  for (let y = map.border.from || 3; y < H; y += 1.6) { if (!near(op.left, y)) objs.push({ img: tr[n++ % tr.length], x: 0.2, y, kind: 'tree' });
    if (!near(op.right, y)) objs.push({ img: tr[n++ % tr.length], x: W - 0.2, y, kind: 'tree' }); }
  out.objects = objs.map(o => {
    const key = o.img === 'smith' ? 'smith_building' : o.img;
    const im = o.kind === 'wall' ? null : IMG[key];
    const w = im ? im.width : 0, h = im ? im.height : 0;
    if (o.doorAt != null) o.x = o.doorAt - w / T * (o.door - 0.5);   // 讓門對準小路
    const fx = o.x * T, fy = o.y * T;
    let box;
    if (o.kind === 'wall') box = [fx + o.box[0], fy + o.box[1], o.box[2], o.box[3]];   // 看不見的牆（橋的扶手）
    else if (o.kind === 'flat') box = [0, 0, 0, 0];   // 橋、地毯：可以走在上面
    else if (o.kind === 'small') box = [fx - 6, fy - 6, 12, 5];   // 雞：很小，不太擋路
    else if (o.kind === 'building') box = [fx - w / 2 + 4, fy - h * 0.62, w - 8, h * 0.62 - 2];
    else if (o.kind === 'tree') box = [fx - 10, fy - 12, 20, 10];
    else if (o.kind === 'lamp' || o.kind === 'thin') box = [fx - 6, fy - 8, 12, 7];
    else if (o.kind === 'fence') box = [fx - w / 2, fy - 12, w, 10];
    else if (o.kind === 'plot') box = [fx - w / 2 + 4, fy - h + 2, w - 8, h - 4];   // 菜田：整塊都擋（不能踩進去）
    else box = [fx - w * 0.42, fy - Math.min(h * 0.45, 30), w * 0.84, Math.min(h * 0.45, 30) - 2];
    const door = o.kind === 'building' ? { x: fx - w / 2 + w * o.door, y: fy } : null;
    return { ...o, im, w, h, fx, fy, box, door };
  });
  return out;
}
// 有些物件只在某些時候出現（例如馬可的篷車）
const WHEN = { marco: () => marcoHere(),
  // 艾倫的家：0 破的、1 清理過（外觀一樣）、2 修好、3 溫馨
  home01: () => (S.flags.home || 0) < 2, home2: () => S.flags.home === 2, home3: () => (S.flags.home || 0) >= 3 };
const objOn = o => !o.when || WHEN[o.when]();
// 每個 NPC 在哪張地圖（作息裡可以寫 map，預設在村子）
const npcsHere = () => S.npcs.filter(n => !n.inParty && !(S.fallen && S.fallen[n.id]) && (n.map || 'village') === S.mapId);

// ---------- 碰撞 ----------
const FOOT = { w: 18, h: 8 };
function hitsStatic(x, y) {
  const L = x - FOOT.w / 2, R = x + FOOT.w / 2, Tp = y - FOOT.h, B = y;
  if (L < 0 || Tp < 0 || R > S.map.w * T || B > S.map.h * T) return true;
  for (let ty = Math.floor(Tp / T); ty <= Math.floor((B - 1) / T); ty++)
    for (let tx = Math.floor(L / T); tx <= Math.floor((R - 1) / T); tx++) if (S.blocked.has(tx + ',' + ty)) return true;
  for (const o of S.objects) { if (!objOn(o)) continue; const [bx, by, bw, bh] = o.box; if (R > bx && L < bx + bw && B > by && Tp < by + bh) return true; }
  return false;
}
// 擋路的角色（NPC 的 ghost 期間不跟其他 NPC 互撞，只會躲主角）
function hitChar(x, y, self) {
  const L = x - FOOT.w / 2, R = x + FOOT.w / 2, Tp = y - FOOT.h, B = y;
  for (const c of [S.player, ...npcsHere()]) {
    if (c === self || c.visible === false) continue;
    if (c.leaving > 0 || (self && self.leaving > 0)) continue;   // 剛離隊、正在走開的人：跟誰都不擋
    if (self && self.ghost > 0 && c !== S.player) continue;
    if (R > c.x - 8 && L < c.x + 8 && B > c.y - 6 && Tp < c.y) return c;
  }
  return null;
}
const hits = (x, y, self) => hitsStatic(x, y) || !!hitChar(x, y, self);

// ---------- NPC 尋路（格子上的 BFS，繞過牆和物件）----------
function navGrid() {
  const sig = S.mapId + '|' + S.objects.filter(objOn).length;
  if (S.nav && S.nav.sig === sig && S.nav.blocked === S.blocked) return S.nav.ok;
  const ok = [];
  for (let ty = 0; ty < S.map.h; ty++) { ok[ty] = []; for (let tx = 0; tx < S.map.w; tx++) ok[ty][tx] = !hitsStatic((tx + 0.5) * T, (ty + 0.5) * T + FOOT.h / 2); }
  S.nav = { sig, blocked: S.blocked, ok };
  return ok;
}
function findPath(x, y, gx, gy) {
  const ok = navGrid(), W = S.map.w, H = S.map.h;
  const clear = (ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 8); for (let i = 1; i <= n; i++) if (hitsStatic(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; };
  const ctr = (a, b) => [(a + 0.5) * T, (b + 0.5) * T + FOOT.h / 2];
  let st = [Math.floor(x / T), Math.floor((y - 1) / T)], lead = null;
  const gt = [Math.floor(gx / T), Math.floor((gy - 1) / T)];
  // 站的地方卡在物件旁邊（格子中心走不到）：先走到附近走得到的格子
  if (!(ok[st[1]] || [])[st[0]]) {
    let bd = 1e9;
    for (let b = st[1] - 2; b <= st[1] + 2; b++) for (let a = st[0] - 2; a <= st[0] + 2; a++) {
      if (!(ok[b] || [])[a]) continue; const [cx, cy] = ctr(a, b), d = Math.hypot(cx - x, cy - y);
      if (d < bd && clear(x, y, cx, cy)) { bd = d; lead = [a, b]; }
    }
    if (lead) st = lead;
  }
  const key = (a, b) => b * W + a, prev = new Map([[key(...st), -1]]), q = [st];
  let best = st, bd = Math.hypot(st[0] - gt[0], st[1] - gt[1]);
  for (let i = 0; i < q.length; i++) {
    const [a, b] = q[i];
    const d = Math.hypot(a - gt[0], b - gt[1]); if (d < bd) { bd = d; best = [a, b]; }
    if (a === gt[0] && b === gt[1]) break;
    for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const na = a + da, nb = b + db;
      if (na < 0 || nb < 0 || na >= W || nb >= H || !ok[nb][na] || prev.has(key(na, nb))) continue;
      prev.set(key(na, nb), key(a, b)); q.push([na, nb]);
    }
  }
  // 走不到的終點（門口、物件旁）就走到最近的格子，最後一段直線靠近
  const pts = []; let c = key(...best);
  while (c !== -1 && c !== undefined) { pts.unshift([(c % W + 0.5) * T, (Math.floor(c / W) + 0.5) * T + FOOT.h / 2]); c = prev.get(c); }
  if (!lead) pts.shift();   // 起點那格不用走
  // 拉直：能直接走到更後面的點就跳過中間的點
  const out = []; let cx = x, cy = y, i = 0;
  while (i < pts.length) { let j = pts.length - 1; while (j > i && !clear(cx, cy, pts[j][0], pts[j][1])) j--; out.push(pts[j]); [cx, cy] = pts[j]; i = j + 1; }
  out.push([gx, gy]);
  return out;
}
function moveChar(c, dx, dy) {
  // 分開 x、y 移動，撞到時可以沿著牆滑
  // NPC 站的位置卡進物件裡（資料沒對好）：讓它先走出來
  if (c !== S.player && hitsStatic(c.x, c.y)) { if (!hitChar(c.x + dx, c.y + dy, c)) { c.x += dx; c.y += dy; } return; }
  const mx = dx && !hits(c.x + dx, c.y, c), my = dy && !hits(c.x, c.y + dy, c);
  if (mx) c.x += dx;
  if (my) c.y += dy;
  // 主角只按一個方向、差一點對不準（例如橋頭、門口）：往旁邊有空的那邊推一下
  if (c === S.player && (dx && !dy && !mx || dy && !dx && !my)) {
    const sp = Math.abs(dx || dy);
    for (let off = 2; off <= 30; off += 2) for (const sg of [1, -1]) {
      const ox = dx ? 0 : sg * off, oy = dx ? sg * off : 0;
      if (!hits(c.x + ox, c.y + oy, c) && !hits(c.x + ox + dx, c.y + oy + dy, c)) {
        if (dx) { if (!hits(c.x, c.y + sg * sp, c)) c.y += sg * sp; } else if (!hits(c.x + sg * sp, c.y, c)) c.x += sg * sp;
        return;
      }
    }
  }
}
function faceOf(dx, dy, cur) {
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  if (dy) return dy < 0 ? 'up' : 'down';
  return cur;
}

// ---------- 時間 ----------
const hourNow = () => (S.minutes / 60) % 24;
function inSpan(h, a, b) { return a < b ? h >= a && h < b : h >= a || h < b; }

// ---------- NPC 作息 ----------
function updateNPC(n, dt) {
  const h = hourNow();
  const plan = (n.sched ? n.sched() : n.schedule).find(s => inSpan(h, s.from, s.to));   // sched()：作息會變的人（例：米洛在葛倫不在時顧店）
  if (n.inParty) return;   // 隊友跟著主角走，不照作息
  n.moving = false;
  if (n.away && n.away()) { n.visible = false; n.map = 'away'; return; }   // 出遠門了
  if (S.dialog && S.dialog.npc === n) return;
  // 剛離開隊伍：先往遠離主角的方向走幾步，再照作息
  if (n.leaving > 0) {
    n.leaving -= dt;
    const p = S.player; let dx = n.x - p.x, dy = n.y - p.y, d = Math.hypot(dx, dy);
    if (d < 1) { const v = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }[p.dir] || [0, 1]; dx = v[0]; dy = v[1]; d = 1; }
    const ox = n.x, oy = n.y, step = (n.speed || 40) * dt;
    moveChar(n, dx / d * step, dy / d * step);
    if (Math.hypot(n.x - ox, n.y - oy) < step * 0.3) n.leaving = Math.min(n.leaving, 0.3);   // 被擋住：不硬走，交給作息找路
    n.dir = faceOf(dx, dy, n.dir); n.moving = true; n.anim += dt; n.visible = true;
    if (n.leaving <= 0 && hitChar(n.x, n.y, n) === S.player) n.leaving = 0.5;   // 還疊在主角身上：再走一下
    return;
  }
  // 換地圖：要進室內的先走到門口再進去；從室內出來會出現在門口；其他地圖直接出現在那邊
  const pm = plan.map || 'village', cur = n.map || 'village';
  const inside = MAPS[pm] && MAPS[pm].interior ? MAPS[pm] : null, from = MAPS[cur] && MAPS[cur].interior ? MAPS[cur] : null;
  let goal = null, toDoor = false;
  if (cur !== pm) {
    if (from && pm !== 'village' && inside) { n.map = 'village'; n.x = from.out[0] * T; n.y = from.out[1] * T; n.path = null; n.visible = true; return; }   // 室內→另一間室內：先出門
    if (inside && cur === 'village' && n.visible !== false) { goal = inside.out; toDoor = true; }
    else {
      n.map = pm; n.target = null; n.wait = 0; n.path = null; n.visible = true;
      const g = from && pm === 'village' ? from.out : plan.at || (plan.points && plan.points[0]) || (plan.area && [(plan.area[0] + plan.area[2]) / 2, (plan.area[1] + plan.area[3]) / 2]);
      if (g) { n.x = g[0] * T; n.y = g[1] * T; }
    }
  }
  if (!toDoor && from && cur === pm && plan.at && (n.x > from.w * T || n.y > from.h * T)) { n.x = plan.at[0] * T; n.y = plan.at[1] * T; }   // 室內但位置在房間外（舊存檔）：放回去
  if (!toDoor && (plan.act === 'stand' || plan.act === 'home')) goal = plan.at;
  if (!toDoor && plan.act === 'patrol') {
    // 巡邏：照順序走過每個點，每到一點停一下
    if (n.wait > 0) { n.wait -= dt; return; }
    n.pi = (n.pi || 0) % plan.points.length; goal = plan.points[n.pi];
  }
  if (!toDoor && plan.act === 'wander') {
    if (!n.visible) { n.visible = true; }
    if (n.wait > 0) { n.wait -= dt; return; }
    if (!n.target) {
      const [x0, y0, x1, y1] = plan.area, ok = (n.map || 'village') === S.mapId ? navGrid() : null;
      for (let k = 0; k < 12; k++) {   // 挑走得到的地方，不要走去牆裡
        n.target = [x0 + Math.random() * (x1 - x0), y0 + Math.random() * (y1 - y0)];
        if (!ok || (ok[Math.floor(n.target[1] - 0.01)] || [])[Math.floor(n.target[0])]) break;
      }
      n.stuck = 0;
    }
    goal = n.target;
  }
  if (plan.act !== 'home' || toDoor) n.visible = true;
  const gx = goal[0] * T, gy = goal[1] * T, dist = Math.hypot(gx - n.x, gy - n.y);
  if (dist < 3 && toDoor) { n.path = null; n.map = pm; n.x = plan.at ? plan.at[0] * T : MAPS[pm].spawn[0] * T; n.y = plan.at ? plan.at[1] * T : MAPS[pm].spawn[1] * T; return; }   // 進門
  if (dist < 3) {
    n.path = null;
    if (plan.act === 'home') n.visible = false;
    if (plan.act === 'stand' && plan.face) n.dir = plan.face;
    if (plan.act === 'wander') { n.target = null; n.wait = 2 + Math.random() * 4; }
    if (plan.act === 'patrol') { n.pi++; n.wait = 1.5 + Math.random() * 2; }
    return;
  }
  if (!n.visible) { n.x = gx; n.y = gy; return; }
  const here = (n.map || 'village') === S.mapId;
  // 不在眼前的地圖：不用撞牆，直接走過去
  if (!here) { const step = Math.min(dist, n.speed * dt); n.x += (gx - n.x) / dist * step; n.y += (gy - n.y) / dist * step; return; }
  // 目標換了就重新找路
  if (!n.path || n.pathGoal !== gx + ',' + gy) { n.path = findPath(n.x, n.y, gx, gy); n.pathGoal = gx + ',' + gy; }
  while (n.path.length > 1 && Math.hypot(n.path[0][0] - n.x, n.path[0][1] - n.y) < 3) n.path.shift();
  const [wx, wy] = n.path[0], dx = wx - n.x, dy = wy - n.y, wd = Math.hypot(dx, dy) || 1;
  const step = Math.min(wd, n.speed * dt), ox = n.x, oy = n.y;
  if (n.ghost > 0) n.ghost -= dt;
  moveChar(n, dx / wd * step, dy / wd * step);
  n.dir = faceOf(dx, dy, n.dir); n.moving = true; n.anim += dt;
  if (Math.hypot(n.x - ox, n.y - oy) < step * 0.3) {
    n.stuck = (n.stuck || 0) + dt;
    const who = hitChar(n.x + dx / wd * 6, n.y + dy / wd * 6, n);
    // 被別的 NPC 擋住：一下下之後互相穿過去（不會兩個人黏住）
    if (who && who !== S.player && n.stuck > 0.4) { n.ghost = 1.2; n.stuck = 0; return; }
    // 被主角擋住：等主角讓開；太久就換個目標
    // 最後一小段被物件擋住（目標點剛好在物件邊）：當作到了
    if (!who && n.path.length === 1 && n.stuck > (plan.act === 'home' ? 0.25 : 0.6)) {
      n.stuck = 0; n.path = null;
      if (plan.act === 'home' && dist < T * 1.5) { n.x = gx; n.y = gy; n.visible = false; return; }   // 到門口就進去了
      if (plan.act === 'wander') { n.target = null; n.wait = 2 + Math.random() * 4; }
      if (plan.act === 'patrol') { n.pi++; n.wait = 1.5 + Math.random() * 2; }
      if (plan.act === 'stand') { n.x = gx; n.y = gy; }
      return;
    }
    if (who === S.player && n.stuck > 0.8 && !n.sidestep) {   // 主角擋路：往旁邊讓一步再走
      const sx = -dy / wd * 20, sy = dx / wd * 20, side = !hits(n.x + sx, n.y + sy, n) ? 1 : !hits(n.x - sx, n.y - sy, n) ? -1 : 0;
      if (side) { n.path.unshift([n.x + sx * side, n.y + sy * side]); n.sidestep = true; n.stuck = 0; return; }
    }
    if (n.stuck > 2.5) { n.stuck = 0; n.path = null; n.wait = 0.8; n.sidestep = false;
      if (plan.act === 'wander') n.target = null; else if (plan.act === 'patrol') n.pi++; else if (!who) { n.x = gx; n.y = gy; } }
  } else { n.stuck = 0; if (n.path.length > 1) n.sidestep = false; }
}

// ---------- 調查／對話 ----------
function frontPoint() {
  const p = S.player, d = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[p.dir];
  return [p.x + d[0] * 22, p.y - 4 + d[1] * 22];
}
function findTarget() {
  const [fx, fy] = frontPoint();
  for (const n of [...npcsHere(), ...followers()]) if (n.visible && Math.hypot(n.x - fx, n.y - 4 - fy) < 22) return { npc: n };
  for (const o of S.objects) {
    if (!objOn(o)) continue;
    if (o.door && Math.abs(fx - o.door.x) < 20 && Math.abs(fy - o.door.y) < 20) return { obj: o };
    if ((!o.text && !o.act) || o.door) continue;
    const [bx, by, bw, bh] = o.ibox || o.box;
    if (fx > bx - 6 && fx < bx + bw + 6 && fy > by - 10 && fy < by + bh + 10) return { obj: o };
  }
  return null;
}
function interact() {
  if (S.choice || S.busy) return;
  if (S.dialog) return advanceDialog();
  const t = findTarget();
  if (!t) return;
  const text = t.obj && (typeof t.obj.text === 'function' ? t.obj.text() : t.obj.text);
  if (t.npc) talkTo(t.npc);
  else if (t.obj.home && !(S.flags.home >= 1)) homeMenu();
  else if (t.obj.enter) enterBuilding(t.obj);
  else if (t.obj.bed) homeMenu();
  else if (t.obj.heal) churchMenu(t.obj);
  else if (t.obj.shop) shopDoor(t.obj.shop, text);
  else if (t.obj.storage) say(null, text).then(storageMenu);
  else if (t.obj.inn) innMenu();
  else if (t.obj.act) { S.keys.clear(); t.obj.act(t.obj); }
  else openDialog(null, text);
}
// ---------- 滑鼠點擊移動 ----------
// 點地上：走到那裡；點 NPC、門、可以調查的東西：走過去並自動對話／調查
function clickMove(cx, cy) {
  const dpr = window.devicePixelRatio || 1, wx = S.cam.x + cx * dpr / S.scale, wy = S.cam.y + cy * dpr / S.scale, p = S.player;
  let goal = [wx, wy], face = null, target = null, near = 4;
  const npc = [...npcsHere(), ...followers()].find(n => n.visible && Math.abs(n.x - wx) < 16 && wy > n.y - 44 && wy < n.y + 6);
  const isNpc = !!npc;
  if (npc) { target = npc; goal = [npc.x, npc.y]; near = 30; }
  else for (const o of S.objects) {
    if (!objOn(o) || o.kind === 'tree') continue;
    if (o.door && Math.abs(wx - o.door.x) < 18 && wy > o.door.y - 40 && wy < o.door.y + 6) { goal = [o.door.x, o.door.y + 14]; face = 'up'; target = o; near = 6; break; }
    if ((!o.text && !o.act) || o.door || !o.im) continue;
    if (wx > o.fx - o.w / 2 && wx < o.fx + o.w / 2 && wy > o.fy - o.h && wy < o.fy + 4) {
      const [bx, by, bw, bh] = o.ibox || o.box; goal = [Math.max(bx + 6, Math.min(bx + bw - 6, p.x)), by + bh + 14]; face = 'up'; target = o; near = 8; break;
    }
  }
  S.goto = { path: findPath(p.x, p.y, goal[0], goal[1]), goal, face, target, isNpc, near, t: 0, mark: npc ? null : [wx, wy] };
}
// 每一格：回傳要往哪個方向走（像搖桿一樣）；到了就面向目標並調查
function gotoStep() {
  const g = S.goto, p = S.player;
  g.t += 1 / 60; if (g.t > 12) { S.goto = null; return null; }
  const tg = g.isNpc ? [g.target.x, g.target.y] : null;   // NPC 會走動：靠近就停
  if (tg && Math.hypot(tg[0] - p.x, tg[1] - p.y) < g.near) return gotoArrive();
  while (g.path.length) {
    const [px, py] = g.path[0];
    if (Math.hypot(px - p.x, py - p.y) < (g.path.length === 1 ? g.near : 6)) g.path.shift(); else break;
  }
  if (!g.path.length) return gotoArrive();
  // 卡住太久（被 NPC 擋住）：放棄
  if (g.last && Math.hypot(g.last[0] - p.x, g.last[1] - p.y) < 0.3) { if ((g.stuck = (g.stuck || 0) + 1) > 40) return gotoArrive(); } else g.stuck = 0;
  g.last = [p.x, p.y];
  const [px, py] = g.path[0], dx = px - p.x, dy = py - p.y, d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d];
}
function gotoArrive() {
  const g = S.goto, p = S.player; S.goto = null;
  if (!g.target) return null;
  if (g.face) p.dir = g.face;
  else { const dx = g.target.x - p.x, dy = g.target.y - p.y; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
  if (!g.isNpc || Math.hypot(g.target.x - p.x, g.target.y - p.y) < 60) setTimeout(() => interact(), 0);
  return null;
}
// 臉：有半身頭像就用頭像，沒有就從走路圖裁頭
function drawFace(g, who, size) {
  g.imageSmoothingEnabled = false;
  const por = IMG['por_' + who.id];
  if (por) g.drawImage(por, 0, 0, 64, 64, 0, 0, size, size);
  else if (IMG[who.sheet]) g.drawImage(IMG[who.sheet], 48 + 12, 2, 24, 24, 0, 0, size, size);
}
function openDialog(name, pages, npc) {
  S.dialog = { name, pages: [].concat(pages), i: 0, npc };
  $('dialog').classList.remove('hidden');
  $('dlg-name').textContent = name || '';
  $('dlg-name').style.display = name ? '' : 'none';
  const pc = $('portrait'); pc.style.display = npc ? '' : 'none';
  if (npc) { const g = pc.getContext('2d'); g.clearRect(0, 0, 48, 48); drawFace(g, npc, 48); }
  showPage(S.dialog);
}
// 手機的對話框只放得下 2 行：太長就切開，剩下的變成下一頁
function showPage(d) {
  const el = $('dlg-text'), txt = d.pages[d.i];
  el.textContent = txt;
  if (el.scrollHeight <= el.clientHeight + 2) return;
  let lo = 1, hi = txt.length;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; el.textContent = txt.slice(0, m); if (el.scrollHeight <= el.clientHeight + 2) lo = m; else hi = m - 1; }
  el.textContent = txt.slice(0, lo);
  d.pages.splice(d.i, 1, txt.slice(0, lo), txt.slice(lo));
}
function advanceDialog() {
  const d = S.dialog; d.i++;
  if (d.i >= d.pages.length) { S.dialog = null; $('dialog').classList.add('hidden'); S.safeT = Math.max(S.safeT || 0, 1); if (d.done) d.done(); return; }   // 講完話給 1 秒緩衝
  showPage(d);
}
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.remove('hidden'); S.toast = 2.2; }

// ---------- 隊伍：隊友跟在後面走 ----------
const followers = () => S.party.slice(1).map(m => S.npcs.find(n => n.id === m.id)).filter(Boolean);
function resetTrail() {
  S.trail = [];
  for (let i = 0; i < 40; i++) S.trail.push({ x: S.player.x, y: S.player.y, dir: S.player.dir });
  updateFollowers(false);
}
// 隊友沿著主角走過的路、在後面固定距離的位置（點和點之間平滑內插，不會一格一格跳）
const FOLLOW_GAP = 24;
function trailAt(d) {
  const tr = S.trail, p = S.player;
  let ax = p.x, ay = p.y;
  for (let i = tr.length - 1; i >= 0; i--) {
    const b = tr[i], len = Math.hypot(ax - b.x, ay - b.y);
    if (len >= d && len > 0) { const k = d / len; return { x: ax + (b.x - ax) * k, y: ay + (b.y - ay) * k, dir: faceOf(ax - b.x, ay - b.y, b.dir) }; }
    d -= len; ax = b.x; ay = b.y;
  }
  return tr.length ? { x: tr[0].x, y: tr[0].y, dir: tr[0].dir } : { x: p.x, y: p.y, dir: p.dir };
}
function updateFollowers(moving) {
  followers().forEach((n, i) => {
    const pt = trailAt((i + 1) * FOLLOW_GAP);
    n.x = pt.x; n.y = pt.y; n.dir = pt.dir; n.visible = true; n.map = S.mapId;
    n.moving = moving; if (moving) n.anim = S.player.anim;
  });
}
// ---------- 對話：聊天／邀請入隊／離開隊伍 ----------
const talkCtx = () => ({ hour: hourNow(), flags: S.flags, book: S.book || {}, lore: id => bookLore(id) });
async function talkTo(n) {
  const p = S.player;
  n.dir = faceOf(p.x - n.x, p.y - n.y, n.dir);
  const met = S.flags['talked_' + n.id];
  S.flags['talked_' + n.id] = true;
  const miss = favorChat(n) || [], chat = () => [...miss, ...(favorLines(n) || n.talk(talkCtx()))];   // 好感：每天第一次聊天、階段台詞
  if (n.inParty) {
    const i = await choose(n.name, ['聊天', '離開隊伍', '取消']);
    if (i === 0) await say(n.name, chat(), n);
    if (i === 1) {
      const ok = await choose(`要讓${HEROES[n.id].name}離開隊伍嗎？`, ['離開隊伍', '取消']);
      if (ok === 0) {
        const k = S.party.findIndex(m => m.id === n.id);
        S.left = S.left || {}; S.left[n.id] = S.party[k];   // 記住等級，之後再加入時沿用
        S.party.splice(k, 1); n.inParty = false; n.target = null; n.wait = 0; n.path = null;
        n.map = S.mapId; n.leaving = 3;   // 離隊：從目前的位置慢慢走開（走開的時候不會跟主角互相卡住）
        await say(n.name, n.leave || ['那我先走了。'], n);
        updateFollowers(false);
      }
    }
    return;
  }
  if (await questTalk(n)) return;
  if (!met) return say(n.name, n.talk(talkCtx()), n);
  const shop = shopOfNpc(n);
  const craft = crafterOf(n);
  const opts = ['聊天', ...(shop ? ['交易'] : []), ...(craft ? ['製作'] : []), ...(n.recruit ? ['邀請加入隊伍'] : []), '取消'];
  const o = opts[await choose(n.name, opts)];
  if (o === '聊天') return say(n.name, chat(), n);
  if (o === '製作') return craftMenu(n);   // 交件要在工作時間；取件隨時可以
  if (o === '交易') { const why = shopClosed(shop); return why ? say(n.name, [shopClosedLine(n, why)], n) : shopMenu(shop); }
  if (o !== '邀請加入隊伍') return;
  if (S.party.length >= 4) return say(n.name, ['……你的隊伍已經滿了吧？', '（隊伍最多 4 個人）'], n);
  const r = n.recruit({ lv: S.party[0].lv, party: S.party.map(m => m.id), flags: S.flags, hour: hourNow(), gold: S.gold });
  await say(n.name, r.lines, n);
  if (!r.ok) return;
  if (r.cost) {   // 要付錢雇用
    if (S.gold < r.cost) return say(n.name, ['……錢不夠喵。', `（需要 ${r.cost} G，你只有 ${S.gold} G）`], n);
    if (await choose(`付 ${r.cost} G 雇用${HEROES[n.id].name}？（你有 ${S.gold} G）`, ['付錢', '算了']) !== 0) return say(n.name, ['哼，小氣鬼。'], n);
    S.gold -= r.cost; sfx('ok');
  }
  const old = S.left && S.left[n.id];
  const m = old || newHero(n.id, Math.max(HEROES[n.id].joinLv || 1, S.party[0].lv - 1));
  if (old) delete S.left[n.id];
  S.party.push(m); n.inParty = true;
  sfx('join');
  updateFollowers(false);
  await say(null, [`${HEROES[n.id].name}加入了隊伍！`]);
}

// ---------- 更新 ----------
let lastExit = null;
function update(dt) {
  if (B.on || S.busy || S.choice) return;
  if (!S.dialog) S.minutes += dt * (24 * 60) / DAY_SECONDS;
  if (S.minutes >= 24 * 60) { S.minutes -= 24 * 60; S.day++; }
  const p = S.player;
  let ix = S.input.x, iy = S.input.y;
  const k = S.keys;
  if (k.has('ArrowLeft') || k.has('a')) ix -= 1; if (k.has('ArrowRight') || k.has('d')) ix += 1;
  if (k.has('ArrowUp') || k.has('w')) iy -= 1; if (k.has('ArrowDown') || k.has('s')) iy += 1;
  // 滑鼠點地圖：沿著路走過去（按方向鍵就取消）
  if (Math.hypot(ix, iy) > 0.15) S.goto = null;
  else if (S.goto && !S.dialog) { const v = gotoStep(); if (v) { ix = v[0]; iy = v[1]; } }
  const len = Math.hypot(ix, iy);
  p.moving = false;
  if (!S.dialog && len > 0.15) {
    const m = Math.min(1, len), ox = p.x, oy = p.y;
    moveChar(p, ix / len * SPEED * m * dt, iy / len * SPEED * m * dt);
    // 野外：走一段距離就會遇到怪物
    // 記錄主角走過的路，讓隊友跟著
    const last = S.trail[S.trail.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) >= 3) { S.trail.push({ x: p.x, y: p.y, dir: faceOf(ix, iy, p.dir) }); if (S.trail.length > 60) S.trail.shift(); }
    p.dir = faceOf(ix, iy, p.dir); p.moving = true; p.anim += dt * (0.8 + 0.5 * m);
  }
  updateFollowers(p.moving);
  questTick();
  for (const n of S.npcs) updateNPC(n, dt);   // 不在村子時作息照樣進行
  if (!S.dialog) { updateMobs(dt); if (S.busy) return; }   // 對話中：怪物停住，不會被襲擊
  poisonTick();
  if (dungeonStep()) return;
  // 換地圖
  const lk = (S.map.links || []).find(e => Math.floor(p.x / T) >= e.x && Math.floor(p.x / T) < e.x + e.w && Math.floor((p.y - 2) / T) >= e.y && Math.floor((p.y - 2) / T) < e.y + e.h);
  if (lk) { changeMap(lk.to, lk.at); return; }
  // 出口提示
  const tx = Math.floor(p.x / T), ty = Math.floor((p.y - 2) / T);
  const ex = S.map.exits.find(e => tx >= e.x && tx < e.x + e.w && ty >= e.y && ty < e.y + e.h);
  if (ex && ex !== lastExit) toast(ex.text);
  lastExit = ex || null;
  $('btn-a').classList.toggle('near', !!(S.dialog || findTarget()));
}

// ---------- 畫面 ----------
function resize() {
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
  const touch = document.body.classList.contains('touch'), rows = touch ? 7 : 9;  // 手機畫面小，拉近一點
  // 只能放大整數倍（像素才清楚）。電腦：無條件捨去——不然 1080p 全螢幕剛好 2.5 倍會進位成 3 倍，畫面突然變大、看到的地方變少
  //       但捨去後太小（一次看到超過 13 格高，例如小筆電變 1 倍）就用大一號
  S.scale = Math.max(1, (touch ? Math.round : Math.floor)(cv.height / (rows * T)));
  if (!touch && cv.height / (S.scale * T) > 13) S.scale++;
  if (cv.width / S.scale < 7 * T) S.scale = Math.max(1, Math.floor(cv.width / (7 * T)));
}
function lightLevel(h) {
  // 回傳 [夜晚程度 0~1, 暖色程度 0~1]
  if (h >= 7 && h < 17) return [0, 0];
  if (h >= 17 && h < 19) return [(h - 17) / 2 * 0.35, (h - 17) / 2];
  if (h >= 19 && h < 21) return [0.35 + (h - 19) / 2 * 0.65, 1 - (h - 19) / 2];
  if (h >= 21 || h < 5) return [1, 0];
  return [1 - (h - 5) / 2, (h < 7 ? 1 - Math.abs(h - 6) : 0) * 0.6];
}
function drawChar(c, sheet) {
  if (c.visible === false) return;
  const fr = c.moving ? FRAME[Math.floor(c.anim / 0.15) % 4] : 1;
  ctx.drawImage(IMG[sheet], fr * 48, DIR_ROW[c.dir] * 48, 48, 48, Math.round(c.x - 24), Math.round(c.y - 46), 48, 48);
}
function shadowAt(x, y, rx) {
  ctx.fillStyle = S.map.interior ? 'rgba(0,0,0,0.2)' : 'rgba(20,40,10,0.25)';   // 室內的影子是灰黑色，不是草地的綠
  ctx.beginPath(); ctx.ellipse(x, y - 1, rx, Math.max(3, rx * 0.25), 0, 0, Math.PI * 2); ctx.fill();
}
function render() {
  const vw = cv.width / S.scale, vh = cv.height / S.scale, p = S.player;
  S.cam.x = Math.round(Math.max(0, Math.min(S.map.w * T - vw, p.x - vw / 2)));
  S.cam.y = Math.round(Math.max(0, Math.min(S.map.h * T - vh, p.y - 24 - vh / 2)));
  if (S.map.w * T < vw) S.cam.x = Math.round((S.map.w * T - vw) / 2);
  if (S.map.h * T < vh) S.cam.y = Math.round((S.map.h * T - vh) / 2);
  ctx.setTransform(S.scale, 0, 0, S.scale, -S.cam.x * S.scale, -S.cam.y * S.scale);
  ctx.imageSmoothingEnabled = false;
  if (S.quake > 0) { S.quake = Math.max(0, S.quake - 1 / 60); ctx.translate(Math.round((Math.random() - 0.5) * 6) * S.scale, Math.round((Math.random() - 0.5) * 4) * S.scale); }
  ctx.fillStyle = S.map.dungeon ? '#10121a' : S.map.interior ? INT_STYLE[S.map.interior].dark : '#2c5a2a'; ctx.fillRect(S.cam.x, S.cam.y, vw, vh);
  ctx.drawImage(S.ground, 0, 0);
  if (S.map.dungeon) drawBarrier(S.map);
  // 依腳底位置排序，越下面越晚畫
  const list = [];
  for (const o of S.objects) {
    if (!objOn(o) || o.hidden || o.kind === 'wall') continue;
    if (o.fx + o.w / 2 < S.cam.x - 10 || o.fx - o.w / 2 > S.cam.x + vw + 10 || o.fy - o.h > S.cam.y + vh + 10 || o.fy < S.cam.y - 10) continue;
    list.push({ y: o.kind === 'flat' || o.kind === 'plot' ? -1e6 + o.fy : o.fy, o });   // 橋、菜田：貼在地上，人永遠畫在上面
  }
  list.push({ y: p.y, c: p, sheet: 'allen' });
  for (const n of [...npcsHere(), ...followers()]) list.push({ y: n.y - (n.inParty ? 0.5 : 0), c: n, sheet: n.sheet });
  list.push(...mobDrawList());
  list.sort((a, b) => a.y - b.y);
  for (const it of list) {
    if (it.mob) { drawMob(it.mob); continue; }
    if (it.c) { if (it.c.visible !== false) shadowAt(it.c.x, it.c.y, 11); drawChar(it.c, it.sheet); continue; }
    const o = it.o, x = Math.round(o.fx - o.w / 2), y = Math.round(o.fy - o.h);
    if (o.kind === 'flat') { if (!drawFlatExtra(o) && o.im) ctx.drawImage(o.im, x, y); continue; }
    if (o.kind !== 'building' && o.kind !== 'fence') shadowAt(o.fx, o.fy, Math.min(o.w * 0.4, 34));
    // 主角躲在大東西後面時，讓它變半透明
    const behind = o.kind !== 'plot' && o.h > 60 && p.y < o.fy && p.x > x && p.x < x + o.w && p.y > y + 10;
    ctx.globalAlpha = behind ? 0.5 : 1;
    if (o.gather) { const gi = gatherImg(o); ctx.drawImage(gi, Math.round(o.fx - gi.width / 2), Math.round(o.fy - gi.height)); drawGatherSpark(ctx, o); }   // 採集點：採過就換圖
    else ctx.drawImage(o.im, x, y);
    if (o.glowIm && S.statueGlow) { ctx.globalAlpha = Math.min(1, S.statueGlow); ctx.drawImage(o.glowIm, x, y); }
    ctx.globalAlpha = 1;
  }
  // 晝夜（地下城沒有白天晚上，改畫黑暗和火光）
  const [night, warm] = S.map.dungeon ? [0, 0] : S.map.interior ? [lightLevel(hourNow())[0] * 0.35, 0] : lightLevel(hourNow());   // 室內：晚上只暗一點（有燈）
  if (S.map.dungeon) drawDungeonLight();
  if (night > 0 || warm > 0) {
    ctx.globalCompositeOperation = 'multiply';
    const r = Math.round(255 - night * 175 + warm * 0), gg = Math.round(255 - night * 160 - warm * 50), b = Math.round(255 - night * 95 - warm * 110);
    ctx.fillStyle = `rgb(${r},${gg},${b})`; ctx.fillRect(S.cam.x, S.cam.y, vw, vh);
    ctx.globalCompositeOperation = 'lighter';
    if (night > 0.3) {
      const a = (night - 0.3) / 0.7;
      for (const o of S.objects) {
        let lx, ly, rad;
        if (o.kind === 'lamp') { lx = o.fx; ly = o.fy - o.h + 12; rad = 60; }
        else if (o.light) { lx = o.fx; ly = o.fy - 14; rad = 70; }
        else if (o.kind === 'building') { lx = o.fx; ly = o.fy - o.h * 0.35; rad = o.w * 0.55; }
        else continue;
        const gr = ctx.createRadialGradient(lx, ly, 2, lx, ly, rad);
        gr.addColorStop(0, `rgba(255,190,90,${0.55 * a})`); gr.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = gr; ctx.fillRect(lx - rad, ly - rad, rad * 2, rad * 2);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // 滑鼠點的目的地：小圈圈
  if (S.goto && S.goto.mark) { const [mx, my] = S.goto.mark, a = 0.5 + Math.sin(performance.now() / 150) * 0.3;
    ctx.strokeStyle = `rgba(255,240,180,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(mx, my, 9, 4, 0, 0, Math.PI * 2); ctx.stroke(); }
  // 可以調查的東西：頭上顯示提示
  const t = !S.dialog && findTarget();
  drawQuestMarks(t && t.npc);
  if (t && t.npc) bubble(t.npc.x, t.npc.y - 50);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
// 畫面淡入淡出、遇敵閃光
function overlay() {
  drawIris();
  if (S.mapHurt > 0) { ctx.fillStyle = `rgba(220,40,30,${S.mapHurt * 0.5})`; ctx.fillRect(0, 0, cv.width, cv.height); S.mapHurt = Math.max(0, S.mapHurt - 0.03); }
  if (S.flashMap > 0) { ctx.fillStyle = `rgba(170,215,255,${S.flashMap * 0.45})`; ctx.fillRect(0, 0, cv.width, cv.height); S.flashMap = Math.max(0, S.flashMap - 0.025); }
  if (S.poisonFlash > 0) { ctx.fillStyle = `rgba(150,60,200,${S.poisonFlash})`; ctx.fillRect(0, 0, cv.width, cv.height); S.poisonFlash = Math.max(0, S.poisonFlash - 0.02); }
  if (S.fade > 0) { ctx.fillStyle = S.fadeColor || '#000'; ctx.globalAlpha = Math.min(1, S.fade); ctx.fillRect(0, 0, cv.width, cv.height); ctx.globalAlpha = 1; }
}
async function fadeTo(v, ms, color = '#000') {
  S.fadeColor = color; const a = S.fade, t0 = performance.now();
  while (true) { const k = Math.min(1, (performance.now() - t0) / ms); S.fade = a + (v - a) * k; if (k >= 1) break; await wait(16); }
}
async function changeMap(to, at) {
  S.busy = true; S.keys.clear(); S.goto = null;   // 滑鼠點出口：換地圖後不要繼續走
  await fadeTo(1, 250);
  dungeonTransit(S.map, MAPS[to]);
  useMap(to); S.player.x = at[0] * T; S.player.y = at[1] * T; resetTrail();
  if (MAPS[to].encounter) S.encounter = 500 + Math.random() * 600;
  startMusic(S.map.music, 1.0, 2.0);
  lastExit = null;
  await fadeTo(0, 250);
  S.busy = false;
}
// 地圖上的中毒：每隔遊戲時間 6 分鐘扣一點血，最多扣到 1 HP；時間到自然解除
function poisonTick() {
  const now = S.minutes + S.day * 1440;
  if (S.poisonClock == null || now < S.poisonClock) S.poisonClock = now;
  if (now - S.poisonClock < 6) return;
  S.poisonClock = now;
  let hit = false;
  for (const m of S.party) if (m.poison) {
    const st = heroStats(m), dmg = Math.max(1, Math.round(st.hp * m.poison.pow * 0.4));
    if (m.hp > 1) { m.hp = Math.max(1, m.hp - dmg); hit = true; }
    m.poison.min -= 6;
    if (m.poison.min <= 0) { delete m.poison; toast(`${HEROES[m.id].name}的毒退了`); }
  }
  if (hit) { sfx('poison'); S.poisonFlash = 0.35; }
}
async function battleFinished(result) {
  S.busy = true;
  await fadeTo(1, 300);
  S.minutes += 3;
  if (result === 'lose') {
    // 全滅：在教會醒來，金幣少一半，時間到隔天早上
    for (const m of S.party) { const st = heroStats(m); m.hp = st.hp; m.mp = st.mp; }
    const lost = Math.floor(S.gold / 2); S.gold -= lost;
    if (S.minutes > 7 * 60) S.day++;
    S.minutes = 7 * 60;
    for (const m of S.party) delete m.poison;
    const lostIn = S.map; dungeonTransit(S.map, VILLAGE);
    S.lastMob = null; if (S.mobs) S.mobs.field = null;
    useMap('village'); S.player.x = 20 * T; S.player.y = 11.0 * T; S.player.dir = 'down'; resetTrail();
    startMusic(S.map.music, 0.5, 4.0);
    await fadeTo(0, 400); S.busy = false;
    const elvin = S.npcs.find(n => n.id === 'elvin');
    openDialog('神父 艾爾文', [lostIn.dungeon ? '……你醒了。路過的冒險者在遺跡裡發現你，把你背了回來。' : '……你醒了。獵人在草原上發現你倒在那裡，把你抬了回來。', '傷我已經治好了。不過……你身上的錢袋好像輕了不少。', `（失去了 ${lost} 金幣）`, '夜裡的草原很危險，別太勉強自己。'], elvin);
    return;
  }
  const wasBoss = B.boss && result === 'win'; B.boss = false;
  mobAfterBattle(result);
  AUDIO.lastBattleEnd = performance.now();
  stopJingle(2.5);
  startMusic(S.map.music, 0.6, 3.0, (AUDIO.pos || {})[S.map.music] || 0);   // 野外音樂從剛才停下的地方慢慢回來
  await fadeTo(0, 300); S.busy = false;
  if (S.overflow) await handleOverflow();
  if (wasBoss) await bossDefeated();
}
function bubble(x, y) {
  const b = Math.sin(performance.now() / 200) * 1.5;
  ctx.fillStyle = '#1b1424'; ctx.fillRect(x - 6, y - 10 + b, 12, 12);
  ctx.fillStyle = '#ffd75a'; ctx.fillRect(x - 5, y - 9 + b, 10, 10);
  ctx.fillStyle = '#1b1424'; ctx.fillRect(x - 1, y - 7 + b, 2, 4); ctx.fillRect(x - 1, y - 2 + b, 2, 2);
}
function hud() {
  const hero = S.party[0];
  if (hero) $('hud-hp').innerHTML = S.party.map(m => { const st = heroStats(m);
    return `<div>${HEROES[m.id].name} Lv${m.lv}${heroDot(m) ? '<i class="pw-dot" title="有技能點還沒用，或有裝備可以穿"></i>' : ''}　HP <span class="${m.hp < st.hp * 0.3 ? 'low' : ''}">${m.hp}/${st.hp}</span>${m.poison ? ' <span class="psn">毒</span>' : ''}${m.scars ? ` <span class="scar">傷${m.scars}</span>` : ''}</div>`; }).join('') + `<div>${S.gold} G</div>`;
  $('btn-menu').classList.toggle('has-dot', S.party.some(heroDot));
  const m = Math.floor(S.minutes), hh = Math.floor(m / 60), mm = m % 60;
  const season = SEASONS[Math.floor(S.day / 30) % 4], d = S.day % 30 + 1;
  $('date').textContent = `${season} 第${d}日（${WEEKDAYS[S.day % 7]}曜）`;
  const h = hourNow(), part = h < 5 ? '深夜' : h < 7 ? '清晨' : h < 11 ? '上午' : h < 13 ? '中午' : h < 17 ? '下午' : h < 19 ? '黃昏' : '夜晚';
  $('time').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}　${part}`;
}

// ---------- 音樂 ----------
const AUDIO = { ctx: null, gain: null, src: null, on: true, buffers: {}, name: null };
// 戰鬥曲有前奏：播完前奏後在 loopStart～loopEnd 之間循環
const LOOPS = { battle: [12.72, 63.2459], field: [22.66, 62.64857], ruin: [15.23, 90.2301], boss: [3.5, 89.2141] };
// 每首曲子的音量和高音（shelf：削掉刺耳的高音，單位 dB）
const MIX = { village: { vol: 1 }, field: { vol: 1.1 }, battle: { vol: 0.8, shelf: -3 }, victory: { vol: 0.7 }, ruin: { vol: 0.95 }, boss: { vol: 0.8, shelf: -2 } };
const MUSIC_VOL = 0.42, SFX_VOL = 0.55;
// 玩家調的音量（0～1，冒險手記「系統」頁）；存在瀏覽器裡
const VOL = (() => { try { return { music: 1, sfx: 1, ...JSON.parse(localStorage.getItem('jrpg-vol') || '{}') }; } catch (e) { return { music: 1, sfx: 1 }; } })();
// 其他設定（存在這台電腦）：eqHint＝裝備格的紅點提醒
const OPT = (() => { try { return { eqHint: true, ...JSON.parse(localStorage.getItem('jrpg-opt') || '{}') }; } catch (e) { return { eqHint: true }; } })();
function setOpt(k, v) { OPT[k] = v; try { localStorage.setItem('jrpg-opt', JSON.stringify(OPT)); } catch (e) {} }
function setVolume(kind, v) {
  VOL[kind] = Math.max(0, Math.min(1, Math.round(v * 20) / 20));
  try { localStorage.setItem('jrpg-vol', JSON.stringify(VOL)); } catch (e) {}
  if (AUDIO.gain) AUDIO.gain.gain.value = MUSIC_VOL * VOL.music;
  if (AUDIO.sfx) AUDIO.sfx.gain.value = SFX_VOL * VOL.sfx;
}
// 連續戰鬥：上一場結束 10 秒內又開打，就不重複播開場的聲音、戰鬥曲接著播
const chainBattle = () => AUDIO.lastBattleEnd && performance.now() - AUDIO.lastBattleEnd < 10000;
async function loadMusic(name) {
  if (name in AUDIO.buffers) return AUDIO.buffers[name];
  try {
    const r = await fetch(`assets/music/${name}.mp3`);
    AUDIO.buffers[name] = r.ok ? await AUDIO.ctx.decodeAudioData(await r.arrayBuffer()) : null;
  } catch (e) { AUDIO.buffers[name] = null; }
  return AUDIO.buffers[name];
}
// 換曲子：舊的慢慢淡出、新的慢慢淡入
// fadeOut / fadeIn 單位是秒
async function startMusic(name, fadeOut = 0.8, fadeIn = 1.5, offset = 0) {
  if (AUDIO.name === name && AUDIO.cur) return;
  AUDIO.name = name;
  initAudio();
  stopMusic(fadeOut, true);
  const buf = await loadMusic(name);
  if (AUDIO.name !== name || !buf) return;   // 載入期間又換了曲子
  const c = AUDIO.ctx, t = c.currentTime, mix = MIX[name] || { vol: 1 };
  const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
  if (LOOPS[name]) { s.loopStart = LOOPS[name][0]; s.loopEnd = LOOPS[name][1]; }
  const sh = c.createBiquadFilter(); sh.type = 'highshelf'; sh.frequency.value = 2200; sh.gain.value = mix.shelf || 0;
  const g = c.createGain();
  g.gain.setValueAtTime(fadeIn > 0 ? 0.0001 : mix.vol, t);
  if (fadeIn > 0) g.gain.exponentialRampToValueAtTime(mix.vol, t + fadeIn);
  s.connect(sh); sh.connect(g); g.connect(AUDIO.gain); s.start(t, offset);
  AUDIO.cur = { s, g, name, t0: t - offset };
}
function stopMusic(fadeOut = 0.8, keepName = false) {
  if (!keepName) AUDIO.name = null;
  const cur = AUDIO.cur; AUDIO.cur = null;
  if (!cur || !AUDIO.ctx) return;
  const t = AUDIO.ctx.currentTime;
  // 記住停在哪裡（連續戰鬥時接著播）
  let pos = t - cur.t0; const lp = LOOPS[cur.name];
  if (lp && pos > lp[1]) pos = lp[0] + (pos - lp[0]) % (lp[1] - lp[0]);
  else if (!lp && cur.s.buffer) pos %= cur.s.buffer.duration;
  (AUDIO.pos = AUDIO.pos || {})[cur.name] = pos;
  cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(Math.max(0.0001, cur.g.gain.value), t);
  cur.g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, fadeOut));
  cur.s.stop(t + Math.max(0.05, fadeOut) + 0.05);
}
// 勝利的短曲：有 victory.mp3 就播它，沒有就用合成的音效代替；回傳長度（秒）
async function playJingle(name) {
  initAudio();
  if (AUDIO.chained) { sfx('win'); return 1; }   // 連續戰鬥：只響短短一聲
  const buf = await loadMusic(name);
  if (!buf) { sfx('win'); return 1.4; }
  const s = AUDIO.ctx.createBufferSource(), g = AUDIO.ctx.createGain();
  s.buffer = buf; g.gain.value = (MIX[name] || { vol: 1 }).vol; s.connect(g); g.connect(AUDIO.gain); s.start();
  AUDIO.jingle = { s, g };
  return buf.duration;
}
// 離開戰鬥時，勝利短曲如果還沒播完，就慢慢淡出
function stopJingle(fade = 2) {
  const j = AUDIO.jingle; AUDIO.jingle = null;
  if (!j || !AUDIO.ctx) return;
  const t = AUDIO.ctx.currentTime;
  j.g.gain.cancelScheduledValues(t); j.g.gain.setValueAtTime(j.g.gain.value, t); j.g.gain.linearRampToValueAtTime(0, t + fade);
  try { j.s.stop(t + fade + 0.05); } catch (e) {}
}
function initAudio() {
  if (AUDIO.ctx) return;
  const c = AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)();
  AUDIO.master = c.createGain(); AUDIO.master.gain.value = AUDIO.on ? 1 : 0; AUDIO.master.connect(c.destination);
  AUDIO.gain = c.createGain(); AUDIO.gain.gain.value = MUSIC_VOL * VOL.music; AUDIO.gain.connect(AUDIO.master);
  AUDIO.sfx = c.createGain(); AUDIO.sfx.gain.value = SFX_VOL * VOL.sfx; AUDIO.sfx.connect(AUDIO.master);
  // 白噪音（揮劍、打擊用）
  const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  AUDIO.noise = nb;
  // 先把音樂都載好，換曲子時才不會卡
  for (const n of ['village', 'field', 'battle', 'victory']) loadMusic(n);
}
// 全螢幕（手機瀏覽器上面那條會不見）；不支援的瀏覽器（iPhone）就不顯示按鈕
{
  const de = document.documentElement, req = de.requestFullscreen || de.webkitRequestFullscreen;
  // 按「開始遊戲」時：手機自動全螢幕＋鎖橫向
  window.goFullscreen = () => {
    if (!document.body.classList.contains('touch') || !req) return;
    try { const p = req.call(de, { navigationUI: 'hide' }); if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
  };
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (!req) { $('btn-full').classList.add('hidden'); $('rot-ios').textContent = '（建議用「加到主畫面」打開，畫面最大）'; }
  $('btn-full').onclick = () => {
    if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const p = req.call(de, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); }
  };
  const upd = () => $('btn-full').textContent = isFull() ? '✕' : '⛶';
  document.addEventListener('fullscreenchange', upd); document.addEventListener('webkitfullscreenchange', upd);
}
$('btn-sound').onclick = () => {
  AUDIO.on = !AUDIO.on; $('btn-sound').classList.toggle('off', !AUDIO.on);
  if (AUDIO.master) AUDIO.master.gain.value = AUDIO.on ? 1 : 0;
};

// ---------- 音效（用程式合成，不用音檔） ----------
function sfx(name) {
  const c = AUDIO.ctx; if (!c) return;
  const t = c.currentTime, out = AUDIO.sfx;
  const tone = (type, f0, f1, dur, vol, delay = 0) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t + delay); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + delay + dur);
    g.gain.setValueAtTime(0, t + delay); g.gain.linearRampToValueAtTime(vol, t + delay + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
    o.connect(g); g.connect(out); o.start(t + delay); o.stop(t + delay + dur + 0.02);
  };
  const noise = (dur, vol, ftype, f0, f1, q = 1, delay = 0) => {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = AUDIO.noise; f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t + delay); f.frequency.exponentialRampToValueAtTime(f1, t + delay + dur);
    g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t + delay, Math.random() * 0.5); s.stop(t + delay + dur + 0.02);
  };
  switch (name) {
    case 'cursor': tone('square', 1320, 1320, 0.04, 0.06); break;
    case 'ok': tone('square', 880, 880, 0.05, 0.07); tone('square', 1320, 1320, 0.07, 0.07, 0.05); break;
    case 'back': tone('square', 660, 440, 0.08, 0.06); break;
    case 'door': noise(0.12, 0.35, 'lowpass', 900, 300, 1); tone('triangle', 180, 120, 0.12, 0.08, 0.03); break;
    case 'swing': noise(0.14, 0.5, 'bandpass', 900, 4000, 1.2); break;
    case 'hit': noise(0.12, 0.9, 'lowpass', 3000, 300); tone('sine', 140, 45, 0.16, 0.9); tone('square', 220, 80, 0.06, 0.15); break;
    case 'crit': noise(0.18, 1, 'lowpass', 5000, 300); tone('sine', 160, 40, 0.22, 1); tone('triangle', 1800, 1200, 0.25, 0.25, 0.02); tone('square', 2400, 1600, 0.12, 0.08, 0.02); break;
    case 'thud': noise(0.15, 0.8, 'lowpass', 1500, 120); tone('sine', 110, 38, 0.2, 1); break;
    case 'bite': noise(0.08, 0.7, 'highpass', 2500, 1200); noise(0.14, 0.8, 'lowpass', 1800, 150, 1, 0.05); tone('sine', 120, 40, 0.18, 0.8, 0.05); break;
    case 'guard': tone('square', 900, 700, 0.06, 0.12); tone('triangle', 1500, 1400, 0.25, 0.18); noise(0.08, 0.4, 'highpass', 4000, 3000); break;
    case 'heal': [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.25, 0.18, i * 0.06)); break;
    case 'buff': [392, 523, 659].forEach((f, i) => tone('sawtooth', f, f * 1.02, 0.12, 0.08, i * 0.05)); break;
    case 'die': tone('square', 600, 80, 0.4, 0.12); noise(0.4, 0.35, 'lowpass', 2000, 100); break;
    case 'down': tone('triangle', 300, 70, 0.6, 0.35); break;
    case 'run': for (let i = 0; i < 4; i++) noise(0.05, 0.4, 'bandpass', 800, 600, 2, i * 0.08); break;
    case 'encounter': for (let i = 0; i < 3; i++) tone('square', 880 - i * 120, 300, 0.12, 0.12, i * 0.12); noise(0.4, 0.3, 'bandpass', 600, 3000, 0.8); break;
    case 'win': [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.56], [1047, 0.68]].forEach(([f, d], i) => tone('square', f, f, i === 5 ? 0.6 : 0.14, 0.1, d)); break;
    case 'charge': tone('sine', 300, 900, 0.35, 0.12); tone('triangle', 600, 1800, 0.35, 0.06, 0.05); break;
    case 'zap': tone('square', 1200, 300, 0.18, 0.1); noise(0.15, 0.3, 'bandpass', 3000, 800, 2); break;
    case 'fire': noise(0.35, 0.7, 'lowpass', 1200, 300); tone('sawtooth', 220, 90, 0.3, 0.1); break;
    case 'thunder': noise(0.5, 1, 'lowpass', 4000, 150); tone('sine', 80, 30, 0.5, 0.9); tone('square', 1800, 200, 0.1, 0.12); break;
    case 'boom': noise(0.2, 0.8, 'lowpass', 2500, 200); tone('sine', 180, 50, 0.2, 0.7); break;
    case 'join': [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.3, 0.2, i * 0.09)); break;
    case 'coin': tone('square', 1568, 1568, 0.05, 0.07); tone('square', 2093, 2093, 0.12, 0.07, 0.06); break;
    case 'equip': noise(0.06, 0.4, 'highpass', 3000, 2000); tone('triangle', 660, 990, 0.1, 0.12, 0.03); break;
    case 'anvil': tone('triangle', 1760, 1700, 0.3, 0.15); tone('square', 880, 860, 0.08, 0.08); noise(0.08, 0.5, 'highpass', 5000, 3000); break;
    case 'rare': [784, 988, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.22, 0.16, i * 0.07)); break;
    case 'poison': tone('sine', 300, 160, 0.18, 0.12); noise(0.12, 0.2, 'bandpass', 900, 500, 3); break;
    case 'howl': tone('sawtooth', 320, 520, 0.35, 0.06); tone('sawtooth', 520, 380, 0.6, 0.06, 0.35); tone('sine', 400, 600, 0.9, 0.08); break;
    case 'alert': tone('square', 988, 988, 0.06, 0.08); tone('square', 1318, 1318, 0.12, 0.08, 0.07); break;
    case 'levelup': [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.18, 0.2, i * 0.07)); break;
  }
}


// ---------- 輸入 ----------
// 按住會連續觸發的鍵：方向鍵、W、S（A、D 換分頁，按住不重複）
const holdKey = k => k.startsWith('Arrow') || k === 'w' || k === 's';
addEventListener('keydown', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (B.on) { e.preventDefault(); if (B.canSkip) { B.skip = true; return; } if (!e.repeat || holdKey(k)) battleKey(k); return; }
  if (S.choice && S.choice.codebox) return;   // 存檔碼的文字框：讓鍵盤正常打字、貼上
  if (S.choice) {
    e.preventDefault();
    // 選單剛打開的 0.3 秒內不吃確認鍵：避免同一下 Enter 打開又確認（例如旅館直接扣錢）
    if ([' ', 'Enter', 'z', 'e'].includes(k) && performance.now() - (S.choice.t0 || 0) < 300) return;
    if (!e.repeat || holdKey(k)) (S.choice.key || choiceKey)(k); return;
  }
  if (S.busy) return;
  if (k === 'k') { e.preventDefault(); if (!e.repeat && !S.dialog && S.party.some(m => treeOf(m))) fieldMenu({ skill: true }); return; }   // K：直接打開技能盤
  if (['m', 'i', 'Escape', 'Tab'].includes(k)) { e.preventDefault(); if (!e.repeat && !S.dialog) fieldMenu(); return; }
  if ([' ', 'Enter', 'e', 'z'].includes(k)) { e.preventDefault(); if (!e.repeat) interact(); return; }
  S.keys.add(k);
});
addEventListener('keyup', e => S.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
addEventListener('blur', () => S.keys.clear());
// 手機：左半邊拖曳＝搖桿；對話中點畫面任一處＝下一頁
let stickId = null, stickO = [0, 0];
cv.addEventListener('pointerdown', () => { if (B.on && B.canSkip) B.skip = true; });
cv.addEventListener('touchstart', e => {
  if (!document.body.classList.contains('touch')) { document.body.classList.add('touch'); resize(); }
  if (B.on) { battleTap(e.changedTouches[0].clientX, e.changedTouches[0].clientY); e.preventDefault(); return; }
  for (const t of e.changedTouches) {
    if (S.dialog) { advanceDialog(); continue; }
    if (t.clientX < innerWidth * 0.6 && stickId === null) {
      stickId = t.identifier; stickO = [t.clientX, t.clientY];
      const s = $('stick'); s.style.left = t.clientX + 'px'; s.style.top = t.clientY + 'px'; s.classList.remove('hidden');
    }
  }
  e.preventDefault();
}, { passive: false });
cv.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) if (t.identifier === stickId) {
    let dx = t.clientX - stickO[0], dy = t.clientY - stickO[1]; const d = Math.hypot(dx, dy), max = 45;
    if (d > max) { dx *= max / d; dy *= max / d; }
    S.input.x = dx / max; S.input.y = dy / max;
    $('stick-knob').style.transform = `translate(${dx}px, ${dy}px)`;
  }
  e.preventDefault();
}, { passive: false });
const endTouch = e => { for (const t of e.changedTouches) if (t.identifier === stickId) { stickId = null; S.input.x = S.input.y = 0; $('stick').classList.add('hidden'); $('stick-knob').style.transform = ''; } };
cv.addEventListener('touchend', endTouch); cv.addEventListener('touchcancel', endTouch);
$('btn-a').addEventListener('touchstart', e => { e.preventDefault(); interact(); }, { passive: false });
$('btn-a').addEventListener('click', interact);
$('btn-menu').onclick = () => fieldMenu();
$('dialog').addEventListener('click', () => advanceDialog());
cv.addEventListener('click', e => {
  if (B.on) return battleTap(e.clientX, e.clientY);
  if (document.body.classList.contains('touch')) return;   // 手機用搖桿
  if (S.dialog) return advanceDialog();
  if (S.choice || S.busy) return;
  clickMove(e.clientX, e.clientY);
});

// ---------- 開始 ----------
let last = 0;
function loop(t) {
  let dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  // 手機直拿：顯示「請轉橫」，遊戲暫停
  const portrait = document.body.classList.contains('touch') && innerHeight > innerWidth;
  $('rotate').classList.toggle('hidden', !portrait);
  if (portrait) dt = 0;
  update(dt);
  if (S.toast > 0 && (S.toast -= dt) <= 0) $('toast').classList.add('hidden');
  if (B.on) renderBattle(dt); else render();
  overlay(); hud();
  requestAnimationFrame(loop);
}
addEventListener('resize', resize);
loadAll().then(loadOptional).then(() => {
  recolorMonsters();
  setupWorld(); resize();
  if (Q.get('map') && MAPS[Q.get('map')]) { useMap(Q.get('map')); S.player.x = 24 * T; S.player.y = 9.6 * T; resetTrail(); }
  $('loading').classList.add('hidden'); $('btn-start').classList.remove('hidden');
  requestAnimationFrame(loop);
}).catch(src => { $('loading').textContent = '素材載入失敗：' + src; });
$('btn-start').onclick = () => titleStart();
// 測試用：網址加上 ?hour=21 可以直接跳到那個時間
const Q = new URLSearchParams(location.search);
{ const h = Q.get('hour'); if (h) S.minutes = parseFloat(h) * 60; }
// 測試用：?noenc 關掉遇敵；?map=field 直接從草原開始
const NO_ENCOUNTER = Q.has('noenc');

// 顯示版本號
document.getElementById('ver').textContent = VERSION;
document.getElementById('ver-note').textContent = VERSION_NOTE;
document.getElementById('ver-corner').textContent = VERSION;

// 電腦：滑鼠移到角色、怪物身上，顯示狀態
cv.addEventListener('mousemove', e => {
  if (!B.on || !B.party || (B.menu && B.menu.items && B.menu.items.length && $('b-menu').querySelector('.b-title') && $('b-menu').querySelector('.b-title').textContent.startsWith('查看'))) return;
  const x = e.clientX * (window.devicePixelRatio || 1) / B.scale, y = e.clientY * (window.devicePixelRatio || 1) / B.scale;
  const u = [...B.enemies, ...B.party].find(u => u.alive && u.x && Math.abs(x - u.x) < (u.fw || 30) / 2 + 4 && y > u.y - (u.fh || 46) - 16 && y < u.y + 8);
  if (u) showInfo(u); else hideInfo();
});
