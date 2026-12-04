// ============================================================
// 地圖上看得到的怪物：在地上走動，碰到才開打，可以繞路躲開
// 沒有先攻（照速度決定順序）；等級比怪物高很多時，怪物不會追你，但也不會逃跑
// ============================================================
const MOB_SPEED = { slime: 34, goblin: 50, hornwolf: 70, goldslime: 60, skeleton: 40, bat: 62, ruinslime: 34, gargoyle: 0, ghost: 44 };
const MOB_CHASE = { slime: 70, goblin: 92, hornwolf: 112, goldslime: 0, skeleton: 80, bat: 108, ruinslime: 70, gargoyle: 100, ghost: 88 };   // 都比主角（132）慢一點，跑得掉
const MOB_SIGHT = 4.5 * T, MOB_LOSE = 7.5 * T, MOB_RESPAWN = 120;            // 重生：遊戲時間 120 分鐘
const MOB_LEASH = 5 * T, MOB_GAP = 4 * T, MOB_SAFE = 3;   // 地盤：離出生點最多 5 格；出生點彼此隔 4 格；打完 3 秒安全
const period = () => S.map.dungeon ? 'all' : inSpan(hourNow(), 19, 6) ? 'night' : 'day';

function mobState(mapId) {
  S.mobs = S.mobs || {};
  return S.mobs[mapId] = S.mobs[mapId] || { list: [], dead: [] };
}
// 找一個可以站的空位（離主角遠一點）
function mobSpot(others = []) {
  for (let k = 0; k < 60; k++) {
    const x = (1.5 + Math.random() * (S.map.w - 3)) * T, y = (2.5 + Math.random() * (S.map.h - 4)) * T;
    if (Math.hypot(x - S.player.x, y - S.player.y) < 7 * T) continue;
    if (mobBlocked(x, y)) continue;
    if (others.some(m => Math.hypot(m.home[0] - x, m.home[1] - y) < MOB_GAP)) continue;
    if ((S.map.noSpawn || []).some(([x0, y0, x1, y1]) => x / T >= x0 && x / T < x1 + 1 && y / T >= y0 && y / T < y1 + 1)) continue;
    if ((S.map.links || []).some(l => x / T >= l.x - 2 && x / T <= l.x + l.w + 2 && y / T >= l.y - 2 && y / T <= l.y + l.h + 2)) continue;
    return [x, y];
  }
  return null;
}
function mobBlocked(x, y) {
  const L = x - 8, R = x + 8, Tp = y - 6, Bt = y;
  if (L < T * 0.5 || Tp < T * 1.5 || R > (S.map.w - 0.5) * T || Bt > (S.map.h - 0.5) * T) return true;
  for (let ty = Math.floor(Tp / T); ty <= Math.floor((Bt - 1) / T); ty++)
    for (let tx = Math.floor(L / T); tx <= Math.floor((R - 1) / T); tx++) if (S.blocked.has(tx + ',' + ty)) return true;
  for (const o of S.objects) { if (!objOn(o)) continue; const [bx, by, bw, bh] = o.box; if (R > bx && L < bx + bw && Bt > by && Tp < by + bh) return true; }
  return false;
}
function spawnMob(others) {
  const sp = SPAWNS[S.mapId], per = period(), pool = sp[per];
  const sum = pool.reduce((s, x) => s + x[1], 0);
  let r = Math.random() * sum, form = pool[0][0];
  for (const [f, w] of pool) if ((r -= w) <= 0) { form = f; break; }
  const at = mobSpot(others); if (!at) return null;
  return { x: at[0], y: at[1], home: at, form, leader: form[0], per, awake: form[0] !== 'gargoyle', dir: Math.random() < 0.5 ? 'left' : 'right', wait: Math.random() * 2, target: null, chase: false, stun: 0, phase: Math.random() * 3 };
}
// 每一格更新
function updateMobs(dt) {
  const sp = SPAWNS[S.mapId];
  if (!sp || NO_ENCOUNTER) return;
  const st = mobState(S.mapId), p = S.player, per = period();
  const lv = Math.max(...S.party.map(m => m.lv)), ignore = lv >= sp.lv[1] + 5;   // 等級高很多：怪物不會追
  // 時段換了：不屬於這個時段的怪，在畫面外的時候消失
  const vw = cv.width / S.scale, vh = cv.height / S.scale;
  const offscreen = m => m.x < S.cam.x - 40 || m.x > S.cam.x + vw + 40 || m.y < S.cam.y - 40 || m.y > S.cam.y + vh + 60;
  st.list = st.list.filter(m => m.per === per || !offscreen(m));
  // 被打倒的過一段時間重生
  st.dead = st.dead.filter(t => t > S.minutes + S.day * 1440);
  while (st.list.length + st.dead.length < sp.count) { const m = spawnMob(st.list); if (!m) break; st.list.push(m); }
  S.safeT = Math.max(0, (S.safeT || 0) - dt);
  for (const m of st.list) {
    m.phase += dt;
    if (m.stun > 0) { m.stun -= dt; continue; }
    const d = Math.hypot(p.x - m.x, p.y - m.y), chaseSpd = MOB_CHASE[m.leader] || 0;
    // 石像鬼：裝成雕像不動，走近才醒過來
    if (!m.awake) { if (d < 2.3 * T && S.safeT <= 0) { m.awake = true; m.alert = 0.9; m.chase = true; sfx('alert'); S.quake = 0.2; } else continue; }
    // 離開地盤太遠：放棄追，走回出生點
    const fromHome = Math.hypot(m.x - m.home[0], m.y - m.home[1]);
    if (m.chase && fromHome > MOB_LEASH) { m.chase = false; m.back = true; m.target = null; }
    if (m.back) {
      if (fromHome < T) m.back = false;
      else { mobStep(m, m.home[0] - m.x, m.home[1] - m.y, (MOB_SPEED[m.leader] || 40) * 1.3 * dt); if (m.alert > 0) m.alert -= dt; continue; }
    }
    if (!ignore && chaseSpd && S.safeT <= 0 && (d < MOB_SIGHT || (m.chase && d < MOB_LOSE))) {
      if (!m.chase) { m.chase = true; m.alert = 0.6; }
      mobStep(m, p.x - m.x, p.y - m.y, chaseSpd * dt);
    } else {
      m.chase = false;
      if (m.wait > 0) { m.wait -= dt; continue; }
      if (!m.target) { const a = Math.random() * Math.PI * 2, r = Math.random() * 2.5 * T; m.target = [m.home[0] + Math.cos(a) * r, m.home[1] + Math.sin(a) * r]; m.tries = 0; }
      const dx = m.target[0] - m.x, dy = m.target[1] - m.y, dd = Math.hypot(dx, dy);
      if (dd < 3 || ++m.tries > 300) { m.target = null; m.wait = 1.5 + Math.random() * 3; continue; }
      mobStep(m, dx, dy, (MOB_SPEED[m.leader] || 40) * dt);
    }
    if (m.alert > 0) m.alert -= dt;
    // 碰到了
    if (S.safeT <= 0 && Math.abs(p.x - m.x) < 18 && Math.abs(p.y - m.y) < 14) { mobEncounter(m); return; }
  }
}
function mobStep(m, dx, dy, step) {
  const dd = Math.hypot(dx, dy); if (dd < 0.01) return;
  const sx = dx / dd * step, sy = dy / dd * step;
  if (!mobBlocked(m.x + sx, m.y)) m.x += sx;
  if (!mobBlocked(m.x, m.y + sy)) m.y += sy;
  if (Math.abs(dx) > 1) m.dir = dx < 0 ? 'left' : 'right';
  m.moving = true;
}
// 隊伍人越多、怪物越多：一個人 1～2 隻、兩個人 2～4 隻、三個人 3～5 隻
function partyForm(form) {
  const n = Math.max(1, S.party.filter(m => m.hp > 0).length);
  const lo = n, hi = n === 1 ? 2 : Math.min(4, n + 2);   // 最多 4 隻（太多不好看，範圍招也太強）
  let want = Math.max(lo, Math.min(hi, form.length + (n - 1) + (n > 1 && Math.random() < 0.5 ? 1 : 0)));
  // 遺跡的怪（tough）：隻數少一半左右，單隻比較強（怪物重做 2A）
  // 一個人 1 隻、兩個人 1～2、三個人 2～3、四個人 3～4（大隊伍不能砍一半，不然四個人打兩隻太輕鬆）
  // 草原的怪（tough: 'field'）比遺跡寬一點：一個人 1～2 隻、兩個人 2～3、三個人 3～4、四個人 4
  const coin = Math.random() < 0.5 ? 1 : 0;
  if (form.every(id => ENEMIES[id] && ENEMIES[id].tough)) want = form.some(id => ENEMIES[id].tough === 'field') ? (n === 1 ? (Math.random() < 0.3 ? 2 : 1) : Math.min(4, n + coin)) : n === 1 ? 1 : Math.min(4, n - 1 + coin);
  const list = form.slice(0, want);
  while (list.length < want) list.push(pick(form.filter(id => id !== 'gargoyle').length ? form.filter(id => id !== 'gargoyle') : form));   // 補上同一群的怪（石像鬼不多補）
  return list;
}
// 碰到怪物：頭上跳「！」，畫面從四周暗下來，進入戰鬥
async function mobEncounter(m) {
  S.busy = true; S.keys.clear(); S.input.x = S.input.y = 0;
  S.lastMob = m; m.alert = 0.7; if (!chainBattle()) sfx('alert');   // 連續戰鬥不再響驚嘆聲
  await wait(550);
  await irisTo(1, 520);
  startBattle(partyForm(m.form));
  S.iris = 0; S.fade = 1; S.fadeColor = '#000';
  await fadeTo(0, 300);
  S.busy = false;
}
// 戰鬥結束後：贏了怪物消失（過一段時間重生），逃跑的話怪物愣住幾秒、主角有短暫的無敵時間
function mobAfterBattle(result) {
  const m = S.lastMob; S.lastMob = null;
  if (!m) return;
  const st = mobState(S.mapId);
  if (result === 'win') { st.list = st.list.filter(x => x !== m); st.dead.push(S.map.dungeon ? Infinity : S.minutes + S.day * 1440 + MOB_RESPAWN); }
  else { m.stun = 3; m.chase = false; }
  // 不管輸贏逃跑：3 秒不會被追；太近的怪物被嚇退
  S.safeT = MOB_SAFE;
  const p = S.player;
  for (const o of st.list) {
    const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1;
    o.chase = false; o.target = null;
    if (d < 3 * T) for (let i = 0; i < 24; i++) mobStep(o, dx / d, dy / d, T / 8);
  }
}
// 畫地圖上的怪物（用戰鬥圖的待機格縮小，加一點彈跳）
function mobDrawList() {
  const sp = SPAWNS[S.mapId];
  if (!sp || NO_ENCOUNTER) return [];
  return mobState(S.mapId).list.map(m => ({ y: m.y, mob: m }));
}
function drawMob(m) {
  const d = ENEMIES[m.leader], im = IMG['mon_' + d.img]; if (!im) return;
  const k = 1;   // 跟戰鬥裡一樣大（1A）
  const w = d.fw * k, h = d.fh * k, f = !m.awake ? 4 : Math.floor(m.phase / 0.4) % 2;
  const fly = d.fly ? 8 + Math.sin(m.phase * 4) * 2 : 0;
  const hop = m.leader.includes('slime') ? Math.abs(Math.sin(m.phase * 5)) * 3 : (m.chase && !d.fly ? Math.abs(Math.sin(m.phase * 12)) * 1.5 : 0);
  shadowAt(m.x, m.y, Math.min(14, w * 0.35) * (fly ? 0.7 : 1));
  ctx.save(); ctx.translate(Math.round(m.x), Math.round(m.y - hop - fly));
  if (m.dir === 'left') ctx.scale(-1, 1);
  ctx.globalAlpha = d.ghostly ? 0.72 + Math.sin(m.phase * 2) * 0.12 : 1;
  if (m.stun > 0) ctx.globalAlpha *= 0.6 + Math.sin(m.phase * 20) * 0.3;
  ctx.drawImage(im, f * d.fw, 0, d.fw, d.fh, Math.round(-w / 2), Math.round(-h + 1), Math.round(w), Math.round(h));
  ctx.restore();
  // 偽裝的石像鬼：眼睛偶爾閃一下（真的雕像不會）
  if (!m.awake && Math.sin(m.phase * 1.7) > 0.55) { ctx.fillStyle = 'rgba(255,220,80,0.9)'; const ex = Math.round(m.x + (m.dir === 'left' ? -1 : 1) * w * 0.17), ey = Math.round(m.y - h * 0.62); ctx.fillRect(ex, ey, 1, 1); ctx.fillRect(ex + (m.dir === 'left' ? -3 : 3), ey, 1, 1); }
  // 群體：旁邊畫小點表示有幾隻
  if (m.form.length > 1) { ctx.fillStyle = '#1b1424'; for (let i = 0; i < m.form.length; i++) ctx.fillRect(Math.round(m.x - m.form.length * 2.5 + i * 5), Math.round(m.y + 3), 3, 3); ctx.fillStyle = '#ffd75a'; for (let i = 0; i < m.form.length; i++) ctx.fillRect(Math.round(m.x - m.form.length * 2.5 + i * 5) + 1, Math.round(m.y + 4), 1, 1); }
  if (m.alert > 0) {   // 「！」
    const y = m.y - h - 14 - Math.max(0, m.alert - 0.4) * 20;
    ctx.fillStyle = '#1b1424'; ctx.fillRect(Math.round(m.x - 5), Math.round(y - 11), 10, 15);
    ctx.fillStyle = '#ff6a4a'; ctx.fillRect(Math.round(m.x - 4), Math.round(y - 10), 8, 13);
    ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(m.x - 1), Math.round(y - 8), 2, 6); ctx.fillRect(Math.round(m.x - 1), Math.round(y), 2, 2);
  }
}
// 畫面從四周收進來變黑
async function irisTo(v, ms) {
  const a = S.iris || 0, t0 = performance.now();
  while (true) { const k = Math.min(1, (performance.now() - t0) / ms); S.iris = a + (v - a) * ease(k); if (k >= 1) break; await wait(16); }
}
function drawIris() {
  if (!S.iris) return;
  const w = cv.width, h = cv.height, p = S.player;
  const cx = (p.x - S.cam.x) * S.scale, cy = (p.y - 20 - S.cam.y) * S.scale;
  const R = Math.hypot(w, h) * (1 - S.iris);
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.arc(cx, cy, Math.max(0, R), 0, Math.PI * 2, true); ctx.fill('evenodd');
}
