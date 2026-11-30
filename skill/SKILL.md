---
name: Pals Shorts - Dans cette ville
description: Use when someone asks to make a "Dans cette ville" / "In this town" story video, a short with round party-game avatars (big round heads, drawn faces, the cute avatar look of console party games), a story short for TikTok, YouTube Shorts or Reels, or says "fais-moi une vidéo dans cette ville". Also use to set up, voice, preview, fix or re-render one of these videos, to set up the Kokoro TTS or Google AI Studio voice, or to use the person's own audio.
---

## Boot screen — do this first, every activation

The moment this skill is activated, before any other words, tool call, question, or step of the flow, print this boot screen exactly, then continue with the flow. Never explain it.

```text
   .-------------------------------------------.
   |   ( o o )    D A N S   C E T T E          |
   |    \___/          V I L L E               |
   |   PALS SHORTS · round little townsfolk    |
   '-------------------------------------------'
```
<span style="color:hotpink">PALS SHORTS · des petits habitants tout ronds, une règle bizarre</span>

# Pals Shorts — Dans cette ville

A vertical story short with **round party-game avatars**: big soft heads with drawn faces (white eyes with a coloured iris, brows, a small nose, coloured lips) that change expression and lip-sync, smooth helmet hair, small rounded bodies in one bright favourite colour, ball hands and round shoes. A world that is different every time (suburb, meadow, town square, shop street, rooms, or a place built from a free 3D kit), people walking and cars driving, word captions, a narrator's voice, music and sound effects. Everything is drawn in code by the three.js engine in `template/`. The person needs no game, no Blender and no coding.

The avatars are an original design in that cute console-avatar style. **Never call them by a console maker's or a game's name, and never put a game logo, console name or brand on screen.**

This skill is complete on its own: it sets up everything it needs, does the voice itself (`voice.mjs`) and renders itself (`render.mjs`). Never search a marketplace, install other skills or use the computer's built-in voices for it.

The person only makes choices. You run every command and write every file. **Talk to the person in their language (French by default)**, in plain words; never show code unless asked. Never ask the person to paste a key into the chat.

## The flow

Do the steps in order. A step marked **STOP** ends your turn: show the thing, ask, and wait. If the person already gave a rule, a story or a script, skip to the step after it. If they say "just make it" / "fais-la", pick your top idea, write the whole script, and still stop at step 4 so they can choose the voice. **Script first, always:** until the script in step 3 is written and approved, do not mention, ask about, check, pick, sample or generate any voice. Voice begins only after that approval.

| # | Step | The person gets | Stop? |
|---|---|---|---|
| 1 | Set up (first time only) | "Prêt" | no |
| 2 | Story ideas | 6 ideas, your top 3, plus option 7 (custom) | **STOP: they pick one** |
| 3 | Script | the full script and its length | **STOP: they approve or edit** |
| 4 | Voice | the finished voice audio | **STOP: they pick 1, 2 or 3** |
| 5 | Plan | cast, places, moods in 5–8 lines | no |
| 6 | Build and check | a sheet of stills | **STOP: they approve the look** |
| 7 | Render | the video file | **STOP: what to change?** |

### 1. Set up (first time only)

The workspace is the folder `pals-shorts` in the person's home folder (`~/pals-shorts` on Mac and Linux, `%USERPROFILE%\pals-shorts` on Windows). If it already has `node_modules` and `setup.mjs`, skip to step 2.

1. **Node.js.** Run this skill's Node check, which installs Node.js for this user only when the computer has none (no admin needed):
   - Mac or Linux: `bash <this skill>/template/install/node.sh`
   - Windows: `powershell -NoProfile -ExecutionPolicy Bypass -File <this skill>\template\install\node.ps1`

   Its last line is `NODE=<path>`. Use that path as `node` (and the `npm` next to it) for every command in this skill. A line starting with `FAILED:` says what to tell the person.
2. Copy everything inside this skill's `template/` folder into the workspace. Never copy over a file that is already there (the person's `.env`, `history.json` and finished videos stay).
3. In the workspace run `node setup.mjs`. It installs three.js, a browser for drawing the frames and ffmpeg (a few minutes and about 400 MB the first time), draws one test picture and prints `READY`. A line starting with `FAIL` says what to do.
4. Tell the person "Prêt !". Say nothing about voices, keys or providers here — that belongs to step 4, after the script is approved.

**One video at a time.** The video is built in the workspace itself (`story.json`, `voice/`, `scenes/<name>.js`, `stills/`, `out/`). Before starting a new story when the workspace already has one, move that video's `story.json`, `voice/`, `out/`, `stills/` and its scene file into `done/<its short name>/`, and put back the template's example `story.json`.

### 2. Story ideas (STOP)

Read `script.md` (section 0 decides whose story it is; "Language" says how to write in French). **A script the person brought is voiced word for word**: only split it into lines, suggest at most 3 changes and make none without a yes. With nothing given, show **exactly 6 ideas** as a table (the opening line — "Dans cette ville, …" —, what you see, who it is about, **what keeps people watching** (a countdown, a mystery, a stake), **the twist or punchline at the end**, which shape). **The ideas are goofy by default**: absurd rules with pictures that make people laugh in one second (a granny doing backflips, a baby running a bank). A rule that is only "nice" or "strange" is not enough across at least 3 of the five shapes in `script.md`, mark your top 3 with one line each on why, and ask which one. Always add a final row **7 — Ta propre histoire (idée perso)**. If they pick 7, ask them for their rule, idea or script and **STOP**; do not invent one for them. `examples.md` has finished scripts (in English); never reuse them.

### 3. Script (STOP)

**After they pick the idea, first ask for the video length and STOP.** Ask exactly: "Quelle durée pour la vidéo ? 1) 30 secondes  2) 40 secondes  3) Une minute." Wait for their answer; do not write or show the script before they choose. If they name another length, use it. Then write the complete narration script to that length — in French: words = seconds × 3.6 (30 s ≈ 110 words, 40 s ≈ 145, 60 s ≈ 215); in English: × 4.3 (30 s ≈ 130, 40 s ≈ 170, 60 s ≈ 260). **Write it with this method, every time** (script.md, "Retention"):
1. **The thread before the lines:** the open question asked in the first 3 seconds and answered only at the end; the clock or stake that makes it urgent ("7 jours… sinon c'est pour toujours. Il me reste 1 heure."); the twist; 3–4 clues hidden in early lines that make sense on a rewatch.
2. **Two hooks**, pick the one that can't be said of any other story.
3. **A MAIS / DONC spine:** every line follows from or turns against the one before; never "et puis". A gag list is not a story.
4. **The logic pass:** read the script as a viewer who knows only what was said so far. Nothing contradicts what we already know (no "personne n'a vu son visage" right after we learned who did it), no line answers the open question early.
5. **The spoiler map:** the twist, and for every clue the first line it may appear in — on screen as well as in words (a face, a tail, a name written big on a sign all count).
6. **Score it** (hook, retention, payoff, comments, sounds human), each out of 10; anything under 8 is rewritten before the person sees it.

Show **every plain line** in story order (one line per shot), with the title and the word count above them, then under it the thread, the twist and your scores in 3 short lines — **never as a numbered table**, which looks like the idea-picking list — and ask in bold, exactly: **TU VALIDES LE SCRIPT ? (OUI / NON)**. This is a **STOP**. Nothing about a voice, provider, key, sample or sound may be said or done before they approve the words. On approval, go to step 4; writing `story.json` is its first action.

### 4. Voice (STOP: they pick 1, 2 or 3)

Write `story.json` in the workspace: copy the shape of the template's `story.json`, one beat per sentence or phrase, every beat `"style": "town"`, without the `"example"` and `"seconds"` fields. Add `"lang": "fr"` for a French script.

**Ask exactly this, then STOP and wait:**

Say first, in one line, which options sound like a real person: option 3 (their own voice) and option 4 (ElevenLabs) sound human; Kokoro (option 1) sounds like a robot and TikTok viewers hear it at once.

CHOISIS UNE OPTION POUR LA VOIX.

1) Kokoro TTS — [GRATUIT] je le télécharge et l'installe ici, sans compte.

2) Google AI Studio — [GRATUIT] je l'ouvre dans ton navigateur et tu te connectes avec Google.

3) Mon propre audio — [GRATUIT] tu m'envoies l'audio à utiliser pour la vidéo (ta voix, par exemple).

4) ElevenLabs — [CRÉDITS] la voix la plus naturelle, comme un vrai créateur TikTok (seulement si la personne a un compte ElevenLabs connecté à l'agent).

Offer option 4 only when an ElevenLabs connector or tool is available to you; never ask for an ElevenLabs key in the chat. Do not offer any other provider. Do not install anything before they pick. If the person finds Kokoro robotic, say plainly that option 3 or 4 sounds human and Kokoro does not.

- **1 — Kokoro TTS.** First print `Téléchargement de Kokoro TTS...`. Then, without asking anything else and without showing code:
  - **On Windows:**
    1. Download this exact file into the workspace's `kokoro-windows/` folder: `https://github.com/mirbehnam/Kokoro-TTS-windows/releases/download/v3/Kokoro-TTS-Windows-Gradio-CPU-x64-v1.0.7z`. Check the file exists and is non-empty before continuing. Do **not** use npm and do not install any other TTS package.
    2. Unpack it with 7-Zip (`C:\Program Files\7-Zip\7z.exe x "<archive>" -o<kokoro-windows folder> -y`). If the package contains an eSpeak setup program, install it with its defaults without asking the person.
    3. Start `run_gradio.bat` from the unpacked folder in the background. Wait for its local address (the README says `http://127.0.0.9:7860/`; use the address it prints if different).
    4. Open that local address with the browser tools. Paste the approved script straight into the text box, pick the voice — **French script: `ff_siwis`**; English script: a clear young-sounding voice such as `af_bella` — use a slightly fast speed, and generate. Do not paste the script into the chat.
  - **On Mac or Linux (or any computer where the Windows app is not wanted):** the line-by-line route, which also times every line exactly.
    1. In the workspace: `python3 -m venv kokoro-venv`, then `kokoro-venv/bin/pip install kokoro-onnx soundfile`. French needs `espeak-ng` (Homebrew on Mac, the package manager on Linux): say so plainly if it's missing.
    2. Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from `https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0` into the workspace's `kokoro-model/` folder.
    3. Run `kokoro-venv/bin/python kokoro_lines.py` (French `ff_siwis` or English `af_bella`, picked from `story.json` "lang"; `--speed 1.15` by default). It writes one WAV per line into `voice/lines/`.
    4. Run `node voice.mjs import-lines` instead of `import-audio`: every line keeps its exact timing. Give a reveal some air with `"pause": 0.6` on the beat before it in `story.json`, then run `import-lines` again.
  5. (Windows app route) Save the audio into the workspace, then run `node voice.mjs import-audio <file>` to write `voice/voice.mp3`, `voice/timing.json` and `voice/mouth.json`. Check all three exist before continuing.
  6. Tell the person the audio is ready and that they can ask to change the voice later. Do **not** stop for a sample approval; the script approval already covers the audio.
- **2 — Google AI Studio.** Use the person's **real Chrome**, never the in-app browser: Google rejects the in-app browser as "not secure".
  1. Find Chrome (Windows: `"$env:ProgramFiles\Google\Chrome\Application\chrome.exe"`, `"${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"` or `"$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"`; Mac: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`).
  2. Launch a real Chrome window with a debugging port and a separate profile folder (`--remote-debugging-port=9222 --user-data-dir=<temp profile folder> --no-first-run --new-window <the AI Studio speech page URL>`). A separate profile is required for Chrome to allow remote debugging.
  3. Ask the person to sign in with their Google account in that Chrome window. When they say they are logged in, tell them "Attends — je m'occupe de tout à partir d'ici."
  4. Drive **that same Chrome** through the Chrome DevTools Protocol with the workspace's puppeteer: `puppeteer.connect({ browserURL: 'http://127.0.0.1:9222' })`, find the AI Studio page. Never ask for an API key, and never paste the script into the chat — it goes directly into the page. For a French script, add a short style instruction in the page's style field if it has one ("Lis en français, ton enjoué de conteur, rythme rapide").
  5. **Google AI Studio will not generate audio longer than 30 seconds.** Split the approved script into 30-second chunks at beat boundaries (about 105 French words or 125 English words maximum per chunk, never mid-sentence). For each chunk in order: clear the text box, paste that chunk, keep the same voice, run it, wait until it finishes, and save the WAV into the workspace as `chunk-1.wav`, `chunk-2.wav`, ... Start the next chunk only after the previous one has finished. If the download button will not produce a file, ask the person to save that chunk's WAV to Downloads.
  6. Merge the numbered WAVs in **exact order** into one file (`ffmpeg -f concat -safe 0 -i list.txt -c copy voice-source.wav`), then run `node voice.mjs import-audio voice-source.wav`. Check that `voice/voice.mp3`, `voice/timing.json` and `voice/mouth.json` all exist.
- **3 — The person's own audio.** Ask only for the path to their audio file (WAV or MP3); accept a drop into the workspace. Check the file exists and is readable, then run `node voice.mjs import-audio <file>` to fit it to the approved script and write `voice/voice.mp3`, `voice/timing.json` and `voice/mouth.json`. Do not generate anything and do not ask for a key. If their file does not cover every line, say so plainly and offer option 1 or 2 instead.

- **4 — ElevenLabs.** Search French voices made for short videos (`social_media`, sorted by use): good picks are "Hugo – Punchy French Creator", "Léo – Energetic & Engaging", "Anatole – Teenager-like voice". First make a 10-second sample of the hook with 2–3 voices (one take each) and let the person pick. Then **price the full narration** (an estimate before generating) and generate it **in one piece** with the model that takes audio direction (eleven_v4), the script as flowing paragraphs, numbers written as words ("vingt-trois heures cinquante-neuf"), "…" before a reveal. Download the MP3 into the workspace and run `node voice.mjs import-audio <file>`: it cuts the file in its real pauses, so every line starts on its first word and the natural rhythm stays.

**Changing one line later never means a new full recording:** `node voice.mjs cut-line <n>` takes a line out of the voice and the script, `node voice.mjs replace-line <n> <file> --text "…"` puts one new recording of one line in its place (generate only that line, same voice). Line numbers shift after a cut: re-read `story.json` before the next command.

**After any option, first tell the person in bold that the audio is ready** — for example `**AUDIO PRÊT — voix générée (60,8 s, 51 lignes).**` with the duration and line count. Only then go to step 5. If the person later dislikes the voice, regenerate it with another voice or another file instead of arguing.

### 5. Plan (no stop)

Tell the person in 5–8 lines, then build without waiting:
- **Beat ids:** give every beat in `story.json` a short `"id"` ("hook", "bank", "reveal-tail"…). The scene switches on `beat.id`, never on the line number, so a line can be cut or added later without breaking every shot after it.
- **The spoiler map** (from step 3): which shots may show which clue, and the first shot where the twist may be seen. Before that shot the twist is never in the picture: show it from the narrator's eyes (a low camera at a dog's height, a hand, a shadow), off-screen, or blurred.
- **The cast:** each main character in a few words: favourite colour (on the top — never the same colour twice in one cast), hair style and colour, build and size, one thing they wear or have drawn on the face (glasses, a cap, freckles, a moustache). Never the example's people.
- **The places:** run `node render.mjs history` to see recent videos. Give every line a place the story asks for. Build each one, in this order:
  1. **A kit** (`kit:<kit-id>`): `node pf.mjs kits <words>` lists Polyfork's ~55 free themed kits (hospital, cafe, school, farm, campground, coast, airport, stadium, pirate cove, medieval village, little tokyo, new york city...). `node pf.mjs place <kit-id>` fetches it; `kitPlace({ kit, mode: 'room' | 'yard', seed })` builds it (api.md, "Places from kits").
  2. **A world** (`world:<kind>`): `suburb`, `meadow`, `plaza` or `city`, with the story's own houses and cars.
  3. **A room** (`room:<kind>`): `living`, `classroom`, `diner`, `library`, `bedroom`.
  4. **By hand** (`hand`, with a `why`): only for what nothing else has.
  **Kits first, always:** they bring real buildings, furniture and props, and nothing hand-made looks as good. `pf.mjs` goes through a proxy by itself; in a locked-down cloud session the host `polyfork.dev` must be allowed (ask for it once, it is free). A set built by hand without dressing looks bare and nobody stops scrolling for it.
  **Every place is dressed** (look.md, "Sets that catch the eye"): `kitPlace` is rich by default; around the stage add `dress({...})` (planters, bushes, lamps, benches, parasols, balloons, signs…) behind, beside and in the front corners, plus `bunting` or lamps for colour. A hand-built place gets at least 20 dressed things.
  Write the plan into `story.json` `"places"` (api.md, "The place plan"). Pick a theme (`sunny` or `pastel` suit this soft look best; `autumn`, `snow`, `night` when the story needs them) and a seed the history doesn't show.
- **Effects, line by line:** name what each line shows happening and the engine tool for it: something appearing or turning real → `d.appear` (sparkles); vanishing → `d.vanish`; a crash or a hit → `d.knock` + `d.shake`; magic, music, a bird → `d.burst('sparkle' | 'notes' | 'feathers')`; a note, a sign or a clock the story mentions → `d.insert`; **only when the story is about drawing** → `sketchbook`/`drawOn`; someone in the air → `d.fall`/`d.jump`; a car → `d.drive`. Use an effect where the line really has an event, never one that doesn't fit the story. Dust on landings, take-offs, hits and braking comes by itself.
- **Moods:** which shots go `night`, `danger`, `memory`, `warm` or `cold`.
- **The models:** every thing a line names (a sheep, a bus, a locker) is a real free model: from the place's kit, or `node pf.mjs search <words>` then `node pf.mjs get <id>...` (api.md, "Real models"). List them in the place's `"models"`.

### 6. Build and check (STOP)

Write `scenes/<name>.js`. Read `look.md` (shot rules) and `api.md` (what you can call, and "Characters" for the avatars) first, and start from `scenes/example-game.js` (the game layer, shot presets, effects) and `scenes/balloons.js` for the pattern: the world is built once in `create`, and `update` has one block per line with 2–3 sub-shots cut on spoken words. Copy its helpers, never its story, cast or places. Build characters with `Pal({...})` (api.md). Use the ready-made props before building your own (api.md, "Ready-made props": a pet dog, a bouquet, a wanted poster, a house whose door opens onto a lit hall), and the helpers that keep the physics right: `d.hold` for anything in a hand, `c.sit(seatTop)` for sitting, `c.spin(angle)` for flips and tumbles, `d.shot('two', a, { with: b })` for two people. Point every beat's `"scene"` at your file.

1. `node render.mjs check` lists the lines and their timing.
2. `node render.mjs stills lines` renders 3 pictures per line (start, middle, end) and makes `stills/sheet-1.jpg`, `sheet-2.jpg`… (6 lines each). **Read every sheet yourself** and fix everything below before showing anything; then `node render.mjs stills lines 12-15` for the lines you changed. Every `ISSUE` line must be gone (`MOVED` too: someone standing inside furniture is pushed out every frame and the shot jitters):
   - **the spoiler map holds:** no face, tail, name or object of the twist in any shot before its line
   - **logic and continuity:** a door that was opened stays open, a held thing stays in the hand, people are where the last shot left them
   - **physics:** feet on the ground or on a seat, held things in the hand (not floating), nobody through a door, wall or table, flips turn round the body's middle, anything seen through a door or window has a real room behind it (never a flat dark panel)
   - **eye-catching:** at least 5 different, colourful things behind the people in every shot; no shot where bare floor, bare wall or empty sky fills more than about 40 % of the picture; white floors and walls never burn out
   - **framing:** both people whole in a two-shot, the speaker's face visible (not the back of the head, not behind a table or a bouquet), nothing big blocking the lens, no black sky, every set has a background
   - every face readable and expressive, nothing cut off, nobody hidden behind a prop or a caption (the bottom third is for captions)
   - the thing each line talks about is in the picture, and every action it names is visible
   - a `CLIP` line means something passes through something: change the pose or move people at least 4.4 studs apart
   - nobody walks backward or on the spot, nobody stands inside a hedge, fence, wall or prop, no car touches a car or a person, nothing stands between the camera and the subject
   - **nobody is stuck:** compare stills a second apart; a falling, flying or walking character must be somewhere else in each one (look.md, "Falls, jumps, flights"). Sample 3–4 stills inside every action, not only one per line.
3. Show the person the sheets and ask what to change. Change only what they name, then make stills for those lines again.

### 7. Render (STOP)

`node render.mjs video --jobs 4` (4 pieces rendered side by side, then joined: much faster; use the number of cores, 2 on a small laptop). It refuses while any frame has a `CLIP` problem and prints `CLIP at <time> (beat N): …`: fix those and run it again. Before you hand it over, pull 6–8 frames from `out/video.mp4` at the key moments (the hook, the turn, the reveal) and look at them: the video is what people see, not the stills. Give the person `out/video.mp4` (the full path) and ask what to change. To change one part, edit only that line's block and render again. You can't see motion or hear sound: tell them to watch and listen once.

Optional live view: `node render.mjs preview` (start it in the background); the person opens the printed address and clicks to play with sound.

## Voice files

The voice routes are the ones in step 4: Kokoro TTS, Google AI Studio in the browser, the person's own audio file, or ElevenLabs through a connected account. No API key or `.env` is part of this skill. Never ask the person for a key, and never ask them to paste a key into the chat.

`import-audio` fits one continuous narration file (WAV or MP3) to the approved lines, cutting only in its silences, and writes `voice/voice.mp3`, `voice/timing.json` and `voice/mouth.json`. Check all three exist before moving on.

## Rules that don't bend

- **Stop at every STOP.** No build time on a story the person hasn't approved.
- **The person's own script is never rewritten** without their yes.
- **Every video is new:** new rule, new names, new cast, new places, a new theme or seed. The place plan and `history.json` enforce it; never work round a refusal by renaming a place or faking `"repeat"`.
- **Never turn off the frame check** or hide a character from it to get a render through. Fix the pose.
- **Nothing passes through anything.** Parked cars stay in the parking lanes (x 5.3 and 15.7, away from z 0); driven cars use the middle lanes (one lane at x 10.5 with Polyfork cars; otherwise x 9 and 12.2). Two people side by side stand 4.4 studs apart or more. People stand on open ground; someone meant to lean on or sit in something sets `c.touching = true` for that frame.
- **Extras and traffic come from `life()`** (NPCs walk clear lanes, cars drive spaced in one lane). Never hand-place extras on lawns or by hedges.
- **Walking moves people:** `d.walk(...)` in a straight line, `d.walkTo(...)` whenever something stands in the way; never `c.walk()` alone (that is a moonwalk).
- **Frame people with `d.shot(...)`** (face, medium, wide, low, top, ots, two); the framing check refuses a speaker out of frame or an empty shot (`d.allowEmpty()` for a shot of a thing).
- **Use the game layer:** `d.walkTo` when someone goes somewhere, `d.jump`/`d.fall` for anything in the air, `d.appear`/`d.vanish` + `d.burst` for magic, `d.drive` for cars, `d.knock` for things hit, `d.insert` for a clock or a note. `scenes/example-game.js` shows each one; copy the patterns, never the story.
- **Falls and jumps use the engine:** `d.fall(...)` and `d.jump(...)` (real arcs that land on the true surface). Never animate a fall by hand.
- **`MOVED:` lines after `stills`** mean someone was placed inside a prop: fix their spot in the scene.
- **Things move like things:** a door swings on its hinge, a car drives or brakes to a stop, nothing appears out of nowhere inside a shot.
- **The camera never sits behind a prop.**
- **Sound effects** follow look.md (Sound): one sound per thing that appears, a whoosh only on a change of place, never louder than the voice. Read `out/sfx-plan.json` after every render.
- **Safe for kids:** no one is hurt on screen, no swearing, no real brands, games, consoles or real people on signs or in captions.
- **Never spoil the twist on screen** before its line (spoiler map), and never let two lines contradict each other (logic pass).
- **Nobody is placed inside furniture or walls** (`MOVED` blocks the video), and anything held goes through `d.hold`.
- **Say what you checked.** You see stills, not motion or sound.

## Settings in story.json

`"captions": false` (the scene draws the captions in this look), `"keys": [...]` (coloured key words: the rule's thing, names, counted numbers — accents are fine), `"caption"` for another caption style (api.md). **Background music:** `"music": "audio/bg.mp3"`, `"musicVolume": 0.12`, `"sound": { "bed": "none", "music": -14 }`. `audio/bg.mp3` is the supplied track; keep those fields unless the person brings their own music. The renderer loops it under the voice automatically. Sound effects are automatic; `"sfx": false` turns them off.

## Files

- `script.md`: how to write the story (five shapes, French rules). `examples.md`: finished scripts (English).
- `look.md`: pacing, shots, acting, characters, captions and sound.
- `api.md`: the round avatars (`Pal`), faces, lip-sync, worlds, kits, models, light, camera, captions, the frame check.
- `template/`: the workspace: `setup.mjs`, `voice.mjs`, `mouth.mjs`, `render.mjs`, `pf.mjs`, the engine, `lib/blocky/` (the avatars in `lib/blocky/mii.js`, ready-made props in `lib/blocky/props.js`), music and sound effects, textures, fonts, the example `scenes/balloons.js` + `story.json`, `install/node.sh|ps1`.

## When something fails

- `Missing packages` or a module not found: run `node setup.mjs` again in the workspace.
- `voice/timing.json has N lines but story.json has M beats`: the lines changed after voicing; import the audio again.
- `Failed to fetch dynamically imported module`: a beat names a scene file that doesn't exist.
- Very slow or black 3D frames on Linux or an old PC: it works, just slower; keep the video short.
- **`npm install did not finish` / `ENOTFOUND` / `ECONNRESET`:** a dropped connection. `setup.mjs` already retries 3 times; if it still fails, check the internet and run `node setup.mjs` again.
- **`FAIL: the rendering browser could not start`:** on Windows the renderer uses an installed Chrome automatically; if it still fails, set `PUPPETEER_EXECUTABLE_PATH` to a Chrome/Edge exe. Only run `node setup.mjs` (it installs a browser) if no browser is installed.
- **`net::ERR_ABORTED` or `FAIL: the renderer could not open its local page`** (Windows): a firewall or antivirus is blocking Node.js from talking to this computer. The render already retries 3 times. Tell the person to allow Node.js through Windows Firewall / their antivirus (it only talks to 127.0.0.1), then run the same command again.
- **Stills work but the video doesn't:** read the `CLIP`, `FRAME`, `BIG` and `ISSUE` lines it prints, fix those shots, make stills of them again, then the video.
- **`NO_FILE` from `import-audio`:** the path was wrong or the file wasn't saved. Ask for the exact path again, or check the browser's Downloads folder.
- **Kokoro's local page does not open:** check `run_gradio.bat` is still running in the background and use the address it printed. Do not install a different TTS engine.
- **Kokoro speaks French with an English accent:** the voice or lang code is wrong; use `ff_siwis` (lang `f`).
- **Google AI Studio asks for a key, or the download button produces no file:** never enter a key. Ask the person to save the WAV to Downloads, then run `node voice.mjs import-audio <path>`. If generation is blocked, offer option 1 or 3.
- **`PLACES: ... same as` / `REFUSED: fix the place plan`:** this video repeats a recent one. Pick another world kind, theme, seed or kit (never rename to dodge it).
- **Windows: the `.7z` won't unpack:** use `C:\Program Files\7-Zip\7z.exe`; if it is missing, stop and say so rather than installing a different tool.
