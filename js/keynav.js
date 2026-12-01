// ============================================================
// 鍵盤游標：在畫面上的一塊區域裡，用方向鍵照「畫面位置」找最近的按鈕，Enter 等於點下去
// 用在：冒險手記的整頁（角色卡、換裝備、技能盤）、戰鬥結算的熟練度二選一
// 滑鼠一動，框就先藏起來（滑鼠和鍵盤都能完整操作）
// ============================================================
const KN = { box: null, el: null, sig: null, on: false, ring: null };
const knSig = e => e.tagName + '|' + [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + a.value).join(',');
function knList(box) {
  return [...box.querySelectorAll('button:not([disabled]), [data-node]')].filter(e => {
    if (e.closest('.hidden')) return false;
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
    e.dispatchEvent(new Event('kfocus'));       // 技能盤：顯示那一格的說明
  }
  knRing();
}
const knStart = (box, pref) => (pref && box.querySelector(pref)) || knList(box).find(e => !e.dataset.chip) || knList(box)[0];
// 往 (dx, dy) 的方向找最近的一個：正前方的距離＋偏離的距離 ×2.5
function knMove(box, dx, dy, pref) {
  const cur = knCur(box);
  if (!cur || !KN.on) { const s = cur || knStart(box, pref || KN_PREF); if (s) { sfx('cursor'); knFocus(box, s); } return; }
  const r = cur.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  let best = null, bs = 1e9;
  for (const e of knList(box)) {
    if (e === cur) continue;
    const q = e.getBoundingClientRect(), vx = q.x + q.width / 2 - cx, vy = q.y + q.height / 2 - cy;
    const pr = vx * dx + vy * dy; if (pr <= 3) continue;
    const s = pr + Math.abs(vx * dy - vy * dx) * 2.5;
    if (s < bs) { bs = s; best = e; }
  }
  if (best) { sfx('cursor'); knFocus(box, best); }
}
// Enter：點下去（游標還沒出現就回傳 false）
function knPress(box) {
  const e = KN.on && knCur(box); if (!e) return false;
  if (typeof e.click === 'function') e.click(); else e.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return true;
}
// 游標一開始（或畫面換了之後）優先放的位置
const KN_PREF = '[data-cand], [data-unequip], [data-eqback], [data-node].sel, [data-pp], [data-eqslot]';
const KN_DIR = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
function knReset() { KN.box = KN.el = KN.sig = null; KN.on = false; knRing(); }
// 游標框：每幀跟著目標（目標可能因為重畫換了位置）
function knRing() {
  if (!KN.ring) { KN.ring = document.createElement('div'); KN.ring.id = 'kn-ring'; document.body.appendChild(KN.ring); }
  let e = KN.on && KN.box && knCur(KN.box);
  // 按下去之後畫面換了（例如進到換裝備清單）：游標自動放到新畫面上最合理的那個
  if (KN.on && KN.box && !e && !KN.box.closest('.hidden')) { e = knStart(KN.box, KN_PREF); if (e) { KN.el = e; KN.sig = knSig(e); } }
  if (!e || KN.box.closest('.hidden')) { KN.ring.style.display = 'none'; return; }
  const r = e.getBoundingClientRect(), round = e.tagName.toLowerCase() === 'g';
  const pad = round ? 1 : 3;
  Object.assign(KN.ring.style, { display: 'block', left: r.x - pad + 'px', top: r.y - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px', borderRadius: round ? '50%' : '7px' });
}
(function knLoop() { if (KN.on) knRing(); requestAnimationFrame(knLoop); })();
addEventListener('pointermove', () => { if (KN.on) { KN.on = false; knRing(); } }, { passive: true });
