// ============================================================
// 冒險手記（地圖上的主選單）：背包／裝備／隊伍／筆記／系統，都在同一個羊皮紙視窗
// ============================================================
const EQ_SLOTS = ['weapon', 'offhand', 'head', 'body', 'legs', 'ring1', 'ring2', 'neck', 'charm'];
// 角色卡上裝備格的排法：照小鍵盤 7 8 9／4 5 6／1 2 3
const EQ_GRID = ['weapon', 'head', 'offhand', 'ring1', 'body', 'ring2', 'neck', 'legs', 'charm'];
// 空格子的淡色剪影（assets/ui/slots.png 的第幾格；還沒畫好之前不顯示）
const SLOT_GHOST = { weapon: 0, offhand: 1, head: 2, body: 3, legs: 4, ring1: 5, ring2: 5, neck: 6, charm: 7 };
const twoHanded = m => m.eq && m.eq.weapon && ITEMS[m.eq.weapon.id].twoHand;
const heroName = m => HEROES[m.id].name;
const hpLine = m => { const st = heroStats(m); return `HP ${m.hp}/${st.hp}　MP ${m.mp}/${st.mp}`; };
// 隊友的小按鈕（選誰用、選誰換裝）
const pickParty = (W, f) => `<div class="pw-picks">${S.party.map((m, i) => `<button class="pw-chip${W.pick === i ? ' on' : ''}" data-pick="${i}">${heroName(m)}${f ? `　<small>${f(m)}</small>` : ''}</button>`).join('')}</div>`;

async function fieldMenu(opt = {}) {
  if (S.choice || S.busy || S.dialog || B.on) return;
  sfx('ok');
  PUI.mode = opt.skill ? 'skill' : null; PUI.slot = null; PUI.hover = null;
  const tabs = [jTabBag(), jTabParty(), jTabQuest(), jTabPeople(), jTabBook()];
  // 葛倫學了「野外修理／野外分解」：手記裡多出修理、分解分頁（巧手修復、多拆一點在這裡才有效）
  if (hasCraft('fieldRepair')) tabs.push({ ...tabRepair(null, null, true), sub: '葛倫動手', line: '「拿來吧，工具都帶著。」' });
  if (hasCraft('fieldSalvage')) tabs.push({ ...tabSalvage(null, null, true), sub: '葛倫動手' });
  tabs.push(jTabSystem());
  await npcWindow({ title: '冒險手記', npc: null, accent: S.map && S.map.dungeon ? 'dungeon' : 'journal', start: opt.skill ? 1 : Math.min(S.menuTab || 0, tabs.length - 1), onTab: t => S.menuTab = t,
    money: () => `你的錢 <b>${S.gold}</b> G<br><small>背包 ${usedSlots()}/${bagCap()}</small>`, tabs });
}

function jTabBag() {
  return {
    name: '背包', sub: '道具・素材', line: '點兩下可以直接使用。上鎖的東西不會被賣掉或丟掉。',
    chips: BAG_TABS,
    extra: () => ({ label: `排序：${S.sortQ ? '品質' : '種類'}`, run: () => { S.sortQ = !S.sortQ; } }),
    items: c => sortBag(S.bag.filter(s => bagTabOf(s) === c)).map(s => ({ label: pwLabel(s), right: typeOf(s) === 'equip' && hasDur(s) ? durRight(s) : '×' + s.n, s })),
    empty: '這一類沒有東西。',
    detail: (it, W) => {
      const d = ITEMS[it.s.id];
      if (W.pick == null) {   // 預設：用道具給最需要的人（HP 比例最低、還站著的），裝備給艾倫
        let best = 0, bv = 9;
        S.party.forEach((m, i) => { const r = m.hp / heroStats(m).hp; if (m.hp > 0 && r < bv) { bv = r; best = i; } });
        W.pick = d.type === 'equip' ? 0 : best;
      }
      let h = pwDetail(it.s);
      if (d.type === 'use' || (d.type === 'scroll' && d.kind === 'heal')) h += `<span class="pw-d">給誰用？</span>${pickParty(W, hpLine)}`;
      else if (d.type === 'equip') h += `<span class="pw-d">誰要裝備？</span>${pickParty(W, m => `Lv${m.lv}`)}`;
      return h;
    },
    action: (it, W) => {
      const s = it.s, d = ITEMS[s.id], m = W.pick != null ? S.party[W.pick] : null;
      const alt = d.type === 'key' ? [] : [
        { label: s.lock ? '解鎖' : '上鎖', run: () => { s.lock = !s.lock; sfx('ok'); } },
        { label: '丟掉', ask: true, why: s.lock ? '上鎖了' : null, confirm: () => `丟掉 ${itemName(s)}？`, run: q => { removeFrom(s, q); sfx('back'); W.say(`丟掉了 ${itemName(s)} ×${q}。`); } },
      ];
      const base = { qty: s.n, alt, why: null };
      if (d.type === 'use' || (d.type === 'scroll' && d.kind === 'heal')) return { ...base, label: '使用', why: m ? null : '先選要給誰用', total: () => '', run: async () => {
        const st = heroStats(m), wasPoison = !!m.poison, r = useItemOn(s, S.party[0], m); removeFrom(s, 1); sfx('heal');
        const cured = wasPoison && !m.poison;
        W.say(`${heroName(m)}${r.hp ? `回復了 ${r.hp} HP` : ''}${r.hp && r.mp ? '、' : ''}${r.mp ? `回復了 ${r.mp} MP` : ''}${cured ? `${r.hp || r.mp ? '，' : ''}毒解掉了` : ''}${!r.hp && !r.mp && !cured ? '……好像沒什麼效果' : ''}。（HP ${m.hp}/${st.hp}）`);
      } };
      if (d.type === 'equip') return { ...base, label: '裝備', why: m ? null : '先選誰要裝備', total: () => '', run: async () => { if (!equipTo(m, slotFor(m, d), s)) return W.say('背包滿了，沒辦法換。'); sfx('equip'); W.say(`${heroName(m)}裝備了${itemName(s)}。`); } };
      return { ...base, label: null, total: () => '' };
    },
  };
}

// 隊伍頁的狀態：mode＝null（角色卡）／'eq'（換裝）／'skill'（技能盤）
const PUI = { mode: null, slot: null, hover: null };
const PARTY_LINE = '點裝備格可以直接換裝；下面可以換帶上場的技能；有技能盤的角色可以按「技能盤」。';
const needDot = m => !!treeOf(m) && (skillPoints(m) > 0 || profPendingList(m).length > 0);   // 技能點沒用完、熟練度還沒選   // 還有技能點沒用：小紅點
// 裝備紅點：格子空著、而且背包裡有這個位置能裝的東西（設定可以關）
const eqDot = (m, k) => OPT.eqHint && !(m.eq || {})[k] && !(k === 'offhand' && twoHanded(m)) && S.bag.some(s => typeOf(s) === 'equip' && ITEMS[s.id].slot === kindOfSlot(k));
const heroDot = m => needDot(m) || EQ_GRID.some(k => eqDot(m, k));
const eqCands = (m, slot) => sortBag(S.bag.filter(s => typeOf(s) === 'equip' && ITEMS[s.id].slot === kindOfSlot(slot)));
// 換上之後會怎樣（不真的換）
function previewEquip(m, slot, s) {
  const eq = { ...m.eq, [slot]: s };
  if (ITEMS[s.id].twoHand) eq.offhand = null;
  if (slot === 'offhand' && twoHanded(m)) eq.weapon = null;
  return { ...m, eq };
}
function eqPanel(m, slot, cands) {
  const cur = m.eq[slot];
  return `<div class="cs-box cs-eqp"><h4>換${SLOTS[slot]} <button class="cs-back" data-eqback="1">← 返回</button></h4>
    <div class="cs-cur"><small>現在：</small>${cur ? pwLabel(cur) : `<span class="cs-note">${slot === 'offhand' && twoHanded(m) ? '拿著雙手武器' : '沒有裝備'}</span>`}${cur ? ' <button class="cs-un" data-unequip="1">卸下</button>' : ''}</div>
    ${cands.length ? `<div class="cs-cands">${cands.map((s, i) => `<button class="cs-cand${PUI.hover === i ? ' on' : ''}" data-cand="${i}"><span class="pw-l">${pwLabel(s)}</span><span class="pw-r">${equipCompareSlot(m, slot, s) || '<span class="eq">一樣</span>'}</span></button>`).join('')}</div>`
      : '<p class="cs-note">背包裡沒有這個位置的裝備。</p>'}</div>`;
}
function jTabParty() {
  return {
    name: '隊伍', sub: '角色', line: PARTY_LINE,
    get chips() { return S.party.map(m => heroName(m) + (heroDot(m) ? '<i class="pw-dot"></i>' : '')); },
    dot: () => S.party.some(heroDot),
    leave: async W => PUI.mode === 'skill' ? skillLeave(W) : true,
    // 快捷鍵：技能盤上按 C ＝確定學習
    hotkey: (key, W) => { if (key !== 'c' || PUI.mode !== 'skill') return; const b = $('pw-sheet').querySelector('[data-skok]'); if (b && !b.disabled) b.click(); else { sfx('back'); W.say('還沒有預定的格子。先選格子按 Enter 預定，再按 C 確定學習。'); } },
    hotkeyHint: () => PUI.mode === 'skill' ? '<span class="sc"><kbd>C</kbd>確定學習</span>' : '',
    // Esc：技能盤／換裝 → 回到角色卡
    back: async W => {
      if (SSUI.pick) { SSUI.pick = null; sfx('back'); W.refresh(); return true; }
      if (!PUI.mode) return false;
      if (PUI.mode === 'skill' && !(await skillLeave(W))) return true;
      PUI.mode = null; PUI.hover = null; sfx('back'); W.say(PARTY_LINE); W.refresh(); return true;
    },
    sheet: (c, W) => {
      const m = S.party[c] || S.party[0], d = HEROES[m.id]; m.eq = m.eq || {};
      if (PUI.mode === 'skill' && treeOf(m)) return skillBoard.sheet(m, `<button class="cs-back" data-psback="1">← 回到${d.name}的角色卡</button>`);
      const cands = PUI.mode === 'eq' ? eqCands(m, PUI.slot) : [];
      const pv = PUI.mode === 'eq' && PUI.hover != null && cands[PUI.hover] ? previewEquip(m, PUI.slot, cands[PUI.hover]) : null;
      const st0 = heroStats(m), st = pv ? heroStats(pv) : st0;
      // 預覽：數值後面標 ↑↓
      const dv = (k, f = v => v) => { if (!pv) return ''; const a = st0[k], b = st[k]; if (Math.abs(a - b) < 1e-9) return ''; return ` <i class="cs-dv ${b > a ? 'up' : 'down'}">${b > a ? '▲' : '▼'}${f(Math.abs(b - a))}</i>`; };
      const bar = (v, max, cls) => `<span class="cs-bar ${cls}"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i></span>`;
      const scale = 10 + m.lv * 4;   // 數值條的滿格（看等級）
      const stats = [['物攻', st.atk, 'atk'], ['魔攻', st.matk, 'matk'], ['物防', st.def, 'def'], ['魔防', st.mdef, 'mdef'], ['速度', st.spd, 'spd']];
      const tags = [];
      if (m.hp <= 0) tags.push('<span class="cs-tag bad">瀕死</span>');
      if (m.poison) tags.push(`<span class="cs-tag bad">中毒　約 ${Math.ceil(m.poison.min)} 分</span>`);
      if (!tags.length) tags.push('<span class="cs-tag ok">健康</span>');
      const scars = `<span class="cs-scars" title="傷痕">${[0, 1, 2].map(i => `<i class="${i < (m.scars || 0) ? 'on' : ''}"></i>`).join('')}</span>`;
      const eq = EQ_GRID.map((k, i) => { const e = m.eq[k];
        const nm = e ? pwLabel(e).replace(/<i class="ico[^>]*><\/i>/, '') : k === 'offhand' && twoHanded(m) ? '雙手武器' : '';
        return `<button class="cs-slot${e ? '' : ' empty'}${PUI.mode === 'eq' && PUI.slot === k ? ' on' : ''}" data-eqslot="${k}" title="${SLOTS[k]}${e ? '：' + itemName(e) : ''}"><small>${SLOTS[k]}</small>${e ? iconHtml(e) : `<i class="cs-ghost" style="--i:${SLOT_GHOST[k]}"></i>`}<span>${nm}</span>${e && hasDur(e) ? durBar(e) : ''}${eqDot(m, k) ? '<i class="pw-dot cs-eqdot" title="背包裡有可以裝的"></i>' : ''}</button>`; }).join('');
      const sk = slotsOf(m).active.filter(id => SKILLS[id]).map(id => { const k = { id, ...SKILLS[id] }; return `<div class="cs-skill"><b>${k.name}</b><small>MP ${skillMp(m, k)}　${skillCdText(k)}${PROF[id] ? `　熟練 Lv${profLv(m, id)}${profPending(m, id) ? '<i class="pw-dot"></i>' : ''}` : ''}</small><span>${k.desc}</span></div>`; }).join('');
      const rep = m.id === 'allen' && S.rep && (S.rep.mercy || S.rep.ruthless) ? `<div class="cs-box"><h4>名聲</h4><div class="cs-kv"><span>放過求饒的怪物</span><b>${S.rep.mercy || 0} 次</b><span>打倒求饒的怪物</span><b>${S.rep.ruthless || 0} 次</b></div></div>` : '';
      return `<div class="cs">
        <div class="cs-id">
          <canvas class="cs-face" width="128" height="128"></canvas>
          <b class="cs-name">${d.name}</b>
          <span class="cs-sub">${d.race || ''}<br>${d.job}</span>
          <span class="cs-lv">Lv ${m.lv}</span>
          ${m.id !== 'allen' ? `<span class="cs-trust" title="信任度：越高越聽指揮">信任：<b>${trustStageName(m)}</b></span>` : ''}
          ${treeOf(m) ? `<button class="cs-skbtn" data-skopen="1">技能盤${needDot(m) ? '<i class="pw-dot"></i>' : ''}</button>` : ''}
          <span class="cs-exp">${bar(m.exp, expToNext(m.lv), 'exp')}<small>經驗 ${m.exp} / ${expToNext(m.lv)}（還差 ${expToNext(m.lv) - m.exp} 升級）</small></span>
          ${d.talent ? `<div class="cs-talent"><b>天賦：${TALENTS[d.talent].name}</b><small>${TALENTS[d.talent].desc}</small></div>` : ''}
        </div>
        <div class="cs-mid">
          <div class="cs-box"><div class="cs-hp"><span>HP</span>${bar(m.hp, st.hp, 'hp')}<b>${m.hp} / ${st.hp}${dv('hp')}</b></div><div class="cs-hp"><span>MP</span>${bar(m.mp, st.mp, 'mp')}<b>${m.mp} / ${st.mp}${dv('mp')}</b></div>
            <div class="cs-tags">${tags.join('')}<span class="cs-scarl">傷痕</span>${scars}</div></div>
          <div class="cs-box"><h4>能力</h4>${stats.map(([n, v, k]) => `<div class="cs-st"><span>${n}</span>${bar(v, scale, 'st ' + k)}<b>${v}${dv(k)}</b></div>`).join('')}
            <div class="cs-st"><span>爆擊率</span>${bar(st.crit, 0.4, 'st crit')}<b>${Math.round(st.crit * 100)}%${dv('crit', v => Math.round(v * 100) + '%')}</b></div>
            <div class="cs-st"><span>爆擊傷害</span>${bar(st.critDmg - 1, 1.5, 'st crit')}<b>${Math.round(st.critDmg * 100)}%${dv('critDmg', v => Math.round(v * 100) + '%')}</b></div>
            <div class="cs-st"><span>魔法親和</span>${bar(st.aff, 100, 'st aff')}<b>${affName(st.aff)}</b></div><small class="cs-note">魔法威力 ×${st.affMul.toFixed(2)}</small></div>
        </div>
        <div class="cs-right">${PUI.mode === 'eq' ? eqPanel(m, PUI.slot, cands) : `
          <div class="cs-box"><h4>裝備 <small class="cs-note">點格子換裝</small></h4><div class="cs-eq">${eq}</div></div>
          <div class="cs-box cs-sk"><h4>技能${treeOf(m) ? ' <small class="cs-note">帶上場的技能</small>' : ''}</h4>${treeOf(m) ? slotUI(m) : sk || '<small class="cs-note">還沒有技能</small>'}</div>
          ${rep}`}
        </div>
      </div>`;
    },
    // 頭像：之後換成 GPT 畫的半身像；現在先用戰鬥圖的待機姿勢
    after: (c, W) => {
      const m = S.party[c] || S.party[0], box = $('pw-sheet');
      const on = (sel, f) => box.querySelectorAll(sel).forEach(b => b.onclick = e => { e.stopPropagation(); f(b); });
      if (PUI.mode === 'skill' && treeOf(m)) {
        skillBoard.after(m, W);
        on('[data-psback]', async () => { if (!(await skillLeave(W))) return; PUI.mode = null; sfx('back'); W.say(PARTY_LINE); W.refresh(); });
        return;
      }
      if (PUI.mode !== 'eq') slotBind(m, W, box);
      on('[data-skopen]', () => { PUI.mode = 'skill'; SKUI.sel = (treeOf(m).center || ['attack'])[0]; sfx('ok'); W.say(SKILL_LINE); W.refresh(); });
      on('[data-eqslot]', b => { PUI.mode = 'eq'; PUI.slot = b.dataset.eqslot; PUI.hover = null; sfx('cursor'); W.say(`選一件${SLOTS[PUI.slot]}換上，或按「卸下」。`); W.refresh(); });
      on('[data-eqback]', () => { PUI.mode = null; PUI.hover = null; sfx('back'); W.say(PARTY_LINE); W.refresh(); });
      on('[data-unequip]', () => { if (!equipTo(m, PUI.slot, null)) W.say('背包滿了，沒辦法卸下。'); else { sfx('equip'); W.say('卸下了。'); } PUI.hover = null; W.refresh(); });
      const cands = PUI.mode === 'eq' ? eqCands(m, PUI.slot) : [];
      on('[data-cand]', b => {
        const s2 = cands[+b.dataset.cand]; if (!s2) return;
        const tw = (ITEMS[s2.id].twoHand && m.eq.offhand) || (PUI.slot === 'offhand' && twoHanded(m));
        if (!equipTo(m, PUI.slot, s2)) return W.say('背包滿了，沒辦法換。');
        sfx('equip'); PUI.hover = null; W.say(`${heroName(m)}換上了${itemName(s2)}。${tw ? '（雙手武器和副手不能同時拿，換下來的放回背包了）' : ''}`); W.refresh();
      });
      // 滑鼠移到裝備上：左邊的數值先預覽
      box.querySelectorAll('[data-cand]').forEach(b => { b.onmouseenter = () => { const i = +b.dataset.cand; if (PUI.hover !== i) { PUI.hover = i; W.refresh(); } }; });
      const list = box.querySelector('.cs-cands'); if (list) list.onmouseleave = () => { if (PUI.hover != null) { PUI.hover = null; W.refresh(); } };
      const cv = box.querySelector('.cs-face'); if (!cv) return;
      const g = cv.getContext('2d'), img = IMG[HEROES[m.id].sheet]; g.imageSmoothingEnabled = false; g.clearRect(0, 0, 128, 128);
      if (IMG['por_' + m.id]) g.drawImage(IMG['por_' + m.id], 0, 0, 64, 64, 0, 0, 128, 128);
      else if (img) { g.save(); g.translate(128, 0); g.scale(-1, 1); g.drawImage(img, 0, 0, 64, 64, 0, 4, 128, 128); g.restore(); }
    },
  };
}

function jTabBook() {
  return {
    name: '筆記', sub: '怪物', line: '艾倫的筆記本。同一種怪打倒 8 次，就能看清楚牠的能力。',
    items: () => Object.keys(ENEMIES).filter(id => S.book && S.book[id]).map(id => ({ label: ENEMIES[id].name + (S.book[id].lore ? ' <span class="pw-own">📖</span>' : ''), right: `打倒 ${S.book[id].kills}`, id })),
    empty: '還沒有遇過怪物。',
    detail: it => bookPages(it.id).map(p => `<span class="pw-d pw-page">${pwEsc(p).replace(/\n/g, '<br>')}</span>`).join(''),
  };
}

function jTabSystem() {
  return {
    name: '系統', sub: '設定', line: '遊戲的設定。存檔請到教會。',
    items: () => [
      { label: '音樂音量', k: 'vm', slider: { get: () => VOL.music, set: v => setVolume('music', v) } },
      { label: '音效音量', k: 'vs', slider: { get: () => VOL.sfx, set: v => setVolume('sfx', v), test: () => sfx('cursor') } },
      { label: '聲音', right: AUDIO.on ? '開' : '關', k: 'sound' },
      { label: '裝備提醒（紅點）', right: OPT.eqHint ? '開' : '關', k: 'eqhint' },
      { label: '技能盤教學', right: S.flags.skTut ? '看過了' : '下次打開會出現', k: 'sktut' },
      { label: '操作說明', right: '', k: 'help' }],
    detail: it => it.slider ? `<span class="pw-d">拖動拉桿，或按 ←→ 調整（每次 5%）。</span>`
      : it.k === 'sound' ? '<span class="pw-d">一次關掉全部聲音。也可以用右上角的 ♪ 按鈕切換。</span>'
      : it.k === 'eqhint' ? '<span class="pw-d">裝備格空著、背包裡又有可以裝的東西時，在格子、角色名、隊伍分頁和地圖的選單按鈕上亮紅點。</span>'
      : it.k === 'sktut' ? '<span class="pw-d">第一次打開技能盤時的說明（技能點從哪來、怎麼點、怎麼確定學習）。</span>'
      : '<div class="pw-cmp"><span>移動</span><span>方向鍵／WASD；滑鼠點地圖（點人或東西會走過去並調查）；手機拖曳左半邊</span><span>調查・對話</span><span>空白鍵／Enter；手機按 A</span><span>冒險手記</span><span>M／Esc；手機按「選單」</span><span>選單裡</span><span>←→ 換分頁、↑↓ 選擇（可以按住）、Enter 確定、Esc 返回</span></div>',
    action: it => it.k === 'sound' ? { label: AUDIO.on ? '關掉' : '打開', total: () => '', run: () => $('btn-sound').onclick() }
      : it.k === 'eqhint' ? { label: OPT.eqHint ? '關掉' : '打開', total: () => '', run: () => { setOpt('eqHint', !OPT.eqHint); sfx('ok'); } }
      : it.k === 'sktut' ? { label: '再看一次', why: S.flags.skTut ? null : '下次打開技能盤就會出現', total: () => '', run: () => { S.flags.skTut = false; sfx('ok'); } } : null,
  };
}

// ---------- 隊伍頁（角色卡）的方向鍵：固定走法 ----------
// 分頁按 ↓＝主手；裝備九宮格照小鍵盤一格一格走、到邊停住；最左一欄按 ←＝技能盤；技能盤按 →＝主手、↑＝角色切換；最上一排按 ↑＝分頁
(window.KN_RULES = window.KN_RULES || []).push((cur, dx, dy, box) => {
  const grid = box.querySelector('.cs-eq'); if (!grid) return;
  const slot = k => grid.querySelector(`[data-eqslot="${k}"]`), sk = box.querySelector('[data-skopen]');
  const tab = box.querySelector('.pw-tab.on'), chip = box.querySelector('.pw-sheet-chips .pw-chip.on') || box.querySelector('.pw-chip.on');
  const below = box.querySelector('.cs-sk [data-sslot], .cs-sk [data-spick]');   // 角色卡的技能欄
  if (cur.dataset.tab != null) return dy > 0 ? slot('weapon') : undefined;
  if (cur.dataset.eqslot) {
    const i = EQ_GRID.indexOf(cur.dataset.eqslot), r = Math.floor(i / 3), c = i % 3;
    if (dx < 0) return c > 0 ? slot(EQ_GRID[i - 1]) : (sk || chip || null);
    if (dx > 0) return c < 2 ? slot(EQ_GRID[i + 1]) : null;
    if (dy < 0) return r > 0 ? slot(EQ_GRID[i - 3]) : (tab || null);
    if (dy > 0) return r < 2 ? slot(EQ_GRID[i + 3]) : (below || null);
  }
  if (cur.dataset.skopen) { if (dx > 0) return slot('weapon'); if (dy < 0) return chip || tab || null; return null; }
  if (cur.dataset.chip != null && dy > 0) return sk || slot('weapon');
  if (cur.dataset.chip != null && dy < 0) return tab || null;
});
