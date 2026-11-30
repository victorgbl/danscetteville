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
  const paper = new T.Mesh(new T.ConeGeometry(0.55, 1.4, 20, 1, true), soft('#f6efe0')); paper.material.side = T.DoubleSide; paper.rotation.x = Math.PI; paper.position.y = 0.55; g.add(paper)
  ball(g, 0.12, '#e83a3a', 0, 0.35, 0.36, 1.6, 0.6, 0.6)
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, r = i ? 0.32 : 0, h = 1.6 + (i % 3) * 0.18, f = new T.Group(); f.position.set(Math.cos(a) * r, h, Math.sin(a) * r * 0.6); f.rotation.set(-0.35 + Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.35); g.add(f)
    const st = tube(g, 0.03, h - 0.4, '#3d8b3d', Math.cos(a) * r * 0.5, 0.4 + (h - 0.4) / 2, Math.sin(a) * r * 0.3); st.rotation.copy(f.rotation)
    for (let p = 0; p < 5; p++) { const b = p * (Math.PI * 2 / 5), pe = ball(f, 0.13, cols[i % cols.length], Math.cos(b) * 0.16, 0, Math.sin(b) * 0.16, 1.25, 0.35, 0.8); pe.rotation.y = -b }
    ball(f, 0.08, i % 2 ? '#ffd21f' : '#7a4a2a', 0, 0.04, 0, 1, 0.6, 1)
    const lf = ball(g, 0.12, '#4caf50', Math.cos(a) * r * 0.7, 1.15, Math.sin(a) * r * 0.5, 0.5, 1.4, 0.25); lf.rotation.z = Math.cos(a) * 0.8 }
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
