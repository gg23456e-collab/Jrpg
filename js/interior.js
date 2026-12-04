// ============================================================
// 室內：進門換地圖。地板＋後牆＋家具拼出來（GPT 第九批的地磚和家具）
// 地磚表 assets/tiles/int-*.png（5×3）：第 4 欄 牆面（3 種）、第 5 欄 地板 普通／變化／門口地墊
// 房間的格子：第 0 列 牆頂（黑）、第 1 列 後牆、2～h-2 列 地板、最下面一列 下牆（出口那格可以走）
// 左右兩邊各一格牆
// ============================================================
const INT_STYLE = {
  wood: { tiles: 'int_wood', kit: 'int_wood_kit', dark: '#24160c', edge: '#6b4322' },
  stone: { tiles: 'int_stone', kit: 'int_stone_kit', dark: '#1c1612', edge: '#5a4a3c' },
  church: { tiles: 'int_church', kit: 'int_church_kit', dark: '#1a1e2a', edge: '#5f7ea8' },
  tavern: { tiles: 'int_tavern', kit: 'int_tavern_kit', dark: '#1e0f0a', edge: '#5a2a18' },
};
// 圖片清單（game.js 的 FILES 建好之後併進去）
const INT_FILES = { int_carpet: 'assets/tiles/int-carpet.png' };
for (const k in INT_STYLE) { INT_FILES['int_' + k] = `assets/tiles/int-${k}.png`; INT_FILES['int_' + k + '_floor'] = `assets/tiles/int-${k}-floor.png`; if (INT_STYLE[k].kit) INT_FILES[INT_STYLE[k].kit] = `assets/tiles/int-${k}-kit.png`; }
for (const o of ['bed', 'nightstand', 'wardrobe', 'bigchest', 'roundtable', 'chair', 'longtable', 'woodbench', 'fireplace', 'kitchen', 'bookshelf', 'desk', 'plant', 'woodpile', 'barrel2', 'weaponrack',
  'counter', 'bar', 'forge', 'anvil', 'pew', 'altar2', 'lectern', 'font', 'cauldron', 'potionshelf', 'dryrack', 'mortar', 'millstone', 'grainsacks', 'haystack', 'armorstand',
  'chair-d', 'chair-u', 'chair-l', 'chair-r', 'stool', 'table-round', 'table-long', 'table-sq', 'barstool', 'bed-top', 'rug', 'crate',
  'pew-b', 'pew-bs', 'bench-l', 'bench-s', 'kneeler', 'donation', 'candlestand',
  'breadbasket', 'applecrate', 'grainsack', 'books', 'wallshelf', 'flowertable', 'tallplant', 'flowerpot', 'pinboard', 'menuboard', 'keg', 'mopbucket', 'screen', 'coatrack', 'floorcandle', 'boots', 'doormat',
  'loom', 'spinwheel', 'yarnbasket', 'clothrack', 'workbench', 'rockchair', 'toolboard', 'planks', 'hideframe', 'dogbowl', 'meatrack', 'arrowbarrel', 'fleece', 'milkcan', 'toysword', 'bellstool']) INT_FILES[o] = `assets/objects/${o}.png`;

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
    { img: 'counter', x: 2.6, y: 3.6, inn: true, text: ['旅館的櫃檯。桌上放著一本住宿登記簿。'] },
    { img: 'plant', x: 1.4, y: 2.6 }, { img: 'barrel2', x: 1.4, y: 4.6 },
    { img: 'bed-top', x: 6.5, y: 3.7, text: ['整理得很乾淨的床。'] }, { img: 'nightstand', x: 7.3, y: 2.6 },
    { img: 'bed-top', x: 8.1, y: 3.7, text: ['整理得很乾淨的床。'] }, { img: 'nightstand', x: 8.95, y: 2.6 },
    { img: 'bed-top', x: 9.8, y: 3.7, text: ['整理得很乾淨的床。'] },
    { img: 'rug', x: 5.5, y: 6.0, kind: 'flat' },
    { img: 'table-round', x: 8.4, y: 6.3 }, { img: 'chair-r', x: 7.8, y: 6.2 }, { img: 'chair-l', x: 9.0, y: 6.2 },
    { img: 'table-sq', x: 2.6, y: 6.2 }, { img: 'chair-r', x: 2.0, y: 6.1 }, { img: 'chair-l', x: 3.2, y: 6.1 },
    { img: 'bench-l', x: 2.6, y: 7.7 }, { img: 'plant', x: 10.2, y: 7.7 }, { img: 'wardrobe', x: 10.1, y: 5.4 },
    { img: 'pinboard', x: 4.3, y: 2.6, text: ['布告欄。貼著「徵求：採藥的幫手」之類的紙條。'] },
    { img: 'flowertable', x: 4.4, y: 7.7 }, { img: 'floorcandle', x: 10.5, y: 6.6, kind: 'thin' }, { img: 'coatrack', x: 7.2, y: 7.7, kind: 'thin' },
  ] });
interiorMap('in_tavern', { name: '酒館「醉月亭」', style: 'tavern', w: 12, h: 8, exit: 6, out: [11.0, 13.8], wall: [0, 0, 2, 0, 3, 1, 0, 2, 0, 3, 0, 0],   // 酒館：0 素面 1 柱子 2 油燈 3 鹿角
  objects: [
    { img: 'bar', x: 3.2, y: 3.4, shop: 'tavern', text: ['吧台。瑪莎擦著杯子。'] },
    { img: 'barrel2', x: 1.4, y: 2.6 }, { img: 'barrel2', x: 5.0, y: 2.6 }, { img: 'barrel2', x: 1.4, y: 3.7 }, { img: 'crate', x: 5.8, y: 2.7 },
    { img: 'fireplace', x: 10.0, y: 2.6, light: true }, { img: 'woodpile', x: 8.4, y: 2.8 },
    { img: 'barstool', x: 2.6, y: 4.1 }, { img: 'barstool', x: 3.8, y: 4.1 },
    { img: 'table-round', x: 7.6, y: 4.95 }, { img: 'chair-r', x: 7.0, y: 4.85 }, { img: 'chair-l', x: 8.2, y: 4.85 },
    { img: 'table-round', x: 10.0, y: 6.55 }, { img: 'chair-r', x: 9.4, y: 6.45 }, { img: 'chair-l', x: 10.6, y: 6.45 },
    { img: 'table-round', x: 10.0, y: 4.4 }, { img: 'chair-d', x: 10.0, y: 3.9 }, { img: 'chair-l', x: 10.6, y: 4.3 },
    { img: 'table-long', x: 3.2, y: 6.6 }, { img: 'chair-d', x: 2.7, y: 5.6 }, { img: 'chair-d', x: 3.7, y: 5.6 },
    { img: 'chair-l', x: 4.3, y: 6.5 }, { img: 'chair-r', x: 2.1, y: 6.5 },
    { img: 'keg', x: 4.3, y: 2.7 }, { img: 'wallshelf', x: 7.0, y: 2.7 }, { img: 'breadbasket', x: 1.4, y: 4.8 },
    { img: 'menuboard', x: 5.1, y: 6.9, text: ['今天的菜單：燉菜、黑麥麵包、蜂蜜酒。'] }, { img: 'mopbucket', x: 8.0, y: 6.9 },
  ] });
interiorMap('in_smith', { name: '葛倫的鐵匠鋪', style: 'stone', w: 10, h: 8, exit: 5, out: [25.0, 20.8], wall: [0, 0, 0, 2, 1, 3, 0, 0, 2, 0],   // 石造：0 素面 1 木柱 2 鐵窗 3 工具架
  objects: [
    { img: 'forge', x: 2.0, y: 2.7, light: true, text: ['熔爐燒得通紅，熱氣撲面而來。'] },
    { img: 'anvil', x: 3.6, y: 4.2 },
    { img: 'armorstand', x: 7.4, y: 2.6, text: ['掛著一套鎧甲和盾牌。是葛倫的得意之作。'] },
    { img: 'weaponrack', x: 9.0, y: 2.6, text: ['架上掛著劍和長槍。'] },
    { img: 'counter', x: 7.0, y: 5.3, shop: 'smith', text: ['鐵匠鋪的櫃檯。'] },
    { img: 'barrel2', x: 9.0, y: 4.3 }, { img: 'crate', x: 9.1, y: 5.5 }, { img: 'barrel2', x: 1.4, y: 4.6 },
    { img: 'woodpile', x: 1.9, y: 6.4 }, { img: 'crate', x: 3.4, y: 6.4 },
    { img: 'menuboard', x: 8.4, y: 6.5, text: ['價目板。字寫得很大，看得出是葛倫的筆跡。'] }, { img: 'grainsack', x: 2.6, y: 4.9 },
  ] });
interiorMap('in_church', { name: '教會', style: 'church', w: 11, h: 10, exit: 5, out: [20.0, 10.8], wall: [0, 1, 3, 2, 0, 0, 0, 2, 3, 1, 0], carpet: [5],   // 教會：0 素面 1 石柱 2 彩繪玻璃 3 燭台
  objects: [
    { img: 'altar2', x: 5.5, y: 2.7, heal: true, text: ['祭壇。'] },
    { img: 'kneeler', x: 5.5, y: 3.4, kind: 'flat' },
    { img: 'candlestand', x: 4.5, y: 2.8, kind: 'thin' }, { img: 'candlestand', x: 6.5, y: 2.8, kind: 'thin' },
    { img: 'font', x: 9.0, y: 2.8, text: ['聖水盆。水面映著彩繪玻璃的光。'] },
    { img: 'lectern', x: 2.2, y: 2.8, text: ['講台上攤著一本很舊的聖典。'] },
    { img: 'plant', x: 1.4, y: 4.3 }, { img: 'plant', x: 9.6, y: 4.3 },
    // 長椅從背面看（面向祭壇）
    { img: 'pew-b', x: 3.2, y: 4.6 }, { img: 'pew-b', x: 7.8, y: 4.6 },
    { img: 'pew-b', x: 3.2, y: 5.7 }, { img: 'pew-b', x: 7.8, y: 5.7 },
    { img: 'pew-b', x: 3.2, y: 6.8 }, { img: 'pew-b', x: 7.8, y: 6.8 },
    { img: 'pew-bs', x: 3.6, y: 7.9 }, { img: 'pew-bs', x: 7.4, y: 7.9 },
    { img: 'donation', x: 9.6, y: 8.4, text: ['奉獻箱。投幣口被摸得發亮。'] },
    { img: 'floorcandle', x: 1.4, y: 7.2, kind: 'thin' }, { img: 'floorcandle', x: 9.6, y: 7.2, kind: 'thin' },
    { img: 'books', x: 1.3, y: 2.9 }, { img: 'flowerpot', x: 4.6, y: 8.6 }, { img: 'flowerpot', x: 6.4, y: 8.6 },
  ] });
interiorMap('in_chief', { name: '村長的家', style: 'wood', w: 9, h: 8, exit: 4, out: [26.0, 13.8], wall: [0, 0, 0, 2, 0, 1, 0, 2, 0],
  objects: [
    { img: 'bookshelf', x: 1.8, y: 2.5, text: ['書架上擺滿了村子的紀錄和舊地圖。'] },
    { img: 'desk', x: 3.5, y: 2.7 }, { img: 'chair-u', x: 3.5, y: 3.4 },
    { img: 'wardrobe', x: 5.5, y: 2.5 },
    { img: 'nightstand', x: 6.5, y: 2.6 }, { img: 'bed-top', x: 7.4, y: 3.6 },
    { img: 'bigchest', x: 7.2, y: 6.4, storage: true, text: ['村長的儲藏箱。村長說可以借你放東西。'] },
    { img: 'rug', x: 4.4, y: 5.3, kind: 'flat' }, { img: 'table-sq', x: 4.4, y: 5.0 }, { img: 'chair-r', x: 3.8, y: 4.9 }, { img: 'chair-l', x: 5.0, y: 4.9 },
    { img: 'plant', x: 1.4, y: 6.4 }, { img: 'barrel2', x: 1.4, y: 5.2 },
    { img: 'books', x: 1.4, y: 3.6 }, { img: 'coatrack', x: 8.1, y: 5.0, kind: 'thin' }, { img: 'tallplant', x: 2.6, y: 6.5 },
    { img: 'flowerpot', x: 6.2, y: 3.6 },
  ] });
interiorMap('in_home', { name: '艾倫的家', style: 'wood', w: 8, h: 8, exit: 4, out: [38.0, 20.8], wall: [0, 0, 2, 0, 1, 0, 3, 0],
  objects: [
    { img: 'bed-top', x: 1.7, y: 3.6, bed: true, text: ['你的床。'] }, { img: 'crate', x: 2.8, y: 2.7 },
    { img: 'bigchest', x: 6.2, y: 2.7, text: ['空空的箱子。（修好房子之後可以當倉庫）'] },
    { img: 'woodpile', x: 6.2, y: 5.6, text: ['清理時拆下來的破木板。'] }, { img: 'crate', x: 6.7, y: 4.3 }, { img: 'barrel2', x: 1.4, y: 6.3 },
    { img: 'mopbucket', x: 4.6, y: 2.7 }, { img: 'grainsack', x: 2.4, y: 6.4 }, { img: 'boots', x: 3.0, y: 2.8, kind: 'small' },
  ] });

// ---- 新村民的家（v0.23.2，先用現有家具拼；之後缺什麼再請 GPT 補） ----
interiorMap('in_hunter', { name: '托比亞斯的小屋', style: 'tavern', w: 9, h: 8, exit: 4, out: [37.0, 8.8], wall: [0, 0, 3, 0, 1, 0, 2, 0, 0],   // 原木小屋：借酒館的深色木牆（有鹿角）
  objects: [
    { img: 'weaponrack', x: 1.9, y: 2.6, text: ['架上掛著一把長弓、兩把獵刀。'] },
    { img: 'bed-top', x: 3.5, y: 3.6, text: ['硬邦邦的床。毯子是用獸皮縫的。'] }, { img: 'nightstand', x: 4.5, y: 2.6 },
    { img: 'fireplace', x: 6.4, y: 2.6, light: true, text: ['火爐。灰還是溫的。'] },
    { img: 'woodpile', x: 7.7, y: 3.9 },
    { img: 'dogbowl', x: 6.3, y: 4.5, kind: 'flat', text: ['小地毯上放著一個空木碗，邊緣被咬得坑坑巴巴。', '……是狗的碗。'] },
    { img: 'table-sq', x: 3.4, y: 5.4 }, { img: 'chair-r', x: 2.8, y: 5.3 },
    { img: 'meatrack', x: 6.2, y: 6.5, text: ['掛著風乾的肉條。'] },
    { img: 'hideframe', x: 7.5, y: 6.5, text: ['木框上繃著一張鹿皮，刮得很乾淨。'] },
    { img: 'arrowbarrel', x: 1.4, y: 4.4, text: ['一桶自己削的箭。地上掉了幾根羽毛。'] }, { img: 'crate', x: 1.5, y: 6.4 }, { img: 'boots', x: 5.3, y: 6.6, kind: 'small' },
  ] });
interiorMap('in_workshop', { name: '伊娃的工坊', style: 'stone', w: 10, h: 8, exit: 5, out: [43.0, 21.8], wall: [0, 0, 3, 0, 2, 1, 0, 3, 0, 0],   // 石造：3 工具架
  objects: [
    { img: 'woodpile', x: 1.9, y: 2.8 }, { img: 'toolboard', x: 3.7, y: 2.6, text: ['牆上的工具排得整整齊齊，每一把都磨得發亮。'] },
    { img: 'desk', x: 6.2, y: 2.7, text: ['桌上攤著設計圖，線畫得又直又細。', '旁邊的字卻寫得很潦草。'] }, { img: 'chair-u', x: 6.2, y: 3.4 },
    { img: 'planks', x: 8.5, y: 2.9, text: ['牆角靠著幾塊做好的木板，上面用炭筆寫著「艾倫家　屋頂」。'] },
    { img: 'workbench', x: 3.5, y: 4.7, text: ['工作台。虎鉗上夾著刨了一半的木板，地上都是木屑。'] }, { img: 'stool', x: 3.4, y: 5.5 },
    { img: 'rockchair', x: 5.9, y: 5.0, text: ['一張還沒裝椅背的搖椅。', '輕輕一碰，就慢慢地搖了起來。'] },
    { img: 'bed-top', x: 8.4, y: 5.2, text: ['角落的床。看起來她常常直接睡在工坊裡。'] },
    { img: 'barrel2', x: 1.4, y: 5.4 }, { img: 'crate', x: 1.5, y: 4.0 }, { img: 'chair-u', x: 7.2, y: 6.5 },
  ] });
interiorMap('in_weaver', { name: '安娜的家', style: 'wood', w: 9, h: 8, exit: 4, out: [23.0, 24.8], wall: [0, 2, 0, 1, 0, 0, 2, 0, 0],
  objects: [
    { img: 'clothrack', x: 2.1, y: 2.8, text: ['架上晾著剛染好的布。', '藍色、藍色……還是藍色。'] },
    { img: 'yarnbasket', x: 3.4, y: 3.0, kind: 'small', text: ['一籃毛線球，藍色的特別多。'] },
    { img: 'wardrobe', x: 4.4, y: 2.5 },
    { img: 'nightstand', x: 6.0, y: 2.6 }, { img: 'bed-top', x: 7.0, y: 3.6, text: ['雙人床。只有一邊的枕頭有睡過的凹痕。'] },
    { img: 'rug', x: 3.6, y: 5.4, kind: 'flat' },
    { img: 'table-round', x: 3.6, y: 5.1, text: ['桌上擺著兩個杯子。', '其中一個很乾淨，像是從來沒用過。'] }, { img: 'chair-r', x: 3.0, y: 5.0 }, { img: 'chair-l', x: 4.2, y: 5.0 },
    { img: 'flowertable', x: 1.4, y: 4.6, text: () => S.flags.annaLetter ? ['花瓶裡插著藍色的小花。', '……跟包裹裡那束乾燥花，是同一種。'] : ['花瓶裡插著藍色的小花。'] },
    { img: 'spinwheel', x: 5.8, y: 4.9, text: ['紡車。輪子上還繞著一點羊毛。'] },
    { img: 'loom', x: 2.5, y: 6.5, text: ['織布機上的藍布織到一半。', '線拉得很緊，看得出織的人很用心。'] },
    { img: 'kitchen', x: 6.9, y: 6.3 },
  ] });
interiorMap('in_shepherd', { name: '提姆的家', style: 'stone', w: 10, h: 8, exit: 5, out: [44.0, 28.8], wall: [0, 0, 2, 0, 1, 0, 0, 2, 0, 0],
  objects: [
    { img: 'kitchen', x: 2.0, y: 2.7, text: ['鍋子裡燉著羊奶粥，聞起來甜甜的。'] },
    { img: 'milkcan', x: 3.3, y: 2.9, kind: 'small', text: ['裝滿羊奶的桶子。'] },
    { img: 'fireplace', x: 4.9, y: 2.6, light: true },
    { img: 'bed-top', x: 8.2, y: 3.6, text: ['提姆的床。', '床頭貼著一張畫：一個拿劍的小人，旁邊歪歪扭扭地寫著「冒險者提姆」。'] }, { img: 'boots', x: 7.0, y: 2.9, kind: 'small' },
    { img: 'toysword', x: 9.1, y: 4.8, kind: 'small', text: ['木頭削的小劍和小盾。', '劍柄被握得很光滑。'] },
    { img: 'table-long', x: 4.6, y: 5.4, text: ['大餐桌。椅子有四張，看起來一家人都在這裡吃飯。'] },
    { img: 'chair-d', x: 4.1, y: 4.4 }, { img: 'chair-d', x: 5.1, y: 4.4 }, { img: 'chair-l', x: 5.7, y: 5.3 }, { img: 'chair-r', x: 3.5, y: 5.3 },
    { img: 'bellstool', x: 7.2, y: 5.0, text: ['凳子上放著一個銅鈴。', '是掛在領頭羊脖子上的那種。'] },
    { img: 'fleece', x: 6.8, y: 6.5, text: ['剛剪下來的羊毛，軟綿綿的。'] },
    { img: 'haystack', x: 8.2, y: 6.4, text: ['屋裡也堆著乾草。', '羊生病的時候，會牽進來照顧。'] },
    { img: 'grainsacks', x: 1.9, y: 6.3 }, { img: 'barrel2', x: 1.4, y: 4.4 },
  ] });

// 畫出室內的地面
// 地板：2×2 格的無縫材質（int-*-floor.png），照格子位置取
function drawFloor(g, map, x, y) {
  const st = INT_STYLE[map.interior], f = IMG[st.tiles + '_floor'];
  g.drawImage(f, (x % 2) * T, (y % 2) * T, T, T, x * T, y * T, T, T);
  if (map.carpet.includes(x)) g.drawImage(IMG.int_carpet, x * T, y * T);   // 紅地毯（上下無縫）
}
// 左右、下面的牆：從上面看只有一條細邊（自己畫，不用 GPT 的框）＋陰影
function drawRoomEdges(g, map, top, bot) {
  const st = INT_STYLE[map.interior], W = map.w, ix = T, iw = (W - 2) * T, ex = map.exitX * T;
  g.fillStyle = st.edge;
  g.fillRect(ix - 5, top, 5, bot - top + 5); g.fillRect(ix + iw, top, 5, bot - top + 5);
  g.fillRect(ix - 5, bot, ex - ix + 5, 5); g.fillRect(ex + T, bot, ix + iw + 5 - ex - T, 5);
  const sh = (x, y, w, h, x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,0.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
  sh(ix, top, iw, 14, 0, top, 0, top + 14);
  sh(ix, top, 12, bot - top, ix, 0, ix + 12, 0);
  sh(ix + iw - 12, top, 12, bot - top, ix + iw, 0, ix + iw - 12, 0);
}
// 門口：下牆開一個缺口——地板延伸出去一點、兩邊門柱、外面的光照進來、門內放地墊
function drawDoorway(g, map, bot) {
  const st = INT_STYLE[map.interior], ex = map.exitX * T, H = map.h;
  // 缺口裡：地板多鋪 12px 當門檻，再往下是門外的光（從亮到暗）
  const f = IMG[st.tiles + '_floor'];
  g.drawImage(f, (map.exitX % 2) * T, ((H - 1) % 2) * T, T, 12, ex, bot, T, 12);
  if (map.carpet.includes(map.exitX)) g.drawImage(IMG.int_carpet, 0, 0, T, 12, ex, bot, T, 12);
  let gr = g.createLinearGradient(0, bot + 10, 0, bot + T);
  gr.addColorStop(0, 'rgba(255,226,150,0.95)'); gr.addColorStop(0.45, 'rgba(255,214,130,0.35)'); gr.addColorStop(1, 'rgba(255,214,130,0)');
  g.fillStyle = gr; g.fillRect(ex, bot + 10, T, T - 10);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(ex, bot + 10, T, 2);   // 門檻的邊
  // 光照進門內的地板
  gr = g.createRadialGradient(ex + T / 2, bot, 4, ex + T / 2, bot, T * 1.3);
  gr.addColorStop(0, 'rgba(255,224,150,0.38)'); gr.addColorStop(1, 'rgba(255,224,150,0)');
  g.fillStyle = gr; g.fillRect(ex - T, bot - T * 1.3, T * 3, T * 1.3 + 10);
  // 門柱：下牆兩邊各一根，比牆邊粗一點
  const post = x => { g.fillStyle = st.edge; g.fillRect(x, bot - 8, 7, 22); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, bot - 8, 7, 2); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 5, bot - 6, 2, 20); };
  post(ex - 5); post(ex + T - 2);
  // 地墊
  const mat = IMG.doormat; if (mat && !map.carpet.includes(map.exitX)) g.drawImage(mat, Math.round(ex + (T - mat.width) / 2), bot - mat.height - 4);
}
function bakeInteriorKit(map) {
  const st = INT_STYLE[map.interior], kit = IMG[st.kit], W = map.w, H = map.h;
  const [c, g] = makeCanvas(W * T, H * T), blocked = new Set();
  const k = (cx, cy, x, y) => g.drawImage(kit, cx * T, cy * T, T, T, x * T, y * T, T, T);
  g.fillStyle = st.dark; g.fillRect(0, 0, W * T, H * T);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const inX = x > 0 && x < W - 1;
    if (inX && y < 2) { k(map.wall[x] || 0, y, x, y); blocked.add(x + ',' + y); continue; }   // 後牆 2 格高
    if (!inX || y >= H - 1) { blocked.add(x + ',' + y); continue; }
    drawFloor(g, map, x, y);
  }
  drawRoomEdges(g, map, 2 * T, (H - 1) * T);
  drawDoorway(g, map, (H - 1) * T);
  return { canvas: c, blocked };
}
function bakeInterior(map) {
  const st = INT_STYLE[map.interior], src = IMG[st.tiles], W = map.w, H = map.h;
  if (st.kit) return bakeInteriorKit(map);
  const [c, g] = makeCanvas(W * T, H * T), blocked = new Set();
  g.fillStyle = st.dark; g.fillRect(0, 0, W * T, H * T);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const floor = x > 0 && x < W - 1 && y >= 2 && y < H - 1;
    if (floor) { drawFloor(g, map, x, y); continue; }
    if (y === 1 && x > 0 && x < W - 1) g.drawImage(src, 3 * T, (map.wall[x] || 0) * T, T, T, x * T, y * T, T, T);
    else if (y === H - 1 && x === map.exitX) { drawFloor(g, map, x, y); g.drawImage(src, 4 * T + 8, 2 * T + 8, T - 16, T - 16, x * T + 8, y * T + 8, T - 16, T - 16); continue; }
    blocked.add(x + ',' + y);
  }
  g.fillStyle = st.edge; g.fillRect(T - 5, T - 4, (W - 2) * T + 10, 4);
  drawRoomEdges(g, map, 2 * T, (H - 1) * T);
  return { canvas: c, blocked };
}
function interiorBuild(map) {
  const g = bakeInterior(map);
  const objs = map.objects.map(o => {
    const im = IMG[o.img];
    const w = im.width, h = im.height;
    // 不要超出房間：左右靠牆、上面最多蓋到後牆、下面不超過下牆
    const fx = Math.max(T + w / 2 + 2, Math.min((map.w - 1) * T - w / 2 - 2, o.x * T));
    const fy = Math.max(h + 6, Math.min((map.h - (INT_STYLE[map.interior].kit ? 1 : 1)) * T - 4, o.y * T));
    const box = o.kind === 'flat' ? [0, 0, 0, 0] : o.kind === 'thin' ? [fx - 8, fy - 10, 16, 9] : [fx - w * 0.44, fy - Math.min(h * 0.5, 34), w * 0.88, Math.min(h * 0.5, 34) - 2];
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
