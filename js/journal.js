// ============================================================
// 冒險手記（地圖上的主選單）：背包／裝備／隊伍／筆記／系統，都在同一個羊皮紙視窗
// ============================================================
const EQ_SLOTS = ['weapon', 'offhand', 'head', 'body', 'feet', 'acc1', 'acc2'];
const heroName = m => HEROES[m.id].name;
const hpLine = m => { const st = heroStats(m); return `HP ${m.hp}/${st.hp}　MP ${m.mp}/${st.mp}`; };
// 隊友的小按鈕（選誰用、選誰換裝）
const pickParty = (W, f) => `<div class="pw-picks">${S.party.map((m, i) => `<button class="pw-chip${W.pick === i ? ' on' : ''}" data-pick="${i}">${heroName(m)}${f ? `　<small>${f(m)}</small>` : ''}</button>`).join('')}</div>`;

async function fieldMenu() {
  if (S.choice || S.busy || S.dialog || B.on) return;
  sfx('ok');
  const tabs = [jTabBag(), jTabEquip(), jTabParty(), jTabBook(), jTabSystem()];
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
      if (d.type === 'equip') return { ...base, label: '裝備', why: m ? null : '先選誰要裝備', total: () => '', run: async () => { equipTo(m, slotFor(m, d), s); sfx('equip'); W.say(`${heroName(m)}裝備了${itemName(s)}。`); } };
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
      return EQ_SLOTS.map(k => ({ label: `<span class="pw-own">${SLOTS[k]}</span>　${m.eq[k] ? pwLabel(m.eq[k]) : '<span class="pw-own">（沒有）</span>'}`, k, m })); },
    detail: (it, W) => {
      const m = it.m, slot = it.k, want = slot.startsWith('acc') ? 'acc' : slot, st = heroStats(m);
      const cands = sortBag(S.bag.filter(s => typeOf(s) === 'equip' && ITEMS[s.id].slot === want));
      let h = `<b class="pw-n">${heroName(m)}　<small class="pw-own">Lv${m.lv}　${HEROES[m.id].job}</small></b><span class="pw-d">物攻 ${st.atk}　魔攻 ${st.matk}　物防 ${st.def}　魔防 ${st.mdef}　速度 ${st.spd}</span>`;
      h += `<span class="pw-d">${SLOTS[slot]}：${m.eq[slot] ? itemDesc(m.eq[slot]) : '沒有裝備'}</span>`;
      h += cands.length ? `<span class="pw-d">背包裡可以換的：</span><div class="pw-cands">${cands.map((s, i) => `<button class="pw-cand${W.pick === i ? ' on' : ''}" data-pick="${i}"><span class="pw-l">${pwLabel(s)}</span><span class="pw-r">${equipCompareSlot(m, slot, s) || '<span class="eq">一樣</span>'}</span></button>`).join('')}</div>` : '<span class="pw-d">背包裡沒有這個位置的裝備。</span>';
      return h;
    },
    action: (it, W) => {
      const m = it.m, slot = it.k, want = slot.startsWith('acc') ? 'acc' : slot;
      const cands = sortBag(S.bag.filter(s => typeOf(s) === 'equip' && ITEMS[s.id].slot === want)), s = W.pick != null ? cands[W.pick] : null;
      return { label: '換上', why: s ? null : cands.length ? '先在右邊選一件' : '沒有可以換的', total: () => '',
        alt: m.eq[slot] ? [{ label: '卸下', run: () => { if (!equipTo(m, slot, null)) W.say('背包滿了，沒辦法卸下。'); else { sfx('equip'); W.say(`卸下了。`); } } }] : [],
        run: async () => { equipTo(m, slot, s); sfx('equip'); W.pick = null; W.say(`${heroName(m)}換上了${itemName(s)}。`); } };
    },
  };
}

function jTabParty() {
  return {
    name: '隊伍', sub: '狀態', line: '大家的狀態。',
    items: () => [...S.party.map(m => ({ label: `${heroName(m)}　<span class="pw-own">Lv${m.lv}　${HEROES[m.id].job}</span>`, right: m.hp <= 0 ? '<span class="down">瀕死</span>' : `HP ${m.hp}`, m })),
      ...((S.rep && (S.rep.mercy || S.rep.ruthless)) ? [{ label: '名聲', right: '', rep: true }] : [])],
    detail: it => {
      if (it.rep) { const r = S.rep || {}; return `<b class="pw-n">名聲</b><div class="pw-cmp"><span>放過求饒的怪物</span><span>${r.mercy || 0} 次</span><span>打倒求饒的怪物</span><span>${r.ruthless || 0} 次</span></div>`; }
      const m = it.m, d = HEROES[m.id], st = heroStats(m);
      const rows = [['種族・職業', `${d.race || ''}・${d.job}`], ['等級', `Lv${m.lv}　經驗 ${m.exp}/${expToNext(m.lv)}`], ['HP', `${m.hp}/${st.hp}`], ['MP', `${m.mp}/${st.mp}`],
        ['物攻', st.atk], ['魔攻', st.matk], ['物防', st.def], ['魔防', st.mdef], ['速度', st.spd], ['爆擊率', Math.round(st.crit * 100) + '%'],
        ['魔法親和度', `${affName(st.aff)}（${st.aff}）　魔法威力 ×${st.affMul.toFixed(2)}`]];
      if (m.hp <= 0) rows.push(['狀態', '<span class="down">瀕死（到教會免費救起來）</span>']);
      if (m.scars) rows.push(['傷痕', `<span class="down">${m.scars} / 3（3 道會真正死亡，教會可以清掉）</span>`]);
      if (m.poison) rows.push(['中毒', `<span class="down">大約還有 ${Math.ceil(m.poison.min)} 分鐘</span>`]);
      return `<b class="pw-n">${d.name}</b><div class="pw-cmp">${rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div>`;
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
    items: () => [{ label: '音樂和音效', right: AUDIO.on ? '開' : '關', k: 'sound' }, { label: '操作說明', right: '', k: 'help' }],
    detail: it => it.k === 'sound' ? '<span class="pw-d">也可以用右上角的 ♪ 按鈕切換。</span>'
      : '<div class="pw-cmp"><span>移動</span><span>方向鍵／WASD；手機拖曳左半邊</span><span>調查・對話</span><span>空白鍵／Enter；手機按 A</span><span>冒險手記</span><span>M／Esc；手機按「選單」</span><span>選單裡</span><span>←→ 換分頁、↑↓ 選擇（可以按住）、Enter 確定、Esc 返回</span></div>',
    action: it => it.k === 'sound' ? { label: AUDIO.on ? '關掉' : '打開', total: () => '', run: () => $('btn-sound').onclick() } : null,
  };
}
