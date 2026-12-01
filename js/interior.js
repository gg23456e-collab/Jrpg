// ============================================================
// 室內：進門換地圖。地板＋後牆＋家具拼出來（GPT 第九批的地磚和家具）
// 地磚表 assets/tiles/int-*.png（5×3）：第 4 欄 牆面（3 種）、第 5 欄 地板 普通／變化／門口地墊
// 房間的格子：第 0 列 牆頂（黑）、第 1 列 後牆、2～h-2 列 地板、最下面一列 下牆（出口那格可以走）
// 左右兩邊各一格牆
// ============================================================
const INT_STYLE = {
  wood: { tiles: 'int_wood', kit: 'int_wood_kit', dark: '#24160c', edge: '#6b4322' },
  stone: { tiles: 'int_stone', dark: '#1c1612', edge: '#5a4a3c' },
  church: { tiles: 'int_church', dark: '#1a1e2a', edge: '#5f7ea8' },
  tavern: { tiles: 'int_tavern', dark: '#1e0f0a', edge: '#5a2a18' },
};
// 圖片清單（game.js 的 FILES 建好之後併進去）
const INT_FILES = {};
for (const k in INT_STYLE) { INT_FILES['int_' + k] = `assets/tiles/int-${k}.png`; if (INT_STYLE[k].kit) INT_FILES[INT_STYLE[k].kit] = `assets/tiles/int-${k}-kit.png`; }
for (const o of ['bed', 'nightstand', 'wardrobe', 'bigchest', 'roundtable', 'chair', 'longtable', 'woodbench', 'fireplace', 'kitchen', 'bookshelf', 'desk', 'plant', 'woodpile', 'barrel2', 'weaponrack',
  'counter', 'bar', 'forge', 'anvil', 'pew', 'altar2', 'lectern', 'font', 'cauldron', 'potionshelf', 'dryrack', 'mortar', 'millstone', 'grainsacks', 'haystack', 'armorstand',
  'chair-d', 'chair-u', 'chair-l', 'chair-r', 'stool', 'table-round', 'table-long', 'table-sq', 'barstool', 'bed-top', 'rug', 'crate']) INT_FILES[o] = `assets/objects/${o}.png`;

// 室內地圖：style、大小、出口的 x、回村子的位置（out），後牆的樣式（wall：每格用第幾種牆面）
// 家具座標跟村子一樣是「腳底中心」（格）。靠牆的家具 y 約 2.4～2.7
function interiorMap(id, d) {
  // 有「牆零件」的風格（第十批）：後牆 2 格高、出口是倒數第 2 列的門口那格
  const kit = !!INT_STYLE[d.style].kit, ey = kit ? d.h - 2 : d.h - 1;
  const m = { name: d.name, interior: d.style, w: d.w, h: d.h, music: 'village', exitX: d.exit, out: d.out, spawn: [d.exit + 0.5, ey - 0.15],
    wall: d.wall || [], carpet: d.carpet || [], wide: [], path: [], border: { noTop: true, openings: {} },
    exits: [], links: [{ x: d.exit, y: ey, w: 1, h: 1, to: 'village', at: d.out }],
    objects: d.objects.map(o => ({ kind: 'prop', ...o })) };
  MAPS[id] = m;
  return m;
}
interiorMap('in_inn', { name: '旅館「月眠亭」', style: 'wood', w: 11, h: 9, exit: 5, out: [5.5, 13.8], wall: [0, 0, 2, 1, 0, 3, 0, 1, 2, 0, 0],   // 木造：0 素面 1 柱子 2 窗戶 3 架子
  objects: [
    { img: 'counter', x: 3.0, y: 3.5, inn: true, text: ['旅館的櫃檯。桌上放著一本住宿登記簿。'] },
    { img: 'plant', x: 1.5, y: 2.6 },
    { img: 'bed-top', x: 7.2, y: 3.9, text: ['整理得很乾淨的床。'] }, { img: 'nightstand', x: 8.4, y: 2.7 }, { img: 'bed-top', x: 9.5, y: 3.9, text: ['整理得很乾淨的床。'] },
    { img: 'rug', x: 5.5, y: 6.4, kind: 'flat' },
    { img: 'table-round', x: 8.4, y: 6.6 }, { img: 'chair-r', x: 7.2, y: 6.4 }, { img: 'chair-l', x: 9.6, y: 6.4 },
    { img: 'woodbench', x: 2.6, y: 6.6 },
  ] });
interiorMap('in_tavern', { name: '酒館「醉月亭」', style: 'tavern', w: 12, h: 8, exit: 6, out: [11.0, 13.8], wall: [0, 0, 2, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  objects: [
    { img: 'bar', x: 3.2, y: 3.4, shop: 'tavern', text: ['吧台。瑪莎擦著杯子。'] },
    { img: 'barrel2', x: 1.5, y: 2.6 }, { img: 'barrel2', x: 5.0, y: 2.6 },
    { img: 'fireplace', x: 10.0, y: 2.5, light: true },
    { img: 'barstool', x: 2.4, y: 4.2 }, { img: 'barstool', x: 4.0, y: 4.2 },
    { img: 'table-round', x: 7.6, y: 5.0 }, { img: 'chair-r', x: 6.6, y: 4.8 }, { img: 'chair-l', x: 8.6, y: 4.8 },
    { img: 'table-round', x: 10.0, y: 6.6 }, { img: 'chair-r', x: 9.0, y: 6.4 }, { img: 'chair-l', x: 11.0, y: 6.4 },
    { img: 'table-long', x: 3.4, y: 6.6 }, { img: 'chair-d', x: 2.8, y: 5.5 }, { img: 'chair-d', x: 4.0, y: 5.5 },
  ] });
interiorMap('in_smith', { name: '葛倫的鐵匠鋪', style: 'stone', w: 10, h: 8, exit: 5, out: [25.0, 20.8], wall: [0, 0, 1, 0, 0, 0, 2, 0, 0, 0],
  objects: [
    { img: 'forge', x: 2.3, y: 2.6, light: true, text: ['熔爐燒得通紅，熱氣撲面而來。'] },
    { img: 'anvil', x: 3.8, y: 4.3 },
    { img: 'armorstand', x: 7.6, y: 2.6, text: ['掛著一套鎧甲和盾牌。是葛倫的得意之作。'] },
    { img: 'counter', x: 6.8, y: 5.6, shop: 'smith', text: ['鐵匠鋪的櫃檯。'] },
    { img: 'barrel2', x: 8.6, y: 4.4 }, { img: 'woodpile', x: 1.8, y: 6.3 },
  ] });
interiorMap('in_church', { name: '教會', style: 'church', w: 11, h: 10, exit: 5, out: [20.0, 10.8], wall: [0, 0, 1, 0, 2, 0, 2, 0, 1, 0, 0], carpet: [5],
  objects: [
    { img: 'altar2', x: 5.5, y: 2.7, heal: true, text: ['祭壇。'] },
    { img: 'font', x: 9.0, y: 2.8, text: ['聖水盆。水面映著彩繪玻璃的光。'] },
    { img: 'lectern', x: 2.2, y: 2.8, text: ['講台上攤著一本很舊的聖典。'] },
    { img: 'pew', x: 3.0, y: 5.2 }, { img: 'pew', x: 8.0, y: 5.2 }, { img: 'pew', x: 3.0, y: 7.0 }, { img: 'pew', x: 8.0, y: 7.0 },
  ] });
interiorMap('in_chief', { name: '村長的家', style: 'wood', w: 9, h: 8, exit: 4, out: [26.0, 13.8], wall: [0, 0, 0, 2, 0, 1, 0, 2, 0],
  objects: [
    { img: 'bookshelf', x: 1.8, y: 2.5, text: ['書架上擺滿了村子的紀錄和舊地圖。'] },
    { img: 'desk', x: 3.5, y: 2.7 },
    { img: 'bed-top', x: 7.4, y: 3.9 },
    { img: 'bigchest', x: 6.6, y: 6.2, storage: true, text: ['村長的儲藏箱。村長說可以借你放東西。'] },
    { img: 'rug', x: 4.3, y: 5.4, kind: 'flat' }, { img: 'table-sq', x: 4.3, y: 4.9 }, { img: 'chair-r', x: 3.4, y: 4.8 }, { img: 'plant', x: 1.5, y: 6.5 },
  ] });
interiorMap('in_home', { name: '艾倫的家', style: 'wood', w: 8, h: 8, exit: 4, out: [38.0, 20.8], wall: [0, 0, 2, 0, 1, 0, 3, 0],
  objects: [
    { img: 'bed-top', x: 1.8, y: 3.9, bed: true, text: ['你的床。'] }, { img: 'crate', x: 3.2, y: 2.8 },
    { img: 'bigchest', x: 6.3, y: 2.7, text: ['空空的箱子。（修好房子之後可以當倉庫）'] },
    { img: 'woodpile', x: 6.4, y: 5.6, text: ['清理時拆下來的破木板。'] },
  ] });

// 畫出室內的地面
function bakeInteriorKit(map) {
  const st = INT_STYLE[map.interior], src = IMG[st.tiles], kit = IMG[st.kit], W = map.w, H = map.h;
  const [c, g] = makeCanvas(W * T, H * T), blocked = new Set();
  const k = (cx, cy, x, y) => g.drawImage(kit, cx * T, cy * T, T, T, x * T, y * T, T, T);
  g.fillStyle = st.dark; g.fillRect(0, 0, W * T, H * T);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const inX = x > 0 && x < W - 1;
    if (inX && y < 2) { k(map.wall[x] || 0, y, x, y); blocked.add(x + ',' + y); continue; }   // 後牆 2 格高
    if (!inX || y >= H - 1) { blocked.add(x + ',' + y); continue; }
    const bottom = y === H - 2;
    if (bottom && x === map.exitX) { k(3, 2, x, y); continue; }   // 門口
    k(bottom ? 2 : 1, 2, x, y);
    if (map.carpet.includes(x)) g.drawImage(src, 4 * T, 1 * T, T, T, x * T, y * T, T, T);
    if (x === 1) k(0, 2, x, y);   // 左牆邊
    if (x === W - 2) { g.save(); g.translate((x + 1) * T, y * T); g.scale(-1, 1); g.drawImage(kit, 0, 2 * T, T, T, 0, 0, T, T); g.restore(); }   // 右牆邊（左右翻）
    if (bottom && (x === 1 || x === W - 2)) g.drawImage(kit, 2 * T, 2 * T + T - 10, T, 10, x * T, y * T + T - 10, T, 10);   // 角落補上下牆邊
  }
  // 後牆下面一點陰影
  const gr = g.createLinearGradient(0, 2 * T, 0, 2 * T + 12); gr.addColorStop(0, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(T, 2 * T, (W - 2) * T, 12);
  return { canvas: c, blocked };
}
function bakeInterior(map) {
  const st = INT_STYLE[map.interior], src = IMG[st.tiles], W = map.w, H = map.h;
  if (st.kit) return bakeInteriorKit(map);
  const [c, g] = makeCanvas(W * T, H * T), blocked = new Set();
  const put = (cx, cy, x, y) => g.drawImage(src, cx * T, cy * T, T, T, x * T, y * T, T, T);
  g.fillStyle = st.dark; g.fillRect(0, 0, W * T, H * T);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const floor = x > 0 && x < W - 1 && y >= 2 && y < H - 1;
    if (floor) put(4, map.carpet.includes(x) ? 1 : 0, x, y);
    else if (y === 1 && x > 0 && x < W - 1) put(3, map.wall[x] || 0, x, y);
    else if (y === H - 1 && x === map.exitX) { put(4, 2, x, y); continue; }
    if (!floor) blocked.add(x + ',' + y);
  }
  // 牆頂的邊和陰影：左右、下面的牆用細邊；後牆下面、左右牆旁邊加一點陰影
  const ix = T, iw = (W - 2) * T, top = T, bot = (H - 1) * T;
  g.fillStyle = st.edge; g.fillRect(ix - 5, top, 5, bot - top); g.fillRect(ix + iw, top, 5, bot - top);
  g.fillRect(ix - 5, bot, map.exitX * T - ix + 5, 5); g.fillRect((map.exitX + 1) * T, bot, ix + iw + 5 - (map.exitX + 1) * T, 5);
  g.fillRect(ix - 5, top - 4, iw + 10, 4);
  const sh = (x, y, w, h, x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
  sh(ix, 2 * T, iw, 14, 0, 2 * T, 0, 2 * T + 14);
  sh(ix, 2 * T, 12, bot - 2 * T, ix, 0, ix + 12, 0);
  sh(ix + iw - 12, 2 * T, 12, bot - 2 * T, ix + iw, 0, ix + iw - 12, 0);
  return { canvas: c, blocked };
}
function interiorBuild(map) {
  const g = bakeInterior(map);
  const objs = map.objects.map(o => {
    const im = IMG[o.img], w = im.width, h = im.height, fx = o.x * T, fy = o.y * T;
    const box = o.kind === 'flat' ? [0, 0, 0, 0] : [fx - w * 0.44, fy - Math.min(h * 0.5, 34), w * 0.88, Math.min(h * 0.5, 34) - 2];
    return { ...o, im, w, h, fx, fy, box };
  });
  return { ground: g.canvas, blocked: g.blocked, objects: objs };
}
// 從村子走進建築
async function enterBuilding(o) {
  const m = MAPS[o.enter];
  sfx('door');
  await changeMap(o.enter, m.spawn);
  S.player.dir = 'up';
}
