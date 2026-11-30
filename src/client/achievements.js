// 隱藏成就、彩蛋與職稱。純資料與規則：存檔、畫面提示由呼叫端傳進來（方便測試）。
// 設計原則：
// - 職稱只看「打多少、打多快」：成就都是出手次數、連打、打倒幾個，任何人打得夠多就拿得到。
// - 彩蛋（egg）是換武器才拿得到的，引導大家試試各種武器和 KO 結局；不算進職稱。
// - 成就和彩蛋全部集滿，送黃金拖。
// 架構參考 meme 專案 src/main.js 的 ACH / RANKS / Ach（73c338c）。

export const ACH = [
  // 出手次數
  { id: 'first', name: '第一巴掌', desc: '打出第一下', hint: '點一下畫面就好。' },
  { id: 'k1000', name: '千手觀音', desc: '一天出手 1000 下', hint: '今天的手還很有力。' },
  // 手速
  { id: 'combo30', name: '手速驚人', desc: '連打 30 下', hint: '手不要停。' },
  { id: 'combo100', name: '停不下來', desc: '連打 100 下', hint: '真的不要停。' },
  // 打倒幾個
  { id: 'sweep', name: '一輪清場', desc: '一輪把三個人都打倒', hint: '三個都打倒看看。' },
  { id: 'round5', name: '加班到天亮', desc: '打到第 5 輪', hint: '一輪又一輪…' },
  // 打到一定程度就會看到
  { id: 'hat', name: '官威掃地', desc: '把古菇顧的官帽打飛', hint: '那頂帽子看起來戴得不太牢。' },
  { id: 'bald', name: '羊毛出在羊身上', desc: '把羊駝的毛打光', hint: '毛茸茸的，打久了會怎樣？' },
  { id: 'bsod', name: '重開機也沒用', desc: '把柿子打到藍屏', hint: '一直打，總會當機的。' },
  // 彩蛋：換武器才拿得到，不算進職稱
  { id: 'kin', name: '物傷其類', desc: '用雞毛撢子打古菇顧', hint: '拿一把雞毛靠近他。', egg: true },
  { id: 'charged', name: '電好電滿', desc: '用電蚊拍打倒對手', hint: '電蚊拍不只能打蚊子。', egg: true },
  { id: 'dusterBald', name: '撢到禿', desc: '把雞毛撢子打到一根毛都不剩', hint: '雞毛撢子也是會掉毛的。', egg: true },
  { id: 'allKO', name: '什麼場面沒見過', desc: '看過每一種 KO 結局', hint: '每種武器打倒人的方式都不一樣，換把武器試試。', egg: true },
];

// 職稱：照解鎖成就（不含彩蛋）的比例升官，每一級 1/8。min：至少要解鎖幾個
// 每一級的間隔一樣大，所以只要成就有 8 個以上，每個職稱都升得到
export const RANKS = [
  { name: '實習生', pct: 0 },
  { name: '試用期員工', pct: 0, min: 1 },
  { name: '正職員工', pct: 2 / 8 },
  { name: '資深專員', pct: 3 / 8 },
  { name: '小組長', pct: 4 / 8 },
  { name: '經理', pct: 5 / 8 },
  { name: '協理', pct: 6 / 8 },
  { name: '總經理', pct: 7 / 8 },
  { name: '董事長', pct: 1 },
];
const rankNeed = (r, total) => Math.max(r.min ?? 0, Math.ceil(r.pct * total - 1e-9));
export function rankOf(n, total) {
  let i = 0;
  RANKS.forEach((r, j) => {
    if (n >= rankNeed(r, total)) i = j;
  });
  return i;
}
export const titleName = (i) => (RANKS[i] || RANKS[0]).name;

// store：{ load(): object|null, save(data) }；onUnlock(a, rankBefore, rankAfter)
// koTypes：要看過的 KO 結局（判斷「每一種都看過」；存檔裡不在清單上的舊結局不算）
// 舊存檔裡已經拿掉的成就（例如打斷台詞那幾個）不在清單上，自然不算數
export function createAch({ store, koTypes = /** @type {string[]} */ ([]), list = ACH, onUnlock = () => {} }) {
  let d = null;
  let dirty = false;
  const load = () => {
    if (d) return d;
    try { d = store.load(); } catch { d = null; }
    if (!d || typeof d !== 'object') d = {};
    if (!d.got || typeof d.got !== 'object') d.got = {};
    if (!Array.isArray(d.kos)) d.kos = [];
    return d;
  };
  const ranked = list.filter((a) => !a.egg);
  const eggs = list.filter((a) => a.egg);
  const has = (id) => !!load().got[id];
  const api = {
    list: ranked,
    eggs,
    has,
    // total、count、rank 只算成就，不含彩蛋
    total: () => ranked.length,
    count: () => ranked.filter((a) => has(a.id)).length,
    rank: () => rankOf(api.count(), ranked.length),
    eggCount: () => eggs.filter((a) => has(a.id)).length,
    // 成就和彩蛋全部集滿（黃金拖）
    all: () => list.every((a) => has(a.id)),
    unlock(id, when = new Date().toISOString().slice(0, 10)) {
      const a = list.find((x) => x.id === id);
      if (!a || has(id)) return false;
      const before = api.rank();
      load().got[id] = when;
      dirty = true;
      api.flush(); // 解鎖很少發生，馬上存
      onUnlock(a, before, api.rank());
      return true;
    },
    // 看過哪幾種 KO 結局；清單上的每一種都看過就解鎖
    sawKO(type) {
      load();
      if (!d.kos.includes(type)) { d.kos.push(type); dirty = true; }
      if (koTypes.length && koTypes.every((t) => d.kos.includes(t))) api.unlock('allKO');
    },
    // 看過的結局平常只記在記憶體，定時或離開頁面時再存
    flush() {
      if (!dirty || !d) return;
      dirty = false;
      try { store.save(d); } catch { /* 存不了就算了 */ }
    },
    progress: () => ({ kos: koTypes.filter((t) => load().kos.includes(t)).length, koTotal: koTypes.length }),
  };
  return api;
}
