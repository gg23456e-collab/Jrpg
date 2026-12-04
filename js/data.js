// ============================================================
// 遊戲資料：地圖配置、物件、NPC、對話
// 座標單位：格（1 格 = 48 像素）。物件座標是「腳底中心」的位置。
// ============================================================
const T = 48;
// 版本號：每次更新都加一，畫面上會顯示，用來確認看到的是不是最新版
const VERSION = 'v0.22.4';
const VERSION_NOTE = '新的四棟房子，獵人、木匠、織布的村民登場';

const VILLAGE = {
  name: '邊境村 艾爾菲',
  w: 48, h: 32,
  music: 'village',
  // 配置草圖：concept/village-sketch.png。北邊靠山，瀑布和小河往南流，正中間是廣場
  // 地面：寬的泥土地（矩形，自動接邊）、一格寬的小路
  wide: [[0, 13, 47, 14], [17, 10, 23, 17], [19, 18, 20, 31]],
  path: [
    ...range(15, 19).map(y => [3, y]), ...range(3, 28).map(x => [x, 20]),       // 西南住宅區的小巷
    ...range(11, 12).map(y => [14, y]),                                           // 羅莎婆婆家
    ...range(11, 12).map(y => [40, y]),                                           // 藥草屋
    ...range(6, 12).map(y => [44, y]), ...range(45, 47).map(x => [x, 6]),         // 往山丘的小路
    ...range(15, 19).map(y => [35, y]), ...range(36, 38).map(x => [x, 20]),       // 艾倫的家
    ...range(9, 28).map(x => [x, 27]),                                            // 農地的小路
    ...range(9, 12).map(y => [37, y]),                                            // 獵人小屋
    ...range(39, 43).map(x => [x, 21]), [38, 21],                                 // 木匠工坊（接艾倫家的小路）
    ...range(24, 26).map(y => [23, y]),                                           // 織布小屋
    ...range(21, 27).map(y => [36, y]), ...range(36, 44).map(x => [x, 28]),       // 牧羊農舍
  ],
  // 小河（矩形，2 格寬）、橋（可以走）、北邊的山壁（上面 rows 格）和瀑布
  river: [[29, 5, 31, 6], [30, 7, 33, 8], [32, 9, 33, 31]],
  bridge: [[32, 13, 33, 14]],
  cliff: { rows: 4, fall: 30, cave: [8], vines: [4, 17, 25, 39, 45] },
  // 走到地圖邊緣時的提示
  exits: [
    { x: 47, y: 13, w: 1, h: 2, text: '往東是通往王都的大路（還沒開放）' },
    { x: 19, y: 31, w: 2, h: 1, text: '往南的路還在整修（還沒開放）' },
    { x: 47, y: 6, w: 1, h: 1, text: '這條小路通往山丘（還沒開放）' },
  ],
  // 走進這些範圍就換地圖
  links: [{ x: 0, y: 13, w: 1, h: 2, to: 'field', at: [26.2, 9.6] }],
  objects: [
    // 建築：door 是門在圖片中的水平位置（0～1），doorAt 是門要對準的 x（格）
    { img: 'bld_inn', doorAt: 5.5, y: 13.15, kind: 'building', door: 0.44, enter: 'in_inn', text: ['旅館「月眠亭」。招牌上畫著床和月亮。'] },
    { img: 'tavern', doorAt: 11.0, y: 13.15, kind: 'building', door: 0.43, enter: 'in_tavern' },
    { img: 'bld_house3', doorAt: 14.6, y: 11.15, kind: 'building', door: 0.51, text: ['羅莎婆婆的家。門邊的菜圃種著高麗菜。', '（室內還沒做好）'] },
    { img: 'church', doorAt: 20.0, y: 10.15, kind: 'building', door: 0.5, enter: 'in_church' },
    { img: 'cottage', doorAt: 26.0, y: 13.15, kind: 'building', door: 0.5, enter: 'in_chief' },
    { img: 'bld_mill', doorAt: 30.1, y: 13.15, kind: 'building', door: 0.40, text: ['水車磨坊。水車嘎啦嘎啦地轉著，裡面傳來石磨的聲音。', '（室內還沒做好）'] },
    { img: 'bld_herb', doorAt: 40.0, y: 11.15, kind: 'building', door: 0.51, text: () => IMG.herbalist ? ['藥草屋。門口掛著曬乾的藥草，聞起來有點苦。', '薩比婆婆住在這裡。'] : ['藥草屋。門口掛著曬乾的藥草，聞起來有點苦。', '（現在沒有人住。之後會有人搬來）'] },
    { img: 'bld_house2', doorAt: 5.0, y: 20.15, kind: 'building', door: 0.56, text: ['衛兵洛克的家。門口擺著劈好的柴。', '（室內還沒做好）'] },
    { img: 'bld_house1', doorAt: 10.0, y: 20.15, kind: 'building', door: 0.5, text: ['瑪莎的家。窗台的花開得很漂亮。', '（室內還沒做好）'] },
    { img: 'bld_house2', doorAt: 15.0, y: 20.15, kind: 'building', door: 0.56, text: ['小葵的家。門上掛著一個小小的狐狸木雕。', '（室內還沒做好）'] },
    { img: 'smith', doorAt: 25.0, y: 20.15, kind: 'building', door: 0.45, enter: 'in_smith' },
    { img: 'bld_allen1', doorAt: 38.0, y: 20.15, kind: 'building', door: 0.64, home: true, enter: 'in_home', when: 'home01' },
    { img: 'bld_allen2', doorAt: 38.0, y: 20.15, kind: 'building', door: 0.66, home: true, enter: 'in_home', when: 'home2' },
    { img: 'bld_allen3', doorAt: 38.0, y: 20.15, kind: 'building', door: 0.60, home: true, enter: 'in_home', when: 'home3' },
    { img: 'bld_house1', doorAt: 12.0, y: 27.15, kind: 'building', door: 0.5, text: ['農家。門口堆著剛收成的麥子。', '（室內還沒做好）'] },
    { img: 'bld_barn', doorAt: 16.5, y: 27.15, kind: 'building', door: 0.61, text: ['穀倉。裡面堆滿了乾草，旁邊的雞舍傳來咕咕聲。', '（室內還沒做好）'] },
    { img: 'bld_house3', doorAt: 25.0, y: 27.15, kind: 'building', door: 0.51, text: ['農家。院子裡曬著辣椒。', '（室內還沒做好）'] },
    // 村子擴充（GPT 第十八批）
    { img: 'bld_hunter', doorAt: 37.0, y: 8.15, kind: 'building', door: 0.5, text: ['獵人托比亞斯的原木小屋。門上掛著一對鹿角，旁邊繃著一張獸皮。', '（室內還沒做好）'] },
    { img: 'bld_workshop', doorAt: 43.0, y: 21.15, kind: 'building', door: 0.76, text: ['木匠伊娃的工坊。工作台上散著刨花，空氣裡都是木頭的香味。', '（室內還沒做好）'] },
    { img: 'bld_weaver', doorAt: 23.0, y: 24.15, kind: 'building', door: 0.42, text: ['織布的安娜的家。門邊晾著染好的布，藍色的最多。', '（室內還沒做好）'] },
    { img: 'bld_shepherd', doorAt: 44.0, y: 28.15, kind: 'building', door: 0.42, text: ['提姆家的石砌農舍。旁邊的羊圈堆著乾草。', '（室內還沒做好）'] },
    // 橋（平的，走在上面）
    { img: 'bridge', x: 33.0, y: 15.5, kind: 'flat' },
    // 橋的扶手：看不見的牆，只能走在橋面上（橋圖 183×98；腳只能踩在第 14 列中間附近，尋路才找得到）
    { x: 33.0, y: 15.5, kind: 'wall', box: [-91, -120, 182, 48] },
    { x: 33.0, y: 15.5, kind: 'wall', box: [-91, -32, 182, 32] },
    // 廣場
    { img: 'well', x: 22.4, y: 12.3, kind: 'prop', text: ['井水清澈見底，映著藍天。'] },
    { img: 'noticeboard', x: 17.9, y: 12.3, kind: 'prop', text: () => {
      const m = marcoSchedule();
      return ['告示板：', '「徵求：剷除村外的史萊姆。報酬 50 金幣。」（任務功能還在做）',
        m.here ? `「馬可商行　本次停留到 ${m.days} 天後，歡迎光臨！」` : `「馬可商行　大約 ${m.days} 天後回到艾爾菲村」`];
    } },
    { img: 'market-stall', x: 17.9, y: 17.0, kind: 'prop', shop: 'rosa', text: ['蔬果攤。'] },
    { img: 'wagon', x: 22.5, y: 17.3, kind: 'prop', shop: 'marco', when: 'marco', text: ['旅行商人馬可的篷車。貨物堆得滿滿的。'] },
    { img: 'signpost', x: 2.2, y: 12.9, kind: 'thin', text: ['路標：', '← 西　草原、古代遺跡', '東 →　王都', '↑ 東北　山丘'] },
    // 路燈
    ...[[8.0, 15.6], [16.4, 15.6], [24.6, 15.6], [36.6, 15.6], [43.0, 12.9], [19.0, 9.9], [21.0, 9.9]].map(([x, y]) => ({ img: 'lamp', x, y, kind: 'lamp' })),
    { img: 'stone-lantern', x: 34.3, y: 12.6, kind: 'prop' },
    // 生活感
    { img: 'planter', x: 2.8, y: 13.0, kind: 'prop' },
    { img: 'barrel', x: 13.4, y: 13.05, kind: 'prop' },
    { img: 'campfire', x: 8.4, y: 17.6, kind: 'prop', light: true, text: ['營火劈啪作響，暖洋洋的。'] },
    { img: 'bench', x: 6.2, y: 17.6, kind: 'prop', text: ['一張舊長椅。坐上去會嘎吱作響。'] },
    { img: 'firewood', x: 7.6, y: 19.6, kind: 'prop' },
    { img: 'laundry', x: 12.4, y: 19.6, kind: 'prop', text: ['晾著的衣服在風裡飄。'] },
    { img: 'mailbox', x: 17.0, y: 19.9, kind: 'thin' },
    { img: 'trough', x: 27.9, y: 19.8, kind: 'prop' },
    { img: 'herb-rack', x: 42.0, y: 11.0, kind: 'prop', text: ['曬藥草的架子。'] },
    { img: 'wheelbarrow', x: 39.8, y: 19.9, kind: 'prop' },
    { img: 'haycart', x: 27.6, y: 23.6, kind: 'prop' },
    { img: 'haybale', x: 18.0, y: 29.0, kind: 'prop' },
    { img: 'hen', x: 14.6, y: 28.7, kind: 'small' },
    { img: 'hen-chicks', x: 16.4, y: 29.6, kind: 'small' },
    { img: 'hen', x: 12.6, y: 29.9, kind: 'small' },
    { img: 'scarecrow', x: 6.3, y: 24.4, kind: 'thin', text: ['稻草人。笑得有點詭異。'] },
    ...[[3.0, 23.6], [4.6, 23.6], [8.0, 23.6], [3.0, 25.4], [4.6, 25.4], [6.2, 25.4], [8.0, 25.4]].map(([x, y], i) => ({ img: ['field-cabbage', 'field-wheat', 'field-sprout'][i % 3], x, y, kind: 'plot' })),
    ...[[3.6, 29.6], [5.2, 29.6], [6.8, 29.6], [27.6, 24.0], [29.2, 24.0], [27.6, 25.8], [29.2, 25.8]].map(([x, y], i) => ({ img: ['field-wheat', 'field-sprout', 'field-cabbage'][i % 3], x, y, kind: 'plot' })),
    { img: 'flowerbed', x: 23.8, y: 9.8, kind: 'prop' },
    { img: 'apple', x: 45.0, y: 18.0, kind: 'tree', text: ['蘋果樹。樹上結滿了紅色的果實。'] },
    { img: 'berry-bush', x: 41.6, y: 22.0, kind: 'prop' },
    { img: 'stump', x: 34.4, y: 9.4, kind: 'prop' },
    { img: 'rock', x: 23.6, y: 6.2, kind: 'prop' },
    { img: 'bush', x: 25.0, y: 8.4, kind: 'prop' },
    // 山壁上的洞穴（之後的地點）
    { img: 'rock', x: 8.5, y: 4.9, kind: 'prop', text: ['山壁上有一個黑漆漆的洞穴，吹出冷冷的風……', '（還進不去）'] },
    // 樹
    ...[[12.5, 6.5], [15.0, 5.6], [5.0, 6.2], [2.0, 8.0], [36.0, 5.6], [39.0, 7.2], [46.0, 10.0], [44.5, 24.5], [42.0, 28.0], [34.8, 27.0], [37.0, 29.5], [10.0, 6.0], [1.5, 22.0], [1.6, 28.0], [23.6, 22.0], [30.6, 21.5]].map(([x, y], i) => ({ img: ['oak', 'pine', 'cherry', 'pine', 'oak', 'apple'][i % 6], x, y, kind: 'tree' })),
    // 山上的樹
    ...[3, 11, 19, 36, 42].map((x, i) => ({ img: i % 2 ? 'pine' : 'oak', x, y: 1.9, kind: 'tree' })),
  ],
  // 邊界的樹（留出出口）；上面是山，不種
  border: { noTop: true, from: 5, openings: { top: [], left: [13, 14], right: [6, 13, 14], bottom: [19, 20] } },
};

const NPCS = [
  {
    id: 'chief', name: '村長 巴特', sheet: 'chief', speed: 26,
    // 作息：幾點到幾點在哪裡做什麼（home = 回家，看不到人）
    schedule: [
      { from: 6, to: 21, act: 'wander', area: [17.6, 13.3, 22.6, 16.2] },        // 在廣場散步
      { from: 21, to: 6, act: 'home', at: [26.0, 13.2] },
    ],
    start: [21.0, 15.0],
    recruit() { return { ok: false, lines: ['哈哈哈，我這把老骨頭？', '年輕時我也跟過冒險隊……但現在，村子更需要我。'] }; },
    talk(ctx) {
      if (ctx.hour >= 19 || ctx.hour < 6) return ['這麼晚了還不睡？', '夜裡別往村外跑，最近野狼多了起來。'];
      if (!ctx.flags.metChief) {
        ctx.flags.metChief = true;
        return [
          '喔……你醒啦。三天前，獵人托比亞斯在村外的草原上發現你倒在那裡。',
          '身上穿著沒見過的衣服，嘴裡一直唸著「轉生」什麼的……',
          '不管你從哪裡來，這裡是邊境村艾爾菲。想待多久都行。',
          '要找工作的話，東邊的王都有冒險者公會。不過先去找鐵匠葛倫，弄把像樣的武器吧。',
        ];
      }
      return pick(['村子雖小，大家都是好人。……大部分啦。', '春天的蘋果最好吃了，你嚐過了嗎？', '葛倫那傢伙嘴巴壞，手藝倒是一流。']);
    },
  },
  {
    id: 'smith', name: '鐵匠 葛倫', sheet: 'smith', speed: 34,
    schedule: [
      { from: 6, to: 8, act: 'stand', at: [26.6, 20.7], face: 'down' },
      { from: 8, to: 18, act: 'stand', map: 'in_smith', at: [4.5, 4.3], face: 'left' },   // 在鋪子裡打鐵
      { from: 18, to: 22, act: 'stand', map: 'in_tavern', at: [8.2, 4.85], face: 'left' }, // 在酒館喝酒
      { from: 22, to: 6, act: 'home', at: [25.0, 20.2] },
    ],
    start: [25.0, 20.75], 
    talk(ctx) {
      if (ctx.hour >= 18) return pick([['收工了！', '今天的酒……你請？哈哈，開玩笑的。'], ['打了一整天的鐵，肩膀痠死了。']]);
      if (!ctx.flags.metSmith) {
        ctx.flags.metSmith = true;
        return ['喲，你就是那個轉生來的小子？', '我是葛倫，這村子唯一的鐵匠。', '要武器、要修東西，白天來鋪子找我。', '打怪撿到的破銅爛鐵也可以拿來，能修的我修，不能修的我拆。'];
      }
      return pick(['別擋著我的光，我在看刀刃。', '矮人的鍛造技術，可是大陸第一。', '村長那老頭又跟你說我壞話了？']);
    },
    recruit(ctx) {
      if (ctx.lv < 5) return { ok: false, lines: ['哈！帶我去冒險？', '你連自己的劍都揮不穩吧。等你像樣一點再說。', '（艾倫的等級要 5 以上）'] };
      return { ok: true, lines: ['……好久沒拿錘子敲魔物的頭了。', '鋪子先關幾天，走吧！'] };
    },
    leave: ['正好，爐子也該生火了。回鋪子去囉。'],
  },  {
    id: 'martha', name: '酒館老闆娘 瑪莎', sheet: 'tavernkeeper', speed: 32,
    schedule: [
      { from: 7, to: 23, act: 'stand', map: 'in_tavern', at: [3.2, 2.55], face: 'down' },   // 在吧台後面
      { from: 23, to: 7, act: 'home', at: [10.0, 20.2] },                         // 回西南邊的家
    ],
    start: [10.2, 13.75],
    recruit() { return { ok: false, lines: ['我走了，誰來顧醉月亭？', '想找夥伴的話，晚上來酒館看看吧，常有冒險者在。'] }; },
    talk(ctx) {
      if (!ctx.flags.metMartha) {
        ctx.flags.metMartha = true;
        return ['哎呀，新面孔！你就是村長撿回來的那個孩子吧？', '我是瑪莎，「醉月亭」的老闆娘。', '肚子餓了、想聽消息、想找人一起冒險，都來酒館就對了！（酒館還沒開門，室內還在做）'];
      }
      if (ctx.hour >= 17) return pick([['晚上是酒館最熱鬧的時候！', '冒險者們喝了酒，什麼消息都會說出來喔。'], ['今天的燉肉特別好吃，要不要來一碗？']]);
      return pick([['聽說北邊的地下城最近有怪聲……', '前陣子進去的兩個冒險者，到現在都還沒回來。'], ['葛倫又賒帳了，下次見到他幫我提醒一下。'], ['旅行商人馬可來了！他的東西雖然貴，但都是好貨。']]);
    },
  },
  {
    id: 'elvin', name: '神父 艾爾文', sheet: 'priest', speed: 24,
    schedule: [
      { from: 6, to: 12, act: 'stand', map: 'in_church', at: [3.4, 3.3], face: 'down' },   // 在祭壇旁
      { from: 12, to: 17, act: 'wander', area: [17.6, 10.6, 22.6, 12.8] },
      { from: 17, to: 21, act: 'stand', map: 'in_church', at: [3.4, 3.3], face: 'down' },
      { from: 21, to: 6, act: 'home', at: [20.0, 10.2] },
    ],
    start: [20.0, 10.8],
    recruit() { return { ok: false, lines: ['我必須守著這座教會。', '受了傷、或是同伴倒下了，就回來吧。我會在這裡等你們。'] }; },
    talk(ctx) {
      if (!ctx.flags.metElvin) {
        ctx.flags.metElvin = true;
        return ['……你的靈魂，有種不屬於這個世界的氣息。', '別緊張，我是這座教會的神父，艾爾文。', '精靈活得久，偶爾會見到像你這樣的人。', '受了傷、或是同伴倒下了，就帶來教會吧。光會指引迷途之人。'];
      }
      if (ctx.hour >= 17) return ['夕陽很美呢。', '在這個世界，每一天都可能是最後一天……所以要好好珍惜。'];
      return pick([['願光指引你。'], ['上一個轉生者……不，沒什麼。'], ['冒險者的命很輕，但不要讓它變得更輕。']]);
    },
  },  {
    id: 'guard', name: '衛兵 洛克', sheet: 'guard', speed: 40,
    schedule: [
      { from: 6, to: 20, act: 'patrol', points: [[2.0, 14.0], [11.0, 14.0], [20.0, 14.0], [20.0, 22.0], [20.0, 14.0], [30.0, 14.0], [38.0, 14.0], [45.5, 14.0], [20.0, 14.0]] },
      { from: 20, to: 6, act: 'stand', at: [1.8, 13.5], face: 'right' },            // 晚上守西邊的村口
    ],
    start: [20, 14.0],
    talk(ctx) {
      if (!ctx.flags.metGuard) {
        ctx.flags.metGuard = true;
        return ['站住！……喔，是你啊，村長說的那個人。', '我是洛克，負責村子的治安。', '先說清楚：在村子裡鬧事、偷東西、傷人，我都會記著。', '壞事做多了，消息會傳到隔壁的城鎮，到時候到哪裡都會被通緝。'];
      }
      if (ctx.hour >= 20 || ctx.hour < 6) return ['晚上我守在東邊的路口。', '最近夜裡常有野狼靠近村子，你也小心點。'];
      return pick([['巡邏中，有事快說。'], ['今天也很和平……這樣最好。'], ['王都的騎士團？哼，他們才不管這種邊境小村。']]);
    },
    recruit(ctx) {
      if (ctx.lv < 5) return { ok: false, lines: ['我的工作是守護這個村子，不能隨便離開。', '……不過，如果你強到讓我放心把背後交給你，或許可以考慮。', '（艾倫的等級要 5 以上）'] };
      return { ok: true, lines: ['你的實力我看到了。', '村子附近的魔物，跟你一起去清乾淨，也算是我的工作。走吧！'] };
    },
    leave: ['那我回去巡邏了。有需要再叫我。'],
  },
  {
    id: 'lia', name: '精靈法師 莉雅', sheet: 'lia', speed: 34,
    schedule: [
      { from: 7, to: 12, act: 'stand', at: [23.6, 12.2], face: 'left' },         // 在井邊看書
      { from: 12, to: 18, act: 'wander', area: [26.0, 5.6, 28.4, 8.6] },        // 在瀑布邊
      { from: 18, to: 23, act: 'stand', map: 'in_tavern', at: [10.6, 6.45], face: 'left' },   // 在酒館
      { from: 23, to: 7, act: 'home', at: [5.5, 13.2] },                          // 住在旅館
    ],
    start: [23.6, 12.2],
    talk(ctx) {
      if (!ctx.flags.metLia) {
        ctx.flags.metLia = true;
        return ['……你就是那個「轉生者」？', '我是莉雅，旅行中的魔法師。來這個村子，是想調查一件事。', '上一個轉生者留下的紀錄……算了，跟你說這些還太早。'];
      }
      return pick([['精靈的壽命很長，所以我不急。……但你看起來很急。'], ['井水裡有微弱的魔力。這個村子的地底下，一定有什麼。'], ['火屬性的魔法對史萊姆特別有效。這是常識。']]);
    },
    // 招募：等級夠就答應
    recruit(ctx) {
      if (ctx.lv < 3) return { ok: false, lines: ['跟你一起冒險？', '……先證明你不會在草原上被史萊姆打倒吧。', '（艾倫的等級要 3 以上）'] };
      return { ok: true, lines: ['哼，看來你有點長進了。', '好吧，我跟你走。反正我要調查的東西，跟你也有關係。'] };
    },
    leave: ['好吧，我在井邊等你。需要魔法的時候再來找我。'],
  },
  {
    id: 'bro', name: '矮人神官 布羅', sheet: 'bro', speed: 26,
    schedule: [
      { from: 7, to: 12, act: 'stand', at: [21.4, 10.9], face: 'left' },          // 在教會幫忙
      { from: 12, to: 17, act: 'wander', area: [17.6, 15.2, 22.6, 16.4] },
      { from: 17, to: 23, act: 'stand', map: 'in_tavern', at: [7.0, 4.85], face: 'right' },   // 在酒館喝酒
      { from: 23, to: 7, act: 'home', at: [5.5, 13.2] },                          // 住在旅館
    ],
    start: [21.4, 10.9],
    talk(ctx) {
      if (!ctx.flags.metBro) {
        ctx.flags.metBro = true;
        return ['喔喔！你就是傳說中的轉生者？哈哈哈，看起來跟普通小鬼沒兩樣嘛！', '我是布羅，侍奉光之神的神官。跟艾爾文是老朋友了。', '矮人神官很少見？哼，誰規定矮人只能打鐵！'];
      }
      if (ctx.hour >= 17 && ctx.hour < 23) return pick([['醉月亭的麥酒，是這附近最好喝的！'], ['喝了酒，祈禱的聲音會比較大聲。這是真的！']]);
      return pick([['艾爾文那傢伙，幾百年都那副表情。精靈就是這樣。'], ['受傷了就來找我，光之神不會拋棄任何人……大概。']]);
    },
    recruit(ctx) {
      if (!(ctx.hour >= 17 && ctx.hour < 23)) return { ok: false, lines: ['冒險？好啊！……不過現在不行，我得幫艾爾文的忙。', '晚上來酒館找我喝一杯，我們再好好聊！', '（晚上 17～23 點在酒館門口邀請他）'] };
      return { ok: true, lines: ['哈哈哈！喝了這杯，我們就是同伴了！', '放心吧，有我在，誰都死不了！'] };
    },
    leave: ['好吧，我回教會去了。有人受傷就叫我！'],
  },
  {
    id: 'fei', name: '貓族盜賊 菲', sheet: 'fei', speed: 52,
    schedule: [
      { from: 8, to: 17, act: 'wander', map: 'field', area: [2.6, 6.3, 8.0, 7.3] },   // 躲在村外草原
      { from: 17, to: 21, act: 'stand', at: [24.0, 16.6], face: 'left' },              // 在篷車旁邊晃
      { from: 21, to: 8, act: 'home', at: [0.4, 13.5] },
    ],
    start: [5, 6.8], map: 'field',
    talk(ctx) {
      if (!ctx.flags.metFei) {
        ctx.flags.metFei = true;
        return ['……喵？你看得到我？', '算你眼力好。我是菲，做一點……「搬東西」的工作。', '想要什麼情報，或是需要人手，付錢就行。'];
      }
      if (ctx.hour >= 17) return pick([['那台篷車裡……好像有好東西喵。', '（她盯著馬可的篷車）'], ['別誤會，我只是在「看看」而已。']]);
      return pick([['草原上的哥布林，身上常常帶著閃亮的東西。'], ['貓族在王都？哼，被當成小偷看待……雖然我確實是。']]);
    },
    recruit(ctx) {
      return { ok: true, cost: 100, lines: ['雇我？一百金幣。', '付錢我就跟你走，不付錢免談。'] };
    },
    leave: ['合作愉快。下次雇我，一樣價錢喵。'],
  },
  {
    id: 'marco', name: '旅行商人 馬可', sheet: 'merchant', speed: 30,
    schedule: [
      { from: 7, to: 19, act: 'stand', at: [20.9, 17.6], face: 'right' },
      { from: 19, to: 7, act: 'home', at: [22.5, 17.4] },   // 睡在篷車裡
    ],
    start: [20.9, 17.6],
    away: () => !marcoHere(),   // 不在村裡的日子（去王都進貨）
    recruit() { return { ok: false, lines: ['我是商人，不是戰士啊！', '不過……要是哪天你們去王都，搭個順風車倒是可以。'] }; },
    talk(ctx) {
      if (!ctx.flags.metMarco) {
        ctx.flags.metMarco = true;
        return ['喲！客人！……咦，沒見過的臉呢。', '我是旅行商人馬可，帶著這台篷車在各個城鎮之間跑。', '在村裡待幾天就要去王都進貨，每次帶來的東西都不一樣喔。', '稀奇的素材我也收，還可以拿東西跟我換。'];
      }
      if (marcoSchedule().days === 1) return ['明天我就要出發去王都了。', `大概 ${MARCO_CYCLE - MARCO_STAY} 天後回來，要買什麼趁今天喔！`];
      return pick([['王都的物價又漲了……做生意真難。'], ['聽說南邊的古代遺跡，最近晚上會發出奇怪的光。'], ['我也賣情報喔。當然，要收錢的。'], ['旅行的時候，藥草一定要多帶幾株。']]);
    },
  },
  {
    id: 'rosa', name: '羅莎婆婆', sheet: 'granny', speed: 20,
    schedule: [
      { from: 6, to: 10, act: 'wander', area: [13.2, 11.4, 15.8, 12.6] },         // 照顧門口的菜圃
      { from: 10, to: 16, act: 'stand', at: [17.9, 17.65], face: 'down' },        // 在蔬果攤賣菜
      { from: 16, to: 20, act: 'stand', at: [9.4, 17.7], face: 'left' },          // 營火旁
      { from: 20, to: 6, act: 'home', at: [14.6, 11.2] },
    ],
    start: [17.9, 17.65],
    recruit() { return { ok: false, lines: ['我這把老骨頭，就不跟你們年輕人跑了。', '田裡的紅蘿蔔可不會自己長大。'] }; },
    talk(ctx) {
      if (ctx.flags.metRosa && ctx.book.slime && !ctx.book.slime.lore) {
        ctx.lore('slime');
        return ['史萊姆？哎呀，你在草原上遇到了啊。', '那些傢伙最愛吃剛冒芽的菜，整隻就是一個胃。', '不過火一燒就縮成一團，所以老人家都在田邊點火堆。'];
      }
      if (!ctx.flags.metRosa) {
        ctx.flags.metRosa = true;
        return ['哎呀，年輕人。你就是村長撿回來的那個孩子吧？', '我是羅莎，在村子西邊種田。', '那個狐狸耳朵的丫頭叫小葵，是我撿回來養的。', '她要是給你添麻煩，多擔待些啊。'];
      }
      if (ctx.hour >= 16) return pick([['烤烤火，腰就不痛了。'], ['小葵那孩子跑哪去了……天快黑了。']]);
      return pick([['今年的紅蘿蔔長得真好，要不要買一點？', '白天到蔬果攤來找我。'], ['最近史萊姆老是跑來偷吃菜，煩死了。', '告示板上的委託就是我貼的喔。'], ['年輕時我也在王都住過……那裡人太多了。']]);
    },
  },
  {
    id: 'aoi', name: '狐族少女 小葵', sheet: 'foxgirl', speed: 46,
    schedule: [
      { from: 8, to: 17, act: 'wander', area: [12.4, 28.2, 18.6, 30.2] },        // 在穀倉旁邊追雞
      { from: 17, to: 20, act: 'stand', at: [8.4, 18.4], face: 'up' },           // 跟婆婆一起烤火
      { from: 20, to: 8, act: 'home', at: [15.0, 20.2] },
    ],
    start: [15.4, 29.0],
    recruit() { return { ok: false, lines: ['我、我想去！', '……可是婆婆說，我還太小了，不可以出村子。'] }; },
    talk(ctx) {
      if (!ctx.flags.metAoi) {
        ctx.flags.metAoi = true;
        return ['哇！你就是那個從很遠很遠的地方來的人？', '我叫小葵！狐族的！……耳朵不可以摸喔。', '婆婆說，獸人去王都會被人欺負……是真的嗎？'];
      }
      if (ctx.hour >= 17) return pick([['火好暖和～'], ['晚上的草原有角狼，婆婆說絕對不能去。']]);
      return pick([['池塘裡有一條好大好大的魚！我一定要抓到牠。'], ['蘋果樹上的蘋果，熟了我要第一個摘！'], ['你身上的味道好奇怪喔，不像這裡的人。']]);
    },
  },
];

// ============================================================
// 村外草原（第一張野外地圖，會遇到怪物）
// ============================================================
const FIELD = {
  name: '村外草原',
  w: 28, h: 18,
  music: 'field',
  encounter: true,
  wide: [[18, 8, 27, 10], [12, 4, 20, 7]],
  path: [
    ...range(0, 11).map(x => [x, 5]),
    ...range(11, 17).map(y => [22, y]),
  ],
  pond: [3, 11, 7, 14],
  exits: [
    { x: 0, y: 5, w: 1, h: 1, text: '往西的小路通往迷霧森林（還沒開放）' },
    { x: 22, y: 17, w: 1, h: 1, text: '往南是古代遺跡，聽說裡面是地下城（還沒開放）' },
  ],
  links: [{ x: 27, y: 8, w: 1, h: 3, to: 'village', at: [1.4, 14.0] }],
  objects: [
    { img: 'signpost', x: 20.6, y: 11.6, kind: 'thin', text: ['路標：', '東 →　艾爾菲村', '↓ 南　古代遺跡'] },
    { img: 'oak', x: 9.5, y: 9.5, kind: 'tree' },
    { img: 'pine', x: 14.2, y: 13.2, kind: 'tree' },
    { img: 'oak', x: 25.0, y: 14.6, kind: 'tree' },
    { img: 'pine', x: 4.0, y: 3.8, kind: 'tree' },
    { img: 'cherry', x: 23.6, y: 4.2, kind: 'tree' },
    { img: 'dead-tree', x: 16.8, y: 15.4, kind: 'tree', text: ['枯死的老樹。樹幹上有很深的爪痕……'] },
    { img: 'rock', x: 11.0, y: 13.0, kind: 'prop' },
    { img: 'rock', x: 26.0, y: 6.2, kind: 'prop' },
    { img: 'bush', x: 8.6, y: 7.6, kind: 'prop' },
    { img: 'bush', x: 18.6, y: 13.6, kind: 'prop' },
    { img: 'berry-bush', x: 2.0, y: 9.0, kind: 'prop', text: ['野莓叢。莓果還沒熟。'] },
    { img: 'stump', x: 6.4, y: 8.4, kind: 'prop' },
    { img: 'stump', x: 25.4, y: 12.2, kind: 'prop' },
    { img: 'haybale', x: 14.6, y: 10.6, kind: 'prop' },
  ],
  border: { openings: { top: [], left: [5], right: [8, 9, 10], bottom: [22] } },
};
const MAPS = { village: VILLAGE, field: FIELD };
FIELD.lv = [1, 4];
// 戰鬥背景：每個地區幾張，每場隨機挑一張
// ground = 圖裡泥土地（角色站的地方）從圖片高度的多少開始
const BATTLE_BGS = {
  meadow: { ground: 0.49 },
  forest: { ground: 0.42 },
  hills: { ground: 0.45 },
};
FIELD.battleBgs = ['meadow', 'forest', 'hills'];

// ============================================================
// 戰鬥資料
// 數值：hp mp atk(物攻) matk(魔攻) def(物防) mdef(魔防) spd(速度)
//       dr(減傷比例) crit(爆擊率) critDmg(爆擊傷害) taunt(嘲諷值)
// ============================================================
// 主角的成長：base = 1 級數值，grow = 每升一級增加多少
const HEROES = {
  allen: {
    name: '艾倫', sheet: 'allen_b', job: '劍士', race: '人類（轉生者）', aff: 55,
    base: { hp: 80, mp: 12, atk: 16, matk: 6, def: 8, mdef: 6, spd: 10 },
    grow: { hp: 10, mp: 2, atk: 2.2, matk: 1, def: 1.5, mdef: 1, spd: 1 },
    skills: ['slash', 'provoke'], tree: 'swordsman',   // 有技能盤：技能照盤上學會的（skills 只是沒盤時的備用）
  },
  // ---- 可以招募的隊友（id 跟 NPC 的 id 一樣）----
  // battle：戰鬥圖（沒有的話用走路圖代替）；ranged：普通攻擊在原地發射，不衝過去
  lia: {
    name: '莉雅', sheet: 'lia_b', walk: 'lia', job: '魔法師', race: '精靈', aff: 82, ranged: true, joinLv: 3,
    base: { hp: 52, mp: 28, atk: 6, matk: 17, def: 5, mdef: 11, spd: 11 },
    grow: { hp: 6, mp: 4, atk: 0.8, matk: 2.5, def: 1, mdef: 1.6, spd: 1 },
    skills: ['fireball', 'thunder'], tree: 'mage', taunt: 70,
  },
  bro: {
    name: '布羅', sheet: 'bro_b', walk: 'bro', job: '神官', race: '矮人', aff: 38, joinLv: 2,
    base: { hp: 85, mp: 24, atk: 11, matk: 12, def: 11, mdef: 12, spd: 7 },
    grow: { hp: 10, mp: 3, atk: 1.4, matk: 1.8, def: 1.6, mdef: 1.6, spd: 0.6 },
    skills: ['cure', 'blessAll'], tree: 'priest', taunt: 100,
  },
  fei: {
    name: '菲', sheet: 'fei_b', walk: 'fei', job: '盜賊', race: '貓族', aff: 35, joinLv: 2, crit: 0.2,
    base: { hp: 60, mp: 14, atk: 15, matk: 4, def: 6, mdef: 6, spd: 16 },
    grow: { hp: 7, mp: 1.5, atk: 2, matk: 0.5, def: 1, mdef: 1, spd: 1.5 },
    skills: ['double'], tree: 'thief', talent: 'sharpEye', taunt: 80,
  },
  guard: {
    name: '洛克', sheet: 'guard_b', walk: 'guard', job: '槍兵', race: '人類', aff: 45, joinLv: 5,
    base: { hp: 95, mp: 8, atk: 15, matk: 3, def: 12, mdef: 6, spd: 9 },
    grow: { hp: 11, mp: 1, atk: 2, matk: 0.5, def: 1.8, mdef: 1, spd: 0.8 },
    skills: ['guardAll'], tree: 'lancer', taunt: 130,
  },
  smith: {
    name: '葛倫', sheet: 'smith_b', walk: 'smith', job: '鐵匠', race: '矮人', aff: 18, joinLv: 5,
    base: { hp: 100, mp: 10, atk: 19, matk: 2, def: 10, mdef: 5, spd: 6 },
    grow: { hp: 12, mp: 1, atk: 2.6, matk: 0.3, def: 1.5, mdef: 0.8, spd: 0.6 },
    skills: ['smash'], tree: 'smith', taunt: 110,
  },
};
// 升級需要的經驗值
const expToNext = lv => Math.round(18 * Math.pow(lv, 1.6));

const SKILLS = {
  slash: { name: '強力斬', mp: 3, type: 'phys', power: 1.7, target: 'enemy', desc: '用力砍一刀，物攻 ×1.7' },
  provoke: { name: '挑釁', mp: 2, type: 'taunt', target: 'self', desc: '三回合內嘲諷值 ×3，敵人更容易打你' },
  fireball: { name: '火焰彈', mp: 4, type: 'magic', elem: 'fire', power: 1.5, target: 'enemy', desc: '火屬性魔法，魔攻 ×1.5（史萊姆怕火）' },
  thunder: { name: '落雷', mp: 8, type: 'magic', elem: 'wind', power: 0.95, target: 'all', desc: '打全部敵人的雷魔法，魔攻 ×0.95' },
  cure: { name: '治療', mp: 4, type: 'heal', power: 2.2, target: 'ally', desc: '回復一個隊友的 HP（魔攻 ×2.2 + 10）' },
  blessAll: { name: '祝福', mp: 9, type: 'heal', power: 1.3, target: 'allAlly', desc: '回復全體隊友的 HP（魔攻 ×1.3 + 10）' },
  double: { name: '二連擊', mp: 4, type: 'phys', power: 0.85, hits: 2, target: 'enemy', desc: '快速砍兩刀，每刀物攻 ×0.85' },
  pierce: { name: '突刺', mp: 3, type: 'phys', power: 1.6, target: 'enemy', desc: '用長槍刺穿，物攻 ×1.6' },
  guardAll: { name: '堅守', mp: 3, type: 'taunt', target: 'self', desc: '三回合內嘲諷值 ×3，把敵人的攻擊拉到自己身上' },
  spearWall: { name: '槍林', mp: 5, cd: 3, type: 'spearWall', power: 0.8, target: 'self', desc: '架好長槍到下次輪到洛克：要打隊友的敵人都會先被刺一下（物攻 ×0.8，最多 3 下）；架槍時洛克比較不會被盯上（嘲諷 ×0.5）' },
  impale: { name: '貫穿', mp: 5, cd: 2, type: 'phys', power: 1.4, impale: [1.4, 1.0, 0.6], target: 'enemy', desc: '一槍刺穿一排：選的敵人物攻 ×1.4，排在後面的兩隻 ×1.0、×0.6' },
  immovable: { name: '不動如山', mp: 6, cd: 3, type: 'immovable', target: 'self', desc: '兩回合內嘲諷值 ×5，受到的傷害 −40%' },
  steelBreak: { name: '斷鋼斬', mp: 8, type: 'phys', power: 3.0, target: 'enemy', exhaust: true, desc: '全力一擊，物攻 ×3.0；用完下回合不能行動' },
  ironWall: { name: '鐵壁反擊', mp: 6, cd: 2, type: 'ironwall', target: 'self', desc: '2 回合內物防 ×2，每次被打都會反擊（物攻 ×1.2）' },
  galeCombo: { name: '疾風連斬', mp: 7, cd: 1, type: 'phys', power: 0.7, hits: 3, shred: 0.1, target: 'enemy', desc: '連砍 3 刀，每刀物攻 ×0.7，每刀讓敵人物防 −10%（最多 −30%，3 回合）' },
  iceLance: { name: '冰槍', mp: 9, cd: 2, type: 'magic', elem: 'water', power: 3.0, target: 'enemy', desc: '水屬性的冰槍，魔攻 ×3.0' },
  meteor: { name: '隕石', mp: 16, cd: 3, type: 'magic', elem: 'fire', power: 1.2, target: 'all', desc: '打全部敵人的火屬性大魔法，魔攻 ×1.2' },
  poisonMist: { name: '劇毒之霧', mp: 8, cd: 2, type: 'mist', target: 'all', desc: '全部敵人 70% 機率中毒（每回合 −6% HP，3 回合）；毒自然結束時「毒發」，再扣目前 HP 的 20%' },
  // 神官（布羅）
  rescue: { name: '救援', mp: 20, type: 'revive', target: 'fallen', desc: '讓一個倒下的隊友站起來，回復 20% HP（傷痕不會清掉；一場一次）' },
  holyLight: { name: '聖光', mp: 5, type: 'magic', elem: 'light', power: 1.6, target: 'enemy', desc: '聖屬性魔法，魔攻 ×1.6（不死系怕聖屬性）' },
  divinePunish: { name: '神罰', mp: 10, cd: 2, type: 'magic', elem: 'light', power: 2.6, target: 'enemy', desc: '從天而降的聖光之槍，聖屬性、魔攻 ×2.6' },
  holyShield: { name: '聖盾', mp: 10, cd: 2, type: 'shield', power: 2.5, target: 'ally', desc: '給一個隊友護盾（吸收魔攻 ×2.5 的傷害，3 回合），同時解除他身上的異常狀態' },
  // 盜賊（菲）
  backstab: { name: '背刺', mp: 4, type: 'phys', power: 1.6, backstab: true, target: 'enemy', desc: '從背後刺一刀，物攻 ×1.6；敵人這回合還沒行動就一定爆擊' },
  sand: { name: '撒沙', mp: 4, type: 'blind', power: 0.8, target: 'enemy', chance: 0.85, turns: 2, desc: '往一個敵人臉上撒沙再補一刀，物攻 ×0.8，85% 機率失明 2 回合（物理傷害減半、不會爆擊）' },
  bladeDance: { name: '亂舞', mp: 8, cd: 2, type: 'phys', power: 0.55, hits: 4, random: true, target: 'all', desc: '連砍 4 下，每下打隨機一個敵人，物攻 ×0.55' },
  deadly: { name: '致命一擊', mp: 8, cd: 2, type: 'phys', power: 2.4, forceCrit: true, target: 'enemy', desc: '瞄準要害，一定爆擊，物攻 ×2.4' },
  smokeBomb: { name: '煙霧彈', mp: 10, cd: 3, type: 'blind', power: 0.4, target: 'all', chance: 0.7, turns: 2, desc: '丟出煙霧彈，炸到全部敵人（物攻 ×0.4），70% 機率失明 2 回合' },
  crushArmor: { name: '碎甲擊', mp: 3, type: 'phys', power: 1.2, armorDown: [0.25, 3], target: 'enemy', desc: '敲碎敵人的盔甲：物攻 ×1.2，物防 −25%（3 回合）' },
  sharpen: { name: '磨刀', mp: 2, type: 'sharpen', target: 'ally', desc: '幫一個隊友磨利武器：他下一次攻擊傷害 +40%。不佔行動：磨完還能再做一件事（每回合一次）' },
  mightyHammer: { name: '千鈞錘', mp: 6, cd: 3, type: 'charge', power: 4.5, target: 'enemy', desc: '這回合舉錘蓄力，下一回合砸下：物攻 ×4.5，一定暈眩（蓄力時被打倒就沒了）' },
  shatter: { name: '粉碎', mp: 6, cd: 3, type: 'phys', power: 1.4, armorDown: [0.5, 3], target: 'enemy', desc: '把盔甲整個打碎：物攻 ×1.4，物防 −50%（3 回合）' },
  forgeWeapon: { name: '臨陣鍛造', mp: 5, cd: 3, type: 'forge', target: 'ally', desc: '當場替一個隊友加工武器：4 回合物攻 +30%，攻擊時順便讓敵人物防 −10%' },
  smash: { name: '重錘', mp: 4, type: 'phys', power: 2.0, target: 'enemy', desc: '用鍛造錘全力一擊，物攻 ×2.0' },
};

// 怪物：img 是戰鬥圖，fw/fh 是每格大小（4 格：待機1、待機2、攻擊、受傷）
// elem：屬性倍率（>1 是弱點）　resist：狀態抗性（0～1）
// moves：招式。w＝權重　power＝倍率　target：one（照嘲諷）／back（打後排）／random
//   status：附帶狀態 { type, pow, turns, chance }　special：特殊行為（charge 蓄力、steal 偷錢、call 叫同伴、howl 嚎叫、merge 合體、down 撲倒）
//   cond：使用條件　nightW：晚上的權重
// smart：有智慧，HP 低時會求饒　pack：狼群（同伴越多越強）　hunt：獵殺本能（優先咬 HP < 30% 的人）
// hard：很硬（不爆擊的物理攻擊只有 1 點）　flee：每回合逃跑的機率
const ENEMIES = {
  slime: {
    name: '史萊姆', img: 'slime', fw: 48, fh: 24,
    hp: 22, atk: 6, matk: 5, def: 2, mdef: 8, spd: 6, exp: 8, gold: 6, tough: 'field',
    elem: { fire: 1.5, water: 0.5 },
    moves: [
      { w: 6, name: null, power: 1 },
      { w: 3, name: '黏液', power: 0.6, status: { type: 'slow', pow: 0.3, turns: 2, chance: 0.7 }, desc: '黏糊糊的黏液，讓目標速度下降' },
      { w: 2, name: '彈跳', power: 1.1, target: 'back', desc: '跳過前排，打後面的人（不受嘲諷影響）' },
      { w: 5, name: '合體', special: 'merge', cond: 'slimes3', desc: '史萊姆有 3 隻以上時，兩隻合成大史萊姆' },
    ],
  },
  goldslime: {
    name: '金色史萊姆', img: 'goldslime', fw: 48, fh: 24,
    hp: 10, atk: 4, matk: 4, def: 4, mdef: 4, spd: 18, exp: 45, gold: 160,
    elem: {}, hard: true, flee: 0.4, noPrefix: true,
    moves: [{ w: 1, name: null, power: 1 }],
  },
  goblin: {
    name: '哥布林', img: 'goblin', fw: 56, fh: 48,
    hp: 36, atk: 11, matk: 2, def: 5, mdef: 3, spd: 9, exp: 14, gold: 14, tough: 'field',
    elem: {}, smart: true,
    moves: [
      { w: 6, name: null, power: 1 },
      { w: 2, name: '蓄力猛擊', special: 'charge', power: 2.0, desc: '高高舉起棍子，下一回合打出 2 倍傷害' },
      { w: 2, name: '丟石頭', power: 0.8, target: 'random', ranged: true, desc: '隨便朝一個人丟石頭（不受嘲諷影響）' },
      { w: 1.5, name: '偷錢', special: 'steal', cond: 'gold', desc: '偷走一點金幣，下一回合逃跑；逃走前打倒就拿得回來' },
      { w: 6, name: '叫同伴', special: 'call', cond: 'aloneLow', desc: '只剩自己又快打不過時，叫另一隻哥布林來' },
    ],
  },
  hornwolf: {
    name: '角狼', img: 'hornwolf', fw: 64, fh: 40,
    hp: 53, atk: 14, matk: 2, def: 6, mdef: 4, spd: 14, exp: 23, gold: 9, tough: 'field',
    elem: { fire: 1.3 }, pack: true, hunt: true,
    moves: [
      { w: 6, name: null, power: 1 },
      { w: 1.5, nightW: 3, name: '嚎叫', special: 'howl', status: { type: 'atkUp', pow: 0.25, turns: 3, chance: 1 }, desc: '全部的狼攻擊力提升' },
      { w: 2, name: '撲倒', power: 0.9, special: 'down', desc: '把目標撲倒，目標下一回合排到最後才能行動' },
    ],
  },
};
// 被動特性的說明（圖鑑、查看用）
const TRAITS = {
  pack: '狼群：場上的狼越多，每隻都越強', hunt: '獵殺本能：有人 HP 低於 30% 時優先咬他', smart: '有智慧：快輸時會求饒',
  hard: '很硬：不爆擊的物理攻擊只能打 1 點，爆擊和魔法有效', flee: '很會逃跑',
};
// 個體差異：偶爾出現帶前綴的怪物
const PREFIXES = {
  strong: { name: '強壯的', hp: 1.5, atk: 1.2, drops: 1 },
  timid: { name: '膽小的', timid: true },
  fierce: { name: '兇暴的', atk: 1.1, fierce: true },
  sly: { name: '狡猾的', sly: true },
};
const PREFIX_RATE = 0.12, GOLDSLIME_RATE = 0.03;
// 每張地圖會出現的怪物群（地圖上看得到，碰到才開打）
const SPAWNS = {
  field: {
    lv: [1, 4], count: 6,
    day: [[['slime'], 3], [['slime', 'slime'], 3], [['goblin'], 2], [['slime', 'goblin'], 2], [['slime', 'slime', 'slime'], 1.5], [['goblin', 'goblin'], 1]],
    night: [[['hornwolf', 'hornwolf'], 3], [['hornwolf'], 2], [['hornwolf', 'slime'], 1], [['goblin', 'goblin'], 1], [['hornwolf', 'hornwolf', 'goblin'], 0.6]],
  },
};
// 圖鑑的小故事：how＝解鎖提示
const LORE = {
  slime: { how: '問問種菜的人', text: ['羅莎婆婆說：', '「史萊姆最愛吃剛冒芽的菜，牠們整隻就是一個胃。」', '「火一燒就縮成一團，所以老人家都在田邊點火堆。」'] },
  goblin: { how: '放過一隻求饒的哥布林', text: ['被放過的哥布林回頭看了好幾次，好像不敢相信。', '牠們不是單純的野獸。北邊的礦坑裡，聽說有牠們的王。'] },
  hornwolf: { how: '在夜裡聽見牠們的嚎叫', text: ['角狼一嚎叫，整群都會興奮起來。', '頭上的角帶著微弱的雷——閃電劈過的夜晚，牠們特別兇。'] },
  goldslime: { how: '跟消息靈通的商人打聽', text: ['馬可說：', '「金色的史萊姆？那是吞了太多金幣的傢伙。」', '「牠很膽小，看到人就跑。能抓到的話，可是一筆橫財。」'] },
};

const SEASONS = ['春', '夏', '秋', '冬'];
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function range(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
