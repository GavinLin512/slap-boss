import { build } from './sprites.js';
import { api } from './api.js';
import { RANKS, createAch, createSpeed, titleName } from './achievements.js';
import { CUT_MAX, EXTRA_SPRITES, FIN_LINE, KO_NAME, KO_TYPES, WEAPONS, cutLevel, decorate, garble } from './weapons.js';
import { BOARD, CELL, CLOCK, SCENE_H, SCENE_W, buildScene } from './scene.js';
import { LONG_MS, PICK_PX, clampPos, createPress, fromFrac, pressEnd, pressMove, pressTick, ringHit, ringLayout, toFrac } from './gesture.js';

// ================= 畫布 =================
const LW = 360, LH = 640;
const FONT = '-apple-system, "PingFang TC", "Noto Sans TC", sans-serif';
// 像素字體（style.css 的 @font-face）：只有 HUD 固定的字，其他字會落回系統字體
const PIXEL = `"DotGothic16", ${FONT}`;
document.fonts?.load?.('16px "DotGothic16"').catch(() => {});
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let K = 1;
function resize() {
  const wrap = document.getElementById('wrap');
  const s = Math.min(Math.min(wrap.clientWidth, 520) / LW, (wrap.clientHeight - 8) / LH);
  cv.style.width = LW * s + 'px';
  cv.style.height = LH * s + 'px';
  K = s * (devicePixelRatio || 1);
  cv.width = Math.round(LW * K);
  cv.height = Math.round(LH * K);
}
addEventListener('resize', resize);

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;

// ================= 精靈圖 =================
const cache = new Map();
function toCanvas(g) {
  const c = document.createElement('canvas');
  c.width = g.w;
  c.height = g.h;
  c.getContext('2d').putImageData(new ImageData(g.toRGBA(), g.w, g.h), 0, 0);
  return c;
}
function spr(kind, opts = {}) {
  const key = kind + JSON.stringify(opts);
  let c = cache.get(key);
  if (!c) {
    const g = EXTRA_SPRITES[kind] ? EXTRA_SPRITES[kind](opts) : decorate(build(kind, opts), kind, opts); // decorate：菜刀的削皮、剃羽毛
    c = toCanvas(g);
    cache.set(key, c);
  }
  return c;
}
function drawImg(img, x, y, scale = 3, rot = 0, alpha = 1, flip = false) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
  ctx.restore();
}
// ================= 音效 =================
const Sound = {
  on: true,
  ctx: null,
  nb: null,
  unlock() {
    if (!this.on) return;
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.out = this.ctx.createGain();
        this.out.gain.value = 0.5;
        this.out.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { /* 沒有音效也能玩 */ }
  },
  tone(type, f0, f1, dur, vol = 0.12, delay = 0) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.15, freq = 1200, type = 'bandpass', delay = 0) {
    const c = this.ctx;
    if (!this.nb) {
      const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.nb = b;
    }
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.nb;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  },
  play(name, p = 1) {
    if (!this.on || !this.ctx || this.ctx.state === 'closed') return;
    switch (name) {
      case 'slap': this.noise(0.07, 0.45, 2600 * p, 'highpass'); this.tone('triangle', 220 * p, 70, 0.1, 0.28); break;
      case 'bonk': this.tone('triangle', 300 * p, 80, 0.15, 0.32); this.noise(0.06, 0.25, 1500 * p); break;
      case 'punch': this.tone('sine', 150 * p, 45, 0.18, 0.5); this.noise(0.09, 0.4, 900 * p, 'lowpass'); break;
      case 'ko': this.noise(0.6, 0.45, 500, 'lowpass'); this.tone('sine', 140, 35, 0.5, 0.45); this.tone('square', 880, 1760, 0.25, 0.05, 0.1); break;
      case 'pop': this.tone('sine', 300 * p, 900 * p, 0.08, 0.1); break;
      case 'whoosh': this.noise(0.18, 0.15, 900); break;
      case 'blip': this.tone('square', 200 * p, 200 * p, 0.03, 0.025); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.12, 0.06, i * 0.1)); break;
      // 以下取自 meme 專案（73c338c）
      case 'coo': [[0, 0.17, 540, 500], [0.24, 0.36, 580, 470], [0.68, 0.22, 500, 450]].forEach(([d, len, f0, f1]) => this.tone('sine', f0, f1, len, 0.1, d)); break; // 斑鳩「咕咕—咕」
      case 'cooHit': this.tone('sine', 760, 430, 0.15, 0.11); break; // 被打嚇到「咕！」
      case 'swat': this.noise(0.12, 0.35, 4200, 'highpass'); this.tone('square', 1800, 600, 0.1, 0.06); this.tone('sawtooth', 120, 110, 0.16, 0.05); break; // 電蚊拍「啪滋」
      case 'whip': this.noise(0.14, 0.12, 2800); this.noise(0.05, 0.4, 3000, 'highpass', 0.12); this.tone('triangle', 260, 90, 0.08, 0.2, 0.12); break; // 雞毛撢子「咻—啪」
      case 'keyboard': [0, 0.035, 0.08, 0.11, 0.16, 0.2].forEach((d) => this.noise(0.03, 0.22, 3200, 'highpass', d)); this.tone('triangle', 240, 60, 0.18, 0.28); break;
      case 'horn': [0, 0.32].forEach((d) => { this.tone('square', 330, 320, 0.26, 0.08, d); this.tone('square', 415, 405, 0.26, 0.06, d); }); break;
      case 'crunch': this.noise(0.3, 0.4, 500, 'lowpass'); this.tone('sine', 150, 40, 0.3, 0.32); this.noise(0.1, 0.18, 2800, 'highpass', 0.04); break;
      case 'thunder': this.noise(0.15, 0.55, 2600, 'highpass'); this.tone('square', 1800, 200, 0.12, 0.08); this.noise(1.5, 0.45, 160, 'lowpass', 0.06); this.tone('sine', 80, 30, 1.2, 0.35, 0.06); break;
      case 'zzt': this.tone('sawtooth', 120, 110, 0.4, 0.07); this.tone('square', 240, 225, 0.4, 0.03); break;
      case 'coin': this.tone('square', 1319, 1319, 0.06, 0.06); this.tone('square', 1760, 1760, 0.22, 0.06, 0.07); break;
      case 'fanfare': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone('square', f, f, i === 5 ? 0.32 : 0.09, 0.06, i * 0.1)); break;
      case 'clack': [0, 0.04].forEach((d) => this.noise(0.025, 0.25, 3400 * p, 'highpass', d)); this.tone('triangle', 260 * p, 90, 0.07, 0.2); break; // 鍵盤敲下去「喀喀」
      case 'chop': this.noise(0.08, 0.28, 5200, 'highpass'); this.tone('sine', 2600 * p, 1900, 0.12, 0.035); this.tone('triangle', 190, 60, 0.08, 0.24, 0.03); break; // 菜刀「唰」
      case 'thwack': this.noise(0.09, 0.5, 1700 * p); this.tone('triangle', 170 * p, 50, 0.13, 0.34); break; // 藍白拖「啪」（橡膠拍下去比較悶）
      case 'promote': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('square', f, f, i === 5 ? 0.4 : 0.08, 0.06, i * 0.08)); this.tone('triangle', 131, 131, 0.6, 0.12, 0.4); break;
      default: break;
    }
  },
};
const sndBtn = document.getElementById('snd');
try { Sound.on = localStorage.getItem('beatboss-snd') !== '0'; } catch {}
const sndLabel = () => { sndBtn.classList.toggle('mute', !Sound.on); sndBtn.setAttribute('aria-label', '音效：' + (Sound.on ? '開' : '關')); };
sndLabel();
sndBtn.addEventListener('click', () => {
  Sound.on = !Sound.on;
  sndLabel();
  Sound.unlock();
  sndBtn.blur();
  try { localStorage.setItem('beatboss-snd', Sound.on ? '1' : '0'); } catch {}
});

// ================= 今日成績：以名字為準，每台裝置寫自己那一筆，看的時候再加總 =================
const pad2 = (n) => String(n).padStart(2, '0');
const todayStr = () => { const t = new Date(); return `${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`; };
const hmStr = (d = new Date()) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
// 名字規則跟伺服器（src/worker/plays.ts 的 normalizeName）一致：去掉控制與格式字元、合併空白、最多 16 個字
const normName = (v) => (typeof v === 'string' ? Array.from(v.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, 16).join('').trim() : '');
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
const newSid = () => {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
};
// 隱藏成就：依名字分開存在這台裝置（localStorage），職稱會跟著每日紀錄送到伺服器
let Ach = null;
function achFor(name) {
  const key = `beatboss-ach-${name}`;
  return createAch({
    store: { load: () => JSON.parse(ls.get(key) || 'null'), save: (d) => ls.set(key, JSON.stringify(d)) },
    koTypes: KO_TYPES,
    onUnlock: (a, before, after) => {
      showToast(a.name, `${a.egg ? '彩蛋' : '隱藏成就'}解鎖・${a.desc}`, '#ffd84a', 'fanfare');
      if (after > before) showToast(`升官了！${titleName(after)}`, `解鎖 ${Ach.count()} / ${Ach.total()} 個成就`, '#7fe0ff', 'promote');
      // 只會在最後一個解鎖的那一刻成立一次（已經解鎖的不會再呼叫 onUnlock）
      if (Ach.all()) {
        showToast('全部集滿！', '成就和彩蛋都到手・獲得黃金拖', '#ffd84a', 'promote');
        renderWeapons();
      }
      Stats.touch(); // 職稱要同步到伺服器，就算沒有新出手
      if (!statBox.hidden) renderStats();
    },
  });
}
// 成就判斷出錯也不能影響打人
const ach = (fn) => { if (!Ach) return; try { fn(Ach); } catch (e) { console.warn('成就判斷出錯', e); } };

const Stats = {
  day: todayStr(),
  name: '',
  sid: '', // 這台裝置今天、這個名字的紀錄編號；也是寫入憑證，不會出現在伺服器的回應裡
  mine: null,
  others: { total: 0, kos: 0, maxCombo: 0, maxRate: 0, bins: {} },
  dirty: false,
  writing: false,
  synced: false,
  init() {
    setInterval(() => { void this.flush(); ach((A) => A.flush()); }, 4000);
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void this.flush(true); });
    addEventListener('pagehide', () => { void this.flush(true); ach((A) => A.flush()); });
  },
  needName() { return !ls.get('beatboss-name') || ls.get('beatboss-name-day') !== this.day; },
  blank() { return { name: this.name, total: 0, kos: 0, maxCombo: 0, maxRate: 0, bins: {}, vic: {} }; },
  copy(d) { return { ...this.blank(), name: this.name, total: d.total || 0, kos: d.kos || 0, maxCombo: d.maxCombo || 0, maxRate: d.maxRate || 0, bins: { ...d.bins }, vic: { ...d.vic } }; },
  localKey() { return `beatboss-plays-${this.day}`; },
  localAll() { try { return JSON.parse(ls.get(this.localKey()) || '{}') || {}; } catch { return {}; } },
  saveLocal() { const all = this.localAll(); all[this.sid] = this.mine; ls.set(this.localKey(), JSON.stringify(all)); },
  // 連不到伺服器時，用這台裝置自己存的紀錄
  localDocs() { return Object.entries(this.localAll()).filter(([, v]) => v && typeof v === 'object').map(([id, v]) => ({ ...v, self: id === this.sid })); },
  async begin(name) {
    Board.reset();
    this.name = name;
    ls.set('beatboss-name', name);
    ls.set('beatboss-name-day', this.day);
    const sk = `beatboss-sid-${this.day}-${name}`;
    this.sid = ls.get(sk) || newSid();
    ls.set(sk, this.sid);
    const local = this.localAll()[this.sid];
    this.mine = local && local.name === name ? this.copy(local) : this.blank();
    this.others = { total: 0, kos: 0, maxCombo: 0, maxRate: 0, bins: {} };
    Ach = achFor(name);
    if (Ach.rank() > 0) this.dirty = true; // 讓伺服器知道你的職稱
    renderWeapons(); // 換了名字，黃金拖是否解鎖也跟著換
    await this.refresh(true);
    if (name === this.name) Board.rebase();
  },
  // 讀今天所有人的紀錄，挑出這個名字在其他裝置的部分；自己這台用記憶體裡最新的
  async refresh(adoptOwn = false) {
    const name = this.name, sid = this.sid;
    let docs = null;
    try {
      docs = await api.listDay(this.day, sid);
      this.synced = true;
    } catch {
      this.synced = false;
    }
    if (name !== this.name) return;
    if (docs) { Board.docs = docs; Board.live = true; }
    this.absorb(docs || this.localDocs(), adoptOwn);
  },
  absorb(docs, adoptOwn = false) {
    if (!this.mine) return;
    const o = { total: 0, kos: 0, maxCombo: 0, maxRate: 0, bins: {} };
    for (const d of docs) {
      if (!d || d.name !== this.name) continue;
      if (d.self) {
        // 換了瀏覽器資料或清過快取時，接回伺服器上比較多的那份
        if (adoptOwn && (d.total || 0) > this.mine.total) this.mine = this.copy(d);
        continue;
      }
      o.total += d.total || 0;
      o.kos += d.kos || 0;
      o.maxCombo = Math.max(o.maxCombo, d.maxCombo || 0);
      o.maxRate = Math.max(o.maxRate, d.maxRate || 0);
      for (const [k, v] of Object.entries(d.bins || {})) o.bins[k] = (o.bins[k] || 0) + (Number(v) || 0);
    }
    this.others = o;
  },
  touch() { if (this.mine) this.dirty = true; },
  hit(k = 1, kind) {
    if (!this.mine) return;
    const key = hmStr();
    this.mine.total += k;
    this.mine.bins[key] = (this.mine.bins[key] || 0) + k;
    if (kind) this.mine.vic[kind] = (this.mine.vic[kind] || 0) + k;
    this.touch();
    try { Board.onHit(); } catch {} // 排行榜出錯也不能影響打人
  },
  ko() { if (this.mine) { this.mine.kos++; this.touch(); } },
  combo(n) { if (this.mine && n > this.mine.maxCombo) { this.mine.maxCombo = n; this.touch(); } },
  // 手速：今天最快 1 秒打幾下（跟成就一樣，空揮也算）
  rate(n) { if (this.mine && n > this.mine.maxRate) { this.mine.maxRate = n; this.touch(); } },
  total() { return (this.mine ? this.mine.total : 0) + this.others.total; },
  merged() {
    const m = this.mine || this.blank();
    const bins = { ...this.others.bins };
    for (const [k, v] of Object.entries(m.bins)) bins[k] = (bins[k] || 0) + v;
    return { total: m.total + this.others.total, kos: m.kos + this.others.kos, maxCombo: Math.max(m.maxCombo, this.others.maxCombo), maxRate: Math.max(m.maxRate, this.others.maxRate), bins };
  },
  // 只在有新紀錄時寫，一次只寫一筆；離開頁面時用 keepalive 讓請求送得出去
  async flush(leaving = false) {
    if (!this.mine || !this.dirty || this.writing) return;
    this.writing = true;
    this.dirty = false;
    const m = this.mine;
    const body = { name: m.name, total: m.total, kos: m.kos, maxCombo: m.maxCombo, maxRate: m.maxRate, bins: { ...m.bins }, vic: { ...m.vic }, title: Ach ? Ach.rank() : 0 };
    this.saveLocal();
    try {
      await api.save(this.day, this.sid, body, leaving);
    } catch (e) {
      // 4xx 是資料被伺服器拒收，重送也一樣；其他錯誤（斷線、5xx）下次再送
      if (!(e && e.status >= 400 && e.status < 500)) this.dirty = true;
      else console.warn('紀錄被伺服器拒收', e.status, e.message);
    }
    this.writing = false;
  },
};
// 舊程式用的計數介面，接到今日成績
const Count = { add: (k = 1, kind) => Stats.hit(k, kind), get n() { return Stats.total(); } };
Stats.init();

// ================= 特效 =================
let floats = [], parts = [], glyphs = [], swings = [];
let shakeT = 0, shakeA = 0, flashT = 0, flashC = '#fff', freeze = 0;
function floatText(text, x, y, color = '#fff', size = 18, pixel = false) { floats.push({ text, x, y, t: 0, color, size, pixel }); }
function shake(a, t) { shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, t); }
function flash(c, t = 0.2) { flashC = c; flashT = t; }
function burst(img, x, y, n, { scale = 2, sp = 200, up = 260, life = [0.4, 0.8], grav = 700 } = {}) {
  for (let i = 0; i < n; i++) {
    parts.push({ img, x, y, vx: rand(-sp, sp), vy: rand(-up, -up * 0.2), r: rand(0, 6), vr: rand(-9, 9), t: 0, life: rand(...life), scale, grav });
  }
}
// 被打斷的話：一個字一個字噴出去
function glyphBurst(s, x, y, dir = 0) {
  const chars = [...s].filter((c) => c.trim()).slice(-12);
  chars.forEach((ch, i) => {
    glyphs.push({ ch, x: x + (i - chars.length / 2) * 13, y, vx: dir * rand(160, 360) + rand(-130, 130), vy: rand(-420, -160), r: 0, vr: rand(-10, 10), t: 0, life: rand(0.7, 1.1) });
  });
}
function swing(img, x0, y0, x1, y1, r0, r1, scale, life, flip = false) {
  swings.push({ img, x0, y0, x1, y1, r0, r1, scale, life, t: 0, flip });
}
function updateFx(dt) {
  floats.forEach((f) => (f.t += dt));
  floats = floats.filter((f) => f.t < 1.1);
  parts.forEach((p) => { p.t += dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; });
  parts = parts.filter((p) => p.t < p.life);
  glyphs.forEach((g) => { g.t += dt; g.vy += 800 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.r += g.vr * dt; });
  glyphs = glyphs.filter((g) => g.t < g.life);
  swings.forEach((s) => (s.t += dt));
  swings = swings.filter((s) => s.t < s.life + 0.06);
  shakeT -= dt;
  if (shakeT <= 0) shakeA = 0;
  flashT -= dt;
}
function drawFx() {
  parts.forEach((p) => drawImg(p.img, p.x, p.y, p.scale, p.r, 1 - p.t / p.life));
  glyphs.forEach((g) => {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.r);
    outlined(g.ch, 0, 0, 20, '#fffbe8', 1 - g.t / g.life);
    ctx.restore();
  });
  swings.forEach((s) => {
    const u = Math.min(1, s.t / s.life);
    const e = 1 - (1 - u) * (1 - u);
    drawImg(s.img, lerp(s.x0, s.x1, e), lerp(s.y0, s.y1, e), s.scale, lerp(s.r0, s.r1, e), s.t > s.life ? 1 - (s.t - s.life) / 0.06 : 1, s.flip);
  });
  floats.forEach((f) => {
    const a = f.t < 0.7 ? 1 : 1 - (f.t - 0.7) / 0.4;
    outlined(f.text, f.x, f.y - f.t * 40, f.size, f.color, a, f.pixel);
  });
}
function outlined(s, x, y, size, color, alpha = 1, pixel = false) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.font = pixel ? `${size}px ${PIXEL}` : `700 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 5);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1e1a24';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
  ctx.restore();
}
function txt(s, x, y, { size = 14, color = '#f3eee6', align = 'center', bold = false, base = 'middle', alpha = 1, pixel = false } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = pixel ? `${size}px ${PIXEL}` : `${bold ? '700 ' : ''}${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(s, x, y);
  ctx.restore();
}
function rrect(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}
function wrapText(s, maxW) {
  const out = [];
  let cur = '';
  for (const ch of s) {
    if (cur && ctx.measureText(cur + ch).width > maxW) { out.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
function bubble(x, yb, s, st = {}) {
  ctx.save();
  const size = st.size || 15;
  ctx.font = `${st.bold ? '700 ' : ''}${size}px ${FONT}`;
  const lines = wrapText(s || ' ', st.maxW || 170);
  const lh = size * 1.3;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
  const h = lines.length * lh + 12;
  const bx = clamp(x - w / 2, 6, LW - 6 - w);
  const by = yb - h - 10;
  const tx = clamp(x, bx + 14, bx + w - 14);
  ctx.fillStyle = st.bg || '#fffbe8';
  ctx.strokeStyle = st.border || '#3b2340';
  ctx.lineWidth = 2;
  rrect(bx, by, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tx - 7, by + h - 1);
  ctx.lineTo(tx, by + h + 9);
  ctx.lineTo(tx + 7, by + h - 1);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(tx - 7, by + h);
  ctx.lineTo(tx, by + h + 9);
  ctx.lineTo(tx + 7, by + h);
  ctx.stroke();
  ctx.fillStyle = st.fg || '#2a1830';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, bx + 10, by + 6 + i * lh));
  ctx.restore();
}

// ================= 角色：台詞、受傷、講話 =================
const NAME = { alpaca: '羊駝', persimmon: '柿子', marketer: '古菇顧' };
const TOP = { alpaca: 0, persimmon: 4, marketer: 0 };
const CPS = { alpaca: 0.07, persimmon: 0.1, marketer: 0.045 };
// 台詞：羊駝、柿子沿用原本的；古菇顧與 zap / truck / swat / whip / bumps / duster 取自 meme 專案 src/lines.json（73c338c）
// kbd / knife / slipper（打到時喊的）、shaved / smash（菜刀、拖鞋的 KO）是這裡自己寫的
const LINES = {
  alpaca: {
    idle: ['這個很簡單吧？', '明天早上給我', '我沒有要聽你的理由', '這個我們再討論一下', '我們要做全球市場', '我只是提個想法', '週末弄一下就好'],
    hit: ['你知道我是誰嗎？', '小心你的績效考核！', '你是哪個部門的？', '我的毛！很貴的！'],
    rocket: ['等一下啊啊啊——', '我要飛去全球市場了——'],
    zap: ['誰…誰去開一下除濕機', '我的毛…變鋼絲了', '這個電費算你的', '今天下班前給我查出是誰'],
    truck: ['誰叫的車？今天下班前給我查出來', '我的毛…被輾平了', '這台車是哪個部門的？'],
    swat: ['這個電費算你的！', '誰拿電蚊拍打老闆的？', '我不是蚊子！我是你老闆！'],
    whip: ['你知道我是誰嗎？', '這是家法嗎？', '小心你的績效考核！'],
    bumps: ['剛剛的事當沒發生', '…今天先開到這裡', '誰拿鍵盤打老闆的？給我查'],
    kbd: ['我的鍵盤！那是公司資產！', 'Ctrl+Z！給我復原！', '誰拿鍵盤打老闆的？'],
    knife: ['不要剃我的毛！', '我的毛！很貴的！', '這叫預算＆成本精簡？'],
    slipper: ['你拿拖鞋打我？', '這雙拖鞋是哪來的？', '小心你的績效考核！'],
    shaved: ['好冷…先扣年終', '我的毛…一根都不剩', '這叫預算＆成本精簡'],
    smash: ['我不是蟑螂…', '被拖鞋…打扁了…', '這雙拖鞋…給我查是誰的'],
  },
  persimmon: {
    idle: ['痾...你...有試過重開機嗎？', '這個喔...我...覺得', '這個...權限好像...不能開', '系統...沒問題，就是...是你的問題', '工單呢？', '這邊沒有收到你的工單'],
    hit: ['恩...喔....', '你被列入...黑名單了', 'IP 我記下了', '錯誤代碼 0x柿餅'],
    rocket: ['系統…過載…啊——', '這…不在…SOP裡——'],
    zap: ['系統…過熱…', '主機板…燒掉了…', '這…不在…保固範圍…'],
    truck: ['系統…被…輾過…', '這…不在…災難復原計畫裡', '眼鏡…要…開工單…換'],
    swat: ['被…電…到…了…', '我…不是…蚊子…', '靜電…超標…'],
    whip: ['痾…這…是…家法…嗎…', '我…要…開工單…', 'IP…我記下了…'],
    bumps: ['痾…頭上…多了…三個節點', '危機…解除…了嗎…', '這…要…開工單…報公傷'],
    kbd: ['我…的…鍵盤…', '按鍵…卡住了…', '這…要…開工單…'],
    knife: ['不…要…削…我…', '皮…是…防火牆…', '柿子…挑軟的…削…是吧'],
    slipper: ['痾…拖鞋…', '這…不在…SOP裡…', 'IP…我記下了…'],
    shaved: ['我…變…柿餅了…', '皮…沒了…要開工單…', '錯誤代碼 0x柿餅'],
    smash: ['我…不是…蟑螂…', '被…藍白拖…打扁…', '系統…被…壓縮了…'],
  },
  marketer: {
    idle: ['這個要更有感', '不夠 wow', '這個我用AI就可以做了，很簡單的', '下週就會看到這個量有起來', '要有記憶點', '這個 KPI 很簡單'],
    rant: ['我跟你講齁……', '然後我跟你說…', '這個我們之前就講過了', '重點是…', '我再補充一點', '等一下，我還沒講完', '所以說呢…', '你先聽我說完', '還有一件事', '我簡單講兩句', '這個很重要喔'],
    hit: ['我的形象！', '這不在提案裡', '注意你的品牌調性', '我的羽毛！！', '羽毛就是品牌形象'],
    special: ['我的羽毛！！', '羽毛就是品牌形象', '這很難理回來'],
    rocket: ['這聲量也太大了吧——', '我的官帽啊啊——'],
    zap: ['這個聲量…也太炸了', '我的羽毛！我的形象！', '這個曝光…很有感'],
    truck: ['這個曝光…也太有感了', 'EWK…這品牌很有記憶點', '我的帽子！我的形象！'],
    swat: ['我的羽毛！靜電了！', '這個觸及…很有電', '我不是蚊子！我是品牌！'],
    whip: ['用羽毛打羽毛…很不尊重', '這是…同類的羽毛！', '我的形象！'],
    bumps: ['這…是品牌記憶點…', '腫成這樣…很難做行銷', '沒事，這叫話題性'],
    duster: ['那…那是誰的羽毛？！', '雞毛撢子…是用同類做的…', '不要過來！'],
    kbd: ['我的文案！全亂了！', '這個…很有打字感', '這不在提案裡！'],
    knife: ['我的羽毛！不要剃！', '羽毛就是品牌形象', '這很難理回來'],
    slipper: ['拖鞋？很不國際化', '注意你的品牌調性', '這不在提案裡'],
    shaved: ['我變白斬雞了…', '沒有羽毛…就沒有品牌', '這個造型…很有記憶點…'],
    smash: ['我不是蟑螂！我是品牌！', '這個…叫扁平化設計', '被拖鞋打…很有記憶點'],
  },
};
function pickLine(kind) {
  const L = LINES[kind];
  return kind === 'marketer' && Math.random() < 0.5 ? pick(L.rant) : pick(L.idle);
}
function makeFoe(kind, x, y, scale, hp) {
  return { kind, x, y, scale, hp, maxHp: hp, rot: 0, rv: 0, ox: 0, ov: 0, face: 'normal', faceT: 0, talk: null, talkWait: rand(0.1, 0.5), hits: 0, buzzT: 0, xrayT: 0, kbT: 0, cuts: 0, ghost: 1, ghostT: 0 };
}
// 受傷程度 d（0~1）→ 精靈圖狀態；全部量化，快取不會無限長
function foeSprite(f, now, d) {
  if (f.xrayT > 0) return spr(f.kind, { xray: true }); // 被電蚊拍電到看見骨頭
  const o = { face: f.faceT > 0 ? f.face : d >= 0.75 ? 'dizzy' : 'normal' };
  if (f.buzzT > 0) o.buzz = true; // 毛豎起來、冒電光
  if (f.kbT > 0) o.kb = true; // 臉上的鍵盤印
  const sw = Math.min(3, Math.floor(d * 4));
  if (sw) o.swell = sw;
  const cut = cutLevel(f.cuts); // 菜刀處理到第幾級
  if (f.kind === 'alpaca') { const w = Math.min(4 - Math.min(4, Math.floor(d * 5)), CUT_MAX - cut); if (w !== 4) o.wool = w; } // 打掉的毛和剃掉的毛取比較少的那個
  if (f.kind === 'persimmon' && cut) o.peel = cut;
  if (f.kind === 'marketer') {
    const m = Math.max(0, Math.min(3, Math.floor(d * 4)) - cut); // 剃掉的羽毛不會再炸開
    if (m) o.mess = m;
    if (cut) o.pluck = cut;
    if (d >= 0.5) o.nohat = true;
    if (f.talk && f.talk.ci < f.talk.text.length && Math.floor(now / 110) % 2) o.talk = true;
  }
  return spr(f.kind, o);
}
function dmgFx(kind, d0, d1, x, y, scale = 3) {
  if (kind === 'alpaca' && Math.floor(d0 * 5) < Math.floor(d1 * 5)) {
    burst(spr('woolPuff'), x, y, 6, { scale, up: 320, sp: 240, life: [0.7, 1.2], grav: 500 });
    floatText('我的毛！', x, y - 30, '#ffd84a', 16);
    if (Math.floor(d1 * 5) >= 4) ach((A) => A.unlock('bald')); // 毛打光了
  }
  if (kind === 'marketer') {
    // 古菇顧：羽毛每亂一級就掉幾根；打到一半官帽飛掉
    const m0 = Math.min(3, Math.floor(d0 * 4)), m1 = Math.min(3, Math.floor(d1 * 4));
    const hatOff = d0 < 0.5 && d1 >= 0.5;
    if (m1 > m0) {
      burst(spr('feather'), x, y + 10, 3 + m1, { scale, up: 260, sp: 220, life: [0.9, 1.4], grav: 260 });
      if (!hatOff) floatText(pick(LINES.marketer.special), x, y - 30, '#ffd84a', 16);
    }
    if (hatOff) {
      parts.push({ img: spr('qingHat'), x, y: y - 10, vx: rand(-140, 140), vy: -560, r: 0, vr: rand(-9, 9), t: 0, life: 1.4, scale, grav: 900 });
      floatText('我的形象！', x, y - 30, '#ff6b6b', 16);
      ach((A) => A.unlock('hat'));
    }
  }
  if (kind === 'persimmon' && d0 < 0.75 && d1 >= 0.75) {
    floatText('藍屏了…', x, y - 30, '#9ec8ff', 16);
    ach((A) => A.unlock('bsod'));
  }
}
const headTop = (f) => f.y - 16 * f.scale + TOP[f.kind] * f.scale;
function updateFoe(f, dt) {
  f.faceT -= dt;
  f.buzzT -= dt;
  f.xrayT -= dt;
  f.kbT -= dt;
  f.rv += (-f.rot * 90 - f.rv * 9) * dt;
  f.rot += f.rv * dt;
  f.ov += (-f.ox * 120 - f.ov * 10) * dt;
  f.ox += f.ov * dt;
}
// text：畫出來的字（被鍵盤砸過會變亂碼），src：原本的台詞（判斷成就用）
const talkOf = (f, src, ci) => { const text = f.kbT > 0 ? garble(src) : src; return { text, src, ci: ci < 0 ? text.length : ci, t: 0, hold: ci < 0 ? 0.2 : 0 }; };
function newTalk(f, text) {
  f.talk = talkOf(f, text, 0);
  if (f.kind === 'marketer' && Math.random() < 0.5) Sound.play('coo'); // 開口前先咕咕叫
}
function shout(f, text) { f.talk = talkOf(f, text, -1); }
// 被鍵盤砸到：正在講的那句馬上變亂碼（一句只換一次，泡泡才不會一直跳）
function garbleTalk(f) {
  const tk = f.talk;
  if (!tk || tk.text !== tk.src) return;
  tk.text = garble(tk.src);
  tk.ci = Math.min(tk.ci, tk.text.length);
}
function tickTalk(f, dt, blip = false) {
  if (!f.talk) {
    f.talkWait -= dt;
    if (f.talkWait <= 0) newTalk(f, pickLine(f.kind));
    return;
  }
  const tk = f.talk;
  if (tk.ci < tk.text.length) {
    tk.t += dt;
    while (tk.t >= CPS[f.kind] && tk.ci < tk.text.length) {
      tk.t -= CPS[f.kind];
      tk.ci++;
      if (blip && tk.ci % 2) Sound.play('blip', { alpaca: 0.9, persimmon: 1.3, marketer: 1.7 }[f.kind]);
    }
  } else {
    tk.hold += dt;
    if (tk.hold > 1.2) { f.talk = null; f.talkWait = f.kbT > 0 ? rand(0.05, 0.2) : rand(0.2, 0.6); } // 被鍵盤砸到的人講個不停
  }
}
const talkText = (f) => (f.talk ? f.talk.text.slice(0, f.talk.ci) : '');
function cutTalk(f, x, y, dir) {
  if (!f.talk) return;
  glyphBurst(talkText(f), x, y, dir);
  f.talk = null;
  f.talkWait = rand(0.5, 0.9);
}
// ================= 背景：加班中的辦公室（scene.js 畫的像素圖，每分鐘重畫一次） =================
let sceneImg = null, sceneKey = '', vignette = null;
function drawScene(now = new Date()) {
  const key = `${now.getHours()}:${now.getMinutes()}`;
  if (key !== sceneKey) { sceneKey = key; sceneImg = toCanvas(buildScene(now)); }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sceneImg, 0, 0, SCENE_W * CELL, SCENE_H * CELL);
  txt('Q4：全球市場', BOARD.x + 7, BOARD.y + 11, { size: 11, color: '#c0392b', bold: true, align: 'left' }); // 白板筆寫的字
  // 時鐘的指針：跟著真實時間走
  const sec = now.getSeconds() + now.getMilliseconds() / 1000;
  const min = now.getMinutes() + sec / 60;
  const hand = (turn, len, width, color) => {
    const a = turn * Math.PI * 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(CLOCK.x, CLOCK.y);
    ctx.lineTo(CLOCK.x + Math.sin(a) * len, CLOCK.y - Math.cos(a) * len);
    ctx.stroke();
  };
  hand(((now.getHours() % 12) + min / 60) / 12, 9, 3, '#2a1830');
  hand(min / 60, 14, 2, '#2a1830');
  hand(sec / 60, 15, 1, '#e04848');
  ctx.lineCap = 'butt';
  // 四周暗一點，視線集中在中間的人身上
  if (!vignette) {
    vignette = ctx.createRadialGradient(180, 340, 150, 180, 340, 430);
    vignette.addColorStop(0, 'rgba(8,6,12,0)');
    vignette.addColorStop(1, 'rgba(8,6,12,.5)');
  }
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, LW, LH);
}
// HUD 的底：半透明深色圓角框
function pill(x, y, w, h) {
  ctx.fillStyle = 'rgba(18,14,23,.8)';
  rrect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.09)';
  ctx.lineWidth = 1;
  ctx.stroke();
}
function hud(extra) {
  const n = String(Count.n), rk = Board.rank();
  ctx.font = `20px ${PIXEL}`;
  const w = Math.max(rk ? 112 : 0, 70 + ctx.measureText(n).width);
  pill(8, 8, w, rk ? 44 : 30);
  txt('今日出手', 16, 23, { align: 'left', size: 12, color: '#b7aec4', pixel: true });
  txt(n, 68, 23, { align: 'left', size: 20, color: '#ffd84a', pixel: true });
  if (rk) txt(`全公司第 ${rk} 名`, 16, 42, { align: 'left', size: 12, color: rk === 1 ? '#ffd84a' : '#cfc8dc', pixel: true });
  if (extra) {
    ctx.font = `14px ${PIXEL}`;
    const ew = ctx.measureText(extra).width + 20;
    pill(352 - ew, 8, ew, 30);
    txt(extra, 342, 23, { align: 'right', size: 14, pixel: true });
  }
}
// 血條：格鬥遊戲那種，左邊頭像、上面名字；剛扣掉的血先留一段白色，過一下才縮回去
function hpBar(f) {
  const x = 80, y = 140, w = 242, h = 14;
  const r = clamp(f.hp / f.maxHp, 0, 1);
  ctx.fillStyle = '#120e17';
  rrect(36, 124, 38, 38, 7);
  ctx.fill();
  ctx.fillStyle = '#3a3147';
  rrect(39, 127, 32, 32, 5);
  ctx.fill();
  drawImg(spr(f.kind, { face: r < 0.25 ? 'dizzy' : f.faceT > 0 ? 'ouch' : 'normal' }), 55, 143, 1);
  txt(NAME[f.kind], x, 129, { align: 'left', size: 14, pixel: true });
  ctx.fillStyle = '#120e17';
  rrect(x - 3, y - 3, w + 6, h + 6, 5);
  ctx.fill();
  ctx.fillStyle = '#3a2f45';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#fff2c4';
  ctx.fillRect(x, y, w * clamp(f.ghost, r, 1), h);
  ctx.fillStyle = r > 0.5 ? '#ffd84a' : r > 0.25 ? '#f5892a' : '#e04848';
  ctx.fillRect(x, y, w * r, h);
  ctx.fillStyle = 'rgba(255,255,255,.3)';
  ctx.fillRect(x, y + 2, w * r, 3);
  ctx.fillStyle = 'rgba(18,14,23,.35)';
  for (let i = 1; i < 10; i++) ctx.fillRect(x + Math.round((w * i) / 10), y, 1, h);
}

// ================= KO 結局：看打倒時拿的武器（weapons.js 的 ko），畫在下一個角色後面 =================
// 被打倒時的樣子（最大傷害；菜刀處理過的地方也留著），各結局再加上自己的效果
function koOpts(f) {
  const o = { face: 'dizzy', swell: 3 };
  const cut = cutLevel(f.cuts);
  if (f.kind === 'alpaca') o.wool = 0;
  if (f.kind === 'persimmon' && cut) o.peel = cut;
  if (f.kind === 'marketer') { o.mess = Math.max(0, 3 - cut); o.nohat = true; if (cut) o.pluck = cut; }
  return o;
}
function startFinisher(f, side, type, w) {
  const o = { type, f, side, t: 0, dx: 0, dy: 0, vx: 0, vy: 0, r: 0, vr: 0, alpha: 1, hit: false, gold: w?.id === 'gold', line: pick(LINES[f.kind][FIN_LINE[type]]) };
  if (type === 'rocket') { o.vx = side * 520; o.vy = -950; o.vr = side * 14; Sound.play('ko'); }
  if (type === 'bolt') { Sound.play('thunder'); flash('#cfe8ff', 0.25); }
  if (type === 'truck') { o.tx = -side * 420; Sound.play('horn'); } // 卡車從另一邊開過來，往打的方向輾過去
  if (type === 'kb') { o.ky = -300; o.kx = 0; Sound.play('whoosh'); } // 鍵盤從天而降
  if (type === 'knife') { o.ky = -360; Sound.play('whoosh'); } // 菜刀從天而降插在腳邊，人一下子被剃光 / 削好皮 / 剃光羽毛
  if (type === 'smash') { o.sy = -460; Sound.play('whoosh'); } // 巨大的藍白拖從天而降，像打蟑螂一樣拍扁
  return o;
}
function updateFinisher(o, dt) {
  o.t += dt;
  const t = o.t;
  if (o.type === 'rocket') {
    o.vy += 900 * dt; o.dx += o.vx * dt; o.dy += o.vy * dt; o.r += o.vr * dt;
    o.alpha = 1 - t / 1.6;
    return t < 1.6;
  }
  if (o.type === 'bolt') { // X 光閃幾下 → 黑炭冒煙 → 倒下去
    if (t > 0.45 && !o.hit) { o.hit = true; Sound.play('zzt'); }
    if (t > 0.45 && Math.random() < dt * 12) burst(spr('smoke'), 180 + o.dx + rand(-50, 50), 300 + o.dy, 1, { scale: 4, sp: 40, up: 160, life: [0.6, 1], grav: -60 });
    if (t > 0.8) { o.vy += 1600 * dt; o.dy += o.vy * dt; o.r += o.side * 2.4 * dt; }
    o.alpha = t < 1.3 ? 1 : 1 - (t - 1.3) / 0.4;
    return t < 1.7;
  }
  if (o.type === 'truck') { // 車頭碰到就輾扁，扁掉的人留在地上，卡車自己開走
    o.tx += o.side * 950 * dt;
    if (!o.hit && o.side * o.tx >= -140) { o.hit = true; Sound.play('crunch'); shake(12, 0.3); }
    o.alpha = t < 1.1 ? 1 : 1 - (t - 1.1) / 0.4;
    return t < 1.5;
  }
  if (o.type === 'kb') { // 鍵盤砸頭彈開 → 腫包、鍵盤印 → 沉下去
    if (!o.hit) {
      o.ky += 2200 * dt;
      if (o.ky >= 0) { o.ky = 0; o.hit = true; Sound.play('keyboard'); shake(10, 0.25); o.kvy = -700; o.kvx = o.side * 260; }
    } else {
      o.kvy += 2000 * dt; o.ky += o.kvy * dt; o.kx += o.kvx * dt;
      if (t > 0.6) o.dy += 300 * dt * (1 + (t - 0.6) * 4);
    }
    o.alpha = t < 1.1 ? 1 : 1 - (t - 1.1) / 0.4;
    return t < 1.5;
  }
  if (o.type === 'knife') { // 菜刀插在腳邊 → 處理完畢、冷到發抖 → 沉下去
    if (!o.hit) {
      o.ky += 2600 * dt;
      if (o.ky >= 0) {
        o.ky = 0; o.hit = true; Sound.play('chop', 0.8); Sound.play('bonk', 0.6); shake(8, 0.2);
        burst(spr(CUT_FX[o.f.kind]), 180, 330, 10, { scale: 4, sp: 300, up: 420, life: [0.8, 1.3], grav: 600 });
      }
    } else {
      o.dx = t < 1 ? Math.sin(t * 70) * 3 : 0; // 冷到發抖
      if (t > 0.9) o.dy += 300 * dt * (1 + (t - 0.9) * 4);
    }
    o.alpha = t < 1.2 ? 1 : 1 - (t - 1.2) / 0.4;
    return t < 1.6;
  }
  if (o.type === 'smash') { // 拖鞋拍下去 → 扁掉的人留在地上，拖鞋抬起來
    if (!o.hit) {
      o.sy += 3000 * dt;
      if (o.sy >= 0) {
        o.sy = 0; o.hit = true; o.ht = t; Sound.play('thwack', 0.6); Sound.play('crunch'); shake(14, 0.3);
        if (o.gold) { Sound.play('coin'); burst(spr('coin'), 180, 440, 10, { scale: 3, sp: 320, up: 520 }); }
      }
    } else if (t - o.ht > 0.35) o.sy -= 1400 * dt;
    o.alpha = t < 1.1 ? 1 : 1 - (t - 1.1) / 0.4;
    return t < 1.5;
  }
  return false;
}
function finisherSprite(o) {
  const k = o.f.kind, base = koOpts(o.f);
  if (o.type === 'bolt') {
    if (o.t < 0.45) return Math.floor(o.t / 0.07) % 2 ? spr(k, { xray: true }) : spr(k, base);
    return spr(k, { ...base, char: true, zap: true });
  }
  if (o.type === 'truck' && o.hit) return spr(k, { runover: true, tread: 2, nohat: k === 'marketer' });
  if (o.type === 'kb' && o.hit) return spr(k, { ...base, kb: true, bumps: 3 });
  if (o.type === 'knife' && o.hit) return spr(k, { ...koOpts({ ...o.f, cuts: 99 }), face: 'shock' }); // 處理完畢
  if (o.type === 'smash' && o.hit) return spr(k, { runover: true, nohat: k === 'marketer' });
  return spr(k, base);
}
function drawFinisher(o) {
  const a = clamp(o.alpha, 0, 1);
  const scale = o.type === 'rocket' ? 7 * Math.max(0.3, 1 - o.t * 0.45) : 7;
  drawImg(finisherSprite(o), 180 + o.dx, 372 + o.dy, scale, o.r, a);
  if (o.type === 'truck') drawImg(spr('truck'), 180 + o.tx, 412, 3.5, 0, 1, o.side > 0); // 卡車的圖車頭朝左
  if (o.type === 'kb') drawImg(spr('keyboard'), 180 + o.kx, 222 + o.ky, 6, o.hit ? o.side * 0.5 : 0, a);
  if (o.type === 'knife') drawImg(spr('knife', { stuck: o.hit }), 180 + o.side * 105, 482 + o.ky, 5, 0, a, o.side < 0); // 插進地板：刀口那一半埋起來
  if (o.type === 'smash') drawImg(spr(o.gold ? 'goldSlipper' : 'slipper'), 180, 404 + o.sy, 14, 0, o.hit && o.t - o.ht > 0.35 ? a : 1);
  outlined(o.line, clamp(180 + o.dx * 0.5, 90, 270), 300 + Math.min(0, o.dy) * 0.4, 17, '#fff', a);
}

// ================= 武器：資料在 weapons.js；這裡是揮擊的樣子、音效和特效 =================
const allAch = () => !!Ach && Ach.all(); // 成就和彩蛋全部集滿
const Weapon = {
  id: ls.get('beatboss-weapon') || 'hand',
  dusterHits: 0, // 雞毛撢子打了幾下（越打越禿）
  usable: (w) => !w.reward || allAch(),
  current() {
    const w = WEAPONS.find((x) => x.id === this.id);
    return w && this.usable(w) ? w : WEAPONS[0];
  },
  set(id) {
    const w = WEAPONS.find((x) => x.id === id);
    if (!w || !this.usable(w)) return;
    this.id = id;
    ls.set('beatboss-weapon', id);
    renderWeapons();
  },
  // 0、0.25、0.5、0.75：量化過，精靈圖快取才不會無限長
  dusterBald() { return Math.min(3, Math.floor(this.dusterHits / 60)) * 0.25; },
};
const CUT_FX = { alpaca: 'woolPuff', persimmon: 'peelStrip', marketer: 'feather' }; // 菜刀處理下來的東西
const CUT_WORD = { alpaca: '剃毛！', persimmon: '削皮！', marketer: '剃羽毛！' };
const KEYCAPS = ['Q', 'W', 'E', 'R', 'A', 'S', 'D', 'Z', 'X', 'Esc', 'Tab', 'Ctrl', 'Alt', 'Fn', 'F5', 'Del', 'Enter', 'Shift']; // 取自 meme 專案
function weaponSwing(w, side, cy) {
  if (w.id === 'swatter' || w.id === 'duster') {
    // 長柄武器：網子 / 羽毛那一頭朝對手揮過去
    const img = w.id === 'swatter' ? spr('swatter', { lit: true }) : spr('duster', { bald: Weapon.dusterBald() });
    swing(img, 180 - side * 150, cy - 10, 180 + side * 10, cy + 30, -side * 1.3, side * 0.35, 4.5, 0.1, side < 0);
  } else if (w.id === 'knife') {
    // 菜刀：刀口朝下，由上往下砍
    swing(spr('knife'), 180 - side * 150, cy - 70, 180 + side * 10, cy + 10, -side * 0.6, side * 0.5, 4, 0.1, side < 0);
  } else if (w.id === 'keyboard') {
    swing(spr('keyboard'), 180 - side * 160, cy - 40, 180 + side * 15, cy, -side * 1.1, side * 0.3, 6, 0.1, side < 0);
  } else {
    const img = { gold: 'goldSlipper', slipper: 'slipper' }[w.id] || 'hand';
    swing(spr(img), 180 - side * 170, cy - 30, 180 + side * 20, cy, -side * 0.7, side * 0.2, 6, 0.1, side < 0);
  }
}
// 每一下打中時，各武器自己的音效與特效
function weaponHit(w, f, side) {
  if (w.id === 'swatter') {
    Sound.play('swat');
    f.buzzT = 0.35; // 毛豎起來、冒電光
    if (f.hits % 6 === 5) { f.xrayT = 0.1; Sound.play('zzt'); } // 偶爾電到看見骨頭
  } else if (w.id === 'duster') {
    Sound.play('whip');
    const before = Weapon.dusterBald();
    Weapon.dusterHits++;
    const after = Weapon.dusterBald();
    if (after > before || Math.random() < 0.25) burst(spr('chickFeather'), 180 + side * 20, f.y - 40, after > before ? 6 : 1, { scale: 4, sp: 180, up: 220, life: [0.8, 1.3], grav: 260 });
    if (after >= 0.75) ach((A) => A.unlock('dusterBald'));
    if (f.kind === 'marketer') {
      burst(spr('feather'), f.x, f.y - 30, 1, { scale: 5, sp: 200, up: 240, life: [0.9, 1.4], grav: 260 }); // 自己的羽毛也被打掉
      if (!f.dusted) { f.dusted = true; shout(f, pick(LINES.marketer.duster)); }
      ach((A) => A.unlock('kin'));
    }
  } else if (w.id === 'keyboard') {
    Sound.play('clack', rand(0.9, 1.15));
    f.kbT = 3; // 接下來 3 秒講話都是亂碼
    garbleTalk(f);
    if (Math.random() < 0.35) glyphBurst(pick(KEYCAPS), 180 + side * 30, f.y - 60, side); // 鍵帽噴出去
  } else if (w.id === 'knife') {
    Sound.play('chop', rand(0.9, 1.1));
    const c0 = cutLevel(f.cuts);
    f.cuts++;
    const c1 = cutLevel(f.cuts);
    if (c0 < CUT_MAX) burst(spr(CUT_FX[f.kind]), f.x + side * 30, f.y - 50, c1 > c0 ? 6 : 1, { scale: f.kind === 'persimmon' ? 4 : 3, sp: 220, up: 280, life: [0.7, 1.2], grav: 500 });
    if (c1 > c0) floatText(CUT_WORD[f.kind], f.x, f.y - 100, '#ffd84a', 18);
    if (f.kind === 'alpaca' && c1 >= CUT_MAX) ach((A) => A.unlock('bald')); // 剃光也算把毛打光
  } else if (w.id === 'slipper') {
    Sound.play('thwack', rand(0.9, 1.15) + Math.min(D.combo, 30) * 0.01);
  } else if (w.id === 'gold') {
    Sound.play('thwack', 1.3);
    if (f.hits % 5 === 0) Sound.play('coin');
    burst(spr('coin'), f.x + side * 50, f.y - 40, 1, { scale: 3, sp: 220, up: 320 });
  } else {
    Sound.play('slap', rand(0.85, 1.15) + Math.min(D.combo, 30) * 0.012);
  }
}
const weaponBar = document.getElementById('weapons');
function renderWeapons() {
  weaponBar.textContent = '';
  const cur = Weapon.current();
  WEAPONS.forEach((w, i) => {
    const ok = Weapon.usable(w);
    const b = document.createElement('button');
    b.type = 'button';
    if (w === cur) b.className = 'on';
    b.disabled = !ok;
    b.title = ok ? `${w.label}（按 ${i + 1}）` : '成就和彩蛋全部集滿後出現';
    b.setAttribute('aria-label', ok ? w.label : '未解鎖的武器');
    b.setAttribute('aria-pressed', String(w === cur));
    const img = document.createElement('img');
    img.src = spriteURL(spr(w.icon));
    img.alt = '';
    b.append(img);
    if (w === cur) { // 武器太多，只有選中的那把顯示名字
      const label = document.createElement('span');
      label.textContent = w.label;
      b.append(label);
    }
    b.addEventListener('click', () => { Weapon.set(w.id); b.blur(); });
    weaponBar.appendChild(b);
  });
  renderFab(cur);
}

// ================= 手機版：浮動武器按鈕 + 環狀選單 =================
// 按鈕可以拖到畫面任何地方（像 iPhone 的輔助觸控）；點一下或長按叫出一圈武器。
// 長按不放：手指滑到想要的武器上放開就換；滑回中間放開＝取消；沒滑就放開，選單留著用點的。
// 「手機版」＝觸控為主、沒有滑鼠游標的裝置。網址加 ?ui=mobile 可以在電腦上預覽，?ui=desktop 強制電腦版
const fab = document.getElementById('fab');
const fabImg = fab.querySelector('img');
const fabHint = document.getElementById('fabHint');
const ringEl = document.getElementById('ring');
const ringItems = ringEl.querySelector('.ringi');
const ringName = ringEl.querySelector('.ringc b');
const ringSub = ringEl.querySelector('.ringc span');
const touchMQ = matchMedia('(hover: none) and (pointer: coarse)');
const uiForce = new URLSearchParams(location.search).get('ui');
const ring = { open: false, mode: '', hi: -1, layout: null, at: 0 };
// 觸控時，打開選單的那一下放開後瀏覽器還會補一個 click，可能落在剛出現的選單上：剛打開的一小段時間不理它
const ringJustOpened = () => ring.mode !== 'key' && performance.now() - ring.at < 350;
let touchUI = false;
let fabPos = { x: -200, y: -200 };
let press = null;
let pressTimer = 0;
let fabClickSkip = false;
const buzz = () => { try { navigator.vibrate?.(8); } catch { /* 不支援震動 */ } };

// 安全範圍（瀏海、圓角、底部橫條）：用一個看不見的元素讀 env()
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
document.body.appendChild(safeProbe);
function view() {
  const cs = getComputedStyle(safeProbe);
  const px = (v) => parseFloat(v) || 0;
  return { w: innerWidth, h: innerHeight, inset: { t: px(cs.paddingTop), r: px(cs.paddingRight), b: px(cs.paddingBottom), l: px(cs.paddingLeft) } };
}
function applyUIMode() {
  touchUI = uiForce === 'mobile' || (uiForce !== 'desktop' && touchMQ.matches);
  weaponBar.hidden = touchUI;
  fab.hidden = !touchUI;
  fabHint.hidden = !touchUI || !!ls.get('beatboss-fab-seen');
  if (!touchUI) closeRing();
  resize(); // 武器列有沒有佔高度，畫布大小不一樣
  placeFab();
}
touchMQ.addEventListener?.('change', applyUIMode);
addEventListener('resize', () => { closeRing(); placeFab(); });

// 預設在畫布右下角（不擋到血條和角色）；拖過就照存下來的比例放
function placeFab(p) {
  if (!touchUI) return;
  const v = view();
  if (!p) {
    let saved = null;
    try { saved = JSON.parse(ls.get('beatboss-fab') || 'null'); } catch { /* 壞掉就用預設 */ }
    if (saved && Number.isFinite(saved.fx) && Number.isFinite(saved.fy)) p = fromFrac(saved, v.w, v.h);
    else { const r = cv.getBoundingClientRect(); p = { x: r.right - 42, y: r.top + r.height * 0.86 }; }
  }
  fabPos = clampPos(p.x, p.y, { ...v, size: 58 });
  fab.style.setProperty('--x', `${fabPos.x}px`);
  fab.style.setProperty('--y', `${fabPos.y}px`);
  if (!fabHint.hidden) { // 提示放在按鈕上方，靠左太近就往右挪、太上面就放到下面
    const hw = fabHint.offsetWidth, hh = fabHint.offsetHeight;
    const hx = Math.max(v.inset.l + 8 + hw, Math.min(v.w - v.inset.r - 8, fabPos.x + 29));
    const hy = fabPos.y - 37 - hh < v.inset.t + 8 ? fabPos.y + 37 + hh : fabPos.y - 37;
    fabHint.style.setProperty('--x', `${hx}px`);
    fabHint.style.setProperty('--y', `${hy}px`);
  }
}
function renderFab(cur) {
  fabImg.src = spriteURL(spr(cur.icon));
  fab.setAttribute('aria-label', `換武器，目前是${cur.label}`);
  ringItems.textContent = '';
  WEAPONS.forEach((w, i) => {
    const ok = Weapon.usable(w);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `it${w === cur ? ' cur' : ''}${ok ? '' : ' lock'}`;
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(w === cur));
    b.setAttribute('aria-label', ok ? `${w.label}，KO：${KO_NAME[w.ko]}` : '未解鎖的武器');
    b.style.setProperty('--i', String(i));
    const img = document.createElement('img');
    img.src = spriteURL(spr(w.icon));
    img.alt = '';
    b.append(img);
    b.addEventListener('click', () => { if (!ringJustOpened()) pickWeapon(i); });
    b.addEventListener('focus', () => setHi(i));
    ringItems.appendChild(b);
  });
}
function showRingInfo(i) {
  const w = WEAPONS[i];
  const ok = Weapon.usable(w);
  ringName.textContent = ok ? w.label : '？？？';
  ringSub.textContent = ok ? `KO：${KO_NAME[w.ko]}` : '成就和彩蛋全部集滿後出現';
}
function openRing(mode) {
  if (ring.open || !touchUI) return;
  const L = ringLayout(WEAPONS.length, fabPos.x, fabPos.y, view());
  Object.assign(ring, { open: true, mode, hi: -1, layout: L, at: performance.now() });
  ringEl.style.setProperty('--cx', `${L.cx}px`);
  ringEl.style.setProperty('--cy', `${L.cy}px`);
  [...ringItems.children].forEach((b, i) => {
    b.style.setProperty('--x', `${L.items[i].x}px`);
    b.style.setProperty('--y', `${L.items[i].y}px`);
  });
  const cur = WEAPONS.indexOf(Weapon.current());
  showRingInfo(cur);
  ringEl.hidden = false;
  fab.classList.add('under');
  void ringEl.offsetWidth; // 先排版一次，武器才會從中間展開
  ringEl.classList.add('open');
  if (!fabHint.hidden) { fabHint.hidden = true; ls.set('beatboss-fab-seen', '1'); }
  Sound.play('pop', 1.3);
  buzz();
  if (mode === 'key') ringItems.children[cur]?.focus();
}
function closeRing() {
  if (!ring.open) return;
  const wasKey = ring.mode === 'key';
  Object.assign(ring, { open: false, hi: -1 });
  ringEl.classList.remove('open');
  ringEl.hidden = true;
  fab.classList.remove('under');
  [...ringItems.children].forEach((b) => b.classList.remove('hi'));
  if (wasKey) fab.focus();
}
function setHi(i) {
  if (!ring.open || i === ring.hi) return;
  ring.hi = i;
  [...ringItems.children].forEach((b, j) => b.classList.toggle('hi', j === i));
  showRingInfo(i >= 0 ? i : WEAPONS.indexOf(Weapon.current()));
  if (i >= 0 && ring.mode === 'slide') { buzz(); Sound.play('blip', 1.6); }
}
function pickWeapon(i) {
  const w = WEAPONS[i];
  if (!Weapon.usable(w)) { // 還沒解鎖：用點的就留著選單看說明，用滑的就直接關掉
    if (ring.mode === 'slide') closeRing();
    else setHi(i);
    return;
  }
  Weapon.set(w.id); // 會重畫按鈕和選單
  ring.mode = ring.mode === 'key' ? 'key' : '';
  closeRing();
  Sound.play('pop', 0.9);
}
function startSlide() {
  fab.classList.remove('press');
  openRing('slide');
}
fab.addEventListener('contextmenu', (e) => e.preventDefault()); // Android 長按不要跳出選單
fab.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || ring.open) return;
  e.preventDefault();
  Sound.unlock();
  fabClickSkip = false;
  try { fab.setPointerCapture(e.pointerId); } catch { /* 拿不到也能用 */ }
  press = { ...createPress(e.clientX, e.clientY, performance.now()), id: e.pointerId, fx: fabPos.x, fy: fabPos.y, picking: false };
  fab.classList.add('press');
  clearTimeout(pressTimer);
  pressTimer = setTimeout(() => { if (press && pressTick(press, performance.now()) === 'long' && !ring.open) startSlide(); }, LONG_MS);
});
fab.addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id) return;
  const was = press.mode;
  const m = pressMove(press, e.clientX, e.clientY, performance.now());
  if (m === 'drag') {
    if (was !== 'drag') { clearTimeout(pressTimer); fab.classList.remove('press'); fab.classList.add('drag'); fabHint.hidden = true; }
    placeFab({ x: press.fx + e.clientX - press.x0, y: press.fy + e.clientY - press.y0 });
  } else if (m === 'long') {
    if (!ring.open) startSlide();
    // 選單可能為了放進畫面而移動過，手指不在正中間：要先真的移動，才開始選
    if (!press.picking && Math.hypot(e.clientX - press.x0, e.clientY - press.y0) > PICK_PX) press.picking = true;
    if (press.picking) setHi(ringHit(e.clientX, e.clientY, ring.layout));
  }
});
function endPress(e, cancelled) {
  if (!press || e.pointerId !== press.id) return;
  clearTimeout(pressTimer);
  fab.classList.remove('press', 'drag');
  const p = press;
  press = null;
  fabClickSkip = true; // 接下來那個 click 是這一下按的，不要再開一次
  const m = pressEnd(p, performance.now());
  if (m === 'drag') {
    const v = view();
    ls.set('beatboss-fab', JSON.stringify(toFrac(fabPos, v.w, v.h)));
  } else if (cancelled) {
    if (ring.mode === 'slide') closeRing(); // 被系統打斷：不選任何東西
  } else if (m === 'tap') {
    openRing('tap');
  } else if (m === 'long') {
    if (!ring.open) openRing('tap');
    else if (p.picking) { if (ring.hi >= 0) pickWeapon(ring.hi); else closeRing(); }
    else { ring.mode = 'tap'; ring.at = performance.now(); } // 長按但沒滑：選單留著，用點的選
  }
}
fab.addEventListener('pointerup', (e) => endPress(e, false));
fab.addEventListener('pointercancel', (e) => endPress(e, true));
fab.addEventListener('lostpointercapture', (e) => endPress(e, true));
// 鍵盤、讀螢幕軟體：Enter / 空白鍵 / click 打開選單
fab.addEventListener('click', () => {
  if (fabClickSkip) { fabClickSkip = false; return; }
  openRing('key');
});
fab.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  e.stopPropagation(); // 不要變成打一下
  openRing('key');
});
ringEl.addEventListener('click', (e) => { if (e.target === ringEl && !ringJustOpened()) closeRing(); }); // 點空白處關掉
ringEl.addEventListener('keydown', (e) => {
  const items = [...ringItems.children];
  const i = items.indexOf(document.activeElement);
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Tab: e.shiftKey ? -1 : 1 }[e.key];
  if (e.key === 'Escape') { ring.mode = 'key'; closeRing(); }
  else if (step) items[(Math.max(0, i) + step + items.length) % items.length].focus();
  else return;
  e.preventDefault();
  e.stopPropagation();
});

// ================= D：來回巴掌 =================
const D = {
  ORDER: ['alpaca', 'persimmon', 'marketer'],
  init() {
    this.idx = 0;
    this.round = 0;
    this.combo = 0;
    this.comboT = 0;
    this.popT = 0;
    this.side = 1;
    this.drag = null;
    this.out = null;
    this.nextT = 0;
    this.lastSlap = 0;
    this.speed = createSpeed(); // 手速：最近 1 秒打幾下
    this.spawn();
  },
  spawn() {
    const kind = this.ORDER[this.idx % 3];
    const f = makeFoe(kind, 180, 372, 7, 24 + this.round * 8);
    f.ox = 280;
    this.f = f;
    newTalk(f, pickLine(kind));
  },
  slap(side) {
    const now = performance.now();
    if (now - this.lastSlap < 55) return;
    this.lastSlap = now;
    // 手速量的是手，換人空檔的空揮也算；不然打倒一個要等下一個上場，第 1 輪怎麼打都到不了門檻
    const rate = this.speed.hit(now);
    Stats.rate(rate);
    ach((A) => A.speed(rate));
    const f = this.f;
    const cy = f ? f.y - 20 : 340;
    const w = Weapon.current();
    weaponSwing(w, side, cy);
    if (!f) {
      // 換人空檔：空揮不計數，但連打不斷
      Sound.play('whoosh');
      if (this.comboT > 0) this.comboT = 0.9;
      return;
    }
    this.combo++;
    this.comboT = 0.9;
    this.popT = 0.14; // 連打數字彈一下
    f.ghostT = 0.45; // 血條的白色那段先停一下
    Count.add(1, f.kind);
    Stats.combo(this.combo);
    ach((A) => {
      if (!A.has('first')) A.unlock('first');
      if (this.combo === 30) A.unlock('combo30');
      if (this.combo === 100) A.unlock('combo100');
      if (Count.n >= 1000 && !A.has('k1000')) A.unlock('k1000');
    });
    weaponHit(w, f, side);
    if (f.kind === 'marketer' && Math.random() < 0.35) Sound.play('cooHit');
    f.rv += side * 7;
    f.ov += side * 280;
    f.face = 'ouch';
    f.faceT = 0.3;
    const d0 = 1 - f.hp / f.maxHp;
    f.hp -= this.combo >= 15 ? 2 : 1;
    const d1 = clamp(1 - f.hp / f.maxHp, 0, 1);
    if (w.id !== 'keyboard') cutTalk(f, f.x, headTop(f) - 20, side); // 鍵盤不打斷，是讓他講亂碼
    burst(spr('star'), f.x + side * 60, f.y - 30, 3, { scale: 3 });
    shake(2 + Math.min(this.combo, 12) * 0.35, 0.09);
    floatText(pick(w.pops), f.x + rand(-80, 80), f.y - rand(50, 120), w.id === 'gold' ? '#ffd84a' : '#fff', 20 + Math.min(this.combo, 20));
    f.hits++;
    if (f.hits % 7 === 0) shout(f, pick(LINES[f.kind][w.line]));
    dmgFx(f.kind, d0, d1, f.x, f.y - 60, 5);
    if (f.hp <= 0) this.ko(side);
  },
  ko(side) {
    const f = this.f;
    freeze = 0.13;
    Stats.ko();
    flash('#fff', 0.15);
    shake(14, 0.45);
    floatText('KO！', 180, 220, '#ffd84a', 60, true);
    const w = Weapon.current();
    const type = this.forceKO || w.ko; // 結局看打倒時拿的武器；forceKO：開發時指定結局用
    if (w.id === 'swatter') {
      floatText('電好電滿！', 180, 270, '#9ec8ff', 26);
      ach((A) => A.unlock('charged'));
    }
    this.out = startFinisher(f, side, type, w); // 上一個結局還沒播完就直接換掉
    ach((A) => A.sawKO(type));
    this.f = null;
    this.idx++;
    if (this.idx % 3 === 0) {
      this.round++;
      ach((A) => {
        A.unlock('sweep');
        if (this.round + 1 >= 5) A.unlock('round5');
      });
    }
    this.nextT = 0.35;
  },
  update(dt) {
    this.comboT -= dt;
    this.popT -= dt;
    if (this.f) { const f = this.f; f.ghostT -= dt; if (f.ghostT <= 0) f.ghost = Math.max(f.hp / f.maxHp, f.ghost - dt * 0.9); }
    if (this.comboT <= 0) this.combo = 0;
    if (this.f) { updateFoe(this.f, dt); tickTalk(this.f, dt, true); }
    if (this.out && !updateFinisher(this.out, dt)) this.out = null;
    if (!this.f) { this.nextT -= dt; if (this.nextT <= 0) this.spawn(); }
  },
  down(x, y, isKey) {
    if (isKey) { this.side = -this.side; this.slap(this.side); return; }
    const side = x < 180 ? 1 : -1;
    this.side = side;
    this.slap(side);
    this.drag = { lx: x, acc: 0 };
  },
  move(x) {
    const d = this.drag;
    if (!d) return;
    d.acc += x - d.lx;
    d.lx = x;
    if (Math.abs(d.acc) > 30) { this.slap(Math.sign(d.acc)); d.acc = 0; }
  },
  up() { this.drag = null; },
  key(code) {
    if (code === 'ArrowLeft') this.slap(-1);
    else if (code === 'ArrowRight') this.slap(1);
    else this.down(null, null, true);
  },
  draw(now) {
    drawScene();
    if (this.out) drawFinisher(this.out);
    const f = this.f;
    if (f) {
      const d = clamp(1 - f.hp / f.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(10,8,14,.45)'; // 腳下的影子
      ctx.beginPath();
      ctx.ellipse(f.x + f.ox, 478, 76, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      drawImg(foeSprite(f, now, d), f.x + f.ox, f.y, f.scale, f.rot);
      const s = talkText(f);
      if (s) bubble(f.x + f.ox * 0.3, headTop(f) - 4, s, { size: 17, maxW: 230 });
      hpBar(f);
    } else outlined('下一位…', 180, 142, 16, '#cfc8dc', 1, true);
    hud(`第 ${this.round + 1} 輪`);
    if (this.combo >= 3) {
      const pop = 1 + Math.max(0, this.popT) * 2.4;
      ctx.save();
      ctx.translate(180, 548);
      ctx.scale(pop, pop);
      outlined(`${this.combo} 連打`, 0, 0, 28 + Math.min(this.combo, 30) * 0.6, this.combo >= 15 ? '#ff6b6b' : '#ffd84a', 1, true);
      ctx.restore();
      // 手速：打到手速成就的門檻會變色
      const rate = this.speed.rate(now);
      txt(`1 秒 ${rate} 下`, 180, 584, { size: 15, color: rate >= 15 ? '#ff6b6b' : rate >= 10 ? '#ffd84a' : '#cfc8dc', pixel: true });
    }
    txt('點，或左右來回滑', 180, 612, { size: 13, color: '#8d8399', pixel: true });
  },
};

// ================= 切換、輸入、主迴圈 =================
const mode = D;
function startGame() {
  mode.init();
  renderWeapons();
  applyUIMode(); // 會呼叫 resize()
}

function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * LW, y: ((e.clientY - r.top) / r.height) * LH };
}
let activePtr = null;
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  Sound.unlock();
  if (activePtr !== null) return;
  activePtr = e.pointerId;
  try { cv.setPointerCapture(e.pointerId); } catch {}
  const p = toLogical(e);
  mode.down?.(p.x, p.y, false);
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activePtr) return;
  const p = toLogical(e);
  mode.move?.(p.x, p.y);
});
function endPtr(e) {
  Sound.unlock(); // 手機觸控要在放開時才算使用者手勢
  if (e.pointerId !== activePtr) return;
  activePtr = null;
  const p = toLogical(e);
  mode.up?.(p.x, p.y, e.type === 'pointercancel');
}
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('lostpointercapture', endPtr);
cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (document.querySelector('.ov:not([hidden])')) return; // 面板開著時不打
  if (ring.open) { if (e.key === 'Escape') closeRing(); return; } // 在選武器，不打
  if (document.activeElement === fab) return;
  const n = /^Digit([1-9])$/.exec(e.code);
  if (n && WEAPONS[Number(n[1]) - 1]) { Weapon.set(WEAPONS[Number(n[1]) - 1].id); return; } // 數字鍵換武器
  if (e.code !== 'Space' && !e.code.startsWith('Arrow')) return;
  e.preventDefault();
  Sound.unlock();
  if (e.repeat) return;
  mode.key?.(e.code);
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (freeze > 0) freeze -= dt;
  else {
    mode.update(dt, now);
    updateFx(dt);
  }
  ctx.setTransform(K, 0, 0, K, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#2f2839';
  ctx.fillRect(0, 0, LW, LH);
  if (shakeT > 0) ctx.translate(rand(-shakeA, shakeA), rand(-shakeA, shakeA));
  mode.draw(now);
  drawFx();
  drawToast(dt);
  if (flashT > 0) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.globalAlpha = Math.min(1, flashT * 3);
    ctx.fillStyle = flashC;
    ctx.fillRect(0, 0, LW, LH);
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}

// ================= 名字與今日成績面板 =================
const $ = (id) => document.getElementById(id);
const nameBox = $('nameBox'), nameIn = $('nameIn'), statBox = $('statBox');
function askName() {
  nameIn.value = ls.get('beatboss-name') || '';
  nameBox.hidden = false;
  setTimeout(() => nameIn.focus(), 60);
}
$('nameForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const n = normName(nameIn.value);
  if (!n) { nameIn.focus(); return; }
  nameIn.blur();
  nameBox.hidden = true;
  await Stats.flush();
  await Stats.begin(n);
});
$('rename').addEventListener('click', () => { statBox.hidden = true; askName(); });
$('stClose').addEventListener('click', () => { statBox.hidden = true; });
statBox.addEventListener('click', (e) => { if (e.target === statBox) statBox.hidden = true; });
$('stats').addEventListener('click', (e) => { e.currentTarget.blur(); void openStats(); });

async function openStats() {
  statBox.hidden = false;
  $('stName').textContent = Stats.name ? `${Stats.name} 的今日成績` : '今日成績';
  renderStats();
  $('stNote').textContent = '讀取中…';
  await Stats.flush();
  await Stats.refresh();
  renderStats();
  $('stNote').textContent = Stats.synced ? '已合併這個名字今天在所有裝置的紀錄。' : '連不到伺服器，先顯示這台裝置的紀錄。';
}

const toMin = (k) => Number(k.slice(0, 2)) * 60 + Number(k.slice(3, 5));
const fmtMin = (m) => `${pad2(Math.floor(m / 60) % 24)}:${pad2(m % 60)}`;
// 依時間跨度自動決定一格幾分鐘，最多 24 格
function bucketize(bins) {
  const keys = Object.keys(bins).filter((k) => /^\d\d:\d\d$/.test(k) && bins[k] > 0).sort();
  if (!keys.length) return null;
  const first = toMin(keys[0]), last = toMin(keys[keys.length - 1]);
  const size = [1, 5, 10, 15, 30, 60, 120].find((s) => Math.floor(last / s) - Math.floor(first / s) + 1 <= 24) || 120;
  const start = Math.floor(first / size) * size;
  const n = Math.floor(last / size) - Math.floor(first / size) + 1;
  const bars = Array.from({ length: n }, (_, i) => ({ t: start + i * size, v: 0 }));
  for (const k of keys) bars[Math.floor((toMin(k) - start) / size)].v += bins[k];
  return { bars, size };
}
function niceStep(max) {
  const raw = Math.max(1, max / 4);
  const p = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}
// 成就清單（算職稱）和彩蛋清單（不算職稱）：已解鎖的顯示說明，沒解鎖的只給提示（和進度）
function renderAch() {
  const head = $('achHead'), list = $('achList'), eggHead = $('eggHead'), eggList = $('eggList');
  list.textContent = '';
  eggList.textContent = '';
  if (!Ach) { head.textContent = '隱藏成就'; eggHead.textContent = '彩蛋'; return; }
  head.textContent = `隱藏成就 ${Ach.count()} / ${Ach.total()}・職稱：${titleName(Ach.rank())}`;
  eggHead.textContent = `彩蛋 ${Ach.eggCount()} / ${Ach.eggs.length}・不算職稱，全部集滿送黃金拖`;
  const pg = Ach.progress();
  const best = pg.speed ? `（目前最快 1 秒 ${pg.speed} 下）` : '';
  const extra = { allKO: `（看過 ${pg.kos} / ${pg.koTotal} 種）`, speed10: best, speed15: best };
  const fill = (ul, items) => {
    const got = items.filter((a) => Ach.has(a.id)), locked = items.filter((a) => !Ach.has(a.id));
    for (const a of [...got, ...locked]) {
      const has = Ach.has(a.id);
      const li = mk('li', has ? 'got' : '');
      li.append(mk('b', '', has ? a.name : '？？？'), mk('span', '', has ? a.desc : a.hint + (extra[a.id] || '')));
      ul.appendChild(li);
    }
  };
  fill(list, Ach.list);
  fill(eggList, Ach.eggs);
}
function renderStats() {
  renderAch();
  const m = Stats.merged();
  $('stTotal').textContent = m.total;
  $('stKo').textContent = m.kos;
  $('stCombo').textContent = m.maxCombo;
  $('stRate').textContent = m.maxRate;
  const chart = $('chart'), tip = $('tip'), table = $('stTable');
  tip.hidden = true;
  chart.textContent = '';
  table.textContent = '';
  const b = bucketize(m.bins);
  if (!b) {
    const d = document.createElement('div');
    d.className = 'empty';
    d.textContent = '今天還沒有紀錄，先去打幾下。';
    chart.appendChild(d);
    $('stBin').textContent = '';
    return;
  }
  $('stBin').textContent = `（每 ${b.size} 分鐘一格）`;
  const W = Math.max(260, chart.clientWidth || 300), H = 190;
  const L = 36, R = 8, T = 12, B = 24;
  const pw = W - L - R, ph = H - T - B;
  const maxV = Math.max(...b.bars.map((x) => x.v));
  const step = niceStep(maxV);
  const top = Math.max(step, Math.ceil(maxV / step) * step);
  const slot = pw / b.bars.length;
  const bw = Math.max(2, Math.min(28, slot - 2));
  const y = (v) => T + ph - (v / top) * ph;
  const css = getComputedStyle(document.documentElement);
  const tok = (n) => css.getPropertyValue(n).trim();
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `今天每 ${b.size} 分鐘的出手次數，最多一格 ${maxV} 次`);
  const el = (tag, attrs, text) => {
    const e = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    svg.appendChild(e);
    return e;
  };
  for (let v = 0; v <= top; v += step) {
    if (v > 0) el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: tok('--grid'), 'stroke-width': 1 });
    el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: tok('--muted') }, String(v));
  }
  const every = Math.ceil(b.bars.length / 5);
  b.bars.forEach((bar, i) => {
    const cx = L + slot * i + slot / 2;
    if (bar.v > 0) {
      const h = Math.max(2, y(0) - y(bar.v)), x0 = cx - bw / 2, y0 = y(0) - h, r = Math.min(4, bw / 2, h);
      el('path', { d: `M${x0},${y(0)} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${y(0)} Z`, fill: tok('--accent') });
    }
    if (i % every === 0) el('text', { x: cx, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: tok('--muted') }, fmtMin(bar.t));
    const hit = el('rect', { x: L + slot * i, y: T, width: slot, height: ph, fill: 'transparent' });
    const show = () => {
      const sx = chart.clientWidth / W;
      tip.textContent = `${fmtMin(bar.t)}–${fmtMin(bar.t + b.size)}　${bar.v} 次`;
      tip.style.left = `${clamp(cx * sx, 60, chart.clientWidth - 60)}px`;
      tip.style.top = `${y(bar.v) * sx - 6}px`;
      tip.hidden = false;
    };
    hit.addEventListener('pointerenter', show);
    hit.addEventListener('pointerdown', show);
  });
  el('line', { x1: L, x2: W - R, y1: y(0), y2: y(0), stroke: tok('--muted'), 'stroke-width': 1 });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') tip.hidden = true; });
  chart.appendChild(svg);
  // 明細表：有出手的時段
  const tr = (cells, th) => {
    const r = document.createElement('tr');
    for (const c of cells) { const d = document.createElement(th ? 'th' : 'td'); d.textContent = c; r.appendChild(d); }
    table.appendChild(r);
  };
  tr(['時段', '次數'], true);
  for (const bar of b.bars) if (bar.v > 0) tr([`${fmtMin(bar.t)}–${fmtMin(bar.t + b.size)}`, String(bar.v)]);
}

// ================= 今日怒氣榜：所有人今天的紀錄 =================
const KINDS = ['alpaca', 'persimmon', 'marketer'];
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
const shortName = (s, n = 7) => ([...s].length > n ? [...s].slice(0, n).join('') + '…' : s);
const fmtN = (n) => n.toLocaleString('en-US');
// 別人寫的資料一律當不可信：名字要是字串、數字要是有限正整數
// docs 裡 self 為 true 的是這台裝置自己的那筆，改用記憶體裡最新的 mine
function aggregate(docs, mine) {
  const by = new Map();
  const add = (d) => {
    const name = normName(d && d.name);
    if (!name) return;
    let r = by.get(name);
    if (!r) { r = { name, total: 0, kos: 0, maxCombo: 0, maxRate: 0, vic: { alpaca: 0, persimmon: 0, marketer: 0 }, first: '', last: '', lunch: 0, title: 0 }; by.set(name, r); }
    r.title = Math.max(r.title, Math.min(RANKS.length - 1, num(d.title)));
    r.total += num(d.total);
    r.kos += num(d.kos);
    r.maxCombo = Math.max(r.maxCombo, num(d.maxCombo));
    r.maxRate = Math.max(r.maxRate, num(d.maxRate));
    const vic = d.vic && typeof d.vic === 'object' ? d.vic : {};
    for (const k of KINDS) r.vic[k] += num(vic[k]);
    const bins = d.bins && typeof d.bins === 'object' ? d.bins : {};
    for (const [k, v] of Object.entries(bins)) {
      const n = num(v);
      if (!n || !/^\d\d:\d\d$/.test(k)) continue;
      if (!r.first || k < r.first) r.first = k;
      if (!r.last || k > r.last) r.last = k;
      if (k >= '12:00' && k < '13:30') r.lunch += n;
    }
  };
  for (const d of docs) if (d && !d.self) add(d);
  if (mine) add(mine);
  const rows = [...by.values()].filter((r) => r.total > 0).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  rows.forEach((r) => { r.rank = 1 + rows.filter((o) => o.total > r.total).length; });
  return rows;
}
const TIERS = [[3000, '已經不是人了'], [1500, '怒氣核電廠'], [700, '手不會痠嗎'], [300, '打紅眼了'], [100, '火氣上來了'], [30, '手開始癢了'], [1, '輕輕拍一下']];
const tierOf = (t) => (TIERS.find(([min]) => t >= min) || [0, '還沒出手'])[1];
const favOf = (r) => { const k = KINDS.reduce((a, b) => (r.vic[b] > r.vic[a] ? b : a)); return r.vic[k] > 0 ? k : ''; };
const AWARDS = [
  { label: '連打狂魔', val: (r) => r.maxCombo, min: 5, say: (r) => `最高 ${r.maxCombo} 連打` },
  { label: '手速最快', val: (r) => r.maxRate, min: 5, say: (r) => `1 秒打了 ${r.maxRate} 下` },
  { label: 'KO 收割機', val: (r) => r.kos, min: 1, say: (r) => `打倒 ${r.kos} 個` },
  { label: '老闆剋星', val: (r) => r.vic.alpaca, min: 1, say: (r) => `打羊駝 ${fmtN(r.vic.alpaca)} 下` },
  { label: 'IT 的惡夢', val: (r) => r.vic.persimmon, min: 1, say: (r) => `打柿子 ${fmtN(r.vic.persimmon)} 下` },
  { label: '行銷終結者', val: (r) => r.vic.marketer, min: 1, say: (r) => `打${NAME.marketer} ${fmtN(r.vic.marketer)} 下` },
  { label: '早鳥出拳', val: (r) => (r.first ? 1440 - toMin(r.first) : 0), min: 1, say: (r) => `${r.first} 就開打` },
  { label: '午休不休息', val: (r) => r.lunch, min: 1, say: (r) => `午休打了 ${fmtN(r.lunch)} 下` },
  { label: '下班還在打', val: (r) => (r.last >= '18:30' ? toMin(r.last) : 0), min: 1, say: (r) => `${r.last} 還在打` },
];

// 畫面上方的橫幅：成就、升官、超車輪流顯示，一次一條；排太多就丟掉最舊的
const toastQ = [];
let toast = null;
function showToast(a, b, color, sound) {
  if (toastQ.length >= 4) toastQ.shift();
  toastQ.push({ a, b, color, sound, t: 0 });
}
function drawToast(dt) {
  if (!toast) {
    toast = toastQ.shift() || null;
    if (toast && toast.sound) Sound.play(toast.sound);
  }
  if (!toast) return;
  toast.t += dt;
  const T = toastQ.length ? 1.5 : 2.2, t = toast.t;
  if (t > T) { toast = null; return; }
  const alpha = Math.min(1, t * 6, (T - t) * 3);
  const y = 52 + Math.min(0, (t - 0.18) * 180);
  ctx.save();
  ctx.setTransform(K, 0, 0, K, 0, 0);
  ctx.globalAlpha = alpha;
  // 框的寬度看標題和說明哪個比較寬（以前只量標題，說明長一點就跑出框）
  ctx.font = `13px ${FONT}`;
  const bw = toast.b ? ctx.measureText(toast.b).width : 0;
  ctx.font = `bold 20px ${FONT}`;
  const w = Math.min(340, Math.max(ctx.measureText(toast.a).width, bw, toast.b ? 140 : 0) + 36);
  const bs = bw > w - 24 ? Math.max(10, Math.floor((13 * (w - 24)) / bw)) : 13; // 還是太長就把說明的字縮小
  ctx.fillStyle = 'rgba(30,26,36,.94)';
  rrect(180 - w / 2, y, w, toast.b ? 54 : 36, 12);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = toast.color;
  ctx.stroke();
  txt(toast.a, 180, y + 18, { size: 20, bold: true, color: toast.color, alpha });
  if (toast.b) txt(toast.b, 180, y + 40, { size: bs, color: '#f3eee6', alpha });
  ctx.restore();
}

const Board = {
  docs: null, live: false, busy: false, fails: 0, timer: 0, gen: 0,
  rows: [], rivals: [], p: 0, base: 0, above: new Set(), armed: false, begun: false, cool: new Map(),
  start() {
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.kick(); });
    this.kick();
  },
  // 輪詢：看排行榜時每 4 秒、玩的時候每 10 秒，分頁在背景就不抓；失敗時逐步拉長間隔
  kick() {
    clearTimeout(this.timer);
    void this.tick();
  },
  async tick() {
    const gen = ++this.gen;
    await this.poll();
    if (gen !== this.gen) return;
    const wait = this.fails ? Math.min(60000, 5000 * 2 ** Math.min(this.fails, 4)) : rankBox.hidden ? 10000 : 4000;
    this.timer = setTimeout(() => this.tick(), wait);
  },
  async poll() {
    if (this.busy || document.visibilityState !== 'visible' || !Stats.mine) return;
    if (todayStr() !== Stats.day) { location.reload(); return; } // 過了午夜：換新的一天，重新問名字
    this.busy = true;
    const name = Stats.name;
    try {
      const docs = await api.listDay(Stats.day, Stats.sid);
      if (name !== Stats.name) return;
      this.docs = docs;
      this.live = true;
      this.fails = 0;
      Stats.absorb(docs); // 同名其他裝置的次數也一起更新，左上角的今日出手才不會落後
      this.sync();
      if (this.begun) this.armed = true; // 拿到第一份伺服器資料後才開始報超車
    } catch {
      this.live = false;
      this.fails++;
    } finally {
      this.busy = false;
    }
    if (!rankBox.hidden) renderBoard();
  },
  reset() { this.armed = false; this.begun = false; this.above = new Set(); this.cool.clear(); this.rivals = []; this.p = 0; },
  rebase() { this.begun = true; this.sync(); if (this.live) this.armed = true; },
  sync() {
    if (!Stats.mine) return;
    this.rows = aggregate(this.docs || Stats.localDocs(), { ...Stats.mine, title: Ach ? Ach.rank() : 0 });
    const me = this.rows.find((r) => r.name === Stats.name);
    this.base = (me ? me.total : 0) - Stats.mine.total; // 同名其他裝置的次數
    this.rivals = this.rows.filter((r) => r.name !== Stats.name).map((r) => ({ name: r.name, total: r.total }));
    const mine = this.base + Stats.mine.total;
    let p = 0;
    while (p < this.rivals.length && this.rivals[p].total > mine) p++;
    this.p = p;
    const above = new Set(this.rivals.slice(0, p).map((r) => r.name));
    if (this.armed) {
      let by = '';
      for (const n of above) if (!this.above.has(n)) by = n;
      if (by && this.cooled(by + '<')) { showToast(`${shortName(by)} 超車你了！`, `你掉到第 ${p + 1} 名，快打回來`, '#ff8a8a', 'bonk'); }
    }
    this.above = above;
  },
  // 同一個對手、同一個方向 8 秒內只報一次：兩人拉鋸時不要一直跳
  cooled(key) {
    const now = performance.now();
    if (now - (this.cool.get(key) ?? -1e9) < 8000) return false;
    this.cool.set(key, now);
    return true;
  },
  onHit() {
    if (!this.p || !Stats.mine) return;
    const mine = this.base + Stats.mine.total;
    let passed = '';
    while (this.p > 0 && mine > this.rivals[this.p - 1].total) {
      this.p--;
      passed = this.rivals[this.p].name;
      this.above.delete(passed);
    }
    if (passed && this.armed && this.cooled(passed + '>')) {
      const r = this.p + 1;
      showToast(`超車 ${shortName(passed)}！`, r === 1 ? '登上全公司第 1 名' : `現在第 ${r} 名`, r === 1 ? '#ffd84a' : '#7fe0ff', 'win');
    }
  },
  rank() { return this.rivals.length ? this.p + 1 : 0; },
};

const urlCache = new Map();
function spriteURL(c) { let u = urlCache.get(c); if (!u) { u = c.toDataURL(); urlCache.set(c, u); } return u; }
const beaten = (kind, d) => foeSprite({ kind, face: 'normal', faceT: 0, talk: null }, 0, d);
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const rankBox = $('rankBox');

function renderBoard() {
  const rows = Board.rows;
  const sum = rows.reduce((a, r) => a + r.total, 0), kos = rows.reduce((a, r) => a + r.kos, 0);
  $('rkSum').textContent = rows.length ? `今天 ${rows.length} 個人一共甩了 ${fmtN(sum)} 巴掌，打倒 ${fmtN(kos)} 次。` : '今天還沒有人出手。';

  // 受害者：三個角色今天各被打幾下，最多的那個腫最大
  const vt = Object.fromEntries(KINDS.map((k) => [k, rows.reduce((a, r) => a + r.vic[k], 0)]));
  const vmax = Math.max(...KINDS.map((k) => vt[k]));
  const vic = $('rkVic');
  vic.textContent = '';
  for (const k of KINDS) {
    const box = mk('div', vmax > 0 && vt[k] === vmax ? 'worst' : '');
    if (vmax > 0 && vt[k] === vmax) box.appendChild(mk('em', '', '今日最慘'));
    const img = mk('img');
    img.src = spriteURL(beaten(k, vmax > 0 ? vt[k] / vmax : 0));
    img.alt = NAME[k];
    box.append(img, mk('span', '', NAME[k]), mk('b', '', fmtN(vt[k])), mk('span', '', '下'));
    vic.appendChild(box);
  }

  // 你在哪裡
  const meEl = $('rkMe');
  const me = rows.find((r) => r.name === Stats.name);
  meEl.hidden = !Stats.name;
  if (!me) meEl.textContent = '你今天還沒出手，先去打幾下。';
  else if (rows.length === 1) meEl.textContent = '全公司今天只有你在打。把網址丟給同事吧。';
  else if (me.rank === 1) {
    const second = rows.find((r) => r.name !== me.name);
    meEl.textContent = me.total > second.total ? `你是今天的怒氣王，領先第 2 名 ${fmtN(me.total - second.total)} 下。` : `你跟 ${second.name} 並列第 1，再 1 下就甩開。`;
  } else {
    const above = rows.filter((r) => r.total > me.total).pop();
    meEl.textContent = `你第 ${me.rank} 名，再 ${fmtN(above.total - me.total + 1)} 下就超車 ${above.name}。`;
  }

  // 排行
  const list = $('rkList');
  list.textContent = '';
  const top = rows.length ? rows[0].total : 1;
  rows.slice(0, 30).forEach((r) => {
    const li = mk('li', `r${r.rank}${r.name === Stats.name ? ' me' : ''}`);
    li.appendChild(mk('span', 'rk', String(r.rank)));
    const fav = favOf(r);
    const img = mk('img');
    img.src = spriteURL(spr(fav || 'alpaca', { face: fav ? 'ouch' : 'normal' }));
    img.alt = fav ? `專打${NAME[fav]}` : '';
    li.appendChild(img);
    const who = mk('div', 'who');
    // 名字太長只截斷名字，職稱和「你」一定看得到；職稱用 job，不要用 ttl（那是頁首大標題的樣式）
    const nm = mk('b');
    nm.append(mk('span', 'nm', r.name), mk('span', 'tag job', titleName(r.title)));
    if (r.name === Stats.name) nm.appendChild(mk('span', 'tag', '你'));
    who.append(nm, mk('span', '', fav ? `${tierOf(r.total)}・專打${NAME[fav]}` : tierOf(r.total)));
    li.append(who, mk('span', 'n', fmtN(r.total)));
    const bar = mk('div', 'bar');
    const fill = mk('i');
    fill.style.width = `${Math.max(2, (r.total / top) * 100)}%`;
    bar.appendChild(fill);
    li.appendChild(bar);
    list.appendChild(li);
  });
  if (rows.length > 30) list.appendChild(mk('li', 'more', `還有 ${rows.length - 30} 人`));

  // 頒獎：每個獎只給一個人；只有一個人時不頒
  const aw = $('rkAward');
  aw.textContent = '';
  if (rows.length < 2) aw.appendChild(mk('li', 'solo', rows.length ? '至少要兩個人打才頒獎，不然獎全是你的，太寂寞了。' : '等有人出手再頒。'));
  else {
    for (const a of AWARDS) {
      let best = null;
      for (const r of rows) if (a.val(r) >= a.min && (!best || a.val(r) > a.val(best))) best = r;
      if (!best) continue;
      const li = mk('li');
      const s = mk('span', '', best.name);
      s.appendChild(mk('i', '', `　${a.say(best)}`));
      li.append(mk('b', '', a.label), s);
      aw.appendChild(li);
    }
    if (!aw.children.length) aw.appendChild(mk('li', 'solo', '大家都還打得太客氣，沒有人得獎。'));
  }

  $('rkNote').textContent = Board.live ? '每幾秒自動更新，別人打的時候這裡會跟著變。' : '連不到伺服器，先顯示這台裝置的紀錄。';
}
async function openBoard() {
  rankBox.hidden = false;
  rankBox.querySelector('.card').scrollTop = 0;
  Board.sync();
  renderBoard();
  await Stats.flush(); // 讓別人也看到你最新的次數
  Board.kick(); // 馬上抓一次最新的，之後改成看榜的頻率
}
$('rank').addEventListener('click', (e) => { e.currentTarget.blur(); void openBoard(); });
$('rkClose').addEventListener('click', () => { rankBox.hidden = true; });
rankBox.addEventListener('click', (e) => { if (e.target === rankBox) rankBox.hidden = true; });

// 開發模式才開放的測試掛鉤（npm run dev）；正式版不會有
if (import.meta.env?.DEV) window.__beatboss = { Stats, Board, D, Weapon, LINES, aggregate, count: () => Count.n, get Ach() { return Ach; } };

resize();
startGame();
if (Stats.needName()) askName();
else void Stats.begin(ls.get('beatboss-name'));
Board.start();
requestAnimationFrame(frame);
