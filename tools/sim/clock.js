// 模擬用：在遊戲程式載入「之前」先換掉時鐘和亂數（page.addInitScript）
//   SIM.mode = 'real'：照真實時間等待（驗證用的慢速版）
//   SIM.mode = 'virt'：假時鐘——每個等待照原本的秒數排先後，但不真的等，直接跳到下一個事件
//   SIM.rng：有設定時，Math.random 改用這條吃種子的亂數
(() => {
  const realST = window.setTimeout.bind(window), realCT = window.clearTimeout.bind(window);
  const realNow = performance.now.bind(performance), realRandom = Math.random, realRaf = window.requestAnimationFrame.bind(window);
  const SIM = window.__SIM = { mode: 'real', now: 0, q: [], seq: 1e9, rng: null, noRaf: false, steps: 0 };
  // 吃種子的亂數（mulberry32）
  SIM.makeRng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  Math.random = () => SIM.rng ? SIM.rng() : realRandom();
  performance.now = () => SIM.mode === 'virt' ? SIM.now : realNow();
  window.requestAnimationFrame = f => SIM.noRaf ? 0 : realRaf(f);
  // 假時鐘：排隊（時間一樣的照先來後到，跟瀏覽器一樣）
  const ch = new MessageChannel(); let kicked = false;
  const kick = () => { if (!kicked) { kicked = true; ch.port2.postMessage(0); } };
  ch.port1.onmessage = () => {
    kicked = false;
    const x = SIM.q.shift(); if (!x) return;
    if (x.t > SIM.now) SIM.now = x.t;
    SIM.steps++;
    try { if (typeof x.f === 'function') x.f(...x.a); } catch (e) { console.error(e); }
    if (SIM.q.length) kick();
  };
  window.setTimeout = (f, ms, ...a) => {
    if (SIM.mode !== 'virt') return realST(f, ms, ...a);
    const x = { t: SIM.now + Math.max(0, +ms || 0), id: ++SIM.seq, f, a };
    let i = SIM.q.length; while (i > 0 && SIM.q[i - 1].t > x.t) i--;   // 插在同時間的最後面
    SIM.q.splice(i, 0, x); kick();
    return x.id;
  };
  window.clearTimeout = id => {
    if (id > 1e9) { const i = SIM.q.findIndex(x => x.id === id); if (i >= 0) SIM.q.splice(i, 1); }
    else realCT(id);
  };
  // 等到排隊的事件全部跑完（換下一組之前清乾淨）
  SIM.drain = () => new Promise(res => {
    const chk = () => { if (SIM.mode === 'virt' ? !SIM.q.length : true) res(); else realST(chk, 0); };
    if (SIM.mode === 'virt') realST(chk, 0); else realST(res, 1500);
  });
  SIM.realWait = ms => new Promise(r => realST(r, ms));
})();
