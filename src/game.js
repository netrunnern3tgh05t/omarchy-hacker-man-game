// =============================================================================
// THE GAME — HACKER-MAN
// Everything is drawn into a grid of terminal-like cells (the Netrunner screensaver's
// block-ASCII renderer, ported): each cell is a glyph (quarter blocks, katakana/hex
// data glyphs, HUD text) or two half-block pixels in full colour, with a blurred copy
// of the bright cells added as bloom. Cutscene dioramas are real three.js scenes,
// rendered small and converted into the same cells.
// =============================================================================

// ---------------------------------------------------------------- palette
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BG = hex('#1a1d20'), RED = hex('#f0524a'), GREEN = hex('#4cc26a'), ORANGE = hex('#ff8a1a');
const BRED = hex('#ff7a72'), BGREEN = hex('#82dd97'), BORANGE = hex('#ffb454');
const FG = hex('#dfe4e6'), DIM = hex('#8a959b'), MUTED = hex('#3a4146'), WHITE = hex('#f2f5f6');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const shade = (c, k) => { k = clamp(k, 0, 1); return [BG[0] + (c[0] - BG[0]) * k, BG[1] + (c[1] - BG[1]) * k, BG[2] + (c[2] - BG[2]) * k]; };
const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ---------------------------------------------------------------- glyphs
const MC = 160, ROWS = 45, NC = MC * ROWS;         // map and layout grid (every map is this size)
const MAXC = 320, SNC = MAXC * ROWS;               // widest screen grid: 32:9
// COLS is the width being drawn into: MC for layouts (offset DX to centre them), SC inside full()
let COLS = MC, SC = MC, DX = 0, LX = 0;
function full(fn) { const a = COLS, b = DX; COLS = SC; DX = 0; try { fn(); } finally { COLS = a; DX = b; } }
const QG = ' ▗▖▄▝▐▞▟▘▚▌▙▀▜▛█';           // bits: TL=8 TR=4 BL=2 BR=1
const KATA = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ';
const DATA = KATA + KATA + '0123456789ABCDEF';
const LINES = { '─': [0, 1, 0, 1, 1], '│': [1, 0, 1, 0, 1], '┌': [0, 1, 1, 0, 1], '┐': [0, 0, 1, 1, 1], '└': [1, 1, 0, 0, 1], '┘': [1, 0, 0, 1, 1],
  '├': [1, 1, 1, 0, 1], '┤': [1, 0, 1, 1, 1], '┬': [0, 1, 1, 1, 1], '┴': [1, 1, 0, 1, 1], '┼': [1, 1, 1, 1, 1],
  '━': [0, 1, 0, 1, 2], '┃': [1, 0, 1, 0, 2], '┏': [0, 1, 1, 0, 2], '┓': [0, 0, 1, 1, 2], '┗': [1, 1, 0, 0, 2], '┛': [1, 0, 0, 1, 2] };
const EIGHTHS = { '▏': 1, '▎': 2, '▍': 3, '▋': 5, '▊': 6, '▉': 7 };
let ASCII = '';
for (let i = 33; i < 127; i++) ASCII += String.fromCharCode(i);
const ATLAS_CHARS = ASCII + KATA + Object.keys(LINES).join('') + '╌╎' + Object.keys(EIGHTHS).join('') + '◆◇·●○▲▼◀▶';
const GI = new Map();
for (let i = 0; i < 16; i++) GI.set(QG[i], i);
[...ATLAS_CHARS].forEach((ch, k) => { if (!GI.has(ch)) GI.set(ch, 16 + k); });
const gi = ch => GI.get(ch) ?? GI.get('?');
const SW = 32, SH = 64, ACOLS = 32;                 // atlas slot size and slots per row

function buildAtlas() {
  const chars = [...ATLAS_CHARS];
  const arows = Math.ceil(chars.length / ACOLS);
  const cv = document.createElement('canvas');
  cv.width = ACOLS * SW; cv.height = arows * SH;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  chars.forEach((ch, k) => {
    const x = (k % ACOLS) * SW, y = Math.floor(k / ACOLS) * SH, cx = x + SW / 2, cy = y + SH / 2;
    g.save();
    g.beginPath(); g.rect(x, y, SW, SH); g.clip();
    if (LINES[ch]) {
      const [u, r, d, l, w] = LINES[ch], t = w === 2 ? 6 : 3;
      if (u) g.fillRect(cx - t / 2, y, t, SH / 2 + t / 2);
      if (d) g.fillRect(cx - t / 2, cy - t / 2, t, SH / 2 + t / 2);
      if (l) g.fillRect(x, cy - t / 2, SW / 2 + t / 2, t);
      if (r) g.fillRect(cx - t / 2, cy - t / 2, SW / 2 + t / 2, t);
    } else if (ch === '╌') { g.fillRect(x + 2, cy - 1.5, 11, 3); g.fillRect(x + 18, cy - 1.5, 11, 3); }
    else if (ch === '╎') { g.fillRect(cx - 1.5, y + 4, 3, 22); g.fillRect(cx - 1.5, y + 38, 3, 22); }
    else if (EIGHTHS[ch]) g.fillRect(x, y, SW * EIGHTHS[ch] / 8, SH);
    else if (ch === '◆' || ch === '◇') {
      g.beginPath(); g.moveTo(cx, cy - 15); g.lineTo(cx + 15, cy); g.lineTo(cx, cy + 15); g.lineTo(cx - 15, cy); g.closePath();
      if (ch === '◆') g.fill(); else { g.lineWidth = 4; g.stroke(); }
    } else if (ch === '·') g.fillRect(cx - 3, cy - 3, 6, 6);
    else if (ch === '●' || ch === '○') {
      g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2);
      if (ch === '●') g.fill(); else { g.lineWidth = 4; g.stroke(); }
    } else if ('▲▼◀▶'.includes(ch)) {
      const P = { '▲': [[0, -13], [13, 11], [-13, 11]], '▼': [[0, 13], [13, -11], [-13, -11]], '◀': [[-13, 0], [11, -13], [11, 13]], '▶': [[13, 0], [-11, -13], [-11, 13]] }[ch];
      g.beginPath(); P.forEach(([a, b], i) => i ? g.lineTo(cx + a, cy + b) : g.moveTo(cx + a, cy + b)); g.closePath(); g.fill();
    } else {
      const kana = KATA.includes(ch);
      g.font = `${kana ? '' : 'bold '}${kana ? 46 : 44}px "JetBrainsMono Nerd Font", "JetBrains Mono", "Noto Sans CJK JP", monospace`;
      g.fillText(ch, cx, y + 46);
    }
    g.restore();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.NoColorSpace;
  return { tex, arows };
}

// ---------------------------------------------------------------- the cell screen
const S = {
  ch: new Uint16Array(SNC), fg: new Float32Array(SNC * 3), cov: new Float32Array(SNC),
  pix: new Float32Array(SNC * 2 * 3), bgo: new Float32Array(SNC * 3), bgm: new Uint8Array(SNC), glow: 0.4,
};
function sClear() {
  S.ch.fill(0); S.cov.fill(0); S.bgm.fill(0);
  const p = S.pix;
  for (let i = 0; i < SNC * 2; i++) { p[i * 3] = BG[0]; p[i * 3 + 1] = BG[1]; p[i * 3 + 2] = BG[2]; }
}
function put(r, c, ch, col, cov = 0.35) {
  c += DX;
  if (r < 0 || r >= ROWS || c < 0 || c >= SC) return;
  const i = r * MAXC + c, g = gi(ch);
  S.ch[i] = g;
  S.fg[i * 3] = col[0]; S.fg[i * 3 + 1] = col[1]; S.fg[i * 3 + 2] = col[2];
  S.cov[i] = g ? cov : 0;
}
function putg(r, c, g, col, cov) {            // by glyph index
  c += DX;
  if (r < 0 || r >= ROWS || c < 0 || c >= SC) return;
  const i = r * MAXC + c;
  S.ch[i] = g;
  S.fg[i * 3] = col[0]; S.fg[i * 3 + 1] = col[1]; S.fg[i * 3 + 2] = col[2];
  S.cov[i] = g ? cov : 0;
}
function text(r, c, s, col, bg = null, cov = 0.3) {
  if (r < 0 || r >= ROWS) return;
  for (let k = 0; k < s.length; k++) {
    const cc = c + k + DX;
    if (cc < 0 || cc >= SC) continue;
    if (s[k] !== '\0') put(r, c + k, s[k], col, cov);
    if (bg) { const i = r * MAXC + cc; S.bgo[i * 3] = bg[0]; S.bgo[i * 3 + 1] = bg[1]; S.bgo[i * 3 + 2] = bg[2]; S.bgm[i] = 1; }
  }
}
const center = (r, s, col, bg = null, cov = 0.3) => text(r, Math.floor((COLS - s.length) / 2), s, col, bg, cov);
const tag = (r, c, label, col) => text(r, clamp(c, 0, COLS - label.length - 2), ` ${label} `, BG, col, 0);
function blank(r0, c0, r1, c1) {
  r0 = Math.max(0, r0); c0 = Math.max(0, c0 + DX); r1 = Math.min(ROWS - 1, r1); c1 = Math.min(SC - 1, c1 + DX);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = r * MAXC + c;
    S.ch[i] = 0; S.cov[i] = 0; S.bgm[i] = 0;
    for (const y of [r * 2, r * 2 + 1]) { const j = (y * MAXC + c) * 3; S.pix[j] = BG[0]; S.pix[j + 1] = BG[1]; S.pix[j + 2] = BG[2]; }
  }
}
function box(r0, c0, r1, c1, col, title = null, tcol = null, fill = true) {
  if (fill) blank(r0, c0, r1, c1);
  for (let c = c0 + 1; c < c1; c++) { put(r0, c, '─', col, 0.15); put(r1, c, '─', col, 0.15); }
  for (let r = r0 + 1; r < r1; r++) { put(r, c0, '│', col, 0.15); put(r, c1, '│', col, 0.15); }
  put(r0, c0, '┌', col, 0.15); put(r0, c1, '┐', col, 0.15); put(r1, c0, '└', col, 0.15); put(r1, c1, '┘', col, 0.15);
  if (title) tag(r0, c0 + 2, title, tcol ?? col);
}
function bar(r, c, w, p, col, track = MUTED) {
  const n = clamp(p, 0, 1) * w, full = Math.floor(n), part = Math.floor((n - full) * 8);
  for (let i = 0; i < w; i++) {
    if (i < full) put(r, c + i, '█', col, 0.6);
    else if (i === full && part) put(r, c + i, part === 4 ? '▌' : Object.keys(EIGHTHS).find(k => EIGHTHS[k] === part), col, 0.4);
    else put(r, c + i, '─', track, 0.05);
  }
}
function ticks(col) { full(() => ticksAt(col)); }
function ticksAt(col) {
  const R = ROWS - 1, C = COLS - 1;
  for (const [r, c, a, b, v] of [[0, 1, '┏', 1, 1], [0, C - 1, '┓', -1, 1], [R, 1, '┗', 1, -1], [R, C - 1, '┛', -1, -1]]) {
    put(r, c, a, col, 0.2);
    for (let k = 1; k < 6; k++) put(r, c + b * k, '━', col, 0.2);
    for (let k = 1; k < 3; k++) put(r + v * k, c, '┃', col, 0.2);
  }
}
// pixel layer: y in half rows (0..2*ROWS-1)
function pixSet(y, x, col) {
  x += DX;
  if (y < 0 || y >= ROWS * 2 || x < 0 || x >= SC) return;
  const j = (y * MAXC + x) * 3; S.pix[j] = col[0]; S.pix[j + 1] = col[1]; S.pix[j + 2] = col[2];
}
function pixMix(y, x, col, k) {
  x += DX;
  if (y < 0 || y >= ROWS * 2 || x < 0 || x >= SC) return;
  const j = (y * MAXC + x) * 3;
  S.pix[j] += (col[0] - S.pix[j]) * k; S.pix[j + 1] += (col[1] - S.pix[j + 1]) * k; S.pix[j + 2] += (col[2] - S.pix[j + 2]) * k;
}
function cellMix(r, c, col, k) { pixMix(r * 2, c, col, k); pixMix(r * 2 + 1, c, col, k); }
const rndChar = () => DATA[Math.floor(Math.random() * DATA.length)];

// quarter-pixel masks -> quarter-block glyphs (with a sprinkle of data glyphs)
function blitMask(m, h, w, r0, c0, col, data = 0, dcol = BRED, cov = null) {
  for (let r = 0; r < Math.ceil(h / 2); r++) for (let c = 0; c < Math.ceil(w / 2); c++) {
    const at = (y, x) => y < h && x < w && m[y * w + x] ? 1 : 0;
    const bits = at(2 * r, 2 * c) * 8 + at(2 * r, 2 * c + 1) * 4 + at(2 * r + 1, 2 * c) * 2 + at(2 * r + 1, 2 * c + 1);
    if (!bits) continue;
    if (data && bits === 15 && Math.random() < data) put(r0 + r, c0 + c, rndChar(), dcol, 0.4);
    else putg(r0 + r, c0 + c, bits, col, cov ?? [0, .25, .25, .5, .25, .5, .5, .75, .25, .5, .5, .75, .5, .75, .75, 1][bits] * 0.8);
  }
}

// ---------------------------------------------------------------- big pixel font
const FONT_SRC = {
  A: '.###. #...# #...# ##### #...# #...# #...#', B: '####. #...# #...# ####. #...# #...# ####.', C: '.#### #.... #.... #.... #.... #.... .####',
  D: '####. #...# #...# #...# #...# #...# ####.', E: '##### #.... #.... ####. #.... #.... #####', F: '##### #.... #.... ####. #.... #.... #....',
  G: '.#### #.... #.... #.### #...# #...# .####', H: '#...# #...# #...# ##### #...# #...# #...#', I: '##### ..#.. ..#.. ..#.. ..#.. ..#.. #####',
  J: '..### ...#. ...#. ...#. ...#. #..#. .##..', K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#', L: '#.... #.... #.... #.... #.... #.... #####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#', N: '#...# ##..# #.#.# #..## #...# #...# #...#', O: '.###. #...# #...# #...# #...# #...# .###.',
  P: '####. #...# #...# ####. #.... #.... #....', Q: '.###. #...# #...# #...# #.#.# #..#. .##.#', R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.', T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..', U: '#...# #...# #...# #...# #...# #...# .###.',
  V: '#...# #...# #...# #...# #...# .#.#. ..#..', W: '#...# #...# #...# #.#.# #.#.# ##.## #...#', X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..', Z: '##### ....# ...#. ..#.. .#... #.... #####',
  0: '.###. #...# #..## #.#.# ##..# #...# .###.', 1: '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.', 2: '.###. #...# ....# ...#. ..#.. .#... #####',
  3: '####. ....# ....# .###. ....# ....# ####.', 4: '...#. ..##. .#.#. #..#. ##### ...#. ...#.', 5: '##### #.... ####. ....# ....# #...# .###.',
  6: '.###. #.... #.... ####. #...# #...# .###.', 7: '##### ....# ...#. ..#.. .#... .#... .#...', 8: '.###. #...# #...# .###. #...# #...# .###.',
  9: '.###. #...# #...# .#### ....# ....# .###.', '.': '..... ..... ..... ..... ..... .##.. .##..', '-': '..... ..... ..... ##### ..... ..... .....',
  '/': '....# ....# ...#. ..#.. .#... #.... #....', '!': '..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..', '?': '.###. #...# ....# ...#. ..#.. ..... ..#..',
  ':': '..... .##.. .##.. ..... .##.. .##.. .....', ' ': '..... ..... ..... ..... ..... ..... .....',
};
const FONT = Object.fromEntries(Object.entries(FONT_SRC).map(([k, v]) => [k, v.split(' ').map(row => [...row].map(c => c === '#'))]));
// size in cells of big text at scale k (font pixels are 2k quarters wide, k quarters tall: square on screen)
const bigSize = (s, k) => ({ w: Math.ceil((s.length * 6 * 2 * k - 2 * k) / 2), h: Math.ceil(7 * k / 2) });
function bigText(s, r0, c0, k, col, data = 0, dcol = BRED) {
  s = s.toUpperCase();
  const kx = 2 * k, ky = k, w = s.length * 6 * kx, h = 7 * ky;
  const m = new Uint8Array(w * h);
  [...s].forEach((ch, i) => {
    const g = FONT[ch] ?? FONT[' '];
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (g[y][x])
      for (let a = 0; a < ky; a++) for (let b = 0; b < kx; b++) m[(y * ky + a) * w + i * 6 * kx + x * kx + b] = 1;
  });
  blitMask(m, h, w, r0, c0, col, data, dcol);
}
const bigCenter = (s, r0, k, col, data = 0, dcol = BRED, dx = 0) => bigText(s, r0, Math.floor((COLS - bigSize(s, k).w) / 2) + dx, k, col, data, dcol);

// ---------------------------------------------------------------- compose + display
const tFgD = new Float32Array(SNC * 4), tTopD = new Float32Array(SNC * 4), tBotD = new Float32Array(SNC * 4);
const _src = new Float32Array(SNC * 3), _tmp = new Float32Array(SNC * 3);
function boxH(a, out, rad) {
  const n = 2 * rad + 1;
  for (let r = 0; r < ROWS; r++) for (let ch = 0; ch < 3; ch++) {
    let sum = 0;
    for (let c = -rad; c <= rad; c++) if (c >= 0 && c < SC) sum += a[(r * MAXC + c) * 3 + ch];
    for (let c = 0; c < SC; c++) {
      out[(r * MAXC + c) * 3 + ch] = sum / n;
      const add = c + rad + 1, sub = c - rad;
      if (add < SC) sum += a[(r * MAXC + add) * 3 + ch];
      if (sub >= 0) sum -= a[(r * MAXC + sub) * 3 + ch];
    }
  }
}
function boxV(a, out, rad) {
  const n = 2 * rad + 1;
  for (let c = 0; c < SC; c++) for (let ch = 0; ch < 3; ch++) {
    let sum = 0;
    for (let r = -rad; r <= rad; r++) if (r >= 0 && r < ROWS) sum += a[(r * MAXC + c) * 3 + ch];
    for (let r = 0; r < ROWS; r++) {
      out[(r * MAXC + c) * 3 + ch] = sum / n;
      const add = r + rad + 1, sub = r - rad;
      if (add < ROWS) sum += a[(add * MAXC + c) * 3 + ch];
      if (sub >= 0) sum -= a[(sub * MAXC + c) * 3 + ch];
    }
  }
}
function compose() {
  const { ch, fg, cov, pix, bgo, bgm } = S;
  for (let i = 0; i < SNC; i++) {
    const cv = cov[i], bm = bgm[i] ? 0.45 : 0;
    for (let k = 0; k < 3; k++) _src[i * 3 + k] = fg[i * 3 + k] * cv + bgo[i * 3 + k] * bm;
  }
  for (let it = 0; it < 2; it++) { boxH(_src, _tmp, 4); boxV(_tmp, _src, 2); }
  const gw = S.glow / 255;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < SC; c++) {
    const i = r * MAXC + c, jt = ((2 * r) * MAXC + c) * 3, jb = ((2 * r + 1) * MAXC + c) * 3, o = i * 4;
    for (let k = 0; k < 3; k++) {
      const g = _src[i * 3 + k] * gw;
      let top = pix[jt + k] / 255 + g, bot = pix[jb + k] / 255 + g;
      if (bgm[i]) top = bot = bgo[i * 3 + k] / 255;
      if (ch[i]) { const b = (top + bot) / 2; tTopD[o + k] = b; tBotD[o + k] = b; tFgD[o + k] = fg[i * 3 + k] / 255; }
      else { tTopD[o + k] = top; tBotD[o + k] = bot; }
    }
    tFgD[o + 3] = ch[i];
  }
}

let display, dispScene, dispCam, composer, bloomPass, atlas, texFg, texTop, texBot;
function buildDisplay() {
  atlas = buildAtlas();
  const mk = d => { const t = new THREE.DataTexture(d, MAXC, ROWS, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  texFg = mk(tFgD); texTop = mk(tTopD); texBot = mk(tBotD);
  const mat = new THREE.ShaderMaterial({
    uniforms: { tFg: { value: texFg }, tTop: { value: texTop }, tBot: { value: texBot }, tAtlas: { value: atlas.tex },
      grid: { value: new THREE.Vector2(MC, ROWS) }, tgrid: { value: new THREE.Vector2(MAXC, ROWS) }, agrid: { value: new THREE.Vector2(ACOLS, atlas.arows) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tFg, tTop, tBot, tAtlas; uniform vec2 grid, tgrid, agrid; varying vec2 vUv;
      void main(){
        vec2 g = vec2(vUv.x * grid.x, (1.0 - vUv.y) * grid.y);
        vec2 cell = min(floor(g), grid - 1.0); vec2 f = g - cell;
        vec2 tuv = (cell + 0.5) / tgrid;
        vec4 fg = texture(tFg, tuv); vec3 top = texture(tTop, tuv).rgb; vec3 bot = texture(tBot, tuv).rgb;
        float idx = floor(fg.a + 0.5); vec3 col;
        if (idx < 0.5) col = f.y < 0.5 ? top : bot;
        else {
          float a;
          if (idx < 15.5) {
            float bit = f.x < 0.5 ? (f.y < 0.5 ? 8.0 : 2.0) : (f.y < 0.5 ? 4.0 : 1.0);
            a = mod(floor(idx / bit), 2.0);
          } else {
            float k = idx - 16.0;
            vec2 slot = vec2(mod(k, agrid.x), floor(k / agrid.x));
            vec2 auv = (slot + clamp(f, 0.02, 0.98)) / agrid;
            a = textureGrad(tAtlas, auv, dFdx(g) / agrid, dFdy(g) / agrid).a;
          }
          col = mix(top, fg.rgb, a);
        }
        gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  display = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  dispScene = new THREE.Scene();
  dispScene.background = new THREE.Color(PALETTE.background);
  dispScene.add(display);
  dispCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
  dispCam.position.z = 1;
  composer = new THREE.EffectComposer(renderer);
  composer.addPass(new THREE.RenderPass(dispScene, dispCam));
  bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.45, 0.22);
  composer.addPass(bloomPass);
  composer.addPass(new THREE.OutputPass());
}
function fitDisplay() {
  // wider windows get more columns (up to 32:9); maps and panels stay MC wide, centred
  SC = clamp(Math.floor(innerWidth * 2 * ROWS / innerHeight), MC, MAXC);
  LX = DX = Math.floor((SC - MC) / 2);
  display.material.uniforms.grid.value.set(SC, ROWS);
  const cw = Math.min(innerWidth / SC, innerHeight / (2 * ROWS));
  display.scale.set(SC * cw / innerWidth, 2 * ROWS * cw / innerHeight, 1);
  composer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(Math.min(devicePixelRatio, 2));
}
function present() {
  compose();
  texFg.needsUpdate = texTop.needsUpdate = texBot.needsUpdate = true;
  const k = Math.min(shake, 0.6) * 0.02;
  display.position.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, 0);
  composer.render();
}

// ---------------------------------------------------------------- map generation
function mulberry(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const MAP_R0 = 3, MAP_R1 = 41, MAP_C0 = 2, MAP_C1 = 157;
const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];

function bfsFrom(street, start) {
  const dist = new Int16Array(NC).fill(-1), q = new Int32Array(NC);
  let h = 0, t = 0;
  dist[start] = 0; q[t++] = start;
  while (h < t) {
    const i = q[h++], r = (i / MC) | 0, c = i - r * MC;
    for (const [dr, dc] of DIRS) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || rr >= ROWS || cc < 0 || cc >= MC) continue;
      const j = rr * MC + cc;
      if (street[j] && dist[j] < 0) { dist[j] = dist[i] + 1; q[t++] = j; }
    }
  }
  return dist;
}

const MAPS = new Map();
function genMap(n) {
  if (MAPS.has(n)) return MAPS.get(n);
  const rng = mulberry(n * 7919 + 101), ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const rows = [MAP_R0]; for (;;) { const g = ri(4, 6); if (rows.at(-1) + g > MAP_R1 - 4) break; rows.push(rows.at(-1) + g); } rows.push(MAP_R1);
  const cols = [MAP_C0]; for (;;) { const g = ri(9, 15); if (cols.at(-1) + g > MAP_C1 - 8) break; cols.push(cols.at(-1) + g); } cols.push(MAP_C1);
  const H = rows.length, W = cols.length;
  const hs = [...Array(H)].map(() => Array(W - 1).fill(true)), vs = [...Array(H - 1)].map(() => Array(W).fill(true));
  const di = Math.floor((H - 1) / 2), dj = Math.floor((W - 1) / 2);
  const prot = new Set([`h${di},${dj}`, `h${di + 1},${dj}`, `v${di},${dj}`, `v${di},${dj + 1}`]);
  const deg = (i, j) => (j > 0 && hs[i][j - 1] ? 1 : 0) + (j < W - 1 && hs[i][j] ? 1 : 0) + (i > 0 && vs[i - 1][j] ? 1 : 0) + (i < H - 1 && vs[i][j] ? 1 : 0);
  const connected = () => {
    const seen = new Set(['0,0']), q = [[0, 0]];
    while (q.length) {
      const [i, j] = q.pop(), nb = [];
      if (j > 0 && hs[i][j - 1]) nb.push([i, j - 1]); if (j < W - 1 && hs[i][j]) nb.push([i, j + 1]);
      if (i > 0 && vs[i - 1][j]) nb.push([i - 1, j]); if (i < H - 1 && vs[i][j]) nb.push([i + 1, j]);
      for (const [a, b] of nb) if (!seen.has(`${a},${b}`)) { seen.add(`${a},${b}`); q.push([a, b]); }
    }
    return seen.size === H * W;
  };
  const segs = [];
  for (let i = 1; i < H - 1; i++) for (let j = 0; j < W - 1; j++) segs.push(['h', i, j]);
  for (let i = 0; i < H - 1; i++) for (let j = 1; j < W - 1; j++) segs.push(['v', i, j]);
  for (let i = segs.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [segs[i], segs[j]] = [segs[j], segs[i]]; }
  const target = Math.floor(segs.length * 0.3); let removed = 0;
  for (const [k, i, j] of segs) {
    if (removed >= target) break;
    if (prot.has(`${k}${i},${j}`)) continue;
    const A = k === 'h' ? hs : vs; A[i][j] = false;
    const ends = k === 'h' ? [[i, j], [i, j + 1]] : [[i, j], [i + 1, j]];
    if (ends.some(([a, b]) => deg(a, b) < 2) || !connected()) A[i][j] = true; else removed++;
  }
  const street = new Uint8Array(NC);
  for (let i = 0; i < H; i++) for (let j = 0; j < W - 1; j++) if (hs[i][j]) for (let c = cols[j]; c <= cols[j + 1]; c++) street[rows[i] * MC + c] = 1;
  for (let i = 0; i < H - 1; i++) for (let j = 0; j < W; j++) if (vs[i][j]) for (let r = rows[i]; r <= rows[i + 1]; r++) street[r * MC + cols[j]] = 1;
  const dock = { r0: rows[di] + 1, r1: rows[di + 1] - 1, c0: cols[dj] + 1, c1: cols[dj + 1] - 1 };
  const inDock = (r, c) => r >= dock.r0 - 1 && r <= dock.r1 + 1 && c >= dock.c0 - 1 && c <= dock.c1 + 1;
  const isS = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < MC && street[r * MC + c] === 1;
  // dead-end alleys
  const stubs = [];
  for (let tries = 0; tries < 300 && stubs.length < 5; tries++) {
    const cells = [];
    if (rng() < 0.5) {
      const i = ri(0, H - 1), j = ri(0, W - 2); if (!hs[i][j]) continue;
      const span = cols[j + 1] - cols[j]; if (span < 8) continue;
      const c = cols[j] + ri(3, span - 3), dir = i === 0 ? 1 : i === H - 1 ? -1 : (rng() < 0.5 ? 1 : -1);
      let r = rows[i] + dir;
      while (cells.length < 4) {
        if (inDock(r, c) || isS(r, c) || isS(r, c - 1) || isS(r, c + 1) || isS(r + dir, c) || isS(r + dir, c - 1) || isS(r + dir, c + 1)) break;
        cells.push([r, c]); r += dir;
      }
      if (cells.length < 2) continue;
    } else {
      const i = ri(0, H - 2), j = ri(0, W - 1); if (!vs[i][j]) continue;
      const span = rows[i + 1] - rows[i]; if (span < 4) continue;
      const r = rows[i] + ri(2, span - 2), dir = j === 0 ? 1 : j === W - 1 ? -1 : (rng() < 0.5 ? 1 : -1);
      let c = cols[j] + dir;
      while (cells.length < 8) {
        if (inDock(r, c) || isS(r, c) || isS(r - 1, c) || isS(r + 1, c) || isS(r, c + dir) || isS(r - 1, c + dir) || isS(r + 1, c + dir)) break;
        cells.push([r, c]); c += dir;
      }
      if (cells.length < 3) continue;
    }
    for (const [a, b] of cells) street[a * MC + b] = 1;
    stubs.push(cells.at(-1));
  }
  const nbCount = i => { const r = (i / MC) | 0, c = i - r * MC; let k = 0; for (const [dr, dc] of DIRS) if (isS(r + dr, c + dc)) k++; return k; };
  const corners = [[rows[0], cols[0]], [rows[0], cols[W - 1]], [rows[H - 1], cols[W - 1]], [rows[H - 1], cols[0]]];
  const [er, ec] = corners[(n - 1) % 4];
  const entry = er * MC + ec;
  const distE = bfsFrom(street, entry);
  const launch = rows[di] * MC + cols[dj] + Math.floor((cols[dj + 1] - cols[dj]) / 2);
  const junctions = [];
  for (let i = 0; i < NC; i++) if (street[i] && nbCount(i) >= 3) junctions.push(i);
  let evidence = stubs.length ? stubs.map(([a, b]) => a * MC + b).sort((a, b) => distE[b] - distE[a])[0] : junctions.sort((a, b) => distE[b] - distE[a])[0];
  const pickJ = pred => { const L = junctions.filter(i => pred((i / MC) | 0, i % MC) && distE[i] > 25 && i !== evidence); return L.length ? L[Math.floor(rng() * L.length)] : junctions[Math.floor(rng() * junctions.length)]; };
  const emps = [pickJ((r, c) => c < 70 && r > 8 && r < 36), pickJ((r, c) => c > 90 && r > 8 && r < 36)];
  const rowSet = new Set(rows), colSet = new Set(cols);
  const shards = [], shardCh = new Map();
  const lr = (launch / MC) | 0, lc = launch % MC;
  for (let i = 0; i < NC; i++) {
    if (!street[i]) continue;
    const r = (i / MC) | 0, c = i - r * MC;
    let take;
    if (rowSet.has(r)) take = c % 6 === 2;
    else if (colSet.has(c)) take = r % 3 === 1;
    else take = (isS(r, c - 1) || isS(r, c + 1)) ? c % 3 === 0 : r % 2 === 1;
    if (!take || distE[i] < 4 || i === evidence || emps.includes(i) || (Math.abs(r - lr) <= 1 && Math.abs(c - lc) <= 3)) continue;
    shards.push(i); shardCh.set(i, DATA[Math.floor(rng() * DATA.length)]);
  }
  // rooftops for spotters
  const roofs = [];
  for (let tries = 0; tries < 400 && roofs.length < 10; tries++) {
    const r = ri(MAP_R0 + 2, MAP_R1 - 2), c = ri(MAP_C0 + 3, MAP_C1 - 3);
    let ok = !inDock(r, c);
    for (let a = -1; a <= 1 && ok; a++) for (let b = -3; b <= 3 && ok; b++) if (isS(r + a, c + b)) ok = false;
    if (ok && roofs.every(([a, b]) => Math.abs(a - r) * 2 + Math.abs(b - c) > 30)) roofs.push([r, c]);
  }
  // patrol loops (rectangles of street)
  const loops = [];
  for (let i = 0; i < H - 1; i++) for (let i2 = i + 1; i2 <= Math.min(i + 2, H - 1); i2++)
    for (let j = 0; j < W - 1; j++) for (let j2 = j + 1; j2 <= Math.min(j + 2, W - 1); j2++) {
      const L = [];
      for (let c = cols[j]; c < cols[j2]; c++) L.push(rows[i] * MC + c);
      for (let r = rows[i]; r < rows[i2]; r++) L.push(r * MC + cols[j2]);
      for (let c = cols[j2]; c > cols[j]; c--) L.push(rows[i2] * MC + c);
      for (let r = rows[i2]; r > rows[i]; r--) L.push(r * MC + cols[j]);
      if (L.every(x => street[x]) && !L.some(x => distE[x] >= 0 && distE[x] < 12)) loops.push(L);
    }
  // the map picture
  const pix = new Float32Array(NC * 2 * 3), label = new Int32Array(NC).fill(-1);
  const setp = (y, x, col) => { const j = (y * MC + x) * 3; pix[j] = col[0]; pix[j + 1] = col[1]; pix[j + 2] = col[2]; };
  for (let y = 0; y < ROWS * 2; y++) for (let x = 0; x < MC; x++) setp(y, x, BG);
  const inArea = (r, c) => r >= MAP_R0 && r <= MAP_R1 && c >= MAP_C0 && c <= MAP_C1;
  let nb = 0; const neon = [];
  for (let i = 0; i < NC; i++) {
    const r = (i / MC) | 0, c = i - r * MC;
    if (!inArea(r, c) || street[i] || label[i] >= 0) continue;
    const q = [i]; label[i] = nb; const cells = [];
    while (q.length) {
      const k = q.pop(); cells.push(k);
      const rr = (k / MC) | 0, cc = k - rr * MC;
      for (const [dr, dc] of DIRS) { const a = rr + dr, b = cc + dc, j = a * MC + b; if (inArea(a, b) && !street[j] && label[j] < 0) { label[j] = nb; q.push(j); } }
    }
    const isDock = inDock((cells[0] / MC) | 0, cells[0] % MC) && cells.some(k => { const a = (k / MC) | 0, b = k % MC; return a >= dock.r0 && a <= dock.r1 && b >= dock.c0 && b <= dock.c1; });
    const u = 0.06 + rng() * 0.07, base = isDock ? mixc(BG, RED, 0.1) : mixc(BG, GREEN, u), edge = isDock ? mixc(BG, RED, 0.04) : mixc(BG, GREEN, u * 0.35);
    for (const k of cells) {
      const a = (k / MC) | 0, b = k % MC;
      const side = isS(a, b - 1) || isS(a, b + 1);
      setp(a * 2, b, side || isS(a - 1, b) ? edge : base);
      setp(a * 2 + 1, b, side || isS(a + 1, b) ? edge : base);
    }
    for (let d = 0; d < 3 && cells.length > 12; d++) {
      const k = cells[Math.floor(rng() * cells.length)], a = (k / MC) | 0, b = k % MC;
      for (let y = a * 2; y < a * 2 + 2; y++) for (let x = b; x < b + 3; x++) if (label[((y >> 1) * MC + x)] === nb && !(isS(y >> 1, x - 1) || isS(y >> 1, x + 1))) setp(y, x, mixc(BG, GREEN, 0.2));
    }
    if (!isDock && cells.length > 30 && rng() < 0.45) {
      const k = cells[Math.floor(rng() * cells.length)], a = (k / MC) | 0, b = k % MC, len = ri(2, 4), col = rng() < 0.5 ? RED : GREEN;
      for (let t = 0; t < len; t++) if (label[(a * MC + b + t)] === nb) neon.push({ r: a, c: b + t, ch: KATA[Math.floor(rng() * KATA.length)], col, ph: rng() * 10 });
    }
    nb++;
  }
  for (let i = 0; i < NC; i++) if (street[i]) { const r = (i / MC) | 0, c = i - r * MC; setp(r * 2, c, shade(BG, 0.72)); setp(r * 2 + 1, c, shade(BG, 0.72)); }
  for (let y = 0; y < ROWS * 2; y++) for (let x = 0; x < MC; x++) if (street[(y >> 1) * MC + x]) { const j = (y * MC + x) * 3; pix[j] = BG[0] * 0.72; pix[j + 1] = BG[1] * 0.72; pix[j + 2] = BG[2] * 0.72; }
  const M = { n, street, rows, cols, entry, launch, dock, emps, evidence, shards, shardCh, roofs, loops, pix, junctions, neon, distE, isS };
  MAPS.set(n, M);
  return M;
}

// radar sweep angles around the map centre (screen space: rows are 2 units tall)
const ANG = new Float32Array(NC);
for (let i = 0; i < NC; i++) { const r = (i / MC) | 0, c = i - r * MC; ANG[i] = Math.atan2(-(r - 22) * 2, c - 79.5); }

// ---------------------------------------------------------------- drones
const TYPES = {
  SWEEPER: { code: 'SWP', hw: 0.5, range: 18, amp: 0.7, per: 5 },
  HOUND: { code: 'HND', hw: 0, range: 0 },
  INTERCEPTOR: { code: 'INT', hw: 0.22, range: 26, amp: 0.25, per: 3 },
  SPOTTER: { code: 'SPT', hw: 0.05, range: 95, amp: 0, per: 1 },
  CLEANER: { code: 'CLN', hw: 0.35, range: 22, amp: 0.9, per: 2 },
};
function droneList(n) {
  const L = ['SWEEPER', 'HOUND'];
  if (n >= 2) L.push('INTERCEPTOR'); if (n >= 3) L.push('SPOTTER'); if (n >= 4) L.push('SWEEPER'); if (n >= 5) L.push('HOUND');
  const rot = ['INTERCEPTOR', 'SWEEPER', 'HOUND', 'SPOTTER'];
  for (let k = 6, i = 0; k <= n && L.length < 8; k += 2, i++) L.push(rot[i % 4]);
  if (n >= 13) L[L.length - 1] = 'CLEANER';
  if (n >= 17) L[L.length - 2] = 'CLEANER';
  return L;
}
const RUN_SPEED = 12;                     // cells per second, horizontally

function makeWorld(n, demo = false) {
  const M = genMap(n);
  const W = {
    n, M, demo, taken: new Uint8Array(NC), shardsLeft: M.shards.length, shardsTotal: M.shards.length,
    emps: M.emps.slice(), evidence: false, uplink: -1, trail: new Float32Array(NC).fill(-1e9),
    coneR: new Uint8Array(NC), coneO: new Uint8Array(NC), drones: [], fields: new Map(), guard: -1, guardT: 0,
    intel: { i: -1, dr: 0, dc: 0, t: -1e9 }, blast: null, pops: [],
  };
  const rng = mulberry(n * 31 + 7);
  const loops = M.loops.slice().sort((a, b) => {
    const da = Math.min(...a.map(x => Math.abs(((x / MC) | 0) - ((M.evidence / MC) | 0)) * 2 + Math.abs(x % MC - M.evidence % MC)));
    const db = Math.min(...b.map(x => Math.abs(((x / MC) | 0) - ((M.evidence / MC) | 0)) * 2 + Math.abs(x % MC - M.evidence % MC)));
    return da - db;
  });
  const types = demo ? ['SWEEPER', 'SWEEPER', 'SWEEPER', 'SPOTTER', 'SWEEPER'] : droneList(n);
  let sweepers = 0, hunters = 0, spotters = 0;
  types.forEach((type, k) => {
    const d = { id: k + 1, type, T: TYPES[type], state: 'active', timer: 0, r: 0, c: 0, nr: 0, nc: 0, p: 0, dr: 0, dc: 1, head: 0, ph: rng() * 6, speed: 0, searched: -1, blind: 0, slow: 0 };
    if (type === 'SWEEPER') {
      const L = loops.length ? loops[sweepers === 0 ? 0 : Math.min(loops.length - 1, Math.floor(rng() * loops.length))] : null;
      sweepers++;
      d.loop = L;
      if (L) { d.li = Math.floor(rng() * L.length); placeAt(d, L[d.li]); d.onLoop = true; setNext(d, L[(d.li + 1) % L.length]); }
      else placeAt(d, M.launch);
    } else if (type === 'SPOTTER') {
      const [r, c] = M.roofs[(spotters++ * 3 + k) % Math.max(1, M.roofs.length)] ?? [22, 80];
      d.x = c; d.y = r; d.r = r; d.c = c; d.hop = 15 + rng() * 5; d.to = null; d.head = rng() * 6;
    } else {
      placeAt(d, M.launch);
      d.state = 'wait';
      d.timer = (n === 1 && type === 'HOUND') ? 10 : 1.5 + hunters * 2.5;
      hunters++;
    }
    W.drones.push(d);
  });
  return W;
}
function placeAt(e, i) { e.r = (i / MC) | 0; e.c = i % MC; e.nr = e.r; e.nc = e.c; e.p = 0; }
function setNext(e, i) { if (i < 0) { e.nr = e.r; e.nc = e.c; return; } e.nr = (i / MC) | 0; e.nc = i % MC; }
const cellOf = e => e.r * MC + e.c;
const posX = e => e.x ?? (e.c + (e.nc - e.c) * e.p);
const posY = e => e.y ?? (e.r + (e.nr - e.r) * e.p);
function neighbours(W, i) {
  const r = (i / MC) | 0, c = i - r * MC, out = [];
  for (const [dr, dc] of DIRS) if (W.M.isS(r + dr, c + dc)) out.push((r + dr) * MC + c + dc);
  return out;
}
function field(W, i) {
  let f = W.fields.get(i);
  if (!f) { if (W.fields.size > 48) W.fields.clear(); f = bfsFrom(W.M.street, i); W.fields.set(i, f); }
  return f;
}
function stepToward(W, d, target) {
  const here = cellOf(d);
  if (target < 0 || here === target) return -1;
  const f = field(W, target);
  let best = -1, bd = 1e9;
  for (const j of neighbours(W, here)) if (f[j] >= 0 && (f[j] < bd || (f[j] === bd && random() < 0.5))) { bd = f[j]; best = j; }
  return best;
}
function wander(W, d, straight = 0.6) {
  const here = cellOf(d), nb = neighbours(W, here), back = (d.r - d.dr) * MC + (d.c - d.dc);
  const fwd = (d.r + d.dr) * MC + (d.c + d.dc);
  if (nb.includes(fwd) && (nb.length <= 2 || random() < straight)) return fwd;
  const opts = nb.filter(j => j !== back);
  return opts.length ? opts[Math.floor(random() * opts.length)] : (nb[0] ?? -1);
}
function moveEnt(e, dt, choose) {
  if (e.nr === e.r && e.nc === e.c) { setNext(e, choose(e)); if (e.nr === e.r && e.nc === e.c) return; }
  e.p += e.speed * dt / (e.nr !== e.r ? 2 : 1);
  let guard = 0;
  while (e.p >= 1 && guard++ < 4) {
    e.p -= 1;
    e.dr = e.nr - e.r; e.dc = e.nc - e.c; e.r = e.nr; e.c = e.nc;
    if (e.onArrive) e.onArrive(e);
    setNext(e, choose(e));
    if (e.nr === e.r && e.nc === e.c) { e.p = 0; break; }
  }
}
// predicted junction ahead of the runner's last known position and direction
function predict(W) {
  const { i, dr, dc } = W.intel;
  if (!dr && !dc) return i;
  let r = (i / MC) | 0, c = i % MC, j = 0;
  for (let s = 0; s < 40; s++) {
    if (!W.M.isS(r + dr, c + dc)) break;
    r += dr; c += dc;
    if (neighbours(W, r * MC + c).length >= 3 && ++j >= 2) break;
  }
  return r * MC + c;
}
function guardCell(W) {
  let best = W.M.launch, bc = -1;
  for (const j of W.M.junctions) {
    const jr = (j / MC) | 0, jc = j % MC; let k = 0;
    for (const s of W.M.shards) if (!W.taken[s] && Math.abs(((s / MC) | 0) - jr) <= 5 && Math.abs(s % MC - jc) <= 14) k++;
    if (k > bc) { bc = k; best = j; }
  }
  return best;
}
function chooser(W, d) {
  return () => {
    const fresh = G.time - W.intel.t < 7 && W.intel.t !== d.searched;
    if (d.type === 'SWEEPER') {
      if (!d.loop) return wander(W, d);
      if (d.onLoop) { d.li = (d.li + 1) % d.loop.length; if (cellOf(d) !== d.loop[d.li]) { d.onLoop = false; return stepToward(W, d, d.loop[0]); } return d.loop[(d.li + 1) % d.loop.length]; }
      if (cellOf(d) === d.loop[0]) { d.onLoop = true; d.li = 0; return d.loop[1]; }
      return stepToward(W, d, d.loop[0]);
    }
    if (d.type === 'HOUND') {
      const here = cellOf(d); let best = -1, bt = Math.max(W.trail[here], G.time - 6);
      for (const j of neighbours(W, here)) if (W.trail[j] > bt) { bt = W.trail[j]; best = j; }
      d.onTrail = best >= 0;
      if (best >= 0) return best;
      if (fresh) { const s = stepToward(W, d, W.intel.i); if (s >= 0) return s; d.searched = W.intel.t; }
      return wander(W, d, 0.5);
    }
    if (d.type === 'INTERCEPTOR') {
      if (fresh) {
        const tgt = d.cut ?? (d.cut = predict(W));
        let s = stepToward(W, d, tgt);
        if (s < 0) { s = stepToward(W, d, W.intel.i); if (s < 0) d.searched = W.intel.t; }
        if (s >= 0) return s;
      }
      d.cut = null;
      if (W.guard >= 0 && field(W, W.guard)[cellOf(d)] > 14) return stepToward(W, d, W.guard);
      return wander(W, d, 0.4);
    }
    if (d.type === 'CLEANER') {
      if (fresh) { const s = stepToward(W, d, W.intel.i); if (s >= 0) return s; d.searched = W.intel.t; }
      return wander(W, d, 0.7);
    }
    return wander(W, d);
  };
}
function droneSpeed(W, d) {
  const m = 1 + 0.04 * (W.n - 1), cap = 0.97, fresh = G.time - W.intel.t < 7;
  let k;
  if (d.type === 'SWEEPER') k = 0.55;
  else if (d.type === 'HOUND') {
    const age = G.time - W.trail[cellOf(d)];
    k = d.onTrail ? (age < 2 && fresh ? 1.04 : 0.86) : 0.6;
    if (d.onTrail && age < 2 && fresh) return RUN_SPEED * Math.min(1.1, k * m);
  } else if (d.type === 'INTERCEPTOR') k = fresh ? 0.88 : 0.6;
  else k = fresh ? 0.93 : 0.7;
  if (fresh && d.type !== 'HOUND') k *= 1.15;
  return RUN_SPEED * Math.min(cap, k * m) * (d.slow > 0 ? 0.4 : 1);
}
function stepDrones(W, dt) {
  for (const d of W.drones) {
    if (d.state === 'wait' || d.state === 'reboot') {
      d.timer -= dt;
      if (d.timer <= 0) {
        d.state = 'active'; placeAt(d, W.M.launch); d.onLoop = false;
        if (!W.demo && d.type === 'HOUND') hint('hound', 'HOUND LAUNCHED // IT FOLLOWS YOUR TRAIL. KEEP MOVING');
        if (!W.demo && d.type === 'CLEANER') hint('cleaner', 'CLEANER // NOT POLICE. IT HUNTS YOUR LAST KNOWN POSITION');
      }
      continue;
    }
    if (d.state === 'stalled') { d.timer -= dt; if (d.timer <= 0) d.state = 'active'; continue; }
    d.slow = Math.max(0, d.slow - dt);
    if (d.type === 'SPOTTER') {
      d.blind = Math.max(0, d.blind - dt);
      d.head += dt * 0.55;
      if (d.to) {
        const [tr, tc] = d.to, dx = tc - d.x, dy = (tr - d.y) * 2, L = Math.hypot(dx, dy), step = 22 * dt;
        if (L <= step) { d.x = tc; d.y = tr; d.to = null; d.hop = 15; } else { d.x += dx / L * step; d.y += dy / L * step / 2; }
        d.r = Math.round(d.y); d.c = Math.round(d.x);
      } else if ((d.hop -= dt) <= 0 && W.M.roofs.length > 1) {
        const opts = W.M.roofs.filter(([r, c]) => r !== Math.round(d.y) || c !== Math.round(d.x));
        d.to = opts[Math.floor(random() * opts.length)];
      }
      continue;
    }
    d.speed = droneSpeed(W, d);
    moveEnt(d, dt, chooser(W, d));
    if (d.dr || d.dc) d.head = Math.atan2(-d.dr * 2, d.dc);
  }
}
function computeCones(W) {
  W.coneR.fill(0); W.coneO.fill(0);
  for (const d of W.drones) {
    if (d.state !== 'active' || !d.T.hw) continue;
    if (d.type === 'SPOTTER' && d.blind > 0) continue;
    const head = d.type === 'SPOTTER' ? d.head : d.head + d.T.amp * Math.sin(T * Math.PI * 2 / d.T.per + d.ph);
    const x0 = posX(d) + 0.5, y0 = posY(d) + 0.5, over = d.type === 'SPOTTER', mask = d.type === 'CLEANER' ? W.coneO : W.coneR;
    const nr = Math.max(3, Math.ceil(2 * d.T.hw / 0.035));
    for (let k = 0; k < nr; k++) {
      const a = head - d.T.hw + 2 * d.T.hw * k / (nr - 1), ca = Math.cos(a), sa = Math.sin(a);
      for (let t = 0.5; t < d.T.range; t += 0.5) {
        const c = Math.floor(x0 + ca * t), r = Math.floor(y0 - sa * t / 2);
        if (r < MAP_R0 || r > MAP_R1 || c < MAP_C0 || c > MAP_C1) break;
        const i = r * MC + c;
        if (!over && !W.M.street[i]) break;
        mask[i] = d.id;
      }
    }
  }
}

// ---------------------------------------------------------------- game state
const G = { time: 0, phase: 'cut', mode: 'story', world: null, run: null, cut: null, hint: null, map: 1, jack: 3, mapScore: 0,
  trace: 0, lockdown: false, empUntil: 0, seen: false, lastSeen: -1e9, ghostStreak: 0, invuln: 0, phaseT: 0, nextLife: 10000, extracted: false };
let T = 0, pendingMode = 'new', menuSel = 1, endInfo = null, demoWorld = null;
let handle = saved.get('handle', 'netrunner'), editing = false;
const mem = {};
const persist = (k, v) => { mem[k] = v; if (!FIXED_SEED) saved.set(k, v); };
const hints = new Set(saved.get('hints', []));
function hint(key, msg) {
  if (hints.has(key)) return;
  hints.add(key); persist('hints', [...hints]);
  G.hint = { msg, t: 6.5 };
}
const ACT_NAMES = ['BURNED', 'PAPER TRAIL', 'THE GRID', 'CLEANERS', 'DAYLIGHT'];
const CITIES = ['NEO OSAKA', 'KOWLOON DEEP', 'LAGOS GRID', 'NEW ODESSA', 'SAO PAULO ARC', 'BERLIN SPRAWL', 'MANILA STACK', 'DETROIT ZERO'];
const actOf = n => Math.min(5, Math.floor((n - 1) / 4) + 1);
const city = n => CITIES[Math.floor((n - 21) / 5) % CITIES.length];
const ghost = () => Math.min(5, 1 + Math.floor(G.ghostStreak / 5));
const pad2 = n => String(n).padStart(2, '0');

function addScore(v) {
  score += v;
  while (score >= G.nextLife) { G.nextLife += 20000; if (G.jack < 5) { G.jack++; sound(660, 0.12, 'square', 1320, 0.1); setTimeout(() => sound(990, 0.2, 'square', 1980, 0.1), 120); pop(G.runner, '+1 JACK-IN', BGREEN); } }
}
function pop(e, msg, col) { if (G.world && e) G.world.pops.push({ r: Math.round(posY(e)) - 1, c: Math.round(posX(e)) + 1, msg, col, t: 1.2 }); }

function startMap(n) {
  G.map = n;
  G.world = makeWorld(n);
  if (G.mode === 'story' && (n - 1) % 4 === 0) G.jack = Math.max(G.jack, 3);
  G.mapScore = score;
  if (G.mode === 'story') persist('story', { map: n, score, jack: G.jack });
  G.runner = { r: 0, c: 0, nr: 0, nc: 0, p: 0, dr: 0, dc: 0, want: null, speed: RUN_SPEED };
  respawn();
  G.phase = 'intro'; G.phaseT = 2.2;
  G.ghostStreak = 0;
  sound(220, 0.25, 'square', 440, 0.08);
}
function respawn() {
  const W = G.world, R = G.runner;
  placeAt(R, W.M.entry); R.dr = R.dc = 0; R.want = null;
  R.onArrive = arrive;
  G.trace = 0; G.lockdown = false; G.seen = false; G.invuln = 2;
  W.intel.t = -1e9; W.trail.fill(-1e9);
  const er = (W.M.entry / MC) | 0, ec = W.M.entry % MC;
  for (const d of W.drones) {
    d.cut = null;
    if (d.state === 'active' && d.type !== 'SPOTTER' && d.type !== 'SWEEPER' && Math.abs(d.r - er) * 2 + Math.abs(d.c - ec) < 24) { placeAt(d, W.M.launch); }
  }
}
function arrive(R) {
  const W = G.world, i = cellOf(R);
  W.trail[i] = G.time;
  if (W.M.shardCh.has(i) && !W.taken[i]) {
    W.taken[i] = 1; W.shardsLeft--;
    if (!G.seen && !G.lockdown) G.ghostStreak++;
    const g = ghost(); addScore(10 * g);
    sound(700 + g * 140, 0.045, 'square', 1100 + g * 180, 0.045);
    checkUplink();
  }
  const e = W.emps.indexOf(i);
  if (e >= 0) { W.emps.splice(e, 1); emp(); }
  if (i === W.M.evidence && !W.evidence) {
    W.evidence = true; addScore(250); pop(R, 'EVIDENCE +250', BORANGE);
    [523, 659, 784].forEach((f, k) => setTimeout(() => sound(f, 0.25, 'triangle', f, 0.1), k * 70));
    shake = 0.2;
    checkUplink();
  }
  if (i === W.uplink) extract();
}
function checkUplink() {
  const W = G.world;
  if (W.uplink >= 0 || !W.evidence || W.shardsTotal - W.shardsLeft < Math.ceil(W.shardsTotal * 0.8)) return;
  const f = bfsFrom(W.M.street, cellOf(G.runner));
  W.uplink = W.M.junctions.reduce((a, b) => f[b] > f[a] ? b : a, W.M.junctions[0]);
  hint('uplink', 'UPLINK OPEN // REACH IT TO EXTRACT');
  [440, 554, 659, 880].forEach((f2, k) => setTimeout(() => sound(f2, 0.18, 'square', f2 * 1.01, 0.07), k * 90));
}
function emp() {
  const W = G.world, R = G.runner, x = posX(R), y = posY(R);
  W.blast = { x, y, t: 0 }; W.blastN = 0;
  G.empUntil = G.time + 4;
  noise(0.7, 0.35, 500); sound(140, 0.6, 'sawtooth', 35, 0.2);
  shake = 0.35;
  for (const d of W.drones) {
    if (d.state !== 'active') continue;
    const near = Math.hypot(posX(d) - x, (posY(d) - y) * 2) < 26;
    if (d.type === 'SPOTTER') { if (near) d.blind = 6; continue; }
    if (!near) continue;
    if (d.type === 'CLEANER') d.slow = 4; else { d.state = 'stalled'; d.timer = 4; }
  }
  W.trail.fill(-1e9);
  G.trace *= 0.5;
  hint('emp', 'EMP // DRONES STALLED. TOUCH A GREEN DRONE TO CAPTURE IT');
}
function caught() {
  G.phase = 'caught'; G.phaseT = 1.6;
  shake = 0.6;
  sound(440, 0.9, 'sawtooth', 50, 0.2); noise(0.6, 0.3, 900);
}
function afterCaught() {
  G.jack--;
  if (G.jack <= 0) {
    if (G.mode === 'story') {
      score = G.mapScore;
      persist('story', { map: G.map, score, jack: 3 });
      pendingMode = 'continue';
      endInfo = { title: 'FLATLINED', lines: [`MAP ${pad2(G.map)} LOST // CONTINUE RETRIES IT`, `SCORE ${formatScore(score)}`], board: null, col: RED };
      return endRound(false, { title: 'FLATLINED', detail: `Map ${G.map} lost` });
    }
    const rank = addBoard('endless', { name: handle, score: Math.floor(score), sector: G.map });
    pendingMode = 'endless';
    endInfo = { title: 'FLATLINED', lines: [`${city(G.map)} // SECTOR ${G.map}`, `SCORE ${formatScore(score)}`], board: 'endless', rank, col: RED };
    return endRound(false, { title: 'FLATLINED', detail: `Sector ${G.map}` });
  }
  respawn();
  G.phase = 'play';
}
function extract() {
  const W = G.world;
  G.phase = 'extract'; G.phaseT = 2.4;
  const all = W.shardsLeft === 0;
  addScore(500 + (all ? 1000 : 0));
  pop(G.runner, all ? 'EXTRACTED +1500 // CLEAN SWEEP' : 'EXTRACTED +500', BGREEN);
  [523, 659, 784, 1047].forEach((f, k) => setTimeout(() => sound(f, 0.3, 'square', f, 0.08), k * 110));
}
function afterExtract() {
  const n = G.map;
  if (G.mode === 'story') {
    const frames = STORY.beats[n] ?? [];
    if (n >= 20) {
      seen.add('b20'); persist('seen', [...seen]);
      playCut(frames, () => {
        persist('beaten', true); saved.remove && !FIXED_SEED && saved.remove('story');
        const rank = addBoard('story', { name: handle, score: Math.floor(score), sector: 20 });
        pendingMode = 'endless';
        endInfo = { title: 'CITY CLEARED', lines: ['VARGA ARRESTED // EVIDENCE BROADCAST', `FINAL SCORE ${formatScore(score)}`, 'ENDLESS UNLOCKED // THERE ARE OTHER CITIES'], board: 'story', rank, col: GREEN };
        endRound(true, { title: 'CITY CLEARED', detail: 'Story complete' });
      });
    } else {
      persist('story', { map: n + 1, score, jack: G.jack });
      playCut(frames, () => startMap(n + 1), 'b' + n);
    }
  } else {
    const next = n + 1;
    if ((next - 21) % 5 === 0) playCut(cityBeat(next), () => startMap(next));
    else startMap(next);
  }
}

// ---------------------------------------------------------------- leaderboards
const SEEDS = {
  story: [['SWEEPER', 9000], ['HOUND', 7500], ['INTERCEPTOR', 6000], ['SPOTTER', 4500], ['CLEANER', 3000]],
  endless: [['SWEEPER', 5000], ['HOUND', 4000], ['INTERCEPTOR', 3000], ['SPOTTER', 2000], ['CLEANER', 1000]],
};
function board(kind) {
  const b = saved.get(`lb-${kind}`, null);
  return Array.isArray(b) ? b : SEEDS[kind].map(([name, s], i) => ({ name, score: s, sector: kind === 'story' ? 20 : 25 - i }));
}
function addBoard(kind, entry) {
  const b = board(kind);
  b.push(entry);
  b.sort((a, c) => c.score - a.score);
  const rank = b.indexOf(entry);
  const top = b.slice(0, 10);
  persist(`lb-${kind}`, top);
  return rank < 10 ? rank : -1;
}

// ---------------------------------------------------------------- the round's rules
function update(dt) {
  G.time += dt;
  if (G.hint) { G.hint.t -= dt; if (G.hint.t <= 0) G.hint = null; }
  if (G.phase === 'cut') return G.cut ? updateCut(dt) : undefined;
  const W = G.world, R = G.runner;
  for (const p of W.pops) p.t -= dt;
  W.pops = W.pops.filter(p => p.t > 0);
  if (W.blast) { W.blast.t += dt; if (W.blast.t > 0.8) W.blast = null; }
  for (const a of ['up', 'right', 'down', 'left']) if (wasPressed(a)) R.want = DIRS[['up', 'right', 'down', 'left'].indexOf(a)];
  if (G.phase === 'intro') { G.phaseT -= dt; if (G.phaseT <= 0) { G.phase = 'play'; if (W.n === 1) hint('cone', 'RED CONES SEE YOU // BUILDINGS BLOCK THEM. GRAB THE ORANGE EVIDENCE'); } return; }
  if (G.phase === 'caught') { G.phaseT -= dt; if (G.phaseT <= 0) afterCaught(); return; }
  if (G.phase === 'extract') { G.phaseT -= dt; if (G.phaseT <= 0) afterExtract(); return; }
  G.invuln = Math.max(0, G.invuln - dt);

  // runner: buffered turns, instant reversal
  const moving = R.nr !== R.r || R.nc !== R.c;
  if (R.want && moving && R.want[0] === -(R.nr - R.r) && R.want[1] === -(R.nc - R.c)) {
    [R.r, R.nr] = [R.nr, R.r]; [R.c, R.nc] = [R.nc, R.c]; R.p = 1 - R.p; R.dr = R.nr - R.r; R.dc = R.nc - R.c;
  }
  moveEnt(R, dt, () => {
    const open = d => d && W.M.isS(R.r + d[0], R.c + d[1]);
    if (open(R.want)) { R.dr = R.want[0]; R.dc = R.want[1]; return (R.r + R.dr) * MC + R.c + R.dc; }
    if ((R.dr || R.dc) && open([R.dr, R.dc])) return (R.r + R.dr) * MC + R.c + R.dc;
    return -1;
  });
  if (G.phase !== 'play') return;

  stepDrones(W, dt);
  if ((W.guardT -= dt) <= 0) { W.guard = guardCell(W); W.guardT = 5; }
  computeCones(W);

  // detection
  const ri = cellOf(R), spotted = !!(W.coneR[ri] || W.coneO[ri]) && G.invuln <= 0;
  if (spotted) {
    if (!G.seen) { sound(1250, 0.12, 'square', 900, 0.07); G.ghostStreak = 0; }
    const d = W.drones.find(x => x.id === (W.coneR[ri] || W.coneO[ri]));
    const near = d && Math.hypot(posX(d) - posX(R), (posY(d) - posY(R)) * 2) < 8;
    G.trace = Math.min(100, G.trace + (45 + (near ? 30 : 0)) * dt);
    G.lastSeen = G.time;
    W.intel = { i: ri, dr: R.dr, dc: R.dc, t: G.time };
    for (const x of W.drones) x.cut = null;
    if ((G.time * 4 | 0) !== ((G.time - dt) * 4 | 0)) sound(300 + G.trace * 6, 0.04, 'square', 320 + G.trace * 6, 0.025);
  } else if (G.time - G.lastSeen > 1.5) G.trace = Math.max(0, G.trace - 9 * dt);
  G.seen = spotted;
  if (G.trace >= 100 && !G.lockdown) { G.lockdown = true; hint('lockdown', 'LOCKDOWN // EVERY DRONE KNOWS WHERE YOU ARE. BREAK CONTACT'); [880, 660, 880, 660].forEach((f, k) => setTimeout(() => sound(f, 0.14, 'sawtooth', f, 0.08), k * 150)); }
  if (G.lockdown) {
    if (G.trace < 60) G.lockdown = false;
    else { W.intel = { i: ri, dr: R.dr, dc: R.dc, t: G.time }; G.ghostStreak = 0; }
  }

  // contact
  const rx = posX(R), ry = posY(R);
  for (const d of W.drones) {
    if (d.type === 'SPOTTER' || (d.state !== 'active' && d.state !== 'stalled')) continue;
    if (Math.abs(posX(d) - rx) < 0.9 && Math.abs(posY(d) - ry) < 0.55) {
      if (d.state === 'stalled') {
        const v = 200 * 2 ** Math.min(3, W.blastN++);
        addScore(v); pop(d, `+${v}`, BGREEN);
        sound(660, 0.15, 'square', 1320, 0.1);
        d.state = 'reboot'; d.timer = 5;
      } else if (G.invuln <= 0) { caught(); return; }
    }
  }
}

// ---------------------------------------------------------------- cutscenes
const seen = new Set(saved.get('seen', []));
const BEAT_TITLES = { 1: 'SUSPECT AT LARGE', 2: 'ORACLE', 3: 'THREE SHELLS', 4: 'HALCYON', 5: 'PRESS CONFERENCE', 6: 'BOARD MINUTES', 7: 'FEED WALL', 8: 'THE ALLEY',
  9: 'PATROL GAPS', 10: 'BURNER', 11: 'NO WARRANT', 12: 'UNDER THE BRIDGE', 13: 'CLEANER ORDER', 14: 'ONE DRIVE', 15: 'THE TRACE', 16: 'ORACLE UNMASKED',
  17: 'OFFLINE', 18: 'FIRMWARE v1.0', 19: 'THE BACKDOOR', 20: 'DAYLIGHT' };
const fileList = () => ['prologue', ...Array.from({ length: 20 }, (_, k) => 'b' + (k + 1))].filter(k => seen.has(k));
const fileName = k => k === 'prologue' ? 'PROLOGUE // LEDGER' : `MAP ${pad2(+k.slice(1))} // ${BEAT_TITLES[+k.slice(1)]}`;
const fileFrames = k => k === 'prologue' ? STORY.prologue : STORY.beats[+k.slice(1)];
let filesOpen = false, fileSel = 0, fileKey = null;
function playCut(frames, done, key = null) {
  if (key && !seen.has(key)) { seen.add(key); persist('seen', [...seen]); }
  if (!frames || !frames.length) return done();
  G.cut = { frames, i: 0, t: 0, typed: 0, glitch: 0.4, done };
  G.phase = 'cut';
  noise(0.25, 0.12, 3000);
}
const sub = s => s.replaceAll('{h}', handle);
const frameText = f => (f.lines ?? []).map(([who, line]) => (who && who !== '!' ? sub(who) + ': ' : '') + sub(line)).join('\n');
function updateCut(dt) {
  const c = G.cut, f = c.frames[c.i], total = frameText(f).length;
  c.t += dt; c.glitch = Math.max(0, c.glitch - dt);
  const typed = Math.min(total, Math.floor(Math.max(0, c.t - 0.4) * 55));
  if (typed > c.typed && typed % 3 === 0) noise(0.012, 0.03, 5000);
  c.typed = typed;
  if (wasPressed('skip')) { G.cut = null; return c.done(); }
  if (wasPressed('action')) {
    if (c.typed < total) c.t = 999;
    else {
      c.i++; c.t = 0; c.typed = 0; c.glitch = 0.35; noise(0.2, 0.1, 2500);
      if (c.i >= c.frames.length) { G.cut = null; c.done(); }
    }
  }
}

// story data. {h} is the player's handle.
const STORY = {
  prologue: [
    { kind: '3d', cam: [[3.6, 3.3, 3.8], [0, 2, -3], [1.6, 2.7, 0.9], [0, 2.1, -3.3]], lines: [['', '02:47 // SECTOR 9 // RAIN.'], ['{h}', 'One more bounty. City procurement server. Easy money.']] },
    { kind: '3d', cam: [[0.7, 2.35, -1.1], [0, 2.1, -3.3], [0.35, 2.25, -1.8], [0, 2.1, -3.3]], overlay: 'ledger', lines: [['{h}', 'Payments to shell companies. Hundreds of them.']] },
    { kind: '3d', cam: [[0.35, 2.25, -1.8], [0, 2.1, -3.3], [0.2, 2.2, -2.2], [0, 2.1, -3.3]], overlay: 'ledger-red', lines: [['{h}', 'CRG aerial contract. 4.2 billion. Signed by the deputy mayor.'], ['{h}', 'They bought the police drone fleet with this.']] },
    { kind: '3d', cam: [[0.2, 2.2, -2.2], [0, 2.1, -3.3], [0.25, 2.2, -2.0], [0, 2.1, -3.3]], overlay: 'wesee', red: true, lines: [['???', 'WE SEE YOU.']] },
    { kind: '3d', cam: [[-3.2, 2.6, 2.6], [2, 2.2, -3], [-2.2, 2.1, 1.2], [3.4, 2.5, -4]], search: true, stand: true, lines: [['', 'Sirens. Searchlights through the blinds.'], ['{h}', 'Pull the drive. Pull the hood.'], ['{h}', 'RUN.']] },
    { kind: 'card', act: 1 },
  ],
  beats: {
    1: [{ kind: 'news', header: 'CRG NEWS 24 // BREAKING', headline: 'CYBERTERROR SUSPECT AT LARGE', lines: [['', 'Police name "{h}" as the hacker behind last night\'s attack on city servers.'], ['', 'Deputy Mayor Varga: "The drones will find them."']], art: 'sketch' }],
    2: [{ kind: 'msg', header: 'INCOMING // ORACLE', art: 'oracle', lines: [['ORACLE', 'THEY WILL ERASE IT, {h}.'], ['ORACLE', 'I CAN SHOW YOU WHERE COPIES SURVIVE.'], ['{h}', 'Who are you?'], ['ORACLE', 'SOMEONE WHO WANTS THE TRUTH OUT. FOLLOW THE COORDINATES.']] }],
    3: [{ kind: 'file', header: 'EVIDENCE // FILE 03', lines: [['', 'TRANSFER LOG 0x3F1A'], ['', 'CITY TREASURY  ->  NORTHGATE HOLDINGS   1.2B'], ['', 'NORTHGATE      ->  ASHFORD LOGISTICS    1.2B'], ['', 'ASHFORD        ->  PALE HARBOR TRUST    1.2B'], ['{h}', 'Three shells deep. Who\'s at the bottom?']] }],
    4: [{ kind: '3d', set: 'rooftop', cam: [[2.2, 2.6, 2.2], [0, 1.6, -14], [1.0, 2.1, -0.8], [0, 2.2, -22]], lines: [['', 'Dawn. A rooftop. Drones fill the skyline.'], ['{h}', 'Every shell leads to one name.']] },
      { kind: 'file', header: 'DECRYPTED', big: 'HALCYON', lines: [['', 'Private contractor. Builds and runs the CRG drone fleet.'], ['{h}', 'The company that hunts me got paid by the money I found.']] },
      { kind: 'card', act: 2 }],
    5: [{ kind: 'news', header: 'CITY HALL // LIVE', headline: 'WE WILL FIND THIS CRIMINAL', art: 'varga', lines: [['VARGA', 'This city will not be held hostage by one hacker.'], ['VARGA', 'Every drone we have is looking for {h}.']] }],
    6: [{ kind: 'file', header: 'EVIDENCE // FILE 06', lines: [['', 'HALCYON BOARD MINUTES // CLOSED SESSION'], ['', 'PRESENT: ... I. VANCE (NON-EXEC)'], ['!', 'I. VANCE = ILSE VARGA. SAME SIGNING KEY.'], ['{h}', 'She signed the contract. And she sits on their board.']] }],
    7: [{ kind: '3d', set: 'hq', cam: [[3, 2.6, 3.5], [0, 2, -4], [1.8, 2.3, 2.0], [0, 2.2, -4]], lines: [['', 'CRG HQ. Detective Ren Okafor watches forty radar feeds at once.'], ['OKAFOR', 'Where are you going, {h}?'], ['OKAFOR', 'You never hit anything random. What are you collecting?']] }],
    8: [{ kind: '3d', set: 'alley', act: 'cornered', cam: [[0, 2.6, 4], [0, 1.8, -8], [0, 2.2, 0.5], [0.3, 1.5, -8]], lines: [['', 'An alley. A searchlight falls. Cornered.']] },
      { kind: '3d', set: 'alley', act: 'okafor', cam: [[1.0, 1.9, 9], [0, 1.6, -6], [0.8, 1.9, 6.5], [0, 1.7, -6]], lines: [['', 'A figure in a long coat steps out of the dark. Okafor.'], ['OKAFOR', '...']] },
      { kind: '3d', set: 'alley', act: 'rise', cam: [[0.4, 1.6, -3], [0, 6, -6], [0.3, 1.4, -3.5], [0, 10, -6]], lines: [['', 'The drones peel away. Called off.'], ['OKAFOR', 'Not here. Not like this.']] },
      { kind: 'card', act: 3 }],
    9: [{ kind: 'file', header: 'PATROL LOGS // CRG', lines: [['', 'SECTOR 4  02:11  GAP 00:40'], ['', 'SECTOR 7  02:58  GAP 01:10'], ['', 'SECTOR 9  03:30  GAP 01:25'], ['{h}', 'Gaps. Right where I ran. Someone keeps opening them.']] }],
    10: [{ kind: 'msg', header: 'BURNER // UNKNOWN', art: 'okafor', lines: [['OKAFOR', 'The drones log things they shouldn\'t.'], ['OKAFOR', 'Journalists. Judges. People with no warrant on them.'], ['OKAFOR', 'Bring me proof and I\'ll listen.']] }],
    11: [{ kind: 'file', header: 'EVIDENCE // FILE 11', lines: [['', 'CRG SURVEILLANCE ORDERS // NO WARRANT'], ['', 'TARGET 0112  JOURNALIST   BILLED: HALCYON'], ['', 'TARGET 0187  JUDGE        BILLED: HALCYON'], ['!', 'AUTHORIZED: I. VARGA'], ['{h}', 'The drones were never just police.']] }],
    12: [{ kind: '3d', set: 'bridge', cam: [[0, 1.9, 7.5], [0, 1.6, 0], [0, 1.8, 5], [0, 1.7, 0.5]], lines: [['', 'Under the bridge. Rain. Okafor, alone.'], ['OKAFOR', 'I\'ve been hunting you so nobody else would find you first.']] },
      { kind: '3d', set: 'bridge', cam: [[-4.4, 2.3, 3.6], [1.4, 1.8, 1], [-3.7, 2.2, 3.0], [1.4, 1.9, 1]], lines: [['OKAFOR', 'I need everything you have. All of it.'], ['{h}', 'You keep missing. I keep running.'], ['OKAFOR', 'Deal.']] },
      { kind: 'card', act: 4 },
      { kind: '3d', set: 'cleaners', cam: [[0, 7, 14], [0, 9, -20], [3, 7.5, 9], [0, 10, -20]], lines: [['', 'Unmarked drones join the patrols. Black and orange.'], ['OKAFOR', 'Those aren\'t mine.']] }],
    13: [{ kind: 'file', header: 'EVIDENCE // FILE 13', lines: [['', 'HALCYON INTERNAL ORDER'], ['!', 'CLEANER UNITS // DEPLOY // NO POLICE OVERSIGHT'], ['{h}', 'They\'re not arresting me anymore.']] }],
    14: [{ kind: 'msg', header: 'INCOMING // ORACLE', art: 'oracle', lines: [['ORACLE', 'ALMOST ALL OF IT, {h}.'], ['ORACLE', 'BRING IT TOGETHER. ONE DRIVE. SAFER THAT WAY.']] }],
    15: [{ kind: 'call', header: 'BURNER // OKAFOR', art: 'okafor', lines: [['OKAFOR', 'I traced your friend ORACLE.'], ['OKAFOR', 'It bounces straight into HALCYON\'s own data centre.']] }],
    16: [{ kind: '3d', set: 'oracle', red: true, cam: [[0, 2.4, 7.5], [0, 2.3, -1], [0, 2.3, 5.2], [0, 2.4, -1]], lines: [['ORACLE', 'THANK YOU FOR COLLECTING IT, {h}.'], ['ORACLE', 'EVERY SURVIVING COPY. ONE DRIVE. ONE WIPE.']] },
      { kind: '3d', set: 'oracle', red: true, cam: [[1.2, 1.6, 3.6], [0, 1.05, 2.2], [0.8, 1.4, 3.1], [0, 1.05, 2.2]], lines: [['', 'The drive light starts blinking. It is being traced.']] },
      { kind: 'card', act: 5 }],
    17: [{ kind: 'msg', header: 'LOCAL // OFFLINE', lines: [['', 'Drive pulled offline. Trace broken. Copy intact.'], ['{h}', 'Every map is hot now. Doesn\'t matter.']] }],
    18: [{ kind: 'file', header: 'EVIDENCE // FILE 18', red: true, lines: [['', 'CRG TARGETING FIRMWARE v1.0'], ['!', 'AUTHOR: {h} (CONTRACTOR)'], ['{h}', 'I wrote this. Years ago. I built the things hunting me.'], ['{h}', 'The ledger wasn\'t luck. They planted it for me.']] }],
    19: [{ kind: 'call', header: 'BURNER // OKAFOR', art: 'okafor', lines: [['{h}', 'Whoever wrote that firmware knows its backdoor.'], ['OKAFOR', 'Then I\'ll get you into the broadcast tower.']] }],
    20: [{ kind: '3d', set: 'tower', cam: [[8, 18, 10], [0, 16.8, 0], [4.5, 17.4, 6], [0, 17, 0]], lines: [['', 'The broadcast tower. {h} jacks into the fleet\'s backdoor.']] },
      { kind: '3d', set: 'tower', green: true, cam: [[16, 12, 24], [0, 12, 0], [11, 13, 17], [0, 13, 0]], lines: [['', 'Every drone in the city turns green.'], ['', 'Every screen shows the evidence. Live.']] },
      { kind: '3d', set: 'studio', cam: [[0, 2.3, 6.5], [0, 2, 0], [0.5, 2.1, 4.4], [0, 2.1, 0]], lines: [['', 'Ilse Varga, taken into custody on her own broadcast feed.'], ['OKAFOR', 'Ilse Varga, you\'re under arrest.']] },
      { kind: '3d', set: 'rooftop', green: true, home: true, empty: true, cam: [[0, 3, 6], [0, 4, -30], [0, 3.3, 3.5], [0, 5, -30]], lines: [['', 'Dawn. The drones drift home, quiet.']] },
      { kind: 'msg', header: 'INCOMING // UNKNOWN', lines: [['???', 'THERE ARE OTHER CITIES.']] }],
  },
};
function cityBeat(n) {
  return [{ kind: 'news', header: `${city(n)} // NIGHT FEED`, headline: `HALCYON CONTRACT // ${city(n)}`, lines: [['', `New city, same drones. Sector ${n}.`], ['{h}', 'Jacking in.']] }];
}

// ---------------------------------------------------------------- 3D: the cast and the sets for cutscenes
// Every set is a small diorama in `scene`, shown alone, rendered at quarter-cell resolution and
// converted into the same block glyphs as everything else.
let RTW = MC * 2;
const RTH = ROWS * 2;
let dioRT, dioBuf;
const SETS = {};
const col3 = c => new THREE.Color(c[0] / 255, c[1] / 255, c[2] / 255);
const stdm = (c, e = null, ei = 0, rough = 0.8) => new THREE.MeshStandardMaterial({ color: col3(c), emissive: e ? col3(e) : new THREE.Color(0), emissiveIntensity: ei, roughness: rough });
const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: col3(c), ...o });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null, rot = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rot) m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
const V2 = pts => pts.map(([x, y]) => new THREE.Vector2(x, y));
const V3 = pts => pts.map(p => new THREE.Vector3(...p));
function canvasTex(w, h, paint) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  paint(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const css = c => `rgb(${c.map(Math.round).join(',')})`;
function radarTex(seed, tint = GREEN, label = null) {
  const rng = mulberry(seed);
  return canvasTex(160, 96, (g, w, h) => {
    g.fillStyle = css(shade(tint, 0.08)); g.fillRect(0, 0, w, h);
    g.strokeStyle = css(shade(tint, 0.5)); g.lineWidth = 2;
    for (let k = 0; k < 6; k++) { g.beginPath(); const y = 8 + rng() * (h - 16); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let k = 0; k < 7; k++) { g.beginPath(); const x = 8 + rng() * (w - 16); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.fillStyle = css(RED);
    for (let k = 0; k < 4; k++) g.fillRect(rng() * w, rng() * h, 6, 6);
    if (label) { g.fillStyle = css(tint); g.font = 'bold 22px monospace'; g.fillText(label, 8, h - 10); }
  });
}
function gradientTex(top, mid, bottom) {
  return canvasTex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, css(top)); gr.addColorStop(0.62, css(mid)); gr.addColorStop(1, css(bottom));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

// ---- the cast. Every character faces +z.
function makeHacker(pose = 'stand') {
  const g = new THREE.Group(), cloth = stdm(shade(FG, 0.32)), dark = stdm(shade(FG, 0.2));
  const hip = 1.0;
  mesh(new THREE.LatheGeometry(V2([[0, 0], [0.42, 0.02], [0.5, 0.5], [0.46, 0.95], [0.3, 1.2], [0, 1.25]]), 18), cloth, 0, hip, 0, g);
  const hood = mesh(new THREE.SphereGeometry(0.36, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.75), cloth, 0, hip + 1.42, -0.05, g, [-0.25, 0, 0]);
  hood.scale.set(1, 1.2, 1.15);
  mesh(new THREE.ConeGeometry(0.17, 0.35, 10), cloth, 0, hip + 1.78, -0.2, g, [-0.6, 0, 0]);
  mesh(new THREE.SphereGeometry(0.27, 14, 10), dark, 0, hip + 1.36, 0.05, g);
  mesh(new THREE.BoxGeometry(0.46, 0.09, 0.1), stdm(GREEN, BGREEN, 3), 0, hip + 1.38, 0.3, g);
  if (pose === 'sit') {
    for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.1, 0.7, 4, 8), cloth, s * 0.45, hip + 0.75, 0.45, g, [-1.1, 0, 0]);
    for (const s of [-1, 1]) { mesh(new THREE.CapsuleGeometry(0.13, 0.6, 4, 8), dark, s * 0.2, hip, 0.4, g, [Math.PI / 2, 0, 0]); mesh(new THREE.CapsuleGeometry(0.12, 0.6, 4, 8), dark, s * 0.2, hip - 0.45, 0.78, g); }
  } else {
    for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.1, 0.75, 4, 8), cloth, s * 0.52, hip + 0.55, 0.02, g, [0, 0, s * 0.12]);
    for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.13, 0.75, 4, 8), dark, s * 0.2, 0.5, 0, g);
  }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(V3([[0, hip + 1.2, -0.3], [0.3, hip + 0.6, -0.5], [0.6, 0.3, -0.4], [1.0, 0.05, -1.0]])), 30, 0.03, 6), stdm(GREEN, GREEN, 2.5), 0, 0, 0, g);
  return g;
}
function makeOkafor() {
  const g = new THREE.Group(), coat = stdm(mixc(BG, ORANGE, 0.28)), dark = stdm(shade(FG, 0.18)), skin = stdm(mixc(shade(FG, 0.45), ORANGE, 0.25));
  for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.12, 0.8, 4, 8), dark, s * 0.18, 0.5, 0, g);
  mesh(new THREE.LatheGeometry(V2([[0, 0.25], [0.56, 0.25], [0.5, 0.8], [0.44, 1.45], [0.52, 1.72], [0.32, 1.88], [0, 1.9]]), 20), coat, 0, 0, 0, g);
  mesh(new THREE.TorusGeometry(0.27, 0.08, 8, 16), coat, 0, 1.86, 0, g, [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.11, 0.8, 4, 8), coat, s * 0.56, 1.25, 0.02, g, [0, 0, s * 0.1]);
  mesh(new THREE.SphereGeometry(0.26, 16, 12), skin, 0, 2.15, 0, g);
  const hair = mesh(new THREE.SphereGeometry(0.27, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), dark, 0, 2.18, -0.02, g);
  hair.scale.set(1, 0.9, 1);
  mesh(new THREE.BoxGeometry(0.13, 0.09, 0.03), stdm(ORANGE, BORANGE, 4), 0.22, 1.55, 0.47, g);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.07, 0.03, 0.02), dark, s * 0.09, 2.18, 0.25, g);
  mesh(new THREE.BoxGeometry(0.2, 0.05, 0.03), dark, 0, 2.03, 0.24, g);
  return g;
}
function makeVarga() {
  const g = new THREE.Group(), suit = stdm(shade(FG, 0.6)), dark = stdm(shade(FG, 0.16)), skin = stdm(mixc(shade(FG, 0.55), RED, 0.12));
  for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.11, 0.85, 4, 8), dark, s * 0.16, 0.5, 0, g);
  mesh(new THREE.LatheGeometry(V2([[0, 0.9], [0.36, 0.9], [0.33, 1.15], [0.3, 1.2], [0, 1.2]]), 16), suit, 0, 0, 0, g);
  mesh(new THREE.BoxGeometry(0.72, 0.7, 0.36), suit, 0, 1.52, 0, g);
  mesh(new THREE.BoxGeometry(1.0, 0.14, 0.4), suit, 0, 1.88, 0, g);
  for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.1, 0.75, 4, 8), suit, s * 0.5, 1.4, 0, g, [0, 0, s * 0.06]);
  mesh(new THREE.BoxGeometry(0.07, 0.42, 0.03), stdm(RED, RED, 2.5), 0, 1.55, 0.19, g);
  mesh(new THREE.SphereGeometry(0.24, 16, 12), skin, 0, 2.17, 0, g);
  const hair = mesh(new THREE.SphereGeometry(0.29, 16, 12, Math.PI * 0.8, Math.PI * 1.4, 0, Math.PI * 0.62), dark, 0, 2.2, -0.04, g);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.07, 0.03, 0.02), dark, s * 0.09, 2.2, 0.23, g);
  hair.scale.set(1.02, 1.05, 1.02);
  return g;
}
function makeOracle() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), basic(shade(GREEN, 0.7), { wireframe: true, transparent: true, opacity: 0.35 }));
  g.add(shell);
  const eyeM = basic(BGREEN), parts = [];
  for (const s of [-1, 1]) parts.push(mesh(new THREE.BoxGeometry(0.34, 0.12, 0.1), eyeM, s * 0.36, 0.2, 0.9, g));
  parts.push(mesh(new THREE.BoxGeometry(0.5, 0.07, 0.1), eyeM, 0, -0.38, 0.88, g));
  const pts = [], rng = mulberry(77);
  for (let k = 0; k < 500; k++) { const a = rng() * Math.PI * 2, b = Math.acos(2 * rng() - 1), r = 1.15 + rng() * 0.9; pts.push(r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const cloud = new THREE.Points(geo, new THREE.PointsMaterial({ color: col3(shade(GREEN, 0.55)), size: 0.025 }));
  g.add(cloud);
  g.userData = { shell, eyeM, cloud, mouth: parts[2] };
  g.userData.setRed = red => {
    const c = red ? RED : GREEN;
    shell.material.color.copy(col3(shade(c, 0.7))); eyeM.color.copy(col3(red ? BRED : BGREEN)); cloud.material.color.copy(col3(shade(c, 0.55)));
    parts[2].scale.x = red ? 1.6 : 1;
  };
  return g;
}
function makeDrone(kind = 'police') {
  const g = new THREE.Group(), six = kind === 'cleaner';
  const body = stdm(six ? shade(FG, 0.12) : shade(FG, 0.35)), arm = stdm(shade(FG, 0.25));
  mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.16, six ? 6 : 8), body, 0, 0, 0, g);
  const rotors = [], n = six ? 6 : 4;
  const lightM = basic(six ? ORANGE : RED);
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2 + Math.PI / n;
    mesh(new THREE.BoxGeometry(0.72, 0.05, 0.08), arm, Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36, g, [0, -a, 0]);
    const rot = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.015, 12), basic(shade(FG, 0.5), { transparent: true, opacity: 0.55 }), Math.cos(a) * 0.72, 0.07, Math.sin(a) * 0.72, g);
    rotors.push(rot);
    mesh(new THREE.SphereGeometry(0.05, 6, 6), lightM, Math.cos(a) * 0.72, -0.04, Math.sin(a) * 0.72, g);
  }
  mesh(new THREE.SphereGeometry(0.11, 8, 8), lightM, 0, -0.1, 0.18, g);
  g.userData = { rotors, lightM, kind };
  g.userData.setColor = c => lightM.color.copy(col3(c));
  return g;
}
function spinRotors(group, t) { group.traverse(o => { if (o.userData?.rotors) o.userData.rotors.forEach((r, k) => { r.rotation.y = t * 40 + k; }); }); }
function makeSkyline(seed, { n = 26, z0 = -14, z1 = -50, x = 40, red = 0.15, lit = GREEN, y0 = 0 } = {}) {
  const g = new THREE.Group(), rng = mulberry(seed), bm = stdm(shade(FG, 0.1));
  const win = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.4, 0.26), new THREE.MeshBasicMaterial(), n * 16);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  let wi = 0;
  for (let k = 0; k < n; k++) {
    const w = 2 + rng() * 4, h = 5 + rng() * 22, d = 2 + rng() * 3, px = -x + rng() * 2 * x, pz = z0 + (z1 - z0) * rng();
    mesh(new THREE.BoxGeometry(w, h, d), bm, px, y0 + h / 2, pz, g);
    for (let q = 0; q < 16; q++) {
      m4.makeTranslation(px - w / 2 + 0.3 + rng() * (w - 0.6), y0 + 1 + rng() * (h - 2), pz + d / 2 + 0.02);
      win.setMatrixAt(wi, m4); win.setColorAt(wi, c.copy(col3(rng() < red ? RED : shade(lit, 0.6)))); wi++;
    }
  }
  win.count = wi;
  g.add(win);
  g.userData.win = win;
  g.userData.recolor = (col, redShare = 0) => { const r2 = mulberry(seed + 1); for (let i = 0; i < wi; i++) win.setColorAt(i, c.copy(col3(r2() < redShare ? RED : shade(col, 0.6)))); win.instanceColor.needsUpdate = true; };
  return g;
}
function makeSky(top, mid, bottom, z = -70) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(320, 130), new THREE.MeshBasicMaterial({ map: gradientTex(top, mid, bottom), fog: false }));
  m.position.set(0, 40, z);
  return m;
}
function makeRain(box, n = 700) {
  const [x0, x1, y0, y1, z0, z1] = box, rng = mulberry(9), p = [];
  for (let k = 0; k < n; k++) p.push(x0 + rng() * (x1 - x0), y0 + rng() * (y1 - y0), z0 + rng() * (z1 - z0));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col3(shade(GREEN, 0.45)), size: 0.03 }));
  pts.userData.fall = dt => { const a = geo.attributes.position; for (let k = 0; k < a.count; k++) { let y = a.getY(k) - dt * 14; if (y < y0) y += y1 - y0; a.setY(k, y); } a.needsUpdate = true; };
  return pts;
}
function makeBeam(color, radius = 1.6) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(radius, 1, 18, 1, true), basic(color, { transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.userData.aim = (from, to) => { m.position.copy(from).lerp(to, 0.5); m.lookAt(to); m.rotateX(-Math.PI / 2); m.scale.set(1, from.distanceTo(to), 1); };
  return m;
}
function newSet(name, build) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const set = { g, update: () => {} };
  build(g, set);
  SETS[name] = set;
}

function buildSets() {
  // -- the apartment (prologue)
  newSet('apartment', (g, set) => {
    const wall = stdm(mixc(BG, GREEN, 0.08)), dark = stdm(shade(FG, 0.14));
    mesh(new THREE.BoxGeometry(14, 0.2, 10), stdm(mixc(BG, GREEN, 0.1)), 0, -0.1, 0, g);
    [[3, -5.5, 2.5], [5.5, -1.25, 2.5], [1.5, 6.25, 2.5]].forEach(([w, x, y]) => mesh(new THREE.BoxGeometry(w, 5, 0.2), wall, x, y, -4, g));
    mesh(new THREE.BoxGeometry(4, 1.5, 0.2), wall, 3.5, 0.75, -4, g);
    mesh(new THREE.BoxGeometry(4, 1, 0.2), wall, 3.5, 4.5, -4, g);
    mesh(new THREE.BoxGeometry(0.2, 5, 10), wall, 7, 2.5, 1, g);
    for (let k = 0; k < 9; k++) mesh(new THREE.BoxGeometry(4, 0.07, 0.12), stdm(shade(FG, 0.3)), 3.5, 1.65 + k * 0.3, -3.85, g, [0.5, 0, 0]);
    mesh(new THREE.BoxGeometry(3.2, 0.12, 1.4), dark, 0, 1.2, -3.2, g);
    mesh(new THREE.BoxGeometry(0.1, 1.2, 1.2), dark, -1.5, 0.6, -3.2, g);
    mesh(new THREE.BoxGeometry(0.1, 1.2, 1.2), dark, 1.5, 0.6, -3.2, g);
    const sTex = canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#0a120c'; c.fillRect(0, 0, w, h); c.fillStyle = '#4cc26a'; const r = mulberry(3); for (let y = 10; y < h; y += 14) for (let x = 8; x < 250; x += 34) if (r() < 0.8) c.fillRect(x, y, 10 + r() * 18, 6); });
    const mon = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: sTex, emissiveIntensity: 1.1 });
    mesh(new THREE.BoxGeometry(1.7, 1.05, 0.08), dark, 0, 2.0, -3.45, g);
    mesh(new THREE.PlaneGeometry(1.55, 0.92), mon, 0, 2.0, -3.4, g);
    mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), dark, 0, 1.45, -3.45, g);
    mesh(new THREE.BoxGeometry(0.9, 0.04, 0.3), stdm(shade(FG, 0.3)), 0, 1.28, -2.8, g);
    mesh(new THREE.BoxGeometry(0.5, 1, 1), dark, 1.0, 0.5, -3.1, g);
    mesh(new THREE.BoxGeometry(0.04, 0.6, 0.04), stdm(GREEN, GREEN, 2), 1.26, 0.6, -2.7, g);
    const screenLight = new THREE.PointLight(0x4cc26a, 5, 6, 2); screenLight.position.set(0, 2, -2.6); g.add(screenLight);
    const fill = new THREE.PointLight(0x82dd97, 3, 9, 2); fill.position.set(-2.5, 4.2, 1.5); g.add(fill);
    const chair = new THREE.Group(); g.add(chair);
    [[0, 0.9, -1.4, 1, 0.12, 0.9], [0, 1.6, -0.95, 1, 1.3, 0.12], [0, 0.45, -1.4, 0.12, 0.9, 0.12]].forEach(([x, y, z, a, b, c]) => mesh(new THREE.BoxGeometry(a, b, c), stdm(shade(FG, 0.15)), x, y, z, chair));
    const sitting = makeHacker('sit'); sitting.position.set(0, 0, -1.5); sitting.rotation.y = Math.PI; g.add(sitting);
    const standing = makeHacker('stand'); standing.position.set(1.2, 0, -0.6); standing.rotation.y = 0.85; g.add(standing);
    g.add(makeSkyline(5, { n: 14, z0: -12, z1: -22, x: 12 }));
    const rain = makeRain([1, 7, 0, 8, -10.5, -4.5], 600); g.add(rain);
    const spot = new THREE.SpotLight(0xf0524a, 0, 40, 0.18, 0.4, 1.2); spot.position.set(8, 9, -16); spot.castShadow = true; g.add(spot); g.add(spot.target);
    const beam = makeBeam(RED); g.add(beam);
    set.update = (t, f, dt) => {
      mon.emissive.setHex(f.red ? 0xf0524a : 0xffffff); mon.emissiveMap = f.red ? null : sTex; mon.needsUpdate = true;
      spot.intensity = f.search ? 900 : 0; beam.visible = !!f.search;
      spot.target.position.set(3.5 + Math.sin(T * 1.3) * 2.5, 1.5, 0);
      beam.userData.aim(spot.position, spot.target.position);
      sitting.visible = chair.visible = !f.stand; standing.visible = !!f.stand;
      rain.userData.fall(dt);
    };
  });

  // -- rooftop at dawn (act 1 break), also the finale's dawn
  newSet('rooftop', (g, set) => {
    g.add(makeSky(shade(BG, 0.9), mixc(BG, ORANGE, 0.14), mixc(BG, ORANGE, 0.32)));
    const sky = makeSkyline(11, { n: 34, z0: -16, z1: -60, x: 50, y0: -6 }); g.add(sky);
    mesh(new THREE.BoxGeometry(24, 0.3, 12), stdm(shade(FG, 0.16)), 0, -0.15, 2, g);
    mesh(new THREE.BoxGeometry(24, 0.6, 0.5), stdm(shade(FG, 0.22)), 0, 0.3, -3.6, g);
    mesh(new THREE.BoxGeometry(1.2, 2.4, 1.2), stdm(shade(FG, 0.14)), -4.5, 1.2, 0, g);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.5), stdm(shade(FG, 0.3)), 5, 1.75, -2, g);
    mesh(new THREE.SphereGeometry(0.08), basic(RED), 5, 3.55, -2, g);
    const h = makeHacker('sit'); h.position.set(0.4, -0.35, -3.6); h.rotation.y = Math.PI; g.add(h);
    mesh(new THREE.BoxGeometry(0.55, 0.34, 0.03), stdm(GREEN, BGREEN, 2.5), 0, 1.35, 0.8, h, [0.35, 0, 0]);
    const sun = new THREE.DirectionalLight(0xffb454, 1.6); sun.position.set(0, 4, -60); g.add(sun);
    const rim = new THREE.PointLight(0xff8a1a, 6, 10, 2); rim.position.set(0.4, 2.5, -5.5); g.add(rim);
    const drones = [], rng = mulberry(21);
    for (let k = 0; k < 10; k++) { const d = makeDrone('police'); d.userData.base = [-22 + rng() * 44, 4 + rng() * 10, -10 - rng() * 26, rng() * 6]; d.scale.setScalar(1.3); g.add(d); drones.push(d); }
    set.update = (t, f) => {
      h.visible = !f.empty;
      for (const d of drones) { const [x, y, z, p] = d.userData.base; d.position.set(x + Math.sin(T * 0.3 + p) * 3, y + Math.sin(T * 1.1 + p) * 0.4 + (f.home ? t * 0.8 : 0), z); d.userData.setColor(f.green ? BGREEN : RED); }
      sky.userData.recolor(f.green ? GREEN : GREEN, f.green ? 0 : 0.15);
      spinRotors(g, T);
    };
  });

  // -- the alley (act 2 break)
  newSet('alley', (g, set) => {
    const wall = stdm(mixc(BG, GREEN, 0.1));
    for (const s of [-1, 1]) {
      mesh(new THREE.BoxGeometry(0.4, 9, 22), wall, s * 2.4, 4.5, -1, g);
      for (let k = 0; k < 8; k++) mesh(new THREE.PlaneGeometry(0.5, 0.35), basic(k % 3 ? shade(GREEN, 0.5) : shade(RED, 0.6)), s * 2.19, 3 + (k % 3) * 1.8, -9 + k * 2.4, g, [0, -s * Math.PI / 2, 0]);
    }
    mesh(new THREE.PlaneGeometry(1.2, 0.5), basic(RED), -2.18, 3.2, -3, g, [0, Math.PI / 2, 0]);
    mesh(new THREE.PlaneGeometry(0.5, 1.4), basic(GREEN), 2.18, 4, 1, g, [0, -Math.PI / 2, 0]);
    mesh(new THREE.BoxGeometry(5, 9, 0.4), wall, 0, 4.5, -10, g);
    mesh(new THREE.BoxGeometry(5, 0.2, 22), stdm(shade(FG, 0.12)), 0, -0.1, -1, g);
    mesh(new THREE.BoxGeometry(1.6, 1.1, 0.9), stdm(shade(FG, 0.22)), -1.4, 0.55, -6, g);
    const h = makeHacker('stand'); h.position.set(0.5, 0, -8); g.add(h);
    const ok = makeOkafor(); g.add(ok);
    const drone = makeDrone('police'); drone.scale.setScalar(1.4); g.add(drone);
    const spot = new THREE.SpotLight(0xf0524a, 0, 30, 0.35, 0.5, 1); spot.castShadow = true; g.add(spot); g.add(spot.target);
    const beam = makeBeam(RED, 1.2); g.add(beam);
    const back = new THREE.PointLight(0xff8a1a, 60, 16, 2); back.position.set(0, 3.5, 9); g.add(back);
    const amb = new THREE.PointLight(0x4cc26a, 4, 10, 2); amb.position.set(0, 6, -5); g.add(amb);
    set.update = (t, f) => {
      const rise = f.act === 'rise' ? Math.min(1, t / 4) : 0;
      drone.position.set(Math.sin(T * 0.7) * 0.4, 5 + rise * 8, -6.5 + rise * 2);
      spot.position.copy(drone.position); spot.target.position.set(0.5, 0, -8);
      spot.intensity = rise > 0.3 ? 0 : 400; beam.visible = rise <= 0.3;
      beam.userData.aim(drone.position, new THREE.Vector3(0.5, 0, -8));
      const walk = f.act === 'okafor' ? Math.min(1, t / 3) : f.act === 'rise' ? 1 : 0;
      ok.visible = f.act !== 'cornered'; ok.position.set(-0.3, 0, 6 - walk * 3.5); ok.rotation.y = Math.PI;
      spinRotors(g, T);
    };
  });

  // -- under the bridge (act 3 break)
  newSet('bridge', (g, set) => {
    const conc = stdm(mixc(BG, GREEN, 0.12));
    mesh(new THREE.BoxGeometry(40, 1, 8), conc, 0, 6.5, -1, g);
    for (const x of [-6, 6]) mesh(new THREE.BoxGeometry(1.2, 7, 1.4), conc, x, 3, -1.5, g);
    for (let k = -3; k <= 3; k++) mesh(new THREE.BoxGeometry(0.3, 0.5, 8), conc, k * 3, 5.8, -1, g);
    mesh(new THREE.BoxGeometry(40, 0.4, 7), stdm(shade(FG, 0.14)), 0, -0.2, 1.5, g);
    mesh(new THREE.PlaneGeometry(80, 30), stdm(shade(FG, 0.06), null, 0, 0.2), 0, -0.4, -16, g, [-Math.PI / 2, 0, 0]);
    const rng = mulberry(31);
    for (let k = 0; k < 40; k++) mesh(new THREE.PlaneGeometry(0.15 + rng() * 0.8, 0.06), basic(rng() < 0.3 ? shade(ORANGE, 0.6) : shade(GREEN, 0.5)), -30 + rng() * 60, -0.38, -4 - rng() * 22, g, [-Math.PI / 2, 0, 0]);
    g.add(makeSkyline(41, { n: 22, z0: -26, z1: -50, x: 45 }));
    const h = makeHacker('stand'); h.position.set(-1.3, 0, 1); h.rotation.y = Math.PI / 2; g.add(h);
    const ok = makeOkafor(); ok.position.set(1.4, 0, 1); ok.rotation.y = -Math.PI / 2; g.add(ok);
    const lamp = new THREE.PointLight(0xff8a1a, 30, 12, 2); lamp.position.set(3, 4, 2.5); g.add(lamp);
    const fill = new THREE.PointLight(0x4cc26a, 10, 12, 2); fill.position.set(-4, 3, 3); g.add(fill);
    const rain = makeRain([-14, 14, 0, 9, -12, -4.6], 350); g.add(rain);
    set.update = (t, f, dt) => rain.userData.fall(dt);
  });

  // -- CRG HQ feed wall
  newSet('hq', (g, set) => {
    mesh(new THREE.BoxGeometry(14, 0.2, 10), stdm(shade(FG, 0.1)), 0, -0.1, 0, g);
    mesh(new THREE.BoxGeometry(14, 6, 0.2), stdm(shade(FG, 0.1)), 0, 3, -4.2, g);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
      const red = (r === 1 && c === 3) || (r === 0 && c === 1);
      mesh(new THREE.PlaneGeometry(1.5, 0.9), new THREE.MeshBasicMaterial({ map: radarTex(r * 6 + c + 1, red ? RED : GREEN, red ? 'TARGET' : null) }), -4.4 + c * 1.76, 1.3 + r * 1.1, -4.05, g);
    }
    mesh(new THREE.BoxGeometry(3, 0.1, 1), stdm(shade(FG, 0.2)), 0, 1.0, -2.6, g);
    const ok = makeOkafor(); ok.position.set(0.3, 0, -1.3); ok.rotation.y = Math.PI + 0.25; g.add(ok);
    const wallGlow = new THREE.PointLight(0x4cc26a, 14, 9, 2); wallGlow.position.set(0, 2.5, -2.5); g.add(wallGlow);
    const key = new THREE.PointLight(0xff8a1a, 6, 8, 2); key.position.set(3, 3.5, 2); g.add(key);
  });

  // -- unmarked drones join the patrols (act 4)
  newSet('cleaners', (g, set) => {
    g.add(makeSky(shade(BG, 0.7), mixc(BG, ORANGE, 0.12), mixc(BG, RED, 0.18)));
    g.add(makeSkyline(51, { n: 40, z0: -10, z1: -60, x: 50, red: 0.3 }));
    const ds = [], rng = mulberry(52);
    for (let k = 0; k < 14; k++) { const d = makeDrone(k < 8 ? 'cleaner' : 'police'); d.userData.base = [-20 + rng() * 40, 6 + rng() * 12, -8 - rng() * 30, rng() * 6]; d.scale.setScalar(k < 8 ? 1.8 : 1.2); g.add(d); ds.push(d); }
    const rim = new THREE.DirectionalLight(0xff8a1a, 1.2); rim.position.set(0, 10, 10); g.add(rim);
    set.update = () => { for (const d of ds) { const [x, y, z, p] = d.userData.base; d.position.set(x + T * (d.userData.kind === 'cleaner' ? 1.6 : 0.6) % 40 - 10, y + Math.sin(T + p) * 0.4, z); } spinRotors(g, T); };
  });

  // -- ORACLE revealed
  newSet('oracle', (g, set) => {
    const o = makeOracle(); o.position.set(0, 2.4, -1); o.scale.setScalar(1.7); g.add(o);
    mesh(new THREE.BoxGeometry(2.4, 0.12, 1.2), stdm(shade(FG, 0.2)), 0, 0.9, 2.2, g);
    mesh(new THREE.BoxGeometry(0.5, 0.12, 0.25), stdm(shade(FG, 0.4)), 0, 1.02, 2.2, g);
    const led = mesh(new THREE.SphereGeometry(0.05, 8, 8), basic(RED), 0.2, 1.1, 2.33, g);
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(V3([[-0.25, 1.02, 2.2], [-0.8, 1.0, 2.6], [-1.6, 0.4, 3.2]])), 20, 0.03, 6), stdm(GREEN, GREEN, 2), 0, 0, 0, g);
    set.update = (t, f) => { o.userData.setRed(!!f.red); o.rotation.y = Math.sin(T * 0.4) * 0.25; o.userData.cloud.rotation.y = T * 0.2; led.visible = !f.red || Math.sin(T * 12) > 0; };
  });

  // -- the broadcast tower (finale)
  newSet('tower', (g, set) => {
    const steel = stdm(shade(FG, 0.35));
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const a = new THREE.Vector3(sx * 3, 0, sz * 3), b = new THREE.Vector3(sx * 0.8, 16, sz * 0.8);
      const m = mesh(new THREE.CylinderGeometry(0.1, 0.18, a.distanceTo(b)), steel, 0, 0, 0, g);
      m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.rotateX(Math.PI / 2);
    }
    for (let y = 2; y < 16; y += 2) { const w = 3 - y / 16 * 2.2; for (const r of [0, Math.PI / 2]) mesh(new THREE.BoxGeometry(w * 2, 0.06, 0.06), steel, 0, y, 0, g, [0, r, 0]).position.set(Math.sin(r) * 0, y, 0); }
    mesh(new THREE.BoxGeometry(3, 0.15, 3), steel, 0, 16, 0, g);
    mesh(new THREE.CylinderGeometry(0.06, 0.1, 8), steel, 0, 20, 0, g);
    const tip = mesh(new THREE.SphereGeometry(0.15), basic(RED), 0, 24, 0, g);
    const h = makeHacker('stand'); h.position.set(0.4, 16.07, 0.6); h.rotation.y = 0.5; g.add(h);
    const city = makeSkyline(61, { n: 60, z0: -40, z1: 30, x: 45, y0: -2 }); g.add(city);
    const ds = [];
    for (let k = 0; k < 9; k++) { const d = makeDrone('police'); d.scale.setScalar(1.3); g.add(d); ds.push(d); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 60, 12, 1, true), basic(GREEN, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = 50; g.add(beam);
    const moon = new THREE.DirectionalLight(0x82dd97, 0.8); moon.position.set(10, 30, 20); g.add(moon);
    const glowP = new THREE.PointLight(0x4cc26a, 7, 10, 2); glowP.position.set(1.5, 18, 2); g.add(glowP);
    set.update = (t, f) => {
      ds.forEach((d, k) => { const a = T * 0.25 + k / ds.length * Math.PI * 2, r = 7 + (k % 3) * 2; d.position.set(Math.cos(a) * r, 13 + (k % 4) * 1.5 + Math.sin(T + k) * 0.3, Math.sin(a) * r); d.userData.setColor(f.green ? BGREEN : RED); });
      tip.material.color.copy(col3(f.green ? BGREEN : RED));
      beam.visible = !!f.green;
      city.userData.recolor(f.green ? BGREEN : GREEN, f.green ? 0 : 0.15);
      spinRotors(g, T);
    };
  });

  // -- the arrest on live TV
  newSet('studio', (g, set) => {
    mesh(new THREE.BoxGeometry(14, 0.2, 10), stdm(shade(FG, 0.12)), 0, -0.1, 0, g);
    const scr = canvasTex(512, 288, (c, w, h) => { c.fillStyle = css(shade(RED, 0.25)); c.fillRect(0, 0, w, h); c.fillStyle = css(BRED); c.font = 'bold 64px monospace'; c.fillText('LIVE', 30, 90); c.font = 'bold 40px monospace'; c.fillText('EVIDENCE // HALCYON', 30, 170); c.fillRect(30, 200, 440, 10); c.fillRect(30, 225, 300, 10); });
    mesh(new THREE.PlaneGeometry(8, 4.5), new THREE.MeshBasicMaterial({ map: scr }), 0, 3, -3, g);
    mesh(new THREE.BoxGeometry(1.2, 1.2, 0.6), stdm(shade(FG, 0.3)), 0, 0.6, 0.9, g);
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4), stdm(shade(FG, 0.4)), 0, 1.4, 0.9, g);
    const v = makeVarga(); v.position.set(0, 0, 0.2); g.add(v);
    const ok = makeOkafor(); ok.position.set(1.5, 0, 0.6); ok.rotation.y = -0.9; g.add(ok);
    const key = new THREE.PointLight(0xdfe4e6, 14, 12, 2); key.position.set(0, 4, 5); g.add(key);
    const red = new THREE.PointLight(0xf0524a, 18, 8, 2); red.position.set(0, 3, -2); g.add(red);
  });

  // -- character busts for message, call and news frames (character on the left third)
  newSet('bust', (g, set) => {
    const grid = canvasTex(512, 256, (c, w, h) => { c.fillStyle = css(BG); c.fillRect(0, 0, w, h); c.strokeStyle = css(shade(GREEN, 0.25)); for (let x = 0; x < w; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
    mesh(new THREE.PlaneGeometry(16, 8), new THREE.MeshBasicMaterial({ map: grid }), 0, 2, -3, g);
    const cast = { okafor: makeOkafor(), varga: makeVarga(), sketch: makeHacker('stand'), oracle: makeOracle() };
    cast.oracle.position.y = 1.95; cast.oracle.scale.setScalar(0.85);
    for (const [k, m] of Object.entries(cast)) { if (k !== 'oracle') m.rotation.y = 0.35; m.position.x = -1.45; g.add(m); }
    const key = new THREE.PointLight(0xdfe4e6, 8, 8, 2); key.position.set(0.5, 3, 3); g.add(key);
    const rim = new THREE.PointLight(0x4cc26a, 18, 6, 2); rim.position.set(-2.8, 3, -1.2); g.add(rim);
    set.update = (t, f) => {
      const who = f.art.startsWith('oracle') ? 'oracle' : f.art;
      for (const [k, m] of Object.entries(cast)) m.visible = k === who;
      cast.oracle.userData.setRed(f.art === 'oracle-red' || !!f.red);
      cast.oracle.rotation.y = Math.sin(T * 0.5) * 0.3;
      rim.color.copy(col3(who === 'okafor' ? ORANGE : who === 'varga' || f.red ? RED : GREEN));
    };
  });

  dioRT = new THREE.WebGLRenderTarget(RTW, RTH);
  dioBuf = new Uint8Array(RTW * RTH * 4);
}
const BUST_CAM = [[0, 1.85, 3.9], [0, 1.7, 0], [0, 1.82, 3.5], [0, 1.7, 0]];
let _lastDio = 0;
function renderDiorama(f, t) { full(() => renderDioramaFull(f, t)); }
function renderDioramaFull(f, t) {
  if (RTW !== SC * 2) { RTW = SC * 2; dioRT.setSize(RTW, RTH); dioBuf = new Uint8Array(RTW * RTH * 4); }
  const set = SETS[f.set ?? 'apartment'];
  const dt = Math.min(0.1, Math.max(0, T - _lastDio)); _lastDio = T;
  for (const s of Object.values(SETS)) s.g.visible = s === set;
  set.update(t, f, dt);
  const [a, b, c, d] = f.cam ?? BUST_CAM, k = 1 - Math.pow(1 - Math.min(1, t / 6), 3);
  camera.position.set(...a.map((v, i) => v + (c[i] - v) * k));
  camera.lookAt(...b.map((v, i) => v + (d[i] - v) * k));
  camera.fov = f.fov ?? 50; camera.near = 0.1; camera.far = 400; camera.aspect = COLS / (2 * ROWS); camera.updateProjectionMatrix();
  renderer.setRenderTarget(dioRT);
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(dioRT, 0, 0, RTW, RTH, dioBuf);
  renderer.setRenderTarget(null);
  set.g.visible = false;
  const toS = v => 255 * Math.pow(v / 255, 1 / 2.2);
  const smp = [0, 0, 0, 0], col = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const tick = Math.floor(T * 3);
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    let bits = 0, n = 0; const f2 = [0, 0, 0];
    for (let q = 0; q < 4; q++) {
      const y = r * 2 + (q >> 1), x = cc * 2 + (q & 1), j = ((RTH - 1 - y) * RTW + x) * 4;
      const cq = col[q]; cq[0] = toS(dioBuf[j]); cq[1] = toS(dioBuf[j + 1]); cq[2] = toS(dioBuf[j + 2]);
      smp[q] = cq[0] * 0.3 + cq[1] * 0.55 + cq[2] * 0.15;
      if (smp[q] > 62) { bits |= [8, 4, 2, 1][q]; n++; f2[0] += cq[0]; f2[1] += cq[1]; f2[2] += cq[2]; }
    }
    for (const [y, qa, qb] of [[r * 2, 0, 1], [r * 2 + 1, 2, 3]]) {
      const A = col[qa], B = col[qb];
      pixSet(y, cc, [Math.max(BG[0] * 0.8, (A[0] + B[0]) * 0.3), Math.max(BG[1] * 0.8, (A[1] + B[1]) * 0.3), Math.max(BG[2] * 0.8, (A[2] + B[2]) * 0.3)]);
    }
    if (bits) {
      const fc = [Math.min(255, f2[0] / n * 1.15), Math.min(255, f2[1] / n * 1.15), Math.min(255, f2[2] / n * 1.15)];
      const h = (((r * 73856093) ^ (cc * 19349663) ^ (tick * 83492791)) >>> 0) % 1000 / 1000;
      if (bits === 15 && h < 0.07) put(r, cc, DATA[(r * 31 + cc * 17 + tick) % DATA.length], fc, 0.45);
      else putg(r, cc, bits, fc, n * 0.2);
    }
  }
}

// ---------------------------------------------------------------- music: procedural synthwave with arcade blips
// A minor, 100 BPM, Am-F-C-G. Layers follow the game: hidden = muffled pads and bass;
// spotted = filter opens and the arpeggio comes in; lockdown = double-time drums and a detuned
// alarm lead; during an EMP everything slows and drops in pitch. N toggles the music.
const MUSIC = (() => {
  let ctx = null, master, padF, bassF, arpBus, verbIn, duck, dly, nextT = 0, step = 0;
  let on = saved.get('music', true), mode = 'title', slow = 0;
  const VOL = 1.5;                                              // the voices are quiet: this brings the mix up to about the sound effects
  let spb = 60 / 100 / 4;                                    // one 16th note at the current tempo
  const BPM = { title: 128, cut: 92, hidden: 136, spotted: 146, lockdown: 152 };
  const CALM = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];       // Am F C G
  const CHASE = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]];      // Am F Dm E: the E pulls back to Am
  const LEVELS = {
    title: { pad: 0.8, bass: 0.9, arp: 0.6, drums: 0.75, chip: 0, alarm: 0, cut: 1400, chase: 1 },
    cut: { pad: 0.8, bass: 0.35, arp: 0, drums: 0, chip: 0, alarm: 0, cut: 650 },
    hidden: { pad: 0.6, bass: 1, arp: 0.45, drums: 0.9, chip: 0, alarm: 0, cut: 900, chase: 1 },
    spotted: { pad: 0.8, bass: 1.05, arp: 1, drums: 1, chip: 0.4, alarm: 0, cut: 2600, chase: 2 },
    lockdown: { pad: 0.9, bass: 1.1, arp: 1, drums: 1.1, chip: 0, alarm: 1, cut: 4200, chase: 3 },
  };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    ctx = _audio;
    master = ctx.createGain(); master.gain.value = 0;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -18; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.005; lim.release.value = 0.2;
    master.connect(lim).connect(ctx.destination);
    const verb = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = 0.32;
    verb.connect(vg).connect(master);
    verbIn = verb;
    padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 800; padF.Q.value = 3;
    duck = ctx.createGain(); duck.connect(master);
    padF.connect(duck); padF.connect(verbIn);
    bassF = ctx.createBiquadFilter(); bassF.type = 'lowpass'; bassF.frequency.value = 500; bassF.Q.value = 6; bassF.connect(duck);
    arpBus = ctx.createGain(); arpBus.connect(master);
    const delay = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
    dly = delay; delay.delayTime.value = spb * 3; fb.gain.value = 0.38; wet.gain.value = 0.45;
    arpBus.connect(delay); delay.connect(fb).connect(delay); delay.connect(wet).connect(master); wet.connect(verbIn);
  }
  function voice(type, freq, t, dur, vol, dest, { attack = 0.005, detune = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune - slow * 500;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noiseHit(t, dur, vol, type, freq, dest) {
    const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest); s.start(t);
  }
  function kick(t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.16);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.26);
  }
  function pump(t, depth) {                                   // pads and bass duck under the kick
    duck.gain.setValueAtTime(1 - depth, t); duck.gain.linearRampToValueAtTime(1, t + spb * 3);
  }
  function pluck(freq, t, dur, vol, bright) {                 // plucked saw bass with a closing filter
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = freq; o2.frequency.value = freq / 2;
    o.detune.value = o2.detune.value = -slow * 500;
    f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(160, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const og = ctx.createGain(); og.gain.value = 0.5; o2.connect(og).connect(f);
    o.connect(f).connect(g).connect(duck); o.start(t); o2.start(t); o.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
  }
  function riser(t, dur, vol) {
    const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const sN = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    sN.buffer = b; f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.95); g.gain.linearRampToValueAtTime(0, t + dur);
    sN.connect(f).connect(g).connect(master); sN.connect(f).connect(verbIn); sN.start(t);
  }
  function crash(t, vol) { noiseHit(t, 1.4, vol, 'highpass', 5200, master); noiseHit(t, 1.8, vol * 0.6, 'highpass', 4000, verbIn); }
  // the chase is a song, not a loop: five 8-bar sections, each with its own chords, bass, arpeggio and melody
  const PROGS = [
    [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]],   // Am F Dm E
    [[53, 57, 60], [55, 59, 62], [52, 55, 59], [57, 60, 64]],   // F G Em Am
    [[50, 53, 57], [57, 60, 64], [58, 62, 65], [52, 56, 59]],   // Dm Am Bb E
  ];
  const N_ = null;
  const BASSES = [
    [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 7],        // rolling
    [0, N_, 12, 0, N_, 0, 12, N_, 0, N_, 12, 0, 7, N_, 12, 10],  // gallop
    [0, 0, 0, 0, 12, 12, 0, 0, 0, 0, 0, 0, 12, 12, 7, 5],        // stomp
    [0, N_, N_, N_, N_, N_, N_, N_, 7, N_, N_, N_, N_, N_, N_, N_], // breakdown: long notes
  ];
  const ARPS = [[0, 2, 1, 2, 3, 2, 1, 2], [0, 1, 2, 3, 2, 1, 2, 1], [3, 2, 1, 0, 1, 2, 0, 2], [0, -1, 2, -1, 1, -1, 3, -1]];
  // melody: scale steps over each chord (index into chord tones, 3 = octave), -1 rests
  const MELODY = [[0, -1, 1, -1, 2, -1, 1, 0], [2, -1, 3, 2, 1, -1, 0, -1], [3, -1, 2, -1, 1, 2, 1, -1], [1, 2, 3, -1, 2, -1, 0, -1]];
  const SECTIONS = [
    { prog: 0, bass: 0, arp: 0 },
    { prog: 0, bass: 1, arp: 1, mel: 0 },
    { prog: 1, bass: 2, arp: 2, mel: 1 },
    { prog: 1, bass: 3, arp: 3, brk: true },
    { prog: 2, bass: 1, arp: 1, mel: 2, drop: true },
  ];
  const FILLS = [
    [1, 0, 1, 0], [2, 2, 2, 2], [1, 2, 1, 2], [2, 0, 2, 2], [1, 1, 2, 2],   // per 16th of the last beat: 1 kick, 2 snare
  ];
  let lastMode = 'title';
  function play(st, t) {
    const L = LEVELS[mode];
    if (!L.chase) { lastMode = mode; return playCalm(st, t, L); }
    const bar = Math.floor(st / 16), s = st % 16, phrase = Math.floor(bar / 8), pb = bar % 8;
    const sec = SECTIONS[phrase % SECTIONS.length], chord = PROGS[sec.prog][bar % 4], root = chord[0], dur = spb * (1 + slow * 0.35);
    // getting spotted or locked down hits at once
    if (mode !== lastMode && LEVELS[lastMode].chase && L.chase > LEVELS[lastMode].chase) { crash(t, 0.22); for (const m of chord) voice('sawtooth', hz(m + 12), t, dur * 6, 0.05, master, { detune: 9 }); }
    lastMode = mode;
    const brk = sec.brk && pb < 6, build = sec.brk && pb >= 6;
    if (s === 0 && pb === 0 && (sec.drop || phrase % SECTIONS.length === 0)) crash(t, 0.18 * L.drums);
    // pads
    if (s === 0 && L.pad) for (const m of [...chord, root - 12]) for (const dt of [-11, 11]) voice('sawtooth', hz(m), t, dur * 16, (brk ? 0.06 : 0.045) * L.pad, padF, { attack: brk ? 0.6 : 0.08, detune: dt });
    // drums
    const fill = bar % 4 === 3 && s >= 12 && !brk ? FILLS[(phrase + bar) % FILLS.length][s - 12] : 0;
    if (!brk) {
      if (s % 4 === 0 && !fill) { kick(t, 0.62 * L.drums); pump(t, 0.6); }
      if ((s === 4 || s === 12) && !fill) { noiseHit(t, 0.12, 0.24 * L.drums, 'bandpass', 1500, master); noiseHit(t, 0.2, 0.16 * L.drums, 'bandpass', 1500, verbIn); }
      if (fill === 1) { kick(t, 0.5 * L.drums); pump(t, 0.4); }
      if (fill === 2) noiseHit(t, 0.08, 0.2 * L.drums, 'bandpass', 1900 + (s - 12) * 200, master);
      if (L.chase >= 2 || s % 2 === 0) noiseHit(t, 0.025, (s % 4 === 2 ? 0.09 : 0.045) * L.drums, 'highpass', 8000, master);
      if (s % 4 === 2 && (L.chase >= 2 || sec.drop)) noiseHit(t, 0.12, 0.05 * L.drums, 'highpass', 6500, master);
    } else if (s % 8 === 4) noiseHit(t, 0.025, 0.04 * L.drums, 'highpass', 9000, master);
    // build: snare roll that speeds up, and a riser
    if (build) {
      if (pb === 6 && s === 0) riser(t, spb * 32, 0.2);
      const every = pb === 6 ? 4 : s < 8 ? 2 : 1;
      if (s % every === 0) noiseHit(t, 0.06, (0.06 + (pb - 6) * 0.06 + s * 0.006) * L.drums, 'bandpass', 2000 + s * 60, master);
    }
    if (L.chase === 3 && bar % 4 === 3 && s >= 12 && !brk) noiseHit(t, 0.06, (0.1 + (s - 12) * 0.05) * L.drums, 'bandpass', 2200, master);
    // bass
    const bp = BASSES[sec.bass][s];
    if (bp !== null) pluck(hz(root - 24 + bp), t, brk ? dur * 7 : dur * 0.95, (brk ? 0.28 : 0.34) * L.bass, brk ? 900 : s % 4 === 0 ? 2600 : 1500);
    // arpeggio: eighths when hidden, sixteenths an octave up once spotted; sparse in the breakdown
    const fast = L.chase >= 2 && !brk;
    if (L.arp && (fast || s % 2 === 0)) {
      const k = ARPS[sec.arp][(fast ? s : s / 2) % 8];
      if (k >= 0) voice('square', hz(chord[k % 3] + (k === 3 ? 12 : 0) + (fast ? 24 : 12)), t, dur * (brk ? 1.6 : 0.8), (brk ? 0.05 : 0.045) * L.arp, arpBus);
    }
    // melody in the sections that have one; lockdown always plays it, harder
    const melIdx = sec.mel ?? (L.chase === 3 && !brk ? (phrase % 4) : null);
    if (melIdx !== null && s % 2 === 0) {
      const n = MELODY[(melIdx + bar) % MELODY.length][s / 2];
      if (n >= 0) {
        const m = chord[n % 3] + 12 + (n === 3 ? 12 : 0);
        if (L.chase === 3) for (const dt of [-14, 14]) voice('sawtooth', hz(m), t, dur * 1.8, 0.035, padF, { detune: dt });
        else voice('triangle', hz(m + 12), t, dur * 1.9, 0.07, arpBus);
      }
    }
    if (L.chip && bar % 2 === 1 && s >= 12 && !brk) voice('square', hz(chord[(s - 12) % 3] + 36), t, dur * 0.5, 0.03 * L.chip, master);
    // lockdown siren
    if (L.alarm && (s === 0 || s === 8) && !brk) for (const dt of [-25, 25]) voice('sawtooth', hz(s === 0 ? 81 : 79), t, dur * 7.5, 0.022, master, { attack: 0.02, detune: dt });
  }
  function playCalm(st, t, L) {
    const bar = Math.floor(st / 16), s = st % 16, chord = CALM[bar % 4], root = chord[0];
    const dur = spb * (1 + slow * 0.35);
    if (s === 0 && L.pad) for (const m of [...chord, root - 12]) for (const dt of [-9, 9]) voice('sawtooth', hz(m), t, dur * 16, 0.05 * L.pad, padF, { attack: 0.35, detune: dt });
    if (s % 2 === 0 && L.bass) voice('sawtooth', hz(root - 24 + (s % 8 === 6 ? 12 : 0)), t, dur * 1.7, 0.22 * L.bass, bassF);
    if (L.arp) { const k = [0, 1, 2, 3, 2, 1, 0, 2][s % 8], m = chord[k % 3] + (k === 3 ? 12 : 0) + 12; voice('square', hz(m), t, dur * 0.9, 0.05 * L.arp, arpBus); }
    if (L.drums) {
      if (s === 0 || s === 8 || (s === 10 && bar % 2)) kick(t, 0.55 * L.drums);
      if (s === 4 || s === 12) { noiseHit(t, 0.16, 0.22 * L.drums, 'bandpass', 1700, master); noiseHit(t, 0.16, 0.18 * L.drums, 'bandpass', 1700, verbIn); }
      if (s % 2 === 0) noiseHit(t, 0.03, (s % 4 === 2 ? 0.08 : 0.05) * L.drums, 'highpass', 7500, master);
    }
    if (L.chip && bar % 2 === 1 && s >= 12) voice('square', hz(chord[(s - 12) % 3] + 24), t, dur * 0.6, 0.035 * L.chip, master);
  }
  function tick() {
    if (!_audio || _audio.state !== 'running') return;
    if (!ctx) { init(); nextT = ctx.currentTime + 0.1; }
    // what the game is doing now
    if (state === 'playing') {
      if (G.phase === 'cut') mode = 'cut';
      else if (G.lockdown) mode = 'lockdown';
      else if (G.seen || G.trace > 35) mode = 'spotted';
      else mode = 'hidden';
    } else if (state !== 'paused') mode = 'title';
    slow = state === 'playing' && G.empUntil > G.time ? 1 : 0;
    spb = 60 / BPM[mode] / 4;
    if (dly) dly.delayTime.setTargetAtTime(spb * 3, ctx.currentTime, 0.1);
    const audible = on && !_muted && state !== 'paused';
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(audible ? VOL : 0, now, 0.15);
    padF.frequency.setTargetAtTime(LEVELS[mode].cut * (slow ? 0.5 : 1), now, 0.4);
    bassF.frequency.setTargetAtTime(mode === 'cut' ? 300 : 520, now, 0.3);
    if (nextT < now - 0.3) nextT = now + 0.05;
    while (nextT < now + 0.15) {
      if (audible) play(step, nextT);
      nextT += spb * (slow ? 1.35 : 1);
      step++;
    }
  }
  function toggle() { on = !on; persist('music', on); }
  return { tick, toggle, get on() { return on; } };
})();

// ---------------------------------------------------------------- drawing: the world
function drawWorld(W, opts = {}) {
  const M = W.M;
  if (SC > MC) full(drawSideCity);
  for (let y = 0; y < ROWS * 2; y++) S.pix.set(M.pix.subarray(y * MC * 3, (y + 1) * MC * 3), (y * MAXC + DX) * 3);
  // radar sweep
  const sw = (T * 1.6) % (Math.PI * 2);
  for (let i = 0; i < NC; i++) {
    let d = sw - ANG[i]; d -= Math.floor(d / (Math.PI * 2)) * Math.PI * 2;
    if (d < 1.0) { const r = (i / MC) | 0, c = i - r * MC; cellMix(r, c, GREEN, (1 - d) * (d < 0.03 ? 0.16 : 0.06)); }
  }
  if (W.lastSweep !== undefined && sw < W.lastSweep && !W.demo && opts.ping) sound(1760, 0.25, 'sine', 1720, 0.02);
  W.lastSweep = sw;
  // cones
  for (let i = 0; i < NC; i++) {
    if (W.coneR[i]) { const r = (i / MC) | 0, c = i - r * MC; for (const y of [r * 2, r * 2 + 1]) { const j = (y * MAXC + c + DX) * 3; S.pix[j] = S.pix[j] * 0.45 + RED[0] * 0.42; S.pix[j + 1] = S.pix[j + 1] * 0.45 + RED[1] * 0.42; S.pix[j + 2] = S.pix[j + 2] * 0.45 + RED[2] * 0.42; } }
    else if (W.coneO[i]) { const r = (i / MC) | 0, c = i - r * MC; for (const y of [r * 2, r * 2 + 1]) { const j = (y * MAXC + c + DX) * 3; S.pix[j] = S.pix[j] * 0.45 + ORANGE[0] * 0.4; S.pix[j + 1] = S.pix[j + 1] * 0.45 + ORANGE[1] * 0.4; S.pix[j + 2] = S.pix[j + 2] * 0.45 + ORANGE[2] * 0.4; } }
  }
  // trail (what the HOUND follows)
  if (!W.demo) for (let i = 0; i < NC; i++) {
    const age = G.time - W.trail[i];
    if (age < 6) { const r = (i / MC) | 0; put(r, i - r * MC, '·', shade(GREEN, 0.45 * (1 - age / 6)), 0.05); }
  }
  // neon signs
  for (const s of M.neon) if (Math.sin(T * 2 + s.ph) > -0.7) put(s.r, s.c, s.ch, shade(s.col, 0.4), 0.15);
  // shards
  for (const i of M.shards) if (!W.taken[i]) {
    const r = (i / MC) | 0, c = i - r * MC, tw = ((i * 2654435761 + Math.floor(T * 2)) >>> 0) % 100 < 3;
    put(r, c, M.shardCh.get(i), tw ? BGREEN : shade(GREEN, 0.75), tw ? 0.4 : 0.15);
  }
  // dock
  tag(M.dock.r0, M.dock.c0 + Math.max(0, Math.floor((M.dock.c1 - M.dock.c0 - 6) / 2)), 'DOCK', RED);
  // EMP nodes
  for (const i of W.emps) {
    const r = (i / MC) | 0, c = i - r * MC, on = Math.sin(T * 6) > 0;
    put(r, c, '●', on ? BGREEN : GREEN, on ? 0.9 : 0.5);
    tag(r - 1, c - 2, 'EMP', on ? GREEN : shade(GREEN, 0.7));
  }
  // evidence
  if (!W.evidence && !W.demo) {
    const i = M.evidence, r = (i / MC) | 0, c = i - r * MC, k = 0.5 + 0.5 * Math.sin(T * 5);
    put(r, c, '█', mixc(ORANGE, BORANGE, k), 0.7 + 0.3 * k);
    tag(r - 1, c - 5, 'EVIDENCE', ORANGE);
  }
  // uplink
  if (W.uplink >= 0) {
    const r = (W.uplink / MC) | 0, c = W.uplink % MC, rad = (T * 10) % 8;
    for (let y = -5; y <= 5; y++) for (let x = -10; x <= 10; x++) { const d = Math.hypot(x, y * 2); if (Math.abs(d - rad) < 0.7) cellMix(r + y, c + x, BORANGE, 0.35 * (1 - rad / 8)); }
    put(r, c, '▲', BORANGE, 1);
    tag(r - 2, c - 4, 'UPLINK', ORANGE);
  }
  // EMP blast ring
  if (W.blast) {
    const R0 = W.blast.t * 34;
    for (let y = -14; y <= 14; y++) for (let x = -30; x <= 30; x++) {
      const d = Math.hypot(x, y * 2); if (Math.abs(d - R0) < 1.2) { const r = Math.round(W.blast.y) + y, c = Math.round(W.blast.x) + x; cellMix(r, c, BGREEN, 0.5); if (Math.random() < 0.15) put(r, c, rndChar(), BGREEN, 0.4); }
    }
  }
  // drones
  for (const d of W.drones) {
    if (d.state === 'wait' || d.state === 'reboot') continue;
    const r = Math.round(posY(d)), c = Math.round(posX(d));
    let col = d.type === 'CLEANER' ? BORANGE : BRED, label = `${d.T.code}-${pad2(d.id)}`;
    if (d.type === 'SPOTTER') { col = d.blind > 0 ? shade(RED, 0.4) : mixc(RED, FG, 0.2); put(r, c, '◇', col, 0.8); text(r - 1, c + 1, label, shade(RED, 0.7), null, 0.1); continue; }
    if (d.state === 'stalled') { col = Math.sin(T * 14) > 0 ? BGREEN : GREEN; label = 'HIJACKED'; }
    put(r, c, '◆', col, 1.0);
    text(r - 1, c + 1, label, d.state === 'stalled' ? GREEN : d.type === 'CLEANER' ? ORANGE : shade(RED, 0.85), null, 0.1);
  }
}
// the city carries on past the map on wide screens: dim blocks fading toward the screen edges
let sideCity = null, sideFor = 0;
function drawSideCity() {
  if (!sideCity || sideFor !== SC) {
    sideFor = SC; sideCity = new Float32Array(MAXC * ROWS * 2 * 3);
    const span = Math.max(1, LX), street = shade(BG, 0.72);
    for (let y = 0; y < ROWS * 2; y++) for (let x = 0; x < SC; x++) {
      if (x >= LX && x < LX + MC) continue;
      const r = y >> 1, mx = x - LX, d = mx < 0 ? -mx : mx - MC + 1, fade = clamp(1 - d / (span + 4), 0, 1);
      const br = Math.floor((r - 3) / 6), bc = Math.floor((mx + 1600) / 13);
      const isStreet = r < 3 || r > 41 || (r - 3) % 6 === 0 || (mx + 1600) % 13 === 0;
      const h = (((br * 73856093) ^ (bc * 19349663)) >>> 0) % 1000 / 1000;
      const col = isStreet ? street : mixc(BG, GREEN, (0.04 + h * 0.06) * fade);
      const lit = !isStreet && ((x * 7 + y * 13 + bc) % 23 === 0) && h > 0.4;
      const c = lit ? mixc(BG, h > 0.85 ? RED : GREEN, 0.18 * fade) : col, j = (y * MAXC + x) * 3;
      sideCity[j] = c[0]; sideCity[j + 1] = c[1]; sideCity[j + 2] = c[2];
    }
  }
  for (let y = 0; y < ROWS * 2; y++) {
    S.pix.set(sideCity.subarray(y * MAXC * 3, (y * MAXC + LX) * 3), y * MAXC * 3);
    S.pix.set(sideCity.subarray((y * MAXC + LX + MC) * 3, (y * MAXC + SC) * 3), (y * MAXC + LX + MC) * 3);
  }
}
function drawRunner() {
  const R = G.runner, r = Math.round(posY(R)), c = Math.round(posX(R));
  const blink = G.invuln > 0 && Math.sin(G.time * 30) < 0;
  if (G.phase === 'caught') {
    const k = 1 - G.phaseT / 1.6;
    for (let y = -3; y <= 3; y++) for (let x = -6; x <= 6; x++) if (Math.random() < 0.35 * (1 - k)) put(r + y, c + x, rndChar(), RED, 0.5);
    tag(r - 2, c - 6, 'SIGNAL LOST', RED);
    return;
  }
  if (G.phase === 'extract') {
    const k = 1 - G.phaseT / 2.4;
    for (let y = MAP_R0; y <= r; y++) put(y, c, Math.random() < 0.3 ? rndChar() : '█', BGREEN, 0.9 * (1 - k * 0.5));
  }
  if (!blink) put(r, c, '█', BGREEN, 1.0);
  const col = G.lockdown ? RED : G.seen ? ORANGE : GREEN, label = G.lockdown ? 'LOCKDOWN' : G.seen ? 'SPOTTED' : handle;
  const tr = r - 2 < 3 ? r + 2 : r - 2, tc = clamp(c - Math.ceil((label.length + 2) / 2), 1, COLS - label.length - 3);
  tag(tr, tc, label, col);
}
function drawHUD(W) { full(() => drawHUDFull(W)); }
function drawHUDFull(W) {
  ticks(shade(GREEN, 0.7));
  const story = G.mode === 'story';
  tag(1, 4, story ? `MAP ${pad2(W.n)} // ACT ${actOf(W.n)} ${ACT_NAMES[actOf(W.n) - 1]}` : `SECTOR ${W.n} // ${city(W.n)}`, RED);
  const right = `SCORE ${String(Math.floor(score)).padStart(7, '0')}   GHOST x${ghost()}   JACK-IN `;
  const rc = COLS - right.length - 5 * 2 - 5;
  text(1, rc, right, GREEN);
  for (let k = 0; k < 5; k++) put(1, rc + right.length + k * 2, k < G.jack ? '█' : '·', k < G.jack ? BGREEN : MUTED, k < G.jack ? 0.6 : 0.1);
  const clock = FIXED_SEED ? '03:07:42' : new Date().toTimeString().slice(0, 8);
  text(ROWS - 2, 4, `${handle}@hex7`, shade(GREEN, 0.8));
  text(ROWS - 2, 4 + handle.length + 6, `// ${clock}`, DIM);
  const tc = Math.floor(COLS / 2) - 22, tcol = G.lockdown ? (Math.sin(T * 12) > 0 ? BRED : RED) : G.trace > 60 ? ORANGE : GREEN;
  text(ROWS - 2, tc, 'TRACE', tcol);
  bar(ROWS - 2, tc + 6, 30, G.trace / 100, tcol);
  text(ROWS - 2, tc + 37, `${String(Math.floor(G.trace)).padStart(3)}%`, tcol);
  if (G.lockdown) tag(ROWS - 2, tc + 43, 'LOCKDOWN', Math.sin(T * 12) > 0 ? RED : BRED);
  const got = W.shardsTotal - W.shardsLeft, need = Math.ceil(W.shardsTotal * 0.8);
  const st = `SHARDS ${got}/${W.shardsTotal}  EVIDENCE ${W.evidence ? 'YES' : '---'}  UPLINK ${W.uplink >= 0 ? 'OPEN' : Math.min(100, Math.floor(got / need * 100)) + '%'}`;
  text(ROWS - 2, COLS - st.length - 4, st, W.uplink >= 0 ? BORANGE : GREEN);
  if (W.evidence) text(ROWS - 2, COLS - st.length - 4 + st.indexOf('EVIDENCE') + 9, 'YES', BORANGE, null, 0.4);
  if (G.hint) { const m = G.hint.msg; tag(ROWS - 4, Math.floor((COLS - m.length - 2) / 2), m, Math.sin(T * 4) > -0.6 ? ORANGE : BORANGE); }
  for (const p of W.pops) text(p.r - Math.floor((1.2 - p.t) * 3), p.c + LX, p.msg, p.col, null, 0.5);
}
function drawGame() {
  if (G.phase === 'cut') return G.cut ? drawCut() : backdropRain(GREEN, 0.2);
  const W = G.world;
  if (!W) return;
  drawWorld(W, { ping: state === 'playing' });
  drawRunner();
  drawHUD(W);
  if (G.phase === 'intro') {
    const msg = G.mode === 'story' ? `MAP ${pad2(W.n)} // JACK IN` : `SECTOR ${W.n} // ${city(W.n)}`;
    if (Math.sin(T * 10) > -0.5) bigCenter(msg, 18, 1, GREEN, 0.05, BGREEN);
  }
  if (G.phase === 'caught') full(() => { const k = G.phaseT / 1.6; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (Math.random() < 0.02 * k) cellMix(r, c, RED, 0.5); });
}

// ---------------------------------------------------------------- drawing: cutscenes
function backdropRain(col = GREEN, k = 0.25) { full(() => rainFull(col, k)); }
function rainFull(col, k) {
  for (let c = 1; c < COLS; c += 3) {
    const sp = 6 + (c * 7) % 11, head = ((T * sp + c * 13) % (ROWS + 20)) - 10;
    for (let t = 0; t < 10; t++) { const r = Math.floor(head - t); if (r >= 0 && r < ROWS) put(r, c, DATA[(c * 7 + r * 3 + Math.floor(T * 4)) % DATA.length], shade(col, k * (1 - t / 10)), 0.06); }
  }
}
function skyline(seed, tint = GREEN, horizon = null) { full(() => skylineFull(seed, tint, horizon)); }
function skylineFull(seed, tint, horizon) {
  const rng = mulberry(seed);
  if (horizon) for (let y = 0; y < 60; y++) for (let x = 0; x < COLS; x++) pixMix(y, x, horizon, Math.max(0, (y - 20) / 50) * 0.35);
  let x = 0;
  while (x < COLS) {
    const w = 6 + Math.floor(rng() * 14), h = 14 + Math.floor(rng() * 44), col = mixc(BG, tint, 0.05 + rng() * 0.08);
    for (let y = 90 - h; y < 90; y++) for (let xx = x; xx < Math.min(COLS, x + w); xx++) pixSet(y, xx, col);
    for (let q = 0; q < w * h / 40; q++) { const yy = 90 - h + 2 + Math.floor(rng() * (h - 4)), xx = x + 1 + Math.floor(rng() * (w - 2)); pixSet(yy, xx, rng() < 0.15 ? shade(RED, 0.5) : shade(tint, 0.45)); }
    x += w + Math.floor(rng() * 3);
  }
}
function dronesInSky(n, col, seed) { full(() => dronesFull(n, col, seed)); }
function dronesFull(n, col, seed) {
  const rng = mulberry(seed);
  for (let k = 0; k < n; k++) {
    const r = 3 + Math.floor(rng() * 14), c = Math.floor((rng() * COLS + T * (3 + rng() * 6)) % COLS);
    put(r, c, '◆', Math.sin(T * 6 + k) > 0 ? col : shade(col, 0.6), 0.8);
  }
}
function portrait(kind, r0, c0) {
  const w = 22, h = 22, m = new Uint8Array(w * h);
  const set = (x, y) => { if (x >= 0 && x < w && y >= 0 && y < h) m[y * w + x] = 1; };
  if (kind.startsWith('oracle')) {
    const red = kind.endsWith('red'), col = red ? RED : GREEN;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x - 10.5) / 10, dy = (y - 11) / 10.5;
      if (dx * dx + dy * dy < 1 && !(Math.abs(y - 8) < 1.5 && Math.abs(Math.abs(x - 10.5) - 4) < 2.5) && !(Math.abs(y - 15) < 1 && Math.abs(x - 10.5) < (red ? 5 : 3))) set(x, y);
    }
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (m[y * w + x] && Math.random() < 0.5) put(r0 + y / 2, c0 + x / 2, rndChar(), col, 0.4);
    blitMask(m, h, w, r0, c0, shade(col, 0.6), 0);
    return;
  }
  // head and shoulders silhouette: okafor (coat collar, badge), varga (sharp shoulders), sketch (hood)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - 10.5) / 4.5, dy = (y - 7) / 5.5;
    if (dx * dx + dy * dy < 1) set(x, y);
    if (y >= 12 && Math.abs(x - 10.5) < 3 + (y - 12) * (kind === 'varga' ? 1.4 : 1.0)) set(x, y);
    if (kind === 'sketch' && dx * dx * 0.7 + (dy + 0.25) ** 2 < 1.25) set(x, y);
  }
  const col = kind === 'okafor' ? shade(DIM, 0.8) : kind === 'varga' ? shade(FG, 0.7) : shade(FG, 0.5);
  blitMask(m, h, w, r0, c0, col, kind === 'sketch' ? 0.08 : 0);
  if (kind === 'okafor') put(r0 + 9, c0 + 3, '●', BORANGE, 0.8);
  if (kind === 'sketch') { for (let x = 3; x < 8; x++) put(r0 + 3, c0 + x, '━', BGREEN, 0.4); text(r0 + 12, c0, ' SUSPECT ', BG, RED, 0); }
  if (kind === 'varga') text(r0 + 12, c0, ' I.VARGA ', BG, FG, 0);
}
function typedLines(f, typed, r0, c0, w, maxRows) {
  let left = typed, row = r0;
  for (const [who, raw] of f.lines ?? []) {
    if (row >= r0 + maxRows) break;
    const name = who === '!' ? '' : sub(who), line = sub(raw);
    const full = (name ? name + ': ' : '') + line;
    let shown = full.slice(0, Math.max(0, left));
    left -= full.length + 1;
    const col = who === '!' ? BRED : name === 'ORACLE' ? (f.red ? BRED : BGREEN) : name === 'OKAFOR' ? BORANGE : name === 'VARGA' ? FG : name === handle ? BGREEN : FG;
    // wrap
    const words = shown.split(' '); let cur = '', last = 0;
    const flush = () => { last = cur.length; if (row < r0 + maxRows) { text(row, c0, cur, col, null, 0.3); if (name && cur.startsWith(name + ':')) text(row, c0, name + ':', name === 'ORACLE' ? (f.red ? RED : GREEN) : name === 'OKAFOR' ? ORANGE : DIM, null, 0.3); } row++; cur = ''; };
    for (const wd of words) { if ((cur + ' ' + wd).trim().length > w) flush(); cur = (cur ? cur + ' ' : '') + wd; }
    if (cur || shown.length === 0) flush();
    if (left < 0) { if (Math.sin(T * 8) > 0) put(row - 1, c0 + last + 1, '█', BGREEN, 0.6); break; }
    row++;
  }
}
function drawCut() {
  const c = G.cut, f = c.frames[c.i];
  const total = frameText(f).length;
  if (f.kind === '3d') {
    renderDiorama(f, c.t);
    if (f.overlay === 'ledger' || f.overlay === 'ledger-red') {
      box(6, 30, 26, 129, GREEN, 'PROCUREMENT.CITY // LEDGER', GREEN);
      const rows = [['CITY TREASURY', 'NORTHGATE HOLDINGS', '1.2M'], ['PUBLIC WORKS', 'ASHFORD LOGISTICS', '880K'], ['TRANSIT', 'PALE HARBOR TRUST', '2.4M'], ['PARKS', 'KESTREL GROUP', '610K'], ['SANITATION', 'NORTHGATE HOLDINGS', '1.9M'], ['CRG AERIAL CONTRACT', 'HALCYON', '4.2B'], ['HOUSING', 'ASHFORD LOGISTICS', '3.1M']];
      rows.forEach(([a, b, v], k) => {
        const red = f.overlay === 'ledger-red' && b === 'HALCYON', row = 8 + k * 2, shown = Math.min(rows.length, Math.floor(c.t * 4));
        if (k >= shown) return;
        text(row, 33, `0x${(0x3F1A + k * 77).toString(16).toUpperCase()}  ${a.padEnd(22)} -> ${b.padEnd(22)} ${v.padStart(6)}`, red ? BG : shade(GREEN, 0.85), red ? RED : null, red ? 0 : 0.25);
        if (red) text(row + 1, 60, 'SIGNED: I.VARGA // DEPUTY MAYOR', BRED, null, 0.35);
      });
    }
    if (f.overlay === 'wesee') { const j = Math.sin(T * 40) > 0.6 ? 2 : 0; bigCenter('WE SEE YOU', 12 + (j ? 1 : 0), 2, RED, 0.1, BRED, j); }
    if (f.stand && (f.set ?? 'apartment') === 'apartment' && c.typed >= total) { const k = Math.sin(T * 8) > 0; tag(8, 74, 'RUN.', k ? RED : BRED); }
  } else if (f.kind === 'card') {
    backdropRain(GREEN, 0.18);
    const n = f.act, t1 = `ACT ${n}`, t2 = ACT_NAMES[n - 1];
    bigCenter(t1, 13, 2, RED, 0.05, BRED);
    bigCenter(t2, 23, 1, GREEN, 0.05, BGREEN);
    center(29, `MAPS ${pad2((n - 1) * 4 + 1)}-${pad2(n * 4)}`, DIM);
  } else if (f.kind === 'scene') {
    const art = f.art;
    const tint = art === 'green' ? GREEN : art === 'skyline-cleaners' ? ORANGE : GREEN;
    skyline(art.length * 97 + 3, tint, art === 'rooftop' || art === 'dawn' ? ORANGE : null);
    if (art === 'alley') {
      for (let y = 0; y < 90; y++) for (let x = 0; x < COLS; x++) if (Math.abs(x - 80) > 22 + y * 0.25) pixSet(y, x, mixc(BG, GREEN, 0.07));
      for (let y = 0; y < 90; y++) for (let x = 0; x < COLS; x++) if (Math.abs(x - 80 - Math.sin(T) * 6) < 4 + y * 0.12) pixMix(y, x, RED, 0.3);
      portrait('sketch', 18, 62); portrait('okafor', 18, 88);
    }
    if (art === 'bridge') { for (let y = 20; y < 26; y++) for (let x = 0; x < COLS; x++) pixSet(y, x, mixc(BG, GREEN, 0.12)); for (let k = 0; k < 6; k++) for (let y = 26; y < 90; y++) pixSet(y, 12 + k * 28, mixc(BG, GREEN, 0.1)); portrait('sketch', 20, 62); portrait('okafor', 20, 86); }
    if (art === 'tower') { for (let y = 4; y < 90; y++) for (let x = 76; x < 84; x++) if ((x + y) % 3 || Math.abs(x - 80) < 1) pixSet(y, x, mixc(BG, GREEN, 0.25)); put(2, 80, '●', Math.sin(T * 5) > 0 ? BRED : RED, 0.9); }
    if (art === 'rooftop' || art === 'skyline-cleaners') dronesInSky(14, art === 'skyline-cleaners' ? BORANGE : BRED, 11);
    if (art === 'green' || art === 'dawn') dronesInSky(20, BGREEN, 12);
    if (art === 'skyline-cleaners') dronesInSky(8, BRED, 13);
  } else {
    if (f.art) renderDiorama({ ...f, set: 'bust', cam: null }, c.t); else backdropRain(f.red ? RED : GREEN, 0.16);
    const col = f.red ? RED : f.kind === 'file' ? ORANGE : f.kind === 'news' ? RED : GREEN;
    if (f.kind === 'news') {
      full(() => { for (let r of [3, ROWS - 4]) { text(r, 0, ' '.repeat(COLS), BG, RED, 0); const tick = `   ${sub(f.headline)} // CRG NEWS 24 // ${sub(f.headline)} // REWARD OFFERED //`; const off = Math.floor(T * 14) % tick.length; text(r, 0, (tick.repeat(6)).slice(off, off + COLS), BG, RED, 0); } });
      tag(6, 6, f.header, RED);
      const hs = sub(f.headline).toUpperCase();
      if (bigSize(hs, 1).w < COLS - 10) bigCenter(hs, 9, 1, FG, 0.04, BRED);
      else { const w = hs.split(' '), h = Math.ceil(w.length / 2); bigCenter(w.slice(0, h).join(' '), 7, 1, FG, 0.04, BRED); bigCenter(w.slice(h).join(' '), 11, 1, FG, 0.04, BRED); }
      const L0 = f.art ? 48 : 40;
      box(16, L0, 32, 150, shade(RED, 0.7), null, null, true);
      if (f.art === 'sketch') tag(33, 14, 'SUSPECT // CCTV', RED);
      typedLines(f, c.typed, 18, L0 + 3, 150 - L0 - 6, 13);
    } else {
      const c0 = f.art ? 48 : 20, c1 = f.art ? 151 : 139;
      box(9, c0, 34, c1, col, sub(f.header), col);
      if (f.art) tag(35, 14, f.art === 'okafor' ? 'R.OKAFOR // CRG' : f.art === 'varga' ? 'I.VARGA // CITY HALL' : 'ORACLE', f.art === 'okafor' ? ORANGE : f.art === 'varga' || f.red ? RED : GREEN);
      if (f.kind === 'file') for (let r = 11; r < 33; r++) text(r, c0 + 2, (0x1000 + r * 16).toString(16).toUpperCase(), shade(ORANGE, 0.35), null, 0.05);
      if (f.big) bigText(f.big, 11, c0 + Math.floor((c1 - c0 - bigSize(f.big, 1).w) / 2), 1, BORANGE, 0.06, ORANGE);
      typedLines(f, c.typed, f.big ? 17 : 12, c0 + (f.kind === 'file' ? 8 : 4), c1 - c0 - 12, 20);
    }
  }
  // dialogue box for full-frame scenes
  if (f.kind === '3d' || f.kind === 'scene') {
    box(ROWS - 10, 14, ROWS - 3, COLS - 15, shade(GREEN, 0.7), null, null, true);
    typedLines(f, c.typed, ROWS - 8, 18, COLS - 36, 5);
  }
  // glitch at cuts
  if (c.glitch > 0) full(() => {
    const k = c.glitch / 0.4;
    for (let n = 0; n < 40 * k; n++) { const r = Math.floor(Math.random() * ROWS), c0 = Math.floor(Math.random() * COLS); for (let x = 0; x < 12; x++) put(r, c0 + x, rndChar(), Math.random() < 0.5 ? BRED : BGREEN, 0.5); }
  });
  ticks(shade(GREEN, 0.7));
  full(() => {
    text(ROWS - 2, COLS - 30, 'SPACE ▶   X SKIP', c.typed >= total ? (Math.sin(T * 4) > 0 ? GREEN : shade(GREEN, 0.6)) : shade(GREEN, 0.5));
    text(ROWS - 2, 4, `${handle}@hex7`, shade(GREEN, 0.8));
  });
}

// ---------------------------------------------------------------- title and end screens
function menuItems() {
  const st = saved.get('story', null), beaten = saved.get('beaten', false);
  const L = [{ id: 'handle' }];
  if (st && st.map > 1 && !FIXED_SEED) L.push({ id: 'continue', label: `CONTINUE // MAP ${pad2(st.map)}` });
  L.push({ id: 'new', label: 'NEW STORY' });
  const nf = fileList().length;
  if (nf) L.push({ id: 'files', label: `FILES // ${nf} SCENE${nf > 1 ? 'S' : ''}` });
  L.push({ id: 'endless', label: beaten ? 'ENDLESS' : 'ENDLESS // LOCKED', locked: !beaten });
  return L;
}
function drawBoard(kind, r0, c0, w, hi = -1) {
  box(r0, c0, r0 + 14, c0 + w, shade(GREEN, 0.6), kind === 'story' ? 'STORY // TOP 10' : 'ENDLESS // TOP 10', kind === 'story' ? GREEN : RED);
  board(kind).slice(0, 10).forEach((e, k) => {
    const me = k === hi, col = me ? BG : k === 0 ? BGREEN : shade(GREEN, 0.8);
    text(r0 + 2 + k, c0 + 2, `${String(k + 1).padStart(2)}  ${e.name.slice(0, 12).padEnd(12)} ${String(e.score).padStart(8)}  ${kind === 'story' ? '' : 'S' + e.sector}`, col, me ? GREEN : null, 0.25);
  });
}
function drawTitle(dt) {
  if (!demoWorld) demoWorld = makeWorld(1, true);
  stepDrones(demoWorld, dt); computeCones(demoWorld);
  drawWorld(demoWorld);
  for (let i = 0; i < SNC * 6; i++) S.pix[i] = S.pix[i] * 0.55 + BG[i % 3] * 0.45;
  for (let i = 0; i < SNC; i++) S.cov[i] *= 0.5;
  ticks(shade(GREEN, 0.7));
  const j = Math.sin(T * 23) > 0.93 ? 1 : 0;
  blank(3, 18, 13, 141);
  if (j) bigCenter('HACKER-MAN', 4, 2, shade(RED, 0.8), 0, BRED, 2);
  bigCenter('HACKER-MAN', 4, 2, GREEN, 0.05, BRED, j ? -1 : 0);
  center(12, 'THEY BOUGHT THE POLICE. YOU FOUND THE RECEIPT.', DIM);
  const items = menuItems();
  menuSel = clamp(menuSel, 0, items.length - 1);
  box(16, 10, 31, 62, shade(GREEN, 0.7), 'JACK IN', RED);
  items.forEach((it, k) => {
    const r = 19 + k * 2, sel = k === menuSel;
    if (it.id === 'handle') {
      if (sel) put(r, 13, '▶', BGREEN, 0.8);
      text(r, 15, 'HANDLE:', sel ? BGREEN : DIM);
      text(r, 24, handle, editing ? BG : sel ? FG : shade(FG, 0.7), editing ? GREEN : null, 0.3);
      if (editing && Math.sin(T * 8) > 0) put(r, 24 + handle.length, '█', BGREEN, 0.7);
      text(r, 26 + Math.max(handle.length, 9), editing ? 'type · ENTER done' : sel ? 'SPACE to change' : '▲ to change', editing ? BGREEN : shade(GREEN, sel ? 0.7 : 0.45));
      return;
    }
    if (sel) put(r, 13, '▶', BGREEN, 0.8);
    text(r, 15, it.label, it.locked ? MUTED : sel ? BG : GREEN, sel && !it.locked ? GREEN : null, 0.25);
  });
  text(29, 13, '▲▼ select   SPACE jack in   ? help', shade(GREEN, 0.55));
  if (filesOpen) {
    const L = fileList(), top = clamp(fileSel - 8, 0, Math.max(0, L.length - 17));
    box(14, 68, 40, 151, shade(ORANGE, 0.8), 'FILES // REWATCH', ORANGE);
    L.slice(top, top + 17).forEach((k, i) => {
      const sel = top + i === fileSel;
      if (sel) put(16 + i * 1.4 | 0, 71, '▶', BORANGE, 0.8);
      text(16 + Math.floor(i * 1.4), 73, fileName(k), sel ? BG : shade(ORANGE, 0.85), sel ? ORANGE : null, 0.25);
    });
    text(39, 71, '▲▼ select   SPACE play   ESC close', shade(ORANGE, 0.6));
  } else {
    drawBoard('story', 16, 68, 40);
    drawBoard('endless', 16, 112, 40);
  }
  full(() => {
    text(ROWS - 2, 4, `${handle}@hex7`, shade(GREEN, 0.8));
    text(ROWS - 2, COLS - 34, 'ESC back to Game Vibes', DIM);
  });
}
function drawOver() {
  if (G.world) { drawWorld(G.world); for (let i = 0; i < SNC * 6; i++) S.pix[i] = S.pix[i] * 0.45 + BG[i % 3] * 0.55; for (let i = 0; i < SNC; i++) S.cov[i] *= 0.4; }
  else backdropRain(GREEN, 0.2);
  ticks(shade(GREEN, 0.7));
  const e = endInfo ?? { title: 'FLATLINED', lines: [], col: RED };
  blank(4, 16, 13, 143);
  bigCenter(e.title, 5, 2, e.col, 0.06, e.col === RED ? BRED : BGREEN);
  e.lines.forEach((l, k) => center(15 + k, l, k === 0 ? FG : DIM));
  if (e.board) {
    if (e.rank === 0) center(19, ' NEW BEST ', BG, ORANGE, 0);
    drawBoard(e.board, 21, 59, 42, e.rank);
  }
  const keys = pendingMode === 'continue' ? 'SPACE retry map   T title   ESC exit' : pendingMode === 'endless' ? 'SPACE endless   T title   ESC exit' : 'SPACE again   T title   ESC exit';
  center(ROWS - 4, keys, Math.sin(T * 4) > 0 ? GREEN : shade(GREEN, 0.6));
}

// ---------------------------------------------------------------- frame hooks
function build() {
  buildDisplay();
  buildSets();
  scene.fog = null;
  renderer.setClearColor(PALETTE.background);
  scene.traverse(o => { if (o.isHemisphereLight) o.intensity = 0.35; });
  sun.intensity = 0.4;
  // handle typing on the title screen: letters must not reach the frame's keys while the field is selected
  // handle: select it, SPACE or ENTER to edit, type, ENTER (or ESC / an arrow) when done. While editing every key is ours.
  addEventListener('keydown', ev => {
    if (state !== 'title' || filesOpen || menuItems()[menuSel]?.id !== 'handle') { editing = false; return; }
    const stop = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    if (!editing) {
      if (ev.code === 'Space' || ev.code === 'Enter') { editing = true; sound(900, 0.05, 'square', 1200, 0.05); stop(); }
      return;
    }
    if (['Enter', 'Escape', 'Tab', ' ', 'ArrowUp', 'ArrowDown'].includes(ev.key)) {
      editing = false; if (!handle) handle = 'netrunner'; persist('handle', handle);
      sound(1200, 0.05, 'square', 1600, 0.05);
      if (ev.key === 'ArrowDown') menuSel = 1;
      return stop();
    }
    if (ev.key === 'Backspace') handle = handle.slice(0, -1);
    else if (ev.key.length === 1 && /[A-Za-z0-9_-]/.test(ev.key) && handle.length < 12) handle += ev.key;
    else return stop();
    persist('handle', handle);
    sound(1200, 0.02, 'square', 1200, 0.03);
    stop();
  }, true);
  _unlockSound();                                   // music on the title at once where the browser allows it
  addEventListener('keydown', ev => {
    if (state === 'title' && filesOpen && ev.code === 'Escape') { filesOpen = false; ev.preventDefault(); ev.stopImmediatePropagation(); return; }
    if (ev.code === 'KeyN' && !ev.repeat) MUSIC.toggle();
  }, true);
}
function resized() { fitDisplay(); }
function reset() {
  score = 0; G.time = 0; G.jack = 3; G.nextLife = 10000; G.hint = null; G.cut = null; endInfo = null;
  const dbg = Number(launchParam('map'));
  let mode = pendingMode;
  if (!handle) handle = 'netrunner';
  if (mode === 'file') {
    G.mode = 'file'; G.world = null;
    playCut(fileFrames(fileKey), () => { show('title'); menuSel = 1; });
  } else if (mode === 'endless') {
    G.mode = 'endless';
    playCut(cityBeat(21), () => startMap(21));
  } else if (mode === 'continue') {
    const st = mem.story ?? saved.get('story', null) ?? { map: 1, score: 0, jack: 3 };
    G.mode = 'story'; score = st.score; G.jack = Math.max(1, st.jack); G.nextLife = 10000; while (G.nextLife <= score) G.nextLife += 20000;
    startMap(st.map);
  } else {
    G.mode = 'story';
    if (dbg > 1) startMap(dbg);
    else playCut(STORY.prologue, () => startMap(1), 'prologue');
  }
}
function screenInput(code) {
  if (state === 'title' && filesOpen) {
    const L = fileList();
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyK') { fileSel = Math.max(0, fileSel - 1); sound(900, 0.03, 'square', 900, 0.04); return true; }
    if (code === 'ArrowDown' || code === 'KeyS' || code === 'KeyJ') { fileSel = Math.min(L.length - 1, fileSel + 1); sound(900, 0.03, 'square', 900, 0.04); return true; }
    if (code === 'Space' || code === 'Enter') { fileKey = L[fileSel]; filesOpen = false; pendingMode = 'file'; return false; }
    return true;
  }
  if (state === 'title') {
    const items = menuItems();
    const onHandle = editing;
    if (code === 'ArrowUp' || (!onHandle && (code === 'KeyW' || code === 'KeyK'))) { menuSel = Math.max(0, menuSel - 1); sound(900, 0.03, 'square', 900, 0.04); return true; }
    if (code === 'ArrowDown' || (!onHandle && (code === 'KeyS' || code === 'KeyJ'))) { menuSel = Math.min(items.length - 1, menuSel + 1); sound(900, 0.03, 'square', 900, 0.04); return true; }
    if (code === 'Space' || code === 'Enter') {
      const it = items[menuSel];
      if (it.id === 'handle') return true;
      if (it.locked) { sound(200, 0.15, 'square', 150, 0.08); return true; }
      if (it.id === 'files') { filesOpen = true; fileSel = 0; sound(900, 0.05, 'square', 1200, 0.05); return true; }
      pendingMode = it.id;
      return false;
    }
    return false;
  }
  if (code === 'KeyT') { show('title'); menuSel = 1; return true; }
  return false;
}
window.HM = { G, W: () => G.world, arrive, checkUplink, extract, playCut, STORY, caught, seen, show: s => show(s), MUSIC, get score() { return score; }, get state() { return state; } };
function draw(dt) {
  if (state !== 'paused') T += dt;
  MUSIC.tick();
  sClear();
  const view = state === 'help' ? _helpFrom : state;
  if (view === 'title') drawTitle(dt);
  else if (view === 'over' || view === 'won') drawOver();
  else drawGame();
}

