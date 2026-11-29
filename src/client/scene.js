// 背景：加班中的辦公室。用像素格子畫（一格 = 畫布上 3 點），跟角色圖同一種風格。
// 窗外的天色跟著真實時間走（時鐘的指針在 main.js 畫）：白天是藍天，下班後天黑、對面大樓的燈一格一格亮著。
// 純資料模組（沒有 DOM）：main.js 每分鐘重畫一次，平常只把畫好的圖貼上去。
import { Grid } from './sprites.js';

export const CELL = 3; // 一格在畫布上是 3 點（畫布 360x640）
export const SCENE_W = 120, SCENE_H = 214;
// 給 main.js 疊字、畫秒針用的位置（畫布座標）
export const BOARD = { x: 15, y: 54, w: 120, h: 69 };
export const CLOCK = { x: 187.5, y: 88.5, r: 21 };

const C = {
  wall: '#3b3148', wallLit: '#43384f', stripe: '#372e44', ceil: '#2c2436',
  lamp: '#efe9dc', lampGlow: '#5a4d6c',
  base: '#271f30', baseTop: '#5a4c6e',
  floor: '#29222f', floorB: '#2e2736', fleck: '#352d3f',
  frame: '#1d1826', sill: '#6b5d80', sillSh: '#2a2233',
  board: '#f1eee6', boardSh: '#dcd6ca', boardFrame: '#9a93a8', boardFrameSh: '#6d6680', ink: '#3d6fe0', axis: '#bdb6c6', note: '#ffd84a', noteSh: '#d9a520',
  face: '#efe9df', faceSh: '#cfc6b8', hand: '#2a1830',
  pot: '#b4532a', potSh: '#7a2f1c', potHi: '#d0703e', leaf: '#4f8a3c', leafSh: '#2f6a2c', leafHi: '#7fbf5a', dead: '#8a6a2c',
  bin: '#5f6676', binSh: '#454b58', binHi: '#8b92a0', paper: '#f3eee6', paperSh: '#c9c2b6',
};

// 窗外天色：[上方, 下方, 遠方大樓, 近處大樓, 有沒有開燈]
function sky(hour) {
  if (hour >= 7 && hour < 16) return ['#5aa0e6', '#a8d4f5', '#7d93b3', '#5d6f8a', false];
  if (hour >= 16 && hour < 18.5) return ['#4a3a7c', '#ff9a63', '#5a4a78', '#352a4c', true];
  if (hour >= 5 && hour < 7) return ['#3a3a7a', '#f0a36b', '#4a4670', '#2e2a4a', true];
  return ['#0d1230', '#232a58', '#1a1d3c', '#0b0d1f', true];
}
const mix = (a, b, u) => {
  const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * u).toString(16).padStart(2, '0')).join('');
};
// 固定的亂數（每次畫出來一樣）
const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000;

function windowView(g, x0, y0, w, h, hour) {
  const [top, bot, far, near, lights] = sky(hour);
  for (let y = 0; y < h; y++) {
    const band = Math.floor((y / h) * 4) / 3; // 四段色帶，像素風的漸層
    g.rect(x0, y0 + y, w, 1, mix(top, bot, band));
  }
  const night = hour < 5 || hour >= 19;
  if (night) {
    for (let i = 0; i < 9; i++) { const sx = x0 + (hash(i, 3) % w), sy = y0 + (hash(i, 7) % Math.floor(h * 0.45)); g.set(sx, sy, hash(i, 11) % 3 ? '#cfd8ff' : '#ffffff'); }
    g.blob(x0 + 7, y0 + 5, 2.6, 2.6, '#f4f0d8'); // 月亮（缺一角）
    g.blob(x0 + 8.4, y0 + 4.2, 2.2, 2.2, top);
  } else if (hour >= 7 && hour < 16) {
    g.blob(x0 + 6, y0 + 5, 2.8, 2.8, '#fff3b0', { hi: '#ffffff' });
    g.blob(x0 + 21, y0 + 6, 4, 1.4, '#ffffff');
    g.blob(x0 + 24, y0 + 5, 2.4, 1.4, '#ffffff');
  }
  // 遠方大樓
  for (let x = 0; x < w; x++) {
    const bh = 5 + (hash(Math.floor(x / 3), 1) % 6);
    g.rect(x0 + x, y0 + h - bh, 1, bh, far);
  }
  // 台北 101（右邊）：一節一節往上，頂端一根尖塔
  const tx = x0 + w - 10;
  g.rect(tx, y0 + h - 4, 5, 4, near);
  for (let s = 0; s < 5; s++) { const sy = y0 + h - 6 - s * 2; g.rect(tx, sy, 5, 2, near); g.set(tx - 1, sy, near); g.set(tx + 5, sy, near); }
  g.rect(tx + 1, y0 + h - 16, 3, 2, near);
  g.rect(tx + 2, y0 + h - 20, 1, 4, near);
  // 近處大樓，下班後窗戶的燈一格一格亮著
  const blocks = [[0, 6, 8], [7, 5, 11], [13, 7, 6], [21, 4, 9]];
  for (const [bx, bw, bh] of blocks) {
    g.rect(x0 + bx, y0 + h - bh, bw, bh, near);
    if (!lights) continue;
    for (let y = y0 + h - bh + 1; y < y0 + h - 1; y += 2) for (let x = x0 + bx + 1; x < x0 + bx + bw - 1; x += 2) if (hash(x, y) % 3 === 0) g.set(x, y, '#ffd36b');
  }
}

// 鐘面：只畫 12、3、6、9 四個刻度；指針由 main.js 直接畫（這麼小的像素指針看不清楚）
function clockFace(g, cx, cy, r) {
  g.blob(cx, cy, r + 1, r + 1, C.frame);
  g.blob(cx, cy, r, r, C.face);
  g.blob(cx + 0.6, cy + 0.6, r, r, C.faceSh, { clip: (x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > r - 1 && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r }); // 右下緣一圈陰影
  const fx = Math.floor(cx), fy = Math.floor(cy);
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) g.set(fx + dx * (r - 1.5), fy + dy * (r - 1.5), C.hand);
}

function whiteboard(g, x0, y0, w, h) {
  g.rect(x0, y0, w, h, C.boardFrame);
  g.rect(x0, y0 + h - 1, w, 1, C.boardFrameSh);
  g.rect(x0 + 1, y0 + 1, w - 2, h - 2, C.board);
  g.rect(x0 + 1, y0 + h - 3, w - 2, 1, C.boardSh);
  g.rect(x0 + 4, y0 + h, w - 8, 1, C.boardFrameSh); // 放白板筆的槽
  // 一路往下掉的 KPI 折線
  const ax = x0 + 4, ay = y0 + h - 6;
  g.line(ax, y0 + 8, ax, ay, C.axis);
  g.line(ax, ay, x0 + w - 5, ay, C.axis);
  const pts = [[ax + 1, y0 + 10], [ax + 7, y0 + 12], [ax + 12, y0 + 9], [ax + 18, y0 + 13], [ax + 24, y0 + 15], [ax + 30, y0 + 18]];
  for (let i = 1; i < pts.length; i++) g.line(...pts[i - 1], ...pts[i], C.ink);
  const [ex, ey] = pts[pts.length - 1];
  g.set(ex - 1, ey - 1, C.ink); g.set(ex - 2, ey, C.ink); g.set(ex, ey - 2, C.ink); // 箭頭
  // 便利貼
  g.rect(x0 + w - 9, y0 + 3, 7, 6, C.note);
  g.rect(x0 + w - 9, y0 + 8, 7, 1, C.noteSh);
  g.line(x0 + w - 8, y0 + 5, x0 + w - 4, y0 + 5, C.noteSh);
}

function plant(g, x0, y0) {
  // 沒人照顧、有點垂頭喪氣的盆栽
  g.blob(x0 + 5, y0 - 10, 4.4, 5, C.leaf, { shade: C.leafSh, hi: C.leafHi });
  g.blob(x0 + 1, y0 - 6, 3.4, 3, C.leaf, { shade: C.leafSh });
  g.blob(x0 + 9, y0 - 5, 3.6, 2.6, C.leaf, { shade: C.leafSh });
  g.blob(x0 + 11.5, y0 - 2.5, 1.8, 1.3, C.dead);
  g.set(x0 + 3, y0 - 14, C.dead); g.set(x0 + 4, y0 - 15, C.dead);
  g.rect(x0 + 1, y0, 9, 2, C.potHi);
  g.rect(x0 + 2, y0 + 2, 7, 8, C.pot);
  g.rect(x0 + 7, y0 + 2, 2, 8, C.potSh);
}

function trash(g, x0, y0) {
  g.rect(x0, y0, 11, 1, C.binHi);
  g.rect(x0 + 1, y0 + 1, 9, 11, C.bin);
  g.rect(x0 + 7, y0 + 1, 3, 11, C.binSh);
  for (let y = y0 + 3; y < y0 + 11; y += 3) g.rect(x0 + 2, y, 5, 1, C.binSh);
  g.blob(x0 + 4, y0 - 1, 2.2, 1.6, C.paper, { shade: C.paperSh }); // 塞滿出來的廢紙
  g.blob(x0 - 4, y0 + 13, 1.8, 1.4, C.paper, { shade: C.paperSh });
  g.blob(x0 + 14, y0 + 14, 1.6, 1.3, C.paper, { shade: C.paperSh });
}

// date：要畫的時間（窗外天色、時鐘的時針分針）
export function buildScene(date = new Date()) {
  const hour = date.getHours() + date.getMinutes() / 60;
  const g = new Grid(SCENE_W, SCENE_H);
  // 牆：直條紋壁紙，中間被天花板的燈照亮一圈（邊緣用棋盤格混色）
  for (let y = 0; y < 150; y++) {
    for (let x = 0; x < SCENE_W; x++) {
      const dx = (x - 60) / 58, dy = (y - 92) / 74;
      const d = dx * dx + dy * dy;
      const lit = d < 0.7 || (d < 1 && (x + y) % 2 === 0);
      g.set(x, y, x % 8 === 0 ? C.stripe : lit ? C.wallLit : C.wall);
    }
  }
  g.rect(0, 0, SCENE_W, 3, C.ceil);
  // 日光燈：深色燈座、亮的燈管、下面一圈光暈
  g.rect(34, 0, 52, 1, C.frame);
  g.rect(36, 1, 48, 2, C.lamp);
  g.rect(32, 3, 56, 1, C.lampGlow);
  g.rect(28, 4, 64, 1, C.wallLit);
  // 踢腳板在角色腳的後面，角色是站在地毯上
  g.rect(0, 150, SCENE_W, 5, C.base);
  g.rect(0, 150, SCENE_W, 1, C.baseTop);
  for (let y = 155; y < SCENE_H; y++) {
    for (let x = 0; x < SCENE_W; x++) {
      const tile = (Math.floor(x / 10) + Math.floor((y - 155) / 6)) % 2;
      g.set(x, y, hash(x, y) % 17 === 0 ? C.fleck : tile ? C.floorB : C.floor);
    }
  }
  // 白板、時鐘、窗戶
  whiteboard(g, BOARD.x / CELL, BOARD.y / CELL, Math.round(BOARD.w / CELL), Math.round(BOARD.h / CELL));
  clockFace(g, CLOCK.x / CELL, CLOCK.y / CELL, 6.5);
  const wx = 79, wy = 18, ww = 36, wh = 22;
  g.rect(wx - 1, wy - 1, ww + 2, wh + 2, C.frame);
  windowView(g, wx, wy, ww, wh, hour);
  g.rect(wx + ww / 2, wy, 1, wh, C.frame); // 窗框
  g.rect(wx, wy + 10, ww, 1, C.frame);
  g.rect(wx - 3, wy + wh + 1, ww + 6, 1, C.sill);
  g.rect(wx - 3, wy + wh + 2, ww + 6, 1, C.sillSh);
  // 地上的盆栽、垃圾桶
  plant(g, 4, 148);
  trash(g, 104, 146);
  return g;
}
