// ============================================================
// 遊戲資料：地圖配置、物件、NPC、對話
// 座標單位：格（1 格 = 48 像素）。物件座標是「腳底中心」的位置。
// ============================================================
const T = 48;
// 版本號：每次更新都加一，畫面上會顯示，用來確認看到的是不是最新版
const VERSION = 'v0.1.3';
const VERSION_NOTE = '新增：衛兵 洛克（白天巡邏、晚上守東邊路口）';

const VILLAGE = {
  name: '邊境村 艾爾菲',
  w: 24, h: 16,
  music: 'village',
  // 地面：寬的泥土地（矩形，自動接邊）、一格寬的小路、池塘
  wide: [[0, 8, 23, 10], [10, 11, 12, 15]],
  path: [
    ...range(11, 14).map(y => [6, y]), ...range(0, 6).map(x => [x, 12]),
    ...range(4, 7).map(y => [17, y]), ...range(17, 23).map(x => [x, 4]),
  ],
  pond: [15, 11, 19, 13],
  // 走到地圖邊緣時的提示
  exits: [
    { x: 0, y: 8, w: 1, h: 3, text: '往西是野外（還沒開放）' },
    { x: 23, y: 8, w: 1, h: 3, text: '往東是通往王都的大路（還沒開放）' },
    { x: 10, y: 15, w: 3, h: 1, text: '往南是草原（還沒開放）' },
    { x: 0, y: 12, w: 1, h: 1, text: '往西的小路通往森林（還沒開放）' },
    { x: 23, y: 4, w: 1, h: 1, text: '這條小路通往山丘（還沒開放）' },
  ],
  objects: [
    // 建築：door 是門在圖片中的水平位置（0～1）
    { img: 'cottage', x: 4.6, y: 8.15, kind: 'building', door: 0.5, text: ['村長的家。門關著。', '（室內還沒做好）'] },
    { img: 'tavern', x: 8.6, y: 8.15, kind: 'building', door: 0.43, text: ['酒館「醉月亭」。裡面傳來熱鬧的笑聲……', '（室內還沒做好）'] },
    { img: 'smith', x: 13.6, y: 8.15, kind: 'building', door: 0.45, text: ['葛倫的鐵匠鋪。爐火燒得正旺。', '（商店還沒做好）'] },
    { img: 'church', x: 19.0, y: 8.15, kind: 'building', door: 0.5, text: ['小小的教會。門口刻著「願光指引迷途之人」。', '（存檔和復活功能還在做）'] },
    { img: 'well', x: 15.5, y: 6.9, kind: 'prop', text: ['井水清澈見底，映著藍天。'] },
    { img: 'lamp', x: 6.4, y: 8.1, kind: 'lamp' },
    { img: 'lamp', x: 11.9, y: 8.1, kind: 'lamp' },
    { img: 'lamp', x: 20.6, y: 11.2, kind: 'lamp' },
    { img: 'barrel', x: 10.9, y: 8.05, kind: 'prop' },
    { img: 'crates', x: 16.2, y: 8.1, kind: 'prop' },
    { img: 'signpost', x: 13.45, y: 11.5, kind: 'thin', text: ['路標：', '← 西　迷霧森林　　東 →　王都'] },
    { img: 'haybale', x: 4.2, y: 11.0, kind: 'prop' },
    { img: 'rock', x: 22.0, y: 13.2, kind: 'prop' },
    { img: 'bench', x: 8.4, y: 14.3, kind: 'prop', text: ['一張舊長椅。坐上去會嘎吱作響。'] },
    { img: 'market-stall', x: 14.0, y: 13.4, kind: 'prop', text: ['水果攤。蘋果看起來很新鮮。', '（攤主不在，商店還沒做好）'] },
    { img: 'wagon', x: 8.3, y: 11.6, kind: 'prop', text: ['旅行商人的篷車。主人好像不在。'] },
    { img: 'noticeboard', x: 4.6, y: 14.9, kind: 'prop', text: ['告示板：', '「徵求：剷除村外的史萊姆。報酬 50 金幣。」', '（任務功能還在做）'] },
    { img: 'flowerbed', x: 1.9, y: 7.6, kind: 'prop' },
    { img: 'fence', x: 18.0, y: 6.4, kind: 'fence' },
    { img: 'fence', x: 19.9, y: 6.4, kind: 'fence' },
    { img: 'fence', x: 21.8, y: 6.4, kind: 'fence' },
    { img: 'campfire', x: 2.0, y: 14.4, kind: 'prop', light: true, text: ['營火劈啪作響，暖洋洋的。'] },
    { img: 'oak', x: 12.6, y: 5.0, kind: 'tree' },
    { img: 'pine', x: 3.0, y: 4.6, kind: 'tree' },
    { img: 'cherry', x: 10.3, y: 4.8, kind: 'tree' },
    { img: 'bush', x: 7.0, y: 4.0, kind: 'prop' },
    { img: 'apple', x: 21.3, y: 14.8, kind: 'tree', text: ['蘋果樹。樹上結滿了紅色的果實。'] },
    { img: 'berry-bush', x: 14.8, y: 15.2, kind: 'prop' },
    { img: 'stump', x: 1.6, y: 11.85, kind: 'prop' },
  ],
  // 邊界的樹（留出出口）
  border: { openings: { top: [], left: [8, 9, 10, 12], right: [4, 8, 9, 10], bottom: [10, 11, 12] } },
};

const NPCS = [
  {
    id: 'chief', name: '村長 巴特', sheet: 'chief', speed: 26,
    // 作息：幾點到幾點在哪裡做什麼（home = 回家，看不到人）
    schedule: [
      { from: 6, to: 21, act: 'wander', area: [5.5, 8.6, 12, 10.6] },
      { from: 21, to: 6, act: 'home', at: [4.6, 8.6] },
    ],
    start: [7, 9.2],
    talk(ctx) {
      if (ctx.hour >= 19 || ctx.hour < 6) return ['這麼晚了還不睡？', '夜裡別往村外跑，最近野狼多了起來。'];
      if (!ctx.flags.metChief) {
        ctx.flags.metChief = true;
        return [
          '喔……你醒啦。三天前，獵人在村外的草原上發現你倒在那裡。',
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
      { from: 6, to: 8, act: 'stand', at: [12.4, 8.75], face: 'down' },
      { from: 8, to: 18, act: 'stand', at: [13.6, 8.75], face: 'down' },
      { from: 18, to: 22, act: 'stand', at: [9.6, 8.85], face: 'left' },
      { from: 22, to: 6, act: 'home', at: [13.6, 8.6] },
    ],
    start: [13.6, 8.75],
    talk(ctx) {
      if (ctx.hour >= 18) return pick([['收工了！', '今天的酒……你請？哈哈，開玩笑的。'], ['打了一整天的鐵，肩膀痠死了。']]);
      if (!ctx.flags.metSmith) {
        ctx.flags.metSmith = true;
        return ['喲，你就是那個轉生來的小子？', '我是葛倫，這村子唯一的鐵匠。', '想買武器的話……店還沒開張，過幾天再來吧。（商店還沒做好）'];
      }
      return pick(['別擋著我的光，我在看刀刃。', '矮人的鍛造技術，可是大陸第一。', '村長那老頭又跟你說我壞話了？']);
    },
  },  {
    id: 'martha', name: '酒館老闆娘 瑪莎', sheet: 'tavernkeeper', speed: 32,
    schedule: [
      { from: 7, to: 11, act: 'stand', at: [8.1, 8.8], face: 'down' },
      { from: 11, to: 17, act: 'wander', area: [7, 8.6, 10.5, 9.8] },
      { from: 17, to: 23, act: 'stand', at: [7.7, 8.75], face: 'down' },
      { from: 23, to: 7, act: 'home', at: [8.2, 8.6] },
    ],
    start: [8.1, 8.8],
    talk(ctx) {
      if (!ctx.flags.metMartha) {
        ctx.flags.metMartha = true;
        return ['哎呀，新面孔！你就是村長撿回來的那個孩子吧？', '我是瑪莎，「醉月亭」的老闆娘。', '肚子餓了、想聽消息、想找人一起冒險，都來酒館就對了！（酒館還沒開門，室內還在做）'];
      }
      if (ctx.hour >= 17) return pick([['晚上是酒館最熱鬧的時候！', '冒險者們喝了酒，什麼消息都會說出來喔。'], ['今天的燉肉特別好吃，要不要來一碗？']]);
      return pick([['聽說北邊的地下城最近有怪聲……', '前陣子進去的兩個冒險者，到現在都還沒回來。'], ['葛倫又賒帳了，下次見到他幫我提醒一下。'], ['旅行商人大概下個禮拜會來村子喔。']]);
    },
  },
  {
    id: 'elvin', name: '神父 艾爾文', sheet: 'priest', speed: 24,
    schedule: [
      { from: 6, to: 12, act: 'stand', at: [19.0, 8.75], face: 'down' },
      { from: 12, to: 17, act: 'wander', area: [16.5, 9.2, 21.5, 10.5] },
      { from: 17, to: 21, act: 'stand', at: [19.6, 8.8], face: 'down' },
      { from: 21, to: 6, act: 'home', at: [19.0, 8.6] },
    ],
    start: [19.0, 8.75],
    talk(ctx) {
      if (!ctx.flags.metElvin) {
        ctx.flags.metElvin = true;
        return ['……你的靈魂，有種不屬於這個世界的氣息。', '別緊張，我是這座教會的神父，艾爾文。', '精靈活得久，偶爾會見到像你這樣的人。', '受了傷、或是同伴倒下了，就帶來教會吧。光會指引迷途之人。（教會功能還在做）'];
      }
      if (ctx.hour >= 17) return ['夕陽很美呢。', '在這個世界，每一天都可能是最後一天……所以要好好珍惜。'];
      return pick([['願光指引你。'], ['上一個轉生者……不，沒什麼。'], ['冒險者的命很輕，但不要讓它變得更輕。']]);
    },
  },  {
    id: 'guard', name: '衛兵 洛克', sheet: 'guard', speed: 40,
    schedule: [
      { from: 6, to: 20, act: 'patrol', points: [[2.5, 9.9], [11.2, 9.9], [11.2, 13.5], [11.2, 9.9], [21.8, 9.9], [11.2, 9.3]] },
      { from: 20, to: 6, act: 'stand', at: [22.2, 9.0], face: 'left' },
    ],
    start: [15, 9.9],
    talk(ctx) {
      if (!ctx.flags.metGuard) {
        ctx.flags.metGuard = true;
        return ['站住！……喔，是你啊，村長說的那個人。', '我是洛克，負責村子的治安。', '先說清楚：在村子裡鬧事、偷東西、傷人，我都會記著。', '壞事做多了，消息會傳到隔壁的城鎮，到時候到哪裡都會被通緝。'];
      }
      if (ctx.hour >= 20 || ctx.hour < 6) return ['晚上我守在東邊的路口。', '最近夜裡常有野狼靠近村子，你也小心點。'];
      return pick([['巡邏中，有事快說。'], ['今天也很和平……這樣最好。'], ['王都的騎士團？哼，他們才不管這種邊境小村。']]);
    },
  },
];

const SEASONS = ['春', '夏', '秋', '冬'];
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function range(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
