// 模擬用：遊戲載入後注入到頁面裡。負責「打一組」：建隊伍、抽怪、自動下指令、記錄數據
(() => {
  const SIM = window.__SIM;
  const H = window.SIMH = {};
  const S_ = id => ({ id, ...SKILLS[id] });
  // 種子：主種子 + 第幾段情境 + 第幾組 + 用途（1＝抽怪、2＝戰鬥）→ 一個獨立的數字
  const mix = (...xs) => { let h = 2166136261; for (const x of xs) { h ^= x >>> 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return h >>> 0; };

  // ---------- 音樂、音效：模擬不需要 ----------
  for (const f of ['startMusic', 'stopMusic', 'playJingle', 'stopJingle', 'sfx']) window[f] = () => Promise.resolve();
  window.waitConfirm = () => Promise.resolve();
  // 怪物求饒（放過牠／不理牠）：模擬一律「不理牠」繼續打（以前沒處理，碰到求饒就會一直等）
  const menu0 = window.menu;
  window.menu = (title, items, back, opt) => {
    if (title && /在求饒$/.test(title) && items) { H.begs = (H.begs || 0) + 1; Promise.resolve().then(() => items[1].pick()); return; }
    return menu0(title, items, back, opt);
  };

  // ---------- 點技能盤 ----------
  // tree：'rr'＝三條輪流點；[]＝只有中心；['w','p','c']＝照順序一條一條點滿；{nodes:[...]}＝直接指定格子
  const SLOT_PREF = { allen: ['steelBreak', 'galeCombo', 'ironWall', 'slash', 'provoke'], lia: ['iceLance', 'meteor', 'poisonMist', 'thunder', 'fireball'] };
  // 布羅：治療一定帶，其他照先點的路
  const BRO_PREF = { h: ['cure', 'blessAll', 'rescue', 'holyLight', 'divinePunish', 'holyShield'], j: ['cure', 'divinePunish', 'holyLight', 'blessAll', 'rescue', 'holyShield'], g: ['cure', 'holyShield', 'blessAll', 'holyLight', 'rescue', 'divinePunish'] };
  // 菲：照先點的路
  const FEI_PREF = { f: ['bladeDance', 'double', 'backstab', 'sand', 'deadly', 'smokeBomb'], v: ['deadly', 'backstab', 'double', 'bladeDance', 'sand', 'smokeBomb'], k: ['smokeBomb', 'sand', 'double', 'backstab', 'bladeDance', 'deadly'] };
  // 洛克：照先點的路
  const GUARD_PREF = { l: ['impale', 'pierce', 'guardAll', 'spearWall', 'immovable'], x: ['spearWall', 'pierce', 'impale', 'guardAll', 'immovable'], w: ['immovable', 'guardAll', 'pierce', 'impale', 'spearWall'] };
  // 葛倫：照先點的路
  const SMITH_PREF = { h: ['mightyHammer', 'smash', 'crushArmor', 'sharpen', 'shatter', 'forgeWeapon'], b: ['shatter', 'crushArmor', 'smash', 'mightyHammer', 'sharpen', 'forgeWeapon'], f: ['forgeWeapon', 'sharpen', 'smash', 'crushArmor', 'mightyHammer', 'shatter'] };
  function buildHero(h) {
    const m = newHero(h.id, h.lv); const tr = treeOf(m);
    m.tree = []; m.slots = null; m.slotOff = [];
    if (tr) { const order = h.tree ?? 'rr'; if (order.nodes) m.tree = [...order.nodes]; else autoTree(m, order); }
    // 熟練度：'none'／'a'（全部練滿選左邊）／'b'（選右邊）／{ 技能: { n, pick:[...] } }（只改這幾個，其他照 base）
    m.prof = {};
    const pf = h.prof || 'none', base = typeof pf === 'string' ? pf : (pf.base || 'none');
    if (base === 'a' || base === 'b') for (const id of Object.keys(PROF)) m.prof[id] = { n: 60, pick: [0, 0, 0].map(() => base === 'a' ? 0 : 1) };
    if (typeof pf === 'object') for (const id in pf) if (id !== 'base') m.prof[id] = { ...pf[id] };
    // 技能欄：有指定就用指定的，不然照偏好自動排
    if (tr) {
      const sk = learnedSkills(m), pas = learnedPassives(m);
      const first = Array.isArray(h.tree) && h.tree.length ? h.tree[0] : null;
      const pref = h.id === 'bro' ? BRO_PREF[first] || ['cure', 'blessAll', 'holyLight', 'rescue', 'divinePunish', 'holyShield'] : h.id === 'fei' ? FEI_PREF[first] || ['bladeDance', 'deadly', 'smokeBomb', 'backstab', 'sand', 'double'] : h.id === 'smith' ? SMITH_PREF[first] || ['mightyHammer', 'shatter', 'forgeWeapon', 'smash', 'crushArmor', 'sharpen'] : h.id === 'guard' ? GUARD_PREF[first] || ['impale', 'immovable', 'spearWall', 'pierce', 'guardAll'] : SLOT_PREF[h.id] || sk;
      const act = h.slots?.active || pref.filter(id => sk.includes(id)).slice(0, SLOT_MAX.active);
      let pv = h.slots?.passive;
      if (!pv) {
        if (h.id === 'lia') { const first = Array.isArray(h.tree) && h.tree.length ? h.tree[0] : 'p'; const want = first === 'c' ? 'exploit' : 'weakPoint'; pv = pas.includes(want) ? [want] : pas.slice(0, 1); }
        else if (h.id === 'allen') { const first = Array.isArray(h.tree) && h.tree.length ? h.tree[0] : 'a'; pv = pas.includes('lastStand') && pas.includes('insight') ? [first === 't' ? 'insight' : 'lastStand'] : pas.slice(0, 1); }
        else pv = pas.slice(0, SLOT_MAX.passive);
      }
      m.slots = { active: act, passive: pv };
      if (h.slots) m.slotOff = [...sk, ...pas].filter(id => !act.includes(id) && !pv.includes(id));   // 指定的技能欄：沒帶的不要自動補上
    }
    m.trust = h.trust ?? 100;   // 信任度：不寫就是完全聽話（舊的情境照舊比較）；寫 0 ＝剛入隊
    const st = heroStats(m); m.hp = st.hp; m.mp = st.mp;
    return m;
  }
  H.buildHero = buildHero;

  // ---------- 自動下指令 ----------
  let CTX = null;   // 這一組的設定和記錄
  const alive = () => B.enemies.filter(e => e.alive && targetable(e));
  window.chooseCommand = p => {
    const m = p.m, es = alive(), go = (type, extra) => Promise.resolve({ actor: p, type, ...extra });
    // 回合上限：木樁打到指定回合、一般戰鬥 60 回合還沒打完就算「超時」
    if (B.turn > CTX.turnCap) { if (!CTX.capped) { CTX.capped = true; CTX.capStats = snapshot(); } B.on = false; return go('guard'); }
    if (!es.length) return go('guard');
    const has = id => slotsOf(m).active.includes(id) && m.mp >= skillMp(m, S_(id)) && !(((p.cdAt || {})[id] || 0) > B.turn) && !(id === 'sharpen' && p.sharpFree === B.turn);   // MP 夠、不在冷卻
    const skill = (id, target) => go('skill', { skill: S_(id), target });
    const top = es.reduce((a, e) => e.hp > a.hp ? e : a, es[0]), low = es.reduce((a, e) => e.hp < a.hp ? e : a, es[0]);
    // 木樁模式：指定的人只用指定的招（不能用就普攻），其他人防禦
    if (CTX.dummy) {
      if (m.id !== CTX.dummy.hero) return go('guard');
      const id = CTX.dummy.skill;
      if (id && id !== 'attack') { if (has(id)) return skill(id, SKILLS[id].target === 'self' ? p : top); if (CTX.mpOutTurn == null && m.mp < skillMp(m, S_(id))) CTX.mpOutTurn = B.turn; }
      return go('attack', { target: top });
    }
    if (m.id === 'allen') {
      if (has('ironWall') && es.length >= 2 && !hasSt(p, 'ironwall')) return skill('ironWall', p);
      if (has('steelBreak') && top.hp > p.st.atk * 1.5) return skill('steelBreak', top);
      if (has('galeCombo') && top.hp > p.st.atk) return skill('galeCombo', top);
      if (has('slash') && low.hp > p.st.atk * 0.8) return skill('slash', low);
      return go('attack', { target: low });
    }
    if (m.id === 'bro') {
      const alive = B.party.filter(q => q.alive), fallen = B.party.filter(q => !q.alive && !q.dead);
      const rvOk = 1 + pm(p, 'rescue', 'rvTimes') - (p.rescues || 0) > 0;
      if (has('rescue') && fallen.length && rvOk) return skill('rescue', fallen[0]);
      const hurt = alive.filter(q => q.hp < q.maxhp * 0.5).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp);
      if (has('blessAll') && alive.filter(q => q.hp < q.maxhp * 0.6).length >= 2) return skill('blessAll', null);
      if (hurt.length && has('cure')) return skill('cure', hurt[0]);
      // 聰明 AI（row.ai = 'smart'）：攻擊招和聖盾只花「留 2 次治療」以外的 MP；聖盾只開給艾倫；怪物快打完就普攻省 MP
      if (CTX.ai === 'smart') {
        const keep = slotsOf(m).active.includes('cure') ? 2 * skillMp(m, S_('cure')) : 0;
        const spend = id => has(id) && m.mp - skillMp(m, S_(id)) >= keep;
        const esHp = es.reduce((s, e) => s + e.hp, 0), oneRound = alive.reduce((s, q) => s + Math.max(eff(q).atk, eff(q).matk), 0);
        if (esHp <= oneRound) return go('attack', { target: low });
        const allen = alive.find(q => q.m.id === 'allen' && !hasSt(q, 'holyShield'));
        if (allen && spend('holyShield')) return skill('holyShield', allen);
        const undead = es.find(e => e.def.undead || (e.st.elem || {}).light > 1);
        if (spend('divinePunish') && (undead || top.hp > eff(p).matk * 2)) return skill('divinePunish', undead || top);
        if (spend('holyLight')) return skill('holyLight', undead || top);
        return go('attack', { target: low });
      }
      if (has('holyShield') && es.length >= 2) { const tank = alive.filter(q => !hasSt(q, 'holyShield')).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; if (tank) return skill('holyShield', tank); }
      const undead = es.find(e => e.def.undead || (e.st.elem || {}).light > 1);
      if (has('divinePunish') && (undead || top.hp > eff(p).matk * 2)) return skill('divinePunish', undead || top);
      if (has('holyLight')) return skill('holyLight', undead || top);
    }
    if (m.id === 'fei') {
      const seeing = es.filter(e => !hasSt(e, 'blind') && !e.def.passive);
      if (has('smokeBomb') && seeing.length >= 3) return skill('smokeBomb', null);
      if (has('deadly') && top.hp > eff(p).atk * 1.5) return skill('deadly', top);
      if (has('bladeDance') && es.length >= 2) return skill('bladeDance', null);
      if (has('sand') && !hasSt(top, 'blind') && top.hp > eff(p).atk * 2.5) return skill('sand', top);
      if (has('backstab') && top.hp > eff(p).atk) return skill('backstab', top);
      if (has('double') && low.hp > eff(p).atk) return skill('double', low);
      return go('attack', { target: low });
    }
    if (m.id === 'smith') {
      const A = eff(p).atk, mates = B.party.filter(q => q.alive && q !== p).sort((a, b) => eff(b).atk - eff(a).atk);
      if (has('mightyHammer') && top.hp > A * 1.5) return skill('mightyHammer', top);
      if (has('shatter') && top.hp > A * 1.2 && stPow(top, 'defDown') < 0.3) return skill('shatter', top);
      if (has('forgeWeapon') && mates.length && !hasSt(mates[0], 'forged')) return skill('forgeWeapon', mates[0]);
      if (has('crushArmor') && top.hp > A * 1.5 && !hasSt(top, 'defDown')) return skill('crushArmor', top);
      if (has('sharpen') && mates.length && !hasSt(mates[0], 'dmgUp') && es.reduce((s, e) => s + e.hp, 0) > A * 2) return skill('sharpen', mates[0]);
      if (has('smash') && top.hp > A * 1.2) return skill('smash', top);
      return go('attack', { target: low });
    }
    if (m.id === 'guard') {
      const mates = B.party.filter(q => q.alive && q !== p).length;
      if (mates && has('immovable') && es.length >= 2 && !hasSt(p, 'immovable')) return skill('immovable', p);
      if (mates && has('spearWall') && es.length >= 2) return skill('spearWall', p);
      if (mates && has('guardAll') && !hasPassive(p, 'intercept') && es.length >= 2 && !hasSt(p, 'taunt')) return skill('guardAll', p);
      if (has('impale') && es.length >= 2) return skill('impale', es[0]);
      if (has('pierce') && top.hp > eff(p).atk) return skill('pierce', top);
      return go('attack', { target: low });
    }
    if (m.id === 'lia') {
      const weakTo = el => es.find(e => (e.st.elem || {})[el] > 1);
      if (has('meteor') && es.length >= 3) return skill('meteor', low);
      { const np = es.filter(e => !hasSt(e, 'poison') && !((e.def.resist || {}).poison >= 1)); if (has('poisonMist') && (np.length >= 2 || np.some(e => e.hp > eff(p).matk * 6))) return skill('poisonMist', low); }   // 很耐打的怪（頭目）也值得下毒
      if (has('iceLance') && top.hp > eff(p).matk * 2) return skill('iceLance', weakTo('water') || top);
      if (has('thunder') && es.length >= 2) return skill('thunder', low);
      if (has('fireball')) return skill('fireball', weakTo('fire') || top);
    }
    return go('attack', { target: low });
  };

  // ---------- 記錄：誰用哪一招打了多少 ----------
  let ACT = null;   // 正在進行的行動
  const doAction0 = doAction;
  window.doAction = doAction = async a => {
    const prev = ACT; ACT = a;
    if (CTX && a.actor.side === 'party' && (a.type === 'skill' || a.type === 'attack')) {
      const id = a.type === 'skill' ? a.skill.id : 'attack', k = a.actor.m.id + '|' + id, r = CTX.rec;
      r.uses[k] = (r.uses[k] || 0) + 1;
      if (a.type === 'skill') r.mp[k] = (r.mp[k] || 0) + skillMp(a.actor.m, a.skill);
    }
    const healer = CTX && a.actor.side === 'party' && a.type === 'skill' && (a.skill.type === 'heal' || a.skill.type === 'revive');
    const hp0 = healer ? B.party.reduce((x, q) => x + Math.max(0, q.hp), 0) : 0;
    try { return await doAction0(a); } finally {
      ACT = prev;
      if (healer && CTX) { const k = a.actor.m.id + '|' + a.skill.id, d = B.party.reduce((x, q) => x + Math.max(0, q.hp), 0) - hp0; CTX.rec.heal[k] = (CTX.rec.heal[k] || 0) + Math.max(0, d); }
    }
  };
  const keyOf = att => {
    if (!ACT || ACT.actor !== att) return att.m.id + '|' + (att.icNow || '反擊／其他');   // 迎擊、槍林的刺另外記
    return att.m.id + '|' + (ACT.type === 'skill' ? ACT.skill.id : ACT.type === 'slam' ? 'mightyHammer' : 'attack');
  };
  const addDmg = (k, d) => { const r = CTX.rec; r.dmg[k] = (r.dmg[k] || 0) + d; };
  const calc0 = calcDamage;
  window.calcDamage = calcDamage = (a, ...rest) => {
    const x = calc0(a, ...rest);
    if (CTX) {
      if (a.side === 'party' && a.m) addDmg(keyOf(a), x.dmg);
      const t = rest[0]; if (t && t.side === 'party' && t.m && a.side === 'enemy') { CTX.rec.taken[t.m.id] = (CTX.rec.taken[t.m.id] || 0) + 1; }   // 誰挨打（次數，不看傷害：減傷不影響）
      if (x.shieldHit) CTX.rec.absorb = (CTX.rec.absorb || 0) + x.shieldHit;
      CTX.trace.push(x.dmg);
    }
    return x;
  };
  // 中毒、灼燒：記住是誰、哪一招上的，發作時算到他頭上
  const apply0 = applyStatus;
  window.applyStatus = applyStatus = (u, spec, src, key) => {
    const r = apply0(u, spec, src, key);
    if (CTX && ACT && ACT.actor.side === 'party' && u.side === 'enemy' && (spec.type === 'poison' || spec.type === 'burn') && u.sts[spec.type]) u.sts[spec.type].__by = keyOf(ACT.actor);
    return r;
  };
  const end0 = endTurn;
  window.endTurn = endTurn = async u => {
    if (CTX && u.alive && u.side === 'enemy') {
      let left = u.hp;
      for (const t of ['poison', 'burn']) { const s = u.sts && u.sts[t]; if (s && s.__by && left > 0) { const d = Math.min(left, Math.max(1, Math.round(u.maxhp * s.pow))); addDmg(s.__by.replace(/\|.*/, '|' + (t === 'poison' ? '中毒（持續）' : '灼燒（持續）')), d); left -= d; } }
    }
    const hp0 = u.hp; await end0(u);
    if (CTX && u.hp !== hp0) CTX.trace.push(-(hp0 - u.hp));
  };
  // 戰鬥主迴圈還在不在跑（超過回合上限時，要等它自己停下來）
  const loop0 = battleLoop;
  window.battleLoop = battleLoop = async () => { H.loop = true; try { return await loop0(); } finally { H.loop = false; } };
  const ko0 = knockOut;
  window.knockOut = knockOut = async t => { if (CTX && t.side === 'party') CTX.rec.ko++; return ko0(t); };

  const snapshot = () => JSON.parse(JSON.stringify({ dmg: CTX.rec.dmg, uses: CTX.rec.uses, mp: CTX.rec.mp, turn: Math.min(B.turn, CTX.turnCap) }));

  // ---------- 木樁 ----------
  // 血量：真的血量放大 1000 倍（打不死），但「最大 HP」維持原本的，所以中毒、灼燒（照最大 HP 的 %）跟打真的怪一樣
  // 抗性：預設拿掉（不然像骷髏兵就不會中毒），要保留就寫 keepResist: true
  function makeDummy(like, keepResist) {
    const d = ENEMIES[like];
    ENEMIES.__dummy = { ...d, resist: keepResist ? d.resist : {}, hp: d.hp, passive: '（木樁一動也不動）', noPrefix: true, flee: 0, fleeLow: 0, stone: false, boss: false, shieldBoss: false, phase2At: 0, exp: 0, gold: 0 };
    MON_LV.__dummy = MON_LV[like] || 1;
  }

  // ---------- 一場戰鬥 ----------
  function fight(list, rngForm, rngBattle) {
    return new Promise(res => {
      window.battleFinished = r => res(r);
      SIM.rng = rngForm;
      startBattle(list);            // 建怪物（等級、前綴）都用「抽怪」那條亂數
      SIM.rng = rngBattle;          // 之後的戰鬥用「戰鬥」那條
      CTX.onCap = res;
    });
  }
  // 等戰鬥結束（超過回合上限時，chooseCommand 會把 B.on 關掉，這裡收尾）
  async function runFight(list, rngForm, rngBattle) {
    const p = fight(list, rngForm, rngBattle);
    while (true) {
      const r = await Promise.race([p, SIM.realWait(20).then(() => null)]);
      if (r) return r;
      if (CTX.capped && !B.on && !H.loop) { await SIM.drain(); return 'timeout'; }
    }
  }

  // ---------- 一組（連戰） ----------
  // t = { seed, sec, k, sc（情境）, row（點法／變化）, mode: 'virt'|'real' }
  H.mpRegen0 = window.MP_REGEN_WIN;
  H.runGroup = async t => {
    SIM.mode = t.mode; SIM.noRaf = true;
    if (t.mode === 'virt') { SIM.q.length = 0; SIM.now = 0; }
    Object.assign(S, JSON.parse(H.base));   // 每組都從同樣的存檔狀態開始
    const sc = t.sc, row = t.row;
    useMap(sc.map || 'ruin3'); window.__monLv = sc.monLv || 0;
    const heroes = sc.party.map(h => ({ ...(typeof h === 'string' ? { id: h } : h) })).map(h => ({ lv: sc.lv, ...h, ...((row.heroes || {})[h.id] || {}) }));
    S.party = heroes.map(buildHero);
    const rngForm = SIM.makeRng(mix(t.seed, t.sec, t.k, 1)), rngBattle = SIM.makeRng(mix(t.seed, t.sec, t.k, 2));
    CTX = { rec: { dmg: {}, uses: {}, mp: {}, heal: {}, taken: {}, absorb: 0, ko: 0 }, trace: [], turnCap: sc.dummy ? (sc.turns || 10) : 60, capped: false, dummy: null, ai: row.ai || sc.ai || 'basic' };
    window.MP_REGEN_WIN = row.mpRegen ?? sc.mpRegen ?? H.mpRegen0;   // 打贏回 MP 的比例（情境可以換）
    const out = { fights: [], ok: true };
    if (sc.dummy) {
      CTX.dummy = { hero: row.hero || heroes[0].id, skill: row.skill };
      makeDummy(sc.dummy.like || 'skeleton', sc.dummy.keepResist); window.__monLv = sc.dummy.lv || sc.lv;
      const st0 = startBattle;
      window.startBattle = startBattle = (...a) => { st0(...a); for (const e of B.enemies) e.hp = e.maxhp * 1000; };
      let r; try { r = await runFight(Array(sc.dummy.n || 1).fill('__dummy'), rngForm, rngBattle); } finally { window.startBattle = startBattle = st0; }
      const cs = CTX.capStats || snapshot();
      out.dummy = { ...cs, mpOutTurn: CTX.mpOutTurn ?? null, result: r };
    } else {
      const sp = SPAWNS[sc.map], pool = sp[sc.period] || sp.all || sp.day;
      for (let f = 0; f < (sc.fights || 3) && out.ok; f++) {
        for (const m of S.party) if (m.hp <= 0) m.hp = 1;   // 倒下的人用 1 HP 站起來
        SIM.rng = rngForm;
        let list;
        if (sc.lastFoes && f === (sc.fights || 3) - 1) list = sc.lastFoes;   // 最後一場固定（例：一路打上去，最後打頭目）
        else if (sc.foes) list = Array.isArray(sc.foes[0]) ? sc.foes[f % sc.foes.length] : sc.foes;
        else { const sum = pool.reduce((s, x) => s + x[1], 0); let r = Math.random() * sum, form = pool[0][0]; for (const [ff, w] of pool) if ((r -= w) <= 0) { form = ff; break; } list = partyForm(form); }
        CTX.trace = []; CTX.capped = false;
        const res = await runFight(list, rngForm, rngBattle);
        await SIM.drain();
        out.fights.push({ res, turns: B.turn, foes: list.join(','), hp: S.party.map(m => m.hp), trace: t.trace ? CTX.trace.join(',') : undefined });
        if (res !== 'win') out.ok = false;
      }
      const ok = out.ok;
      out.hp = ok ? S.party.reduce((s, m) => s + Math.max(0, m.hp) / heroStats(m).hp, 0) / S.party.length : null;
      out.minHp = ok ? Math.min(...S.party.map(m => Math.max(0, m.hp) / heroStats(m).hp)) : null;
      const fm = S.party.find(m => m.id === sc.focus) || S.party[0];
      out.mp = ok ? fm.mp / Math.max(1, heroStats(fm).mp) : null;
      out.rec = CTX.rec;
    }
    SIM.rng = null; CTX = null;
    return out;
  };

  // 開始前的存檔狀態（每組都還原成這樣）
  H.base = JSON.stringify({ bag: S.bag, gold: S.gold, flags: S.flags, minutes: S.minutes, day: S.day });
})();
