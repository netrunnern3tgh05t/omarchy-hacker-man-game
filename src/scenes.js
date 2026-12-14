// ---------------------------------------------------------------- 3D: the cast and the sets for cutscenes
// Every set is a small diorama in `scene`, shown alone, rendered at quarter-cell resolution and
// converted into the same block glyphs as everything else.
const RTW = COLS * 2, RTH = ROWS * 2;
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
  return g;
}
function makeVarga() {
  const g = new THREE.Group(), suit = stdm(shade(FG, 0.78)), dark = stdm(shade(FG, 0.16)), skin = stdm(mixc(shade(FG, 0.55), RED, 0.12));
  for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.11, 0.85, 4, 8), dark, s * 0.16, 0.5, 0, g);
  mesh(new THREE.LatheGeometry(V2([[0, 0.9], [0.36, 0.9], [0.33, 1.15], [0.3, 1.2], [0, 1.2]]), 16), suit, 0, 0, 0, g);
  mesh(new THREE.BoxGeometry(0.72, 0.7, 0.36), suit, 0, 1.52, 0, g);
  mesh(new THREE.BoxGeometry(1.0, 0.14, 0.4), suit, 0, 1.88, 0, g);
  for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.1, 0.75, 4, 8), suit, s * 0.5, 1.4, 0, g, [0, 0, s * 0.06]);
  mesh(new THREE.BoxGeometry(0.07, 0.42, 0.03), stdm(RED, RED, 2.5), 0, 1.55, 0.19, g);
  mesh(new THREE.SphereGeometry(0.24, 16, 12), skin, 0, 2.17, 0, g);
  const hair = mesh(new THREE.SphereGeometry(0.29, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), dark, 0, 2.2, -0.04, g);
  hair.scale.set(1.02, 1.05, 1.02);
  return g;
}
function makeOracle() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), basic(GREEN, { wireframe: true, transparent: true, opacity: 0.55 }));
  g.add(shell);
  const eyeM = basic(BGREEN), parts = [];
  for (const s of [-1, 1]) parts.push(mesh(new THREE.BoxGeometry(0.34, 0.12, 0.1), eyeM, s * 0.36, 0.2, 0.9, g));
  parts.push(mesh(new THREE.BoxGeometry(0.5, 0.07, 0.1), eyeM, 0, -0.38, 0.88, g));
  const pts = [], rng = mulberry(77);
  for (let k = 0; k < 500; k++) { const a = rng() * Math.PI * 2, b = Math.acos(2 * rng() - 1), r = 1.15 + rng() * 0.9; pts.push(r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const cloud = new THREE.Points(geo, new THREE.PointsMaterial({ color: col3(GREEN), size: 0.06 }));
  g.add(cloud);
  g.userData = { shell, eyeM, cloud, mouth: parts[2] };
  g.userData.setRed = red => {
    const c = red ? RED : GREEN;
    shell.material.color.copy(col3(c)); eyeM.color.copy(col3(red ? BRED : BGREEN)); cloud.material.color.copy(col3(c));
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
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col3(BGREEN), size: 0.05 }));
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
    g.add(makeSky(shade(BG, 0.9), mixc(BG, ORANGE, 0.35), mixc(BG, ORANGE, 0.6)));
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
    const rain = makeRain([-14, 14, 0, 9, -12, -4.6], 900); g.add(rain);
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
    const glowP = new THREE.PointLight(0x4cc26a, 30, 10, 2); glowP.position.set(1.5, 18, 2); g.add(glowP);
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
    for (const [k, m] of Object.entries(cast)) { if (k !== 'oracle') m.rotation.y = 0.35; m.position.x = -1.7; g.add(m); }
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
const BUST_CAM = [[0, 1.85, 3.3], [0, 1.75, 0], [0, 1.82, 2.9], [0, 1.75, 0]];
let _lastDio = 0;
function renderDiorama(f, t) {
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

