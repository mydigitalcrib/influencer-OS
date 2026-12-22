// The moving pictures of the Cozy library: small drawings (cozy/things.png, placed by things.json) put together on a canvas,
// a few times a second, one drawn pixel at a time. No React here; Cozy.jsx shows them and passes the clicks.
import thingsUrl from './cozy/things.png';
import deskUrl from './cozy/desk.png';
import RECTS from './cozy/things.json';

const image = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
let loading;
export const loadPictures = () => (loading ||= Promise.all([image(thingsUrl), image(deskUrl)]).then(([things, desk]) => ({ things, desk })));

const stamp = (ctx, things, name, x, y) => {
  const [sx, sy, w, h] = RECTS[name];
  ctx.drawImage(things, sx, sy, w, h, Math.round(x), Math.round(y), w, h);
};
/** A plant that leans: each row moves a little more the higher it is. */
const stampSwaying = (ctx, things, x, y, lean) => {
  const [sx, sy, w, h] = RECTS.plant;
  for (let row = 0; row < h; row++) {
    const shift = row < 24 ? Math.round(lean * ((24 - row) / 24)) : 0;
    ctx.drawImage(things, sx, sy + row, w, 1, x + shift, y + row, w, 1);
  }
};
const steam = (ctx, x, y, t, strength = 1) => {
  const tall = Math.round(11 * strength);
  for (let i = 0; i < tall; i++) {
    ctx.fillStyle = `rgba(255,236,208,${Math.max(0.08, (0.75 - i * (0.7 / tall)) * Math.min(1, strength))})`;
    ctx.fillRect(Math.round(x + 1.8 * Math.sin(i * 0.62 - t * 0.42)), y - i, 2, 1);
  }
};

/** Hearts, smoke, sparks: each lives for a number of steps. */
class Bits {
  list = [];
  add(bit) {
    this.list.push({ age: 0, vx: 0, vy: 0, ...bit });
  }
  step() {
    this.list = this.list
      .map((b) => (b.age < 0 ? { ...b, age: b.age + 1 } : { ...b, age: b.age + 1, x: b.x + b.vx, y: b.y + b.vy, vy: b.vy + (b.fall || 0) }))
      .filter((b) => b.age < b.life);
  }
  draw(ctx, things) {
    for (const b of this.list) {
      if (b.age < 0) continue;
      ctx.globalAlpha = b.solid ? 1 : Math.min(1, (b.life - b.age) / (b.life * 0.5));
      if (b.name) stamp(ctx, things, b.name, b.x + (b.wave ? Math.sin(b.age * 0.7) * 1.4 : 0), b.y);
      else {
        ctx.fillStyle = b.color;
        ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size || 1, b.size || 1);
      }
    }
    ctx.globalAlpha = 1;
  }
}
const hearts = (bits, x, y, n = 3) => {
  for (let i = 0; i < n; i++) bits.add({ name: 'love', x: x + i * 6 - n * 3, y: y - (i % 2) * 2, vy: -0.75, life: 16 + i * 3, age: -i * 2, wave: true });
};

// ---------- the desk by the window ----------
export const DESK = { width: 640, height: 72 };
const { width: W, height: H } = DESK;
const CX = 320;
const DY = 51; // where the desk starts
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => n / 16);
const WARM = [1, 0.73, 0.345];
const PAGES = ['leaf', 'heart', 'star'];

/** What can be touched, in drawn pixels. `still`: also makes sense when nothing moves. */
export const DESK_THINGS = [
  { id: 'bulbs', x: 130, y: 0, w: 380, h: 13, still: true, label: (s) => (s.bulbs ? 'Switch the string lights off' : 'Switch the string lights on') },
  { id: 'sky', x: 246, y: 13, w: 97, h: 25, still: true, label: (s) => ({ clear: 'Let it rain', rain: 'Let it snow', snow: 'Clear the sky' })[s.weather] },
  { id: 'cat', x: 142, y: 13, w: 48, h: 23, still: true, label: (s) => (s.catUp ? 'Pet the cat again' : 'Pet the cat') },
  { id: 'tea', x: 179, y: 45, w: 28, h: 25, label: () => 'Warm up the tea' },
  { id: 'plant', x: 208, y: 20, w: 38, h: 40, label: () => 'Give the plant a little shake' },
  { id: 'book', x: 254, y: 38, w: 92, h: 32, still: true, label: () => 'Open your notebook' },
  { id: 'mug', x: 354, y: 40, w: 28, h: 26, still: true, label: (s) => (s.focus ? 'Stop the focus time' : 'Focus for 25 minutes') },
  { id: 'lamp', x: 384, y: 5, w: 58, h: 57, still: true, label: (s) => (s.lamp ? 'Switch the desk lamp off' : 'Switch the desk lamp on') },
  { id: 'candle', x: 454, y: 34, w: 18, h: 27, still: true, label: (s) => (s.candle ? 'Blow out the candle' : 'Light the candle') },
  { id: 'tableLeft', x: 35, y: 12, w: 30, h: 46, still: true, label: (s) => (s.tableLeft ? 'Switch the left lamp off' : 'Switch the left lamp on') },
  { id: 'tableRight', x: 552, y: 13, w: 30, h: 46, still: true, label: (s) => (s.tableRight ? 'Switch the right lamp off' : 'Switch the right lamp on') },
];
// Remembered while the app is open, so a lamp stays as it was left when coming back to the page.
export const deskState = { lamp: true, bulbs: true, candle: true, tableLeft: true, tableRight: true, page: 0, catUp: false, weather: 'clear', focus: false };
const WEATHER = ['clear', 'rain', 'snow'];
const SKIES = {
  night: ['#141a30', '#171e37', '#1d2340', '#262c4e'],
  dusk: ['#3a2a58', '#7a3a62', '#c8584c', '#f39a50'],
  dawn: ['#7a6a9c', '#c8848e', '#f0ac80', '#ffd8a0'],
  day: ['#6fb4dc', '#8cc8e4', '#acdaec', '#d0ecee'],
};
const CLOUD = [[0, 3, 18, 3], [3, 1, 11, 2], [6, 0, 5, 1]];
/** Which sky fits the hour. A dark room only gets an evening or a night. */
export const skyPhase = (night, hour) => (night ? (hour >= 17 && hour < 20 ? 'dusk' : 'night') : hour >= 5 && hour < 9 ? 'dawn' : hour >= 9 && hour < 17 ? 'day' : 'dusk');
const LIGHTS = ['lamp', 'bulbs', 'candle', 'tableLeft', 'tableRight'];

const STRING = Array.from({ length: W / 16 }, (_, i) => {
  const x = i * 16 + 8;
  return { x, y: Math.round(1 + 10 * (1 - (((x % 80) - 40) / 40) ** 2)) + 2, group: i % 3 };
});
const STARS = (() => {
  let s = 11;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 34 }, (_, i) => ({ x: Math.floor(249 + next() * 91), y: Math.floor(2 + next() * 33), big: i < 7, phase: Math.floor(next() * 30) }));
})();

let maps;
/** How much each light reaches every pixel. Worked out once. */
function lightMaps() {
  if (maps) return maps;
  const make = (fn) => {
    const m = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = fn(x, y);
    return m;
  };
  const glow = (cx, cy, rx, s, ry = rx) => (x, y) => s * Math.exp(-1.6 * (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
  const near = glow(CX + 84, 30, 70, 0.55);
  const spill = glow(CX - 5, 62, 120, 0.5, 22);
  const bulbs = [0, 1, 2].map((g) => {
    const own = STRING.filter((b) => b.group === g).map((b) => [b.x, glow(b.x, b.y + 1, 11, 0.42)]);
    return make((x, y) => own.reduce((sum, [bx, light]) => (Math.abs(bx - x) < 26 ? sum + light(x, y) : sum), 0));
  });
  maps = {
    lamp: make((x, y) => {
      const t = Math.max(0, Math.min(2, (y - 26) / 30));
      const cone = y > 26 && y <= DY && x < CX + 98 + 4 * t && x > CX + 68 - 100 * t ? 0.5 : 0;
      const pool = ((x - (CX + 20)) / 102) ** 2 + ((y - 62) / 12) ** 2 < 1 ? 0.62 : 0;
      return cone + pool + near(x, y) + spill(x, y);
    }),
    candle: make(glow(CX + 144, 34, 34, 0.6)),
    tableLeft: make(glow(CX - 270, 20, 62, 0.95)),
    tableRight: make(glow(CX + 247, 20, 62, 0.95)),
    bulbs,
  };
  return maps;
}

export class Desk {
  constructor(canvas, pictures, night) {
    this.out = canvas.getContext('2d');
    this.pictures = pictures;
    this.night = night;
    const extra = () => Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
    this.flat = extra();
    this.sky = extra();
    this.t = 0;
    this.level = Object.fromEntries(LIGHTS.map((id) => [id, deskState[id] ? 1 : 0]));
    this.bits = new Bits();
    this.until = {};
    this.star = null;
  }

  /** Someone touched something. */
  act(id, still) {
    const s = deskState;
    const { bits, until, t } = this;
    if (LIGHTS.includes(id)) {
      s[id] = !s[id];
      if (id === 'candle' && !s.candle && !still) for (let i = 0; i < 6; i++) bits.add({ color: '#cbb7a8', size: 2, x: 463 + (i % 2), y: 42 - i, vy: -0.8, vx: (i % 3) * 0.25 - 0.25, life: 12 + i });
    }
    if (id === 'cat') {
      s.catUp = still ? !s.catUp : true;
      until.cat = t + 34;
      if (!still) hearts(bits, 154, 12);
    }
    if (id === 'book') {
      s.page = (s.page + 1) % PAGES.length;
      if (!still) until.flip = t + 4;
    }
    if (id === 'mug' || id === 'tea') until[id] = t + 26;
    if (id === 'plant') until.plant = t + 16;
    if (id === 'sky') {
      s.weather = WEATHER[(WEATHER.indexOf(s.weather) + 1) % WEATHER.length];
      if (s.weather === 'clear') this.star = { x: 250, y: 3 };
    }
    if (still) LIGHTS.forEach((l) => (this.level[l] = s[l] ? 1 : 0));
  }

  step() {
    this.t++;
    for (const id of LIGHTS) {
      const to = deskState[id] ? 1 : 0;
      const gap = to - this.level[id];
      this.level[id] = Math.abs(gap) < 0.05 ? to : this.level[id] + gap * 0.45;
    }
    if (deskState.catUp && this.t > (this.until.cat || 0)) deskState.catUp = false;
    if (this.t % 190 === 120 && !this.star) this.star = { x: 252, y: 4 };
    if (this.star) {
      this.star = { x: this.star.x + 6, y: this.star.y + 2 };
      if (this.star.x > 350) this.star = null;
    }
    this.bits.step();
  }

  /** The sky through the window: the real hour, but always evening or night while the room is dark. */
  drawSky() {
    const { sky, t } = this;
    const phase = skyPhase(this.night, new Date().getHours());
    const { weather } = deskState;
    const bands = SKIES[phase];
    const dim = phase === 'night' || phase === 'dusk';
    // bands of colour, with a dotted edge between them
    for (let y = 0; y < 40; y++)
      for (let x = 240; x < 350; x++) {
        const at = (y / 40) * bands.length;
        const soft = at - Math.floor(at) + BAYER[(y & 3) * 4 + (x & 3)] * 0.6 > 1.15 ? 1 : 0;
        sky.fillStyle = bands[Math.min(bands.length - 1, Math.floor(at) + soft)];
        sky.fillRect(x, y, 1, 1);
      }
    if (dim && weather === 'clear')
      for (const s of STARS) {
        if (phase === 'dusk' && (s.y > 14 || !s.big)) continue;
        const on = (t + s.phase * 3) % 60;
        sky.fillStyle = s.big ? (on > 12 ? '#ffffff' : '#9aa6cc') : on > 20 ? '#8e9ac4' : '#4a557e';
        sky.fillRect(s.x, s.y, 1, 1);
        if (s.big && on > 12) {
          const arm = on > 36 ? 2 : 1;
          sky.fillRect(s.x - arm, s.y, arm * 2 + 1, 1);
          sky.fillRect(s.x, s.y - arm, 1, arm * 2 + 1);
        }
      }
    const disc = (cx, cy, r, color, bite) => {
      sky.fillStyle = color;
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y < r * r + 3 && !(bite && (x - 4) ** 2 + (y + 3) ** 2 < 34)) sky.fillRect(cx + x, cy + y, 1, 1);
    };
    if (weather !== 'rain') {
      if (phase === 'night') disc(261, 11, 6, '#ffe9b0', true);
      if (phase === 'day') disc(263, 12, 5, '#fff2b4');
      if (phase === 'dawn') disc(284, 29, 6, '#fff0c0');
      if (phase === 'dusk') disc(318, 29, 6, '#ffdc8a');
    }
    // Clouds go by, darker and closer together in bad weather
    const grey = weather === 'clear' ? 0 : 1;
    sky.fillStyle = { night: ['#2b3458', '#333c5e'], dusk: ['#8a4468', '#5c3a5c'], dawn: ['#ffd9c0', '#b89aa8'], day: ['#ffffff', '#c4d2da'] }[phase][grey];
    for (let i = 0; i < (grey ? 5 : phase === 'night' ? 1 : 3); i++) {
      const x = 225 + ((i * 47 + t * (0.06 + i * 0.015)) % 135);
      const y = 5 + ((i * 7) % 15);
      for (const [dx, dy, w, h] of CLOUD) sky.fillRect(Math.round(x) + dx, y + dy, w, h);
    }
    for (let x = 246; x < 343; x += 7) {
      const tall = 4 + ((x * 7) % 9);
      sky.fillStyle = { night: '#0e1222', dusk: '#3a1c34', dawn: '#8a5a72', day: '#7ba3b8' }[phase];
      sky.fillRect(x, 38 - tall, 7, tall);
      if (dim) {
        sky.fillStyle = (Math.floor(t / 40) + x) % 5 ? '#ffb84a' : '#5a4636';
        sky.fillRect(x + 2, 35, 1, 1);
      }
      if (weather === 'snow') {
        sky.fillStyle = dim ? '#aab6d8' : '#ffffff';
        sky.fillRect(x, 38 - tall, 7, 1);
      }
    }
    if (weather === 'rain') {
      sky.fillStyle = dim ? 'rgba(160,190,235,0.7)' : 'rgba(80,120,160,0.65)';
      for (let i = 0; i < 46; i++) {
        const y = (i * 17 + t * (4 + (i % 3))) % 44;
        sky.fillRect(Math.round(246 + ((i * 29) % 100) - y * 0.15), y - 3, 1, 3);
      }
    }
    if (weather === 'snow') {
      sky.fillStyle = dim ? '#e8eeff' : '#ffffff';
      for (let i = 0; i < 44; i++) {
        const y = (i * 11 + t * (0.35 + (i % 4) * 0.12)) % 40;
        sky.fillRect(Math.round(246 + ((i * 37) % 98) + Math.sin(t * 0.08 + i) * 2), Math.round(y), i % 6 ? 1 : 2, i % 6 ? 1 : 2);
      }
    }
    if (this.star && weather === 'clear' && dim)
      for (let i = 0; i < 7; i++) {
        sky.fillStyle = `rgba(255,250,225,${1 - i * 0.14})`;
        sky.fillRect(Math.round(this.star.x - i * 2), Math.round(this.star.y - i * 0.67), 2, 1);
      }
  }

  draw() {
    const { flat, out, t, until, level } = this;
    const { things, desk } = this.pictures;
    const put = (name, x, base) => stamp(flat, things, name, x, base - RECTS[name][3] + 1);
    const shadow = (x, base, w) => {
      flat.fillStyle = '#8a3a16';
      for (let k = 0; k < 3; k++) flat.fillRect(x + 2 + k * 2, base + k, w + 2 - k * 3, 1);
    };
    flat.clearRect(0, 0, W, H);
    flat.drawImage(desk, 0, 0);
    shadow(140, 59, 50);
    put('stackA', 140, 59);
    shadow(88, 63, 46);
    put('stackB', 88, 63);
    put(deskState.catUp ? 'catUp' : t % 22 > 11 ? 'catIn' : 'cat', 142, 32);
    shadow(208, 60, 38);
    const lean = t < (until.plant || 0) ? Math.sin(t * 1.5) * ((until.plant - t) / 16) * 4 : Math.sin(t * 0.09) * 0.9;
    stampSwaying(flat, things, 208, 21, lean);
    shadow(254, 69, 92);
    put(`book_${PAGES[deskState.page]}`, 254, 69);
    if (t < (until.flip || 0)) put(`flip${4 - (until.flip - t)}`, 254, 69);
    shadow(354, 65, 28);
    put('mug', 354, 65);
    shadow(179, 69, 28);
    put('mugPlain', 179, 69);
    shadow(384, 61, 58);
    put(level.lamp > 0.5 ? 'lamp' : 'lampOff', 384, 61);
    shadow(456, 60, 16);
    put('candle', 456, 60);
    shadow(480, 64, 48);
    put('stackC', 480, 64);
    put(level.tableLeft > 0.5 ? 'table' : 'tableOff', 35, 57);
    put(level.tableRight > 0.5 ? 'table' : 'tableOff', 552, 58);

    // Light: the room's own, plus every lamp, in a few steps with a dotted edge between them, as in old games.
    const m = lightMaps();
    const strength = this.night ? 1 : 0.42;
    const room = this.night ? [0.46, 0.33, 0.32] : [0.86, 0.8, 0.78];
    const twinkle = [0, 1, 2].map((g) => level.bulbs * [1, 0.8, 0.55, 0.8][(g + (t >> 3)) % 4]);
    const flicker = level.candle * (1 + [0, 0.12, 0.05, -0.08][t % 4]);
    const pixels = flat.getImageData(0, 0, W, H);
    const d = pixels.data;
    for (let i = 0, p = 0; i < W * H; i++, p += 4) {
      if (!d[p + 3]) continue;
      const bulbs = m.bulbs[0][i] * twinkle[0] + m.bulbs[1][i] * twinkle[1] + m.bulbs[2][i] * twinkle[2];
      const warm = strength * (m.lamp[i] * level.lamp + m.candle[i] * flicker + m.tableLeft[i] * level.tableLeft + m.tableRight[i] * level.tableRight + bulbs);
      const dot = BAYER[(((i / W) | 0) & 3) * 4 + ((i % W) & 3)];
      for (let c = 0; c < 3; c++) d[p + c] = (d[p + c] * Math.floor((room[c] + warm * WARM[c]) * 10 + dot)) / 10;
    }
    out.putImageData(pixels, 0, 0);
    this.drawSky();
    out.globalCompositeOperation = 'destination-over';
    out.drawImage(this.sky.canvas, 0, 0);
    out.globalCompositeOperation = 'source-over';

    // Things that shine by themselves
    if (level.lamp > 0.5) stamp(out, things, 'lampBulb', 384, 4);
    if (level.tableLeft > 0.5) stamp(out, things, 'tableShade', 35, 12);
    if (level.tableRight > 0.5) stamp(out, things, 'tableShade', 552, 13);
    if (level.candle > 0.4) stamp(out, things, `flame${t % 4}`, 456, 35);
    for (const b of STRING) {
      const v = twinkle[b.group];
      out.fillStyle = '#5a2413';
      out.fillRect(b.x, b.y - 1, 1, 1);
      out.fillStyle = v > 0.2 ? `rgb(255,${Math.round(225 * v + 20)},${Math.round(150 * v)})` : '#9a7a62';
      out.fillRect(b.x - 1, b.y, 3, 3);
    }
    steam(out, 364, 41, t, deskState.focus || t < (until.mug || 0) ? 1.7 : 1);
    steam(out, 189, 45, t + 7, t < (until.tea || 0) ? 1.7 : 0.8);
    this.bits.draw(out, things);
  }
}

// ---------- the shelf beside each title ----------
export const SHELF = { width: 84, height: 64 };
const TOP = 53; // what stands on the shelf ends here
const SEGMENTS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const BARS = { a: [0, 0, 4, 1], g: [0, 3, 4, 1], d: [0, 6, 4, 1], f: [0, 0, 1, 4], b: [3, 0, 1, 4], e: [0, 3, 1, 4], c: [3, 3, 1, 4] };

export const SHELF_THINGS = {
  workspace: { still: true, label: (s) => (s.date ? 'Clock: show the time' : 'Clock: show the date') },
  talent: { still: true, label: () => 'Pet the cat' },
  business: { label: () => 'Cheers' },
  finance: { label: () => 'Drop a coin in the piggy bank' },
  intelligence: { still: true, label: () => 'Spin the globe' },
  resources: { still: true, label: (s) => (s.off ? 'Switch the lamp on' : 'Switch the lamp off') },
  system: { label: () => 'Give the plant a little shake' },
};
export const shelfState = { date: false, off: false };

export class Shelf {
  constructor(canvas, pictures, group) {
    this.ctx = canvas.getContext('2d');
    this.things = pictures.things;
    this.group = group;
    this.t = 0;
    this.until = 0;
    this.spin = 0;
    this.bits = new Bits();
  }

  act(still) {
    const { group, bits } = this;
    if (!still) this.until = this.t + 26;
    if (group === 'workspace') shelfState.date = !shelfState.date;
    if (group === 'resources') shelfState.off = !shelfState.off;
    if (group === 'intelligence' && still) this.spin += 2;
    if (group === 'talent') {
      if (still) this.up = !this.up;
      else hearts(bits, 46, 8);
    }
    if (group === 'business') for (let i = 0; i < 6; i++) bits.add({ color: i % 2 ? '#ffc25a' : '#fff0b4', x: 42, y: 34, vx: Math.cos(i) * 1.3, vy: -1 - (i % 3) * 0.4, fall: 0.22, life: 9 + i, age: -3 });
    if (group === 'finance') bits.add({ name: 'coin', x: 25, y: 4, vy: 0.4, fall: 0.5, life: 9, solid: true });
  }

  step() {
    this.t++;
    if (this.group === 'intelligence' && (this.t < this.until || this.t % 9 === 0)) this.spin++;
    this.bits.step();
  }

  draw() {
    const { ctx, things, t, group } = this;
    const left = this.until - t; // steps left of what was started by a click
    const busy = left > 0;
    const put = (name, x, base = TOP) => stamp(ctx, things, name, x, base - RECTS[name][3] + 1);
    ctx.clearRect(0, 0, SHELF.width, SHELF.height);
    if (group === 'resources' && !shelfState.off)
      for (const [r, a] of [
        [24, 0.1],
        [18, 0.14],
        [12, 0.18],
      ]) {
        ctx.fillStyle = `rgba(255,194,90,${a})`;
        for (let y = -r; y <= r; y++) {
          const half = Math.round(Math.sqrt(r * r - y * y));
          ctx.fillRect(58 - half, 25 + y, half * 2, 1);
        }
      }
    stamp(ctx, things, 'shelf', 0, TOP - 1);
    if (group === 'workspace') {
      put('plant', 1);
      put('clock', 37);
      this.drawClock(42, TOP - 16);
    }
    if (group === 'talent') {
      put('stackC', 18);
      put(busy || this.up ? 'catUp' : t % 22 > 11 ? 'catIn' : 'cat', 19, TOP - 21);
    }
    if (group === 'business') {
      const near = [0, 1, 2, 3, 2, 1, 0][26 - left] || 0;
      put('mug', 11 + near);
      put('mugPlain', 45 - near);
      steam(ctx, 21 + near, TOP - 23, t, busy ? 1.5 : 1);
      steam(ctx, 55 - near, TOP - 23, t + 5, busy ? 1.5 : 1);
    }
    if (group === 'finance') {
      put('stackE', 37);
      put('candle', 52, TOP - 21);
      stamp(ctx, things, `flame${t % 4}`, 52, TOP - 46);
      this.bits.draw(ctx, things);
      put('pig', 2, TOP - (left > 15 && left < 19 ? 2 : 0));
      return;
    }
    if (group === 'intelligence') {
      put('stackD', 39);
      put(`globe${this.spin % 8}`, 4);
    }
    if (group === 'resources') {
      put('stackB', 2, TOP);
      put(shelfState.off ? 'tableOff' : 'table', 50);
    }
    if (group === 'system') {
      put('stackC', 35);
      stampSwaying(ctx, things, 1, TOP - 39, busy ? Math.sin(t * 1.5) * (left / 26) * 4 : Math.sin(t * 0.09) * 0.9);
    }
    this.bits.draw(ctx, things);
  }

  drawClock(x, y) {
    const now = new Date();
    const two = (n) => String(n).padStart(2, '0');
    const text = shelfState.date ? two(now.getDate()) + two(now.getMonth() + 1) : two(now.getHours()) + two(now.getMinutes());
    const { ctx } = this;
    ctx.fillStyle = '#ffb43d';
    [...text].forEach((digit, i) => {
      for (const bar of SEGMENTS[digit]) {
        const [bx, by, w, h] = BARS[bar];
        ctx.fillRect(x + 4 + i * 6 + (i > 1 ? 3 : 0) + bx, y + by, w, h);
      }
    });
    if (shelfState.date) ctx.fillRect(x + 16, y + 6, 1, 1);
    else if (this.t % 16 < 8) {
      ctx.fillRect(x + 16, y + 2, 1, 1);
      ctx.fillRect(x + 16, y + 4, 1, 1);
    }
  }
}
