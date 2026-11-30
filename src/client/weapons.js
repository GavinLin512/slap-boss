// 武器：資料與純規則（沒有畫面、沒有 DOM，方便測試）。
// 武器只改外觀、音效和特效，每一下都一樣算一下、一樣的傷害；KO 結局由打倒時拿的武器決定。
import { Grid } from './sprites.js';

// ko：用這把武器打倒時的結局。line：打到第幾下時喊的台詞（LINES[角色][line]）
export const WEAPONS = [
  { id: 'hand', label: '手', icon: 'hand', ko: 'rocket', pops: ['啪', '啪！', '啪啪'], line: 'hit' },
  { id: 'swatter', label: '電蚊拍', icon: 'swatterIcon', ko: 'bolt', pops: ['滋！', '啪滋！', '滋滋滋！'], line: 'swat' },
  { id: 'duster', label: '雞毛撢子', icon: 'dusterIcon', ko: 'truck', pops: ['咻—啪！', '啪！', '咻咻！'], line: 'whip' },
  { id: 'keyboard', label: '鍵盤', icon: 'keyboard', ko: 'kb', pops: ['喀！', '喀喀喀！', 'Enter！'], line: 'kbd' },
  { id: 'knife', label: '菜刀', icon: 'knifeIcon', ko: 'knife', pops: ['唰！', '唰唰！', '咻唰！'], line: 'knife' },
  { id: 'slipper', label: '藍白拖', icon: 'slipper', ko: 'smash', pops: ['啪！', '拖鞋伺候！', '啪啪！'], line: 'slipper' },
  // 成就和彩蛋全部集滿的永久獎勵
  { id: 'gold', label: '黃金拖', icon: 'goldSlipper', ko: 'smash', pops: ['啪！', '金啪！', '啪啪'], line: 'slipper', reward: true },
];

// 結局的名字（環狀選單中間的說明）
export const KO_NAME = { rocket: '沖天炮', bolt: '雷劈', truck: '卡車輾過', kb: '鍵盤砸頭', knife: '處理完畢', smash: '拍扁' };
// 結局 → 被打倒時講的台詞（LINES[角色][key]）
export const FIN_LINE = { rocket: 'rocket', bolt: 'zap', truck: 'truck', kb: 'bumps', knife: 'shaved', smash: 'smash' };

// 「什麼場面沒見過」要看過的結局：只算不用獎勵武器就拿得到的。
// 黃金拖要全成就解鎖才有，如果某種結局只有黃金拖打得出來，就永遠升不上董事長。
export const KO_TYPES = [...new Set(WEAPONS.filter((w) => !w.reward).map((w) => w.ko))];

// ---------------- 鍵盤：講話變亂碼 ----------------
// 取自 meme 專案 src/main.js 的 garble（73c338c）：整句換成亂打的字，或是把原本的台詞打成注音錯字
const MASH = ['asdfghjkl;', 'ㄅㄆㄇㄈㄉㄊ', 'qwertyuiop', '我4你ㄉ主管', 'ㄏㄏㄏㄏ', 'zxcvbnm,./', '!@#$%^&*', 'ㄚㄚㄚㄚㄚ', 'jjjjjjjjjjj', 'Ctrl+Alt+Del'];
const MASH_SUB = { 的: 'ㄉ', 是: '4', 了: 'ㄌ', 嗎: 'ㄇ', 你: 'ㄋ', 我: '偶', 這: 'ㄓ', 就: 'ㄐ', 不: 'ㄅ', 好: 'ㄏ' };
const MASH_CHARS = Array.from('ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒasdfjkl;qwer#@!?');
export function garble(text, rnd = Math.random) {
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  if (rnd() < 0.35) return pick(MASH);
  return Array.from(text).map((c) => MASH_SUB[c] || (c.trim() && rnd() < 0.35 ? pick(MASH_CHARS) : c)).join('');
}

// ---------------- 菜刀：羊駝剃毛、柿子削皮、古菇顧剃羽毛 ----------------
export const CUT_MAX = 4;
const CUT_PER_LEVEL = 3; // 每 3 刀處理一級，12 刀處理完
// 沒有刀數（例如排行榜畫的「被打過的樣子」）當成 0 刀；不然會算出 NaN，羊駝的毛會畫成一整塊
export const cutLevel = (cuts) => Math.min(CUT_MAX, Math.floor((cuts || 0) / CUT_PER_LEVEL));

// 柿子削掉皮之後的果肉：原本的皮色（亮、暗、反光）各自換成淡黃的果肉色
const FLESH = { O: '#ffd58f', q: '#e9a95c', y: '#fff0c4' };
const PEEL_TO = [0, 20, 23, 26, 99]; // 每一級削到第幾列（從頭頂往下一圈一圈削；第 13 列以上被頭髮蓋住，看不到）
export function peel(g, level) {
  if (!level) return g;
  const lim = PEEL_TO[Math.min(CUT_MAX, level)];
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const c = g.get(x, y);
      if (FLESH[c] && y <= lim + ((x * 7) % 3) - 1) g.set(x, y, FLESH[c]); // 削皮的邊緣參差不齊
    }
  }
  return g;
}

// 古菇顧的羽毛顏色（sprites.js 的 DV，沒有匯出，照抄過來；sprites.js 更新時要一起對）
// 一級一級剃：胸口 → 頭 → 翅膀 → 尾巴。剃掉的地方變成粉紅色的皮，還有雞皮疙瘩
export const DOVE_FEATHERS = [
  ['#dcae9e', '#bc8d80'], // 胸口
  ['#aba3b0', '#8a8191', '#d3ccd6'], // 頭
  ['#a07f64', '#7d5f4a', '#5c4434'], // 翅膀（含魚鱗紋）
  ['#6e5e58', '#524540', '#f1ebe4'], // 尾巴
];
const SKIN = '#f7cfc0', SKIN_SH = '#dea093', GOOSE = '#e7a898';
const DARK = new Set(['#bc8d80', '#8a8191', '#7d5f4a', '#5c4434', '#6e5e58', '#524540']);
export function pluck(g, level) {
  if (!level) return g;
  const off = new Set(DOVE_FEATHERS.slice(0, Math.min(CUT_MAX, level)).flat());
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const c = g.get(x, y);
      if (!off.has(c)) continue;
      g.set(x, y, DARK.has(c) ? SKIN_SH : (x * 3 + y * 5) % 7 === 0 ? GOOSE : SKIN);
    }
  }
  return g;
}

// 菜刀的效果疊在 build() 做好的圖上；X 光、黑炭、被輾扁的圖不處理
export function decorate(g, kind, opts) {
  if (opts.xray || opts.char || opts.runover) return g;
  if (kind === 'persimmon' && opts.peel) peel(g, opts.peel);
  if (kind === 'marketer' && opts.pluck) pluck(g, opts.pluck);
  return g;
}

// 削下來的柿子皮（噴出去的小碎片）
function peelStrip() {
  const g = new Grid(10, 7);
  g.stamp(0, 0, ['...OOO....', '..OqqqO...', '.Oq...qO..', '.Oq....qO.', '..O.....O.', '.........O']);
  g.outline();
  return g;
}
export const EXTRA_SPRITES = { peelStrip };
