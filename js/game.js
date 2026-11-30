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
  grassDirt: 'assets/tiles/grass-dirt.png', dirtPath: 'assets/tiles/dirt-path.png', pond: 'assets/tiles/pond.png',
  allen: 'assets/chars/allen-walk.png', chief: 'assets/chars/chief-walk.png', smith: 'assets/chars/smith-walk.png',
  tavernkeeper: 'assets/chars/tavernkeeper-walk.png', priest: 'assets/chars/priest-walk.png', guard: 'assets/chars/guard-walk.png',
};
for (const b of ['cottage', 'tavern', 'smith', 'church']) FILES[b] = `assets/buildings/${b}.png`;
for (const o of ['well', 'lamp', 'barrel', 'crates', 'signpost', 'haybale', 'rock', 'bench', 'market-stall', 'wagon', 'noticeboard',
  'flowerbed', 'fence', 'campfire', 'oak', 'pine', 'cherry', 'apple', 'bush', 'berry-bush', 'stump']) FILES[o] = `assets/objects/${o}.png`;
FILES.smith_building = FILES.smith; FILES.smith = 'assets/chars/smith-walk.png';

function loadAll() {
  return Promise.all(Object.entries(FILES).map(([k, src]) => new Promise((ok, err) => {
    const im = new Image(); im.onload = () => { IMG[k] = im; ok(); }; im.onerror = () => err(src); im.src = src;
  })));
}

// ---------- 遊戲狀態 ----------
const S = {
  map: VILLAGE, ground: null, blocked: null, objects: [], npcs: [],
  player: { x: 9.6 * T, y: 9.6 * T, dir: 'down', moving: false, anim: 0 },
  minutes: 8 * 60,           // 從第 1 天 08:00 開始
  day: 0, flags: {},
  dialog: null, toast: 0, cam: { x: 0, y: 0 }, scale: 2,
  input: { x: 0, y: 0 }, keys: new Set(),
};

function setupWorld() {
  const ts = buildTileset(IMG);
  const g = bakeGround(S.map, ts);
  S.ground = g.canvas; S.blocked = g.blocked;
  // 物件：算出圖片位置、碰撞範圍
  const objs = S.map.objects.map(o => ({ ...o }));
  // 地圖邊緣的樹（出口留空）
  const tr = ['oak', 'pine', 'cherry', 'pine', 'oak', 'apple', 'pine'];
  let n = 0; const op = S.map.border.openings, W = S.map.w, H = S.map.h;
  const near = (list, v) => list.some(o => Math.abs(o - v) <= 1);
  for (let x = 0.6; x < W; x += 1.7) if (!near(op.top, x)) objs.push({ img: tr[n++ % tr.length], x, y: 1.6 + (n % 2) * 0.6, kind: 'tree' });
  for (let x = 0.8; x < W; x += 1.9) if (!near(op.bottom, x)) objs.push({ img: tr[n++ % tr.length], x, y: H + 0.4, kind: 'tree' });
  for (let y = 3; y < H; y += 1.6) { if (!near(op.left, y)) objs.push({ img: tr[n++ % tr.length], x: 0.2, y, kind: 'tree' });
    if (!near(op.right, y)) objs.push({ img: tr[n++ % tr.length], x: W - 0.2, y, kind: 'tree' }); }
  S.objects = objs.map(o => {
    const key = o.img === 'smith' ? 'smith_building' : o.img, im = IMG[key];
    const w = im.width, h = im.height, fx = o.x * T, fy = o.y * T;
    let box;
    if (o.kind === 'building') box = [fx - w / 2 + 4, fy - h * 0.62, w - 8, h * 0.62 - 2];
    else if (o.kind === 'tree') box = [fx - 10, fy - 12, 20, 10];
    else if (o.kind === 'lamp' || o.kind === 'thin') box = [fx - 6, fy - 8, 12, 7];
    else if (o.kind === 'fence') box = [fx - w / 2, fy - 12, w, 10];
    else box = [fx - w * 0.42, fy - Math.min(h * 0.45, 30), w * 0.84, Math.min(h * 0.45, 30) - 2];
    const door = o.kind === 'building' ? { x: fx - w / 2 + w * o.door, y: fy } : null;
    return { ...o, im, w, h, fx, fy, box, door };
  });
  // NPC
  S.npcs = NPCS.map(d => ({ ...d, x: d.start[0] * T, y: d.start[1] * T, dir: 'down', moving: false, anim: 0, visible: true, wait: 0, target: null }));
}

// ---------- 碰撞 ----------
const FOOT = { w: 18, h: 8 };
function hits(x, y, self) {
  const L = x - FOOT.w / 2, R = x + FOOT.w / 2, Tp = y - FOOT.h, B = y;
  if (L < 0 || Tp < 0 || R > S.map.w * T || B > S.map.h * T) return true;
  for (let ty = Math.floor(Tp / T); ty <= Math.floor((B - 1) / T); ty++)
    for (let tx = Math.floor(L / T); tx <= Math.floor((R - 1) / T); tx++) if (S.blocked.has(tx + ',' + ty)) return true;
  for (const o of S.objects) { const [bx, by, bw, bh] = o.box; if (R > bx && L < bx + bw && B > by && Tp < by + bh) return true; }
  for (const c of [S.player, ...S.npcs]) {
    if (c === self || c.visible === false) continue;
    if (R > c.x - 8 && L < c.x + 8 && B > c.y - 6 && Tp < c.y) return true;
  }
  return false;
}
function moveChar(c, dx, dy) {
  // 分開 x、y 移動，撞到時可以沿著牆滑
  if (dx && !hits(c.x + dx, c.y, c)) c.x += dx;
  if (dy && !hits(c.x, c.y + dy, c)) c.y += dy;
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
  const plan = n.schedule.find(s => inSpan(h, s.from, s.to));
  n.moving = false;
  if (S.dialog && S.dialog.npc === n) return;
  let goal = null;
  if (plan.act === 'stand' || plan.act === 'home') goal = plan.at;
  if (plan.act === 'patrol') {
    // 巡邏：照順序走過每個點，每到一點停一下
    if (n.wait > 0) { n.wait -= dt; return; }
    n.pi = (n.pi || 0) % plan.points.length; goal = plan.points[n.pi];
  }
  if (plan.act === 'wander') {
    if (!n.visible) { n.visible = true; }
    if (n.wait > 0) { n.wait -= dt; return; }
    if (!n.target) { const [x0, y0, x1, y1] = plan.area; n.target = [x0 + Math.random() * (x1 - x0), y0 + Math.random() * (y1 - y0)]; n.stuck = 0; }
    goal = n.target;
  }
  if (plan.act !== 'home') n.visible = true;
  const gx = goal[0] * T, gy = goal[1] * T, dx = gx - n.x, dy = gy - n.y, dist = Math.hypot(dx, dy);
  if (dist < 3) {
    if (plan.act === 'home') n.visible = false;
    if (plan.act === 'stand' && plan.face) n.dir = plan.face;
    if (plan.act === 'wander') { n.target = null; n.wait = 2 + Math.random() * 4; }
    if (plan.act === 'patrol') { n.pi++; n.wait = 1.5 + Math.random() * 2; }
    return;
  }
  if (!n.visible) { n.x = gx; n.y = gy; return; }
  const step = Math.min(dist, n.speed * dt), ox = n.x, oy = n.y;
  moveChar(n, dx / dist * step, dy / dist * step);
  n.dir = faceOf(dx, dy, n.dir); n.moving = true; n.anim += dt;
  if (Math.hypot(n.x - ox, n.y - oy) < step * 0.3) { n.stuck = (n.stuck || 0) + dt; if (n.stuck > 1.5) { n.target = null; n.wait = 1; n.stuck = 0; if (plan.act === 'patrol') n.pi++; else if (plan.act !== 'wander') { n.x = gx; n.y = gy; } } }
}

// ---------- 調查／對話 ----------
function frontPoint() {
  const p = S.player, d = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[p.dir];
  return [p.x + d[0] * 22, p.y - 4 + d[1] * 22];
}
function findTarget() {
  const [fx, fy] = frontPoint();
  for (const n of S.npcs) if (n.visible && Math.hypot(n.x - fx, n.y - 4 - fy) < 22) return { npc: n };
  for (const o of S.objects) {
    if (o.door && Math.abs(fx - o.door.x) < 20 && Math.abs(fy - o.door.y) < 20) return { obj: o };
    if (!o.text || o.door) continue;
    const [bx, by, bw, bh] = o.box;
    if (fx > bx - 6 && fx < bx + bw + 6 && fy > by - 10 && fy < by + bh + 10) return { obj: o };
  }
  return null;
}
function interact() {
  if (S.dialog) return advanceDialog();
  const t = findTarget();
  if (!t) return;
  if (t.npc) {
    const n = t.npc, p = S.player;
    n.dir = faceOf(p.x - n.x, p.y - n.y, n.dir);
    openDialog(n.name, n.talk({ hour: hourNow(), flags: S.flags }), n);
  } else openDialog(null, t.obj.text);
}
function openDialog(name, pages, npc) {
  S.dialog = { name, pages: [].concat(pages), i: 0, npc };
  $('dialog').classList.remove('hidden');
  $('dlg-name').textContent = name || '';
  $('dlg-name').style.display = name ? '' : 'none';
  const pc = $('portrait'); pc.style.display = npc ? '' : 'none';
  if (npc) { const g = pc.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 48, 48); g.fillStyle = '#3a4270'; g.fillRect(0, 0, 48, 48); g.drawImage(IMG[npc.sheet], 48 + 12, 2, 24, 24, 0, 0, 48, 48); }
  $('dlg-text').textContent = S.dialog.pages[0];
}
function advanceDialog() {
  const d = S.dialog; d.i++;
  if (d.i >= d.pages.length) { S.dialog = null; $('dialog').classList.add('hidden'); return; }
  $('dlg-text').textContent = d.pages[d.i];
}
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.remove('hidden'); S.toast = 2.2; }

// ---------- 更新 ----------
let lastExit = null;
function update(dt) {
  if (!S.dialog) S.minutes += dt * (24 * 60) / DAY_SECONDS;
  if (S.minutes >= 24 * 60) { S.minutes -= 24 * 60; S.day++; }
  const p = S.player;
  let ix = S.input.x, iy = S.input.y;
  const k = S.keys;
  if (k.has('ArrowLeft') || k.has('a')) ix -= 1; if (k.has('ArrowRight') || k.has('d')) ix += 1;
  if (k.has('ArrowUp') || k.has('w')) iy -= 1; if (k.has('ArrowDown') || k.has('s')) iy += 1;
  const len = Math.hypot(ix, iy);
  p.moving = false;
  if (!S.dialog && len > 0.15) {
    const m = Math.min(1, len);
    moveChar(p, ix / len * SPEED * m * dt, iy / len * SPEED * m * dt);
    p.dir = faceOf(ix, iy, p.dir); p.moving = true; p.anim += dt * (0.8 + 0.5 * m);
  }
  for (const n of S.npcs) updateNPC(n, dt);
  // 出口提示
  const tx = Math.floor(p.x / T), ty = Math.floor((p.y - 2) / T);
  const ex = S.map.exits.find(e => tx >= e.x && tx < e.x + e.w && ty >= e.y && ty < e.y + e.h);
  if (ex && ex !== lastExit) toast(ex.text);
  lastExit = ex || null;
  if (S.toast > 0 && (S.toast -= dt) <= 0) $('toast').classList.add('hidden');
  $('btn-a').classList.toggle('near', !!(S.dialog || findTarget()));
}

// ---------- 畫面 ----------
function resize() {
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
  const rows = document.body.classList.contains('touch') ? 7 : 9;  // 手機畫面小，拉近一點
  S.scale = Math.max(1, Math.round(cv.height / (rows * T)));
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
  ctx.fillStyle = 'rgba(20,40,10,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y - 1, rx, Math.max(3, rx * 0.25), 0, 0, Math.PI * 2); ctx.fill();
}
function render() {
  const vw = cv.width / S.scale, vh = cv.height / S.scale, p = S.player;
  S.cam.x = Math.round(Math.max(0, Math.min(S.map.w * T - vw, p.x - vw / 2)));
  S.cam.y = Math.round(Math.max(0, Math.min(S.map.h * T - vh, p.y - 24 - vh / 2)));
  if (S.map.w * T < vw) S.cam.x = Math.round((S.map.w * T - vw) / 2);
  ctx.setTransform(S.scale, 0, 0, S.scale, -S.cam.x * S.scale, -S.cam.y * S.scale);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#2c5a2a'; ctx.fillRect(S.cam.x, S.cam.y, vw, vh);
  ctx.drawImage(S.ground, 0, 0);
  // 依腳底位置排序，越下面越晚畫
  const list = [];
  for (const o of S.objects) {
    if (o.fx + o.w / 2 < S.cam.x - 10 || o.fx - o.w / 2 > S.cam.x + vw + 10 || o.fy - o.h > S.cam.y + vh + 10 || o.fy < S.cam.y - 10) continue;
    list.push({ y: o.fy, o });
  }
  list.push({ y: p.y, c: p, sheet: 'allen' });
  for (const n of S.npcs) list.push({ y: n.y, c: n, sheet: n.sheet });
  list.sort((a, b) => a.y - b.y);
  for (const it of list) {
    if (it.c) { if (it.c.visible !== false) shadowAt(it.c.x, it.c.y, 11); drawChar(it.c, it.sheet); continue; }
    const o = it.o, x = Math.round(o.fx - o.w / 2), y = Math.round(o.fy - o.h);
    if (o.kind !== 'building' && o.kind !== 'fence') shadowAt(o.fx, o.fy, Math.min(o.w * 0.4, 34));
    // 主角躲在大東西後面時，讓它變半透明
    const behind = o.h > 60 && p.y < o.fy && p.x > x && p.x < x + o.w && p.y > y + 10;
    ctx.globalAlpha = behind ? 0.5 : 1;
    ctx.drawImage(o.im, x, y);
    ctx.globalAlpha = 1;
  }
  // 晝夜
  const [night, warm] = lightLevel(hourNow());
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
  // 可以調查的東西：頭上顯示提示
  const t = !S.dialog && findTarget();
  if (t && t.npc) bubble(t.npc.x, t.npc.y - 50);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
function bubble(x, y) {
  const b = Math.sin(performance.now() / 200) * 1.5;
  ctx.fillStyle = '#1b1424'; ctx.fillRect(x - 6, y - 10 + b, 12, 12);
  ctx.fillStyle = '#ffd75a'; ctx.fillRect(x - 5, y - 9 + b, 10, 10);
  ctx.fillStyle = '#1b1424'; ctx.fillRect(x - 1, y - 7 + b, 2, 4); ctx.fillRect(x - 1, y - 2 + b, 2, 2);
}
function hud() {
  const m = Math.floor(S.minutes), hh = Math.floor(m / 60), mm = m % 60;
  const season = SEASONS[Math.floor(S.day / 30) % 4], d = S.day % 30 + 1;
  $('date').textContent = `${season} 第${d}日（${WEEKDAYS[S.day % 7]}曜）`;
  const h = hourNow(), part = h < 5 ? '深夜' : h < 7 ? '清晨' : h < 11 ? '上午' : h < 13 ? '中午' : h < 17 ? '下午' : h < 19 ? '黃昏' : '夜晚';
  $('time').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}　${part}`;
}

// ---------- 音樂 ----------
const AUDIO = { ctx: null, gain: null, src: null, on: true, buffers: {} };
async function startMusic(name) {
  try {
    if (!AUDIO.ctx) { AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)(); AUDIO.gain = AUDIO.ctx.createGain(); AUDIO.gain.gain.value = 0.5; AUDIO.gain.connect(AUDIO.ctx.destination); }
    if (!AUDIO.buffers[name]) { const r = await fetch(`assets/music/${name}.mp3`); AUDIO.buffers[name] = await AUDIO.ctx.decodeAudioData(await r.arrayBuffer()); }
    if (AUDIO.src) AUDIO.src.stop();
    const s = AUDIO.ctx.createBufferSource(); s.buffer = AUDIO.buffers[name]; s.loop = true; s.connect(AUDIO.gain); s.start(); AUDIO.src = s;
  } catch (e) { console.warn('音樂無法播放', e); }
}
$('btn-sound').onclick = () => {
  AUDIO.on = !AUDIO.on; $('btn-sound').classList.toggle('off', !AUDIO.on);
  if (AUDIO.gain) AUDIO.gain.gain.value = AUDIO.on ? 0.5 : 0;
};

// ---------- 輸入 ----------
addEventListener('keydown', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if ([' ', 'Enter', 'e', 'z'].includes(k)) { e.preventDefault(); if (!e.repeat) interact(); return; }
  S.keys.add(k);
});
addEventListener('keyup', e => S.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
addEventListener('blur', () => S.keys.clear());
// 手機：左半邊拖曳＝搖桿；對話中點畫面任一處＝下一頁
let stickId = null, stickO = [0, 0];
cv.addEventListener('touchstart', e => {
  if (!document.body.classList.contains('touch')) { document.body.classList.add('touch'); resize(); }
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
$('dialog').addEventListener('click', () => advanceDialog());

// ---------- 開始 ----------
let last = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  update(dt); render(); hud();
  requestAnimationFrame(loop);
}
addEventListener('resize', resize);
loadAll().then(() => {
  setupWorld(); resize();
  $('loading').classList.add('hidden'); $('btn-start').classList.remove('hidden');
  requestAnimationFrame(loop);
}).catch(src => { $('loading').textContent = '素材載入失敗：' + src; });
$('btn-start').onclick = () => {
  $('title').classList.add('hidden');
  startMusic(S.map.music);
  setTimeout(() => openDialog(null, ['……', '（好亮。這裡是……哪裡？）', '（記得最後看到的是卡車的大燈……然後——）', '（總之，先四處看看吧。）']), 400);
};
// 測試用：網址加上 ?hour=21 可以直接跳到那個時間
{ const h = new URLSearchParams(location.search).get('hour'); if (h) S.minutes = parseFloat(h) * 60; }

// 顯示版本號
document.getElementById('ver').textContent = VERSION;
document.getElementById('ver-note').textContent = VERSION_NOTE;
document.getElementById('ver-corner').textContent = VERSION;
