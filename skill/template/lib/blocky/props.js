// Ready-made things in the round party-game look, built and debugged on a real video: a pet dog that acts, a real
// bouquet, a wanted poster whose photo stays a blur, and a house front with a door that opens onto a lit hall.
// Every prop marks itself `carried` where it is meant to be held or to move through people (the frame check skips it).
import { T, D } from './core.js'

const soft = (color, rough = 0.6) => new T.MeshStandardMaterial({ color, roughness: rough })
const ball = (parent, r, color, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new T.Mesh(new T.SphereGeometry(r, 24, 16), soft(color)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m }
const tube = (parent, r, h, color, x, y, z) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 16), soft(color)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m }
const block = (parent, w, h, d, color, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), soft(color)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.userData.tex = 'none'; parent.add(m); return m }
const flat = (g) => { g.traverse((o) => { if (o.isMesh) o.userData.tex = 'none' }); return g }

/**
 * A round dog (about 2.4 studs tall at the head), facing +z. o: { fur, light (muzzle and belly), ears, collar }.
 * Drive it every frame with dogPose(dog, globalT, { run, wag, face: 'happy' | 'shock' | 'sad' | 'neutral', sniff, scratch }).
 * Swap fur colours for a cat-like or fox-like pet. It is not in the collision check: keep it 3 studs from people.
 */
export function dog({ fur = '#d9a24a', light = '#f3dcb0', ears = '#b97f33', collar = '#d8322c' } = {}) {
  const g = new T.Group()
  const body = ball(g, 0.75, fur, 0, 1.05, 0, 0.85, 0.8, 1.25)
  ball(g, 0.5, light, 0, 0.95, 0.35, 0.8, 0.7, 0.9)
  const legs = [[-0.32, 0.55], [0.32, 0.55], [-0.32, -0.55], [0.32, -0.55]].map(([x, z]) => { const p = new T.Group(); p.position.set(x, 0.85, z); g.add(p); const l = new T.Mesh(new T.CapsuleGeometry(0.15, 0.55, 6, 12), soft(fur)); l.position.y = -0.45; l.castShadow = true; p.add(l); ball(p, 0.17, light, 0, -0.8, 0.05, 1, 0.7, 1.2); return p })
  const head = new T.Group(); head.position.set(0, 1.75, 0.85); g.add(head)
  ball(head, 0.62, fur, 0, 0, 0, 1, 0.92, 0.95); ball(head, 0.3, light, 0, -0.17, 0.48, 1, 0.8, 0.9); ball(head, 0.1, '#2a1a14', 0, -0.05, 0.75, 1.2, 0.85, 1)
  const eyes = [-1, 1].map((s) => { const e = new T.Group(); e.position.set(s * 0.25, 0.14, 0.5); head.add(e); ball(e, 0.1, '#1d1714', 0, 0, 0, 1, 1.15, 0.6); ball(e, 0.035, '#ffffff', -0.03, 0.04, 0.06); return e })
  const earG = [-1, 1].map((s) => { const p = new T.Group(); p.position.set(s * 0.5, 0.3, -0.05); head.add(p); const e = ball(p, 0.28, ears, 0, -0.3, 0, 0.55, 1.1, 0.8); e.rotation.z = s * 0.25; return p })
  const tongue = ball(head, 0.12, '#ef7d8a', 0, -0.4, 0.62, 1, 0.5, 1.2)
  const tail = new T.Group(); tail.position.set(0, 1.35, -0.85); g.add(tail); const tl = new T.Mesh(new T.CapsuleGeometry(0.11, 0.6, 6, 10), soft(fur)); tl.position.y = 0.35; tl.castShadow = true; tail.add(tl); tail.rotation.x = -0.6
  ball(g, 0.36, collar, 0, 1.42, 0.75, 1.2, 0.35, 1.1); ball(g, 0.09, '#f2c230', 0, 1.25, 1.05)
  g.userData = { carried: true, legs, head, tail, eyes, ears: earG, tongue, body }
  return flat(g)
}
export function dogPose(dg, t, { run = 0, wag = 0, face = 'happy', sniff = 0, scratch = 0 } = {}) {
  const U = dg.userData
  U.legs.forEach((l, i) => { l.rotation.x = run ? Math.sin(t * 16 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.8 : 0 })
  if (scratch) U.legs[1].rotation.x = -1.2 + Math.sin(t * 40) * 0.5
  U.tail.rotation.z = wag ? Math.sin(t * 22) * 0.9 : 0; U.tail.rotation.x = wag ? -0.9 : -0.4
  U.head.rotation.x = sniff ? 0.55 + Math.sin(t * 14) * 0.12 : Math.sin(t * 2) * 0.04; U.head.rotation.z = face === 'sad' ? 0.2 : 0
  U.tongue.visible = face === 'happy'
  for (const e of U.eyes) e.scale.setScalar(face === 'shock' ? 1.6 : face === 'sad' ? 0.8 : 1)
  for (const [i, e] of U.ears.entries()) e.rotation.x = face === 'shock' ? -0.6 : 0.1 * Math.sin(t * 3 + i)
}

/** A real bouquet: stems, five petals round a heart, leaves, in a paper cone with a ribbon. About 2.2 tall at scale 1.
 * Hold it low (d.hold(c, b, { at: [0.2, -1.05, 0.45] }) with the arms at 8 degrees) so the face stays above the flowers. */
export function bouquet(cols = ['#ff5fb0', '#e83a3a', '#ffd21f', '#8a5bd6', '#ffffff', '#f07a1a', '#ff7fb0']) {
  const g = new T.Group(); g.userData.carried = true
  // the paper cone: tip at y -0.15, mouth (radius 0.55) at y 1.25. Everything below the mouth stays inside it.
  const paper = new T.Mesh(new T.ConeGeometry(0.55, 1.4, 20, 1, true), soft('#f6efe0')); paper.material.side = T.DoubleSide; paper.rotation.x = Math.PI; paper.position.y = 0.55; g.add(paper)
  const inCone = (y) => 0.55 * (y + 0.15) / 1.4
  const rb = new T.Mesh(new T.TorusGeometry(inCone(0.45) + 0.02, 0.035, 10, 32), soft('#e83a3a')); rb.rotation.x = Math.PI / 2; rb.position.y = 0.45; g.add(rb) // a ribbon round the paper
  for (const sd of [-1, 1]) ball(g, 0.07, '#e83a3a', sd * 0.08, 0.45, inCone(0.45) + 0.05, 1.3, 0.8, 0.5)
  const base = new T.Vector3(0, 0.45, 0), up = new T.Vector3(0, 1, 0)
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, r = i ? 0.32 : 0, h = 1.6 + (i % 3) * 0.18, f = new T.Group(); f.position.set(Math.cos(a) * r, h, Math.sin(a) * r * 0.6); f.rotation.set(-0.35 + Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.35); g.add(f)
    // the stem runs from inside the cone (near its axis) straight to the flower head, so it never pokes through the paper
    const dir = f.position.clone().sub(base), len = dir.length(), st = tube(g, 0.03, len, '#3d8b3d', 0, 0, 0); st.position.copy(base).addScaledVector(dir, 0.5); st.quaternion.setFromUnitVectors(up, dir.normalize())
    for (let p = 0; p < 5; p++) { const b = p * (Math.PI * 2 / 5), pe = ball(f, 0.13, cols[i % cols.length], Math.cos(b) * 0.16, 0, Math.sin(b) * 0.16, 1.25, 0.35, 0.8); pe.rotation.y = -b }
    ball(f, 0.08, i % 2 ? '#ffd21f' : '#7a4a2a', 0, 0.04, 0, 1, 0.6, 1)
    const lf = ball(g, 0.12, '#4caf50', Math.cos(a) * Math.min(r * 0.7, inCone(1.15) - 0.1), 1.15, Math.sin(a) * r * 0.5, 0.5, 1.4, 0.25); lf.rotation.z = Math.cos(a) * 0.8 }
  return flat(g)
}

/**
 * A wanted / missing poster (2.4 x 3.0, facing +z). The photo is a soft blur of `blob` colours so nobody can read it;
 * the lines under it are small. Spoilers stay small: a name the twist depends on goes in `small`, never in the title.
 * o: { title: 'RECHERCHÉ', lines: ['disparu depuis 5 jours'], small: 'répond au nom de : …', blob: ['#b98a55', '#e9d2b0'] }
 */
export function wantedPoster({ title = 'RECHERCHÉ', lines = [], small = '', blob = ['#b98a55', '#e9d2b0'] } = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 640; const g = c.getContext('2d')
  g.fillStyle = '#f4efe2'; g.fillRect(0, 0, 512, 640); g.fillStyle = '#c0392b'; g.font = '900 64px Montserrat, Arial'; g.textAlign = 'center'; g.fillText(title, 256, 86)
  g.fillStyle = '#d6d0c2'; g.fillRect(56, 120, 400, 380); g.filter = 'blur(38px)'; g.fillStyle = blob[0]; g.beginPath(); g.ellipse(256, 330, 140, 120, 0, 0, 7); g.fill(); g.fillStyle = blob[1]; g.beginPath(); g.ellipse(230, 300, 70, 60, 0, 0, 7); g.fill(); g.filter = 'none'
  g.fillStyle = '#4a4a52'; g.font = '600 26px Montserrat, Arial'; lines.forEach((l, i) => g.fillText(l, 256, 556 + i * 30)); if (small) { g.font = '500 22px Montserrat, Arial'; g.fillText(small, 256, 556 + lines.length * 30 + 10) }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace
  const m = new T.Mesh(new T.PlaneGeometry(2.4, 3.0), new T.MeshBasicMaterial({ map: t })); m.userData.tex = 'none'; return m
}

/**
 * A house front whose door really opens onto a lit entrance hall (walls, ceiling, a lamp, a rug, a coat rack, a sideboard),
 * so someone standing in the doorway has a real room behind them, never a flat dark panel. Front faces +z; the door is
 * 2.6 wide and 4.8 tall at x 0, its outside face at z -5.95 in the group. Returns { root, door (a hinge group:
 * door.rotation.y = -t * PI / 2 swings it out to the left), hallLight, doorZ }. Someone waiting inside stands at z -6.9;
 * in the doorway at z -6.2; on the step at z -4.5.
 */
export function houseFront({ wall = '#f6e7c8', roof = '#d8584a', doorColor = '#3d6fd6', hall = '#f2d7b0' } = {}) {
  const g = new T.Group()
  block(g, 6.7, 8, 0.3, wall, -4.65, 4, -6.1); block(g, 6.7, 8, 0.3, wall, 4.65, 4, -6.1); block(g, 2.6, 3.2, 0.3, wall, 0, 6.4, -6.1)
  block(g, 16, 8, 4.8, wall, 0, 4, -13.6); block(g, 4.3, 8, 5.2, wall, -5.85, 4, -8.7); block(g, 4.3, 8, 5.2, wall, 5.85, 4, -8.7)
  const r = new T.Mesh(new T.ConeGeometry(11.5, 5, 4), soft(roof)); r.rotation.y = Math.PI / 4; r.scale.z = 0.7; r.position.set(0, 10.5, -11); r.castShadow = true; g.add(r)
  for (const x of [-5, 5]) { block(g, 2.6, 2.2, 0.2, '#bfe3ff', x, 5, -5.9); block(g, 3, 0.25, 0.3, '#ffffff', x, 3.8, -5.85) }
  for (const x of [-1.45, 1.45]) block(g, 0.3, 5.1, 0.42, '#ffffff', x, 2.55, -5.95); block(g, 3.2, 0.3, 0.42, '#ffffff', 0, 4.95, -5.95)
  block(g, 4, 0.3, 2, '#d9d3ca', 0, 0.15, -4.8)
  const h = new T.Group(); h.position.set(0, 0, -8.7); g.add(h)
  const inner = new T.Mesh(new T.BoxGeometry(7.4, 7.9, 5.1), [hall, hall, '#fff6e6', '#b07a4a', hall, hall].map((c) => { const m = soft(c); m.side = T.BackSide; return m })); inner.position.y = 3.95; inner.receiveShadow = true; inner.userData.tex = 'none'; h.add(inner)
  block(h, 3.4, 0.05, 2.2, '#c0392b', 0, 0.03, 0.2); block(h, 2.2, 1.6, 0.1, '#7a4a2a', 1.8, 4.6, -2.5); block(h, 1.9, 1.3, 0.06, '#9ad4ff', 1.8, 4.6, -2.45)
  tube(h, 0.08, 4.6, '#7a4a2a', -2.6, 2.3, -1.8); ball(h, 0.45, '#2eaa5a', -2.6, 4.0, -1.6, 1, 1.4, 0.6); ball(h, 0.4, '#f6c445', -2.3, 3.7, -1.5, 1, 1.3, 0.6)
  block(h, 2.6, 2.2, 1.2, '#a0703a', 2.2, 1.1, -1.9); ball(h, 0.35, '#ff5fb0', 2.2, 2.55, -1.9)
  const hallLight = new T.PointLight('#ffe2b0', 22, 12); hallLight.position.set(0, 6.6, 0); h.add(hallLight); ball(h, 0.35, '#fff3d6', 0, 7.4, 0)
  const door = new T.Group(); door.position.set(-1.3, 0, -5.85); g.add(door); block(door, 2.6, 4.8, 0.18, doorColor, 1.3, 2.4, 0); ball(door, 0.13, '#f2c230', 2.3, 2.4, 0.15)
  return { root: flat(g), door, hallLight, doorZ: -5.95 }
}

// ---------------------------------------------------------------- set dressing
const rnd = (seed) => { let s = 1 + ((seed * 7919) % 2147483646); return () => ((s = (s * 16807) % 2147483647) / 2147483647) }
const FLOWERS = ['#ff5fb0', '#e83a3a', '#ffd21f', '#8a5bd6', '#ffffff', '#f07a1a', '#62c4f2']
function flowerHead(parent, x, y, z, col, s = 1) { const f = new T.Group(); f.position.set(x, y, z); f.scale.setScalar(s); parent.add(f); for (let p = 0; p < 5; p++) { const b = p * (Math.PI * 2 / 5); ball(f, 0.12, col, Math.cos(b) * 0.14, 0, Math.sin(b) * 0.14, 1.2, 0.4, 0.8).rotation.y = -b } ball(f, 0.07, '#ffd21f', 0, 0.04, 0); return f }
/** One cute outdoor or indoor thing, by kind. All are a few studs tall, front toward +z, base at y 0. */
export const DRESS = {
  planter: (r) => { const g = new T.Group(); block(g, 2.4, 0.8, 0.9, '#a0703a', 0, 0.4, 0); block(g, 2.2, 0.1, 0.7, '#5a3d28', 0, 0.82, 0); for (let i = 0; i < 6; i++) { tube(g, 0.025, 0.5, '#3d8b3d', -0.9 + i * 0.36, 1.05, (i % 2) * 0.2 - 0.1); flowerHead(g, -0.9 + i * 0.36, 1.32, (i % 2) * 0.2 - 0.1, FLOWERS[Math.floor(r() * FLOWERS.length)]) } return g },
  bush: (r) => { const g = new T.Group(), c = ['#4caf50', '#3d9a46', '#5cbf5a'][Math.floor(r() * 3)]; ball(g, 0.9, c, 0, 0.8, 0); ball(g, 0.7, c, 0.8, 0.6, 0.1); ball(g, 0.7, c, -0.8, 0.6, -0.1); if (r() < 0.5) for (let i = 0; i < 5; i++) flowerHead(g, (r() - 0.5) * 2, 1.0 + r() * 0.6, 0.6 + r() * 0.2, FLOWERS[Math.floor(r() * FLOWERS.length)], 0.8); return g },
  lamp: () => { const g = new T.Group(); tube(g, 0.12, 6, '#2a2f3a', 0, 3, 0); ball(g, 0.25, '#2a2f3a', 0, 6.05, 0); const h = new T.Mesh(new T.SphereGeometry(0.45, 20, 14), new T.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffe08a', emissiveIntensity: 0.6 })); h.position.y = 6.4; g.add(h); return g },
  bench: () => { const g = new T.Group(); block(g, 3.4, 0.2, 1.0, '#c98a4a', 0, 1.0, 0); block(g, 3.4, 0.7, 0.15, '#c98a4a', 0, 1.6, -0.45); for (const x of [-1.4, 1.4]) block(g, 0.15, 1.0, 0.9, '#2a2f3a', x, 0.5, 0); return g },
  parasol: (r) => { const g = new T.Group(), c = ['#e83a3a', '#2fb8a8', '#f6c445', '#ff5fb0'][Math.floor(r() * 4)]; tube(g, 0.7, 0.1, '#f6efe0', 0, 1.5, 0); tube(g, 0.08, 1.5, '#7a4a2a', 0, 0.75, 0); tube(g, 0.05, 3.4, '#f6efe0', 0, 2.2, 0); const u = new T.Mesh(new T.ConeGeometry(1.8, 0.8, 12), soft(c)); u.position.y = 3.9; u.castShadow = true; g.add(u); for (const x of [-1.1, 1.1]) { block(g, 0.6, 0.1, 0.6, '#f6efe0', x, 0.9, 0); block(g, 0.08, 0.9, 0.08, '#7a4a2a', x, 0.45, 0) } return g },
  bin: (r) => { const g = new T.Group(), c = ['#2eaa5a', '#3d6fd6', '#f6c445'][Math.floor(r() * 3)]; tube(g, 0.45, 1.3, c, 0, 0.65, 0); tube(g, 0.5, 0.12, '#2a2f3a', 0, 1.35, 0); return g },
  tree: (r) => { const g = new T.Group(), c = ['#4caf50', '#3d9a46', '#7cc95a', '#f0a7c8'][Math.floor(r() * 4)]; tube(g, 0.35, 3, '#7a4a2a', 0, 1.5, 0); ball(g, 1.9, c, 0, 4.4, 0); ball(g, 1.4, c, 1.2, 3.9, 0.3); ball(g, 1.3, c, -1.1, 4.0, -0.2); return g },
  balloons: (r) => { const g = new T.Group(); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.45, y = 3.2 + (i % 2) * 0.5; ball(g, 0.4, FLOWERS[i % FLOWERS.length], x, y, 0, 1, 1.15, 1); const st = tube(g, 0.012, y - 0.4, '#f4f4f4', x / 2, (y - 0.4) / 2, 0); st.rotation.z = x * 0.12 } block(g, 0.3, 0.3, 0.3, '#7a4a2a', 0, 0.15, 0); return g },
  sign: (r, text = ['OUVERT', 'SOLDES', 'BIENVENUE', 'MENU', 'CAFÉ'][Math.floor(r() * 5)]) => { const g = new T.Group(); for (const x of [-0.7, 0.7]) block(g, 0.12, 1.6, 0.12, '#7a4a2a', x, 0.8, 0); const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x2 = c.getContext('2d'); x2.fillStyle = '#2a2f3a'; x2.fillRect(0, 0, 256, 128); x2.fillStyle = '#ffffff'; x2.font = '800 44px Montserrat, Arial'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(text, 128, 66); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(1.8, 0.9), new T.MeshBasicMaterial({ map: t })); m.position.set(0, 1.9, 0.07); g.add(m); block(g, 1.9, 1.0, 0.1, '#2a2f3a', 0, 1.9, 0); return g },
  crates: (r) => { const g = new T.Group(); block(g, 1.2, 1.0, 1.0, '#c98a4a', 0, 0.5, 0); block(g, 1.0, 0.8, 0.9, '#b07a3a', 0.15, 1.4, 0.05); for (let i = 0; i < 4; i++) ball(g, 0.18, ['#e83a3a', '#f6c445', '#8fd14f'][i % 3], -0.3 + i * 0.2, 1.05, 0.2); return g },
  mailbox: () => { const g = new T.Group(); tube(g, 0.08, 1.6, '#7a4a2a', 0, 0.8, 0); block(g, 0.6, 0.55, 0.9, '#3d6fd6', 0, 1.8, 0); block(g, 0.05, 0.4, 0.15, '#e83a3a', 0.33, 2.1, 0.2); return g },
  plant: (r) => { const g = new T.Group(); tube(g, 0.4, 0.8, ['#e2574c', '#f6efe0', '#3d6fd6'][Math.floor(r() * 3)], 0, 0.4, 0); for (let i = 0; i < 7; i++) { const l = ball(g, 0.22, '#3d9a46', Math.cos(i) * 0.3, 1.1 + (i % 3) * 0.25, Math.sin(i) * 0.3, 0.5, 1.6, 0.3); l.rotation.z = Math.cos(i) * 0.6 } return g },
}
/** A string of little flags between two points (in the parent's space), sagging in the middle. */
export function bunting(from, to, cols = FLOWERS, n = 14) {
  const g = new T.Group(), a = new T.Vector3(...from), b = new T.Vector3(...to)
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 0.9; const f = new T.Mesh(new T.ConeGeometry(0.22, 0.5, 3), soft(cols[i % cols.length])); f.rotation.x = Math.PI; f.position.copy(p).add(new T.Vector3(0, -0.25, 0)); f.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); g.add(f) }
  const line = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, a.distanceTo(b), 4), soft('#f4f4f4')); line.position.copy(a.clone().lerp(b, 0.5)).add(new T.Vector3(0, -0.55, 0)); line.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(line)
  return flat(g)
}
/**
 * Fill an area with cute things so a set never looks bare: dress({ area: [x0, x1, z0, z1], keep: [[x, z, r], ...] (where people
 * stand or walk: nothing goes there), kinds: ['planter', 'bush', 'lamp', ...] (default: an outdoor mix), count: 24, seed }).
 * Returns a group to add (in the same space as the area). Things face +z (the camera side) and sit 1.8 studs apart or more.
 */
export function dress({ area, keep = [], kinds = ['planter', 'bush', 'bush', 'lamp', 'bench', 'tree', 'bin', 'parasol', 'balloons', 'sign', 'crates', 'mailbox', 'plant'], count = 24, seed = 1 } = {}) {
  const g = new T.Group(), r = rnd(seed), [x0, x1, z0, z1] = area, spots = []
  for (let tries = 0; spots.length < count && tries < count * 40; tries++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), kind = kinds[Math.floor(r() * kinds.length)], rad = kind === 'tree' || kind === 'parasol' ? 2.4 : kind === 'bench' || kind === 'planter' ? 1.9 : 1.3
    if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr + rad) || spots.some((s) => Math.hypot(x - s[0], z - s[1]) < s[2] + rad)) continue
    spots.push([x, z, rad]); const o = DRESS[kind](r); o.position.set(x, 0, z); o.rotation.y = (r() - 0.5) * 0.5; o.traverse((m) => { if (m.isMesh) m.castShadow = true }); g.add(o)
  }
  return flat(g)
}
