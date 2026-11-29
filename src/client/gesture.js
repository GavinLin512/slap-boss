// 手機版浮動武器按鈕的純規則（沒有 DOM，方便測試）：
// 按下去之後分辨是點一下、拖曳還是長按；環狀選單放在哪、手指指到哪一格；按鈕位置夾在畫面裡。

export const LONG_MS = 380; // 按住多久算長按
export const DRAG_PX = 10; // 長按之前移動超過這個距離就是拖曳
export const PICK_PX = 14; // 長按叫出選單後，手指要再移動這麼多才開始選（不然放開就直接選到一格）
export const DEAD_R = 34; // 選單中心這一圈不選任何東西（滑回中間放開＝取消）

// 一次按壓：pending → drag（拖曳）或 long（長按）；放開時還是 pending 就是點一下
export const createPress = (x, y, t) => ({ x0: x, y0: y, t0: t, mode: 'pending' });
export function pressTick(p, t) {
  if (p.mode === 'pending' && t - p.t0 >= LONG_MS) p.mode = 'long';
  return p.mode;
}
export function pressMove(p, x, y, t) {
  if (pressTick(p, t) === 'pending' && Math.hypot(x - p.x0, y - p.y0) > DRAG_PX) p.mode = 'drag';
  return p.mode;
}
export const pressEnd = (p, t) => (pressTick(p, t) === 'pending' ? 'tap' : p.mode);

const clamp = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));

// 畫面可用範圍：w、h 是視窗大小，inset 是瀏海、圓角的安全距離
// 按鈕中心夾在畫面裡（size：按鈕邊長，m：離邊緣至少多遠）
export function clampPos(x, y, { w, h, inset = { t: 0, r: 0, b: 0, l: 0 }, size = 58, m = 8 }) {
  const half = size / 2 + m;
  return { x: clamp(x, inset.l + half, w - inset.r - half), y: clamp(y, inset.t + half, h - inset.b - half) };
}
// 位置存成畫面比例，旋轉、換尺寸之後還在差不多的地方
export const toFrac = (p, w, h) => ({ fx: p.x / w, fy: p.y / h });
export const fromFrac = (f, w, h) => ({ x: f.fx * w, y: f.fy * h });

// 環狀選單：n 格從正上方順時針排一圈；整圈要放得進畫面，放不下就把圓心往內移
export function ringLayout(n, cx, cy, { w, h, inset = { t: 0, r: 0, b: 0, l: 0 }, r = 92, item = 54, m = 8 }) {
  const c = clampPos(cx, cy, { w, h, inset, size: 2 * r + item, m });
  const items = Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a), a };
  });
  return { cx: c.x, cy: c.y, r, items };
}
// 手指指到哪一格：看方向，不看距離；在中心那一圈裡面就是 -1（沒選）
export function ringHit(px, py, ring, dead = DEAD_R) {
  const dx = px - ring.cx, dy = py - ring.cy;
  if (Math.hypot(dx, dy) < dead) return -1;
  const a = Math.atan2(dy, dx);
  let best = -1, bestD = Infinity;
  ring.items.forEach((it, i) => {
    const d = Math.abs(Math.atan2(Math.sin(a - it.a), Math.cos(a - it.a)));
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}
