// ============================================================
// 信任度：隊友對艾倫的信任（只算隊伍裡的人，和村民的好感分開）
// 規則見 DESIGN.md「信任度」
// - 存在隊員身上（m.trust），離隊再回來也保留（S.left 會記住整個隊員）
// - 來源：一起打贏一場 +1（慢的人 +0.5）、倒下時被救起來 +2；不會下降
// - 輪到他下指令時先決定聽不聽：不聽 → 跳過選單，說一句話，照個性自己選招（只用技能欄裡帶的）
// - 危急時不保證聽話（使用者決定），但自己選招也不會亂來
// - 選招邏輯來自戰鬥模擬工具（tools/sim/harness.js 的自動下指令），再加一點個性
// ============================================================
const TRUST_STAGES = [['戒備', 0], ['配合', 10], ['信賴', 35], ['默契', 70]];
// 剛入隊的信任（看跟艾倫的關係）、升得快慢
const TRUST_START = { smith: 10, guard: 10 };
const TRUST_SLOW = { fei: 0.5, jack: 0.5 };
// 自己行動時說的話
const TRUST_LINES = {
  lia: ['「我自己判斷比較快。」', '「別擋路，看好了。」', '「……這種時候，該用魔法。」'],
  bro: ['「哈哈！交給我啦！」', '「先顧好大家再說！」', '「神會原諒我自作主張的！」'],
  fei: ['「我自己來喵！」', '「這種的，偷偷解決就好。」', '「不用你教啦～」'],
  smith: ['「小子，看我的！」', '「打鐵跟打架一樣，要看時機。」'],
  guard: ['「我照我的方式來。」', '「守住陣型！」'],
};

function trustOf(m) {
  if (m.trust == null) m.trust = TRUST_START[m.id] || 0;
  return m.trust;
}
function trustStage(m) {
  const t = trustOf(m); let k = 0;
  for (let i = 0; i < TRUST_STAGES.length; i++) if (t >= TRUST_STAGES[i][1]) k = i;
  return k;
}
const trustStageName = m => TRUST_STAGES[trustStage(m)][0];
// 加信任；升階段時回傳新階段的名字
function trustAdd(m, d) {
  if (!m || m.id === 'allen') return null;
  const before = trustStage(m);
  m.trust = trustOf(m) + d * (TRUST_SLOW[m.id] || 1);
  const after = trustStage(m);
  return after > before ? TRUST_STAGES[after][0] : null;
}
// 這回合不聽話的機率：戒備 50% → 配合 20% → 信賴 3% → 默契 0%
function disobeyChance(m) {
  if (m.id === 'allen') return 0;
  const t = trustOf(m);
  if (t < 10) return 0.5 - 0.03 * t;
  if (t < 35) return 0.2 - 0.17 * (t - 10) / 25;
  return Math.max(0, 0.03 * (1 - (t - 35) / 35));
}

// ---------- 照個性自己選招 ----------
function autoOrder(p) {
  const m = p.m, es = B.enemies.filter(e => e.alive && targetable(e)), go = (type, extra) => ({ actor: p, type, ...extra });
  if (!es.length) return go('guard');
  const S_ = id => ({ id, ...SKILLS[id] });
  const has = id => slotsOf(m).active.includes(id) && SKILLS[id] && m.mp >= skillMp(m, S_(id)) && !(((p.cdAt || {})[id] || 0) > B.turn)
    && !(id === 'sharpen' && p.sharpFree === B.turn) && !(hasSt(p, 'silence') && SKILLS[id].mp > 0);
  const skill = (id, target) => go('skill', { skill: S_(id), target });
  const top = es.reduce((a, e) => e.hp > a.hp ? e : a, es[0]), low = es.reduce((a, e) => e.hp < a.hp ? e : a, es[0]);
  if (m.id === 'bro') {   // 個性：先顧大家
    const alive = B.party.filter(q => q.alive), fallen = B.party.filter(q => !q.alive && !q.dead);
    const rvOk = 1 + pm(p, 'rescue', 'rvTimes') - (p.rescues || 0) > 0;
    if (has('rescue') && fallen.length && rvOk) return skill('rescue', fallen[0]);
    if (has('blessAll') && alive.filter(q => q.hp < q.maxhp * 0.7).length >= 2) return skill('blessAll', null);
    const hurt = alive.filter(q => q.hp < q.maxhp * 0.7).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp);
    if (hurt.length && has('cure')) return skill('cure', hurt[0]);
    if (has('holyShield') && es.length >= 2) { const t = alive.filter(q => !hasSt(q, 'holyShield')).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; if (t) return skill('holyShield', t); }
    const undead = es.find(e => e.def.undead || (e.st.elem || {}).light > 1);
    if (has('divinePunish') && (undead || top.hp > eff(p).matk * 2)) return skill('divinePunish', undead || top);
    if (has('holyLight')) return skill('holyLight', undead || top);
    return go('attack', { target: low });
  }
  if (m.id === 'fei') {   // 個性：先把快倒的收掉
    if (has('smokeBomb') && es.filter(e => !hasSt(e, 'blind') && !e.def.passive).length >= 3) return skill('smokeBomb', null);
    if (has('bladeDance') && es.length >= 2) return skill('bladeDance', null);
    if (has('backstab')) return skill('backstab', low);
    if (has('double')) return skill('double', low);
    if (has('deadly') && top.hp > eff(p).atk * 1.5) return skill('deadly', top);
    return go('attack', { target: low });
  }
  if (m.id === 'smith') {   // 個性：敲最大隻的
    const A = eff(p).atk, mates = B.party.filter(q => q.alive && q !== p).sort((a, b) => eff(b).atk - eff(a).atk);
    if (has('mightyHammer') && top.hp > A * 1.5) return skill('mightyHammer', top);
    if (has('shatter') && top.hp > A * 1.2 && stPow(top, 'defDown') < 0.3) return skill('shatter', top);
    if (has('forgeWeapon') && mates.length && !hasSt(mates[0], 'forged')) return skill('forgeWeapon', mates[0]);
    if (has('crushArmor') && top.hp > A * 1.5 && !hasSt(top, 'defDown')) return skill('crushArmor', top);
    if (has('smash')) return skill('smash', top);
    return go('attack', { target: top });
  }
  if (m.id === 'guard') {   // 個性：擋在前面
    const mates = B.party.filter(q => q.alive && q !== p).length;
    if (mates && has('immovable') && es.length >= 2 && !hasSt(p, 'immovable')) return skill('immovable', p);
    if (mates && has('spearWall') && es.length >= 2) return skill('spearWall', p);
    if (mates && has('guardAll') && !hasPassive(p, 'intercept') && es.length >= 2 && !hasSt(p, 'taunt')) return skill('guardAll', p);
    if (has('impale') && es.length >= 2) return skill('impale', es[0]);
    if (has('pierce') && top.hp > eff(p).atk) return skill('pierce', top);
    return go('attack', { target: low });
  }
  if (m.id === 'lia') {   // 個性：用魔法、打弱點
    const weakTo = el => es.find(e => (e.st.elem || {})[el] > 1);
    if (has('meteor') && es.length >= 3) return skill('meteor', low);
    if (has('thunder') && es.length >= 2) return skill('thunder', low);
    if (has('iceLance') && top.hp > eff(p).matk * 2) return skill('iceLance', weakTo('water') || top);
    if (has('fireball')) return skill('fireball', weakTo('fire') || top);
    { const np = es.filter(e => !hasSt(e, 'poison') && !((e.def.resist || {}).poison >= 1)); if (has('poisonMist') && np.length >= 2) return skill('poisonMist', low); }
    return go('attack', { target: low });
  }
  return go('attack', { target: low });
}

// 戰鬥裡輪到他下指令時呼叫：這回合不聽 → 回傳自己選的行動（已經說完台詞）；聽 → null
// 同一回合按「返回」重來，不會重新擲骰
async function trustTurn(p) {
  if (!p.m || p.m.id === 'allen') return null;
  if (p.trustTurn !== B.turn) { p.trustTurn = B.turn; p.selfAct = Math.random() < disobeyChance(p.m); p.selfOrder = null; }
  if (!p.selfAct) return null;
  if (p.selfOrder) return p.selfOrder;
  p.selfOrder = { ...autoOrder(p), auto: true };
  menu(null); B.active = p; renderParty();
  const lines = TRUST_LINES[p.m.id] || ['「我自己來。」'];
  msg(`${p.name}：${lines[Math.floor(Math.random() * lines.length)]}　（自己行動）`);
  await wait(1100);
  return p.selfOrder;
}
// 打贏一場：一起打的人 +1；升階段時回傳要顯示的字
function trustWin() {
  const ups = [];
  for (const p of B.party) { const up = trustAdd(p.m, 1); if (up) ups.push(`${p.name}對你的信任變成「${up}」了。`); }
  return ups;
}
