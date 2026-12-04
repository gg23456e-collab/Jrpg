// ============================================================
// 任務系統（DESIGN.md §10「任務系統」）
// 告示板委託：村子裡發生的事 → 隨機時間貼出 → 撕下來接 → 找委託人聽詳情 → 做 → 回去找委託人交
// 每種委託是一個「骨架」，委託人、數量、轉折每次隨機抽
// 好感只在背後記數字（S.quests.favor），不顯示；沒做到、過期都不扣
// ============================================================
const Q_MAX_BOARD = 3, Q_MAX_ACTIVE = 3;
const QNAME = { tobias: '托比亞斯', tim: '提姆', rosa: '羅莎', sabi: '薩比', elvin: '艾爾文神父', anna: '安娜', beck: '貝克', martha: '瑪莎' };
const qNpc = id => S.npcs.find(n => n.id === id);
const qHere = id => { const n = qNpc(id); return n && !(n.away && n.away()) && !(S.fallen && S.fallen[id]); };
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const qFavor = (id, d) => { const F = S.quests.favor; F[id] = (F[id] || 0) + d; };
const qLine = (id, lines, gift) => { const L = S.quests.lines; (L[id] = L[id] || []).push({ lines, gift }); };

// ---------- 委託的骨架 ----------
const QUESTS = {
  // ① 討伐：角狼（轉折：母狼帶小狼）
  wolves: {
    kind: '討伐', givers: ['tobias', 'tim', 'rosa'], days: 5,
    make: q => { q.n = rnd(2, 3); q.gold = 40 + q.n * 12; q.twist = Math.random() < 0.5 ? 'cubs' : null; },
    title: q => `討伐：角狼 ${q.n} 隻`,
    board: q => ({
      tim: `「晚上角狼一直在羊圈外面繞，羊都嚇得不吃草了……\n誰能幫忙打倒 ${q.n} 隻？——提姆」`,
      tobias: `「草原上的角狼多得不像話。\n打倒 ${q.n} 隻，報酬面議。——托比亞斯」`,
      rosa: `「角狼晚上跑到菜田旁邊嚎，嚇得我睡不著。\n好心人幫幫忙，打倒 ${q.n} 隻吧。——羅莎」`,
    })[q.giver],
    brief: q => ({
      tim: ['你、你看到告示了？太好了！', '角狼只在晚上出來，在西邊的草原。', `打倒 ${q.n} 隻就好……牠們跑很快，小心喔。`],
      tobias: ['你撕了那張單子？', '角狼晚上才出來，成群的。看到頭上的角在閃，就是要咬人了。', `打倒 ${q.n} 隻，回來找我。`],
      rosa: ['哎呀，是你接了呀，真是好孩子。', '角狼都是天黑以後才從西邊草原過來的。', `打倒 ${q.n} 隻，婆婆給你包個紅包。`],
    })[q.giver],
    goal: q => `晚上到西邊的草原打倒角狼（${Math.min(q.got || 0, q.n)}/${q.n}）`,
    ready: q => (q.got || 0) >= q.n && !q.scene,
    onKill: (q, id) => {
      if (id !== 'hornwolf' || q.got >= q.n) return;
      q.got = (q.got || 0) + 1; toast(`角狼 ${q.got}/${q.n}`);
      if (q.got >= q.n && q.twist === 'cubs') q.scene = 'cubs';
    },
    scenes: {
      async cubs(q) {
        await say(null, ['最後一隻角狼倒下後，草叢裡傳出細細的叫聲。', '撥開一看，是三隻還沒睜開眼睛的小角狼，縮成一團在發抖。', '……剛才那隻，大概是牠們的媽媽。']);
        const c = await choose('小角狼', ['把牠們也解決掉', '放著牠們，離開'], false);
        q.choice = c === 0 ? 'kill' : 'spare';
        await say(null, c === 0 ? ['……你做了該做的事。', '草叢裡安靜下來了。'] : ['你轉身離開。', '身後的叫聲越來越小。']);
      },
    },
    report: q => {
      const g = q.giver, kill = q.choice === 'kill', spare = q.choice === 'spare';
      if (spare) {   // 延遲後果：小狼長大
        const later = S.day + rnd(6, 10);
        S.quests.events.push(Math.random() < 0.5 ? { day: later, kind: 'cubsGrown' } : { day: later, kind: 'cubsFine' });
      }
      if (kill && g !== 'tim') qLine('tim', ['……聽說你把草原上的小狼也殺了？', '我知道啦，那樣比較安全。', '……只是有點可憐。']);
      const lines = {
        tim: kill ? ['真的打完了！謝謝你！', '……小狼？你把牠們也……', '嗯……那樣羊就安全了。對吧。'] : spare ? ['真的打完了！謝謝你！', '……小狼？你放過牠們了？', '……太好了。其實我也不想看到牠們死掉。'] : ['真的打完了！羊今晚可以好好睡了！', '謝謝你！'],
        tobias: kill ? ['連窩都清了？做得乾淨。', '這是說好的報酬。'] : spare ? ['你放過了那窩小狼？', '……哼。等牠們長大了，可別來找我哭。', '報酬照給。'] : ['不錯，手腳挺俐落的。', '這是說好的報酬。'],
        rosa: ['哎呀，真的打完了？今晚終於能睡個好覺了。', '來，這是婆婆的一點心意。'],
      }[g];
      qFavor(g, g === 'tim' ? (spare ? 3 : kill ? 1 : 2) : g === 'tobias' ? (kill ? 3 : spare ? 1 : 2) : 2);
      return { lines, gold: q.gold, items: g === 'rosa' ? [['carrot', 3]] : kill && g === 'tobias' ? [['pelt', 1]] : [] };
    },
    missed: q => ({ tim: ['……那張委託，沒關係啦。', '托比亞斯叔叔後來幫忙打了。'], tobias: ['角狼的事，我自己處理了。'], rosa: ['角狼的事呀，後來衛兵幫忙趕走了，別放在心上。'] })[q.giver],
  },

  // ③ 採集：藥草（轉折：受傷的路過冒險者）
  herbs: {
    kind: '採集', givers: ['sabi', 'elvin'], days: 4,
    make: q => { q.n = rnd(3, 5); q.gold = 25 + q.n * 8; q.twist = Math.random() < 0.5 ? 'wounded' : null; },
    title: q => `採集：鮮藥草 ${q.n} 株`,
    board: q => ({
      sabi: `「草原上的鮮藥草，${q.n} 株。\n曬乾的不要，要新鮮的。——薩比」`,
      elvin: `「教會的藥草快用完了，請到草原採 ${q.n} 株。\n願女神保佑你。——艾爾文」`,
    })[q.giver],
    brief: q => ({
      sabi: ['喔，是你啊。', '鮮藥草長在草原的草叢裡，走一走、低頭找就會看到。', `${q.n} 株。根要留著，不然明年就沒了。`],
      elvin: ['感謝你，孩子。', '鮮藥草長在西邊草原的草叢裡，邊走邊留意就能找到。', `${q.n} 株就夠了。路上小心。`],
    })[q.giver],
    goal: q => `在草原邊走邊找鮮藥草（${Math.min(countItem('freshherb'), q.n)}/${q.n}）`,
    ready: q => countItem('freshherb') >= q.n && !q.scene,
    onWalk: (q, dist) => {
      if (S.mapId !== 'field' || countItem('freshherb') >= q.n + 2) return;
      q.walk = (q.walk || 0) + dist;
      if (q.walk < 14 * T) return;
      q.walk = 0;
      if (Math.random() > 0.45) return;
      addItem(makeStack('freshherb', 1)); sfx('ok');
      const c = countItem('freshherb');
      toast(`在草叢裡找到了鮮藥草（${Math.min(c, q.n)}/${q.n}）`);
      if (c >= q.n && q.twist === 'wounded' && !q.twistDone) q.scene = 'wounded';
    },
    scenes: {
      async wounded(q) {
        q.twistDone = true;
        const male = Math.random() < 0.6, name = pick(male ? ADV_NAMES.m : ADV_NAMES.f);
        q.stranger = name; const he = male ? '他' : '她';
        await say(null, ['路邊坐著一個冒險者，腿上綁著染血的布。', '看起來是被角狼咬的，傷口還在滲血。']);
        await say(`冒險者 ${name}`, ['……抱歉，你身上有藥草嗎？', '一兩株就好。我還得走回村子……']);
        const c = await choose('要分藥草給他嗎？', ['分他 2 株', '說沒有，走開'], false);
        if (c === 0) {
          takeById('freshherb', 2); q.gave = true;
          await say(`冒險者 ${name}`, ['……謝謝。我叫' + name + '。', '這份情，我記住了。']);
          await say(null, ['（藥草少了 2 株，還得再找一些。）']);
          S.quests.events.push(Math.random() < 0.7 ? { day: S.day + rnd(3, 7), kind: 'strangerThanks', name, he } : { day: S.day + rnd(4, 8), kind: 'strangerGone', name, he });
        } else {
          await say(null, ['你搖搖頭，繼續往前走。', `${he}沒有再說什麼。`]);
          if (Math.random() < 0.5) S.quests.events.push({ day: S.day + rnd(2, 5), kind: 'strangerRumor', name, he });
        }
      },
    },
    report: q => {
      const extra = Math.max(0, countItem('freshherb') - q.n);
      takeById('freshherb', countItem('freshherb'));
      qFavor(q.giver, 2);
      const lines = {
        sabi: ['……嗯，都是新鮮的，根也留著。', extra ? `多的 ${extra} 株我也收了，算你一點。` : '不錯。', '拿去。'],
        elvin: ['真是幫了大忙。這些夠教會用上好一陣子了。', extra ? `多的 ${extra} 株也一併收下了，謝謝你。` : '願女神保佑你。'],
      }[q.giver];
      return { lines, gold: q.gold + extra * 6, items: q.giver === 'sabi' && Math.random() < 0.6 ? [['antidote', 1]] : q.giver === 'elvin' ? [['herb', 2]] : [] };
    },
    missed: q => ({ sabi: ['藥草的事算了，我自己去採了。', '腰痛得要命就是了。'], elvin: ['藥草的事不用掛心，路過的冒險者幫忙採回來了。'] })[q.giver],
  },

  // ⑤ 送貨：包裹送到酒館（轉折：包裹有怪味，偷看？）
  parcel: {
    kind: '送貨', givers: ['anna', 'beck'], days: 3, to: 'martha',
    make: q => { q.gold = rnd(25, 35); q.twist = Math.random() < 0.5 ? 'peek' : null; },
    title: q => `送貨：${q.giver === 'anna' ? '一包布' : '一袋麵粉'}送到酒館`,
    board: q => ({
      anna: '「想請人幫忙把東西送到酒館給瑪莎。\n不重，但我走不開。——安娜」',
      beck: '「麵粉送到酒館。\n別弄濕，別打開。——貝克」',
    })[q.giver],
    brief: q => q.giver === 'anna'
      ? ['是你接了呀，謝謝。', '這包是給瑪莎的，交給她就好。', '……路上別弄髒了喔。']
      : ['你？……行吧。', '這袋交給酒館的瑪莎。', '別打開。聽到沒有。'],
    onBrief: q => { addItem(makeStack(q.giver === 'anna' ? 'parcel_cloth' : 'parcel_flour', 1)); toast('拿到了包裹'); if (q.twist === 'peek') q.peekAt = S.minutes + S.day * 1440 + 50; },
    goal: q => q.delivered ? `回去找${QNAME[q.giver]}拿報酬` : `把包裹送到酒館，交給瑪莎`,
    ready: q => !!q.delivered,
    onTick: q => { if (q.twist === 'peek' && q.peekAt && !q.peeked && !q.delivered && S.minutes + S.day * 1440 >= q.peekAt && !S.map.interior) { q.peekAt = 0; q.scene = 'peek'; } },
    scenes: {
      async peek(q) {
        const anna = q.giver === 'anna';
        await say(null, anna ? ['包裹很輕，一走動就傳出淡淡的花香。', '繩結綁得很仔細，像是綁了好幾次。'] : ['袋子比麵粉該有的重量沉了一點。', '晃一晃，裡面有液體的聲音……還有一股酒味。']);
        const c = await choose('包裹', ['偷偷打開看看', '不要多管'], false);
        if (c !== 0) return say(null, ['你把包裹抱好，繼續走。']);
        q.peeked = true;
        if (anna) { S.flags.annaLetter = true; await say(null, ['裡面是一束曬乾的藍色小花，和一封信。', '信封上寫著：「給在北邊礦坑的你」。', '……下面還壓著一張紙條：「瑪莎，有往北的商隊的話，拜託幫我捎過去。」', '你把繩子照原樣綁了回去。']); }
        else { S.flags.beckBottle = true; await say(null, ['麵粉底下埋著一瓶自釀的烈酒。', '瓶子上綁著紙條：「瑪莎：上次的帳用這個抵。別跟葛倫說。」', '你把麵粉照原樣蓋了回去。']); }
      },
    },
    // 交給瑪莎
    deliver: async q => {
      const it = S.bag.find(s => s.id === (q.giver === 'anna' ? 'parcel_cloth' : 'parcel_flour'));
      if (it) removeFrom(it, 1);
      q.delivered = true;
      await say(qNpc('martha').name, q.giver === 'anna'
        ? ['安娜的東西？謝謝你跑這一趟。', '……', '（瑪莎看了一眼包裹，輕輕嘆了口氣，把它收進櫃台底下。）', '跟她說，我會找人捎過去的。']
        : ['貝克那個老頭的麵粉？放那邊吧。', '……嗯？（瑪莎掂了掂袋子，嘴角動了一下。）', '跟他說，帳清了。'], qNpc('martha'));
    },
    report: q => {
      const noticed = q.peeked && Math.random() < 0.5;
      qFavor(q.giver, noticed ? -1 : 2);   // 少數會扣好感的選擇（被發現偷看）
      const lines = q.giver === 'anna'
        ? (noticed ? ['送到了？謝謝。', '……繩結的綁法，跟我綁的不太一樣呢。', '……算了。這是說好的報酬。'] : ['送到了？瑪莎說什麼了嗎？', '……這樣啊。謝謝你。', '這是說好的報酬。'])
        : (noticed ? ['送到了？', '……麵粉上面的手印是誰的？', '哼。拿去，下次別讓我再找你。'] : ['送到了？她說什麼？', '……帳清了啊。哼。', '拿去。……還有這瓶蘋果汁，多的。']);
      return { lines, gold: q.gold, items: !noticed && q.giver === 'beck' ? [['cider', 1]] : [] };
    },
    missed: q => {
      const it = S.bag.find(s => s.id === (q.giver === 'anna' ? 'parcel_cloth' : 'parcel_flour')); if (it) removeFrom(it, 1);
      return q.giver === 'anna' ? ['包裹的事……沒關係，我後來自己送過去了。', '（包裹被安娜拿回去了）'] : ['麵粉我自己扛過去了。', '（袋子被貝克拿回去了）'];
    },
  },
};

// ---------- 狀態 ----------
function questState() {
  if (!S.quests) S.quests = { v: 1, day: -1, board: [], active: [], log: [], favor: {}, events: [], lines: {}, seq: 0, posts: [] };
  return S.quests;
}
// 新的一天：清掉過期的、處理延遲後果、決定今天什麼時候貼新委託
function questDay() {
  const Q = S.quests;
  Q.board = Q.board.filter(q => q.expires > S.day);   // 沒人接的單子被撕掉（別的冒險者接走了）
  for (const q of Q.active.filter(q => q.due <= S.day)) {
    Q.active.splice(Q.active.indexOf(q), 1);
    Q.log.unshift({ title: QUESTS[q.t].title(q), giver: q.giver, result: 'missed', day: S.day });
    qLine(q.giver, QUESTS[q.t].missed(q));
  }
  for (const e of Q.events.filter(e => e.day <= S.day)) { Q.events.splice(Q.events.indexOf(e), 1); questEvent(e); }
  // 今天貼幾張：大多 0～1 張，偶爾 2 張；時間隨機（不是每天固定幾點）
  const r = Math.random(), k = r < 0.4 ? 0 : r < 0.9 ? 1 : 2;
  Q.posts = Array.from({ length: k }, () => rnd(7 * 60, 19 * 60)).sort((a, b) => a - b);
  if (Q.day < 0) Q.posts = [0];   // 剛開始：告示板上先有一張
  Q.day = S.day;
}
function questEvent(e) {
  if (e.kind === 'cubsGrown') { qLine('tim', ['昨天晚上，羊圈外面有年輕的角狼在繞……', '頭上的角才剛長出來。', '……還好只是看看就走了。']); questPost('wolves', 'tim'); }
  if (e.kind === 'cubsFine') qLine('tobias', ['那窩小狼……前幾天我在草原上看到牠們在追兔子。', '長得還不錯。', '……哼，沒什麼。']);
  if (e.kind === 'strangerThanks') qLine('martha', [`前幾天有個叫${e.name}的冒險者來過，說要把這個交給你。`, '「謝謝你的藥草，腿已經好了。」——是這麼說的。'], [['potion', 2]]);
  if (e.kind === 'strangerGone') qLine('martha', [`你認識一個叫${e.name}的冒險者嗎？`, `${e.he || '他'}在房間留了張紙條，說謝謝某個分${e.he || '他'}藥草的人……`, '人已經往北邊去了。']);
  if (e.kind === 'strangerRumor') qLine('martha', ['聽說前幾天，衛兵在草原上撿到一個受傷的冒險者。', '命是保住了，不過腿可能要好一陣子才能走。']);
}
function questPost(t, giver) {
  const Q = S.quests, Tp = QUESTS[t];
  if (Q.board.length >= Q_MAX_BOARD || Q.board.some(q => q.t === t) || Q.active.some(q => q.t === t)) return false;
  const gs = Tp.givers.filter(qHere).filter(g => !giver || g === giver);
  if (!gs.length) return false;
  const q = { id: ++Q.seq, t, giver: pick(gs), posted: S.day, expires: S.day + rnd(3, 5) };
  Tp.make(q); Q.board.push(q);
  return true;
}
let qLast = null, qRunning = false;
function questTick() {
  if (!S.party || !S.party.length) return;
  const Q = questState();
  if (Q.day !== S.day) questDay();
  while (Q.posts.length && S.minutes >= Q.posts[0]) { Q.posts.shift(); const ts = Object.keys(QUESTS).filter(t => !Q.board.some(q => q.t === t) && !Q.active.some(q => q.t === t)); if (ts.length) questPost(pick(ts)); }
  // 走路（採集用）
  const p = S.player, here = S.mapId;
  if (qLast && qLast.map === here) { const d = Math.hypot(p.x - qLast.x, p.y - qLast.y); if (d > 0 && d < 40) for (const q of Q.active) if (QUESTS[q.t].onWalk) QUESTS[q.t].onWalk(q, d); }
  qLast = { x: p.x, y: p.y, map: here };
  for (const q of Q.active) if (QUESTS[q.t].onTick) QUESTS[q.t].onTick(q);
  // 轉折的場景：安全的時候才演
  if (!qRunning && !S.busy && !S.dialog && !S.choice && !B.on && !S.fade) {
    const q = Q.active.find(q => q.scene);
    if (q) { const sc = q.scene; qRunning = true; S.keys.clear(); S.goto = null; QUESTS[q.t].scenes[sc](q).finally(() => { q.scene = null; qRunning = false; }); }
  }
}
function questKill(id) { if (!S.quests) return; for (const q of S.quests.active) if (QUESTS[q.t].onKill) QUESTS[q.t].onKill(q, id); }

// ---------- 告示板 ----------
async function questBoard() {
  const Q = questState(), m = marcoSchedule();
  const marco = m.here ? `「馬可商行　本次停留到 ${m.days} 天後，歡迎光臨！」` : `「馬可商行　大約 ${m.days} 天後回到艾爾菲村」`;
  while (true) {
    const opts = Q.board.map(q => ({ label: QUESTS[q.t].title(q), sub: `${QUESTS[q.t].kind}・${QNAME[q.giver]}` }));
    if (!opts.length) await say(null, ['告示板：', '（現在沒有委託。）', marco]);
    else {
      const i = await choose('告示板', [...opts, { label: '其他告示', sub: '' }, { label: '離開', sub: '' }]);
      if (i === opts.length) { await say(null, ['告示板：', marco]); continue; }
      if (i < 0 || i > opts.length) return;
      const q = Q.board[i], Tp = QUESTS[q.t];
      await say(null, [Tp.board(q)]);
      if (Q.active.length >= Q_MAX_ACTIVE) { await say(null, ['……手上的委託已經有 3 個了，先把那些做完吧。']); continue; }
      if (await choose(`${Tp.title(q)}（還會貼 ${Math.max(1, q.expires - S.day)} 天）`, ['撕下來（接受委託）', '放回去']) !== 0) continue;
      Q.board.splice(i, 1);
      q.due = S.day + Tp.days; q.step = 'brief';
      Q.active.push(q); sfx('ok');
      await say(null, [`接下了「${Tp.title(q)}」。`, `先去找${QNAME[q.giver]}問問詳情吧。（冒險手記的「任務」可以看）`]);
    }
    return;
  }
}

// ---------- 跟 NPC 說話時：先處理任務 ----------
const questWants = id => !!S.quests && (S.quests.active.some(q => q.step === 'brief' ? q.giver === id
  : QUESTS[q.t].to === id && !q.delivered ? true : q.giver === id && QUESTS[q.t].ready(q)) || !!(S.quests.lines[id] && S.quests.lines[id].length));
async function questTalk(n) {
  const Q = S.quests; if (!Q) return false;
  // 延遲後果、過期後的台詞（一次一段）
  const L = Q.lines[n.id];
  if (L && L.length) {
    const { lines, gift } = L.shift();
    await say(n.name, lines, n);
    if (gift) await questGive(gift, 0);
    return true;
  }
  for (const q of Q.active) {
    const Tp = QUESTS[q.t];
    if (q.step === 'brief' && q.giver === n.id) {
      await say(n.name, Tp.brief(q), n); q.step = 'do';
      if (Tp.onBrief) Tp.onBrief(q);
      return true;
    }
    if (Tp.to === n.id && q.step === 'do' && !q.delivered) { await Tp.deliver(q); return true; }
    if (q.giver === n.id && q.step === 'do' && Tp.ready(q)) {
      const r = Tp.report(q);
      await say(n.name, r.lines, n);
      await questGive(r.items, r.gold);
      Q.active.splice(Q.active.indexOf(q), 1);
      Q.log.unshift({ title: Tp.title(q), giver: q.giver, result: 'done', day: S.day });
      return true;
    }
  }
  return false;
}
async function questGive(items = [], gold = 0) {
  const got = [];
  if (gold) { S.gold += gold; got.push(`${gold} G`); sfx('coin'); }
  for (const [id, k] of items) { const left = addItem(makeStack(id, k)); if (k - left > 0) got.push(`${ITEMS[id].name} ×${k - left}`); }
  if (got.length) await say(null, [`得到了 ${got.join('、')}。`]);
}

// ---------- 頭上記號：該去找的人 ----------
function drawQuestMarks(skip) {
  if (!S.quests) return;
  const b = Math.sin(performance.now() / 260) * 1.5;
  for (const n of npcsHere()) {
    if (!n.visible || n === skip || !questWants(n.id)) continue;
    const x = Math.round(n.x), y = Math.round(n.y - 54 + b);
    ctx.fillStyle = '#1b1424'; ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 8, y); ctx.fill();
    ctx.fillStyle = '#ff9f3a'; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 7); ctx.lineTo(x - 6, y); ctx.fill();
    ctx.fillStyle = '#fff4d8'; ctx.fillRect(x - 1, y - 4, 2, 5); ctx.fillRect(x - 1, y + 2, 2, 2);
  }
}

// ---------- 冒險手記的「任務」分頁 ----------
function jTabQuest() {
  return {
    name: '任務', sub: '委託', line: '接下的委託。做完要回去找委託人本人交。',
    items: () => {
      const Q = questState();
      return [
        ...(typeof craftJournalItems === 'function' ? craftJournalItems() : []),
        ...Q.active.map(q => ({ label: QUESTS[q.t].title(q), right: q.step === 'brief' ? '去問詳情' : QUESTS[q.t].ready(q) ? '可以交了' : `剩 ${Math.max(0, q.due - S.day)} 天`, q })),
        ...Q.log.slice(0, 12).map(l => ({ label: `<span style="opacity:.6">${l.title}</span>`, right: l.result === 'done' ? '完成' : '錯過了', l })),
      ];
    },
    empty: '還沒有接任何委託。到廣場的告示板看看吧。',
    detail: it => {
      if (it.order) return craftJournalDetail(it);
      if (it.l) return `<span class="pw-d">委託人：${QNAME[it.l.giver]}</span><span class="pw-d">${it.l.result === 'done' ? '已經完成了。' : '沒能在期限內做完。'}</span>`;
      const q = it.q, Tp = QUESTS[q.t];
      const what = q.step === 'brief' ? `先去找${QNAME[q.giver]}問詳情。` : Tp.ready(q) ? `做好了，回去找${QNAME[q.giver]}。` : Tp.goal(q);
      return `<span class="pw-d">${Tp.kind}　委託人：${QNAME[q.giver]}</span><span class="pw-d pw-page">${pwEsc(Tp.board(q) || '').replace(/\n/g, '<br>')}</span><span class="pw-d">要做的事：${what}</span><span class="pw-d">期限：還有 ${Math.max(0, q.due - S.day)} 天</span>`;
    },
  };
}
