// ============================================================
// 冒險手記（地圖上的主選單）：背包／裝備／隊伍／筆記／系統，都在同一個羊皮紙視窗
// ============================================================
const EQ_SLOTS = ['weapon', 'offhand', 'head', 'body', 'legs', 'ring1', 'ring2', 'neck', 'charm'];
// 空格子的淡色剪影（assets/ui/slots.png 的第幾格；還沒畫好之前不顯示）
const SLOT_GHOST = { weapon: 0, offhand: 1, head: 2, body: 3, legs: 4, ring1: 5, ring2: 5, neck: 6, charm: 7 };
const twoHanded = m => m.eq && m.eq.weapon && ITEMS[m.eq.weapon.id].twoHand;
const heroName = m => HEROES[m.id].name;
const hpLine = m => { const st = heroStats(m); return `HP ${m.hp}/${st.hp}　MP ${m.mp}/${st.mp}`; };
// 隊友的小按鈕（選誰用、選誰換裝）
const pickParty = (W, f) => `<div class="pw-picks">${S.party.map((m, i) => `<button class="pw-chip${W.pick === i ? ' on' : ''}" data-pick="${i}">${heroName(m)}${f ? `　<small>${f(m)}</small>` : ''}</button>`).join('')}</div>`;

async function fieldMenu() {
  if (S.choice || S.busy || S.dialog || B.on) return;
  sfx('ok');
  const tabs = [jTabBag(), jTabEquip(), jTabParty(), ...(S.party.some(m => treeOf(m)) ? [jTabSkill()] : []), jTabBook(), jTabSystem()];
  await npcWindow({ title: '冒險手記', npc: null, accent: S.map && S.map.dungeon ? 'dungeon' : 'journal', start: S.menuTab || 0, onTab: t => S.menuTab = t,
    money: () => `你的錢 <b>${S.gold}</b> G<br><small>背包 ${usedSlots()}/${bagCap()}</small>`, tabs });
}

function jTabBag() {
  return {
    name: '背包', sub: '道具・素材', line: '點兩下可以直接使用。上鎖的東西不會被賣掉或丟掉。',
    chips: BAG_TABS,
    extra: () => ({ label: `排序：${S.sortQ ? '品質' : '種類'}`, run: () => { S.sortQ = !S.sortQ; } }),
    items: c => sortBag(S.bag.filter(s => bagTabOf(s) === c)).map(s => ({ label: pwLabel(s), right: '×' + s.n, s })),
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
        { label: '丟掉', why: s.lock ? '上鎖了' : null, confirm: q => `丟掉 ${q} 個？`, run: q => { removeFrom(s, q); sfx('back'); W.say(`丟掉了 ${itemName(s)} ×${q}。`); } },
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

function jTabEquip() {
  return {
    name: '裝備', sub: '換裝', line: '左邊選位置，右邊點要換上的裝備。',
    chips: S.party.map(heroName),
    note: () => '',
    items: c => { const m = S.party[c] || S.party[0]; m.eq = m.eq || {};
      return EQ_SLOTS.map(k => ({ label: `<span class="pw-own">${SLOTS[k]}</span>　${m.eq[k] ? pwLabel(m.eq[k]) : `<span class="pw-own">${k === 'offhand' && twoHanded(m) ? '（拿著雙手武器）' : '（沒有）'}</span>`}`, k, m })); },
    detail: (it, W) => {
      const m = it.m, slot = it.k, want = kindOfSlot(slot), st = heroStats(m);
      const cands = sortBag(S.bag.filter(s => typeOf(s) === 'equip' && ITEMS[s.id].slot === want));
      let h = `<b class="pw-n">${heroName(m)}　<small class="pw-own">Lv${m.lv}　${HEROES[m.id].job}</small></b><span class="pw-d">物攻 ${st.atk}　魔攻 ${st.matk}　物防 ${st.def}　魔防 ${st.mdef}　速度 ${st.spd}</span>`;
      h += `<span class="pw-d">${SLOTS[slot]}：${m.eq[slot] ? itemDesc(m.eq[slot]) : '沒有裝備'}</span>`;
      h += cands.length ? `<span class="pw-d">背包裡可以換的：</span><div class="pw-cands">${cands.map((s, i) => `<button class="pw-cand${W.pick === i ? ' on' : ''}" data-pick="${i}"><span class="pw-l">${pwLabel(s)}</span><span class="pw-r">${equipCompareSlot(m, slot, s) || '<span class="eq">一樣</span>'}</span></button>`).join('')}</div>` : '<span class="pw-d">背包裡沒有這個位置的裝備。</span>';
      return h;
    },
    action: (it, W) => {
      const m = it.m, slot = it.k, want = kindOfSlot(slot);
      const cands = sortBag(S.bag.filter(s => typeOf(s) === 'equip' && ITEMS[s.id].slot === want)), s = W.pick != null ? cands[W.pick] : null;
      return { label: '換上', why: s ? null : cands.length ? '先在右邊選一件' : '沒有可以換的', total: () => '',
        alt: m.eq[slot] ? [{ label: '卸下', run: () => { if (!equipTo(m, slot, null)) W.say('背包滿了，沒辦法卸下。'); else { sfx('equip'); W.say(`卸下了。`); } } }] : [],
        run: async () => { const tw = (ITEMS[s.id].twoHand && m.eq.offhand) || (slot === 'offhand' && twoHanded(m)); if (!equipTo(m, slot, s)) return W.say('背包滿了，沒辦法換。'); sfx('equip'); W.pick = null; W.say(`${heroName(m)}換上了${itemName(s)}。${tw ? '（雙手武器和副手不能同時拿，換下來的放回背包了）' : ''}`); } };
    },
  };
}

function jTabParty() {
  return {
    name: '隊伍', sub: '角色', line: '點裝備格可以直接去換裝。',
    chips: S.party.map(heroName),
    sheet: c => {
      const m = S.party[c] || S.party[0], d = HEROES[m.id], st = heroStats(m); m.eq = m.eq || {};
      const bar = (v, max, cls) => `<span class="cs-bar ${cls}"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i></span>`;
      const scale = 10 + m.lv * 4;   // 數值條的滿格（看等級）
      const stats = [['物攻', st.atk, 'atk'], ['魔攻', st.matk, 'matk'], ['物防', st.def, 'def'], ['魔防', st.mdef, 'mdef'], ['速度', st.spd, 'spd']];
      const tags = [];
      if (m.hp <= 0) tags.push('<span class="cs-tag bad">瀕死</span>');
      if (m.poison) tags.push(`<span class="cs-tag bad">中毒　約 ${Math.ceil(m.poison.min)} 分</span>`);
      if (!tags.length) tags.push('<span class="cs-tag ok">健康</span>');
      const scars = `<span class="cs-scars" title="傷痕">${[0, 1, 2].map(i => `<i class="${i < (m.scars || 0) ? 'on' : ''}"></i>`).join('')}</span>`;
      const eq = EQ_SLOTS.map((k, i) => { const e = m.eq[k];
        const nm = e ? pwLabel(e).replace(/<i class="ico[^>]*><\/i>/, '') : k === 'offhand' && twoHanded(m) ? '雙手武器' : '';
        return `<button class="cs-slot${e ? '' : ' empty'}" data-jump="1,${c},${i}" title="${SLOTS[k]}${e ? '：' + itemName(e) : ''}"><small>${SLOTS[k]}</small>${e ? iconHtml(e) : `<i class="cs-ghost" style="--i:${SLOT_GHOST[k]}"></i>`}<span>${nm}</span></button>`; }).join('');
      const sk = slotsOf(m).active.map(id => SKILLS[id]).filter(Boolean).map(k => `<div class="cs-skill"><b>${k.name}</b><small>MP ${k.mp}</small><span>${k.desc}</span></div>`).join('');
      const rep = m.id === 'allen' && S.rep && (S.rep.mercy || S.rep.ruthless) ? `<div class="cs-box"><h4>名聲</h4><div class="cs-kv"><span>放過求饒的怪物</span><b>${S.rep.mercy || 0} 次</b><span>打倒求饒的怪物</span><b>${S.rep.ruthless || 0} 次</b></div></div>` : '';
      return `<div class="cs">
        <div class="cs-id">
          <canvas class="cs-face" width="128" height="128"></canvas>
          <b class="cs-name">${d.name}</b>
          <span class="cs-sub">${d.race || ''}<br>${d.job}</span>
          <span class="cs-lv">Lv ${m.lv}</span>
          <span class="cs-exp">${bar(m.exp, expToNext(m.lv), 'exp')}<small>經驗 ${m.exp} / ${expToNext(m.lv)}（還差 ${expToNext(m.lv) - m.exp} 升級）</small></span>
        </div>
        <div class="cs-mid">
          <div class="cs-box"><div class="cs-hp"><span>HP</span>${bar(m.hp, st.hp, 'hp')}<b>${m.hp} / ${st.hp}</b></div><div class="cs-hp"><span>MP</span>${bar(m.mp, st.mp, 'mp')}<b>${m.mp} / ${st.mp}</b></div>
            <div class="cs-tags">${tags.join('')}<span class="cs-scarl">傷痕</span>${scars}</div></div>
          <div class="cs-box"><h4>能力</h4>${stats.map(([n, v, k]) => `<div class="cs-st"><span>${n}</span>${bar(v, scale, 'st ' + k)}<b>${v}</b></div>`).join('')}
            <div class="cs-st"><span>爆擊率</span>${bar(st.crit, 0.4, 'st crit')}<b>${Math.round(st.crit * 100)}%</b></div>
            <div class="cs-st"><span>爆擊傷害</span>${bar(st.critDmg - 1, 1.5, 'st crit')}<b>${Math.round(st.critDmg * 100)}%</b></div>
            <div class="cs-st"><span>魔法親和</span>${bar(st.aff, 100, 'st aff')}<b>${affName(st.aff)}</b></div><small class="cs-note">魔法威力 ×${st.affMul.toFixed(2)}</small></div>
        </div>
        <div class="cs-right">
          <div class="cs-box"><h4>裝備</h4><div class="cs-eq">${eq}</div></div>
          <div class="cs-box"><h4>技能</h4>${sk || '<small class="cs-note">還沒有技能</small>'}</div>
          ${rep}
        </div>
      </div>`;
    },
    // 頭像：之後換成 GPT 畫的半身像；現在先用戰鬥圖的待機姿勢
    after: c => {
      const m = S.party[c] || S.party[0], cv = $('pw-sheet').querySelector('.cs-face'); if (!cv) return;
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
      { label: '聲音', right: AUDIO.on ? '開' : '關', k: 'sound' }, { label: '操作說明', right: '', k: 'help' }],
    detail: it => it.slider ? `<span class="pw-d">拖動拉桿，或按 ←→ 調整（每次 5%）。</span>`
      : it.k === 'sound' ? '<span class="pw-d">一次關掉全部聲音。也可以用右上角的 ♪ 按鈕切換。</span>'
      : '<div class="pw-cmp"><span>移動</span><span>方向鍵／WASD；滑鼠點地圖（點人或東西會走過去並調查）；手機拖曳左半邊</span><span>調查・對話</span><span>空白鍵／Enter；手機按 A</span><span>冒險手記</span><span>M／Esc；手機按「選單」</span><span>選單裡</span><span>←→ 換分頁、↑↓ 選擇（可以按住）、Enter 確定、Esc 返回</span></div>',
    action: it => it.k === 'sound' ? { label: AUDIO.on ? '關掉' : '打開', total: () => '', run: () => $('btn-sound').onclick() } : null,
  };
}
