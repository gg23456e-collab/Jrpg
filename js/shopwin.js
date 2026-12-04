// ============================================================
// 店家視窗：羊皮紙大視窗＋分頁（商店、教會、馬可的篷車）
// 一個視窗做完所有事：上面分頁切換、左邊清單、右邊說明、右下數量和確定
// ============================================================

// 道具名稱在羊皮紙上要用深色（原本的顏色是給深藍底用的）
const PW_COL = { '#9a9a9a': '#6b6b6b', '#7fe07a': '#2f7a22', '#6aaeff': '#1f5fb0', '#c08aff': '#7a3db0', '#ffb347': '#b0650f', '#ff5a5a': '#a3261b', '#ffd75a': '#9a6a00' };
const pwLabel = s => itemLabel(s).replace(/color:(#[0-9a-f]{6})/gi, (m, c) => 'color:' + (PW_COL[c.toLowerCase()] || c));
const pwEsc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// 分頁圖示（assets/ui/tabs.png 的第幾格）
const TAB_ICON = { 買: 0, 賣: 1, 買回: 2, 修理: 3, 分解: 4, 背包: 5, 裝備: 6, 隊伍: 7, 筆記: 8, 技能: 9, 地圖: 10, 存檔: 11, 治療: 12, 休息: 13, 以物易物: 14, 情報: 10, 清除傷痕: 9, 系統: 15, 存進: 5, 拿出: 2 };

// 按住會一直重複，越按越快
function pwHold(btn, fn) {
  let t = null, n = 0;
  const stop = () => { clearTimeout(t); t = null; btn.classList.remove('held'); };
  btn.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation(); n = 0; btn.classList.add('held'); fn();
    const tick = () => { n++; fn(); t = setTimeout(tick, Math.max(35, 140 - n * 8)); };
    t = setTimeout(tick, 320);
  };
  btn.onpointerup = btn.onpointerleave = btn.onpointercancel = stop;
}

// cfg: { title, npc, accent, money(), tabs: [{ name, sub, line, chips, extra, items(chip), detail(it), action(it) }] }
// action(it) → null 或 { label, qty（最多幾個，沒有就不顯示數量）, unit（單價）, total(q), why（不能做的原因）, confirm（要再按一次確認的文字）, run: async q => {} }
function npcWindow(cfg) {
  return new Promise(done => {
    const root = $('pw');
    let tab = cfg.start || 0, sel = 0, qty = 1, chip = 0, armed = null, items = [], act = null, busy = false;
    const W = { pick: null, info: null, setChip: c => { chip = c; }, say: t => { $('pw-line').textContent = t; }, refresh: () => draw() };
    const T = () => cfg.tabs[tab];
    // 離開這一頁之前：分頁可以先問一下（技能盤有預定的格子）
    const guard = async go => { if (T().leave && !(await T().leave(W))) return; go(); };
    const finish = () => { knReset(); S.choice = null; root.classList.add('hidden'); if (cfg.onTab) cfg.onTab(tab); done(); };

    // 店主的臉（跟對話框一樣，從走路圖裁下來）
    const fc = $('pw-face'), g = fc.getContext('2d');
    g.imageSmoothingEnabled = false; g.clearRect(0, 0, 48, 48);
    if (cfg.npc && (IMG['por_' + cfg.npc.id] || IMG[cfg.npc.sheet])) { fc.style.display = ''; drawFace(g, cfg.npc, 48); } else fc.style.display = 'none';
    $('pw-title').textContent = cfg.title;
    root.dataset.accent = cfg.accent || '';

    const setTab = i => { knReset(); tab = (i + cfg.tabs.length) % cfg.tabs.length; sel = 0; qty = 1; chip = 0; armed = null; W.pick = null; W.info = null; W.say(T().line || cfg.line || ''); draw(); };
    const move = d => { if (T().sheet && T().chips) { const n = Math.max(0, Math.min(T().chips.length - 1, chip + d)); if (n !== chip) guard(() => { chip = n; sfx('cursor'); draw(); }); return; } if (!items.length) return; const n = Math.max(0, Math.min(items.length - 1, sel + d)); if (n !== sel) { sel = n; qty = 1; armed = null; W.pick = null; W.info = null; sfx('cursor'); draw(); } };
    // 拉桿（音量）：←→ 或拖動
    const slide = d => { const it = items[sel]; if (!it || !it.slider) return false; it.slider.set(it.slider.get() + d * 0.05); if (it.slider.test) it.slider.test(); updSliders(); return true; };
    const updSliders = () => $('pw-list').querySelectorAll('[data-sl]').forEach(el => { const v = items[+el.dataset.sl].slider.get(); el.querySelector('i').style.width = v * 100 + '%'; el.nextElementSibling.textContent = Math.round(v * 100) + '%'; });
    const setQty = d => { if (!act || !act.qty) return; const n = Math.max(1, Math.min(act.qty, qty + d)); if (n !== qty) { qty = n; sfx('cursor'); drawFoot(); } };
    // 「要幾個？」小視窗（也當作確認）：←→ ±1、↑↓ ±10、Enter 確定、Esc 取消；滑鼠點按鈕也可以
    let popup = null;
    const askQty = ({ title, max = 1, total }) => new Promise(res => {
      let n = 1; const el = document.createElement('div'); el.className = 'pw-qbox';
      KN.on = false; knRing();
      const close = v => { el.remove(); popup = null; knHint(T(), act); res(v); };
      const paint = () => { el.innerHTML = `<div class="pw-qin"><b>${title}</b>${max > 1 ? `<div class="pw-qrow"><button data-d="-10">−10</button><button data-d="-1">−</button><span>${n}</span><button data-d="1">＋</button><button data-d="10">＋10</button><button data-d="max">全部</button></div>` : ''}${total ? `<div class="pw-qtot">${total(n)}</div>` : ''}<div class="pw-qbtn"><button class="pw-go" data-ok="1">確定</button><button data-no="1">取消</button></div></div>`; };
      const set = v => { const m = Math.max(1, Math.min(max, v)); if (m !== n) { n = m; sfx('cursor'); paint(); } };
      el.onclick = e => {
        e.stopPropagation(); const b = e.target.closest('button');
        if (!b) { if (e.target === el) { sfx('back'); close(null); } return; }
        if (b.dataset.d) return set(b.dataset.d === 'max' ? max : n + +b.dataset.d);
        if (b.dataset.ok) { sfx('ok'); return close(n); }
        if (b.dataset.no) { sfx('back'); return close(null); }
      };
      popup = { key: k => {
        const d = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1, ArrowUp: 10, w: 10, ArrowDown: -10, s: -10 }[k];
        if (d) { if (max > 1) set(n + d); return; }
        if ([' ', 'Enter', 'z'].includes(k)) { sfx('ok'); return close(n); }
        if (['Escape', 'x', 'Backspace'].includes(k)) { sfx('back'); close(null); }
      } };
      paint(); root.appendChild(el); knHint(null, null, max > 1 ? 'qty' : 'confirm');
    });
    // 主要按鈕：要問數量（ask）或要確認（confirm）的先跳小視窗
    const priceTot = a => a.total ? a.total : a.unit != null ? n => `共 <b>${a.unit * n}</b> G` : null;
    const doAct = async () => {
      if (busy || popup || !act || act.why || !act.label) return;
      let q = 1;
      const many = act.ask && act.qty > 1;
      if (many || act.confirm) { q = await askQty({ title: many ? `${act.label}幾個？` : act.confirm, max: many ? act.qty : 1, total: priceTot(act) }); if (q == null) return; }
      busy = true;
      try { await act.run(q); } finally { busy = false; }
      draw();
    };
    // 暫時離開視窗做別的事（例如存檔碼的輸入框），做完再回來
    W.suspend = async fn => { root.classList.add('hidden'); S.choice = null; try { await fn(); } finally { S.choice = keys; root.classList.remove('hidden'); draw(); } };

    function draw() {
      $('pw-money').innerHTML = cfg.money ? cfg.money() : `你的錢 <b>${S.gold}</b> G`;
      $('pw-tabs').innerHTML = cfg.tabs.map((t, i) => `<button class="pw-tab${i === tab ? ' on' : ''}" data-tab="${i}">${TAB_ICON[t.name] != null ? `<i class="pw-ti" style="--i:${TAB_ICON[t.name]}"></i>` : ''}<span>${t.name}${t.sub ? `<small>${t.sub}</small>` : ''}</span>${t.dot && t.dot() ? '<i class="pw-dot"></i>' : ''}</button>`).join('');
      const t = T();
      let chipsHtml = '';
      if (t.chips) chipsHtml = t.chips.map((c, i) => `<button class="pw-chip${i === chip ? ' on' : ''}" data-chip="${i}">${c}</button>`).join('');
      if (t.note) chipsHtml += `<span class="pw-note">${t.note()}</span>`;
      if (t.extra) { const ex = t.extra(); if (ex) chipsHtml += `<button class="pw-extra" data-extra="1">${ex.label}</button>`; }
      $('pw-chips').innerHTML = chipsHtml; $('pw-chips').classList.toggle('hidden', !chipsHtml);
      // 整頁模式（角色卡）：不用左右兩欄
      const main = root.querySelector('.pw-main'); main.classList.toggle('sheet', !!t.sheet);
      if (t.sheet) { $('pw-sheet').classList.remove('hidden'); $('pw-sheet').innerHTML = (t.chips ? `<div class="pw-sheet-chips">${chipsHtml}</div>` : '') + t.sheet(chip, W); items = []; act = null; if (t.after) t.after(chip, W); knHint(t, null); return; }
      $('pw-sheet').classList.add('hidden');
      items = t.items(chip);
      sel = Math.max(0, Math.min(sel, items.length - 1));
      $('pw-list').innerHTML = items.length ? items.map((it, i) =>
        `<button class="pw-row${i === sel ? ' on' : ''}${it.off ? ' off' : ''}" data-i="${i}"><span class="pw-l">${it.label}</span><span class="pw-r">${it.slider ? `<span class="pw-sl" data-sl="${i}"><i style="width:${it.slider.get() * 100}%"></i></span><span class="pw-slv">${Math.round(it.slider.get() * 100)}%</span>` : it.right || ''}</span></button>`).join('')
        : `<div class="pw-empty">${t.empty || '這裡沒有東西。'}</div>`;
      const it = items[sel];
      $('pw-det').innerHTML = it ? t.detail(it, W) : '';
      const cur = $('pw-list').querySelector('.pw-row.on'); if (cur) cur.scrollIntoView({ block: 'nearest' });
      // 拉桿：按住拖動
      $('pw-list').querySelectorAll('[data-sl]').forEach(el => {
        const i = +el.dataset.sl, sl = items[i].slider;
        const at = e => { const r = el.getBoundingClientRect(); sl.set((e.clientX - r.left) / r.width); updSliders(); };
        el.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); if (sel !== i) { sel = i; $('pw-list').querySelectorAll('.pw-row').forEach((r, k) => r.classList.toggle('on', k === i)); $('pw-det').innerHTML = T().detail(items[i], W); drawFoot(); } try { el.setPointerCapture(e.pointerId); } catch (_) {} at(e);
          el.onpointermove = at; el.onpointerup = () => { el.onpointermove = null; if (sl.test) sl.test(); }; };
        el.onclick = e => e.stopPropagation();
      });
      drawFoot();
    }
    function drawFoot() {
      const it = items[sel];
      act = it && T().action ? T().action(it, W) : null;
      knHint(T(), act);
      if (act && act.qty) qty = Math.max(1, Math.min(qty, act.qty));
      let h = '';
      if (act) {
        const tot = act.why ? `<span class="pw-why">${act.why}</span>` : act.unit != null ? `單價 <b>${act.unit}</b> G${act.qty > 1 ? `<small>（最多 ${act.qty} 個）</small>` : ''}` : act.total ? act.total(1) : '';
        h += `<span class="pw-total">${tot}</span>`;
        (act.alt || []).forEach((a, i) => { h += `<button class="pw-alt" data-alt="${i}" ${a.why ? 'disabled' : ''}>${a.label}</button>`; });
        if (act.label) h += `<button class="pw-go" data-go="1" ${act.why ? 'disabled' : ''}>${act.label}</button>`;
      }
      $('pw-foot').innerHTML = h;
    }
    root.onclick = e => {
      const b = e.target.closest('button'); if (!b || busy) return;
      if (b.id === 'pw-close') { sfx('back'); return guard(finish); }
      if (b.dataset.jump) { const [tb, c, i] = b.dataset.jump.split(',').map(Number); sfx('cursor'); setTab(tb); chip = c; sel = i; return draw(); }
      if (b.dataset.tab) { if (+b.dataset.tab !== tab) { const i = +b.dataset.tab; sfx('cursor'); guard(() => setTab(i)); } return; }
      if (b.dataset.chip) { const c = +b.dataset.chip; if (c === chip) return; return guard(() => { chip = c; sel = 0; qty = 1; armed = null; W.pick = null; sfx('cursor'); draw(); }); }
      if (b.dataset.i) { const i = +b.dataset.i; if (i === sel) return;   // 點已選的那列不會直接買賣，一定要按下面的按鈕
        sel = i; qty = 1; armed = null; W.pick = null; W.info = null; sfx('cursor'); return draw(); }
      if (b.dataset.pick) { W.pick = +b.dataset.pick; sfx('cursor'); return draw(); }
      if (b.dataset.go) return doAct();
      if (b.dataset.alt) {
        const a = act && act.alt && act.alt[+b.dataset.alt]; if (!a || a.why) return;
        (async () => {
          let q = 1; const many = a.ask && act.qty > 1;
          if (many || a.confirm) { q = await askQty({ title: many ? `${a.label}幾個？` : typeof a.confirm === 'function' ? a.confirm(1) : a.confirm, max: many ? act.qty : 1 }); if (q == null) return; }
          busy = true; try { await a.run(q); } finally { busy = false; draw(); }
        })(); return;
      }
      if (b.dataset.extra) {
        const ex = T().extra(); if (!ex) return;
        (async () => {
          if (ex.confirm && (await askQty({ title: ex.confirm })) == null) return;
          sfx('ok'); busy = true; try { await ex.run(W); } finally { busy = false; draw(); }
        })();
      }
    };
    pwHold($('pw-up'), () => move(-1)); pwHold($('pw-down'), () => move(1));
    // 鍵盤（每一頁都一樣）：一定要會的只有 方向鍵、確定、返回。分頁在最上面（方向鍵走上去就能換），Q／E 是捷徑
    // 游標移到清單的某一列 = 選那一列（右邊顯示說明）；在已選的那列按 Enter = 執行下面的主要按鈕
    root.addEventListener('kfocus', e => { const t = e.target.closest && e.target.closest('[data-tab]'); if (t && +t.dataset.tab !== tab) { const i = +t.dataset.tab, sig = KN.sig; guard(() => { setTab(i); KN.box = root; KN.sig = sig; KN.on = true; knRing(); }); } });
    root.addEventListener('kfocus', e => { const b = e.target.closest && e.target.closest('[data-i]'); if (b && +b.dataset.i !== sel) { sel = +b.dataset.i; qty = 1; armed = null; W.pick = null; W.info = null; draw(); } });
    const keys = { list: true, key: k => {
      if (popup) return popup.key(k);
      if (busy) return;
      const dir = KN_DIR[k], cur = KN.on && knCur(root);
      if (dir) {
        if (dir[0] && cur && cur.dataset.i != null && slide(dir[0])) return;   // 音量拉桿：←→ 調整
        return knMove(root, dir[0], dir[1], '.pw-row.on, ' + KN_PREF);
      }
      if (['q', '[', 'PageUp'].includes(k)) { sfx('cursor'); return guard(() => setTab(tab - 1)); }
      if (['e', ']', 'PageDown'].includes(k)) { sfx('cursor'); return guard(() => setTab(tab + 1)); }
      if ((k === 'c' || k === 'C') && T().hotkey) return T().hotkey('c', W);
      if ([' ', 'Enter', 'z'].includes(k)) {
        if (cur && cur.dataset.i == null) { knPress(root); return; }
        if (T().sheet) { if (!cur) knMove(root, 0, 0, KN_PREF); return; }
        return doAct();
      }
      if (['Escape', 'x', 'Backspace'].includes(k)) {
        if (typeof SSUI !== 'undefined' && SSUI.pick) { SSUI.pick = null; sfx('back'); W.say('取消了。'); draw(); return; }   // 技能欄：取消「要換掉哪一格」
        const b = T().sheet && $('pw-sheet').querySelector('[data-psback], [data-eqback]'); if (b) { b.click(); return; }
        if (T().back) T().back(W).then(ok => { if (!ok) { sfx('back'); guard(finish); } }); else { sfx('back'); guard(finish); }
      }
    } };
    S.choice = keys; keys.t0 = performance.now();
    root.classList.remove('hidden');
    setTab(tab);
  });
}

// ---------- 共用的分頁內容 ----------
// 裝備：每個隊友換上之後的數值變化
function pwEquipCompare(s) {
  const d = ITEMS[s.id]; if (d.type !== 'equip') return '';
  const neu = equipStats({ id: s.id, g: s.g ?? 1, aff: s.aff || [] });
  const rows = S.party.map(m => {
    const slot = slotFor(m, d), cur = m.eq && m.eq[slot], old = cur ? equipStats(cur) : {};
    const keys = [...new Set([...Object.keys(neu), ...Object.keys(old)])];
    const diff = keys.map(k => { const v = Math.round(((neu[k] || 0) - (old[k] || 0)) * 100) / 100; return v ? `<span class="${v > 0 ? 'up' : 'down'}">${STAT_NAME[k]} ${v > 0 ? '+' : ''}${k === 'crit' ? Math.round(v * 100) + '%' : v}</span>` : ''; }).filter(Boolean);
    return `<span>${HEROES[m.id].name}</span><span>${diff.length ? diff.join('　') : '<span class="eq">一樣</span>'}${cur ? ` <span class="eq">（現在：${itemName(cur)}）</span>` : ''}</span>`;
  });
  return `<div class="pw-cmp">${rows.join('')}</div>`;
}
const pwDetail = (s, extra = '') => `<b class="pw-n">${pwLabel(s)}</b><span class="pw-d">${itemDesc(s)}</span>${extra}${pwEquipCompare(s)}`;
const pwShopMoney = id => () => {
  const st = SHOPS[id].funds ? shopState(id) : null;
  return `你的錢 <b>${S.gold}</b> G${st ? `<br><small>店裡的收購金 ${st.funds} G</small>` : ''}<br><small>背包 ${usedSlots()}/${bagCap()}</small>`;
};

function tabBuy(id, W) {
  const sh = SHOPS[id], slots = ['全部', '武器', '副手', '頭盔', '護甲', '護腿', '飾品'];
  const hasEquip = shopGoods(id).some(gd => ITEMS[gd.id].type === 'equip') && !sh.marco;
  const proto = gd => ITEMS[gd.id].type === 'mat' ? makeStack(gd.id, 1, { q: 1 }) : makeStack(gd.id, 1, { g: gd.g });
  return {
    name: '買', sub: sh.marco ? '這次帶來的貨' : id === 'smith' ? '裝備' : '道具', line: SHOP_LINES[shopKey(id)] && SHOP_LINES[shopKey(id)].buy,
    chips: hasEquip ? slots : null,
    items: c => shopGoods(id).filter(gd => !c || SLOT_KIND[ITEMS[gd.id].slot] === slots[c] || (slots[c] === '飾品' && ['ring', 'neck', 'charm'].includes(ITEMS[gd.id].slot))).map(gd => {
      const s = proto(gd);
      return { label: pwLabel(s), right: `${buyPrice(gd.id, gd.g)} G`, off: gd.left <= 0, gd, s };
    }),
    empty: '今天沒有貨。',
    detail: it => pwDetail(it.s, `<span class="pw-d">${it.gd.left < Infinity ? `剩 ${it.gd.left} 個　` : ''}已有 ${countItem(it.gd.id)} 個</span>`),
    action: it => {
      const gd = it.gd, price = buyPrice(gd.id, gd.g), d = ITEMS[gd.id], room = roomFor(proto(gd));
      const max = Math.min(Math.floor(S.gold / price), gd.left, room);
      let why = null;
      if (gd.left <= 0) why = '賣完了';
      else if (d.type === 'key' && countItem(gd.id)) why = '已經有了';
      else if (S.gold < price) why = `錢不夠（要 ${price} G）`;
      else if (room <= 0) why = d.type === 'scroll' && countItem(gd.id) >= STACK.scroll ? `最多帶 ${STACK.scroll} 張` : '背包滿了';
      return { label: '買', ask: true, qty: d.type === 'key' ? 1 : max, unit: price, why, run: async q => {
        S.gold -= price * q;
        if (d.type === 'equip') for (let k = 0; k < q; k++) addItem(makeStack(gd.id, 1, { g: gd.g }));
        else addItem({ ...proto(gd), n: q });
        if (gd.ref) gd.ref.n -= q;
        sfx('coin'); W.say(pick(SHOP_THANKS[shopKey(id)] || ['謝謝惠顧。']));
      } };
    },
  };
}
function tabSell(id, W) {
  const bl = buyList(id);
  return {
    name: '賣', sub: '收購', line: SHOP_LINES[shopKey(id)] && SHOP_LINES[shopKey(id)].sell,
    note: () => `今天收購：${bl.cats.join('、')}${bl.hot ? `　<span class="hot">高價</span> ${ITEMS[bl.hot].name}` : ''}`,
    extra: () => S.bag.some(s => typeOf(s) === 'mat' && s.q === 1 && !s.lock && sellPrice(id, s) > 0) ? { label: '一鍵賣出普通★素材', confirm: '再按一次：全部賣出', run: () => pwBulkSell(id, W) } : null,
    items: () => {
      const all = sortBag(S.bag.filter(s => typeOf(s) !== 'key'));
      const ok = all.filter(s => sellPrice(id, s) > 0), no = all.filter(s => !(sellPrice(id, s) > 0));
      return [...ok, ...no].map(s => {
        const p = sellPrice(id, s);
        return { label: pwLabel(s) + ` <span class="pw-own">×${s.n}</span>` + (bl.hot === s.id ? ' <span class="hot">高價</span>' : ''), right: p > 0 ? (s.lock ? '上鎖' : `${p} G`) : '不收', off: !(p > 0) || s.lock, s };
      });
    },
    empty: '背包是空的。',
    detail: it => pwDetail(it.s, `<span class="pw-d">持有 ${it.s.n}${sellPrice(id, it.s) > 0 ? `　一個賣 ${sellPrice(id, it.s)} G` : ''}</span>`),
    action: it => {
      const s = it.s, price = sellPrice(id, s), st = shopState(id);
      let why = null;
      if (!(price > 0)) why = (s.g ?? 1) >= 5 ? '太貴重了，店家不敢收' : '這家店今天不收這個';
      else if (s.lock) why = '上鎖了（在背包解鎖）';
      else if (st.funds < price) why = '店裡的錢不夠了（每天會補回來）';
      return { label: '賣', ask: true, qty: why ? 0 : Math.min(s.n, Math.floor(st.funds / price)), unit: price, why, run: async q => { sellStack(id, s, q, price); sfx('coin'); W.say(pick(SHOP_THANKS[shopKey(id)] || ['成交。'])); } };
    },
  };
}
async function pwBulkSell(id, W) {
  const st = shopState(id);
  const list = S.bag.filter(s => typeOf(s) === 'mat' && s.q === 1 && !s.lock && sellPrice(id, s) > 0);
  let total = 0, count = 0, all = 0;
  for (const s of [...list]) { all += s.n; const p = sellPrice(id, s), q = Math.min(s.n, Math.floor((st.funds - total) / p)); if (q > 0) { sellStack(id, s, q, p); total += q * p; count += q; } }
  if (!count) return W.say('店裡的錢不夠了……');
  sfx('coin'); W.say(`賣了 ${count} 個素材，一共 ${total} G。${count < all ? '（店裡的錢不夠，沒有全部賣完）' : ''}`);
}
function tabBuyback(id, W) {
  const list = () => { const bb = S.buyback && S.buyback[id]; return bb && bb.day === S.day ? bb.list : []; };
  return {
    name: '買回', sub: '今天賣的', line: '今天賣掉的東西，可以用賣出的價格買回來。',
    items: () => list().map(x => ({ label: pwLabel(x.s) + ` <span class="pw-own">×${x.s.n}</span>`, right: `${x.price * x.s.n} G`, x })),
    empty: '今天還沒有賣東西。',
    detail: it => pwDetail(it.x.s),
    action: it => {
      const x = it.x, cost = x.price * x.s.n;
      const why = S.gold < cost ? '錢不夠' : roomFor(x.s) < x.s.n ? '背包放不下' : null;
      return { label: '買回', total: () => `<b>${cost}</b> G`, why, run: async () => { S.gold -= cost; shopState(id).funds += cost; addItem(x.s); list().splice(list().indexOf(x), 1); sfx('coin'); } };
    },
  };
}
// 修理、分解：鐵匠鋪用；field＝冒險手記裡葛倫自己動手（巧手修復、多拆一點）
const ownerTag = m => m ? `<small class="pw-own" data-s="${heroName(m)}">（${heroName(m)}身上）</small>` : '';
function tabRepair(n, W, field = false) {
  const fine = field && hasCraft('fineRepair'), milo = !field && n && n.id === 'milo';
  const line = field ? '「拿來吧，帶著工具呢。」' : milo ? '「師、師傅不在，我盡量修……我比較慢，所以會貴一點。」' : '「壞了就拿來，能修的我都修。偶爾會有驚喜。」';
  const repairCost = s => milo ? Math.ceil(baseRepairCost(s) * 1.5) : baseRepairCost(s);   // 米洛手藝還不夠：修理費 ×1.5
  const worn = () => repairTargets().filter(x => x.s.g !== 0);
  return {
    name: '修理', sub: '破損・耐久', line,
    items: () => repairTargets().map(x => ({ label: pwLabel(x.s) + ownerTag(x.m), right: `${repairCost(x.s)} G`, s: x.s, m: x.m })),
    empty: '沒有要修的裝備。',
    extra: () => { const l = worn(); if (l.length < 2) return null; const c = l.reduce((t, x) => t + repairCost(x.s), 0);
      return { label: `全部補滿耐久（${c} G）`, confirm: `再按一次：付 ${c} G`, run: w => { if (S.gold < c) return w.say('錢不夠。'); S.gold -= c; for (const x of l) doRepair(x.s); sfx('anvil'); w.say(`${l.length} 件都補好了。（${c} G）`); } }; },
    detail: it => pwDetail(it.s, it.s.g === 0 ? `<span class="pw-d">大部分會修成「一般」，偶爾會修出好東西${fine ? '（巧手修復：機率比較高）' : ''}。耐久會補滿。</span>` : '<span class="pw-d">把耐久補滿，數值恢復正常。</span>'),
    action: (it, w) => {
      const s = it.s, cost = repairCost(s), say = t => (w || W).say(t);
      return { label: '修理', total: () => `修理費 <b>${cost}</b> G`, why: S.gold < cost ? '錢不夠' : null, run: async () => {
        S.gold -= cost;
        const g = doRepair(s, fine);
        sfx(g > 1 ? 'levelup' : 'anvil');
        if (g == null) return say(`耐久補滿了。（${itemName(s)}）`);
        if (milo) return say(g === 3 ? `咦、咦？！修好了……是「稀有」的！（${itemName(s)}）` : g === 2 ? `修好了！是「精良」的……我、我沒弄壞吧？（${itemName(s)}）` : `修、修好了。應該……堪用。（${itemName(s)}）`);
        say(g === 3 ? `……喂，這把底子不得了。修好了，是「稀有」的好東西。（${itemName(s)}）` : g === 2 ? `喔？以前應該是好貨。修好了，「精良」等級。（${itemName(s)}）` : `修好了。普通的貨色，堪用。（${itemName(s)}）`);
      } };
    },
  };
}
function tabSalvage(n, W, field = false) {
  const bonus = field && hasCraft('salvageBonus');
  return {
    name: '分解', sub: '變回素材', line: '「拆了能拿回一點材料，裝備就沒了喔。」',
    items: () => sortBag(S.bag.filter(s => typeOf(s) === 'equip')).map(s => ({ label: pwLabel(s), right: ITEMS[s.id].salvage.map(([k, c]) => `${ITEMS[k].name}×${c}`).join(' '), off: s.lock, s })),
    empty: '背包裡沒有裝備。',
    detail: it => pwDetail(it.s, `<span class="pw-d">分解後得到：${ITEMS[it.s.id].salvage.map(([k, c]) => `${ITEMS[k].name} ×${c}`).join('、')}${it.s.g >= 2 ? '（品質比較好）' : ''}${bonus ? '（多拆一點：有機會多 1 個）' : ''}</span><span class="pw-d down">裝備會消失</span>`),
    action: (it, w) => ({ label: '分解', confirm: '確定分解？', why: it.s.lock ? '上鎖了' : null, run: async () => {
      const s = it.s; removeFrom(s, 1);
      const got = salvageOut(s, bonus);
      const lost = []; for (const x of got) if (addItem(x)) lost.push(ITEMS[x.id].name);
      sfx('anvil'); (w || W).say(`拆好了。得到 ${got.map(x => itemName(x) + ' ×' + x.n).join('、')}${lost.length ? `（背包滿了，${lost.join('、')}放不下）` : ''}`);
    } }),
  };
}
function tabTrade(n, W) {
  const mv = marcoVisit();
  return {
    name: '以物易物', sub: '用素材換', line: '「每一組這次來最多換 3 次。換到的品質看你給的東西。」',
    items: () => mv.trades.map(ti => {
      const t = MARCO_TRADES[ti], ok = t.give.every(([k, c]) => countFree(k) >= c), used = mv.used[ti] || 0;
      return { label: `${tradeText(t.give)} → ${t.get ? tradeText(t.get) : '自己選一樣'}`, right: `${3 - used}/3`, off: !ok || used >= 3, ti };
    }),
    detail: (it, W) => {
      const t = MARCO_TRADES[it.ti];
      let h = `<b class="pw-n">${tradeText(t.give)}</b><span class="pw-d">你有：${t.give.map(([k]) => `${ITEMS[k].name} ${countFree(k)}`).join('、')}</span>`;
      if (t.choose) h += `<span class="pw-d">想換什麼？</span><div class="pw-picks">${t.choose.map(([k, c], i) => `<button class="pw-chip${W.pick === i ? ' on' : ''}" data-pick="${i}">${ITEMS[k].name} ×${c}</button>`).join('')}</div>`;
      else h += `<span class="pw-d">換到：${tradeText(t.get)}</span>`;
      return h;
    },
    action: (it, W) => {
      const t = MARCO_TRADES[it.ti], used = mv.used[it.ti] || 0, get = t.choose ? (W.pick != null ? [t.choose[W.pick]] : null) : t.get;
      const protos = get ? get.map(([k, c]) => makeStack(k, c, { q: 1 })) : [];
      const why = used >= 3 ? '這次換完了' : !t.give.every(([k, c]) => countFree(k) >= c) ? '素材不夠' : !get ? '先選要換什麼' : protos.some(p => roomFor(p) < p.n) ? '背包放不下' : null;
      return { label: '交換', why, run: async () => {
        let qsum = 0, qn = 0;
        for (const [k, c] of t.give) { qsum += takeById(k, c) * c; qn += c; }
        const q = Math.max(1, Math.min(4, Math.floor(qsum / qn)));
        for (const p of protos) { if (p.q) p.q = q; addItem(p); }
        mv.used[it.ti] = used + 1; sfx('coin');
        W.say(`成交！換到了 ${protos.map(p => itemName(p) + ' ×' + p.n).join('、')}。`);
      } };
    },
  };
}
function tabInfo(n, W) {
  return {
    name: '情報', sub: '30 G', line: '「情報可是要收錢的。30 G，一毛都不能少。」',
    items: () => [{ label: '買一則情報', right: '30 G' }],
    detail: (it, W) => W.info ? `<span class="pw-d">${W.info.map(pwEsc).join('<br>')}</span>` : '<span class="pw-d">馬可走過很多地方，知道不少事情。每次買會聽到不一樣的消息。</span>',
    action: (it, W) => ({ label: '付錢', total: () => '<b>30</b> G', why: S.gold < 30 ? '錢不夠' : null, run: async () => {
      S.gold -= 30; sfx('coin');
      const mv = marcoVisit(), info = MARCO_INFO[mv.info % MARCO_INFO.length]; mv.info++;
      W.info = info.filter(x => typeof x === 'string');
      const extra = info.find(x => typeof x === 'object'); if (extra && extra.lore) bookLore(extra.lore);
      W.say('嘿嘿，謝啦。告訴你喔……');
    } }),
  };
}

// 店主的台詞
const SHOP_LINES = {
  smith: { buy: '「要什麼自己看。別亂摸，燙。」', sell: '「金屬、骨頭、裝備，我收。別的拿去給別人。」' },
  milo: { buy: '「師、師傅打的東西都在這裡！請慢慢看！」', sell: '「金屬、骨頭、裝備……師傅說這些可以收。」' },
  rosa: { buy: '「今天的菜很新鮮喔！」', sell: '「吃的、喝的、黏黏的東西，婆婆都收。」' },
  tavern: { buy: '「肚子餓了吧？坐，坐。」' },
  church: { buy: '「旅途需要的東西，這裡有一些。」' },
  marco: { buy: '「看看，看看！這次可是好貨。」', sell: '「戰利品我都收，價錢好說。」' },
};
const SHOP_THANKS = {
  smith: ['「嗯。」', '「拿去。用壞了再來。」', '「成交。」'],
  milo: ['「謝、謝謝惠顧！」', '「我、我有算對吧……？」'],
  rosa: ['「謝謝你呀！」', '「好孩子，多吃點。」'],
  tavern: ['「慢慢吃喔！」', '「謝謝惠顧！」'],
  church: ['「願光守護你。」'],
  marco: ['「成交！下次再來啊！」', '「嘿嘿，划算吧？」'],
};

// ---------- 商店 ----------
async function shopMenu(id) {
  const sh = SHOPS[id], n = shopNpc(id);
  const why = shopClosed(id);
  if (why) return say(null, [why]);
  if (sh.marco) marcoVisit();
  const W = {};   // 分頁共用的訊息出口（npcWindow 會換成真的）
  const proxy = { say: t => W.real && W.real.say(t) };
  const tabs = [tabBuy(id, proxy)];
  if (sh.buys || sh.marco) tabs.push(tabSell(id, proxy), tabBuyback(id, proxy));
  if (sh.services) tabs.push(tabRepair(n, proxy), tabSalvage(n, proxy));
  if (sh.marco) tabs.push(tabTrade(n, proxy), tabInfo(n, proxy));
  // 分頁裡的 W.pick／W.info 等狀態在 npcWindow 的 W 上；proxy 把 say 轉過去
  await npcWindow({ title: sh.name, npc: n, accent: id, money: pwShopMoney(id), tabs: tabs.map(t => wrapTab(t, W)) });
}
// 讓分頁拿到 npcWindow 真正的 W
const wrapTab = (t, holder) => ({ ...t,
  detail: (it, W) => { holder.real = W; return t.detail(it, W); },
  action: t.action && ((it, W) => { holder.real = W; return t.action(it, W); }),
  extra: t.extra,
});

// ---------- 教會 ----------
async function churchMenu(obj) {
  const elvin = S.npcs.find(n => n.id === 'elvin'), holder = {}, proxy = { say: t => holder.real && holder.real.say(t) };
  const tabs = [
    {
      name: '治療', sub: 'HP・MP', line: '「受了傷就來吧。倒下的人我會免費救起來。」',
      items: () => {
        const downed = S.party.filter(m => m.hp <= 0), cost = healCost(), poisoned = S.party.some(m => m.poison);
        return [{ label: '全部治好', right: `${cost} G`, off: !cost && !poisoned && !downed.length, k: 'all' }, { label: '只救起倒下的人', right: '免費', off: !downed.length, k: 'revive' }];
      },
      detail: it => `<span class="pw-d">${it.k === 'all' ? 'HP、MP 全部補滿，也會解毒。只算實際恢復的量。' : '倒下的人回到 1 HP。傷痕還在。'}</span><div class="pw-cmp">${S.party.map(m => { const st = heroStats(m);
        return `<span>${HEROES[m.id].name}</span><span>HP ${m.hp}/${st.hp}　MP ${m.mp}/${st.mp}${m.hp <= 0 ? '　<span class="down">瀕死</span>' : ''}${m.scars ? `　<span class="down">傷痕 ${m.scars}</span>` : ''}${m.poison ? '　<span class="down">中毒</span>' : ''}</span>`; }).join('')}</div>`,
      action: it => {
        const downed = S.party.filter(m => m.hp <= 0), cost = healCost(), poisoned = S.party.some(m => m.poison);
        if (it.k === 'revive') return { label: '救起來', total: () => '免費', why: downed.length ? null : '沒有人倒下', run: async () => { for (const m of downed) m.hp = 1; sfx('heal'); proxy.say('「……好了，站得起來嗎？」'); } };
        return { label: '治療', total: () => `奉獻 <b>${cost}</b> G`, why: !cost && !poisoned && !downed.length ? '大家都很健康' : S.gold < cost ? '奉獻金不夠（倒下的人可以免費救）' : null, run: async () => {
          S.gold -= cost; for (const m of S.party) { const st = heroStats(m); m.hp = st.hp; m.mp = st.mp; delete m.poison; }
          sfx('heal'); proxy.say('神父為大家祈禱，溫暖的光包住了身體……');
        } };
      },
    },
    {
      name: '清除傷痕', sub: '儀式', line: '「傷痕是靈魂上的裂縫。再多幾道，就算是我也救不回來了。」',
      items: () => { const list = S.party.filter(m => m.scars); const rows = list.map(m => ({ label: `${HEROES[m.id].name}　傷痕 ${m.scars}`, right: `${scarCost(m)} G`, who: [m] }));
        if (list.length > 1) rows.push({ label: '全部的人', right: `${list.reduce((t, m) => t + scarCost(m), 0)} G`, who: list }); return rows; },
      empty: '沒有人身上有傷痕。',
      detail: it => `<span class="pw-d">傷痕只有教會能清掉。傷痕越多、等級越高，儀式越貴。</span>`,
      action: it => { const cost = it.who.reduce((t, m) => t + scarCost(m), 0);
        return { label: '舉行儀式', total: () => `奉獻 <b>${cost}</b> G`, why: S.gold < cost ? '奉獻金不夠' : null, run: async () => {
          S.gold -= cost; for (const m of it.who) delete m.scars; sfx('levelup'); proxy.say(`神父低聲唸著禱詞……${it.who.map(m => HEROES[m.id].name).join('、')}身上的傷痕消失了。`);
        } }; },
    },
  ];
  if (!shopClosed('church')) tabs.push(tabBuy('church', proxy));
  tabs.push({
    name: '存檔', sub: '紀錄旅程', line: '「把旅途寫下來吧。願光指引你。」',
    items: () => [...[1, 2, 3].map(i => { const l = slotLabel(i); return { label: l.label, right: readSave(i) ? '' : '空', slot: i, sub: l.sub }; }),
      { label: '匯出存檔碼', right: '', code: 'export', sub: '把存檔變成一段文字，可以換電腦、換瀏覽器繼續玩' }, { label: '匯入存檔碼', right: '', code: 'import', sub: '貼上之前匯出的存檔碼' }],
    detail: it => `<b class="pw-n">${it.label}</b><span class="pw-d">${it.sub || ''}</span>`,
    action: (it, W) => {
      if (it.code === 'export') return { label: '匯出', run: () => W.suspend(exportCode) };
      if (it.code === 'import') return { label: '匯入', run: () => W.suspend(async () => {
        const d = await importCode(); if (!d) return;
        const slot = await choose('匯入的存檔要放在哪一格？', [1, 2, 3].map(slotLabel)); if (slot < 0) return;
        if (readSave(slot + 1) && await choose(`存檔 ${slot + 1} 已經有資料了，要覆蓋嗎？`, ['覆蓋', '取消']) !== 0) return;
        try { localStorage.setItem(saveKey(slot + 1), JSON.stringify(d)); await say(null, [`匯入完成，放在「存檔 ${slot + 1}」。`, '（要讀取的話：重新整理網頁，在標題畫面選「繼續」）']); }
        catch (e) { await say(null, ['存檔失敗了……']); }
      }) };
      return { label: '存在這裡', confirm: readSave(it.slot) ? '覆蓋這一格？' : null, run: async () => {
        if (writeSave(it.slot)) { sfx('levelup'); W.say(`已經存在「存檔 ${it.slot}」。願光指引你的旅途。`); }
        else W.say('存檔失敗了……（瀏覽器可能關閉了儲存功能，例如無痕模式）');
      } };
    },
  });
  await npcWindow({ title: '教會', npc: elvin, accent: 'church', money: () => `你的錢 <b>${S.gold}</b> G`, tabs: tabs.map(t => wrapTab(t, holder)) });
}

// ---------- 倉庫（村長家的儲藏室）----------
const STORE_CAP = 300, STORE_CHIPS = ['全部', '道具', '素材', '裝備'];
const storeOf = c => s => typeOf(s) !== 'key' && (c === 0 || bagTabOf(s) === c - 1);
function tabStore(put) {
  const from = () => put ? S.bag : S.storage, to = () => put ? S.storage : S.bag, cap = () => put ? STORE_CAP : bagCap();
  return {
    name: put ? '存進' : '拿出', sub: put ? '背包 → 倉庫' : '倉庫 → 背包',
    line: put ? '「東西放這裡就好，我幫你看著。」' : '「要拿什麼？自己找找看。」',
    chips: STORE_CHIPS,
    extra: () => put && S.bag.some(s => typeOf(s) === 'mat' && !s.lock) ? { label: '素材全部存進去', confirm: '再按一次：存進所有沒上鎖的素材', run: W => {
      let n = 0; for (const s of [...S.bag]) if (typeOf(s) === 'mat' && !s.lock) { const q = Math.min(s.n, roomFor(s, S.storage, STORE_CAP)); if (q > 0) { addItem({ ...s, n: q }, S.storage, STORE_CAP); removeFrom(s, q, S.bag); n += q; } }
      sfx('ok'); W && W.say && W.say(n ? `存進了 ${n} 個素材。` : '倉庫放不下了。');
    } } : null,
    items: c => sortBag(from().filter(storeOf(c))).map(s => ({ label: pwLabel(s), right: '×' + s.n + (put && s.lock ? '　上鎖' : ''), s })),
    empty: put ? '背包裡沒有可以存的東西。' : '倉庫裡沒有這一類的東西。',
    detail: it => { const same = list => list.filter(x => x.id === it.s.id && (x.q ?? 0) === (it.s.q ?? 0) && (x.g ?? 0) === (it.s.g ?? 0)).reduce((a, x) => a + x.n, 0);   // 同一個星級才算在一起
      return pwDetail(it.s, `<span class="pw-d">背包有 ${same(S.bag)}　倉庫有 ${same(S.storage)}</span>`); },
    action: (it, W) => {
      const s = it.s, room = roomFor(s, to(), cap());
      const why = !room ? (put ? '倉庫滿了' : typeOf(s) === 'scroll' ? '卷軸最多只能帶 5 張' : '背包滿了') : null;
      return { label: put ? '存進去' : '拿出來', ask: true, qty: why ? 0 : Math.min(s.n, room), total: () => '', why, run: async q => {
        addItem({ ...s, n: q }, to(), cap()); removeFrom(s, q, from()); sfx('ok');
        W.say(`${put ? '存進' : '拿出'}了 ${itemName(s)} ×${q}。`);
      } };
    },
  };
}
async function storageMenu() {
  S.storage = S.storage || [];
  const chief = S.npcs.find(n => n.id === 'chief') || null;
  await npcWindow({ title: '倉庫・村長家的儲藏室', npc: chief, accent: 'storage',
    money: () => `背包 <b>${usedSlots()}</b>/${bagCap()}<br><small>倉庫 ${usedSlots(S.storage)}/${STORE_CAP}</small>`,
    tabs: [tabStore(true), tabStore(false)] });
}
