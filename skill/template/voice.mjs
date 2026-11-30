// The voice. Run it from inside a video folder (videos/<name>), where story.json is:
//   node ../../voice.mjs check                                   which voice options are ready (never prints keys)
//   node ../../voice.mjs voices [--provider saydi|fish|elevenlabs] voices you can use
//   node ../../voice.mjs sample --text "Hello there" [--provider p] [--voice id] [--speed 1.2]   one test clip
//   node ../../voice.mjs make [--provider p] [--voice id] [--pause 0.15] [--speed 1.0]           voice the whole story
//   node voice.mjs chunks                       the script in pieces of 500 characters or less, to paste on fish.audio by hand
//   node voice.mjs import [folder] [--speed 1.0] [--pause 0.15]   the files downloaded from fish.audio -> the voice
//
// make writes voice/voice.mp3, voice/timing.json (the start and end of every line and word; the engine syncs the
// shots and captions to it) and voice/mouth.json (lip-sync: how open the mouth is on every frame). Lines that did not change are reused from voice/cache/, so re-runs are cheap.
//
// Three ways to get a voice:
//   saydi       No key, no install, no browser: voice.saydi.ai's free demo endpoint. Default voice: "roblox rant".
//               This is the default when no keys are set. Plain HTTP POST, no cookies, no analytics, no tracking.
//   fish        Fish Audio key (FISH_AUDIO_API_KEY). Default voice: "Roblox Rant", the kid voice of these shorts.
//   elevenlabs  ElevenLabs key (ELEVENLABS_API_KEY). Default voice: Adam. Gives exact word times.
// With no --provider: the provider in story.json ("voice": {"provider", "id"}), else saydi (or Fish/ElevenLabs if a key is set).
// Keys go in a file named .env (in the video folder, the workspace folder or your home folder), one per line:
//   FISH_AUDIO_API_KEY=...        ELEVENLABS_API_KEY=...
// Saydi gives no word times: they are spread over each line (or taken from ElevenLabs alignment if that key is set).
// A line in story.json may set "emotion": "scared, fast" (Fish reads it as a tag), "voice": "<id>" and "pause": seconds.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { ffmpeg, ffmpegPath } from './lib/ffmpeg.mjs'

const ENGINE = path.dirname(fileURLToPath(import.meta.url))
const PROJECT = process.cwd()
const DEFAULT_VOICE = { saydi: 'fish-roblox', fish: 'e0fbbf9e5123434fb77c7a7eeaacb312', elevenlabs: 'pNInz6obpgDQGcFmaJgB' }

function die(msg) { console.error(msg); process.exit(1) }
function loadEnv() {
  for (const f of [path.join(PROJECT, '.env'), path.join(ENGINE, '.env'), path.join(os.homedir(), '.env'), path.join(os.homedir(), '.config', 'pals-shorts', '.env')]) {
    if (!fs.existsSync(f)) continue
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/)
      { const v = m && m[2].trim().replace(/^["']|["']$/g, ''); if (m && v && !process.env[m[1]]) process.env[m[1]] = v }   // an empty KEY= line never hides a real key below or in another .env
    }
  }
}
const keyOf = (p) => (p === 'fish' ? process.env.FISH_AUDIO_API_KEY || process.env.FISH_API_KEY : p === 'elevenlabs' ? process.env.ELEVENLABS_API_KEY : null)
function needKey(p) {
  const k = keyOf(p)
  if (!k) die(`NO_KEY: no ${p === 'fish' ? 'FISH_AUDIO_API_KEY' : 'ELEVENLABS_API_KEY'} found in .env. Add it and say "done".`)
  return k
}
async function http(method, url, headers, body, raw = false) {
  let r
  try { r = await fetch(url, { method, headers: { 'User-Agent': 'pals-shorts/1.0', ...headers }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(180000) }) }
  catch (e) { die(`NETWORK: could not reach ${new URL(url).host}: ${e.message}`) }
  if (!r.ok) {
    const detail = (await r.text()).slice(0, 400)
    if (r.status === 401 || r.status === 403) die(`AUTH_FAILED (${r.status}): the API key was rejected. Check it was copied fully. ${detail}`)
    if (r.status === 402 || /quota|credit|balance/i.test(detail)) die(`OUT_OF_CREDITS (${r.status}): the voice account has no credits left. Use the other provider or generate by hand on fish.audio. ${detail}`)
    die(`HTTP ${r.status} from ${url.split('?')[0]}: ${detail}`)
  }
  return raw ? Buffer.from(await r.arrayBuffer()) : r.json()
}

// ---------- the three providers: each returns { audio: mp3 Buffer, words: [[word, start, end]] | null } ----------
/** SaydiVoice's public demo endpoint. The site's own widget posts exactly this JSON: no key, no session, no cookies. */
async function saydiTts(text, voice) {
  for (let attempt = 0; attempt < 4; attempt++) {
    let r
    try {
      r = await fetch('https://voice.saydi.ai/api/tts/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-OmniVoice-Client': 'web', 'User-Agent': 'pals-shorts/1.0', Accept: 'audio/mpeg,*/*' },
        body: JSON.stringify({ text, sample: voice || DEFAULT_VOICE.saydi, output_format: 'mp3' }),
        signal: AbortSignal.timeout(180000),
      })
    } catch (e) { die(`NETWORK: could not reach voice.saydi.ai: ${e.message}`) }
    if (r.ok) return { audio: Buffer.from(await r.arrayBuffer()), words: null }
    const detail = (await r.text()).slice(0, 300)
    if (/hết lượt|hôm nay|daily|demo.*today/i.test(detail)) die(`SAYDI_LIMIT: the free demo quota for today is used up. The lines already made are cached; run "node voice.mjs make" again after the site's daily reset (Vietnam time, UTC+7) to finish the rest.`)
    // The free demo throttles bursts with a 401 ("bạn thao tác hơi nhanh" = you're going a bit fast).
    if ((r.status === 429 || r.status === 401) && attempt < 3) {
      const wait = r.status === 429 ? Math.min(3, parseInt(r.headers.get('Retry-After') || '2', 10) || 2) : 4 + attempt * 4
      console.log(`  SaydiVoice is throttling; waiting ${wait}s and retrying.`)
      await new Promise((res) => setTimeout(res, wait * 1000))
      continue
    }
    die(`SaydiVoice HTTP ${r.status}: ${detail}`)
  }
}
async function fishTts(text, voice) {
  const audio = await http('POST', 'https://api.fish.audio/v1/tts', { Authorization: `Bearer ${needKey('fish')}`, 'Content-Type': 'application/json', model: process.env.FISH_MODEL || 's2.1-pro' }, { text, format: 'mp3', reference_id: voice }, true)
  return { audio, words: null } // Fish gives no word times: they are spread over the line by length
}
async function elevenTts(text, voice, speed) {
  const body = { text, model_id: process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2' }
  if (speed !== 1) body.voice_settings = { speed: Math.max(0.7, Math.min(1.2, speed)) }
  const d = await http('POST', `https://api.elevenlabs.io/v1/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`, { 'xi-api-key': needKey('elevenlabs'), 'Content-Type': 'application/json' }, body)
  const al = d.alignment || d.normalized_alignment || {}
  const words = []; let cur = '', ws = null, we = null
  ;(al.characters || []).forEach((c, i) => {
    if (/\s/.test(c)) { if (cur) words.push([cur, ws, we]); cur = ''; ws = null; return }
    if (ws === null) ws = al.character_start_times_seconds[i]
    cur += c; we = al.character_end_times_seconds[i]
  })
  if (cur) words.push([cur, ws, we])
  return { audio: Buffer.from(d.audio_base64, 'base64'), words }
}
const TTS = { saydi: saydiTts, fish: fishTts, elevenlabs: elevenTts }

// ---------- helpers ----------
const clean = (t) => t.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim()
function spreadWords(text, dur) { // word times estimated from word length (for providers that give none)
  const toks = text.split(/\s+/).filter(Boolean)
  if (!toks.length) return []
  const usable = Math.max(0.1, dur - 0.1), w = toks.map((t) => t.length + 2), total = w.reduce((a, b) => a + b, 0)
  let t = 0.05
  return toks.map((tok, i) => { const d = (usable * w[i]) / total, r = [tok, t, t + d]; t += d; return r })
}
function wavSeconds(file) { // 44.1 kHz mono 16-bit, written by ffmpeg below
  const buf = fs.readFileSync(file), at = buf.indexOf('data', 12, 'latin1')
  return (buf.length - (at + 8)) / (44100 * 2)
}
const TRIM = 'silenceremove=start_periods=1:start_duration=0:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_duration=0:start_threshold=-50dB,areverse'
/** mp3 -> wav with the dead air cut off both ends: to [from, to] seconds when the word times are known, else by silence. */
function toWav(src, dst, speed, cut) {
  const af = [cut ? null : TRIM, speed !== 1 ? `atempo=${speed}` : null].filter(Boolean).join(',')
  return ffmpeg('-i', src, ...(cut ? ['-ss', cut[0].toFixed(3), '-to', cut[1].toFixed(3)] : []), ...(af ? ['-af', af] : []), '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16le', dst)
}
async function silence(cache, sec) {
  const f = path.join(cache, `silence_${sec.toFixed(3)}.wav`)
  if (!fs.existsSync(f)) await ffmpeg('-f', 'lavfi', '-t', sec.toFixed(3), '-i', 'anullsrc=r=44100:cl=mono', '-c:a', 'pcm_s16le', f)
  return f
}
const args = process.argv.slice(3)
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : dflt }
function readStory() {
  const f = path.join(PROJECT, 'story.json')
  if (!fs.existsSync(f)) die('NO_STORY: there is no story.json in this folder. cd into your video folder (videos/<name>) first.')
  return JSON.parse(fs.readFileSync(f, 'utf8'))
}
function pickProvider(story) {
  const p = opt('--provider') || story?.voice?.provider || (keyOf('fish') ? 'fish' : keyOf('elevenlabs') ? 'elevenlabs' : 'saydi')
  if (!TTS[p]) die(`Unknown provider "${p}". Use saydi, fish or elevenlabs.`)
  if (p !== 'saydi' && !keyOf(p)) die(`NO_KEY: no key for "${p}" found in .env. Add it and say "done", or use --provider saydi (no key).`)
  return p
}

// ---------- lip-sync data ----------
/** One second-order filter pass ('lp' or 'hp') over samples x at sample rate sr. */
function biquad(x, type, f, sr, q = 0.707) {
  const w = (2 * Math.PI * f) / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2], a1 = -2 * c, a2 = 1 - al
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) { const v = x[i], o = (b[0] * v + b[1] * x1 + b[2] * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o }
  return y
}
/**
 * voice/mouth.json: for every video frame, [open, wide, round] (0..1). Open follows the loudness (fast to open, a
 * little slower to close); wide vs round comes from where the sound's energy sits (bright "ee, s" vs dark "oo, oh").
 */
async function mouthData(vdir, fps = 30) {
  const SR = 16000, r = spawnSync(await ffmpegPath(), ['-v', 'error', '-i', path.join(vdir, 'voice.mp3'), '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 })
  if (r.status !== 0) return console.error('lip-sync data skipped: could not read voice/voice.mp3')
  const x = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, Math.floor(r.stdout.length / 4))
  const low = biquad(biquad(x, 'hp', 200, SR), 'lp', 900, SR), high = biquad(biquad(x, 'hp', 2200, SR), 'lp', 5500, SR)
  const hop = SR / fps, n = Math.ceil(x.length / hop), rms = [], lo = [], hi = []
  for (let f = 0; f < n; f++) {
    let a = 0, b = 0, c = 0; const s = Math.floor(f * hop), e = Math.min(x.length, Math.floor(s + hop * 1.5))
    for (let i = s; i < e; i++) { a += x[i] * x[i]; b += low[i] * low[i]; c += high[i] * high[i] }
    const m = Math.max(1, e - s); rms.push(Math.sqrt(a / m)); lo.push(Math.sqrt(b / m)); hi.push(Math.sqrt(c / m))
  }
  const sorted = [...rms].sort((p, q) => p - q), top = sorted[Math.floor(sorted.length * 0.97)] || 1, floor = sorted[Math.floor(sorted.length * 0.3)] * 1.5
  const frames = [], r2 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100; let jaw = 0
  for (let f = 0; f < n; f++) {
    const v = Math.max(0, (rms[f] - floor) / Math.max(1e-6, top - floor)), target = Math.min(1, v ** 0.8)
    jaw += (target - jaw) * (target > jaw ? 0.7 : 0.45)
    const bright = hi[f] / Math.max(1e-6, lo[f] + hi[f]), round = jaw * Math.max(0, 0.5 - bright) * 1.4
    frames.push(jaw > 0.06 ? [r2(jaw * 0.88 + jaw * (1 - bright) * 0.45 + round * 0.3 + Math.min(1, v) * 0.55), r2(Math.min(1, bright * 1.6) * jaw), r2(round)] : [0, 0, 0])
  }
  fs.writeFileSync(path.join(vdir, 'mouth.json'), JSON.stringify({ fps, frames }))
}

// ---------- commands ----------
async function check() {
  console.log(`SaydiVoice (no key needed): ready — roblox rant`)
  console.log(`Fish Audio key (FISH_AUDIO_API_KEY): ${keyOf('fish') ? 'set' : 'missing'}`)
  console.log(`ElevenLabs key (ELEVENLABS_API_KEY): ${keyOf('elevenlabs') ? 'set' : 'missing'}`)
  const story = fs.existsSync(path.join(PROJECT, 'story.json')) ? readStory() : null
  const p = opt('--provider') || story?.voice?.provider || (keyOf('fish') ? 'fish' : keyOf('elevenlabs') ? 'elevenlabs' : 'saydi')
  console.log(`With no --provider, this folder would use: ${p}`)
}
async function voices() {
  const p = opt('--provider') || (keyOf('fish') ? 'fish' : keyOf('elevenlabs') ? 'elevenlabs' : 'saydi')
  if (p === 'saydi') {
    console.log(`${DEFAULT_VOICE.saydi} | roblox rant (free, no key, no install)`)
    return console.log('Any SaydiVoice voice works: open its page at voice.saydi.ai/en/voices/<slug>/ and pass its id (the "id" in window.OVV) as --voice.')
  }
  if (p === 'fish') {
    console.log(`${DEFAULT_VOICE.fish} | Roblox Rant (the default: the kid voice of these shorts)`)
    const d = await http('GET', 'https://api.fish.audio/model?self=true&page_size=50', { Authorization: `Bearer ${needKey('fish')}` })
    for (const m of d.items || []) console.log(`${m._id} | ${m.title} (yours)`)
    return console.log('Any public voice works too: open it on fish.audio and copy the id from its page address.')
  }
  const d = await http('GET', 'https://api.elevenlabs.io/v1/voices', { 'xi-api-key': needKey('elevenlabs') })
  for (const v of d.voices || []) console.log(`${v.voice_id} | ${v.name} | ${Object.values(v.labels || {}).join(', ')}`)
}
async function sample() {
  const text = opt('--text') || die('Give the words: --text "Hello there"')
  const p = pickProvider(null), voice = opt('--voice') || DEFAULT_VOICE[p], speed = Number(opt('--speed', 1))
  const out = path.resolve(opt('--out', 'voice-sample.mp3')), tmp = out + '.raw.mp3'
  const { audio } = await TTS[p](text, voice, speed)
  fs.writeFileSync(tmp, audio)
  await ffmpeg('-i', tmp, ...((p === 'fish' || p === 'saydi') && speed !== 1 ? ['-af', `atempo=${speed}`] : []), '-c:a', 'libmp3lame', '-q:a', '2', out)
  fs.rmSync(tmp, { force: true })
  console.log(`Done: ${path.relative(PROJECT, out)} (${p}, voice ${voice})`)
}
async function make() {
  const story = readStory(), p = pickProvider(story)
  const main = opt('--voice') || story.voice?.id || DEFAULT_VOICE[p], pause = Number(opt('--pause', 0.15)), speed = Number(opt('--speed', 1))
  const vdir = path.join(PROJECT, 'voice'), cache = path.join(vdir, 'cache')
  fs.mkdirSync(cache, { recursive: true })
  const post = (p === 'fish' || p === 'saydi') ? speed : 1 // ElevenLabs speeds up by itself; Fish/Saydi clips are sped up afterwards (pitch kept)
  const lines = [], parts = []; let t = 0
  for (const [i, beat] of story.beats.entries()) {
    const text = clean(beat.line), voice = beat.voice || main
    const spoken = beat.emotion && p === 'fish' ? `[${beat.emotion.replace(/[\[\]]/g, '').trim()}] ${text}` : text
    const h = crypto.createHash('sha1').update([p, process.env.FISH_MODEL || '', voice, speed, spoken].join('|')).digest('hex').slice(0, 16)
    const wav = path.join(cache, `${h}.wav`), meta = path.join(cache, `${h}.json`)
    if (!(fs.existsSync(wav) && fs.existsSync(meta))) {
      if (p === 'saydi') await new Promise((res) => setTimeout(res, 1400)) // pace the free demo so it doesn't throttle us
      console.log(`voicing ${i + 1}/${story.beats.length}: ${text.slice(0, 60)}`)
      const { audio, words } = await TTS[p](spoken, voice, speed)
      const mp3 = path.join(cache, `${h}.mp3`)
      fs.writeFileSync(mp3, audio)
      // keep 0.04 s before the first word and 0.1 s after the last; the rest of the clip is dead air
      const cut = words?.length ? [Math.max(0, words[0][1] - 0.04), words[words.length - 1][2] + 0.1] : null
      await toWav(mp3, wav, post, cut)
      fs.rmSync(mp3, { force: true })
      const dur = wavSeconds(wav)
      // Fish/Saydi give no word times: get them from ElevenLabs forced alignment when that key is set, else spread them
      const aligned = !cut && (p === 'fish' || p === 'saydi') ? await alignWords(wav, text) : null
      const timed = cut ? words.map(([w, s, e]) => [w, (s - cut[0]) / post, (e - cut[0]) / post]).filter(([w]) => clean(w)) : aligned?.length ? aligned : spreadWords(text, dur)
      fs.writeFileSync(meta, JSON.stringify({ words: timed }))
    } else console.log(`cached  ${i + 1}/${story.beats.length}: ${text.slice(0, 60)}`)
    const dur = wavSeconds(wav), words = JSON.parse(fs.readFileSync(meta, 'utf8')).words
    const r3 = (v) => Math.round(v * 1000) / 1000
    lines.push({ index: i, text, start: r3(t), end: r3(t + dur), words: words.map(([w, s, e]) => ({ word: w, start: r3(t + s), end: r3(t + e) })) })
    parts.push(wav); t += dur
    if (i < story.beats.length - 1) { const pz = Number(beat.pause ?? pause); if (pz > 0) { parts.push(await silence(cache, pz)); t += pz } }
  }
  parts.push(await silence(cache, 0.6)); t += 0.6
  const list = path.join(vdir, 'concat.txt')
  fs.writeFileSync(list, parts.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'\n`).join(''))
  await ffmpeg('-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'libmp3lame', '-q:a', '2', path.join(vdir, 'voice.mp3'))
  fs.rmSync(list, { force: true })
  fs.writeFileSync(path.join(vdir, 'timing.json'), JSON.stringify({ provider: p, voice: main, duration: Math.round(t * 1000) / 1000, lines }, null, 1))
  await mouthData(vdir, story.fps ?? 30)
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0)
  console.log(`Done: voice/voice.mp3 (${t.toFixed(1)}s, ${Math.round((words / t) * 60)} words a minute) voice/timing.json (${lines.length} lines) and voice/mouth.json (lip-sync). Provider: ${p}, voice: ${main}.`)
}

// ---------- by hand: generate on fish.audio's website (free plan), then import the downloaded files ----------
const CHUNK_MAX = 480 // fish.audio's free plan takes up to 500 characters per generation
function chunkPlan(story) {
  const out = []; let cur = { beats: [], text: '' }
  for (const [i, beat] of story.beats.entries()) {
    const line = clean(beat.line)
    if (cur.beats.length && (cur.text + ' [long pause]\n' + line).length > CHUNK_MAX) { out.push(cur); cur = { beats: [], text: '' } }
    cur.beats.push(i); cur.text = cur.text ? cur.text + ' [long pause]\n' + line : line
  }
  if (cur.beats.length) out.push(cur)
  return out
}
async function chunks() {
  const story = readStory(), plan = chunkPlan(story), dir = path.join(PROJECT, 'voice', 'paste')
  fs.mkdirSync(dir, { recursive: true })
  for (const [k, c] of plan.entries()) fs.writeFileSync(path.join(dir, `${String(k + 1).padStart(2, '0')}.txt`), c.text + '\n')
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify(plan.map((c) => c.beats)))
  console.log(`${plan.length} piece(s) to paste on fish.audio, in order. Each is in voice/paste/NN.txt:`)
  for (const [k, c] of plan.entries()) console.log(`\n--- piece ${k + 1} (${c.text.length} characters) ---\n${c.text}`)
  console.log(`\nFor each piece: fish.audio -> Text to Speech -> the voice "Roblox rant" -> paste it as it is ([long pause] included) -> Generate Speech -> Download (an upgrade pop-up may appear: close it, the file still downloads).
Leave them in Downloads. Run: node voice.mjs import --wait   (it carries on by itself once all ${plan.length} are downloaded)`)
}
/** Silent runs (start, end in seconds) in mono samples x at rate sr: below -38 dB of the peak for at least minGap. */
function silentRuns(x, sr, minGap = 0.12) {
  const hop = Math.round(sr * 0.01), n = Math.floor(x.length / hop), env = new Float32Array(n)
  let peak = 1e-6
  for (let f = 0; f < n; f++) { let a = 0; for (let i = f * hop; i < (f + 1) * hop; i++) a += x[i] * x[i]; env[f] = Math.sqrt(a / hop); peak = Math.max(peak, env[f]) }
  const thr = peak * 0.0126, runs = []; let s = -1
  for (let f = 0; f <= n; f++) {
    const quiet = f < n && env[f] < thr
    if (quiet && s < 0) s = f
    if (!quiet && s >= 0) { if ((f - s) * 0.01 >= minGap) runs.push([s * 0.01, f * 0.01]); s = -1 }
  }
  return runs
}

/** Exact word times for a recording + its text, from ElevenLabs forced alignment (needs ELEVENLABS_API_KEY with
 *  "Forced Alignment" access). Returns [[word, start, end], ...] or null. */
async function alignWords(file, text) {
  const key = keyOf('elevenlabs'); if (!key) return null
  const form = new FormData()
  form.append('file', new Blob([fs.readFileSync(file)]), path.basename(file)); form.append('text', text)
  const r = await fetch('https://api.elevenlabs.io/v1/forced-alignment', { method: 'POST', headers: { 'xi-api-key': key }, body: form })
  if (!r.ok) { console.log(`(ElevenLabs alignment not used: HTTP ${r.status}${r.status === 401 ? ', the key needs "Forced Alignment" access' : ''}; cutting at the pauses instead)`); return null }
  const d = await r.json()
  return (d.words || []).filter((w) => w.text.trim()).map((w) => [w.text.trim(), w.start, w.end])
}
async function importVoice() {
  const story = readStory(), vdir = path.join(PROJECT, 'voice'), cache = path.join(vdir, 'cache'), from = path.resolve(args[0] && !args[0].startsWith('--') ? args[0] : path.join(vdir, 'fish'))
  const planFile = path.join(vdir, 'paste', 'plan.json')
  if (!fs.existsSync(planFile)) die('NO_PLAN: run "node voice.mjs chunks" first, paste those pieces on fish.audio, then import.')
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  if (plan.flat().length !== story.beats.length) die('The story changed after "chunks". Run "node voice.mjs chunks" again and make the pieces again.')
  const audioIn = (dir, after = 0) => fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(mp3|wav|m4a|ogg|opus|flac)$/i.test(f)).map((f) => path.join(dir, f))
    .filter((f) => fs.statSync(f).mtimeMs > after).sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs) : []   // the order they were downloaded
  let files = audioIn(from)
  // --wait: the person is still downloading the pieces; watch Downloads until all of them are there (up to 30 min)
  if (args.includes('--wait') && files.length < plan.length) {
    const dl = path.join(os.homedir(), 'Downloads'), t0 = Date.now(); let seen = -1
    console.log(`Waiting for ${plan.length} file(s) from fish.audio in Downloads...`)
    while (Date.now() - t0 < 30 * 60 * 1000) {
      const now = audioIn(dl, fs.statSync(planFile).mtimeMs).filter((f) => !/\.(crdownload|download|part)$/i.test(f))
      if (now.length !== seen) { seen = now.length; if (seen) console.log(`  ${seen} of ${plan.length} downloaded`) }
      if (now.length >= plan.length) { await new Promise((r) => setTimeout(r, 1500)); break }
      await new Promise((r) => setTimeout(r, 2000))
    }
  }
  // nothing in voice/fish/: take the files downloaded to the Downloads folder since "chunks" ran (fish.audio saves there)
  if (!files.length && !(args[0] && !args[0].startsWith('--'))) { files = audioIn(path.join(os.homedir(), 'Downloads'), fs.statSync(planFile).mtimeMs); if (files.length) console.log(`Using ${files.length} file(s) from Downloads: ${files.map((f) => path.basename(f)).join(', ')}`) }
  if (!files.length) die(`NO_FILES: download the pieces from fish.audio first (they go to Downloads), or put them in ${path.relative(PROJECT, from)}/.`)
  if (files.length !== plan.length) die(`Found ${files.length} audio file(s) in ${path.relative(PROJECT, from)}/, but there are ${plan.length} piece(s). Download one file per piece.`)
  fs.mkdirSync(cache, { recursive: true })
  const speed = Number(opt('--speed', 1)), pause = Number(opt('--pause', 0.15)), SR = 16000
  const lines = [], parts = []; let t = 0
  for (const [k, beats] of plan.entries()) {
    const r = spawnSync(await ffmpegPath(), ['-v', 'error', '-i', files[k], '-af', TRIM, '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 })
    if (r.status !== 0) die(`Could not read ${path.basename(files[k])}.`)
    const x = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, Math.floor(r.stdout.length / 4)), total = x.length / SR
    const texts = beats.map((i) => clean(story.beats[i].line))
    // 1) exact: ElevenLabs forced alignment of the whole piece (its own trim-free time base)
    const aligned = await alignWords(files[k], texts.join(' ')), toks = texts.map((t) => t.split(/\s+/).filter(Boolean).length)
    let segs = null
    if (aligned && aligned.length === toks.reduce((p, q) => p + q, 0)) {
      segs = []; let w0 = 0
      for (const n of toks) { const ws = aligned.slice(w0, w0 + n); w0 += n; const a = Math.max(0, ws[0][1] - 0.04), b = ws[n - 1][2] + 0.08; segs.push({ a, b, words: ws.map(([w, s1, e1]) => [w, s1 - a, e1 - a]), trim: false }) }
      console.log(`piece ${k + 1}: word times from ElevenLabs`)
    } else if (aligned) console.log(`piece ${k + 1}: the alignment did not match the text word for word; cutting at the pauses instead`)
    // 2) else: the [long pause] gaps between lines (the longest silences, in order, near where each line should end)
    if (!segs) {
      const lens = texts.map((s) => s.length + 4), sum = lens.reduce((a, b) => a + b, 0)
      const runs = silentRuns(x, SR, 0.3), cuts = []; let acc = 0, after = 0
      for (let j = 0; j < beats.length - 1; j++) {
        acc += lens[j]; const want = (total * acc) / sum
        let best = null, score = -1e9
        for (const [a, b] of runs) { const c = (a + b) / 2; if (c <= after + 0.2) continue; const sc = Math.min(1.2, b - a) * 6 - Math.abs(c - want); if (sc > score) { score = sc; best = [a, b] } }
        if (!best) die(`Could not find the pause after line ${beats[j] + 1} in ${path.basename(files[k])}. Paste the piece again with its [long pause] tags, generate, download and import again.`)
        cuts.push(best); after = (best[0] + best[1]) / 2
      }
      segs = [[0, cuts[0]?.[0] ?? total], ...cuts.map((c, j) => [c[1], cuts[j + 1]?.[0] ?? total])].map(([a, b]) => ({ a, b, words: null, trim: true }))
    }
    for (const [j, i] of beats.entries()) {
      const { a, b, words, trim } = segs[j], wav = path.join(cache, `import_${k}_${j}.wav`)
      // aligned times are on the raw file; pause cuts were measured on the trimmed audio
      await ffmpeg('-i', files[k], '-af', `${trim ? TRIM + ',' : ''}atrim=${Math.max(0, a - (trim ? 0.03 : 0)).toFixed(3)}:${(b + (trim ? 0.05 : 0)).toFixed(3)},asetpts=PTS-STARTPTS${speed !== 1 ? `,atempo=${speed}` : ''}`, '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16le', wav)
      const dur = wavSeconds(wav), r3 = (v) => Math.round(v * 1000) / 1000
      const timed = words ? words.map(([w, s1, e1]) => [w, s1 / speed, e1 / speed]) : spreadWords(texts[j], dur)
      lines.push({ index: i, text: texts[j], start: r3(t), end: r3(t + dur), words: timed.map(([w, s1, e1]) => ({ word: w, start: r3(t + s1), end: r3(t + e1) })) })
      parts.push(wav); t += dur
      if (i < story.beats.length - 1) { const pz = Number(story.beats[i].pause ?? pause); if (pz > 0) { parts.push(await silence(cache, pz)); t += pz } }
    }
  }
  parts.push(await silence(cache, 0.6)); t += 0.6
  const list = path.join(vdir, 'concat.txt')
  fs.writeFileSync(list, parts.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'\n`).join(''))
  await ffmpeg('-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'libmp3lame', '-q:a', '2', path.join(vdir, 'voice.mp3'))
  fs.rmSync(list, { force: true })
  fs.writeFileSync(path.join(vdir, 'timing.json'), JSON.stringify({ provider: 'fish-by-hand', voice: 'Roblox Rant', duration: Math.round(t * 1000) / 1000, lines }, null, 1))
  await mouthData(vdir, story.fps ?? 30)
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0)
  console.log(`Done: voice/voice.mp3 (${t.toFixed(1)}s, ${Math.round((words / t) * 60)} words a minute) from ${files.length} file(s), voice/timing.json (${lines.length} lines) and voice/mouth.json. Listen once: if a line starts or ends in the wrong place, say which.`)
}

// ---------- One continuous narration file (Kokoro, Google AI Studio, or the person's own) -> voice files ----------
/**
 * One continuous narration (WAV or MP3: ElevenLabs, Google AI Studio, the person's own voice) fitted to the lines.
 * The natural pauses stay as they are: the file is cut only in its silences, choosing the cuts whose line lengths best
 * match the text (a dynamic programme over every pause), so each line starts on its real first word.
 */
async function importAudio(fileArg) {
  const file = fileArg ?? (args[0] && !args[0].startsWith('--') ? path.resolve(args[0]) : null)
  if (!file || !fs.existsSync(file)) die('NO_FILE: give the WAV or MP3 to fit to the script: node voice.mjs import-audio <file>')
  const story = readStory(), vdir = path.join(PROJECT, 'voice'), cache = path.join(vdir, 'cache'), r3 = (v) => Math.round(v * 1000) / 1000
  fs.mkdirSync(cache, { recursive: true })
  const SR = 16000, rd = spawnSync(await ffmpegPath(), ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 })
  if (rd.status !== 0) die(`Could not read ${path.basename(file)}.`)
  const x = new Float32Array(rd.stdout.buffer, rd.stdout.byteOffset, Math.floor(rd.stdout.length / 4)), hop = SR / 100, nF = Math.floor(x.length / hop)
  const db = new Float32Array(nF); let peak = -120
  for (let f = 0; f < nF; f++) { let e = 0; for (let k = 0; k < hop; k++) { const v = x[f * hop + k]; e += v * v } db[f] = 10 * Math.log10(e / hop + 1e-12); peak = Math.max(peak, db[f]) }
  const thr = peak - Number(opt('--silence', 32)), quiet = (f) => db[f] < thr
  let a = 0; while (a < nF && quiet(a)) a++
  let b = nF - 1; while (b > a && quiet(b)) b--
  // the pauses inside the speech: [start, end] in seconds, 70 ms or longer
  const gaps = []; for (let f = a; f <= b; f++) if (quiet(f)) { let g = f; while (g <= b && quiet(g)) g++; if (g - f >= 7) gaps.push([f / 100, g / 100]); f = g }
  const t0 = a / 100, t1 = (b + 1) / 100, n = story.beats.length
  if (gaps.length < n - 1) die(`ALIGN: found ${gaps.length} pauses for ${n} lines. Ask for a reading with a short breath between sentences, or use import-lines with one file per line.`)
  const texts = story.beats.map((bt) => clean(bt.line))
  const spoken = (tx) => tx.replace(/\d+/g, (m) => 'x'.repeat(m.length === 1 ? 5 : m.length === 2 ? 11 : 16)).replace(/(^|\s)h(\s|$)/g, '$1heure$2')   // digits are said as words: 23 h 59 is long
  const w = story.beats.map((bt, i) => spoken(bt.spoken ?? texts[i]).replace(/\s+/g, '').length + 4), W = w.reduce((p, q) => p + q, 0)
  const speech = (t1 - t0) - gaps.reduce((p, g) => p + g[1] - g[0], 0), exp = w.map((v) => (v / W) * speech)
  // cut c: 0 = the start, 1..G = gap g-1, G+1 = the end. A line runs from the end of one cut to the start of the next.
  const G = gaps.length, cs = (c) => (c === 0 ? t0 : gaps[c - 1][1]), ce = (c) => (c === G + 1 ? t1 : gaps[c - 1][0])
  const inner = (c0, c1) => { let s0 = 0; for (let g = c0; g < c1 - 1; g++) s0 += gaps[g][1] - gaps[g][0]; return s0 }   // pauses left inside a line
  const INF = 1e18, cost = Array.from({ length: n + 1 }, () => new Float64Array(G + 2).fill(INF)), from = Array.from({ length: n + 1 }, () => new Int32Array(G + 2).fill(-1))
  cost[0][0] = 0
  for (let i = 1; i <= n; i++) for (let c1 = i; c1 <= G + 1 - (n - i); c1++) { if (i === n && c1 !== G + 1) continue
    for (let c0 = i - 1; c0 < c1; c0++) { if (cost[i - 1][c0] === INF) continue
      const d = ce(c1) - cs(c0) - inner(c0, c1), e = exp[i - 1], gapBonus = c1 <= G ? Math.min(0.6, gaps[c1 - 1][1] - gaps[c1 - 1][0]) : 0
      const v = cost[i - 1][c0] + ((d - e) * (d - e)) / Math.max(0.25, e) - 0.8 * gapBonus
      if (v < cost[i][c1]) { cost[i][c1] = v; from[i][c1] = c0 } } }
  const cuts = [G + 1]; for (let i = n, c = G + 1; i > 0; i--) { c = from[i][c]; cuts.unshift(c) }
  const lines = []
  for (let i = 0; i < n; i++) { const s0 = cs(cuts[i]), e0 = ce(cuts[i + 1]), words = spreadWords(texts[i], e0 - s0).map(([wd, ws, we]) => ({ word: wd, start: r3(s0 + ws), end: r3(s0 + we) }))
    lines.push({ index: i, text: texts[i], start: r3(s0), end: r3(e0), words }) }
  const src = path.join(vdir, 'source.wav'); if (path.resolve(file) !== src) await ffmpeg('-i', file, '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16le', src)   // kept, so one line can be cut or replaced later
  const out = path.join(vdir, 'voice.mp3'); fs.rmSync(out, { force: true })
  await ffmpeg('-i', file, '-af', 'apad=pad_dur=0.6', '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '2', out)
  const total = x.length / SR + 0.6
  fs.writeFileSync(path.join(vdir, 'timing.json'), JSON.stringify({ provider: 'imported-audio', voice: 'imported', duration: r3(total), lines }, null, 1))
  await mouthData(vdir, story.fps ?? 30)
  console.log(`Done: voice/voice.mp3 (${total.toFixed(1)}s), voice/timing.json (${lines.length} lines, cut in ${n - 1} of ${G} pauses) and voice/mouth.json from ${path.basename(file)}.`)
}

/** One audio file per line (voice/lines/line_000.wav ...: kokoro_lines.py, or any recording cut per line): exact line timing. */
async function importLines() {
  const dir = path.resolve(args[0] && !args[0].startsWith('--') ? args[0] : path.join(PROJECT, 'voice', 'lines'))
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(wav|mp3|m4a|ogg|flac)$/i.test(f)).sort().map((f) => path.join(dir, f)) : []
  const story = readStory(), vdir = path.join(PROJECT, 'voice'), cache = path.join(vdir, 'cache')
  if (files.length !== story.beats.length) die(`NO_FILES: ${files.length} audio file(s) in ${path.relative(PROJECT, dir) || dir}, but story.json has ${story.beats.length} lines. One file per line, in order.`)
  fs.mkdirSync(cache, { recursive: true })
  const pause = Number(opt('--pause', 0.12)), speed = Number(opt('--speed', 1)), r3 = (v) => Math.round(v * 1000) / 1000
  const lines = [], parts = []; let t = 0
  for (const [i, beat] of story.beats.entries()) {
    const wav = path.join(cache, `line_${i}.wav`); fs.rmSync(wav, { force: true })
    await toWav(files[i], wav, speed, null)
    const dur = wavSeconds(wav), text = clean(beat.line)
    const words = spreadWords(text, dur).map(([w, s, e]) => ({ word: w, start: r3(t + s), end: r3(t + e) }))
    lines.push({ index: i, text, start: r3(t), end: r3(t + dur), words })
    parts.push(wav); t += dur
    const gap = beat.pause ?? pause   // a beat may hold a longer silence after it ("pause": 0.6) before a reveal
    if (i < story.beats.length - 1 && gap > 0) { parts.push(await silence(cache, gap)); t += gap }
  }
  parts.push(await silence(cache, 0.6)); t += 0.6
  const list = path.join(vdir, 'concat.txt'), out = path.join(vdir, 'voice.mp3')
  fs.writeFileSync(list, parts.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'\n`).join(''))
  fs.rmSync(out, { force: true }); await ffmpeg('-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'libmp3lame', '-q:a', '2', out)
  fs.rmSync(list, { force: true })
  fs.writeFileSync(path.join(vdir, 'timing.json'), JSON.stringify({ provider: 'lines', voice: 'imported', duration: r3(t), lines }, null, 1))
  await mouthData(vdir, story.fps ?? 30)
  console.log(`Done: voice/voice.mp3 (${t.toFixed(1)}s), voice/timing.json (${lines.length} lines) and voice/mouth.json from ${files.length} line files.`)
}

/** Line numbers start at 1, like the script the person reads. */
function lineAt(n) {
  const tm = JSON.parse(fs.readFileSync(path.join(PROJECT, 'voice', 'timing.json'), 'utf8')), L = tm.lines, i = Number(n) - 1
  if (!(i >= 0 && i < L.length)) die(`LINE: give a line number from 1 to ${L.length}.`)
  if (!fs.existsSync(path.join(PROJECT, 'voice', 'source.wav'))) die('NO_SOURCE: import the narration with import-audio first (it keeps voice/source.wav).')
  return { L, i, from: i ? (L[i - 1].end + L[i].start) / 2 : 0, to: i + 1 < L.length ? (L[i].end + L[i + 1].start) / 2 : null }
}
/** cut-line <n>: take a line out of the voice and the script, keep every other word as it was recorded. */
async function cutLine() {
  const { i, from, to } = lineAt(args[0]), vdir = path.join(PROJECT, 'voice'), src = path.join(vdir, 'source.wav'), tmp = path.join(vdir, 'cache', 'cut.wav')
  fs.mkdirSync(path.join(vdir, 'cache'), { recursive: true })
  await ffmpeg('-i', src, '-af', to == null ? `atrim=0:${from}` : `aselect='not(between(t,${from},${to}))',asetpts=N/SR/TB`, tmp)
  const story = readStory(), gone = story.beats.splice(i, 1)[0]; fs.writeFileSync(path.join(PROJECT, 'story.json'), JSON.stringify(story, null, 1))
  console.log(`Cut line ${i + 1}: "${gone.line}". story.json has ${story.beats.length} lines now: update "places" line numbers, and the scene if it counts lines (switch on beat ids instead).`)
  fs.copyFileSync(tmp, src); await importAudio(src)
}
/** replace-line <n> <file> [--text "new words"]: one new recording of one line, put in its place. */
async function replaceLine() {
  const { i, from, to } = lineAt(args[0]), file = args[1] && path.resolve(args[1]); if (!file || !fs.existsSync(file)) die('NO_FILE: node voice.mjs replace-line <n> <new recording of that line>')
  const vdir = path.join(PROJECT, 'voice'), src = path.join(vdir, 'source.wav'), c = path.join(vdir, 'cache'); fs.mkdirSync(c, { recursive: true })
  const a = path.join(c, 'a.wav'), m = path.join(c, 'm.wav'), b = path.join(c, 'b.wav'), out = path.join(c, 'spliced.wav')
  const gapA = 0.18, gapB = 0.18
  await ffmpeg('-i', src, '-af', `atrim=0:${from},apad=pad_dur=${gapA}`, a)
  await ffmpeg('-i', file, '-af', TRIM, '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16le', m)
  if (to != null) await ffmpeg('-i', src, '-af', `atrim=start=${to},asetpts=PTS-STARTPTS`, b)
  await ffmpeg('-i', a, '-i', m, ...(to != null ? ['-i', b] : []), '-filter_complex', to != null ? `[0][1]concat=n=2:v=0:a=1[x];aevalsrc=0:d=${gapB}[s];[x][s][2]concat=n=3:v=0:a=1` : '[0][1]concat=n=2:v=0:a=1', out)
  const text = opt('--text'); if (text) { const story = readStory(); story.beats[i].line = text; fs.writeFileSync(path.join(PROJECT, 'story.json'), JSON.stringify(story, null, 1)) }
  fs.copyFileSync(out, src); await importAudio(src); console.log(`Replaced line ${i + 1}${text ? ` with "${text}"` : ''}.`)
}

loadEnv()
const cmd = process.argv[2]
const run = { check, voices, sample, make, chunks, import: importVoice, 'import-audio': () => importAudio(), 'import-google': () => importAudio(), 'import-lines': importLines, 'cut-line': cutLine, 'replace-line': replaceLine }[cmd]
if (!run) die('Usage (in the workspace): node voice.mjs check | voices | sample --text "..." | make [--provider saydi|fish|elevenlabs] [--voice id] [--pause 0.15] [--speed 1.0] | chunks | import [folder] | import-audio <file.wav|mp3> | import-lines [folder] | cut-line <n> | replace-line <n> <file> [--text "..."]')
await run()
