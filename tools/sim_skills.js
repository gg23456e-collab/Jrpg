// 技能盤模擬：用真正的戰鬥程式，自動下指令，比較不同點法
// 用法：先開 python3 -m http.server 8765，再 node tools/sim_skills.js [每格場數]
const { chromium } = require('playwright');
const N = +process.argv[2] || 30;
const PF = process.argv[3];   // 熟練度：不寫＝沒練；a＝全部練滿選左邊；b＝全部練滿選右邊
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  // 時間加速：setTimeout 不等、performance.now 跟著跳
  await p.addInitScript(() => {
    let fake = 0; const st = window.setTimeout.bind(window), real = performance.now.bind(performance);
    window.__fast = false;
    performance.now = () => window.__fast ? fake : real();
    window.setTimeout = (f, ms, ...a) => { if (window.__fast) { fake += ms || 0; return st(f, 0, ...a); } return st(f, ms, ...a); };
  });
  await p.goto('http://localhost:8765/?hour=10');
  await p.waitForSelector('#btn-start:not(.hidden)');
  await p.evaluate(() => { titleStart(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => S.choice.finish(1));
  await p.waitForTimeout(1500);
  for (let i = 0; i < 10; i++) if (await p.evaluate(() => !!S.dialog)) { await p.evaluate(() => advanceDialog()); await p.waitForTimeout(100); }

  const result = await p.evaluate(async ([N, PF]) => {
    window.__fast = true;
    window.waitConfirm = () => Promise.resolve();
    window.battleFinished = () => {};
    const ORDERS = {
      '只有中心': [],
      '攻擊→技巧': ['a', 't', 'd'],
      '防守→攻擊': ['d', 'a', 't'],
      '平均點': 'rr',
    };
    const build = (m, order) => {
      const pts = m.lv - 1; m.tree = []; m.slots = null; m.slotOff = [];
      if (order === 'rr') { for (let i = 1; m.tree.length < pts && i <= 9; i++) for (const d of ['a', 'd', 't']) if (m.tree.length < pts) m.tree.push(d + i); }
      else for (const d of order) for (let i = 1; i <= 9 && m.tree.length < pts; i++) m.tree.push(d + i);
      if (m.tree.length < pts) m.tree.push('core');
      m.prof = {}; if (PF) for (const id of Object.keys(PROF)) m.prof[id] = { n: 60, pick: [0, 0, 0].map(() => PF === 'a' ? 0 : 1) };
      // 技能欄：大技優先，再來強力斬（單人時不帶挑釁）
      const sk = learnedSkills(m), pref = ['steelBreak', 'galeCombo', 'ironWall', 'slash', 'provoke'];
      m.slots = { active: pref.filter(id => sk.includes(id)).slice(0, 3), passive: learnedPassives(m).slice(0, 1) };
      if (learnedPassives(m).includes('lastStand') && learnedPassives(m).includes('insight')) m.slots.passive = [order[0] === 't' ? 'insight' : 'lastStand'];
    };
    const alive = () => B.enemies.filter(e => e.alive && targetable(e));
    const S_ = id => ({ id, ...SKILLS[id] });
    window.chooseCommand = p => {
      const m = p.m, es0 = alive();
      if (!es0.length) return Promise.resolve({ actor: p, type: 'guard' });
      const es = es0, top = es.reduce((a, e) => e.hp > a.hp ? e : a, es[0]), low = es.reduce((a, e) => e.hp < a.hp ? e : a, es[0]);
      const has = id => slotsOf(m).active.includes(id) && m.mp >= skillMp(m, S_(id)) && !(((p.cdAt || {})[id] || 0) > B.turn);   // 冷卻中不能用
      if (m.id === 'allen') {
        if (has('ironWall') && es.length >= 2 && !hasSt(p, 'ironwall')) return Promise.resolve({ actor: p, type: 'skill', skill: S_('ironWall'), target: p });
        if (has('steelBreak') && top.hp > p.st.atk * 1.5) return Promise.resolve({ actor: p, type: 'skill', skill: S_('steelBreak'), target: top });
        if (has('galeCombo') && top.hp > p.st.atk) return Promise.resolve({ actor: p, type: 'skill', skill: S_('galeCombo'), target: top });
        if (has('slash') && low.hp > p.st.atk * 0.8) return Promise.resolve({ actor: p, type: 'skill', skill: S_('slash'), target: low });
        return Promise.resolve({ actor: p, type: 'attack', target: low });
      }
      if (m.id === 'bro') {
        const hurt = B.party.filter(q => q.alive && q.hp < q.maxhp * 0.5).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
        if (hurt && m.mp >= 4) return Promise.resolve({ actor: p, type: 'skill', skill: S_('cure'), target: hurt });
      }
      if (m.id === 'lia') {
        if (es.length >= 2 && m.mp >= 8) return Promise.resolve({ actor: p, type: 'skill', skill: S_('thunder'), target: low });
        if (m.mp >= 4) return Promise.resolve({ actor: p, type: 'skill', skill: S_('fireball'), target: top });
      }
      return Promise.resolve({ actor: p, type: 'attack', target: low });
    };
    // 真實的情況：怪物用那一區原本的等級；隊伍等級＝玩家大概會在那一區的等級
    const SCEN = [
      { name: 'Lv4 艾倫單人・草原（怪 Lv1～4）', lv: 4, map: 'field', party: ['allen'] },
      { name: 'Lv7 艾倫單人・遺跡上層（怪 Lv4～6）', lv: 7, map: 'ruin2', party: ['allen'] },
      { name: 'Lv7 三人・遺跡上層（怪 Lv4～6）', lv: 7, map: 'ruin2', party: ['allen', 'lia', 'bro'] },
      { name: 'Lv10 艾倫單人・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen'] },
      { name: 'Lv10 三人・遺跡深處（怪 Lv7～9）', lv: 10, map: 'ruin3', party: ['allen', 'lia', 'bro'] },
    ];
    const out = [];
    for (const sc of SCEN) {
      useMap(sc.map); window.__monLv = 0;
      const pool = SPAWNS[sc.map].all || SPAWNS[sc.map].day;
      for (const [bn, order] of Object.entries(ORDERS)) {
        // 連戰：一組 3 場，中間不休息（HP、MP 帶到下一場），3 場都贏才算過關
        let win = 0, turns = 0, fights = 0, hpLeft = 0, mpLeft = 0, other = {};
        for (let k = 0; k < N; k++) {
          S.party = sc.party.map(id => newHero(id, sc.lv));
          build(S.party[0], order);
          for (const m of S.party) { const st = heroStats(m); m.hp = st.hp; m.mp = st.mp; }
          let ok = true;
          for (let f = 0; f < 3 && ok; f++) {
            for (const m of S.party) if (m.hp <= 0) m.hp = 1;   // 倒下的人用 1 HP 站起來
            const sum = pool.reduce((s, x) => s + x[1], 0); let r = Math.random() * sum, form = pool[0][0];
            for (const [ff, w] of pool) if ((r -= w) <= 0) { form = ff; break; }
            let res = null; window.battleFinished = x => { res = x; };
            startBattle(partyForm(form));
            const t0 = Date.now();
            while (B.on && Date.now() - t0 < 20000) await new Promise(r => setTimeout(r, 0));
            if (B.on) { B.on = false; res = 'timeout'; }
            if (res !== 'win') { other[res] = (other[res] || 0) + 1; ok = false; }
            else { turns += B.turn; fights++; }
          }
          if (ok) { win++; hpLeft += S.party.reduce((s, m) => s + Math.max(0, m.hp) / heroStats(m).hp, 0) / S.party.length; mpLeft += S.party[0].mp / heroStats(S.party[0]).mp; }
        }
        out.push({ sc: sc.name, build: bn, win: Math.round(win / N * 100), turns: fights ? +(turns / fights).toFixed(1) : '-', hp: win ? Math.round(hpLeft / win * 100) : '-', mp: win ? Math.round(mpLeft / win * 100) : '-', other: JSON.stringify(other) });
      }
    }
    return out;
  }, [N, PF]);
  let last = '';
  for (const r of result) { if (r.sc !== last) { console.log('\n## ' + r.sc); console.log('點法\t三連戰過關\t每場回合\t剩HP\t艾倫剩MP\t失敗原因'); last = r.sc; } console.log(`${r.build}\t${r.win}%\t${r.turns}\t${r.hp}%\t${r.mp}%\t${r.other}`); }
  await b.close();
})();
