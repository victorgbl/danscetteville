// The "Pal" avatar: a round, friendly party-game look. A big soft head with a drawn face (eyes with an iris and a
// highlight, brows, a little nose, coloured lips), smooth helmet-like hair, a small rounded body, thin arms with ball
// hands and short legs with round shoes. Everything is made in code (no image files, nothing taken from any game).
//
// It is a drop-in replacement for the old blocky Classic() avatar: same options, same parts for the collision check
// (torso, head, armL, armR, handL, handR, legL, legR, soleL, soleR), same joints, same pose / walk / idle / speak /
// setFace / wear, and the same heights (feet at y 0, the face centred about 4.6 studs up, the mouth about 4.2), so every
// camera preset, effect and scene keeps working. Units are studs, Y is up, the character faces +Z.
import { T, D } from './core.js'

// ---------- small helpers ----------
function rng(seed) { let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8
  return t
}
const shade = (hex, k) => { const c = new T.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString() }
const mix = (a, b, k) => { const c = new T.Color(a); c.lerp(new T.Color(b), k); return '#' + c.getHexString() }
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/**
 * The soft party-game finish: a matte surface whose shadow side never goes dark (fill) and a gentle light rim round the
 * silhouette (rim), so the avatars look smooth and glowing instead of like hard plastic under the sun.
 */
export function softify(m, { rim = 0.32, fill = 0.24 } = {}) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: rim }; sh.uniforms.uFill = { value: fill }
    sh.fragmentShader = 'uniform float uRim;\nuniform float uFill;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `{
      float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
      float rimK = pow(1.0 - ndv, 2.4);
      outgoingLight += diffuseColor.rgb * uFill + mix(diffuseColor.rgb, vec3(1.0), 0.55) * rimK * uRim;
    }
    #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => `soft:${rim}:${fill}`
  return m
}
const vinyl = (o = {}) => { const { clearcoat, clearcoatRoughness, rim, fill, ...rest } = o; void clearcoat; void clearcoatRoughness; return softify(new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0, ...rest }), { rim, fill }) }

// ---------- proportions (studs) ----------
const HIP = 1.95           // hip joint height: long thin legs, a short body under a big head
const NECK = 2.02          // the torso is designed (and its clothes drawn) at this height, then squashed by TK
const TK = 0.74, TW = 0.93 // torso height and width factors: the real torso is about 1.5 tall and 1.3 wide
const HEAD_C = 2.55        // head centre above the hip -> about 4.5 above the feet
const HA = 0.9, HB = 1.0, HZ = 0.9 // head half-width, half-height, depth factor
const SHOULDER = [0.78, 1.19] // arm pivot x and height above the hip
const REST_OUT = 7         // degrees: arms hang a little away from the body

// ---------- the head ----------
/** A point on the head: polar angle th from the top (0..PI), angle around ph (0 = the face). out = extra distance outward. */
function headPoint(th, ph, out = 0) {
  const c = Math.cos(th), s = Math.sin(th), top = c >= 0
  const e = top ? 2 / 2.5 : 2 / 2.15 // a little squarer on top, rounder at the chin
  const y = (top ? HB : HB * 0.96) * Math.sign(c) * Math.abs(c) ** e
  const cheeks = 1 + 0.08 * Math.exp(-(((th - 2.05) / 0.42) ** 2)) - 0.05 * Math.max(0, c) ** 2, chin = 1 - 0.1 * sm(2.4, 3.1, th) // full cheeks and a wide soft jaw
  const rho = HA * cheeks * chin * Math.abs(s) ** e
  let x = rho * Math.sin(ph), z = rho * Math.cos(ph) * HZ
  if (out) { const L = Math.hypot(x, y, z) || 1; return new T.Vector3(x + (x / L) * out, y + (y / L) * out, z + (z / L) * out) }
  return new T.Vector3(x, y, z)
}
/** A grid surface over (th, ph) with a point function; returns a BufferGeometry with smooth normals. */
function gridGeo(NT, NP, fn, { uv = null, color = null } = {}) {
  const pos = [], uvs = [], col = [], idx = []
  for (let i = 0; i <= NT; i++) for (let k = 0; k <= NP; k++) {
    const p = fn(i / NT, k / NP); pos.push(p.x, p.y, p.z)
    if (uv) { const q = uv(p); uvs.push(q[0], q[1]) }
    if (color) { const c = color(i / NT, k / NP, p); col.push(c.r, c.g, c.b) }
  }
  for (let i = 0; i < NT; i++) for (let k = 0; k < NP; k++) { const a = i * (NP + 1) + k, b = a + 1, c = a + NP + 1, d = c + 1; idx.push(a, c, b, b, c, d) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  if (color) g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}
function fixSeam(g, NT, NP) { // average the normals where the grid wraps round (ph = -PI and PI), so no line shows
  const n = g.attributes.normal
  for (let i = 0; i <= NT; i++) { const a = i * (NP + 1), b = a + NP, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), L = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / L, y / L, z / L); n.setXYZ(b, x / L, y / L, z / L) }
}
const headGeo = () => { const g = gridGeo(64, 96, (u, v) => headPoint(u * Math.PI, v * 2 * Math.PI - Math.PI)); fixSeam(g, 64, 96); return g }
/** The face layer: the front of the head, a hair's breadth out, with the face drawn straight on (front projection). */
const FW = 0.9, FH = 1.0 // half-size of the face picture in studs (it covers the whole front of the head)
const faceGeo = () => gridGeo(48, 64, (u, v) => headPoint(0.12 + u * (Math.PI - 0.24), (v - 0.5) * 2.2, 0.004), { uv: (p) => [p.x / (2 * FW) + 0.5, p.y / (2 * FH) + 0.5] })

// ---------- the face: drawn smooth, like a party-game avatar ----------
export const PAL_FACES = ['neutral', 'smile', 'smirk', 'frown', 'sad', 'angry', 'determined', 'oh', 'talk', 'scream', 'shout', 'scared', 'freezing', 'cry', 'glasses', 'happy', 'sleep', 'grin', 'cute', 'wink', 'love', 'cool', 'worried', 'teeth', 'dizzy', 'epic', 'laugh', 'squint', 'bored', 'cat', 'tongue', 'stare', 'star', 'spiral', 'fang', 'lash', 'buck', 'shy', 'sharp', 'fangs', 'xd', 'shock', 'sweat', 'tear', 'shine', 'mad', 'blank', 'blink', 'eerie', 'still']
/**
 * Each face is eyes + brows + mouth + extras.
 * eyes: open | wide | small | squint | half | happy (^ ^) | closed (sleeping) | tight (> <) | wink | x | spiral | star | heart | sparkle | down | sad | angry | none
 * brows: flat | up | angry | sad | worried | none     mouth: see drawMouth()     extras: blush, tears, tear, sweat, glasses, shades, lashes
 */
const FACE_DEF = {
  neutral: ['open', 'flat', 'rest'], smile: ['open', 'flat', 'smile'], smirk: ['open', 'flat', 'smirk', { brow: 'one' }], frown: ['open', 'angry', 'frown'],
  sad: ['sad', 'sad', 'sad'], angry: ['angry', 'angry', 'frown'], determined: ['squint', 'angry', 'flat'], oh: ['wide', 'up', 'o'],
  talk: ['open', 'flat', 'talk'], scream: ['wide', 'up', 'scream'], shout: ['angry', 'angry', 'shout'], scared: ['small', 'worried', 'wavy', { sweat: 1 }],
  freezing: ['squint', 'worried', 'chatter', { blush: '#9fd0ff' }], cry: ['tight', 'sad', 'wail', { tears: 1 }], glasses: ['open', 'flat', 'smile', { glasses: 1 }],
  happy: ['happy', 'up', 'open', { blush: 1 }], sleep: ['closed', 'flat', 'small'], grin: ['open', 'up', 'grin'], cute: ['sparkle', 'up', 'smile', { blush: 1 }],
  wink: ['wink', 'up', 'smile'], love: ['heart', 'up', 'open', { blush: 1 }], cool: ['open', 'flat', 'smirk', { shades: 1 }], worried: ['open', 'worried', 'wavy'],
  teeth: ['open', 'worried', 'teeth'], dizzy: ['x', 'none', 'wavy'], epic: ['sparkle', 'angry', 'grin'], laugh: ['happy', 'up', 'laugh', { blush: 1 }],
  squint: ['squint', 'flat', 'rest'], bored: ['half', 'flat', 'flat'], cat: ['happy', 'up', 'cat', { blush: 1 }], tongue: ['wink', 'up', 'tongue'],
  stare: ['small', 'flat', 'flat'], star: ['star', 'up', 'open'], spiral: ['spiral', 'none', 'wavy'], fang: ['open', 'up', 'fang'],
  lash: ['open', 'flat', 'smile', { lashes: 1 }], buck: ['open', 'up', 'buck'], shy: ['down', 'worried', 'small', { blush: 1 }], sharp: ['angry', 'angry', 'sharp'],
  fangs: ['open', 'up', 'fangs'], xd: ['tight', 'up', 'laugh'], shock: ['wide', 'up', 'o2'], sweat: ['open', 'worried', 'grin', { sweat: 1 }],
  tear: ['sad', 'sad', 'sad', { tear: 1 }], shine: ['sparkle', 'up', 'smile'], mad: ['angry', 'angry', 'teeth'], blank: ['open', 'none', 'none'], blink: ['closed', 'flat', 'rest'],
  eerie: ['small', 'flat', 'grin'] /* horror: pinpoint eyes over a wide fixed smile */, still: ['open', 'flat', 'flat'] /* a blank, serious stare */,
}
/** Faces whose mouth can follow the voice (the others already hold their mouth open in a shape). */
const LIPSYNC = new Set(['neutral', 'smile', 'smirk', 'frown', 'sad', 'angry', 'determined', 'oh', 'talk', 'freezing', 'glasses', 'happy', 'sleep', 'cute', 'wink', 'love', 'cool', 'worried', 'squint', 'bored', 'stare', 'star', 'shy', 'lash', 'tear', 'shine', 'sweat', 'grin', 'epic', 'fang', 'fangs', 'buck', 'blink', 'shock', 'scared', 'dizzy', 'spiral', 'tongue', 'cat', 'laugh', 'xd', 'mad', 'teeth'])
const EYE_X = 0.3, EYE_Y = -0.02, BROW_Y = 0.21, NOSE_Y = -0.21, MOUTH_Y = -0.45

/**
 * Draw one face onto a canvas covering the front of the head (x -0.9..0.9, y -1..1 in studs).
 * look: { skin, iris, brow, lips, eyeSize, eyeGap, mouthWide, nose: 'dot'|'curve'|'button', mole, freckles, lashes, glasses, shades, moustache, beard }
 */
function drawFace(g, W, H, name, look, talk, blink) {
  const k = W / (2 * FW), X = (x) => W / 2 + x * k, Y = (y) => H / 2 - y * k, R = (r) => r * k
  const [eyes0, brows, mouth0, ex = {}] = FACE_DEF[name] ?? FACE_DEF.neutral
  const eyes = blink && ['open', 'wide', 'small', 'down', 'sparkle', 'sad', 'angry', 'squint'].includes(eyes0) ? 'closed' : eyes0
  const ink = '#1d1714', skinD = shade(look.skin, 0.72), es = look.eyeSize ?? 1, gap = EYE_X * (look.eyeGap ?? 1)
  g.lineCap = 'round'; g.lineJoin = 'round'
  const stroke = (w, c = ink) => { g.lineWidth = R(w); g.strokeStyle = c; g.stroke() }
  const fill = (c) => { g.fillStyle = c; g.fill() }
  const ell = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(X(x), Y(y), R(rx), R(ry), rot, 0, Math.PI * 2) }
  const path = (pts, close = false) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); if (close) g.closePath() }
  const quad = (a, c, b) => { g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.quadraticCurveTo(X(c[0]), Y(c[1]), X(b[0]), Y(b[1])) }
  const star = (x, y, r, n = 5, inner = 0.45) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, rr = i % 2 ? r * inner : r; const px = X(x) + Math.cos(a) * R(rr), py = Y(y) + Math.sin(a) * R(rr); i ? g.lineTo(px, py) : g.moveTo(px, py) } g.closePath() }
  const heart = (x, y, r) => { g.beginPath(); const px = X(x), py = Y(y), s = R(r); g.moveTo(px, py + s * 0.9); g.bezierCurveTo(px - s * 1.6, py - s * 0.2, px - s * 0.7, py - s * 1.3, px, py - s * 0.5); g.bezierCurveTo(px + s * 0.7, py - s * 1.3, px + s * 1.6, py - s * 0.2, px, py + s * 0.9); g.closePath() }

  // ---- extras under the features: cheeks, freckles, a mole
  if (ex.blush) { for (const s of [-1, 1]) { const gr = g.createRadialGradient(X(s * 0.47), Y(-0.2), 0, X(s * 0.47), Y(-0.2), R(0.17)); const bc = ex.blush === 1 ? '255,120,140' : '120,180,255'; gr.addColorStop(0, `rgba(${bc},0.55)`); gr.addColorStop(1, `rgba(${bc},0)`); g.fillStyle = gr; g.fillRect(X(s * 0.47) - R(0.2), Y(-0.2) - R(0.2), R(0.4), R(0.4)) } }
  if (look.freckles) { g.fillStyle = shade(look.skin, 0.68); for (const s of [-1, 1]) for (const [dx, dy] of [[0, 0], [0.07, 0.04], [0.1, -0.04], [-0.05, -0.05], [0.04, -0.09]]) { ell(s * (0.42 + dx), -0.16 + dy, 0.017, 0.017); g.fill() } }
  if (look.mole) { ell(look.mole[0], look.mole[1], 0.022, 0.022); fill('#4a3328') }

  // ---- eyes
  const iris = look.iris ?? '#3a2a20'
  const openEye = (s, { rx = 0.112, ry = 0.15, ir = 0.094, look: lk = [0, 0], lid = 0, lidTilt = 0, hl = 1, scale = 1 } = {}) => {
    const x = s * gap, y = EYE_Y; rx *= es * scale; ry *= es * scale; ir *= es * scale
    g.save(); ell(x, y, rx, ry); g.clip()
    g.fillStyle = '#ffffff'; g.fillRect(X(x - rx) - 2, Y(y + ry) - 2, R(2 * rx) + 4, R(2 * ry) + 4)
    const ix = x + lk[0] * rx * 0.45, iy = y + lk[1] * ry * 0.45 - ry * 0.08
    ell(ix, iy, ir, ir * 1.12); fill(iris); ell(ix, iy, ir * 0.55, ir * 0.62); fill('#0d0a09')
    if (hl) { ell(ix - ir * 0.38, iy + ir * 0.42, ir * 0.3 * hl, ir * 0.3 * hl); fill('#ffffff'); if (hl > 1) { ell(ix + ir * 0.35, iy - ir * 0.4, ir * 0.16 * hl, ir * 0.16 * hl); fill('#ffffff') } }
    // the upper lid shades the white a little
    const gr = g.createLinearGradient(0, Y(y + ry), 0, Y(y + ry * 0.2)); gr.addColorStop(0, 'rgba(60,40,30,0.25)'); gr.addColorStop(1, 'rgba(60,40,30,0)'); g.fillStyle = gr; g.fillRect(X(x - rx), Y(y + ry), R(2 * rx), R(ry * 0.8))
    if (lid) { g.fillStyle = look.skin; g.beginPath(); const yy = y + ry - lid * 2 * ry; g.moveTo(X(x - rx * 1.2), Y(yy + s * lidTilt * ry)); g.lineTo(X(x + rx * 1.2), Y(yy - s * lidTilt * ry)); g.lineTo(X(x + rx * 1.2), Y(y + ry * 1.5)); g.lineTo(X(x - rx * 1.2), Y(y + ry * 1.5)); g.closePath(); g.fill() }
    g.restore()
    // outline: thin all round, a heavier upper lash line
    ell(x, y, rx, ry); stroke(0.018, '#2a1d17')
    if (lid) { const yy = y + ry - lid * 2 * ry; path([[x - rx * 0.98, yy + s * lidTilt * ry * 0.98], [x + rx * 0.98, yy - s * lidTilt * ry * 0.98]]); stroke(0.034) }
    else { g.beginPath(); g.ellipse(X(x), Y(y), R(rx), R(ry), 0, Math.PI * 1.08, Math.PI * 1.92); stroke(0.036) }
    if (ex.lashes || look.lashes) { for (const a of [-0.5, -0.15, 0.2]) { const ax = x + s * (rx * 0.75 + 0.01), ay = y + ry * (0.55 + a * 0.5); path([[ax, ay], [ax + s * 0.07, ay + 0.04 + a * 0.06]]); stroke(0.022) } }
  }
  const arc = (s, up = true, w = 0.032) => { const x = s * gap; quad([x - 0.11 * es, EYE_Y - (up ? 0.03 : -0.02)], [x, EYE_Y + (up ? 0.11 : -0.09)], [x + 0.11 * es, EYE_Y - (up ? 0.03 : -0.02)]); stroke(w) }
  for (const s of [-1, 1]) {
    const e = eyes === 'wink' ? (s > 0 ? 'happy' : 'open') : eyes
    if (e === 'open') openEye(s)
    else if (e === 'wide') openEye(s, { rx: 0.13, ry: 0.17, ir: 0.06 })
    else if (e === 'small') openEye(s, { ir: 0.045, hl: 0.8 })
    else if (e === 'down') openEye(s, { look: [s * -0.2, -1], lid: 0.28 })
    else if (e === 'sparkle') openEye(s, { ir: 0.1, hl: 1.7, scale: 1.08 })
    else if (e === 'squint') openEye(s, { lid: 0.42, ry: 0.13 })
    else if (e === 'half') openEye(s, { lid: 0.5, look: [0, -0.3] })
    else if (e === 'sad') openEye(s, { lid: 0.3, lidTilt: -0.35, look: [0, -0.2], hl: 1.3 })
    else if (e === 'angry') openEye(s, { lid: 0.38, lidTilt: 0.5 })
    else if (e === 'happy') arc(s, true, 0.038)
    else if (e === 'closed') arc(s, false, 0.03)
    else if (e === 'tight') { const x = s * gap; path([[x + s * 0.1, EYE_Y + 0.08], [x - s * 0.08, EYE_Y], [x + s * 0.1, EYE_Y - 0.08]]); stroke(0.036) }
    else if (e === 'x') { const x = s * gap; path([[x - 0.08, EYE_Y + 0.08], [x + 0.08, EYE_Y - 0.08]]); stroke(0.034); path([[x - 0.08, EYE_Y - 0.08], [x + 0.08, EYE_Y + 0.08]]); stroke(0.034) }
    else if (e === 'spiral') { const x = s * gap; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i * 0.3 * s, r = 0.004 + i * 0.0021; const px = X(x + Math.cos(a) * r), py = Y(EYE_Y + Math.sin(a) * r); i ? g.lineTo(px, py) : g.moveTo(px, py) } stroke(0.022) }
    else if (e === 'star') { star(s * gap, EYE_Y, 0.15); fill('#ffd21f'); stroke(0.02, '#b8860b') }
    else if (e === 'heart') { heart(s * gap, EYE_Y + 0.02, 0.1); fill('#ff3d7f'); stroke(0.016, '#a01848') }
  }
  // ---- glasses and shades drawn on the face
  if (ex.glasses || look.glasses) { const gc = typeof look.glasses === 'string' ? look.glasses : '#2a2a30'; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(X(s * gap - 0.19), Y(EYE_Y + 0.17), R(0.38), R(0.32), R(0.1)); stroke(0.035, gc) } path([[-gap + 0.19, EYE_Y + 0.04], [gap - 0.19, EYE_Y + 0.04]]); stroke(0.03, gc) }
  if (ex.shades || look.shades) { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * 0.05), Y(EYE_Y + 0.13)); g.lineTo(X(s * 0.5), Y(EYE_Y + 0.15)); g.quadraticCurveTo(X(s * 0.47), Y(EYE_Y - 0.17), X(s * 0.26), Y(EYE_Y - 0.15)); g.quadraticCurveTo(X(s * 0.06), Y(EYE_Y - 0.12), X(s * 0.05), Y(EYE_Y + 0.13)); fill('#141418'); stroke(0.02, '#000') ; ell(s * 0.37, EYE_Y + 0.07, 0.05, 0.025, -0.3); fill('rgba(255,255,255,0.55)') } path([[-0.5, EYE_Y + 0.15], [0.5, EYE_Y + 0.15]]); stroke(0.035, '#141418') }

  // ---- brows (the hair colour)
  const bc = look.brow ?? '#3a2a20', bw = 0.034
  const brow = (s, inY, outY, mid = 0.03) => { const x0 = s * (gap - 0.12), x1 = s * (gap + 0.14); quad([x0, BROW_Y + inY], [(x0 + x1) / 2, BROW_Y + Math.max(inY, outY) + mid], [x1, BROW_Y + outY]); stroke(bw, bc) }
  for (const s of [-1, 1]) {
    if (brows === 'flat') brow(s, 0, -0.01)
    else if (brows === 'up') brow(s, 0.05, 0.04, 0.05)
    else if (brows === 'angry') brow(s, -0.07, 0.06, 0)
    else if (brows === 'sad' || brows === 'worried') brow(s, 0.07, -0.04, brows === 'worried' ? 0.01 : 0)
    else if (brows === 'one') brow(s, s > 0 ? 0.07 : -0.01, s > 0 ? 0.06 : -0.02, s > 0 ? 0.05 : 0.02)
  }
  // ---- nose: a small soft shape, like the default party-game nose
  const nose = look.nose ?? 'curve'
  if (nose === 'curve') { quad([-0.065, NOSE_Y + 0.02], [0, NOSE_Y - 0.07], [0.065, NOSE_Y + 0.02]); stroke(0.03, skinD) }
  else if (nose === 'button') { ell(0, NOSE_Y, 0.07, 0.05); fill(shade(look.skin, 0.9)); quad([-0.05, NOSE_Y - 0.01], [0, NOSE_Y - 0.05], [0.05, NOSE_Y - 0.01]); stroke(0.018, skinD) }
  else if (nose === 'dot') { ell(-0.03, NOSE_Y, 0.014, 0.012); fill(skinD); ell(0.03, NOSE_Y, 0.014, 0.012); fill(skinD) }
  // ---- moustache / beard drawn on the face
  const hc = look.facial ?? bc
  if (look.beard) { g.beginPath(); g.moveTo(X(-0.62), Y(-0.05)); g.quadraticCurveTo(X(-0.6), Y(-0.85), X(0), Y(-0.92)); g.quadraticCurveTo(X(0.6), Y(-0.85), X(0.62), Y(-0.05)); g.lineTo(X(0.5), Y(-0.1)); g.quadraticCurveTo(X(0.42), Y(-0.6), X(0), Y(-0.66)); g.quadraticCurveTo(X(-0.42), Y(-0.6), X(-0.5), Y(-0.1)); g.closePath(); fill(hc) }

  // ---- the mouth
  const lips = look.lips ?? '#d9605a', lipsD = shade(lips, 0.7), mw = 0.17 * (look.mouthWide ?? 1), my = MOUTH_Y
  const openMouth = (w, h, { teeth = true, tongue = true, round = false, sadShape = false, cy = my } = {}) => {
    g.beginPath()
    if (round) g.ellipse(X(0), Y(cy), R(w), R(h), 0, 0, Math.PI * 2)
    else if (sadShape) { g.moveTo(X(-w), Y(cy - h * 0.6)); g.quadraticCurveTo(X(0), Y(cy + h * 1.6), X(w), Y(cy - h * 0.6)); g.quadraticCurveTo(X(0), Y(cy - h * 0.9), X(-w), Y(cy - h * 0.6)) }
    else { g.moveTo(X(-w), Y(cy + h * 0.45)); g.quadraticCurveTo(X(0), Y(cy + h * 0.65), X(w), Y(cy + h * 0.45)); g.quadraticCurveTo(X(w * 0.95), Y(cy - h * 1.3), X(0), Y(cy - h * 1.15)); g.quadraticCurveTo(X(-w * 0.95), Y(cy - h * 1.3), X(-w), Y(cy + h * 0.45)) }
    g.closePath(); g.save(); fill('#5a1a1e'); g.clip()
    if (tongue) { ell(0, cy - h * 0.95, w * 0.62, h * 0.55); fill('#ef7d8a') }
    if (teeth) { g.fillStyle = '#ffffff'; g.fillRect(X(-w), Y(cy + h * 1.2), R(2 * w), R(h * (round ? 0.55 : 0.6))) }
    g.restore(); stroke(0.026, lipsD)
  }
  const line = (pts, w = 0.032) => { path(pts); stroke(w, lipsD) }
  const lipLine = (a, c, b, w = 0.034) => { quad(a, c, b); stroke(w, lipsD) }
  let m = mouth0
  if (talk && LIPSYNC.has(name) && !['open', 'laugh', 'scream', 'shout', 'wail', 'o2', 'tongue'].includes(m)) m = 'talk:' + talk.level + talk.shape
  if (m.startsWith('talk:')) {
    const lv = Number(m[5]), sh = m.slice(6), w = mw * (sh === 'wide' ? 1.12 : sh === 'round' ? 0.62 : 0.9), h = [0.02, 0.045, 0.075, 0.105][lv] * (sh === 'round' ? 1.25 : 1)
    openMouth(w, h, { round: sh === 'round', teeth: lv >= 2 && sh !== 'round', tongue: lv >= 2 })
  }
  else if (m === 'rest') lipLine([-mw * 0.85, my + 0.02], [0, my - 0.03], [mw * 0.85, my + 0.02])
  else if (m === 'smile') lipLine([-mw, my + 0.05], [0, my - 0.08], [mw, my + 0.05], 0.038)
  else if (m === 'smirk') lipLine([-mw * 0.8, my - 0.01], [mw * 0.1, my - 0.05], [mw, my + 0.06])
  else if (m === 'flat') line([[-mw * 0.75, my], [mw * 0.75, my]])
  else if (m === 'small') { ell(0, my, 0.05, 0.035); fill('#7a2a2e'); stroke(0.02, lipsD) }
  else if (m === 'o') { ell(0, my - 0.02, 0.07, 0.085); fill('#5a1a1e'); stroke(0.026, lipsD) }
  else if (m === 'o2') openMouth(0.1, 0.11, { round: true, teeth: false })
  else if (m === 'frown') lipLine([-mw * 0.8, my - 0.05], [0, my + 0.04], [mw * 0.8, my - 0.05])
  else if (m === 'sad') lipLine([-mw * 0.7, my - 0.06], [0, my + 0.05], [mw * 0.7, my - 0.06])
  else if (m === 'open') openMouth(mw * 1.05, 0.09)
  else if (m === 'laugh') openMouth(mw * 1.2, 0.12)
  else if (m === 'scream') openMouth(0.13, 0.16, { round: true, teeth: false, cy: my - 0.04 })
  else if (m === 'shout') openMouth(mw * 1.15, 0.12, { sadShape: true, tongue: true, teeth: true })
  else if (m === 'wail') openMouth(mw * 1.0, 0.1, { sadShape: true, teeth: false })
  else if (m === 'wavy') { g.beginPath(); for (let i = 0; i <= 24; i++) { const x = -mw * 0.9 + (i / 24) * mw * 1.8; const yy = my + Math.sin((i / 24) * Math.PI * 3) * 0.025; i ? g.lineTo(X(x), Y(yy)) : g.moveTo(X(x), Y(yy)) } stroke(0.03, lipsD) }
  else if (m === 'grin' || m === 'teeth' || m === 'chatter' || m === 'sharp') {
    const w = mw * (m === 'grin' ? 1.15 : 1.05), h = 0.075, top = my + (m === 'grin' ? 0.04 : 0.035), bot = my - (m === 'grin' ? 0.09 : 0.04)
    g.beginPath(); g.moveTo(X(-w), Y(top)); g.quadraticCurveTo(X(0), Y(top - (m === 'grin' ? 0.03 : 0)), X(w), Y(top)); g.quadraticCurveTo(X(w * 0.9), Y(bot), X(0), Y(bot)); g.quadraticCurveTo(X(-w * 0.9), Y(bot), X(-w), Y(top)); g.closePath()
    g.save(); fill('#ffffff'); g.clip(); g.strokeStyle = '#c9c2bc'; g.lineWidth = R(0.012)
    if (m === 'sharp') { g.fillStyle = '#5a1a1e'; g.beginPath(); for (let i = 0; i <= 8; i++) { const x = -w + (i / 8) * 2 * w; g.lineTo(X(x), Y(i % 2 ? (top + bot) / 2 - 0.03 : (top + bot) / 2 + 0.01)) } g.lineTo(X(w), Y(bot - 0.1)); g.lineTo(X(-w), Y(bot - 0.1)); g.closePath(); g.fill() }
    else { path([[-w, (top + bot) / 2 + (m === 'grin' ? 0.005 : 0)], [w, (top + bot) / 2]]); g.stroke(); for (const x of [-0.5, -0.17, 0.17, 0.5]) { path([[x * w, top + 0.02], [x * w, bot - 0.02]]); g.stroke() } }
    g.restore(); g.beginPath(); g.moveTo(X(-w), Y(top)); g.quadraticCurveTo(X(0), Y(top - (m === 'grin' ? 0.03 : 0)), X(w), Y(top)); g.quadraticCurveTo(X(w * 0.9), Y(bot), X(0), Y(bot)); g.quadraticCurveTo(X(-w * 0.9), Y(bot), X(-w), Y(top)); g.closePath(); stroke(0.026, lipsD); void h
  }
  else if (m === 'cat') { for (const s of [-1, 1]) { quad([0, my + 0.03], [s * 0.05, my - 0.06], [s * 0.11, my + 0.02]); stroke(0.03, lipsD) } }
  else if (m === 'tongue') { lipLine([-mw, my + 0.04], [0, my - 0.06], [mw, my + 0.04]); ell(0.03, my - 0.07, 0.065, 0.075); fill('#ef7d8a'); stroke(0.018, '#b84c5c'); path([[0.03, my - 0.02], [0.03, my - 0.09]]); stroke(0.012, '#b84c5c') }
  else if (m === 'fang' || m === 'fangs' || m === 'buck') {
    lipLine([-mw, my + 0.05], [0, my - 0.08], [mw, my + 0.05], 0.034)
    const tooth = (x, y, w, h, pointed) => { g.beginPath(); g.moveTo(X(x - w), Y(y)); if (pointed) g.lineTo(X(x), Y(y - h)); else { g.lineTo(X(x - w), Y(y - h)); g.lineTo(X(x + w), Y(y - h)) } g.lineTo(X(x + w), Y(y)); g.closePath(); fill('#ffffff'); stroke(0.012, '#9a8f88') }
    if (m === 'fang') tooth(0.07, my - 0.035, 0.03, 0.06, true)
    else if (m === 'fangs') { tooth(-0.08, my - 0.03, 0.03, 0.06, true); tooth(0.08, my - 0.03, 0.03, 0.06, true) }
    else { tooth(-0.032, my - 0.045, 0.03, 0.07, false); tooth(0.032, my - 0.045, 0.03, 0.07, false) }
  }
  if (look.moustache) { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(0), Y(my + 0.1)); g.quadraticCurveTo(X(s * 0.12), Y(my + 0.16), X(s * 0.24), Y(my + 0.05)); g.quadraticCurveTo(X(s * 0.12), Y(my + 0.08), X(0), Y(my + 0.06)); g.closePath(); fill(hc) } }
  // ---- extras over the features
  const drop = (x, y, r, c, lc) => { g.beginPath(); g.moveTo(X(x), Y(y + r * 1.8)); g.quadraticCurveTo(X(x + r * 1.1), Y(y), X(x), Y(y - r)); g.quadraticCurveTo(X(x - r * 1.1), Y(y), X(x), Y(y + r * 1.8)); fill(c); stroke(0.012, lc) }
  if (ex.tears) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * gap), Y(EYE_Y - 0.05)); g.quadraticCurveTo(X(s * (gap + 0.06)), Y(-0.35), X(s * (gap + 0.04)), Y(-0.7)); stroke(0.07, 'rgba(120,200,255,0.85)') }
  if (ex.tear) drop(gap + 0.04, -0.2, 0.05, 'rgba(140,210,255,0.95)', '#4a9bd6')
  if (ex.sweat) drop(0.62, 0.42, 0.07, 'rgba(160,215,255,0.95)', '#4a9bd6')
}
const FACE_CACHE = new Map()
function faceTexture(name, look, talk, blink) {
  const key = `${look.key}|${name}|${talk ? talk.level + talk.shape : ''}|${blink ? 1 : 0}`
  if (FACE_CACHE.has(key)) return FACE_CACHE.get(key)
  const t = canvasTex(460, 512, (g, w, h) => drawFace(g, w, h, name, look, talk, blink))
  if (FACE_CACHE.size > 600) FACE_CACHE.clear()
  FACE_CACHE.set(key, t); return t
}

// ---------- hair: smooth sculpted shapes ----------
/**
 * Hair styles. Hairlines are polar angles (radians from the top): front (the fringe), side (over the ears), back (the nape).
 * thick = how far the hair stands off the head; part = side parting tilt of the fringe; scallop = a scalloped fringe;
 * hang = hair below the jaw falls straight down to this height (head-local y); bump = soft curls.
 */
export const HAIR_STYLES = {
  short: { front: 1.08, side: 1.62, back: 2.15, thick: 0.15, top: 0.2, scallop: 0.03 },
  swept: { front: 1.0, side: 1.64, back: 2.15, thick: 0.15, top: 0.2, part: 0.24, quiff: 0.16 },
  messy: { front: 1.1, side: 1.68, back: 2.2, thick: 0.17, top: 0.2, scallop: 0.09, bump: 0.035 },
  spiky: { front: 1.04, side: 1.6, back: 2.1, thick: 0.13, top: 0.1, spikes: 9 },
  buzz: { front: 0.86, side: 1.62, back: 2.1, thick: 0.03, top: 0.0, dark: 0.85 },
  bob: { front: 1.2, side: 2.3, back: 2.4, thick: 0.17, top: 0.18, hang: -0.62, fringe: 1 },
  long: { front: 1.16, side: 2.3, back: 2.4, thick: 0.16, top: 0.18, hang: -1.75, part: 0.16, fringe: 1 },
  bun: { front: 1.04, side: 1.7, back: 2.1, thick: 0.11, top: 0.1, bun: 'top', part: 0.12 },
  ponytail: { front: 1.08, side: 1.72, back: 2.1, thick: 0.11, top: 0.1, pony: 1, scallop: 0.04 },
  pigtails: { front: 1.14, side: 1.75, back: 2.1, thick: 0.11, top: 0.1, pig: 1, fringe: 1 },
  afro: { front: 0.86, side: 1.65, back: 2.1, thick: 0.42, top: 0.12, bump: 0.06 },
  curly: { front: 1.02, side: 2.05, back: 2.25, thick: 0.2, top: 0.1, bump: 0.045, bumpF: 8, hang: -0.4, scallop: 0.06 },
  mohawk: { front: 0.9, side: 1.62, back: 2.1, thick: 0.02, top: 0, dark: 0.8, crest: 1 },
  balding: { front: 1.4, side: 1.6, back: 2.12, thick: 0.05, top: -0.05, crown: 0.95 },
  none: null,
}
function buildHair(hair) {
  const g = new T.Group(); g.userData.parts = []
  const st = hair && HAIR_STYLES[hair.style] !== undefined ? HAIR_STYLES[hair.style] : HAIR_STYLES[hair?.style] ?? HAIR_STYLES.short
  if (!hair || hair.style === 'none' || !st) return g
  const base = new T.Color(hair.color ?? '#3a2620'), r = rng(hair.seed ?? 7), ph0 = r() * 6
  const m = vinyl({ vertexColors: true, roughness: 0.45, side: T.DoubleSide, fill: 0.2, rim: 0.4 })
  const dark = st.dark ?? 1
  // the hairline round the head (front at ph 0)
  const edge = (ph) => {
    const a = Math.abs(ph)
    let e = st.front + (st.side - st.front) * sm(0.55, 1.35, a) + (st.back - st.side) * sm(1.9, 2.8, a)
    if (st.part) e += st.part * Math.sin(ph) * (1 - sm(0.9, 1.4, a)) // a side parting: the fringe slants
    if (st.scallop) e += st.scallop * Math.abs(Math.sin(ph * 5 + ph0)) * (1 - sm(1.2, 1.6, a) * 0.5)
    if (st.fringe) e += 0.05 * Math.abs(Math.sin(ph * 7)) * (1 - sm(0.6, 0.9, a))
    if (st.pig || st.hang) e += 0.0
    return e
  }
  const NT = 70, NP = 120
  const thickAt = (th, ph) => {
    let t = st.thick + st.top * Math.max(0, Math.cos(th)) ** 2
    if (st.quiff) t += st.quiff * Math.exp(-(((th - 0.55) / 0.35) ** 2)) * Math.exp(-(((ph + 0.35) / 0.6) ** 2))
    if (st.bump) { const f = st.bumpF ?? 12; t += st.bump * (Math.sin(th * f * 1.15 + ph0) * Math.sin(ph * f + ph0 * 2) + 1) }
    if (st.crown) t *= sm(st.crown - 0.15, st.crown + 0.15, th) // a bald crown
    return t
  }
  const pt = (u, v) => {
    const ph = v * 2 * Math.PI - Math.PI, e = edge(ph)
    // rows: 0..0.94 cover the scalp out to the hairline, the last rows roll the edge back onto the head
    const th = u < 0.94 ? (u / 0.94) * e : e, roll = u < 0.94 ? 1 : 1 - (u - 0.94) / 0.06 * 0.92
    let p = headPoint(th, ph, thickAt(th, ph) * roll * (0.35 + 0.65 * sm(0, 0.3, e - th)) + 0.012)
    if (st.hang && th > Math.PI / 2) { // below the widest point the hair falls straight down
      const q = headPoint(Math.PI / 2, ph, thickAt(Math.PI / 2, ph) * roll + 0.012), f = (th - Math.PI / 2) / Math.max(0.01, e - Math.PI / 2)
      const back = Math.abs(ph) > 1.1 ? 1 : sm(0.6, 1.1, Math.abs(ph)) // only the sides and the back hang long
      const yEnd = Math.max(st.hang, -0.62) + (st.hang - Math.max(st.hang, -0.62)) * back
      const flare = 1 + 0.06 * f
      p = new T.Vector3(q.x * flare, q.y + (yEnd - q.y) * f, q.z * flare - (Math.abs(ph) > 1.4 ? 0.04 * f : 0))
      if (u >= 0.94) p.multiplyScalar(1 - (1 - roll) * 0.08)
    }
    if (st.cut && st.cut(ph)) p.y = Math.max(p.y, 0)
    return p
  }
  const geo = gridGeo(NT, NP, pt, { color: (u, v) => { const ph = v * 2 * Math.PI - Math.PI, k = (0.82 + 0.18 * (1 - u)) * dark * (1 - 0.06 * Math.abs(Math.sin(ph * 9 + ph0)) * (st.bump ? 0 : 1)); return new T.Color(base.r * k, base.g * k, base.b * k) } })
  fixSeam(geo, NT, NP)
  const shell = new T.Mesh(geo, m); shell.castShadow = true; g.add(shell)
  if (st.crest) { const c = new T.Mesh(new T.CapsuleGeometry(0.11, 1.0, 6, 12), m.clone()); c.material.vertexColors = false; c.material.color = base; c.rotation.x = Math.PI / 2; c.scale.set(1, 1, 1.8); c.position.set(0, 0.98, -0.1); c.rotation.x = Math.PI / 2 - 0.25; g.add(c) }
  const solid = vinyl({ color: base, roughness: 0.45, fill: 0.2, rim: 0.4 })
  const ball = (rad, x, y, z, sx = 1, sy = 1, sz = 1) => { const b = new T.Mesh(new T.SphereGeometry(rad, 24, 16), solid); b.position.set(x, y, z); b.scale.set(sx, sy, sz); b.castShadow = true; g.add(b); return b }
  if (st.bun === 'top') ball(0.34, 0, 1.12, -0.18, 1, 0.9, 1)
  if (st.pony) { const curve = new T.CatmullRomCurve3([new T.Vector3(0, 0.55, -0.85), new T.Vector3(0, 0.35, -1.12), new T.Vector3(0, -0.2, -1.12), new T.Vector3(0, -0.75, -1.0)]); const tg = new T.TubeGeometry(curve, 24, 0.2, 14, false); const pa = tg.attributes.position; for (let i = 0; i < pa.count; i++) { const v = new T.Vector3().fromBufferAttribute(pa, i); const tt = (0.55 - v.y) / 1.3; const k = 1 - Math.min(1, Math.max(0, tt)) * 0.55; const c = curve.getPoint(Math.min(1, Math.max(0, tt))); v.sub(c).multiplyScalar(k).add(c); pa.setXYZ(i, v.x, v.y, v.z) } tg.computeVertexNormals(); const pm = new T.Mesh(tg, solid); pm.castShadow = true; g.add(pm); ball(0.1, 0, 0.55, -0.86).material = vinyl({ color: hair.tie ?? '#ff5fb0' }) }
  if (st.pig) for (const s of [-1, 1]) { ball(0.26, s * 0.98, -0.05, -0.2, 0.9, 1.25, 0.9); const tie = ball(0.08, s * 0.9, 0.22, -0.18); tie.material = vinyl({ color: hair.tie ?? '#ff5fb0' }) }
  if (st.spikes) for (let i = 0; i < st.spikes; i++) { const a = (i / st.spikes) * Math.PI * 1.6 - Math.PI * 0.8, th = 0.35 + 0.25 * Math.abs(Math.sin(i * 1.7)), p = headPoint(th, a, 0.08), n = p.clone().normalize(); const cone = new T.Mesh(new T.ConeGeometry(0.17, 0.45, 12), solid); cone.position.copy(p).addScaledVector(n, 0.12); cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n.add(new T.Vector3(0, 0.6, -0.3)).normalize()); cone.castShadow = true; g.add(cone) }
  return g
}

// ---------- clothes ----------
/** The shirt picture wrapped round the torso: u goes round (front at 0.5), v from the bottom of the hips (0) to the neck (1). */
const TORSO_Y0 = -0.24, TORSO_Y1 = NECK + 0.02, WAIST = 0.36 // where the trousers stop (above the hip joint)
const vOf = (y) => (y - TORSO_Y0) / (TORSO_Y1 - TORSO_Y0)
function torsoTexture(top, pants, skin) {
  const c = top.color ?? '#3d6fd6', inner = top.inner ?? '#f4f4f4', pc = pants.color ?? '#2b3550', kind = top.kind ?? 'tee', r = rng(top.seed ?? 3)
  return canvasTex(1024, 512, (g, w, h) => {
    const Yv = (y) => h * (1 - vOf(y)), front = w / 2
    g.fillStyle = c; g.fillRect(0, 0, w, h)
    const fx = (u) => front + u * w // u in turns from the front (-0.5..0.5)
    if (kind === 'plaid') { for (let i = 0; i < w; i += 46) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(i, 0, 18, h); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(i + 28, 0, 5, h) } for (let j = 0; j < h; j += 46) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, j, w, 18); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, j + 28, w, 5) } }
    if (kind === 'stripes' || (kind === 'denim' && top.stripes)) { g.fillStyle = kind === 'stripes' ? inner : shade(inner, 0.75); for (let y = Yv(NECK); y < h; y += 44) g.fillRect(0, y, w, 18) }
    if (kind === 'tee' || kind === 'stripes' || kind === 'letter') { g.strokeStyle = shade(c, 0.72); g.lineWidth = 10; g.beginPath(); g.ellipse(front, Yv(NECK + 0.05), w * 0.07, h * 0.1, 0, 0, Math.PI); g.stroke() }
    if (kind === 'hoodie' || kind === 'zip') {
      g.fillStyle = shade(c, 0.86); g.beginPath(); g.ellipse(front, Yv(NECK + 0.02), w * 0.12, h * 0.14, 0, 0, Math.PI); g.fill() // the hood lying round the neck
      g.strokeStyle = '#f2f2f2'; g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(fx(s * 0.025), Yv(NECK - 0.15)); g.lineTo(fx(s * 0.03), Yv(NECK - 0.6)); g.stroke() }
      if (kind === 'hoodie') { g.strokeStyle = shade(c, 0.7); g.lineWidth = 6; g.beginPath(); g.roundRect(fx(-0.09), Yv(1.05), w * 0.18, h * 0.16, 14); g.stroke() }
      else { g.strokeStyle = '#dcdfe6'; g.lineWidth = 8; g.beginPath(); g.moveTo(front, Yv(NECK - 0.1)); g.lineTo(front, Yv(WAIST)); g.stroke() }
    }
    if (kind === 'jacket' || kind === 'denim' || kind === 'suit') {
      g.fillStyle = inner; g.beginPath(); g.moveTo(fx(-0.06), Yv(NECK + 0.05)); g.lineTo(fx(0.06), Yv(NECK + 0.05)); g.lineTo(fx(kind === 'suit' ? 0.0 : 0.05), Yv(kind === 'suit' ? 0.9 : WAIST)); g.lineTo(fx(kind === 'suit' ? 0.0 : -0.05), Yv(kind === 'suit' ? 0.9 : WAIST)); g.closePath(); g.fill()
      if (kind === 'suit') { g.fillStyle = top.tie ?? '#c0283a'; g.beginPath(); g.moveTo(fx(-0.012), Yv(NECK)); g.lineTo(fx(0.012), Yv(NECK)); g.lineTo(fx(0.02), Yv(1.15)); g.lineTo(front, Yv(1.0)); g.lineTo(fx(-0.02), Yv(1.15)); g.closePath(); g.fill() }
      g.strokeStyle = shade(c, 0.6); g.lineWidth = 8; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(fx(s * 0.06), Yv(NECK + 0.05)); g.lineTo(fx(s * 0.03), Yv(1.2)); g.lineTo(fx(s * (kind === 'suit' ? 0.004 : 0.05)), Yv(kind === 'suit' ? 0.9 : WAIST)); g.stroke() }
      if (kind === 'denim') { g.strokeStyle = '#e0b870'; g.lineWidth = 3; g.setLineDash([8, 6]); for (const s of [-1, 1]) { g.strokeRect(fx(s * 0.1) - w * 0.04, Yv(1.55), w * 0.08, h * 0.1) } g.setLineDash([]) }
      if (kind === 'suit') { g.fillStyle = '#e8e2d2'; for (const y of [0.75, 0.55]) { g.beginPath(); g.arc(fx(0.012), Yv(y), 6, 0, 7); g.fill() } }
    }
    if (kind === 'vest') { g.fillStyle = inner; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(fx(-0.2), 0, w * 0.4, h); g.fillRect(0, 0, w * 0.25, h); g.fillRect(w * 0.75, 0, w * 0.25, h); for (const y of [0.75, 1.2]) { g.fillStyle = '#eef1f2'; g.fillRect(0, Yv(y) - 16, w, 32); g.fillStyle = '#f7e24a'; g.fillRect(0, Yv(y) - 6, w, 12) } }
    if (kind === 'uniform') { g.fillStyle = shade(c, 0.78); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(front, Yv(NECK - 0.2)); g.lineTo(fx(s * 0.07), Yv(NECK + 0.05)); g.lineTo(fx(s * 0.05), Yv(NECK - 0.35)); g.closePath(); g.fill() } g.fillStyle = '#f2c230'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? 10 : 22; g.lineTo(fx(0.09) + Math.cos(a) * rr, Yv(1.45) + Math.sin(a) * rr) } g.closePath(); g.fill(); g.fillStyle = shade(c, 0.6); for (let x = 0; x < 6; x++) { g.beginPath(); g.arc(front, Yv(1.6 - x * 0.22), 5, 0, 7); g.fill() } }
    if (kind === 'letter') { g.fillStyle = top.box ?? '#ffffff'; g.beginPath(); g.roundRect(fx(-0.075), Yv(1.62), w * 0.15, h * 0.38, 18); g.fill(); g.fillStyle = top.ink ?? '#d8322c'; g.font = '700 150px Montserrat, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(top.text ?? 'A').slice(0, 2), front, Yv(1.18)) }
    if ((top.print ?? 'none') === 'stars') { g.fillStyle = '#ffffff'; for (const [u, y, s] of [[-0.08, 1.5, 22], [0.07, 1.1, 16], [-0.03, 0.8, 12]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? s * 0.45 : s; g.lineTo(fx(u) + Math.cos(a) * rr, Yv(y) + Math.sin(a) * rr) } g.closePath(); g.fill() } }
    if (top.crop) { g.fillStyle = skin; g.fillRect(0, Yv(0.85), w, Yv(WAIST) - Yv(0.85)) }
    // a soft fold shadow at the hem, then the trousers from the hem down
    const hem = Yv(WAIST + 0.06); const sg = g.createLinearGradient(0, hem - 26, 0, hem); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.2)'); g.fillStyle = sg; g.fillRect(0, hem - 26, w, 26)
    g.fillStyle = pc; g.fillRect(0, Yv(WAIST), w, h)
    g.fillStyle = shade(pc, 0.75); g.fillRect(0, Yv(WAIST), w, 7)
    if (pants.kind === 'jeans') { g.strokeStyle = '#d7b980'; g.lineWidth = 3; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(0, Yv(WAIST) + 12); g.lineTo(w, Yv(WAIST) + 12); g.stroke(); g.setLineDash([]) }
    if (pants.kind === 'skirt') { g.fillStyle = pc; g.fillRect(0, Yv(WAIST), w, h) }
    // light from above: a touch lighter on the shoulders, darker at the bottom
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,255,255,0.10)'); v.addColorStop(0.4, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(0,0,0,0.12)'); g.fillStyle = v; g.fillRect(0, 0, w, h)
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},0.025)`; g.fillRect(r() * w, r() * h, 3, 3) } // a faint cloth grain
  })
}
/** Arm picture: v from the hand end (0) to the shoulder (1). sleeve = share of the arm the sleeve covers. */
function armTexture(top, skin) {
  const c = top.color ?? '#3d6fd6', kind = top.kind ?? 'tee'
  const sleeve = top.sleeve ?? (kind === 'vest' ? 0 : ['tee', 'letter', 'stripes', 'uniform'].includes(kind) ? 0.42 : 0.92)
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = skin; g.fillRect(0, 0, w, h)
    const sy = h * sleeve
    g.fillStyle = kind === 'vest' ? (top.inner ?? '#f4f4f4') : c; g.fillRect(0, 0, w, kind === 'vest' ? h * 0.42 : sy)
    if (kind === 'stripes') { g.fillStyle = top.inner ?? '#f4f4f4'; for (let y = 10; y < sy; y += 44) g.fillRect(0, y, w, 18) }
    if (kind === 'plaid') { for (let i = 0; i < w; i += 46) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(i, 0, 18, sy) } }
    if (['hoodie', 'zip', 'jacket'].includes(kind)) { g.fillStyle = shade(c, 0.82); g.fillRect(0, sy - 18, w, 18) }
    else if (sleeve > 0) { g.fillStyle = shade(c, 0.78); g.fillRect(0, sy - 6, w, 6) }
  })
}

// ---------- the avatar ----------
const ON_BODY = ['necklace', 'scarf', 'bowtie', 'bag', 'backpack', 'cape', 'wings', 'badge', 'pet'], IN_HAND = ['hammer', 'sword', 'wand', 'phone', 'book', 'balloon', 'lollipop']
const DRAWN = ['glasses', 'nerd', 'shades', 'moustache', 'beard', 'freckles', 'mole', 'lashes'] // drawn on the face, not modelled
/** Everything c.wear() knows, by where it goes. */
export const WEAR = {
  hats: ['hardhat', 'cap', 'tophat', 'fedora', 'cowboy', 'beanie', 'slouchy', 'bucket', 'crown', 'halo', 'hood', 'party'],
  head: ['ears', 'bunny', 'horns', 'antlers', 'mask', 'headphones', 'headband', 'bow', 'clips', 'flower'],
  face: ['glasses', 'nerd', 'shades', 'goggles', 'moustache', 'beard', 'freckles', 'mole', 'lashes'],
  body: ON_BODY.concat('bracelet'),
  hand: IN_HAND,
}
export const WEARABLES = Object.values(WEAR).flat()
export const CLASSIC_FACES = PAL_FACES

/**
 * o: { name, skin, top: {kind, color, inner?, print?, sleeve?, tie?, text?}, pants: {kind: 'plain'|'jeans'|'shorts'|'skirt'|'stripe', color, shoes?},
 *      hair: {style, color, tie?}, face?: { iris, brow, lips, eyeSize, eyeGap, mouthWide, nose, freckles, mole, lashes, glasses, moustache, beard },
 *      scale?, seed?, build?: 'slim' | 'normal' | 'round' }
 * Returns { root, parts, joints, name, setFace(name), speak(mouth), pose({ armL, armR, legL, legR, head, torso }), walk(phase, amp?), idle(t), wear(kind, ...colors) }.
 * Angles are degrees. An arm or leg is [swing, out?] (swing forward is positive); head is [nod, turn, tilt].
 */
export function Pal(o = {}) {
  const skin = o.skin ?? '#f2c9a0', root = new T.Group(); root.scale.setScalar(o.scale ?? 1)
  const r = rng((o.seed ?? 1) * 13 + 5)
  const top = { seed: o.seed, kind: 'tee', color: '#3d6fd6', ...(o.top ?? {}) }, pants = { kind: 'plain', color: '#2b3550', ...(o.pants ?? {}) }
  const hairColor = o.hair?.color ?? '#3a2620'
  const IRIS = ['#3a2a20', '#2a3f6a', '#2f5a3a', '#5a4030', '#1d1a1c', '#4a6a8a']
  const look = { skin, iris: IRIS[Math.floor(r() * IRIS.length)], brow: shade(hairColor, o.hair?.style === 'none' ? 0.6 : 0.85), lips: mix('#d9605a', skin, 0.25), nose: ['curve', 'curve', 'button', 'dot'][Math.floor(r() * 4)], eyeSize: 0.8 + r() * 0.12, eyeGap: 0.95 + r() * 0.1, mouthWide: 0.8 + r() * 0.2, ...(o.face ?? {}) }
  look.key = JSON.stringify(look)
  const build = o.build ?? 'normal', bw = build === 'slim' ? 0.88 : build === 'round' ? 1.16 : 1
  const skinMat = vinyl({ color: skin, roughness: 0.7, fill: 0.3, rim: 0.3 }) // faces stay bright and friendly, even in shade
  const parts = {}

  // legs: pivot at the hip
  const hip = {}, legTex = canvasTex(64, 128, (g, w, h) => {
    const pc = pants.color ?? '#2b3550'; g.fillStyle = pc; g.fillRect(0, 0, w, h)
    if (pants.kind === 'skirt') { g.fillStyle = skin; g.fillRect(0, 0, w, h) } // the skirt covers the top of the legs
    if (pants.kind === 'shorts') { g.fillStyle = skin; g.fillRect(0, h * 0.3, w, h) }
    if (pants.kind === 'stripe') { g.fillStyle = '#f2f2f2'; g.fillRect(w * 0.42, 0, w * 0.16, h) }
    if (pants.kind === 'jeans') { g.fillStyle = 'rgba(160,185,230,0.18)'; g.fillRect(w * 0.3, 0, w * 0.4, h) }
  })
  const shoeMat = vinyl({ color: pants.shoes ?? shade(pants.color ?? '#2b3550', 0.55), roughness: 0.45 })
  for (const [s, x] of [['L', 0.34 * bw], ['R', -0.34 * bw]]) {
    const gp = new T.Group(); gp.position.set(x, HIP, 0); root.add(gp); hip[s] = gp
    const lg = new T.CylinderGeometry(0.2 * bw, 0.17 * bw, 1.66, 20, 1) // parts stay centred on their origin: the collision check (check.js) needs it
    const leg = new T.Mesh(lg, vinyl({ map: legTex, roughness: 0.7, clearcoat: 0.05 })); leg.position.y = -0.83; leg.castShadow = true; gp.add(leg); parts['leg' + s] = leg
    const shoe = new T.Mesh(new T.SphereGeometry(1, 24, 14), shoeMat); shoe.scale.set(0.24 * bw, 0.19, 0.36); shoe.position.set(0, -1.74, 0.08); shoe.castShadow = true; gp.add(shoe)
    const sole = new T.Mesh(new T.BoxGeometry(0.4, 0.06, 0.6), new T.MeshBasicMaterial({ visible: false })); sole.position.set(0, -1.92, 0.08); gp.add(sole); parts['sole' + s] = sole
  }
  // body: torso, arms and head turn together around the waist
  const body = new T.Group(); body.position.y = HIP; root.add(body)
  const prof = [[0, TORSO_Y0], [0.5, TORSO_Y0 + 0.01], [0.62, TORSO_Y0 + 0.1], [0.68, 0.2], [0.69, 0.7], [0.67, 1.2], [0.63, 1.55], [0.54, 1.8], [0.38, 1.96], [0.2, NECK], [0, NECK + 0.02]]
  const curve = new T.SplineCurve(prof.map(([x, y]) => new T.Vector2(x * bw, y))), pts = curve.getPoints(40)
  const tg = new T.LatheGeometry(pts, 48, Math.PI, Math.PI * 2), tp = tg.attributes.position, tuv = tg.attributes.uv
  for (let i = 0; i < tp.count; i++) { tuv.setY(i, vOf(tp.getY(i))); tp.setZ(i, tp.getZ(i) * 0.8) }
  const TC = (TORSO_Y0 + NECK) / 2; tg.translate(0, -TC, 0); tg.computeVertexNormals()
  const torso = new T.Mesh(tg, vinyl({ map: torsoTexture(top, pants, skin), roughness: 0.68, clearcoat: 0.08 })); torso.position.y = TC * TK; torso.scale.set(TW, TK, TW); torso.castShadow = true; torso.receiveShadow = true; body.add(torso); parts.torso = torso
  if (pants.kind === 'skirt') { const sk = new T.Mesh(new T.CylinderGeometry(0.7 * bw, 0.92 * bw, 0.7, 32, 1, true), vinyl({ color: pants.color, roughness: 0.7, side: T.DoubleSide })); sk.scale.set(TW, TK, 0.85 * TW); sk.position.y = 0.05 * TK; body.add(sk) }
  // arms: thin tubes from the shoulder, a ball hand
  const sh = {}, armTex = armTexture(top, skin)
  for (const [s, x] of [['L', SHOULDER[0] * bw], ['R', -SHOULDER[0] * bw]]) {
    const gp = new T.Group(); gp.position.set(x, SHOULDER[1], 0); body.add(gp); sh[s] = gp
    const ag = new T.CylinderGeometry(0.17, 0.15, 0.92, 24, 1)
    const cap = new T.SphereGeometry(0.17, 24, 16) // a round shoulder: the arm is one smooth capsule
    const arm = new T.Mesh(ag, vinyl({ map: armTex, roughness: 0.68, clearcoat: 0.08 })); arm.position.y = -0.46; arm.castShadow = true; gp.add(arm); parts['arm' + s] = arm
    const shoulderCap = new T.Mesh(cap, vinyl({ color: top.kind === 'vest' ? (top.inner ?? '#f4f4f4') : top.color ?? '#3d6fd6', roughness: 0.68 })); shoulderCap.castShadow = true; gp.add(shoulderCap)
    const hand = new T.Mesh(new T.SphereGeometry(0.2, 24, 16), skinMat); hand.position.y = -1.03; hand.castShadow = true; gp.add(hand); parts['hand' + s] = hand
    // a thumb on the front of the fist: it points forward with the arm down and straight up when the arm is raised forward (a thumbs-up)
    const thumb = new T.Mesh(new T.CapsuleGeometry(0.075, 0.12, 6, 14), skinMat); thumb.position.set((s === 'L' ? -1 : 1) * 0.06, 0.03, 0.16); thumb.rotation.x = Math.PI / 2 - 0.3; thumb.castShadow = true; hand.add(thumb); parts['thumb' + s] = thumb
  }
  // neck and head
  const neck = new T.Group(); neck.position.y = NECK * TK - 0.05; body.add(neck)
  const nk = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 0.3, 16), skinMat); nk.position.y = 0.1; neck.add(nk)
  const headG = new T.Group(); headG.position.y = HEAD_C - neck.position.y; neck.add(headG)
  const head = new T.Mesh(headGeo(), skinMat); head.rotation.y = Math.PI /* like the old head: things a scene adds to parts.head with rotation.y = PI face front */; head.castShadow = true; head.receiveShadow = false /* no hard hair shadow across the face */; headG.add(head); parts.head = head
  const faceMat = softify(new T.MeshStandardMaterial({ transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }), { fill: 0.3, rim: 0.3 })
  const faceMesh = new T.Mesh(faceGeo(), faceMat); faceMesh.renderOrder = 1; headG.add(faceMesh)
  { let th = 1.6; for (let i = 0; i < 30; i++) { const y = headPoint(th, 0).y; th += (y - (NOSE_Y + 0.03)) * 0.8 } const np = headPoint(th, 0); const nose = new T.Mesh(new T.SphereGeometry(0.1, 20, 14), vinyl({ color: shade(skin, 0.96), roughness: 0.8, rim: 0.04, fill: 0.22 })); nose.scale.set(0.8, 0.62, 0.42); nose.position.set(0, np.y, np.z - 0.02); headG.add(nose) } // a small soft nose in relief
  for (const s of [-1, 1]) { const ear = new T.Mesh(new T.SphereGeometry(0.16, 16, 12), skinMat); ear.scale.set(0.6, 1, 0.8); ear.position.set(s * 0.9, -0.02, -0.02); ear.castShadow = true; headG.add(ear) }
  const hairOpt = { seed: o.seed, ...(o.hair ?? { style: 'short' }), color: hairColor }; let hairG = buildHair(hairOpt), hatHair = false; headG.add(hairG)

  // gear: the old blocky avatar's things, re-sized to this head (a unit head of radius 0.62, top at y 0.6, face at z 0.64)
  const gm = (color, rough = 0.5) => vinyl({ color, roughness: rough })
  const cyl = (rt, rb, h, color, seg = 28) => { const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), gm(color)); m.castShadow = true; return m }
  const blk = (w, h, d, color) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), gm(color)); m.castShadow = true; return m }
  const sph = (rad, color, ws = 20) => { const m = new T.Mesh(new T.SphereGeometry(rad, ws, Math.round(ws * 0.7)), gm(color)); m.castShadow = true; return m }
  const GEAR = {
    hardhat: (c = '#f2c230') => { const g = new T.Group(), dome = new T.Mesh(new T.SphereGeometry(0.7, 28, 14, 0, 6.283, 0, 1.571), gm(c)); dome.scale.y = 0.8; dome.position.y = 0.36; const brim = cyl(0.82, 0.82, 0.06, c); brim.position.set(0, 0.38, 0.1); g.add(dome, brim); return g },
    cap: (c = '#d8322c') => { const g = new T.Group(), dome = new T.Mesh(new T.SphereGeometry(0.68, 28, 14, 0, 6.283, 0, 1.571), gm(c)); dome.scale.y = 0.72; dome.position.y = 0.34; const bill = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.05, 24, 1, false, -Math.PI / 2, Math.PI), gm(c)); bill.position.set(0, 0.38, 0.6); bill.scale.z = 0.9; const btn = sph(0.06, c); btn.position.y = 0.84; g.add(dome, bill, btn); return g },
    tophat: (c = '#1c1c22', band = '#d8322c') => { const g = new T.Group(), brim = cyl(0.95, 0.95, 0.06, c), top = cyl(0.6, 0.6, 0.9, c), b = cyl(0.62, 0.62, 0.16, band); brim.position.y = 0.55; top.position.y = 1.02; b.position.y = 0.66; g.add(brim, top, b); return g },
    fedora: (c = '#b01818', band = '#1c1c22') => { const g = new T.Group(), brim = cyl(1.0, 1.0, 0.06, c), top = cyl(0.58, 0.68, 0.5, c), b = cyl(0.69, 0.69, 0.12, band); brim.position.y = 0.55; top.position.y = 0.82; b.position.y = 0.66; g.add(brim, top, b); return g },
    cowboy: (c = '#a9794a', band = '#5d381a') => { const g = new T.Group(), brim = cyl(1.25, 1.25, 0.06, c), top = cyl(0.5, 0.66, 0.62, c), b = cyl(0.67, 0.67, 0.12, band); brim.position.y = 0.55; brim.scale.z = 0.8; top.position.y = 0.88; b.position.y = 0.64; g.add(brim, top, b); return g },
    beanie: (c = '#2f7de8') => { const g = new T.Group(), dome = new T.Mesh(new T.SphereGeometry(0.69, 28, 14, 0, 6.283, 0, 1.571), gm(c, 0.85)); dome.position.y = 0.26; dome.scale.y = 0.95; const cuff = cyl(0.7, 0.7, 0.2, c); cuff.position.y = 0.3; const pom = sph(0.18, '#ffffff'); pom.position.y = 0.95; g.add(dome, cuff, pom); return g },
    party: (c = '#ff5fb0', dots = '#ffd21f') => { const g = new T.Group(), cone = new T.Mesh(new T.ConeGeometry(0.34, 0.8, 24), gm(c)); cone.position.y = 0.95; cone.castShadow = true; const pom = sph(0.1, dots); pom.position.y = 1.37; g.add(cone, pom); return g },
    crown: (c = '#f2c230') => { const g = new T.Group(), ring = cyl(0.5, 0.5, 0.26, c); ring.position.y = 0.66; g.add(ring); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, p = new T.Mesh(new T.ConeGeometry(0.11, 0.28, 8), gm(c)); p.position.set(Math.sin(a) * 0.42, 0.92, Math.cos(a) * 0.42); const b = sph(0.05, '#ff3d5f', 10); b.position.set(Math.sin(a) * 0.42, 1.08, Math.cos(a) * 0.42); g.add(p, b) } return g },
    headphones: (c = '#22242c', pad = '#d8322c') => { const g = new T.Group(), band = new T.Mesh(new T.TorusGeometry(0.66, 0.05, 8, 28, Math.PI), gm(c)); band.position.y = 0.08; g.add(band); for (const sx of [-1, 1]) { const cp = cyl(0.22, 0.22, 0.16, pad, 18); cp.rotation.z = Math.PI / 2; cp.position.set(sx * 0.66, 0.02, 0); g.add(cp) } return g },
    antlers: (c = '#8a5a2c') => { const g = new T.Group(); for (const sx of [-1, 1]) { const a = cyl(0.05, 0.06, 0.8, c, 10); a.position.set(sx * 0.36, 0.9, 0); a.rotation.z = -sx * 0.4; const b = cyl(0.04, 0.05, 0.4, c, 10); b.position.set(sx * 0.6, 1.04, 0); b.rotation.z = -sx * 1.1; g.add(a, b) } return g },
    ears: (c = '#3a3a40', inner = '#f6b7d6') => { const g = new T.Group(); for (const sx of [-1, 1]) { const e = new T.Mesh(new T.ConeGeometry(0.2, 0.42, 16), gm(c)); e.position.set(sx * 0.36, 0.72, 0); e.rotation.z = -sx * 0.25; e.castShadow = true; const i = new T.Mesh(new T.ConeGeometry(0.11, 0.28, 16), gm(inner)); i.position.set(sx * 0.36, 0.7, 0.08); i.rotation.copy(e.rotation); g.add(e, i) } return g },
    bunny: (c = '#f4f4f4', inner = '#f6b7d6') => { const g = new T.Group(); for (const sx of [-1, 1]) { const e = sph(0.2, c); e.scale.set(0.8, 2.6, 0.5); e.position.set(sx * 0.24, 1.08, 0); e.rotation.z = -sx * 0.16; const i = sph(0.1, inner); i.scale.set(0.8, 3.6, 0.3); i.position.set(sx * 0.24, 1.08, 0.06); i.rotation.z = -sx * 0.16; g.add(e, i) } return g },
    horns: (c = '#e8e2d2') => { const g = new T.Group(); for (const sx of [-1, 1]) { const e = new T.Mesh(new T.ConeGeometry(0.15, 0.6, 14), gm(c)); e.position.set(sx * 0.4, 0.8, 0.1); e.rotation.z = -sx * 0.5; e.castShadow = true; g.add(e) } return g },
    mask: (c = '#6b6f7a', muzzle = '#e8e2d2') => { const g = new T.Group(), hood = sph(0.7, c, 28); hood.scale.set(1, 0.98, 1); hood.position.y = 0.04; g.add(hood); for (const sx of [-1, 1]) { const e = new T.Mesh(new T.ConeGeometry(0.2, 0.42, 14), gm(c)); e.position.set(sx * 0.4, 0.74, 0); e.rotation.z = -sx * 0.25; const eye = sph(0.08, '#16161c', 12); eye.position.set(sx * 0.24, 0.14, 0.64); const gl = sph(0.025, '#ffffff', 8); gl.position.set(sx * 0.22, 0.17, 0.71); g.add(e, eye, gl) } const mz = sph(0.3, muzzle); mz.scale.set(1, 0.7, 0.8); mz.position.set(0, -0.18, 0.6); const nose = sph(0.09, '#16161c', 12); nose.position.set(0, -0.06, 0.84); g.add(mz, nose); return g },
    goggles: (c = '#5a5d63', lens = '#9ad4ff') => { const g = new T.Group(), strap = cyl(0.66, 0.66, 0.14, '#22242c'); strap.position.y = 0.4; g.add(strap); for (const sx of [-1, 1]) { const rim = cyl(0.19, 0.19, 0.12, c, 18), l = cyl(0.15, 0.15, 0.13, lens, 18); rim.rotation.x = l.rotation.x = Math.PI / 2; rim.position.set(sx * 0.24, 0.4, 0.6); l.position.set(sx * 0.24, 0.4, 0.61); g.add(rim, l) } return g },
    clips: (c = '#ff8fc8') => { const g = new T.Group(); for (const sx of [-1, 1]) { const h = sph(0.1, c, 12); h.position.set(sx * 0.48, 0.42, 0.38); g.add(h) } return g },
    headband: (c = '#b5651d') => { const g = new T.Group(), b = new T.Mesh(new T.TorusGeometry(0.64, 0.07, 8, 28, Math.PI), gm(c, 0.8)); b.position.y = 0.22; b.rotation.x = -0.25; g.add(b); return g },
    flower: (c = '#ff5fb0', mid = '#ffd21f') => { const g = new T.Group(); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, pt = sph(0.1, c, 12); pt.position.set(0.48 + Math.cos(a) * 0.12, 0.48 + Math.sin(a) * 0.12, 0.38); g.add(pt) } const mm = sph(0.08, mid, 12); mm.position.set(0.48, 0.48, 0.44); g.add(mm); return g },
    bow: (c = '#ff5fb0') => { const g = new T.Group(); for (const sx of [-1, 1]) { const w = sph(0.16, c, 14); w.scale.set(1.3, 0.8, 0.5); w.position.set(sx * 0.2, 0.7, 0.12); g.add(w) } const k = sph(0.08, c, 10); k.position.set(0, 0.7, 0.16); g.add(k); return g },
    halo: (c = '#ffe14a') => { const g = new T.Group(), h = new T.Mesh(new T.TorusGeometry(0.4, 0.045, 8, 28), new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6 })); h.rotation.x = Math.PI / 2; h.position.y = 1.0; g.add(h); return g },
    hood: (c = '#16161c') => { const g = new T.Group(), hd = new T.Mesh(new T.SphereGeometry(0.72, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), gm(c, 0.8)); hd.position.set(0, 0.02, -0.06); hd.castShadow = true; g.add(hd); return g },
    slouchy: (c = '#a8322c') => { const g = new T.Group(), dome = new T.Mesh(new T.SphereGeometry(0.72, 28, 14, 0, 6.283, 0, 1.75), gm(c, 0.85)); dome.position.set(0, 0.3, -0.12); dome.scale.set(1, 0.95, 1.12); dome.castShadow = true; const cuff = cyl(0.7, 0.7, 0.18, c); cuff.position.y = 0.34; g.add(dome, cuff); return g },
    bucket: (c = '#22242c') => { const g = new T.Group(), top = cyl(0.58, 0.68, 0.46, c), brim = cyl(0.7, 0.98, 0.22, c); top.position.y = 0.76; brim.position.y = 0.48; g.add(top, brim); return g },
    necklace: (c = '#cfd4dc', gem = '#6fc7e8') => { const g = new T.Group(), ring = new T.Mesh(new T.TorusGeometry(0.42, 0.035, 8, 40), gm(c, 0.25)); ring.rotation.x = Math.PI / 2 - 0.5; ring.position.set(0, 1.86, 0.08); const p = new T.Mesh(new T.OctahedronGeometry(0.09), gm(gem, 0.2)); p.position.set(0, 1.56, 0.5); g.add(ring, p); return g },
    scarf: (c = '#d8322c') => { const g = new T.Group(), w = new T.Mesh(new T.TorusGeometry(0.34, 0.14, 12, 28), gm(c, 0.85)); w.rotation.x = Math.PI / 2; w.position.y = 1.98; w.scale.set(1, 0.85, 1); const t = blk(0.24, 0.7, 0.08, c); t.position.set(0.2, 1.55, 0.5); t.rotation.x = -0.15; g.add(w, t); return g },
    bowtie: (c = '#d8322c') => { const g = new T.Group(); for (const sx of [-1, 1]) { const w = new T.Mesh(new T.ConeGeometry(0.12, 0.22, 12), gm(c)); w.rotation.z = sx * Math.PI / 2; w.position.set(sx * 0.12, 1.86, 0.4); g.add(w) } return g },
    bag: (c = '#8a5a2c', strap = '#5d381a') => { const g = new T.Group(), b = blk(0.5, 0.42, 0.22, c); b.position.set(0.62, 0.45, 0.5); b.rotation.y = 0.5; const st = new T.Mesh(new T.TorusGeometry(0.85, 0.03, 6, 40), gm(strap)); st.rotation.set(0, 0, 0.7); st.scale.z = 0.7; st.position.set(0.12, 1.15, 0); g.add(b, st); return g },
    backpack: (c = '#2f7de8', trim = '#22242c') => { const g = new T.Group(), b = sph(0.6, c, 22); b.scale.set(1, 1.15, 0.6); b.position.set(0, 1.1, -0.72); const pk = sph(0.35, trim, 18); pk.scale.set(1.1, 0.8, 0.4); pk.position.set(0, 0.85, -1.02); g.add(b, pk); for (const sx of [-1, 1]) { const st = new T.Mesh(new T.TorusGeometry(0.45, 0.04, 6, 24, Math.PI), gm(trim)); st.rotation.y = Math.PI / 2; st.position.set(sx * 0.36, 1.25, 0.0); g.add(st) } return g },
    cape: (c = '#c40808') => { const g = new T.Group(), k = new T.Mesh(new T.CylinderGeometry(0.62, 1.0, 2.2, 32, 1, true, Math.PI / 2 + 0.2, Math.PI - 0.4), gm(c, 0.7)); k.material.side = T.DoubleSide; k.position.set(0, 0.95, -0.05); k.scale.z = 0.9; const col = new T.Mesh(new T.TorusGeometry(0.36, 0.08, 8, 24), gm(c)); col.rotation.x = Math.PI / 2; col.position.y = 1.98; g.add(k, col); return g },
    wings: (c = '#f4f4f4') => { const g = new T.Group(); for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const f = sph(0.5 - i * 0.06, i % 2 ? c : shade(c, 0.92), 16); f.scale.set(1.8, 0.45, 0.12); f.position.set(sx * (0.7 + i * 0.12), 1.55 - i * 0.22, -0.65 - i * 0.02); f.rotation.z = sx * (0.5 - i * 0.12); g.add(f) } return g },
    badge: (c = '#f2c230') => { const g = new T.Group(), b = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.04, 6), gm(c, 0.25)); b.rotation.x = Math.PI / 2; b.position.set(0.32, 1.45, 0.54); g.add(b); return g },
    pet: (c = '#e8792c', belly = '#f4f4f4') => { const g = new T.Group(), b = sph(0.28, c); b.scale.set(1, 0.85, 1.3); b.position.set(0.82, 2.0, 0); const h = sph(0.24, c); h.position.set(0.82, 2.3, 0.26); const mz = sph(0.1, belly, 12); mz.position.set(0.82, 2.25, 0.48); g.add(b, h, mz); for (const sx of [-1, 1]) { const e = new T.Mesh(new T.ConeGeometry(0.07, 0.16, 10), gm(c)); e.position.set(0.82 + sx * 0.12, 2.52, 0.24); const eye = sph(0.035, '#16161c', 8); eye.position.set(0.82 + sx * 0.09, 2.36, 0.47); g.add(e, eye) } return g },
    bracelet: (c = '#d9b46a') => { const g = new T.Group(), b = new T.Mesh(new T.TorusGeometry(0.17, 0.04, 8, 20), gm(c, 0.3)); b.rotation.x = Math.PI / 2; b.position.y = -0.86; g.add(b); return g },
    hammer: (c = '#8a5a2c', head2 = '#8d93a3') => { const g = new T.Group(), h = cyl(0.06, 0.06, 1.2, c, 10); h.position.y = 0.3; const hd = blk(0.6, 0.3, 0.3, head2); hd.position.y = 0.95; g.add(h, hd); return g },
    sword: (c = '#cfd4dc', grip = '#8a5a2c') => { const g = new T.Group(), b = blk(0.14, 1.6, 0.04, c); b.position.y = 1.0; const gd = blk(0.5, 0.08, 0.12, '#f2c230'); gd.position.y = 0.2; const gp = cyl(0.05, 0.05, 0.36, grip, 10); g.add(b, gd, gp); return g },
    wand: (c = '#22242c', tip = '#ffe14a') => { const g = new T.Group(), b = cyl(0.035, 0.035, 1.0, c, 8); b.position.y = 0.4; const s2 = new T.Mesh(new T.OctahedronGeometry(0.14), new T.MeshStandardMaterial({ color: tip, emissive: tip, emissiveIntensity: 1.5 })); s2.position.y = 0.95; g.add(b, s2); return g },
    phone: (c = '#22242c', screen = '#9ad4ff') => { const g = new T.Group(), b = blk(0.32, 0.6, 0.05, c); b.position.y = 0.2; const sc = new T.Mesh(new T.PlaneGeometry(0.26, 0.5), new T.MeshBasicMaterial({ color: screen })); sc.position.set(0, 0.2, 0.03); g.add(b, sc); return g },
    book: (c = '#2e9c6a') => { const g = new T.Group(), b = blk(0.5, 0.66, 0.14, c); b.position.y = 0.2; const pg = blk(0.45, 0.6, 0.15, '#f4f1e8'); pg.position.set(0.03, 0.2, 0); g.add(pg, b); return g },
    balloon: (c = '#e8392c') => { const g = new T.Group(), s2 = sph(0.55, c, 24); s2.scale.y = 1.15; s2.position.y = 2.7; const st = cyl(0.012, 0.012, 2.2, '#f4f4f4', 4); st.position.y = 1.1; g.add(s2, st); return g },
    lollipop: (c = '#ff5fb0') => { const g = new T.Group(), st = cyl(0.03, 0.03, 0.8, '#f4f4f4', 6); st.position.y = 0.3; const s2 = cyl(0.26, 0.26, 0.08, c, 24); s2.rotation.x = Math.PI / 2; s2.position.y = 0.8; g.add(st, s2); return g },
  }
  const headGear = new T.Group(); headGear.scale.setScalar(1.45); headGear.position.set(0, 0.04, -0.03); headG.add(headGear) // classic head -> this head
  const bodyGear = new T.Group(); bodyGear.scale.set(bw * TW, TK, 1); body.add(bodyGear)
  let face0 = null, talkKey = '', blinking = false
  const show = () => {
    const talk = talkKey && LIPSYNC.has(C.face) ? { level: Number(talkKey[0]), shape: talkKey.slice(1) } : null
    faceMat.map = faceTexture(C.face, look, talk, blinking); faceMat.needsUpdate = true
  }
  const C = { joints: { sh, hip }, look,
    /** Put something on, hold something, or add a pet: any name in WEARABLES. Colours are optional, e.g. wear('mask', '#e8792c', '#f4f4f4') for a fox head.
     * Glasses, shades, a moustache, a beard, freckles, a mole and lashes are drawn on the face, the way these avatars do it. */
    wear(kind, ...colors) {
      if (DRAWN.includes(kind)) {
        const key = { nerd: 'glasses' }[kind] ?? kind
        look[key] = kind === 'mole' ? [0.34, -0.5] : colors[0] ?? true; if (kind === 'moustache' || kind === 'beard') look.facial = colors[0] ?? look.brow
        look.key = JSON.stringify({ ...look, key: undefined }); show(); return null
      }
      const mk = GEAR[kind]; if (!mk) throw new Error(`wear: unknown "${kind}". Use ${WEARABLES.join(', ')}.`); const g = mk(...colors)
      if (ON_BODY.includes(kind)) bodyGear.add(g)
      else if (kind === 'bracelet') sh.L.add(g)
      else if (IN_HAND.includes(kind)) { g.rotation.x = Math.PI / 2; g.position.set(0, -1.06, 0.12); g.scale.setScalar(1.1); sh.R.add(g) }
      else { if (WEAR.hats.includes(kind) && !hatHair) { hatHair = true; const big = ['afro', 'curly', 'spiky', 'mohawk', 'bun', 'messy', 'swept', 'pigtails'].includes(hairOpt.style), longish = ['long', 'bob', 'curly', 'pigtails', 'ponytail'].includes(hairOpt.style)
          if (big || hairOpt.style === 'none') { headG.remove(hairG); hairG = buildHair({ ...hairOpt, style: hairOpt.style === 'none' ? 'none' : longish ? 'bob' : 'short' }); headG.add(hairG) } hairG.scale.set(0.97, 0.93, 0.97) }
        headGear.add(g) }
      return g
    },
    root, parts, name: o.name ?? 'someone', standing: true, airborne: false, allow: [], face: null, head: headG,
    setFace(name) { if (!FACE_DEF[name]) name = 'neutral'; if (name !== C.face) { C.face = name; show() } },
    /** Lip-sync. m = { open, wide, round } (0..1, from mouthAt() in lipsync.js) while this character is speaking, or null. */
    speak(m) {
      const level = !m || m.open < 0.12 ? 0 : m.open < 0.4 ? 1 : m.open < 0.7 ? 2 : 3
      const key = level ? `${level}${m.wide > 0.5 ? 'wide' : m.round > 0.2 ? 'round' : 'mid'}` : ''
      if (key !== talkKey) { talkKey = key; show() }
    },
    pose(p = {}) {
      const set = (g, a, out = 0) => { if (a) g.rotation.set(-D(a[0] ?? 0), 0, D((a[1] ?? 0) + out)) }
      set(sh.L, p.armL, REST_OUT); set(sh.R, p.armR && [p.armR[0], -(p.armR[1] ?? 0)], -REST_OUT); set(hip.L, p.legL); set(hip.R, p.legR && [p.legR[0], -(p.legR[1] ?? 0)])
      if (p.head) neck.rotation.set(D(p.head[0] ?? 0), D(p.head[1] ?? 0), D(p.head[2] ?? 0))
      if (p.torso) body.rotation.set(D(p.torso[0] ?? 0), D(p.torso[1] ?? 0), D(p.torso[2] ?? 0))
    },
    walk(phase, amp = 30) { C.walking = true; const a = Math.sin(phase) * amp; C.pose({ armL: [-a * 0.9, 4], armR: [a * 0.9, 4], legL: [a], legR: [-a] }); body.position.y = HIP + Math.abs(Math.cos(phase)) * 0.06 },
    /** Sit on a seat whose top is at height seatTop (a bench, a chair, a wall): legs forward, bottom on the seat. Call after d.show. */
    sit(seatTop = 1.6) { const s0 = root.scale.x; C.pose({ legL: [85], legR: [85] }); root.position.y += seatTop + 0.18 * s0 - HIP * s0; C.airborne = true; C.touching = true },
    /** Turn the whole body round its middle (not round the feet): spin(360 * phase) is a backflip, spin(0, 90) a sideways tumble. Call after d.show. */
    spin(ax = 0, az = 0) { const s0 = root.scale.x, h = 2.9 * s0, a = D(ax), b = D(az); root.rotation.x = -a; root.rotation.z = b; root.position.y += h * (1 - Math.cos(a) * Math.cos(b)); root.position.z += h * Math.sin(a); root.position.x -= h * Math.sin(b); C.airborne = true; C.touching = true },
    /** Idle life: a gentle sway, a little head drift, and a blink every few seconds. */
    idle(t) {
      const sd = o.seed ?? 0, b = Math.sin(t * 1.7 + sd) * 2
      body.position.y = HIP
      C.pose({ armL: [b, 0], armR: [-b, 0], head: [0, Math.sin(t * 0.9 + sd) * 4, Math.sin(t * 0.6 + sd) * 1.5] })
      const bl = ((t + sd * 0.77) % 3.9) < 0.11; if (bl !== blinking) { blinking = bl; if (C.face) show() }
    },
  }
  C.pose({ armL: [0, 0], armR: [0, 0] })
  C.setFace('neutral'); void face0
  return C
}
/** The old name: scenes written for the blocky avatar keep working and now get the round look. */
export const Classic = Pal

// ---------- random people ----------
const SKINS = ['#fbe0c8', '#f6d2b0', '#f2c9a0', '#e8b88e', '#d9a77c', '#c08a5e', '#a06e48', '#7f5236', '#5e3c28']
const CLOTH = ['#e83a3a', '#f07a1a', '#f6c445', '#8fd14f', '#2eaa5a', '#2fb8a8', '#62c4f2', '#3d6fd6', '#2a3b8f', '#8a5bd6', '#d063c6', '#ff7fb0', '#7a4a2a', '#f4f4f4', '#2a2a30', '#8d939e']
const LEGS = ['#2b3550', '#22242c', '#3a3340', '#5a5f6a', '#6b4a34', '#2f4a7a', '#4a4f2e', '#2b2f3c', '#7d7468']
const HAIRC = ['#1d1714', '#2e1f17', '#4a3022', '#6a4530', '#8f5a32', '#b5651d', '#d8a24a', '#e9d18a', '#8d8f96', '#e6e3dc', '#c9562a']
/**
 * A person nobody designed: someone(seed) builds a character whose skin, favourite colour, outfit, hair, face and
 * extras all come from the seed, so a crowd never repeats. The same seed always gives the same person.
 * overrides: any Pal option to force (scale, name, top...). Returns the character; c.look holds what was picked.
 */
export function someone(seed, overrides = {}) {
  const r = rng(seed * 31 + 7), pick = (a) => a[Math.floor(r() * a.length)]
  const kind = pick(['tee', 'tee', 'tee', 'hoodie', 'hoodie', 'jacket', 'zip', 'stripes', 'plaid', 'suit', 'denim', 'letter', 'vest', 'uniform'])
  const color = pick(CLOTH), inner = pick(['#f4f4f4', '#f4f4f4', '#2a2a30', pick(CLOTH)])
  const top = { kind, color, inner, print: 'none', stripes: r() < 0.5, text: 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'[Math.floor(r() * 33)], ink: pick(CLOTH), tie: pick(CLOTH) }
  const pants = { kind: pick(['plain', 'plain', 'plain', 'jeans', 'jeans', 'shorts', 'skirt', 'stripe']), color: pick(LEGS), shoes: pick(['#f2f2f2', '#2a2a30', '#d8322c', '#6b4a34', undefined]) }
  const hcol = pick(HAIRC), style = pick(['short', 'short', 'swept', 'messy', 'bob', 'long', 'bun', 'ponytail', 'curly', 'spiky', 'buzz', 'afro', 'pigtails', 'balding', 'mohawk'])
  const hair = { style, color: hcol, seed: Math.floor(r() * 99), tie: pick(CLOTH) }
  const look = { name: 'someone' + seed, skin: pick(SKINS), top, pants, hair, scale: 0.86 + r() * 0.24, seed, build: pick(['normal', 'normal', 'slim', 'round']), ...overrides }
  const c = Pal(look), worn = []
  if (r() < 0.16) { const h = pick(['cap', 'beanie', 'cap', 'beanie', 'hardhat', 'fedora', 'bucket']); c.wear(h, pick(CLOTH)); worn.push(h) }
  if (r() < 0.2) { const g = pick(['glasses', 'glasses', 'shades', 'freckles', 'mole', 'moustache', 'beard', 'lashes']); c.wear(g); worn.push(g) }
  if (r() < 0.08 && !worn.length) { const g = pick(['headphones', 'bow', 'clips', 'flower', 'headband']); c.wear(g); worn.push(g) }
  if (r() < 0.25) { const g = pick(['necklace', 'scarf', 'bag', 'backpack', 'badge', 'bowtie', 'bracelet']); c.wear(g, pick(CLOTH)); worn.push(g) }
  c.look = { ...look, worn }
  return c
}
