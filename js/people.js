// ============================================================
// 村子擴充：新村民、冒險者（熟面孔＋路過的人）
// 圖還沒畫好的人不會出現（loadOptional 載不到圖就當作不在村裡）；圖放進資料夾就自動出現
// 規則見 DESIGN.md「村子擴充」
// ============================================================

// 可有可無的圖：載不到不會卡住遊戲
const OPT_FILES = {
  hunter: 'assets/chars/hunter-walk.png', carpenter: 'assets/chars/carpenter-walk.png', weaver: 'assets/chars/weaver-walk.png',
  shepherd: 'assets/chars/shepherd-walk.png', miller: 'assets/chars/miller-walk.png', herbalist: 'assets/chars/herbalist-walk.png',
  grey: 'assets/chars/grey-walk.png', silva: 'assets/chars/silva-walk.png', jack: 'assets/chars/jack-walk.png',
  apprentice: 'assets/chars/apprentice-walk.png',
  adv_merc: 'assets/chars/adv-merc-walk.png', adv_xbow: 'assets/chars/adv-xbow-walk.png', adv_sage: 'assets/chars/adv-sage-walk.png', adv_wolf: 'assets/chars/adv-wolf-walk.png',
};
for (const id of ['tobias', 'eva', 'anna', 'tim', 'beck', 'sabi', 'grey', 'silva', 'jack', 'milo']) OPT_FILES['por_' + id] = `assets/portraits/${id}.png`;
function loadOptional() {
  return Promise.all(Object.entries(OPT_FILES).map(([k, src]) => new Promise(ok => {
    const im = new Image(); im.onload = () => { IMG[k] = im; ok(); }; im.onerror = () => ok(); im.src = src + '?' + VERSION;
  })));
}
const noArt = sheet => !IMG[sheet];

// 固定的亂數：同一天、同一個人算出來的結果都一樣（不用存檔，讀檔後也一致）
function h01(...a) {
  let h = 2166136261;
  for (const c of a.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const hpick = (list, ...seed) => list[Math.floor(h01(...seed) * list.length)];

// ------------------------------------------------------------
// 新村民（6 個）
// ------------------------------------------------------------
NPCS.push(
  {
    id: 'tobias', name: '獵人 托比亞斯', sheet: 'hunter', speed: 38,
    away() { return noArt('hunter'); },
    schedule: [
      { from: 5, to: 7, act: 'stand', at: [36.4, 9.0], face: 'down' },            // 在小屋前整理弓箭
      { from: 7, to: 15, act: 'home', at: [0.6, 13.8] },                          // 出村打獵（走到西邊村口就看不到了）
      { from: 15, to: 18, act: 'stand', at: [36.4, 9.0], face: 'down' },          // 回來處理獵物
      { from: 18, to: 22, act: 'stand', map: 'in_tavern', at: [9.4, 6.45], face: 'right' },   // 在酒館
      { from: 22, to: 5, act: 'home', at: [37.0, 8.2] },                          // 東北邊的原木小屋（圖來了再蓋）
    ],
    start: [36.4, 9.0],
    recruit() { return { ok: false, lines: ['我是獵人，不是冒險者。', '……不過哪天你要去追一隻左眼有疤的狼，記得叫我。'] }; },
    talk(ctx) {
      if (!ctx.flags.metTobias) {
        ctx.flags.metTobias = true;
        return ['……喔，是你。醒過來了啊。', '我是托比亞斯。三天前在草原上把你扛回來的人。', '你倒在狼群的地盤正中間，還好那天牠們吃飽了。', '晚上別一個人出村。我的獵犬就是這樣……算了。'];
      }
      if (ctx.hour >= 18) return pick([['打了一整天，一隻兔子都沒有。', '狼把獵物都嚇跑了。'], ['敬我的老夥伴。', '……我的狗。去年冬天被角狼咬死了。']]);
      return pick([
        ['角狼成群行動的時候特別兇。', '牠們會先咬落單的、受傷的，被盯上就趕快讓大家靠在一起。'],
        ['我在找一隻左眼有疤的狼。', '就是牠帶頭咬死我的狗的。'],
        ['那個精靈弓手也在打聽狼的事……她找的是同一隻嗎？'],
        ['北邊的礦坑？我不去那種地方。獵人只跟活的東西打交道。'],
      ]);
    },
  },
  {
    id: 'eva', name: '木匠 伊娃', sheet: 'carpenter', speed: 40,
    away() { return noArt('carpenter'); },
    schedule: [
      { from: 7, to: 12, act: 'wander', area: [39.4, 21.6, 43.6, 22.6] },        // 在工坊前鋸木頭
      { from: 12, to: 13, act: 'stand', at: [21.2, 16.2], face: 'down' },         // 去廣場吃午餐
      { from: 13, to: 18, act: 'wander', area: [39.4, 21.6, 43.6, 22.6] },
      { from: 18, to: 21, act: 'wander', area: [17.6, 14.4, 22.6, 16.2] },        // 傍晚在廣場晃
      { from: 21, to: 7, act: 'home', at: [43.0, 21.2] },                         // 艾倫家旁邊的工坊（圖來了再蓋）
    ],
    start: [41.0, 22.0],
    recruit() { return { ok: false, lines: ['我走了誰幫你修房子？', '你那間破屋子，光屋頂就夠我忙一個月了。'] }; },
    talk(ctx) {
      if (!ctx.flags.metEva) {
        ctx.flags.metEva = true;
        return ['你就是住在隔壁那間破屋子的人？', '我是伊娃，村裡唯一的木匠。', '屋頂破洞、牆壁漏風、門關不起來……要修的話來找我。', '先說好，我不打折。手藝是要錢的。'];
      }
      if (ctx.hour >= 18) return pick([['今天鋸了三十塊木板，手都快斷了。'], ['磨坊的貝克又叫我去修水車了。', '那個水車根本不是壞，是史萊姆卡在裡面！']]);
      return pick([
        ['別站在那裡發呆，木屑會飛到你眼睛裡。'],
        ['我爸以前是王都的宮廷木匠。', '他說王都的木頭都被蟲蛀了，所以跑來這裡。……我猜是被趕出來的。'],
        ['你家的屋頂？等你有錢了再說。'],
        ['好的木頭要等，急不來。人也是。'],
      ]);
    },
  },
  {
    id: 'anna', name: '織布的安娜', sheet: 'weaver', speed: 26,
    away() { return noArt('weaver'); },
    schedule: [
      { from: 7, to: 11, act: 'stand', at: [24.0, 24.8], face: 'down' },          // 在門口織布
      { from: 11, to: 14, act: 'stand', at: [8.4, 5.2], face: 'up' },             // 站在北邊，望著礦坑的方向
      { from: 14, to: 19, act: 'wander', area: [21.5, 24.6, 25.0, 25.6] },
      { from: 19, to: 7, act: 'home', at: [23.0, 24.2] },                         // 南邊大路旁的茅草小屋（圖來了再蓋）
    ],
    start: [24.0, 24.8],
    recruit() { return { ok: false, lines: ['我不能走。', '他回來的時候，家裡要有人。'] }; },
    talk(ctx) {
      if (!ctx.flags.metAnna) {
        ctx.flags.metAnna = true;
        return ['……你好。你是新來的冒險者？', '我叫安娜，在村子裡織布。', '我丈夫叫盧卡斯，也是冒險者。', '兩個月前跟朋友去了北邊的礦坑，到現在還沒回來。……他一定會回來的。'];
      }
      if (ctx.hour >= 11 && ctx.hour < 14) return pick([['從這裡看得到通往礦坑的那條路。', '每天這個時候，我都會來看一下。'], ['他出門前說，回來要幫我買一台新的織布機。']]);
      return pick([
        ['這塊布要織成披風，等他回來就能穿。'],
        ['瑪莎說我應該放棄了。……可是，沒看到他之前，我不要。'],
        ['如果你去北邊的礦坑……拜託，幫我找找看。'],
        ['藍色是他最喜歡的顏色。'],
      ]);
    },
  },
  {
    id: 'tim', name: '牧羊少年 提姆', sheet: 'shepherd', speed: 44,
    away() { return noArt('shepherd'); },
    schedule: [
      { from: 6, to: 16, act: 'wander', area: [41.0, 22.6, 45.6, 25.6] },        // 在東南邊的草地放羊
      { from: 16, to: 19, act: 'stand', at: [12.2, 13.9], face: 'up' },           // 在酒館窗外偷看冒險者
      { from: 19, to: 6, act: 'home', at: [44.0, 28.2] },                         // 東南角的石砌農舍（圖來了再蓋）
    ],
    start: [43.0, 24.0],
    recruit() { return { ok: false, lines: ['真、真的嗎！？我可以去！？', '……不行，羊會跑掉。媽媽也會殺了我。', '等我長大！等我長大一定要去！'] }; },
    talk(ctx) {
      if (!ctx.flags.metTim) {
        ctx.flags.metTim = true;
        return ['哇！你是冒險者嗎？真的嗎？', '我叫提姆！我在幫家裡放羊！', '我以後也要當冒險者！像葛雷大叔那樣，一劍砍倒十隻哥布林！', '……可是哥布林好可怕。牠們上次偷了我們家一隻小羊。'];
      }
      if (ctx.hour >= 16) return pick([['噓！我在聽冒險者講故事！'], ['那個紅頭髮的哥哥說他打倒過石像鬼！好厲害！']]);
      return pick([
        ['羊有十二隻。……十一隻。……十二隻！嚇死我了。'],
        ['哥布林會吹口哨叫同伴，聽到口哨聲要趕快跑。這是爸爸說的。'],
        ['你的劍可以給我摸一下嗎？一下就好！'],
        ['晚上我都偷偷用樹枝練劍。不要跟媽媽說喔！'],
      ]);
    },
  },
  {
    id: 'beck', name: '磨坊主 貝克', sheet: 'miller', speed: 28,
    away() { return noArt('miller'); },
    schedule: [
      { from: 6, to: 18, act: 'wander', area: [28.6, 13.4, 31.0, 13.9] },        // 在磨坊門口忙
      { from: 18, to: 21, act: 'stand', map: 'in_tavern', at: [4.3, 6.5], face: 'left' },   // 在酒館
      { from: 21, to: 6, act: 'home', at: [30.1, 13.2] },                         // 水車磨坊
    ],
    start: [29.6, 13.7],
    recruit() { return { ok: false, lines: ['哈？我走了，全村的人都沒麵包吃。', '去去去，別擋著我搬麵粉。'] }; },
    talk(ctx) {
      if (!ctx.flags.metBeck) {
        ctx.flags.metBeck = true;
        return ['幹嘛？要買麵粉去找瑪莎，我不零賣。', '……你就是那個轉生還是什麼的？', '我是貝克，管這座磨坊的。', '沒事別靠近水車，捲進去我可不負責。'];
      }
      if (ctx.hour >= 18) return pick([['今天又有史萊姆卡在水車裡。', '一隻黏糊糊的史萊姆，整個下午都在清。'], ['……拿去，多的麵包。別跟別人說是我給的。']]);
      return pick([
        ['水車又卡住了！一定又是那些黏答答的東西！'],
        ['我老婆過世以後，這座磨坊就只剩我了。……少囉唆，我一個人也忙得過來。'],
        ['伊娃那丫頭的嘴是越來越壞了。不過手藝是真的好。'],
        ['河上游的瀑布後面好像有個洞。小時候不敢進去，現在懶得進去。'],
      ]);
    },
  },
  {
    id: 'sabi', name: '藥草師 薩比', sheet: 'herbalist', speed: 20,
    away() { return noArt('herbalist'); },
    schedule: [
      { from: 7, to: 11, act: 'wander', area: [38.2, 9.6, 41.8, 10.6] },         // 照顧藥草園
      { from: 11, to: 15, act: 'stand', at: [40.0, 11.7], face: 'down' },         // 在藥草屋門口
      { from: 15, to: 18, act: 'wander', area: [33.6, 5.6, 38.0, 8.0] },          // 去北邊的草地採藥
      { from: 18, to: 7, act: 'home', at: [40.0, 11.2] },                         // 藥草屋
    ],
    start: [40.0, 11.7],
    recruit() { return { ok: false, lines: ['呵呵呵，我這把年紀，走到草原就喘不過氣囉。', '受傷了就回來找我，老太婆的藥可是很苦的。'] }; },
    talk(ctx) {
      if (!ctx.flags.metSabi) {
        ctx.flags.metSabi = true;
        return ['哎呀，有客人。我是薩比，剛搬來這間藥草屋。', '以前在王都的學院教過煉金術……現在只想種種花草。', '受了傷、中了毒，來找我就對了。', '老太婆的藥很苦，但是很有效喔。'];
      }
      if (ctx.hour >= 15 && ctx.hour < 18) return pick([['北邊山腳的草，沾了瀑布的水氣，藥效特別好。'], ['這株是月見草，只在晚上開花。……現在還沒開。']]);
      return pick([
        ['下雨天藥草長得快，可是採的人都不想出門。呵呵。'],
        ['史萊姆的核磨成粉，可以做成很好的藥。不要跟羅莎說，她會生氣。'],
        ['我教過的學生，有一個現在是王都很有名的煉金術師。', '……她很久沒寫信來了。'],
        ['中毒了不要硬撐，毒是會累積的。'],
      ]);
    },
  },
  // 鐵匠的徒弟（DESIGN「鐵匠入隊後徒弟顧店」）：平常拉風箱、掃地；葛倫入隊時接手櫃台，不能入隊
  {
    id: 'milo', name: '徒弟 米洛', sheet: 'apprentice', speed: 34,
    away() { return noArt('apprentice'); },
    schedule: [
      { from: 6, to: 8, act: 'stand', at: [24.1, 21.0], face: 'down' },                       // 在鋪子門口掃地
      { from: 8, to: 18, act: 'stand', map: 'in_smith', at: [2.0, 3.65], face: 'up' },       // 拉風箱
      { from: 18, to: 22, act: 'stand', map: 'in_smith', at: [5.4, 5.6], face: 'down' },     // 收工後掃地
      { from: 22, to: 6, act: 'home', at: [25.0, 20.2] },
    ],
    alone: [   // 葛倫不在：站櫃台
      { from: 6, to: 8, act: 'stand', at: [24.1, 21.0], face: 'down' },
      { from: 8, to: 18, act: 'stand', map: 'in_smith', at: [7.0, 4.55], face: 'down' },
      { from: 18, to: 22, act: 'stand', map: 'in_smith', at: [2.0, 3.65], face: 'up' },     // 自己一個人練習
      { from: 22, to: 6, act: 'home', at: [25.0, 20.2] },
    ],
    start: [24.1, 21.0],
    sched() { return miloShop() ? this.alone : this.schedule; },
    talk(ctx) {
      const alone = miloShop();
      if (!ctx.flags.metMilo) {
        ctx.flags.metMilo = true;
        if (alone) return ['啊、歡、歡迎光臨！', '我是米洛，葛倫師傅的姪子……也是徒弟。', '師、師傅不在，我盡量……', '買賣和修理我都可以！只是修理比較慢，會貴一點……對不起。'];
        return ['……（拉著風箱，小聲地點了點頭）', '我、我是米洛。師傅的……徒弟。', '有事請找師傅！我、我只是打雜的。'];
      }
      if (ctx.hour >= 18 || ctx.hour < 8) return alone ? pick([['今天也一個人顧完店了……', '師傅回來的時候，我想讓他看到鋪子乾乾淨淨的。'], ['師傅不在，我晚上偷偷練習打鐵。', '……噓，不要跟他說。']])
        : pick([['今天也掃完地了。'], ['師傅又去酒館了……我要等他回來才能睡。']]);
      if (alone) return pick([['師傅不在的這幾天，我每天都有把爐子擦乾淨！'], ['要是師傅回來發現我把鋪子顧壞了……嗚。'], ['師傅他……在外面沒有逞強吧？', '他膝蓋不好，又不肯承認。']]);
      return pick([['……（專心地拉著風箱）'], ['師傅說，火的顏色比溫度計還準。', '……我還看不出來。'], ['（小聲）師傅今天心情很好。剛剛有哼歌。']]);
    },
  },
);

// ------------------------------------------------------------
// 冒險者：熟面孔（會重複出現）
// 在不在村裡：每隔幾天算一次（固定亂數），住幾天就走
// ------------------------------------------------------------
function advHere(id, day, cycle, chance, minStay) {
  const w = Math.floor(day / cycle), d = day % cycle;
  if (h01(id, 'come', w) >= chance) return false;
  const arrive = Math.floor(h01(id, 'arrive', w) * (cycle - minStay + 1));   // 第幾天到
  return d >= arrive;   // 住到這一輪結束
}
const advSchedule = (day, seat, wander) => [
  { from: 8, to: 17, act: 'wander', area: wander },
  { from: 17, to: 24, act: 'stand', map: 'in_tavern', at: seat.at, face: seat.face },
  { from: 0, to: 8, act: 'home', at: [5.5, 13.2] },   // 住旅館
];
NPCS.push(
  {
    id: 'grey', name: '冒險者 葛雷', sheet: 'grey', speed: 30,
    away() { return noArt('grey') || !advHere('grey', S.day, 5, 0.6, 3); },
    schedule: advSchedule(0, { at: [10.0, 3.9], face: 'down' }, [17.8, 12.4, 19.6, 13.0]),   // 白天在告示板附近（不跟村長的廣場重疊）
    start: [18.6, 12.8],
    recruit() { return { ok: false, lines: ['哈哈哈！老子要是年輕十歲，二話不說就跟你走！', '……膝蓋不行囉。這次的委託做完，我就要退休了。'] }; },
    talk(ctx) {
      if (!ctx.flags.metGrey) {
        ctx.flags.metGrey = true;
        return ['喲，新人！讓開讓開，看看大爺的肌肉！', '我是葛雷，跑了三十年委託的老冒險者。', '想當年，我一個人砍倒過一整窩哥布林——', '……好吧，是半窩。剩下的跑掉了。'];
      }
      return pick([
        ['石像鬼張開翅膀、全身嘎嘎響的時候，就是要來大的了。', '那時候別硬拚，舉盾、防禦，等牠砸完再打。'],
        ['新人最常死在哪裡？不是怪物，是「再往前一點就好」。'],
        ['傑克那小子又把告示板上的委託撕走了。', '年輕人有幹勁是好事……但願他知道自己在幹嘛。'],
        ['這次是最後一趟了。賺完這筆，回老家種田。……大概吧。'],
        ['遺跡深處的幽靈，看到牠在凝聚什麼黑黑的東西，就先把牠打暈。暈了就放不出來。'],
      ]);
    },
  },
  {
    id: 'silva', name: '冒險者 希爾娃', sheet: 'silva', speed: 36,
    away() { return noArt('silva') || !advHere('silva', S.day, 7, 0.45, 2); },
    schedule: advSchedule(0, { at: [10.6, 4.3], face: 'left' }, [34.2, 14.2, 37.8, 15.8]),   // 白天在東邊橋頭
    start: [35.0, 15.0],
    recruit() { return { ok: false, lines: ['我一個人行動。', '……等我找到牠，再說。'] }; },
    talk(ctx) {
      if (!ctx.flags.metSilva) {
        ctx.flags.metSilva = true;
        return ['……', '希爾娃。', '我在找一隻狼。角狼，左眼有一道疤。', '看到的話，告訴我。'];
      }
      return pick([
        ['……'],
        ['那個獵人也在找同一隻狼。', '他想報仇。我……也是。'],
        ['角狼怕火。可是瘋了的狼，什麼都不怕。'],
        ['這把弓是我姊姊的。'],
      ]);
    },
  },
  {
    id: 'jack', name: '冒險者 傑克', sheet: 'jack', speed: 48,
    away() { return noArt('jack') || !advHere('jack', S.day, 4, 0.65, 2); },
    schedule: advSchedule(0, { at: [2.6, 4.1], face: 'up' }, [17.6, 13.3, 22.6, 16.2]),   // 白天在廣場晃
    start: [20.0, 15.0],
    recruit() { return { ok: false, lines: ['跟你組隊？哈，我傑克一個人就夠了！', '等我變成傳說中的冒險者，你再來求我吧！'] }; },
    talk(ctx) {
      if (!ctx.flags.metJack) {
        ctx.flags.metJack = true;
        return ['喔！你也是冒險者？我是傑克，未來的傳說級冒險者！', '這把劍是新的喔，王都買的！花了我全部的積蓄！', '告示板上的委託，先搶先贏！你可別想跟我搶！'];
      }
      return pick([
        ['我昨天打倒了三隻史萊姆！……兩隻。有一隻跑掉了。'],
        ['遺跡最深處有個大傢伙對吧？等著，我馬上就去把它砍了！'],
        ['葛雷大叔一直叫我小心小心。冒險者怕東怕西還當什麼冒險者！'],
        ['提姆那小鬼說我是他的偶像。嘿嘿，也是啦。'],
      ]);
    },
  },
);

// ------------------------------------------------------------
// 路過的冒險者：每個人都有名字和一句來歷（固定亂數產生，同一個人來的那幾天都一樣）
// 長相：OPT_FILES 裡的 adv_* 造型，再換衣服顏色
// ------------------------------------------------------------
const ADV_LOOKS = [
  { sheet: 'adv_merc', job: '傭兵', female: true },
  { sheet: 'adv_xbow', job: '弩手' },
  { sheet: 'adv_sage', job: '流浪法師', old: true },
  { sheet: 'adv_wolf', job: '狼族劍士' },
];
const ADV_NAMES = {
  m: ['羅蘭', '班恩', '卡爾', '馬汀', '尤里', '戴恩', '哈洛', '費恩', '歐文', '賽巴', '雷歐', '杜克', '艾德', '諾亞', '基斯', '亞瑟'],
  f: ['蕾娜', '茱莉', '卡蜜拉', '艾琳', '瑪雅', '露西', '貝拉', '妮娜', '凱特', '索菲', '瑞秋', '朵拉'],
  old: ['老墨林', '老巴薩', '老伊格', '老洛文', '老塔爾', '老賽門'],
};
const ADV_STORIES = [
  ['為了還賭債，什麼委託都接。', '別問我欠了多少。'],
  ['在找失蹤的哥哥。', '他最後一封信，就是從這附近寄出來的。'],
  ['以前是王都騎士團的人。', '……被趕出來了。理由不想說。'],
  ['家鄉被魔物燒掉了。', '現在到處走，看哪裡需要人手。'],
  ['想寫一本冒險者的書。', '你有什麼有趣的故事嗎？我請你喝一杯。'],
  ['欠了一個人一條命。', '在找機會還他。'],
  ['聽說遺跡裡有古代的寶物。', '……聽說而已啦。'],
  ['剛從北方的雪山回來。', '這裡好暖和，真不想走了。'],
  ['在追一個偷了我家傳戒指的盜賊。', '他往王都的方向跑了。'],
  ['老婆快生了，最後再賺一筆。', '生了以後就不幹了。……每次都這麼說。'],
  ['出來旅行是為了忘記一個人。', '……失敗了。'],
  ['師父臨死前要我走遍大陸。', '這是第十七個村子。'],
];
const ADV_SAY = [
  ['這村子的燉肉不錯。'], ['明天就要出發了。'], ['你也是冒險者？小心點，這一帶的狼不好惹。'],
  ['王都的公會最近委託很多，報酬也好。'], ['聽說北邊的礦坑出事了？'], ['這把武器跟了我十年了。'],
];
// 衣服換色：色相偏移（度數）
const ADV_TINTS = [0, 40, 100, 160, 210, 260, 310];
// 兩個「路過的人」名額：每 3 天一輪，有一定機率有人來
function passerby(slot, day) {
  const w = Math.floor((day + slot) / 3), d = (day + slot) % 3;
  if (h01('pass', slot, w) >= 0.55) return null;
  if (d < Math.floor(h01('pass-arrive', slot, w) * 2)) return null;
  const looks = ADV_LOOKS.filter(l => IMG[l.sheet]);   // 只從有圖的造型裡抽
  if (!looks.length) return null;
  const look = hpick(looks, 'look', slot, w);
  const pool = look.old ? ADV_NAMES.old : look.female ? ADV_NAMES.f : ADV_NAMES.m;
  return {
    key: `${slot}-${w}`, look, tint: hpick(ADV_TINTS, 'tint', slot, w),
    name: hpick(pool.filter((_, i) => i % 2 === slot), 'name', slot, w),   // 兩個名額各用一半的名字，不會同時撞名 story: hpick(ADV_STORIES, 'story', slot, w),
  };
}
// 換色後的圖（第一次用到才做）
function tintedSheet(look, deg) {
  const key = `${look.sheet}_t${deg}`;
  if (IMG[key] || !IMG[look.sheet]) return IMG[key] ? key : look.sheet;
  if (!deg) return look.sheet;
  const im = IMG[look.sheet], c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), b = d.data;
  for (let i = 0; i < b.length; i += 4) {
    if (!b[i + 3]) continue;
    const r = b[i] / 255, gg = b[i + 1] / 255, bb = b[i + 2] / 255, mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb), l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
    if (s < 0.3 || l < 0.12 || l > 0.9) continue;   // 灰、黑、白不動（金屬、輪廓、眼白）
    let h = mx === r ? ((gg - bb) / (mx - mn)) % 6 : mx === gg ? (bb - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4; h *= 60; if (h < 0) h += 360;
    if (h >= 12 && h <= 42 && l > 0.45) continue;   // 皮膚色不動
    h = (h + deg) % 360;
    const C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m = l - C / 2;
    const [r1, g1, b1] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
    b[i] = (r1 + m) * 255; b[i + 1] = (g1 + m) * 255; b[i + 2] = (b1 + m) * 255;
  }
  g.putImageData(d, 0, 0); IMG[key] = c; return key;
}
const PASS_SEATS = [{ at: [2.7, 5.6], face: 'down' }, { at: [3.7, 5.6], face: 'down' }];
const PASS_WANDER = [[10.0, 13.3, 16.0, 14.6], [22.6, 13.3, 27.0, 14.6]];
for (const slot of [0, 1]) NPCS.push({
  id: 'passer' + slot, name: '冒險者', sheet: ADV_LOOKS[0].sheet, speed: 34,
  away() {
    const p = passerby(slot, S.day);
    if (!p || !IMG[p.look.sheet]) return true;
    if (this.who !== p.key) { this.who = p.key; this.info = p; this.name = `${p.look.job} ${p.name}`; this.sheet = tintedSheet(p.look, p.tint); }
    return false;
  },
  schedule: advSchedule(0, PASS_SEATS[slot], PASS_WANDER[slot]),
  start: PASS_WANDER[slot].slice(0, 2),
  recruit() { return { ok: false, lines: ['抱歉，我只是路過。', '過幾天就要往下一個地方去了。'] }; },
  talk(ctx) {
    const p = this.info; if (!p) return ['……'];
    const k = 'metPass_' + p.key;
    if (!ctx.flags[k]) { ctx.flags[k] = true; return [`我叫${p.name}，${p.look.job}。`, ...p.story]; }
    return pick([p.story.slice(-1), ...ADV_SAY]);
  },
});
