// 來源：meme 專案 src/sprites.js（commit 73c338c，v0.5.1）原樣複製。要更新請整份從 meme 重新複製，不要只在這裡改。
// 像素圖繪製：所有角色以 32x32 格子程式化繪製，描邊自動產生。
// 純資料模組，瀏覽器與 Node（預覽圖腳本）共用。

export const SIZE = 32;

export const PAL = {
  o: '#3b2340', // 描邊（深紫）
  e: '#2a1830', // 眼睛線條
  h: '#ffffff', // 白 / 反光
  // 羊駝
  w: '#f6eedb', W: '#d9c6a0', s: '#e3c08f', S: '#b98f5c',
  n: '#f2c4b4', N: '#d79a8c', t: '#fffbe8', p: '#f29aa8',
  r: '#e04848', R: '#a32a3a',
  // 柿子
  O: '#f5892a', q: '#c95e1c', y: '#ffc070', g: '#62b047', G: '#2f7030',
  k: '#26263a', l: '#cfe6ff', b: '#3d6fe0', D: '#284c9e', B: '#e9edf2',
  d: '#6b3b2a', c: '#c06a2c', C: '#8a4520',
  K: '#1d1a24', Z: '#4d4760', // 黑色馬桶蓋
  // 原清朝人用的顏色（部分道具、特效也有用到）
  f: '#f3c9a2', F: '#cf9672', a: '#a9aeb8', A: '#767c89', L: '#dde1e8', u: '#858c98',
  U: '#5c626e', H: '#f7f7f4', m: '#ff2b2b', Y: '#ffd84a',
  // 清朝官服：深藍袍、海水紋、朝珠
  j: '#34457a', J: '#212c52', i: '#45598f', v: '#8cc0ee', V: '#3e6fb8', x: '#f0a040', X: '#a8582a',
  // 花翎：深墨綠、近黑綠、翎眼的暗青色
  P: '#22382c', Q: '#111b15', M: '#2e6a64',
  // 廚餘：混濁的褐色糊糊（中 / 暗 / 亮）、爛掉的菜葉綠
  T: '#9a7d45', I: '#5f4a24', z: '#c4ab6c', E: '#6e9a3a',
};

export class Grid {
  constructor(w = SIZE, h = SIZE) {
    this.w = w;
    this.h = h;
    this.p = new Array(w * h).fill(null);
  }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (this.inb(x, y)) this.p[y * this.w + x] = c;
  }
  get(x, y) { return this.inb(x, y) ? this.p[y * this.w + x] : null; }
  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
  }
  // 橢圓（pow > 2 會比較方），光源在左上
  blob(cx, cy, rx, ry, c, { shade, hi, pow = 2, clip } = {}) {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (Math.abs(dx) ** pow + Math.abs(dy) ** pow > 1) continue;
        if (clip && !clip(x, y)) continue;
        let col = c;
        if (shade && dx * 0.55 + dy * 0.8 > 0.5) col = shade;
        if (hi && -dx * 0.6 - dy * 0.8 > 0.62) col = hi;
        this.set(x, y, col);
      }
    }
  }
  line(x0, y0, x1, y1, c) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // 字串貼圖：'.' 跳過，'_' 擦除
  stamp(x, y, rows) {
    rows.forEach((row, j) => {
      [...row].forEach((ch, i) => {
        if (ch === '.') return;
        this.set(x + i, y + j, ch === '_' ? null : ch);
      });
    });
  }
  outline(c = 'o') {
    const add = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== null) continue;
        const nb = [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)];
        if (nb.some((v) => v !== null && v !== c)) add.push([x, y]);
      }
    }
    for (const [x, y] of add) this.set(x, y, c);
  }
  bounds() {
    let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) === null) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return { x0, y0, x1, y1 };
  }
  // 顏色可以是 8 碼的 #rrggbbaa（半透明，例如泡泡的膜）
  toRGBA() {
    const out = new Uint8ClampedArray(this.w * this.h * 4);
    this.p.forEach((c, i) => {
      if (c === null) return;
      const hex = PAL[c] || c;
      out[i * 4] = parseInt(hex.slice(1, 3), 16);
      out[i * 4 + 1] = parseInt(hex.slice(3, 5), 16);
      out[i * 4 + 2] = parseInt(hex.slice(5, 7), 16);
      out[i * 4 + 3] = hex.length > 7 ? parseInt(hex.slice(7, 9), 16) : 255;
    });
    return out;
  }
}

// 共用眼睛（3x3 框，左上角為 x,y）。三隻都是「半睜不屑眼」，擺在一起才像同一組。
const EYES = {
  normal: ['...', 'eee', 'hee'],
  blink: ['...', '...', 'eee'],
  ouch: ['ee.', '..e', 'ee.'],
  ouchL: ['.ee', 'e..', '.ee'],
  dizzy: ['e.e', '.e.', 'e.e'],
  shock: ['.e.', 'ehe', '.e.'],
  happy: ['...', '.e.', 'e.e'],
  cry: ['ee.', '..e', 'l.l'], // 眼睛擠成 > 、眼淚往下掉（被馬桶吸盤甩到崩潰）
  cryL: ['.ee', 'e..', 'l.l'],
};
function eye(g, x, y, face, left = false) {
  let key = face;
  if ((face === 'ouch' || face === 'cry') && left) key = face + 'L';
  if (!EYES[key]) key = 'normal';
  g.stamp(x, y, EYES[key]);
}
const OPEN_MOUTH = ['ouch', 'shock', 'dizzy', 'cry'];

function cream(g, cx, cy, rx, ry) {
  g.blob(cx, cy, rx, ry, 'h', { shade: 'B' });
  g.set(cx - rx * 0.5, cy + ry + 0.5, 'h');
  g.set(cx - rx * 0.5, cy + ry + 1.5, 'h');
  g.set(cx + rx * 0.4, cy + ry + 0.5, 'h');
  g.set(cx - 1, cy - ry + 0.2, 'r'); // 櫻桃
}

// 頭髮圖層依 sway（像素）逐列錯位後疊上去：離髮根 rootY 越遠位移越大，做出飄動感
function addHair(g, hair, sway, rootY, span) {
  for (let y = 0; y < hair.h; y++) {
    const dx = Math.round(sway * Math.min(1, Math.abs(y - rootY) / span));
    for (let x = 0; x < hair.w; x++) {
      const c = hair.get(x, y);
      if (c !== null) g.set(x + dx, y, c);
    }
  }
}

// ---------------- 羊駝（老闆）：身體側面、頭轉正面 ----------------
export const ALPACA_MOUTH = { x: 21, y: 14 };

// 臉腫：兩頰鼓起來，level 1~3，第 3 級會腫出臉的輪廓
function swollen(g, cheeks, level) {
  if (level <= 0) return;
  for (const [cx, cy] of cheeks) g.blob(cx, cy, 0.9 + level * 0.55, 0.8 + level * 0.4, 'p', { shade: 'r' });
}

// 濕透：一條條往下垂的濕頭髮
function wetStrands(h, xs, y0, len, c) {
  xs.forEach((x, i) => h.line(x, y0, x, y0 + len - (i % 2), c));
}

// 招牌飛機頭：高聳蓬鬆、往一側掃下來蓋住左眼。剃毛時一起被剃短。濕掉時整個塌下來。
function alpacaHair(wool, wet) {
  const h = new Grid();
  if (wet && wool >= 1) {
    h.blob(20.6, 7.4, 5.4, 2.2, 'W', { shade: 'S' });
    wetStrands(h, [16, 18, 20, 22, 24], 8, wool >= 3 ? 5 : 3, 'W');
    return h;
  }
  if (wool >= 3) {
    h.blob(19.4, 5.6, 5.4, 3.4, 'w', { shade: 'W' }); // 蓬鬆主體
    h.blob(21.2, 3, 3.2, 2.4, 'w'); // 往上翹的飛機頭
    h.blob(23.4, 2, 1.6, 1.3, 'w');
    h.blob(18, 9.6, 2.5, 2.8, 'w', { shade: 'W' }); // 往下掃、蓋住左眼的瀏海
    h.blob(15.8, 12, 1.3, 1.6, 'w');
    h.line(15, 7, 19, 3, 'W');
    h.line(17, 8, 21, 4, 'W');
    h.set(19, 2, 'h');
    h.set(20, 1, 'h');
    h.set(21, 1, 'h');
  } else if (wool === 2) {
    h.blob(19.6, 6.2, 5, 2.8, 'w', { shade: 'W' });
    h.blob(18, 9.6, 2.4, 2.6, 'w', { shade: 'W' });
  } else if (wool === 1) {
    h.blob(20.5, 7, 3.4, 1.8, 'w', { shade: 'W' });
  }
  return h;
}

function alpaca(o) {
  const { frame = 0, face = 'normal', wool: woolLevel = 4, cream: hasCream = false, sway = 0, swell = 0, wet = false } = o;
  const g = new Grid();
  const naked = woolLevel <= 0;
  // 濕掉時毛貼在身上，看起來瘦一圈
  const wool = wet ? Math.min(woolLevel, 1) : woolLevel;
  const W1 = naked ? 'n' : (wet ? 'W' : 'w');
  const W2 = naked ? 'N' : (wet ? 'S' : 'W');

  // 腳
  [7, 10, 16, 19].forEach((lx, i) => {
    const alt = frame === 1 && i % 2 === 0;
    const x = lx + (alt ? 1 : 0);
    const bottom = alt ? 29 : 30;
    g.rect(x, 25, 2, bottom - 25 + 1, i < 2 ? 'S' : 's');
    g.rect(x, bottom, 2, 1, 'd');
  });

  // 尾巴
  if (naked) g.blob(5.5, 21.5, 1.3, 1.3, 'n');
  else g.blob(4.5, 21, 2, 2, W1, { shade: W2 });

  // 身體 + 毛球
  if (naked) {
    g.blob(14, 23.5, 7, 3.6, 'n', { shade: 'N' });
  } else {
    g.blob(14, 23, 8 + wool * 0.3, 4.4 + wool * 0.12, W1, { shade: W2 });
    const bumps = [[10.5, 18.6], [14.5, 18.2], [7, 19.6], [5, 22.2], [21.4, 21.6], [6.6, 25.8], [12, 27.4], [17.2, 27.2], [18, 19]];
    bumps.slice(0, Math.round(wool * 2.25)).forEach(([bx, by]) => g.blob(bx, by, 2.1, 2.1, W1, { shade: W2 }));
  }

  // 長脖子
  if (naked) {
    g.rect(19, 13, 4, 9, 'n');
    g.rect(22, 13, 1, 9, 'N');
  } else {
    g.rect(18, 13, 6, 9, 'w');
    g.rect(23, 13, 1, 9, 'W');
  }

  // 耳朵（往兩側翹）
  g.stamp(14, 6, ['ss..', 'sss.', '..ss']);
  g.stamp(24, 6, ['..ss', '.sss', 'ss..']);

  // 正面的臉
  g.blob(21, 12, 4.6, 4.2, 's', { shade: 'S' });
  g.outline();

  // 紅領帶
  g.stamp(19, 16, ['.RR.', '.rr.', '.rr.', 'rrrr', '.rr.']);

  // 五官（左眼平常被瀏海蓋住，頭髮甩開或剃光才看得到）
  eye(g, 22, 9, face);
  eye(g, 17, 9, face, true);
  g.set(20, 13, 'e');
  g.set(22, 13, 'e');
  if (OPEN_MOUTH.includes(face)) {
    g.rect(20, 14, 3, 2, 'e');
    g.set(21, 14, 't');
    g.set(22, 14, 't');
  } else {
    g.line(20, 14, 22, 14, 'e');
    g.set(21, 15, 't'); // 暴牙
    g.set(22, 15, 't');
  }
  g.set(24, 13, 'p');
  g.set(25, 13, 'p');
  if (face === 'happy') g.set(18, 13, 'p');
  swollen(g, [[18, 13.3], [24.6, 13.3]], swell);

  addHair(g, alpacaHair(woolLevel, wet), wet ? Math.round(sway / 3) : sway, 8, 6);
  if (wet) [[17, 15], [23, 14], [11, 27], [19, 26]].forEach(([x, y]) => g.set(x, y, 'l'));
  if (hasCream) cream(g, 21, 11.5, 4.4, 3);
  g.outline();
  return g;
}

// ---------------- 柿子（資訊部主管）：正面、黑色馬桶蓋 ----------------
function persimmon(o) {
  const { frame = 0, face = 'normal', flat = false, glint = false, cream: hasCream = false, sway = 0, swell = 0, wet = false, crack = false } = o;
  if (flat) return persimmonFlat(sway);
  const g = new Grid();
  const lift = frame === 1 ? 1 : 0;

  // 腳、手
  g.blob(11.5, 28.6 - lift, 2.6, 1.6, 'd');
  g.blob(20.5, 28.6, 2.6, 1.6, 'd');
  g.blob(3.8, 20, 2, 2.6, 'O', { shade: 'q' });
  g.blob(28.2, 20 - lift, 2, 2.6, 'O', { shade: 'q' });

  // 身體（偏方的圓）
  g.blob(16, 19, 12, 9.2, 'O', { shade: 'q', hi: 'y', pow: 2.4 });

  // 頭頂留一小截蒂頭，看得出是柿子
  g.rect(15, 5, 2, 4, 'G');
  g.blob(18.8, 6.4, 2, 1, 'g', { shade: 'G' });
  g.outline();

  // 眼鏡
  for (const lx of [6, 18]) {
    g.rect(lx, 14, 8, 6, 'k');
    g.rect(lx + 1, 15, 6, 4, 'l');
    g.set(lx + 1, 15, 'h');
  }
  g.rect(14, 15, 4, 1, 'k');
  eye(g, 8, 15, face, true);
  eye(g, 20, 15, face);
  if (glint) {
    g.set(10, 15, 'h'); g.set(11, 15, 'h'); g.set(11, 16, 'h');
    g.set(22, 15, 'h'); g.set(23, 15, 'h'); g.set(23, 16, 'h');
  }
  // 被卡車輾過：兩片鏡片都裂開（只畫在鏡片上，不蓋到眼睛）
  if (crack) {
    [[7, 18], [8, 17], [9, 18], [10, 17], [11, 16], [12, 15], [19, 15], [20, 16], [21, 16], [22, 17], [23, 18], [21, 17], [21, 18]]
      .forEach(([x, y]) => { if (g.get(x, y) === 'l') g.set(x, y, 'h'); });
  }
  // 嘴
  if (face === 'ouch' || face === 'dizzy') g.stamp(14, 21, ['e.e.e', '.e.e.']);
  else if (face === 'shock') g.stamp(15, 21, ['.e.', 'e.e', '.e.']);
  else if (face === 'happy') g.stamp(14, 21, ['e...e', '.eee.']);
  else g.line(15, 22, 17, 22, 'e');

  // 識別證掛繩 + 識別證
  g.line(9, 20, 13, 24, 'b');
  g.line(23, 20, 19, 24, 'b');
  g.rect(13, 24, 7, 4, 'B');
  g.rect(13, 24, 7, 1, 'b');
  g.set(14, 26, 'p');
  g.line(16, 26, 18, 26, 'k');

  swollen(g, [[7.6, 21.4], [24.4, 21.4]], swell);

  // 黑色馬桶蓋：齊瀏海切在眼鏡上緣，兩側蓋到耳朵高度。濕掉時瀏海變一條條垂到眼鏡上
  const hair = new Grid();
  hair.blob(16, 17.2, 12.8, 8.6, 'K', { clip: (x, y) => y <= 13 || (y <= 16 && (x <= 5 || x >= 26)) });
  if (wet) {
    wetStrands(hair, [7, 9, 11, 13, 19, 21, 23, 25], 14, 4, 'K');
  } else {
    hair.line(8, 12, 11, 10, 'Z');
    hair.line(12, 10, 14, 10, 'Z');
  }
  addHair(g, hair, wet ? Math.round(sway / 3) : sway, 9, 5);
  if (wet) [[5, 18], [27, 22], [10, 26], [21, 27]].forEach(([x, y]) => g.set(x, y, 'l'));

  if (hasCream) cream(g, 16, 16, 8, 3);
  g.outline();
  return g;
}

function persimmonFlat(sway = 0) {
  const g = new Grid();
  g.blob(16, 26.5, 13.5, 3.6, 'c', { shade: 'C', pow: 2.2 });
  g.rect(15, 20, 2, 2, 'G');
  g.outline();
  [[7, 26], [11, 27], [15, 28], [19, 27], [23, 26], [25, 28], [13, 29], [20, 29], [9, 29]].forEach(([x, y]) => g.set(x, y, 'h'));
  // 歪掉的眼鏡 + 叉叉眼
  g.rect(9, 25, 5, 3, 'k'); g.rect(10, 26, 3, 1, 'l');
  g.rect(18, 26, 5, 3, 'k'); g.rect(19, 27, 3, 1, 'l');
  g.line(14, 26, 17, 27, 'k');
  g.set(11, 26, 'e'); g.set(20, 27, 'e');
  // 壓扁的馬桶蓋
  const hair = new Grid();
  hair.blob(16, 24.2, 9.5, 2.4, 'K', { clip: (x, y) => y <= 24 });
  addHair(g, hair, sway, 22, 3);
  g.outline();
  return g;
}

// ---------------- 古菇顧（行銷部主管）：台灣常見的珠頸斑鳩，側面、頭朝右，戴清朝官帽 ----------------
// 灰色的頭、粉褐色胸口、褐色翅膀（深色羽心的魚鱗紋）、後頸一圈黑底白點的「珍珠項鍊」、紅腳、長尾巴尾端白邊
const DV = {
  head: '#aba3b0', headSh: '#8a8191', cere: '#d3ccd6',
  breast: '#dcae9e', breastSh: '#bc8d80',
  back: '#a07f64', backSh: '#7d5f4a', scale: '#5c4434',
  tail: '#6e5e58', tailSh: '#524540', tailTip: '#f1ebe4',
  beak: '#46404c', mouth: '#a32a3a', leg: '#de5f6b', legSh: '#a8404c',
  // 濕掉：羽毛貼平、顏色變深
  wHead: '#7d7586', wBreast: '#a5807a', wBack: '#6c5444',
};

// 用字元表貼圖，字元對應到 map 裡的顏色（'.' 或沒對應的字元跳過）
function paint(g, x, y, rows, map) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (map[ch]) g.set(x + i, y + j, map[ch]); }));
}

// 只畫在空白處＝疊在現有圖案的後面
function behind(g, layer) {
  for (let y = 0; y < layer.h; y++) {
    for (let x = 0; x < layer.w; x++) {
      const c = layer.get(x, y);
      if (c !== null && g.get(x, y) === null) g.set(x, y, c);
    }
  }
}

// 冒煙 / 滴水的位置（精靈圖座標），給 main.js 用：濕掉從尾巴尖滴水；燒焦從頂珠（沒帽子就頭頂）冒煙
export function doveTip({ wet = false, nohat = false } = {}) {
  if (wet) return { x: 2, y: 26 };
  return nohat ? { x: 21, y: 8 } : { x: 22, y: 4 };
}

// 馬桶吸盤吸住的地方：臉的前緣（嘴巴根部）。拉長的臉從這裡長出去
export const DOVE_BEAK = { x: 24, y: 13.5 };

// 被馬桶吸盤拉長的臉：從臉 (0, 0) 拉到吸盤 (dx, dy) 的一條「橡皮糖」，越拉越細，左右甩的時候中間彎過去（bend，格）
// 回傳 { g, ox, oy }：ox, oy 是格子左上角相對於臉的位置。光源在左上，跟角色本身一樣
export function taffy(dx, dy, { bend = 0, w0 = 7, w1 = 4, wet = false } = {}) {
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  const mx = dx / 2 + nx * bend; // 二次曲線的控制點
  const my = dy / 2 + ny * bend;
  const N = 10;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    pts.push([2 * (1 - t) * t * mx + t * t * dx, 2 * (1 - t) * t * my + t * t * dy, t]);
  }
  const pad = Math.ceil(Math.max(w0, w1)) + 2;
  const ox = Math.floor(Math.min(0, dx, mx) - pad);
  const oy = Math.floor(Math.min(0, dy, my) - pad);
  const g = new Grid(Math.ceil(Math.max(0, dx, mx) + pad) - ox, Math.ceil(Math.max(0, dy, my) + pad) - oy);
  const pinch = Math.min(0.4, L / 70); // 拉越長，中間越細
  const [base, sh, hi] = wet ? [DV.wHead, DV.headSh, DV.head] : [DV.head, DV.headSh, DV.cere];
  const beak = ['#46404c', '#2e2a33', '#6a6372']; // 尾端是被吸進吸盤裡的嘴巴
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const px = x + ox + 0.5;
      const py = y + oy + 0.5;
      // 曲線上最近的點（用 N 段折線近似）
      let best = Infinity;
      let bt = 0;
      let ex = 0;
      let ey = 0;
      for (let i = 0; i < N; i++) {
        const [ax, ay, ta] = pts[i];
        const [bx, by] = pts[i + 1];
        const sx = bx - ax;
        const sy = by - ay;
        const u = Math.max(0, Math.min(1, ((px - ax) * sx + (py - ay) * sy) / (sx * sx + sy * sy || 1)));
        const qx = ax + sx * u;
        const qy = ay + sy * u;
        const d = Math.hypot(px - qx, py - qy);
        if (d < best) { best = d; bt = ta + u / N; ex = px - qx; ey = py - qy; }
      }
      const w = (w0 + (w1 - w0) * bt) * (1 - pinch * Math.sin(Math.PI * bt));
      if (best > w / 2) continue;
      const light = -ex * 0.6 - ey * 0.8; // 朝左上的那一側比較亮
      const [c0, c1, c2] = bt > 0.8 && L > 4 ? beak : [base, sh, hi];
      g.set(x, y, light > w * 0.2 ? c2 : light < -w * 0.2 ? c1 : c0);
    }
  }
  g.outline();
  return { g, ox, oy };
}

// 清朝官帽（頂戴）：上翻的黑帽簷、放射狀紅纓帽頂、金頂珠。縮小成斑鳩頭的尺寸；(ox, oy) 是點頭 / 低頭的位移
function qingOnHead(g, ox, oy) {
  const r = (x, y, w, h, c) => g.rect(x + ox, y + oy, w, h, c);
  r(20, 5, 4, 1, 'r');
  r(19, 6, 6, 1, 'r');
  r(18, 7, 8, 1, 'r');
  [[21, 5], [19, 6], [22, 6], [18, 7], [21, 7], [24, 7]].forEach(([x, y]) => g.set(x + ox, y + oy, 'R'));
  r(21, 4, 2, 1, 'Y'); // 頂珠
  r(17, 8, 10, 1, 'Z'); // 帽簷上緣
  r(16, 9, 12, 1, 'K');
  r(17, 10, 10, 1, 'K');
}

// 孔雀花翎：細細的翎管從頂珠旁邊斜斜往下伸出，末端是暗青色翎眼，羽枝往外散開。
// 畫在描邊之後、只填空白處（羽枝之間留空隙才看得出散開），越末端跟著 sway 晃得越多
const FEATHER = [
  'Q.......',
  '.Q......',
  '..Q.P...',
  '...Q..P.',
  '..P.M...',
  '.....M.P',
  '...P..P.',
  '.....P..',
];
// 斑鳩是側面朝右，花翎垂在頭的後面（左邊），所以左右翻過來
const FEATHER_BACK = FEATHER.map((row) => [...row].reverse().join(''));
// 掉在地上時平躺的花翎
const FEATHER_FLAT = [
  '....P.P',
  '...P.P.',
  'QQQQMMP',
  '...P.P.',
  '....P.P',
];
function stampFeather(g, rows, ox, oy, bend = 0, back = false) {
  rows.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return;
    const d = Math.max(back ? row.length - 1 - i : i, j); // 離翎管根部多遠
    const x = ox + i + Math.round((bend * d) / rows.length);
    const y = oy + j;
    if (g.get(x, y) === null) g.set(x, y, c);
  }));
}
function hatFeather(g, ox, oy, sway = 0) {
  g.line(20 + ox, 4 + oy, 17 + ox, 7 + oy, 'Q'); // 翎管
  stampFeather(g, FEATHER_BACK, 10 + ox, 7 + oy, Math.round(sway * 0.5), true);
}

// 掉在地上的官帽（單獨一張圖）。flat：被卡車輾成一片（圖的大小不變，貼齊底部，才不會浮起來）
function qingHat({ flat = false } = {}) {
  const g = new Grid(20, 9);
  if (flat) {
    g.rect(9, 5, 2, 1, 'Y');
    g.rect(3, 6, 14, 1, 'r');
    [4, 7, 10, 13, 16].forEach((x) => g.set(x, 6, 'R'));
    g.rect(1, 7, 18, 1, 'K');
    g.outline();
    treadPrint(g, 2, 0, 6.5, 0, 1);
    stampFeather(g, ['QQQMP'], 15, 5);
    return g;
  }
  qingOnHead(g, -15, -3);
  g.outline();
  g.line(9, 2, 12, 4, 'Q');
  stampFeather(g, FEATHER_FLAT, 12, 2);
  return g;
}

// 掉下來的羽毛（粒子）
function feather() {
  const g = new Grid(7, 7);
  paint(g, 0, 0, ['....bb.', '...bbb.', '..bsb..', '.bsb...', '.s.....', 's......'], { b: DV.back, s: DV.backSh });
  g.outline();
  return g;
}

// 炸毛：沿著身體 / 頭的輪廓往外翹出一根根羽毛。角度表依序加，越亂翹越多根
const BODY_SPIKES = [-2.2, -1.6, -1.0, 0.1, -2.6, -1.3, 0.6, 2.5, -1.9, 1.2, -0.4, 2.9, 2.1, -2.9];
const HEAD_SPIKES = [-1.9, -1.2, -2.5, -0.6];
function spikes(g, cx, cy, rx, ry, angles, len, col) {
  angles.forEach((a, i) => {
    for (let k = 0; k < len; k++) {
      const r = 1 + (k + 0.6) / Math.max(rx, ry);
      g.set(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r, typeof col === 'function' ? col(a, i) : col);
    }
  });
}

function dove(o) {
  const { frame = 0, face = 'normal', mess = 0, comb = -1, talk = false, cream: hasCream = false, sway = 0, swell = 0, wet = false, soot = false, nohat = false, plunged = false } = o;
  const g = new Grid();
  // 炸毛程度 0~3；理毛時（comb 0→1）慢慢收回去。濕掉、燒焦時不看這個
  const u = wet || soot ? 0 : comb >= 0 ? mess * (1 - comb) : mess;
  const preen = comb >= 0 && mess > 0;
  const head = wet ? DV.wHead : DV.head;
  const breast = wet ? DV.wBreast : DV.breast;
  const back = wet ? DV.wBack : DV.back;

  // 頭的位移：走路時頭一伸一縮（點頭）；理毛時低頭用嘴啄胸口的毛
  let hx = 0;
  let hy = 0;
  if (preen) { hx = -1; hy = 3 + (Math.round(comb * 6) % 2); }
  else if (frame === 1) hx = 1;
  else if (frame === 2) hx = -1;
  const HX = 21.5 + hx;
  const HY = 13 + hy;

  // 紅色短腳，腳趾朝前；走路時輪流抬一隻
  [[14, frame === 1], [18, frame === 2]].forEach(([lx, up]) => {
    const x = lx + (up ? 1 : 0);
    const bottom = up ? 29 : 30;
    g.rect(x, 26, 1, bottom - 26, DV.leg);
    g.rect(x, bottom, 3, 1, DV.leg);
    g.set(x - 1, bottom, DV.legSh);
  });

  // 長尾巴：從屁股往左後方斜斜伸出去，尾端白邊
  paint(g, 1, 20, [
    '........ttt',
    '.....tttttt',
    '...tttTTTT.',
    '.wttTTTT...',
    'wwTTT......',
    'ww.........',
  ], { t: DV.tail, T: DV.tailSh, w: DV.tailTip });

  // 圓胖的身體 + 往前挺的胸口；炸毛時整隻膨成一顆球，濕掉時貼平瘦一圈
  const puff = u >= 2.5 ? 1.6 : u >= 1.5 ? 0.7 : 0;
  const slim = wet ? 0.6 : 0;
  const body = { cx: 14.4, cy: 22.2, rx: 8.4 + puff - slim, ry: 5.2 + puff * 0.8 - slim };
  g.blob(body.cx, body.cy, body.rx, body.ry, breast, { shade: DV.breastSh });
  g.blob(19.4, 19.8, 4.4 + puff * 0.5, 4.6 + puff * 0.5, breast, { shade: DV.breastSh });

  // 收起來的翅膀：褐色、深色羽心排成魚鱗紋，翅尖往尾巴延伸
  g.blob(12, 21, 7.4 + puff * 0.7, 3.6 + puff * 0.5, back, { shade: DV.backSh });
  g.line(4, 22, 8, 22, DV.backSh);

  // 小小的頭，幾乎直接坐在胸口上（短脖子）
  g.blob(HX, HY, 3.6, 3.4, head, { shade: DV.headSh });

  // 嘴：平常閉著；講話、驚嚇、痛的時候張開；理毛時往下啄
  const bx = 25 + hx;
  const by = 13 + hy;
  if (plunged) {
    g.set(bx, by, DV.cere); // 嘴巴被馬桶吸盤吸走了：拉長的臉（taffy）由 main.js 另外畫在旁邊
  } else if (preen) {
    g.set(23 + hx, 16 + hy, DV.cere);
    g.set(24 + hx, 17 + hy, DV.beak);
    g.set(24 + hx, 18 + hy, DV.beak);
  } else if (OPEN_MOUTH.includes(face) || talk) {
    g.rect(bx, by - 1, 3, 1, DV.beak);
    g.rect(bx, by, 2, 1, DV.mouth);
    g.rect(bx, by + 1, 2, 1, DV.beak);
  } else {
    g.set(bx, by, DV.cere);
    g.rect(bx + 1, by, 2, 1, DV.beak);
  }

  // 帽子被打掉：頭頂翹起一撮呆毛
  if (nohat) {
    g.set(21 + hx, 9 + hy, head);
    g.set(22 + hx, 8 + hy, head);
    g.set(22 + hx, 7 + hy, head);
  }

  // 炸毛 / 燒焦：一根根羽毛往外翹
  const n = soot ? 6 : Math.round(u * 4.6);
  if (n > 0) {
    const col = soot ? ((a, i) => (i % 2 ? 'K' : 'Z')) : ((a) => (Math.sin(a) > 0.2 ? breast : back));
    spikes(g, body.cx, body.cy, body.rx, body.ry, BODY_SPIKES.slice(0, n), u >= 2.5 ? 2 : 1, col);
    if (u >= 1.5 || soot) spikes(g, HX, HY, 3.6, 3.4, HEAD_SPIKES.slice(0, soot ? 2 : u >= 2.5 ? 4 : 2), 1, soot ? 'K' : head);
  }

  if (!nohat) qingOnHead(g, hx, hy);
  g.outline();
  // 身體本身的範圍：碰撞、對話框位置用這個。頂端固定，不跟著點頭變來變去（對話框才不會抖）
  const core = { x0: g.bounds().x0, x1: 27, y0: (nohat ? 6 : 3) + (preen ? 3 : 0) };

  // 翅膀的魚鱗紋
  for (let y = 18; y <= 24; y++) {
    for (let x = 6; x <= 17; x++) {
      if ((x + (y % 2) * 2) % 4 !== 0) continue;
      if (g.get(x, y) === back) g.set(x, y, DV.scale);
    }
  }
  // 後頸的珍珠項鍊：黑底白點
  const nk = preen ? 0 : Math.round(hx * 0.5);
  paint(g, 16 + nk, 14, ['.KK.', 'KhKh', 'hKhK', '.KhK'], { K: 'K', h: 'h' });

  // 眼睛（側面只看得到一隻）
  eye(g, 21 + hx, 11 + hy, preen ? 'happy' : face);
  if (face === 'happy' && !preen) g.set(24 + hx, 14 + hy, 'p');
  swollen(g, [[22.8 + hx, 14.6 + hy]], swell);

  if (wet) [[20, 11], [23, 10], [11, 19], [16, 25], [21, 22]].forEach(([x, y]) => g.set(x, y, 'l'));

  if (hasCream) cream(g, HX, HY - 0.5, 4, 3);
  g.outline();
  if (!nohat) hatFeather(g, hx, hy, sway);
  g.core = core;
  return g;
}

// ---------------- 道具（16x16） ----------------
function slipper() {
  const g = new Grid(16, 16);
  g.blob(8, 10, 7, 2.6, 'B', { shade: 'A' });
  g.rect(1, 11, 14, 2, 'b');
  g.set(1, 11, null); g.set(14, 12, null);
  // 藍色鞋帶在前端（左側）
  g.stamp(2, 4, ['..bbbb..', '.bbbbbb.', 'bbD..Dbb', 'bb....bb']);
  g.outline();
  return g;
}
// 董事長的黃金藍白拖（全成就解鎖的永久獎勵）：形狀跟藍白拖一樣，整隻鍍金，右上角一顆閃光
function goldSlipper() {
  const g = new Grid(16, 16);
  g.blob(8, 10, 7, 2.6, 'Y', { shade: 'x', hi: 'h' });
  g.rect(1, 11, 14, 2, 'x');
  g.set(1, 11, null); g.set(14, 12, null);
  g.stamp(2, 4, ['..xxxx..', '.xxYYxx.', 'xxX..Xxx', 'xX....Xx']);
  g.outline();
  g.stamp(12, 0, ['.h.', 'hYh', '.h.']); // 閃光在描邊外面，不描邊
  return g;
}
// 打下去噴出來的金幣
function coin() {
  const g = new Grid(9, 9);
  g.blob(4.5, 4.5, 3.6, 3.6, 'Y', { shade: 'x', hi: 'h' });
  g.rect(4, 3, 1, 3, 'x');
  g.outline();
  return g;
}
// 辭呈：直式白信封，中間一圈紅框，框裡兩個黑色的字（辭、呈）
function resign() {
  const g = new Grid(16, 16);
  g.rect(3, 1, 10, 14, 'H');
  g.rect(11, 1, 2, 14, 'L'); // 右邊一點陰影
  for (let y = 2; y <= 13; y++) { g.set(5, y, 'r'); g.set(10, y, 'r'); }
  for (let x = 5; x <= 10; x++) { g.set(x, 2, 'r'); g.set(x, 13, 'r'); }
  g.stamp(6, 3, ['k.kk', 'kkk.', 'k.kk', 'kk.k']);
  g.stamp(6, 8, ['kkkk', 'k..k', 'kkkk', '.kk.', 'kkkk']);
  g.outline();
  return g;
}
function pie() {
  const g = new Grid(16, 16);
  g.stamp(2, 10, ['AAAAAAAAAAAA', '.AAAAAAAAAA.', '..AAAAAAAA..']);
  g.rect(2, 9, 12, 1, 'y');
  g.blob(8, 8, 6.5, 2.8, 'h', { shade: 'B' });
  g.blob(8, 4.6, 1.4, 1.4, 'r', { shade: 'R' });
  g.outline();
  return g;
}
function paper() {
  const g = new Grid(16, 16);
  g.blob(8, 8, 5.5, 5.2, 'H', { shade: 'A', pow: 1.8 });
  g.line(5, 6, 8, 8, 'A'); g.line(9, 5, 11, 9, 'A'); g.line(6, 11, 9, 10, 'A');
  g.outline();
  return g;
}
function toolbox() {
  const g = new Grid(16, 16);
  g.stamp(4, 2, ['.kkkkkk.', 'k......k', 'k......k']);
  g.rect(1, 5, 14, 9, 'r');
  g.rect(1, 5, 14, 2, 'R');
  g.rect(1, 12, 14, 2, 'R');
  g.rect(7, 8, 2, 2, 'Y');
  g.outline();
  return g;
}

// ---------------- 粒子 ----------------
function star() {
  const g = new Grid(9, 9);
  g.stamp(1, 1, ['...Y...', '..YYY..', 'YYYYYYY', '.YYYYY.', '.YY.YY.', 'Y.....Y']);
  g.outline();
  return g;
}
function woolPuff() {
  const g = new Grid(8, 8);
  g.blob(4, 4, 3, 2.6, 'w', { shade: 'W' });
  g.outline();
  return g;
}
function spit() {
  const g = new Grid(5, 5);
  g.blob(2.5, 2.5, 1.6, 1.6, 'l', { hi: 'h' });
  g.outline();
  return g;
}
function scissors() {
  const g = new Grid(12, 12);
  g.line(2, 2, 8, 8, 'L'); g.line(9, 2, 3, 8, 'A');
  g.blob(2.5, 9.5, 1.8, 1.8, 'r'); g.blob(8.5, 9.5, 1.8, 1.8, 'r');
  g.set(2, 9, null); g.set(8, 9, null);
  g.outline();
  return g;
}

function hand() {
  const g = new Grid(16, 16);
  g.blob(2.9, 10.4, 1.4, 2.3, 'f', { shade: 'F' }); // 大拇指
  g.rect(4, 3, 2, 7, 'f');
  g.rect(6, 2, 2, 8, 'f');
  g.rect(8, 3, 2, 7, 'f');
  g.rect(10, 4, 2, 6, 'f');
  g.blob(7.9, 10.6, 4.1, 3.2, 'f', { shade: 'F' }); // 手掌
  g.outline();
  for (const x of [5, 7, 9]) g.line(x, x === 7 ? 3 : 4, x, 8, 'F');
  return g;
}
function bucket() {
  const g = new Grid(16, 16);
  for (let y = 6; y <= 13; y++) {
    const hw = 6 - Math.floor((y - 6) * 0.35);
    g.rect(8 - hw, y, hw * 2, 1, y === 9 || y === 12 ? 'D' : 'b');
    g.set(7 + hw, y, 'D');
  }
  g.rect(2, 6, 12, 1, 'B');
  g.rect(3, 7, 10, 1, 'l');
  g.outline();
  g.line(3, 5, 5, 2, 'k');
  g.line(5, 2, 10, 2, 'k');
  g.line(10, 2, 12, 5, 'k');
  return g;
}
function banana() {
  const g = new Grid(16, 16);
  // 三片果皮往左、右、前攤開
  g.stamp(0, 2, [
    '........d.......',
    '........d.......',
    '.......YYy......',
    '.......YYy......',
    '......YYYYy.....',
    '.....YYyYYyy....',
    '....YYy.YY.yYy..',
    '...YYy..YY..yYy.',
    '..YYy...Yy...yYy',
    '.dYy....Yy....yd',
    '.d......dd......',
  ]);
  g.outline();
  return g;
}
// 電蚊拍：黃色塑膠框、三層鐵網（網子是透明的格子）、握把上有紅色按鈕和指示燈。lit：按下去通電，網子發亮
// SWATTER：網面中心（電到東西的地方）、半徑，精靈圖座標
export const SWATTER = { cx: 8, cy: 8, r: 7, gx: 8, gy: 23 }; // gx, gy：握把（滑鼠拿著的地方）
const SW = { frame: '#f2c22c', frameSh: '#c98d16', frameHi: '#fff0a0', mesh: '#b8c2cc', meshLit: '#cfeaff', grip: '#3a3f4a', gripSh: '#262a32', btn: '#e04848', led: '#ff4040' };
function swatter({ lit = false } = {}) {
  const g = new Grid(16, 28);
  const { cx, cy } = SWATTER;
  g.blob(cx, cy, 7.6, 7.9, SW.frame, { pow: 3.4, shade: SW.frameSh, hi: SW.frameHi });
  g.blob(cx, cy, 5.8, 6.1, null, { pow: 3.4 }); // 挖空框的中間
  g.rect(7, 15, 2, 4, SW.frame); // 拍頸
  g.rect(8, 15, 1, 4, SW.frameSh);
  g.rect(6, 18, 4, 10, SW.grip); // 握把
  g.rect(9, 18, 1, 10, SW.gripSh);
  g.set(6, 27, null);
  g.set(9, 27, null);
  g.rect(7, 19, 2, 2, SW.btn); // 通電按鈕
  g.set(7, 22, lit ? SW.led : '#7a2a2a'); // 指示燈
  g.outline();
  // 網子：畫在描邊之後，才不會每一格都被描成黑的
  for (let y = 1; y < 16; y++) {
    for (let x = 1; x < 15; x++) {
      if (g.get(x, y) !== null) continue;
      const dx = (x + 0.5 - cx) / 5.8;
      const dy = (y + 0.5 - cy) / 6.1;
      if (Math.abs(dx) ** 3.4 + Math.abs(dy) ** 3.4 > 1) continue;
      if (x % 2 === 0 || y % 2 === 0) g.set(x, y, lit ? SW.meshLit : SW.mesh);
    }
  }
  return g;
}
// 道具箱圖示：斜放的小電蚊拍（按鈕固定 32px）
function swatterIcon() {
  const g = new Grid(16, 16);
  g.blob(9.5, 6.5, 6.2, 6.2, SW.frame, { pow: 3.6, shade: SW.frameSh, hi: SW.frameHi });
  g.blob(9.5, 6.5, 4.6, 4.6, null, { pow: 3.6 });
  g.line(5, 12, 1, 16, SW.grip); // 斜斜的握把
  g.line(4, 12, 0, 16, SW.grip);
  g.line(5, 13, 2, 16, SW.gripSh);
  g.set(5, 11, SW.frame);
  g.set(3, 13, SW.btn);
  g.outline();
  for (let y = 1; y <= 12; y++) for (let x = 4; x <= 15; x++) {
    if (g.get(x, y) !== null) continue;
    const dx = (x + 0.5 - 9.5) / 4.6;
    const dy = (y + 0.5 - 6.5) / 4.6;
    if (Math.abs(dx) ** 3.6 + Math.abs(dy) ** 3.6 <= 1 && (x % 2 === 0 || y % 2 === 0)) g.set(x, y, SW.mesh);
  }
  return g;
}

// 雞毛撢子：上面一大把雞毛（紅褐、金黃，夾幾根墨綠發亮的尾羽），下面一根藤條。bald：雞毛被打光了，剩幾根
// DUSTER：雞毛那一把的中心（撢到 / 抽到東西的地方）和半徑
export const DUSTER = { cx: 7, cy: 10, r: 6, gx: 7, gy: 25 };
const DU = { rust: '#b4532a', rustSh: '#7a2f1c', gold: '#e2a646', green: '#2e4a32', sheen: '#4f7d4a', cane: '#d8b36a', caneSh: '#a07a3a', node: '#7d5a2a', bind: '#c0392b' };
// 一根一根雞毛：從中間那根桿子往外、往上斜長出去（左右交錯），越上面越短，頂端收成尖的
const PLUME_JIT = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]; // 左右邊緣一格一格參差（雞毛尖）
function plume(g, cx, top, bot, half) {
  const wAt = (y) => {
    const t = (y - top) / (bot - top); // 0 = 頂端
    return half * Math.min(1, 0.3 + t * 1.7) * (t > 0.88 ? 0.75 : 1);
  };
  for (let y = top; y <= bot; y++) {
    const w = wAt(y);
    const l = Math.round(cx - w - PLUME_JIT[y % 20]);
    const r = Math.round(cx + w + PLUME_JIT[(y + 7) % 20]);
    for (let x = l; x <= r; x++) {
      const s = (x - cx) / Math.max(w, 1);
      g.set(x, y, s > 0.45 ? DU.rustSh : s < -0.5 && y % 3 !== 0 ? DU.gold : DU.rust);
    }
  }
  // 一根根雞毛：從中間的桿子往左右、往上斜出去
  for (let y = top + 3, i = 0; y <= bot; y += 2, i++) {
    const d = i % 2 ? 1 : -1;
    const w = wAt(y - 2);
    g.line(cx, y, Math.round(cx + d * w), y - 2, d > 0 ? '#5e2414' : DU.rustSh);
  }
}
function duster({ bald = 0 } = {}) {
  const g = new Grid(14, 30);
  const keep = 1 - bald; // 0 = 光禿禿
  const { cx } = DUSTER;
  if (keep > 0) {
    const top = Math.round(1 + (1 - keep) * 9);
    plume(g, cx, top, 19, 4.4 * (0.55 + keep * 0.45));
    if (keep > 0.5) { // 夾幾根墨綠發亮的尾羽
      g.line(cx, top, cx, top + 4, DU.green);
      g.set(cx, top + 1, DU.sheen);
      g.line(cx - 1, 9, cx - 4, 6, DU.green);
      g.set(cx - 3, 7, DU.sheen);
      g.line(cx + 1, 14, cx + 4, 11, DU.green);
    }
  }
  g.rect(6, 19, 2, 11, DU.cane); // 藤條
  g.rect(7, 19, 1, 11, DU.caneSh);
  for (const y of [23, 27]) g.rect(6, y, 2, 1, DU.node); // 竹節
  g.rect(6, 19, 2, 2, DU.bind); // 綁雞毛的紅線
  g.outline();
  return g;
}
function dusterIcon() {
  const g = new Grid(16, 16);
  // 斜放：雞毛在右上、藤條往左下
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const x = 14 - i * 0.85;
    const y = 1 + i * 0.85;
    const w = 2.6 * Math.min(1, 0.35 + t * 1.6) * (t > 0.85 ? 0.7 : 1);
    for (let k = -w; k <= w; k += 0.5) g.set(x + k * 0.7, y + k * 0.7, (i + Math.round(Math.abs(k))) % 3 === 0 ? DU.rustSh : Math.abs(k) < 0.8 ? DU.gold : DU.rust);
  }
  g.line(13, 2, 10, 5, DU.green);
  g.line(6, 10, 2, 14, DU.cane);
  g.line(7, 10, 3, 14, DU.caneSh);
  g.set(6, 10, DU.bind);
  g.set(7, 9, DU.bind);
  g.outline();
  return g;
}
// 從撢子上掉下來的雞毛（紅褐色，跟古菇顧灰褐色的羽毛不一樣）
function chickFeather() {
  const g = new Grid(7, 7);
  paint(g, 0, 0, ['....rr.', '...rgr.', '..rgr..', '.rgr...', '.s.....', 's......'], { r: DU.rust, g: DU.gold, s: DU.rustSh });
  g.outline();
  return g;
}

// 黏鼠板：側面看是一片薄薄的紙板，上面一層厚厚亮亮的黃色膠。GLUE.w：板子的寬度（精靈圖座標）
export const GLUE = { w: 20, h: 6 };
const GL = { board: '#c9a46a', boardSh: '#8f6d3c', glue: '#f3df8a', glueHi: '#fffbe0', glueSh: '#d9bb52' };
function glue() {
  const g = new Grid(GLUE.w, GLUE.h);
  g.rect(1, 3, 18, 2, GL.board);
  g.rect(1, 4, 18, 1, GL.boardSh);
  g.rect(2, 2, 16, 1, GL.glue);
  for (const x of [4, 9, 10, 15]) g.set(x, 1, GL.glue); // 膠黏黏的，有幾處鼓起來
  for (const x of [5, 11, 16]) g.set(x, 2, GL.glueHi);
  g.set(9, 2, GL.glueSh);
  g.outline();
  return g;
}
// 道具箱圖示：從上面看的黏鼠板，膠面反光，角落黏著一隻蒼蠅
function glueIcon() {
  const g = new Grid(16, 16);
  g.rect(1, 3, 14, 10, GL.board);
  g.rect(1, 12, 14, 1, GL.boardSh);
  g.rect(2, 4, 12, 8, GL.glue);
  g.rect(2, 11, 12, 1, GL.glueSh);
  g.line(3, 9, 7, 5, GL.glueHi);
  g.line(5, 10, 9, 6, GL.glueHi);
  g.outline();
  g.set(11, 6, PAL.k);
  g.set(12, 6, PAL.k);
  g.set(11, 5, PAL.l);
  g.set(12, 7, PAL.l);
  return g;
}

function note() {
  const g = new Grid(16, 16);
  g.rect(2, 2, 12, 12, 'Y');
  g.set(13, 13, null); g.set(12, 13, null); g.set(13, 12, null);
  g.set(12, 12, 'y');
  g.outline();
  g.line(4, 5, 11, 5, 'A'); g.line(4, 8, 11, 8, 'A'); g.line(4, 11, 8, 11, 'A');
  return g;
}

function rocket() {
  const g = new Grid(16, 16);
  g.stamp(6, 1, ['.rr.', 'rrrr']); // 尖頭
  g.rect(6, 3, 4, 8, 'r');
  g.rect(9, 3, 1, 8, 'R');
  g.rect(6, 5, 4, 1, 'h');
  g.rect(6, 8, 4, 1, 'h');
  g.stamp(4, 9, ['RR....RR', 'RR....RR']); // 尾翼
  g.rect(7, 11, 2, 1, 'A');
  g.line(7, 12, 7, 15, 'd'); // 沖天炮的竹籤
  g.outline();
  g.set(9, 12, 'k'); g.set(10, 13, 'k'); // 引信
  return g;
}
// 菜刀：大把的方形刀身（上緣刀背、磨刀線、下緣刀口反光、右上角掛孔），左邊短短的木頭刀柄
// 24x24，比其他道具大一號。stuck：插在東西裡的樣子，刀口那一半埋進去看不到（從 KNIFE.ay 那一列開始切掉）
// KNIFE：圖的大小、中心，和插進去的點（刀身寬度的正中間、埋進去的那條線），以及平躺在地上時刀口 / 刀背到中心的距離
export const KNIFE = { size: 24, c: 12, ax: 15.5, ay: 11, edge: 5, spine: 8 };
function knife({ stuck = false } = {}) {
  const g = new Grid(KNIFE.size, KNIFE.size);
  g.rect(8, 5, 15, 11, 'L'); // 刀身
  g.rect(8, 5, 15, 1, 'a'); // 刀背
  g.rect(22, 6, 1, 10, 'a'); // 右側陰影
  g.rect(8, 13, 14, 1, 'a'); // 磨刀線
  g.rect(8, 14, 14, 1, 'B');
  g.rect(8, 15, 15, 1, 'h'); // 刀口反光
  g.line(10, 11, 14, 7, 'H'); // 刀面的反光斜線
  g.line(12, 11, 15, 8, 'H');
  for (const [x, y] of [[19, 7], [20, 7], [19, 8], [20, 8]]) g.set(x, y, null); // 掛孔（描邊時會補成深色）
  g.rect(7, 5, 1, 4, 'A'); // 刀柄和刀身的接頭
  g.rect(1, 5, 6, 4, 'c'); // 木頭刀柄
  g.rect(1, 5, 6, 1, 'y');
  g.rect(1, 8, 6, 1, 'C');
  g.set(1, 5, null);
  g.set(1, 8, null);
  g.set(3, 6, 'L'); // 鉚釘
  g.set(5, 6, 'L');
  if (stuck) for (let y = KNIFE.ay; y < KNIFE.size; y++) for (let x = 0; x < KNIFE.size; x++) g.set(x, y, null);
  g.outline();
  return g;
}
// 道具箱圖示：16x16 的小菜刀（按鈕固定 32px，24x24 縮不整齊）
function knifeIcon() {
  const g = new Grid(16, 16);
  g.rect(5, 3, 10, 9, 'L');
  g.rect(5, 3, 10, 1, 'a');
  g.rect(14, 4, 1, 8, 'a');
  g.rect(5, 11, 10, 1, 'h');
  g.line(7, 9, 9, 7, 'H');
  g.set(12, 5, null);
  g.rect(4, 3, 1, 3, 'A');
  g.rect(1, 3, 3, 3, 'c');
  g.rect(1, 5, 3, 1, 'C');
  g.outline();
  return g;
}

function smoke() {
  const g = new Grid(8, 8);
  g.blob(4, 4, 3, 2.7, 'a', { shade: 'A' });
  g.outline('A');
  return g;
}

// 滿臉黑灰：顏色整體燒深一階，再撒少量黑點；描邊和眼睛不動
const BURNT = {
  w: 'S', W: 'd', s: 'S', S: 'd', n: 'N', N: 'd', t: 'S', p: 'R', r: 'R',
  O: 'c', q: 'C', y: 'c', g: 'G', l: 'A', B: 'A', H: 'a', h: 'a',
  f: 'F', F: 'd', a: 'A', A: 'U', L: 'a', u: 'U', Y: 'c',
  j: 'J', i: 'J', J: 'k', v: 'A', V: 'U', x: 'c', X: 'C', P: 'K', Q: 'K', M: 'Z',
  // 古菇顧
  [DV.head]: '#6a6271', [DV.headSh]: '#4d4655', [DV.cere]: DV.headSh, [DV.breast]: '#8f6a62', [DV.breastSh]: '#6c4f49',
  [DV.back]: '#5f4838', [DV.backSh]: '#46352a', [DV.scale]: '#33261d', [DV.tail]: '#453b37', [DV.tailSh]: '#332b28',
  [DV.tailTip]: '#9d958e', [DV.leg]: 'R',
};
function sooty(g) {
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const c = g.get(x, y);
      if (c === null || c === 'o' || c === 'e') continue;
      const hash = (x * 73 + y * 151 + x * y * 7) % 11;
      g.set(x, y, hash === 0 ? 'K' : (BURNT[c] || c));
    }
  }
}

// 鍵盤：灰色機身、白色按鍵、紅色 Esc、上面接一條線。half = 'L' / 'R' 是砸斷後的半邊
function keyboard(half) {
  const g = new Grid(16, 16);
  g.rect(1, 6, 14, 6, 'u');
  g.rect(1, 11, 14, 1, 'U');
  for (let x = 2; x <= 13; x += 2) g.set(x, 7, 'h');
  for (let x = 3; x <= 13; x += 2) g.set(x, 8, 'h');
  for (let x = 2; x <= 13; x += 2) g.set(x, 9, 'h');
  g.rect(5, 10, 6, 1, 'h'); // 空白鍵
  g.set(2, 7, 'r'); // Esc
  g.line(8, 5, 8, 4, 'k'); // 線
  g.line(9, 3, 11, 1, 'k');
  if (half) {
    // 從中間鋸齒狀斷開
    for (let y = 0; y < 16; y++) {
      const cut = 8 + (y % 2);
      for (let x = 0; x < 16; x++) if (half === 'L' ? x >= cut : x < cut) g.set(x, y, null);
    }
  }
  g.outline();
  return g;
}

// 臉上的鍵盤印：壓出一格一格的格線（每排錯開半格），只壓在皮膚上（不蓋到眼睛、描邊）
const KB_FACE = { alpaca: [18, 10, 8, 6], persimmon: [7, 22, 19, 5], marketer: [18, 11, 8, 6] };
const KB_INK = { f: 'F', F: 'd', O: 'q', q: 'C', w: 'S', W: 'S', s: 'S', S: 'd', n: 'N', t: 'S', [DV.head]: DV.headSh, [DV.headSh]: '#6a6271', [DV.wHead]: DV.headSh };
function kbPrint(g, kind) {
  const r = KB_FACE[kind];
  if (!r) return;
  const [x0, y0, w, h] = r;
  for (let y = y0; y < y0 + h; y++) {
    const row = Math.floor((y - y0) / 3);
    const edge = (y - y0) % 3 === 2;
    for (let x = x0; x < x0 + w; x++) {
      if (!edge && (x - x0 + (row % 2) * 2) % 4 !== 3) continue;
      const c = g.get(x, y);
      if (KB_INK[c]) g.set(x, y, KB_INK[c]);
    }
  }
}

// ---------------- 大卡車（EWK）----------------
// 車頭朝右時的尺寸、輪子中心格（wheels / wheelY）、排氣管口（連續座標）；往左開時整台左右翻面
export const TRUCK = { w: 80, h: 41, wheels: [12, 25, 68], wheelY: 35, wheelR: 5, pipe: { x: 55, y: 2 } };
// 黑色車身，紅、黃當強調色，白字
const TK = { body: '#1f1f25', dark: '#121216', rib: '#2a2a32', rim: '#45454f', red: '#e2421f', yel: '#f5b31c', text: '#ffffff', textSh: '#5c5c66', chassis: '#2c2c34' };
// 5x7 像素字，放大 2 倍印在貨櫃側面
const FONT5 = {
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
};
// EWK 標誌：左邊紅、黃兩條斜色塊上下疊，右邊白色斜體字（越上面往右偏越多）
const slant = (py) => [3, 2, 2, 1, 1, 0, 0][Math.floor(py / 2)];
function ewkLogo(g, x, y) {
  for (let py = 0; py < 14; py++) {
    const c = py <= 5 ? TK.red : py >= 8 ? TK.yel : null;
    if (c) g.rect(x + slant(py), y + py, 7, 1, c);
  }
  for (const [d, col] of [[1, TK.textSh], [0, TK.text]]) {
    [...'EWK'].forEach((ch, n) => FONT5[ch].forEach((row, j) => [...row].forEach((v, i) => {
      if (v !== '#') return;
      for (let k = 0; k < 2; k++) g.rect(x + 11 + n * 12 + i * 2 + slant(j * 2 + k) + d, y + j * 2 + k + d, 2, 1, col);
    })));
  }
}
function mirror(g) {
  const m = new Grid(g.w, g.h);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) m.set(g.w - 1 - x, y, g.get(x, y));
  return m;
}
// 輪子：spin 0 / 1 兩格，輪框的輻條轉 45 度
function wheel(g, cx, cy, spin, flat = false) {
  if (flat) { // 爆胎：扁扁地攤在地上（底部跟正常輪胎同一列）
    g.blob(cx + 0.5, cy + 2, 6.4, 3.7, 'k', { pow: 2.6 });
    g.blob(cx + 0.5, cy + 1.5, 2.6, 2.2, 'u');
    g.set(cx, cy + 1, 'U');
    return;
  }
  g.blob(cx + 0.5, cy + 0.5, 5.4, 5.4, 'k');
  g.blob(cx + 0.5, cy + 0.5, 2.6, 2.6, 'u');
  const d = spin ? [[-1, -1], [1, 1], [1, -1], [-1, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]];
  d.forEach(([x, y]) => g.set(cx + x, cy + y, 'U'));
  g.set(cx, cy, 'U');
}
// flat：被菜刀射爆的是哪一個輪子（TRUCK.wheels 的索引，車頭朝右時的座標）
function truck({ dir = 1, spin = 0, flat = -1 } = {}) {
  let g = new Grid(TRUCK.w, TRUCK.h);
  // 貨櫃：黑色車廂、暗色直條壓紋、上緣亮邊、底部紅黃兩條線
  g.rect(1, 6, 53, 25, TK.body);
  for (let x = 9; x < 54; x += 9) g.rect(x, 7, 1, 17, TK.rib);
  g.rect(1, 6, 53, 1, TK.rim);
  g.rect(1, 25, 53, 1, TK.red);
  g.rect(1, 26, 53, 1, TK.yel);
  g.rect(1, 27, 53, 4, TK.dark);
  // 排氣管（夾在車廂和車頭中間）
  g.rect(54, 2, 2, 14, 'u');
  g.rect(54, 2, 2, 1, 'U');
  // 車頭：黑色、前擋風玻璃斜斜的，車門上也有紅黃兩條線
  g.rect(56, 13, 17, 18, TK.body);
  for (let y = 14; y <= 30; y++) g.rect(73, y, Math.min(6, y - 13), 1, TK.body);
  g.rect(56, 13, 17, 1, TK.rim);
  g.rect(56, 24, 23, 1, TK.red);
  g.rect(56, 25, 23, 1, TK.yel);
  g.rect(56, 27, 23, 4, TK.dark);
  g.rect(62, 14, 1, 10, TK.dark); // 車門縫
  g.rect(64, 22, 2, 1, TK.rim); // 門把
  // 側窗 + 戴墨鏡的司機
  for (let y = 15; y <= 21; y++) g.rect(64, y, Math.min(11, 7 + (y - 15)), 1, 'l');
  g.rect(67, 17, 3, 4, 'f');
  g.rect(67, 16, 3, 1, 'K');
  g.rect(68, 18, 3, 1, 'k');
  g.set(65, 16, 'h');
  g.set(65, 17, 'h');
  // 黃色頭燈、保險桿、底盤
  g.rect(77, 21, 2, 2, TK.yel);
  g.rect(74, 30, 6, 2, 'u');
  g.rect(2, 31, 74, 2, TK.chassis);
  TRUCK.wheels.forEach((x, i) => wheel(g, x, TRUCK.wheelY, spin, i === flat));
  g.outline();
  if (dir < 0) g = mirror(g); // 整台翻面，但標誌要正的，所以最後才印
  ewkLogo(g, dir < 0 ? TRUCK.w - 54 + 2 : 3, 9);
  return g;
}
// 道具箱圖示：小卡車
function truckIcon() {
  const g = new Grid(16, 16);
  g.rect(0, 3, 10, 8, TK.body);
  g.rect(1, 5, 2, 1, TK.red);
  g.rect(1, 6, 2, 1, TK.yel);
  g.rect(4, 5, 5, 2, TK.text);
  g.rect(0, 8, 10, 1, TK.red);
  g.rect(0, 9, 10, 1, TK.yel);
  g.rect(10, 6, 5, 5, TK.body);
  g.rect(12, 7, 2, 2, 'l');
  g.rect(14, 9, 1, 1, TK.yel);
  g.rect(0, 11, 15, 1, TK.chassis);
  for (const x of [3, 12]) {
    g.blob(x + 0.5, 12.5, 2.2, 2.2, 'k');
    g.set(x, 12, 'u');
  }
  g.outline();
  return g;
}
// 卡車排氣管冒的黑煙、柿子眼鏡的碎片
function exhaust() {
  const g = new Grid(8, 8);
  g.blob(4, 4, 3, 2.7, 'Z', { shade: 'K' });
  g.outline('K');
  return g;
}
function shard() {
  const g = new Grid(4, 4);
  g.stamp(1, 1, ['hl', 'l.']);
  g.outline('D');
  return g;
}

// 胎痕：斜斜一條灰色人字紋，只印在身上，不蓋描邊和眼睛。level 2 深灰、1 淺灰又稀疏（快消失了）
function treadPrint(g, level, x0, y0, slope, half) {
  const col = level >= 2 ? 'U' : 'A';
  for (let x = 0; x < g.w; x++) {
    const yc = y0 - (x - x0) * slope;
    for (let y = Math.ceil(yc - half); y <= Math.floor(yc + half); y++) {
      const k = x + Math.round(Math.abs(y - yc));
      if (k % 3 !== 0 || (level < 2 && k % 6 !== 0)) continue;
      const c = g.get(x, y);
      if (c !== null && c !== 'o' && c !== 'e' && c !== 'h') g.set(x, y, col);
    }
  }
}

// ---------------- 被大卡車輾過：整個攤平在地上、臉朝上翻白眼、身上胎痕，一隻手或腳翹起來抽動 ----------------
function rollEye(g, x, y) { g.stamp(x, y, ['heh', 'hhh']); }
// 翹起來的手腳：從 (bx, by) 往上伸 len 格，tw = 1 時抽一下（往旁邊彎）
function twitchLimb(g, bx, by, len, tw, c, tip) {
  const tx = bx + (tw ? 2 : 0);
  const ty = by - len + (tw ? 1 : 0);
  g.line(bx, by, tx, ty, c);
  g.line(bx + 1, by, tx + 1, ty, c);
  tip(tx, ty);
}
const FLAT_TREAD = [2, 0, 30.6, 0.2, 1.5];

function alpacaRunover({ wool = 4, limb = 0, tw = 0 } = {}) {
  const g = new Grid();
  const naked = wool <= 0;
  const W1 = naked ? 'n' : 'w';
  const W2 = naked ? 'N' : 'W';
  // 後腳（limb 0）或前腳（limb 1）翹起來
  const bx = limb ? 17 : 6;
  twitchLimb(g, bx, 26, 7, tw, limb ? 's' : 'S', (x, y) => g.rect(x, y - 1, 2, 1, 'd'));
  // 攤平的身體 + 壓扁的毛球，其他腳往兩邊攤開
  g.blob(13, 27.6, 11.5, 2.9, W1, { shade: W2 });
  if (!naked) [[4.6, 25.8], [9.6, 25.2], [14.4, 25.2], [19, 25.6]].slice(0, Math.max(1, wool)).forEach(([x, y]) => g.blob(x, y, 2.3, 1.3, W1, { shade: W2 }));
  g.rect(0, 29, 2, 1, 'S');
  g.rect(9, 30, 3, 1, 'S');
  g.rect(21, 30, 2, 1, 's');
  // 脖子 + 攤平的頭、往兩邊攤開的耳朵、壓扁的瀏海
  g.rect(20, 26, 4, 3, naked ? 'n' : 'w');
  g.blob(26.5, 27, 4.6, 2.9, 's', { shade: 'S' });
  g.line(22, 24, 20, 23, 's');
  g.line(30, 24, 31, 23, 's');
  if (wool >= 2) g.blob(26, 24.2, 3.8, 1.1, 'w', { shade: 'W' });
  g.outline();
  g.rect(20, 29, 3, 1, 'r'); // 扁掉的紅領帶
  rollEye(g, 23, 25);
  rollEye(g, 27, 25);
  g.rect(25, 28, 3, 1, 'e');
  g.set(26, 29, 't');
  g.set(27, 29, 't');
  treadPrint(g, ...FLAT_TREAD);
  return g;
}

function persimmonRunover({ limb = 0, tw = 0 } = {}) {
  const g = new Grid();
  // 手（左邊）或腳（右邊）翹起來
  if (limb) twitchLimb(g, 24, 25, 5, tw, 'd', (x, y) => g.blob(x + 1, y, 2, 1.4, 'd'));
  else twitchLimb(g, 5, 25, 5, tw, 'q', (x, y) => g.blob(x + 1, y, 1.8, 1.8, 'O', { shade: 'q' }));
  g.blob(16, 27, 14, 3.9, 'O', { shade: 'q', hi: 'y', pow: 2.2 });
  g.blob(16, 24.4, 10, 1.9, 'K', { clip: (x, y) => y <= 23 }); // 壓扁的馬桶蓋（跟眼鏡之間留一列橘色）
  g.line(11, 23, 14, 23, 'Z');
  g.rect(14, 21, 2, 1, 'G'); // 壓歪的蒂頭
  g.set(16, 21, 'g');
  g.outline();
  // 碎掉的眼鏡：左邊鏡片整片碎光，右邊裂開
  g.rect(8, 25, 6, 4, 'k');
  g.rect(18, 25, 6, 4, 'k');
  g.line(14, 26, 17, 26, 'k');
  g.rect(9, 26, 4, 2, 'O');
  g.set(12, 26, 'l');
  g.rect(19, 26, 4, 2, 'l');
  rollEye(g, 9, 26);
  rollEye(g, 19, 26);
  g.set(22, 26, 'h');
  g.set(22, 27, 'k');
  g.stamp(14, 29, ['e.e.e']);
  treadPrint(g, ...FLAT_TREAD);
  return g;
}

function marketerRunover({ limb = 0, tw = 0, nohat = false } = {}) {
  const g = new Grid();
  // 翅膀（limb 1）或紅腳（limb 0）翹起來抽動
  if (limb) twitchLimb(g, 9, 26, 6, tw, DV.back, (x, y) => paint(g, x - 1, y - 2, ['..bb', '.bbs', 'bbs.', 'bs..'], { b: DV.back, s: DV.scale }));
  else twitchLimb(g, 16, 26, 5, tw, DV.leg, (x, y) => g.rect(x - 1, y, 4, 1, DV.leg));
  // 攤平的尾巴、身體、翅膀，頭攤在右邊
  paint(g, 1, 27, ['wwtttt', 'wwtTTT', '..TTT.'], { t: DV.tail, T: DV.tailSh, w: DV.tailTip });
  g.blob(13, 27.8, 10.2, 2.7, DV.breast, { shade: DV.breastSh });
  g.blob(11, 26.6, 7.6, 1.6, DV.back, { shade: DV.backSh });
  g.blob(25, 27.4, 4.2, 2.7, DV.head, { shade: DV.headSh });
  // 張開的嘴
  g.rect(29, 26, 2, 1, DV.beak);
  g.rect(29, 27, 1, 1, DV.mouth);
  g.rect(29, 28, 2, 1, DV.beak);
  // 被輾成薄片的官帽，攤在頭上
  if (!nohat) {
    g.rect(20, 23, 10, 1, 'r');
    [21, 24, 27].forEach((x) => g.set(x, 23, 'R'));
    g.rect(19, 24, 12, 1, 'K');
    g.rect(24, 22, 2, 1, 'Y');
  } else {
    g.set(25, 24, DV.head);
    g.set(26, 23, DV.head);
  }
  g.outline();
  for (let x = 6; x <= 16; x += 3) g.set(x, 26, DV.scale);
  paint(g, 19, 26, ['KhK', 'hKh'], { K: 'K', h: 'h' }); // 壓扁的珍珠項鍊
  rollEye(g, 24, 26);
  treadPrint(g, ...FLAT_TREAD);
  return g;
}

const RUNOVER = { alpaca: alpacaRunover, persimmon: persimmonRunover, marketer: marketerRunover };

// ---------------- 廚餘 ----------------
// 道具：綠色廚餘桶，滿出來的糊糊上插著魚尾巴和菜葉。empty = 倒完的空桶
function slop({ empty = false } = {}) {
  const g = new Grid(16, 16);
  for (let y = 6; y <= 14; y++) {
    const hw = 6 - Math.floor((y - 6) * 0.3);
    g.rect(8 - hw, y, hw * 2, 1, y === 9 || y === 12 ? 'G' : 'g');
    g.set(7 + hw, y, 'G');
  }
  g.rect(1, 5, 14, 1, 'G'); // 桶口
  if (empty) {
    g.rect(3, 6, 10, 1, 'I'); // 看得到桶底的髒污
  } else {
    g.blob(8, 5, 6, 2.6, 'T', { shade: 'I', hi: 'z' });
    g.stamp(2, 0, ['L.L', '.L.', '.L.']); // 魚尾巴
    g.blob(11.5, 3, 1.8, 1.3, 'E');
    g.set(6, 3, 'H'); g.set(7, 3, 'H'); // 蛋殼
    g.line(4, 6, 4, 8, 'Y'); // 掛在桶邊的麵條
    g.set(4, 9, 'Y');
  }
  g.outline();
  return g;
}

// 倒出來的碎塊（也是黏在身上的那些），v 是種類：0 糊糊、1 麵條、2 菜葉、3 魚骨、4 蛋殼、5 白飯
function glob({ v = 0 } = {}) {
  const g = new Grid(10, 8);
  if (v === 1) {
    g.stamp(1, 2, ['.YY..Y..', 'Y..YY.Y.', '.......Y']);
  } else if (v === 2) {
    g.blob(5, 4, 3.6, 2.6, 'g', { shade: 'E' });
    g.line(2, 5, 7, 3, 'G');
  } else if (v === 3) {
    g.stamp(0, 2, ['.H..L.L..L', 'HkHLLLLLL.', '.H..L.L..L']);
  } else if (v === 4) {
    g.blob(5, 5, 3.4, 2.4, 'H', { shade: 'B' });
    for (let x = 2; x <= 8; x += 2) g.set(x, 3, null); // 敲破的鋸齒邊
  } else if (v === 5) {
    g.blob(5, 4.5, 3, 2.4, 'H', { shade: 'B' });
    g.set(4, 4, 'L'); g.set(6, 5, 'L');
  } else {
    g.blob(5, 4.5, 3.4, 2.6, 'T', { shade: 'I', hi: 'z' });
    g.set(3, 5, 'E'); g.set(6, 3, 'Y');
  }
  g.outline();
  return g;
}

// 地上的廚餘堆，lv 0~3 越堆越大：[寬, 堆的高度]（上面多留 5 格給插出來的魚骨）
export const SLOP_PILES = [[12, 4], [20, 6], [28, 8], [36, 10]];
function slopPile({ lv = 0 } = {}) {
  const [w, mh] = SLOP_PILES[lv];
  const g = new Grid(w, mh + 5);
  const base = g.h; // 堆底貼齊地面
  g.blob(w / 2, base, w / 2 - 0.5, mh, 'T', { shade: 'I', hi: 'z', pow: 2.3 });
  const top = (fx) => { // 某個 x 的堆表面高度
    const dx = (fx + 0.5 - w / 2) / (w / 2 - 0.5);
    return Math.ceil(base - mh * Math.max(0, 1 - Math.abs(dx) ** 2.3) ** (1 / 2.3));
  };
  // 表面的料：麵條、菜葉、蛋殼、飯粒，越大堆越多
  const bits = [
    [0.3, 'Y'], [0.62, 'E'], [0.45, 'H'], [0.78, 'Y'], [0.2, 'E'], [0.55, 'Y'], [0.7, 'H'], [0.38, 'E'],
  ].slice(0, 2 + lv * 2);
  for (const [fx, c] of bits) {
    const x = Math.round(fx * (w - 1));
    const y = top(x);
    g.set(x, y + 1, c);
    if (c === 'Y') { g.set(x + 1, y, c); g.set(x + 2, y + 1, c); }
    if (c === 'E') g.set(x + 1, y + 1, c);
  }
  if (lv >= 1) { // 一條麵掛在旁邊垂下來
    const x = Math.round(w * 0.14);
    for (let y = top(x) + 1; y < base; y++) g.set(x, y, 'Y');
  }
  if (lv >= 2) { // 斜插著一副魚骨頭
    const x0 = Math.round(w * 0.6);
    const y0 = top(x0);
    g.line(x0, y0, x0 + 4, y0 - 4, 'L');
    g.set(x0 + 1, y0 - 2, 'L'); g.set(x0 + 3, y0 - 4, 'L'); g.set(x0 + 2, y0, 'L'); g.set(x0 + 4, y0 - 2, 'L');
    g.stamp(x0 + 4, y0 - 6, ['HH', 'Hk']);
  }
  if (lv >= 3) { // 再插一片大菜葉
    const x0 = Math.round(w * 0.27);
    g.blob(x0, top(x0) - 1, 2.6, 1.6, 'g', { shade: 'E' });
  }
  g.outline();
  return g;
}

// 蒼蠅、臭味線、廚餘滴下來的汁、放太久變成堆肥長出來的芽
function fly() {
  const g = new Grid(5, 3);
  g.stamp(0, 0, ['ll.ll', 'lKKKl', '.KKK.']);
  return g;
}
function stink() {
  const g = new Grid(5, 11);
  for (let y = 1; y < 10; y++) g.set(2 + Math.round(Math.sin(y * 0.8) * 1.2), y, '#a8d356');
  g.outline('#4c6b1e');
  return g;
}
function slopDrop() {
  const g = new Grid(5, 5);
  g.blob(2.5, 2.5, 1.6, 1.6, 'T', { hi: 'z' });
  g.outline('I');
  return g;
}
function sprout() {
  const g = new Grid(11, 11);
  g.blob(5.5, 11, 4.5, 2.2, 'I'); // 一小撮土
  g.line(5, 9, 5, 4, 'G');
  g.blob(3, 4, 2.2, 1.3, 'g', { shade: 'E' });
  g.blob(8, 3, 2.2, 1.3, 'g', { shade: 'E' });
  g.outline();
  return g;
}

// 身上沾到廚餘：在身體上抹幾塊褐色污漬，往下拖一點汁。只畫在原本有顏色的地方，不蓋描邊和眼睛。level 2 是剛沾到，1 是快乾了
const SLOP_SPOTS = [[0.32, 0.22, 1.6], [0.7, 0.36, 1.4], [0.46, 0.62, 1.8], [0.76, 0.74, 1.3], [0.2, 0.7, 1.2]];
function slopStain(g, level) {
  const b = g.core ? { ...g.bounds(), ...g.core } : g.bounds();
  const bw = b.x1 - b.x0;
  const bh = b.y1 - b.y0;
  const ok = (x, y) => { const c = g.get(x, y); return c !== null && c !== 'o' && c !== 'e' && c !== 'h' && c !== 'k'; };
  SLOP_SPOTS.slice(0, level >= 2 ? 5 : 3).forEach(([fx, fy, r], i) => {
    const cx = b.x0 + bw * fx;
    const cy = b.y0 + bh * fy;
    const rr = level >= 2 ? r : r * 0.75;
    for (let y = Math.floor(cy - rr); y <= Math.ceil(cy + rr); y++) {
      for (let x = Math.floor(cx - rr); x <= Math.ceil(cx + rr); x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > rr * rr || !ok(x, y)) continue;
        g.set(x, y, (x + y + i) % 3 === 0 ? 'I' : 'T');
      }
    }
    if (level < 2) return;
    // 往下滴的汁；第一塊上面黏一條麵、第三塊夾一點菜渣
    const px = Math.round(cx);
    const py = Math.round(cy);
    for (let k = 1; k <= 2; k++) if (ok(px, Math.round(cy + rr) + k)) g.set(px, Math.round(cy + rr) + k, 'T');
    if (i === 0) [[-1, 0], [0, -1], [1, 0], [2, 1]].forEach(([dx, dy]) => ok(px + dx, py + dy) && g.set(px + dx, py + dy, 'Y'));
    if (i === 2 && ok(px, py)) { g.set(px, py, 'E'); if (ok(px + 1, py)) g.set(px + 1, py, 'E'); }
  });
}

// ---------------- 馬桶吸盤（古菇顧專屬） ----------------
// 紅色橡膠吸碗朝下、木頭握把朝上。PLUNGER.cx, cy：碗口的中心，吸在嘴上的就是這個點
export const PLUNGER = { w: 16, h: 16, cx: 8, cy: 15 };
function plunger() {
  const g = new Grid(PLUNGER.w, PLUNGER.h);
  g.rect(7, 0, 2, 9, 'c'); // 握把
  g.rect(8, 1, 1, 8, 'C');
  g.rect(7, 0, 2, 1, 'y');
  g.blob(8, 14.5, 6.5, 5.6, 'r', { shade: 'R', hi: 'p', clip: (x, y) => y <= 13 }); // 吸碗
  g.rect(1, 14, 14, 1, 'R'); // 碗口
  g.outline();
  return g;
}

// ---------------- 閃電 ----------------
// 烏雲（劈雷前出現在角色頭上），道具箱圖示是一朵小烏雲加一道閃電
function cloud() {
  const g = new Grid(26, 14);
  g.blob(7, 8.5, 5.6, 4, 'U', { shade: 'Z' });
  g.blob(13.5, 6, 6.8, 5.2, 'U', { shade: 'Z', hi: 'u' });
  g.blob(19.5, 8.6, 4.8, 3.6, 'U', { shade: 'Z' });
  g.rect(3, 10, 20, 2, 'Z'); // 平平的雲底
  g.outline();
  return g;
}
function boltIcon() {
  const g = new Grid(16, 16);
  g.blob(5, 4.5, 3.6, 2.6, 'U', { shade: 'Z' });
  g.blob(10, 3.8, 4.6, 3.2, 'U', { shade: 'Z', hi: 'u' });
  g.rect(2, 5, 12, 2, 'Z');
  g.stamp(5, 8, ['..YYY', '.YYY.', '.YYYY', '...YY', '..YY.', '..Y..']);
  g.outline();
  return g;
}

// 被雷劈：顏色依亮度換成三階黑炭，眼睛和牙齒變白的（黑臉上的白眼最有卡通感），零星幾顆還在燒的火星
const lum = (c) => {
  const hex = PAL[c] || c;
  if (typeof hex !== 'string' || hex[0] !== '#') return 0;
  return parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11;
};
const CHAR = { edge: '#141118', light: '#4a4452', mid: '#34303c', dark: '#221f29', ember: '#ff8a2a' };
function charcoal(g) {
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const c = g.get(x, y);
      if (c === null || c === 'h') continue;
      if (c === 'e' || c === 't') { g.set(x, y, 'h'); continue; }
      if (c === 'o') { g.set(x, y, CHAR.edge); continue; }
      const l = lum(c);
      const ember = (x * 37 + y * 101 + x * y * 13) % 89 === 0;
      g.set(x, y, ember ? CHAR.ember : l > 170 ? CHAR.light : l > 110 ? CHAR.mid : CHAR.dark);
    }
  }
}
// 頭髮炸開：從頭的中心往上半圈射出去，碰到邊緣後再往外長 2~3 格的刺，最尖端還有火星
const ZAP_HEAD = { alpaca: [20, 6, 11], persimmon: [16, 13, 11], marketer: [21.5, 12.5, 7] }; // [中心 x, y, 幾根]
// light：被電蚊拍電到（沒有變黑炭）：豎起來的毛是原本的顏色，尖端冒黃色電光
const SPARK = '#fff27a';
function frizz(g, kind, light = false) {
  const h = ZAP_HEAD[kind];
  if (!h) return;
  const [cx, cy, n] = h;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.08 + (0.84 * i) / (n - 1));
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let r = 0;
    while (r < 24 && g.get(Math.round(cx + dx * r), Math.round(cy + dy * r)) !== null) r += 0.5;
    const len = i % 2 ? 2 : 3;
    let base = CHAR.dark;
    if (light) { // 往內退兩格（跳過描邊）拿身上的顏色
      const c = g.get(Math.round(cx + dx * (r - 1.5)), Math.round(cy + dy * (r - 1.5)));
      base = c && c !== 'o' ? c : 'W';
    }
    const tip = light ? SPARK : CHAR.ember;
    for (let k = 0; k < len; k++) g.set(cx + dx * (r + k), cy + dy * (r + k), k === len - 1 && i % (light ? 2 : 3) === 0 ? tip : base);
  }
  g.outline(light ? 'o' : CHAR.edge);
}

// X 光：整個人變成藍色底片，看得到白色的骨頭（被雷劈到的那一瞬間跟原本的樣子交替閃）
const XR = { bg: '#22348a', edge: '#121b4a', bone: '#eef6ff', boneSh: '#9ec4ff', hole: '#0b1030' };
const BONES = {
  alpaca(g, B, S, O) {
    g.blob(21, 11, 3.4, 3, B, { shade: S }); // 頭骨
    g.rect(19, 10, 2, 2, O);
    g.rect(22, 10, 2, 2, O);
    g.set(21, 13, O);
    g.rect(19, 14, 5, 1, B); // 下巴 + 暴牙
    g.set(20, 15, B);
    g.set(22, 15, B);
    for (const y of [16, 18, 20]) g.rect(20, y, 2, 1, B); // 頸椎
    g.line(5, 21, 19, 21, B); // 脊椎
    for (const x of [10, 12, 14, 16]) g.line(x, 22, x - 1, 25, S); // 肋骨
    g.blob(7, 23, 1.6, 1.3, B);
    for (const x of [7, 10, 16, 19]) { g.line(x + 1, 25, x + 1, 29, B); g.set(x + 2, 30, B); } // 腳
    g.line(3, 20, 5, 21, B); // 尾巴
  },
  persimmon(g, B, S, O) {
    g.blob(16, 15.5, 7.5, 5.6, B, { shade: S }); // 好大一顆頭骨
    for (const lx of [6, 18]) { // 眼鏡還戴著
      g.rect(lx, 14, 8, 1, 'k');
      g.rect(lx, 19, 8, 1, 'k');
      g.rect(lx, 14, 1, 6, 'k');
      g.rect(lx + 7, 14, 1, 6, 'k');
      g.rect(lx + 2, 15, 4, 3, O);
    }
    g.rect(14, 15, 4, 1, 'k');
    for (let x = 12; x <= 19; x++) g.set(x, 21, x % 2 ? S : B); // 牙齒
    g.line(16, 22, 16, 27, B); // 脊椎
    g.line(11, 24, 21, 24, S);
    g.line(12, 26, 20, 26, S);
    g.line(3, 20, 7, 22, B); // 手
    g.line(29, 20, 25, 22, B);
    for (const x of [11, 20]) { g.line(x, 27, x, 29, B); g.rect(x - 1, 29, 3, 1, B); } // 腳
    g.line(15, 6, 15, 8, B); // 蒂頭（也是骨頭）
  },
  marketer(g, B, S, O) {
    g.blob(21.5, 12.5, 2.9, 2.6, B, { shade: S }); // 頭骨
    g.rect(21, 11, 2, 2, O);
    g.rect(25, 13, 3, 1, B); // 嘴巴的骨頭
    g.line(19, 15, 17, 18, B); // 頸椎
    g.line(17, 19, 7, 22, B); // 脊椎
    for (const x of [10, 12, 14]) g.line(x, Math.round(19 + (17 - x) * 0.3) + 1, x + 1, 25, S); // 肋骨
    g.line(8, 20, 15, 18, S); // 翅膀骨
    g.line(1, 24, 7, 22, B); // 尾巴
    g.line(3, 21, 8, 21, S);
    for (const x of [14, 18]) { g.line(x, 26, x, 30, B); g.rect(x, 30, 3, 1, B); } // 腳
  },
};
function xray(g, kind) {
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const c = g.get(x, y);
      if (c !== null) g.set(x, y, c === 'o' ? XR.edge : XR.bg);
    }
  }
  BONES[kind]?.(g, XR.bone, XR.boneSh, XR.hole);
}

// ---------------- 巨型泡泡 ----------------
// 半徑 r 格的泡泡：幾乎透明的膜、彩虹色的邊（v 換一組顏色順序，閃一閃）、左上角一道反光
const SHEEN = ['#bfe3ffd8', '#ffc6ecd8', '#fff3a6d8', '#c8ffd9d8'];
function soap({ r = 20, v = 0 } = {}) {
  const n = 2 * r + 3;
  const g = new Grid(n, n);
  const c = n / 2;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const d = Math.hypot(dx, dy);
      if (d > r + 0.5) continue;
      if (d <= r - 0.5) {
        g.set(x, y, d > r - 1.6 ? '#ffffff48' : '#d8ecff30'); // 膜：邊緣稍微白一點
        continue;
      }
      const a = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
      g.set(x, y, SHEEN[(Math.floor(a * 8) + v) % SHEEN.length]);
    }
  }
  // 反光：左上角一段弧線 + 一個小點
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI * (1.12 + (0.28 * k) / 12);
    g.set(c + Math.cos(a) * r * 0.7 - 0.5, c + Math.sin(a) * r * 0.7 - 0.5, '#ffffffe6');
  }
  g.set(c + Math.cos(Math.PI * 1.5) * r * 0.7, c + Math.sin(Math.PI * 1.5) * r * 0.7 + 1, '#ffffffe6');
  g.outline('#5b8fd0b0');
  return g;
}
// 道具箱圖示：吹泡泡的棒子 + 一顆小泡泡
function wand() {
  const g = new Grid(16, 16);
  g.line(2, 14, 7, 9, 'p');
  g.line(3, 14, 8, 9, 'r');
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 10.5, y + 0.5 - 5.5);
      if (d >= 2.2 && d <= 3.6) g.set(x, y, 'p');
    }
  }
  g.outline();
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 3.5, y + 0.5 - 3.5);
      if (d <= 2.6 && g.get(x, y) === null) g.set(x, y, d > 1.6 ? 'v' : 'l');
    }
  }
  g.set(3, 2, 'h');
  return g;
}

// ---------------- 蜂窩 ----------------
// 一圈一圈的橘色蜂窩、底下一個黑洞、上面吊著一小截樹枝。half = 'L' / 'R'：砸破之後的半邊
function hive({ half } = {}) {
  const g = new Grid(16, 16);
  g.line(8, 0, 8, 2, 'd');
  const hw = [2, 3, 4, 5, 5.5, 6, 6.5, 6.5, 6.5, 6, 5.5, 4.5];
  hw.forEach((w, i) => {
    const y = i + 3;
    for (let x = Math.round(8 - w); x < Math.round(8 + w); x++) g.set(x, y, i % 3 === 2 ? 'X' : x < 8 - w + 2 ? 'y' : 'x');
  });
  g.blob(8, 11.5, 1.7, 1.5, 'k'); // 出入口
  if (half) {
    for (let y = 0; y < 16; y++) {
      const cut = 8 + (y % 2);
      for (let x = 0; x < 16; x++) if (half === 'L' ? x >= cut : x < cut) g.set(x, y, null);
    }
  }
  g.outline();
  return g;
}
// 蜜蜂：頭朝右，f 是翅膀上下兩格。fried：被雷劈焦
function bee({ f = 0, fried = false } = {}) {
  const g = new Grid(10, 8);
  if (f) g.stamp(3, 1, ['ll.', 'lhl']);
  else g.stamp(3, 2, ['lhll']);
  for (let x = 2; x <= 6; x++) g.rect(x, 4, 1, 3, x % 2 ? 'k' : 'Y');
  g.rect(7, 4, 1, 2, 'k'); // 頭
  g.set(1, 5, 'k'); // 屁股的針
  g.outline();
  g.set(7, 4, 'h'); // 眼睛
  if (fried) charcoal(g);
  return g;
}

// 成就解鎖的小獎盃
function trophy() {
  const g = new Grid(16, 16);
  g.blob(8, 3, 5, 5.6, 'Y', { shade: 'x', hi: 'h', clip: (x, y) => y >= 2 });
  g.rect(1, 3, 2, 1, 'Y');
  g.rect(1, 4, 1, 2, 'Y');
  g.rect(13, 3, 2, 1, 'Y');
  g.rect(14, 4, 1, 2, 'Y');
  g.rect(7, 8, 2, 3, 'x');
  g.rect(5, 11, 6, 2, 'X');
  g.rect(4, 13, 8, 1, 'X');
  g.outline();
  return g;
}

// 被叮出來的腫包：頭頂鼓起 1~3 顆粉紅色的包
const BUMP_AT = {
  alpaca: [[17.6, 3.2], [22.5, 1.6], [24.6, 3.4]],
  persimmon: [[10.6, 9.2], [21.6, 9.2], [18.6, 8.2]],
  marketer: [[20.4, 9.6], [23.2, 10.2], [21.8, 8.6]],
};
function bumpUp(g, kind, n) {
  for (const [x, y] of (BUMP_AT[kind] || []).slice(0, n)) g.blob(x, y, 1.6, 1.4, 'p', { shade: 'r', hi: 'h' });
  g.outline();
}

const BUILDERS = { alpaca, persimmon, marketer: dove, slipper, goldSlipper, coin, resign, pie, paper, toolbox, star, woolPuff, spit, scissors, hand, bucket, banana, note, rocket, knife, knifeIcon, smoke, qingHat, feather, keyboard: () => keyboard(), kbL: () => keyboard('L'), kbR: () => keyboard('R'), truck, truckIcon, exhaust, shard, slop, glob, slopPile, fly, stink, slopDrop, sprout, plunger, cloud, boltIcon, soap, wand, hive, hiveL: () => hive({ half: 'L' }), hiveR: () => hive({ half: 'R' }), bee, trophy, swatter, swatterIcon, duster, dusterIcon, chickFeather, glue, glueIcon };

export function build(kind, opts = {}) {
  const fn = opts.runover ? RUNOVER[kind] : BUILDERS[kind];
  if (!fn) throw new Error(`unknown sprite ${kind}`);
  const g = fn(opts);
  if (opts.xray) { // X 光：只剩底片和骨頭，其他效果都看不到
    xray(g, kind);
    return g;
  }
  if (opts.kb) kbPrint(g, kind);
  if (opts.tread) treadPrint(g, opts.tread, 0, 29, 0.7, 2); // 被輾過之後身上的胎痕
  if (opts.slop) slopStain(g, opts.slop); // 沾到廚餘
  if (opts.soot) sooty(g);
  if (opts.bumps) bumpUp(g, kind, opts.bumps); // 被蜜蜂叮的腫包
  if (opts.char) charcoal(g); // 被雷劈成黑炭
  if (opts.zap) frizz(g, kind); // 頭髮炸開
  else if (opts.buzz) frizz(g, kind, true); // 被電蚊拍電到：毛豎起來、尖端冒電光
  return g;
}
