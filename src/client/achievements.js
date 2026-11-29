// 隱藏成就與職稱。純資料與規則：存檔、畫面提示由呼叫端傳進來（方便測試）。
// 設計原則：每個成就都要「一個人、任何時段」都拿得到，否則董事長永遠升不上去。
// 架構參考 meme 專案 src/main.js 的 ACH / RANKS / Ach（73c338c）。

export const ACH = [
  // 出手
  { id: 'first', name: '第一巴掌', desc: '打出第一下', hint: '點一下畫面就好。' },
  { id: 'combo30', name: '手速驚人', desc: '連打 30 下', hint: '手不要停。' },
  { id: 'combo100', name: '停不下來', desc: '連打 100 下', hint: '真的不要停。' },
  { id: 'sweep', name: '一輪清場', desc: '一輪把三個人都打倒', hint: '三個都打倒看看。' },
  { id: 'round5', name: '加班到天亮', desc: '打到第 5 輪', hint: '一輪又一輪…' },
  { id: 'k1000', name: '千手觀音', desc: '一天出手 1000 下', hint: '今天的手還很有力。' },
  { id: 'allKO', name: '什麼場面沒見過', desc: '看過每一種 KO 結局', hint: '每種武器打倒人的方式都不一樣，換把武器試試。' },
  // 古菇顧
  { id: 'talk', name: '有效溝通', desc: '打斷古菇顧講話 10 次', hint: '他講到一半的時候，賞他一巴掌。' },
  { id: 'allRant', name: '本日工作效率提升 100%', desc: '古菇顧的每一句訓話都打斷過', hint: '他訓話的每一句，都別讓他講完。' },
  { id: 'hat', name: '官威掃地', desc: '把古菇顧的官帽打飛', hint: '那頂帽子看起來戴得不太牢。' },
  // 羊駝
  { id: 'bald', name: '羊毛出在羊身上', desc: '把羊駝的毛打光', hint: '毛茸茸的，打久了會怎樣？' },
  { id: 'reason', name: '我有理由', desc: '打斷羊駝的「我沒有要聽你的理由」', hint: '老闆說不想聽理由的時候，換你不想聽。' },
  // 柿子
  { id: 'bsod', name: '重開機也沒用', desc: '把柿子打到藍屏', hint: '一直打，總會當機的。' },
  { id: 'ticket', name: '工單已結案', desc: '打斷柿子的「工單呢？」', hint: '他跟你要工單的時候。' },
  // 武器
  { id: 'kin', name: '物傷其類', desc: '用雞毛撢子打古菇顧', hint: '拿一把雞毛靠近他。' },
  { id: 'charged', name: '電好電滿', desc: '用電蚊拍打倒對手', hint: '電蚊拍不只能打蚊子。' },
  { id: 'dusterBald', name: '撢到禿', desc: '把雞毛撢子打到一根毛都不剩', hint: '雞毛撢子也是會掉毛的。' },
];

// 職稱：照解鎖的百分比升官。min：至少要解鎖幾個
export const RANKS = [
  { name: '實習生', pct: 0 },
  { name: '試用期員工', pct: 0, min: 1 },
  { name: '正職員工', pct: 0.15 },
  { name: '資深專員', pct: 0.3 },
  { name: '小組長', pct: 0.45 },
  { name: '經理', pct: 0.6 },
  { name: '協理', pct: 0.75 },
  { name: '總經理', pct: 0.9 },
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

const RANT_LINES_NEEDED = 'allRant';
const INTERRUPTS_NEEDED = 10;

// store：{ load(): object|null, save(data) }；onUnlock(a, rankBefore, rankAfter)
// rantLines：古菇顧的訓話清單（判斷「每一句都打斷過」）
// koTypes：要看過的 KO 結局（判斷「每一種都看過」；存檔裡不在清單上的舊結局不算）
export function createAch({ store, rantLines, koTypes = /** @type {string[]} */ ([]), list = ACH, onUnlock = () => {} }) {
  let d = null;
  let dirty = false;
  const load = () => {
    if (d) return d;
    try { d = store.load(); } catch { d = null; }
    if (!d || typeof d !== 'object') d = {};
    if (!d.got || typeof d.got !== 'object') d.got = {};
    if (typeof d.cuts !== 'number') d.cuts = 0;
    if (!Array.isArray(d.lines)) d.lines = [];
    if (!Array.isArray(d.kos)) d.kos = [];
    return d;
  };
  const api = {
    list,
    total: () => list.length,
    has: (id) => !!load().got[id],
    count: () => list.filter((a) => load().got[a.id]).length,
    rank: () => rankOf(api.count(), list.length),
    unlock(id, when = new Date().toISOString().slice(0, 10)) {
      const a = list.find((x) => x.id === id);
      if (!a || api.has(id)) return false;
      const before = api.rank();
      load().got[id] = when;
      dirty = true;
      api.flush(); // 解鎖很少發生，馬上存
      onUnlock(a, before, api.rank());
      return true;
    },
    // 打斷某個角色講到一半的話（話已經講完再打不算）
    interrupt(kind, text) {
      load();
      if (kind === 'marketer') {
        d.cuts++;
        dirty = true;
        if (rantLines.includes(text) && !d.lines.includes(text)) d.lines.push(text);
        if (d.cuts >= INTERRUPTS_NEEDED) api.unlock('talk');
        if (rantLines.length && rantLines.every((l) => d.lines.includes(l))) api.unlock(RANT_LINES_NEEDED);
      }
      if (kind === 'alpaca' && text === '我沒有要聽你的理由') api.unlock('reason');
      if (kind === 'persimmon' && text === '工單呢？') api.unlock('ticket');
    },
    // 看過哪幾種 KO 結局；清單上的每一種都看過就解鎖
    sawKO(type) {
      load();
      if (!d.kos.includes(type)) { d.kos.push(type); dirty = true; }
      if (koTypes.length && koTypes.every((t) => d.kos.includes(t))) api.unlock('allKO');
    },
    // 計數器（打斷幾次、打斷過哪幾句）平常只記在記憶體，定時或離開頁面時再存
    flush() {
      if (!dirty || !d) return;
      dirty = false;
      try { store.save(d); } catch { /* 存不了就算了 */ }
    },
    progress: () => ({ cuts: load().cuts, lines: load().lines.length, rantTotal: rantLines.length, kos: koTypes.filter((t) => load().kos.includes(t)).length, koTotal: koTypes.length }),
  };
  return api;
}
