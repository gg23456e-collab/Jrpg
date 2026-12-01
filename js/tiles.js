// ============================================================
// 地面：把草地、泥土地、小路、池塘自動接邊，預先畫成一張大圖
// ============================================================
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }
function tileOf(img, cx, cy) { const [c, g] = makeCanvas(T, T); g.drawImage(img, cx * T, cy * T, T, T, 0, 0, T, T); return c; }
function rotateCCW(tile) { const [c, g] = makeCanvas(T, T); g.translate(T / 2, T / 2); g.rotate(-Math.PI / 2); g.drawImage(tile, -T / 2, -T / 2); return c; }

function buildTileset(img) {
  const set = {};
  // 草地＋泥土（5×3）：左邊 3×3 是泥土地的九宮格，第 4 欄是草地，第 5 欄是泥土變化
  set.grass = [0, 1, 2].map(r => tileOf(img.grassDirt, 3, r));
  set.dirtVar = [0, 1].map(r => tileOf(img.grassDirt, 4, r));
  set.nine = {};
  for (let cy = 0; cy < 3; cy++) for (let cx = 0; cx < 3; cx++) set.nine[cx + ',' + cy] = tileOf(img.grassDirt, cx, cy);
  // 路的補件（4×3）
  const P = img.dirtPath;
  set.inner = { NW: tileOf(P, 0, 0), NE: tileOf(P, 1, 0), SW: tileOf(P, 2, 0), SE: tileOf(P, 3, 0) };
  const narrow = new Map();
  const put = (dirs, t) => narrow.set([...dirs].sort().join(''), t);
  put('NS', tileOf(P, 0, 1)); put('EW', tileOf(P, 1, 1)); put('SE', tileOf(P, 2, 1)); put('SW', tileOf(P, 3, 1));
  put('NE', tileOf(P, 0, 2)); put('NW', tileOf(P, 1, 2)); put('N', tileOf(P, 2, 2)); put('NSEW', tileOf(P, 3, 2));
  // 旋轉補出缺的方向（逆時針 90 度：N→W→S→E→N）
  const rot = { N: 'W', W: 'S', S: 'E', E: 'N' };
  for (let k = 0; k < 3; k++) for (const [dirs, t] of [...narrow]) {
    const nd = [...dirs].map(d => rot[d]).sort().join('');
    if (!narrow.has(nd)) narrow.set(nd, rotateCCW(t));
  }
  // T 字路口：十字路口蓋掉一邊
  const cross = narrow.get('ENSW'), ew = narrow.get('EW'), ns = narrow.get('NS');
  const tee = (miss) => {
    const [c, g] = makeCanvas(T, T); g.drawImage(cross, 0, 0);
    if (miss === 'N') g.drawImage(ew, 0, 0, T, 10, 0, 0, T, 10);
    if (miss === 'S') g.drawImage(ew, 0, 38, T, 10, 0, 38, T, 10);
    if (miss === 'W') g.drawImage(ns, 0, 0, 10, T, 0, 0, 10, T);
    if (miss === 'E') g.drawImage(ns, 38, 0, 10, T, 38, 0, 10, T);
    return c;
  };
  for (const d of 'NSEW') narrow.set([...'NSEW'].filter(x => x !== d).sort().join(''), tee(d));
  set.narrow = narrow;
  // 小河（5×3）：左 3×3 河岸、第 4 欄 內角 TL TR BL、第 5 欄 內角 BR、水、水＋石頭
  set.river = {};
  for (let cy = 0; cy < 3; cy++) for (let cx = 0; cx < 3; cx++) set.river[cx + ',' + cy] = tileOf(img.river, cx, cy);
  set.riverIn = { TL: tileOf(img.river, 3, 0), TR: tileOf(img.river, 3, 1), BL: tileOf(img.river, 3, 2), BR: tileOf(img.river, 4, 0) };
  set.water = [tileOf(img.river, 4, 1), tileOf(img.river, 4, 2)];
  // 山壁（5×3）：(1,1) 山頂、(1,2) 山頂下緣、第 4 欄 山壁 普通／藤蔓／洞穴、第 5 欄 瀑布 上中下
  set.cliff = { top: tileOf(img.cliff, 1, 1), rim: tileOf(img.cliff, 1, 2), face: [0, 1, 2].map(r => tileOf(img.cliff, 3, r)), fall: [0, 1, 2].map(r => tileOf(img.cliff, 4, r)) };
  set.pond = {};
  for (let cy = 0; cy < 3; cy++) for (let cx = 0; cx < 3; cx++) set.pond[cx + ',' + cy] = tileOf(img.pond, cx, cy);
  return set;
}

// 依地圖資料畫出整張地面，同時回傳哪些格子不能走（水）
function bakeGround(map, ts) {
  const W = map.w, H = map.h;
  const key = (x, y) => x + ',' + y;
  const wide = new Set(), path = new Set(), pond = new Set();
  for (const [x0, y0, x1, y1] of map.wide) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) wide.add(key(x, y));
  for (const [x, y] of map.path) path.add(key(x, y));
  if (map.pond) { const [x0, y0, x1, y1] = map.pond; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pond.add(key(x, y)); }
  const river = new Set(), bridge = new Set(), cl = map.cliff;
  for (const [x0, y0, x1, y1] of map.river || []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) river.add(key(x, y));
  for (const [x0, y0, x1, y1] of map.bridge || []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bridge.add(key(x, y));
  const isFall = (x, y) => cl && x === cl.fall && y >= cl.rows - 2 && y <= cl.rows;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const [c, g] = makeCanvas(W * T, H * T);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blocked = new Set();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const r = rnd();
    let tile = ts.grass[r < 0.75 ? 0 : r < 0.88 ? 1 : 2];
    const k = key(x, y);
    // 山壁：最上面是山頂，再來是山頂下緣、山壁正面；瀑布從下緣流到山腳
    if (cl && (y < cl.rows || isFall(x, y))) {
      if (!isFall(x, y)) g.drawImage(tile, x * T, y * T);
      const t = isFall(x, y) ? ts.cliff.fall[y - (cl.rows - 2)] : y < cl.rows - 2 ? ts.cliff.top : y === cl.rows - 2 ? ts.cliff.rim
        : ts.cliff.face[cl.cave && cl.cave.includes(x) ? 2 : cl.vines && cl.vines.includes(x) ? 1 : 0];
      g.drawImage(t, x * T, y * T); blocked.add(k); continue;
    }
    // 小河：自動接邊；瀑布那一格算成水；地圖外也算水（河流出地圖）
    if (river.has(k)) {
      const isR = (dx, dy) => { const xx = x + dx, yy = y + dy; return river.has(key(xx, yy)) || isFall(xx, yy) || (!inb(xx, yy) && yy >= H); };
      const cx = !isR(-1, 0) ? 0 : !isR(1, 0) ? 2 : 1, cy = !isR(0, -1) ? 0 : !isR(0, 1) ? 2 : 1;
      let t = ts.river[cx + ',' + cy];
      if (cx === 1 && cy === 1) t = !isR(-1, -1) ? ts.riverIn.TL : !isR(1, -1) ? ts.riverIn.TR : !isR(-1, 1) ? ts.riverIn.BL : !isR(1, 1) ? ts.riverIn.BR : ts.water[rnd() < 0.08 ? 1 : 0];
      g.drawImage(t, x * T, y * T);
      if (!bridge.has(k)) blocked.add(k);
      continue;
    }
    if (wide.has(k)) {
      const isW = (dx, dy) => wide.has(key(x + dx, y + dy)) || path.has(key(x + dx, y + dy)) || !inb(x + dx, y + dy);
      const cx = !isW(-1, 0) ? 0 : !isW(1, 0) ? 2 : 1, cy = !isW(0, -1) ? 0 : !isW(0, 1) ? 2 : 1;
      g.drawImage(cx === 1 && cy === 1 && rnd() < 0.15 ? ts.dirtVar[rnd() < 0.5 ? 0 : 1] : ts.nine[cx + ',' + cy], x * T, y * T);
      if (cx === 1 && cy === 1) {
        const h = T / 2, quad = { NW: [0, 0, -1, -1], NE: [h, 0, 1, -1], SW: [0, h, -1, 1], SE: [h, h, 1, 1] };
        for (const [q, [qx, qy, dx, dy]] of Object.entries(quad))
          if (!isW(dx, dy)) g.drawImage(ts.inner[q], qx, qy, h, h, x * T + qx, y * T + qy, h, h);
      }
      continue;
    }
    if (path.has(k)) {
      const D = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
      const con = Object.keys(D).filter(d => { const [dx, dy] = D[d]; const kk = key(x + dx, y + dy); return path.has(kk) || wide.has(kk) || !inb(x + dx, y + dy); }).sort().join('');
      tile = ts.narrow.get(con) || ts.narrow.get('ENSW');
    } else if (pond.has(k)) {
      const isP = (dx, dy) => pond.has(key(x + dx, y + dy)) || !inb(x + dx, y + dy);
      tile = ts.pond[(!isP(-1, 0) ? 0 : !isP(1, 0) ? 2 : 1) + ',' + (!isP(0, -1) ? 0 : !isP(0, 1) ? 2 : 1)];
      blocked.add(k);
    }
    g.drawImage(tile, x * T, y * T);
  }
  return { canvas: c, blocked };
}
