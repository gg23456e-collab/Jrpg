// ============================================================
// 鍵盤游標：在畫面上的一塊區域裡，用方向鍵照「畫面位置」找最近的按鈕，Enter 等於點下去
// 用在：冒險手記的整頁（角色卡、換裝備、技能盤）、戰鬥結算的熟練度二選一
// 滑鼠一動，框就先藏起來（滑鼠和鍵盤都能完整操作）
// ============================================================
const KN = { box: null, el: null, sig: null, on: false, ring: null, ret: null };
// 特定畫面的固定走法（技能盤、隊伍頁）：rule(cur, dx, dy, box) 回傳要去的元素；回傳 null＝不動；undefined＝照一般的「找最近」
var KN_RULES = window.KN_RULES = window.KN_RULES || [];   // 有些檔案比這個檔先載入，所以用 window 共用
// 進到子畫面的按鈕（換裝備的格子、技能盤）：記起來，回來的時候游標停回這裡
const KN_RET = '[data-eqslot], [data-skopen]';
function knRet(box) {
  if (!KN.ret) return null;
  const f = knList(box).find(e => knSig(e) === KN.ret);
  if (f) KN.ret = null;
  return f || null;
}
// 滑鼠點的按鈕也當成游標的位置（之後改用鍵盤，從這裡繼續；不顯示框）
addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('button, [data-node]'), box = t && t.closest('#pw');
  if (!box) return;
  if (t.matches(KN_RET)) KN.ret = knSig(t);
  KN.box = box; KN.el = t; KN.sig = knSig(t);
}, true);
const knSig = e => e.tagName + '|' + [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + a.value).join(',');
function knList(box) {
  return [...box.querySelectorAll('button:not([disabled]), [data-node]')].filter(e => {
    if (e.closest('.hidden') || e.matches('#pw-close, #pw-up, #pw-down')) return false;   // 離開用 Esc；捲動用方向鍵
    const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  });
}
// 目前的游標（畫面重畫過的話，照同樣的 data-* 找回來）
function knCur(box) {
  if (KN.box !== box) return null;
  const l = knList(box); if (KN.el && l.includes(KN.el)) return KN.el;
  const f = KN.sig && l.find(e => knSig(e) === KN.sig);
  return f ? (KN.el = f) : null;
}
function knFocus(box, e) {
  KN.box = box; KN.el = e; KN.sig = e ? knSig(e) : null; KN.on = !!e;
  if (e) {
    if (e.scrollIntoView) e.scrollIntoView({ block: 'nearest' });
    e.dispatchEvent(new Event('mouseenter'));   // 換裝備：預覽數值
    e.dispatchEvent(new Event('kfocus', { bubbles: true }));   // 技能盤：顯示那一格的說明；清單：選那一列
  }
  knRing();
}
// 優先順序照 pref 裡寫的先後（不是照畫面上的先後）
const knStart = (box, pref) => { const l = knList(box); for (const q of (pref || '').split(',').map(x => x.trim()).filter(Boolean)) { const e = l.find(x => x.matches(q)); if (e) return e; } return l.find(e => !e.dataset.chip) || l[0]; };
// 往 (dx, dy) 的方向找最近的一個：正前方的距離＋偏離的距離 ×2.5
function knMove(box, dx, dy, pref) {
  const cur = knCur(box);
  if (!cur || !KN.on) { const s = cur || knRet(box) || knStart(box, pref || KN_PREF); if (s) { sfx('cursor'); knFocus(box, s); } return; }
  for (const f of KN_RULES) { const t = f(cur, dx, dy, box); if (t !== undefined) { if (t && t !== cur) { sfx('cursor'); knFocus(box, t); } return; } }
  const r = cur.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  // 優先順序：① 技能盤上有連線、且大致在那個方向的格子 ② 同一排／同一欄的（左右移動時高度有重疊）
  //           ③ 大致在那個方向（約 ±50°）的 ④ 那一側的任何一個；同一級裡選最近的
  const nb = (cur.dataset.nb || '').split(',');
  let best = null, bt = 9, bs = 1e9;
  for (const e of knList(box)) {
    if (e === cur) continue;
    const q = e.getBoundingClientRect(), vx = q.x + q.width / 2 - cx, vy = q.y + q.height / 2 - cy;
    const pr = vx * dx + vy * dy; if (pr <= 3) continue;
    const off = Math.abs(vx * dy - vy * dx), cone = off <= pr * 1.2;
    const lap = dx ? Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > Math.min(r.height, q.height) * 0.4
                   : Math.min(r.right, q.right) - Math.max(r.left, q.left) > Math.min(r.width, q.width) * 0.4;
    const tier = e.dataset.node && nb.includes(e.dataset.node) && cone ? 0 : lap ? 1 : cone ? 2 : 3;
    const sc = pr + off * 2.5;
    if (tier < bt || (tier === bt && sc < bs)) { bt = tier; bs = sc; best = e; }
  }
  if (best) { sfx('cursor'); knFocus(box, best); }
}
// Enter：點下去（游標還沒出現就回傳 false）
function knPress(box) {
  const e = KN.on && knCur(box); if (!e) return false;
  if (e.matches(KN_RET)) KN.ret = knSig(e);
  if (typeof e.click === 'function') e.click(); else e.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return true;
}
// 游標一開始（或畫面換了之後）優先放的位置
const KN_PREF = '[data-sktut], [data-cand], [data-unequip], [data-eqback], [data-node].sel, [data-pp], [data-eqslot]';
const KN_DIR = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
function knReset() { KN.box = KN.el = KN.sig = null; KN.on = false; knRing(); }
// 游標框：每幀跟著目標（目標可能因為重畫換了位置）
function knRing() {
  if (!KN.ring) { KN.ring = document.createElement('div'); KN.ring.id = 'kn-ring'; document.body.appendChild(KN.ring); }
  let e = KN.on && KN.box && knCur(KN.box);
  // 按下去之後畫面換了（例如進到換裝備清單）：游標自動放到新畫面上最合理的那個
  if (KN.on && KN.box && !e && !KN.box.closest('.hidden')) { e = knRet(KN.box) || knStart(KN.box, KN_PREF); if (e) { KN.el = e; KN.sig = knSig(e); } }
  if (!e || KN.box.closest('.hidden')) { KN.ring.style.display = 'none'; return; }
  const r = e.getBoundingClientRect(), round = e.tagName.toLowerCase() === 'g';
  const pad = round ? 1 : 3;
  Object.assign(KN.ring.style, { display: 'block', left: r.x - pad + 'px', top: r.y - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px', borderRadius: round ? '50%' : '7px' });
}
(function knLoop() { if (KN.on) knRing(); requestAnimationFrame(knLoop); })();
addEventListener('pointermove', () => { if (KN.on) { KN.on = false; knRing(); } }, { passive: true });

// 按鍵提示（只有電腦；手機用點的）：一定要會的只有三種，捷徑另外標
function knHint(t, act, mode) {
  let el = $('pw-keys');
  if (!el) { el = document.createElement('div'); el.id = 'pw-keys'; $('pw-money').before(el); }   // 放在標題列（錢的左邊）
  const k = (a, b, cls = '') => `<span class="${cls}"><kbd>${a}</kbd>${b}</span>`;
  let h;
  if (mode === 'qty') h = [k('←→', '±1'), k('↑↓', '±10'), k('Enter', '確定'), k('Esc', '取消')];
  else if (mode === 'confirm') h = [k('Enter', '確定'), k('Esc', '取消')];
  else {
    h = [k('方向鍵', '移動'), k('Enter', '確定'), k('Esc', '返回'), k('Q／E', '換分頁', 'sc')];
    if (t && t.hotkeyHint && t.hotkeyHint()) h.push(t.hotkeyHint());
  }
  el.innerHTML = h.join('');
}
