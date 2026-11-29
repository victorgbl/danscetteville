"""Speak every line of story.json with Kokoro (ONNX), one WAV per line, for `node voice.mjs import-lines voice/lines`.

Setup (once, in the workspace):
  python3 -m venv kokoro-venv && kokoro-venv/bin/pip install kokoro-onnx soundfile
  download kokoro-v1.0.onnx and voices-v1.0.bin from
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 into kokoro-model/
  French also needs espeak-ng (apt / Homebrew).
Run:
  kokoro-venv/bin/python kokoro_lines.py [--voice ff_siwis] [--speed 1.15]
The language comes from story.json "lang" ("fr" -> fr-fr and ff_siwis, else en-us and af_bella).
"""
import argparse
import json
import os
import re

import soundfile as sf
from kokoro_onnx import Kokoro

ap = argparse.ArgumentParser()
ap.add_argument('--voice')
ap.add_argument('--speed', type=float, default=1.15)
ap.add_argument('--model', default='kokoro-model')
ap.add_argument('--out', default='voice/lines')
a = ap.parse_args()

story = json.load(open('story.json', encoding='utf-8'))
fr = story.get('lang', 'en').startswith('fr')
voice = a.voice or ('ff_siwis' if fr else 'af_bella')
lang = 'fr-fr' if fr else 'en-us'
k = Kokoro(os.path.join(a.model, 'kokoro-v1.0.onnx'), os.path.join(a.model, 'voices-v1.0.bin'))
os.makedirs(a.out, exist_ok=True)
for i, beat in enumerate(story['beats']):
    text = re.sub(r'\[[^\]]*\]', ' ', beat['line'])
    text = text.replace('…', '...').replace('"', '').replace('«', '').replace('»', '')
    samples, sr = k.create(text, voice=voice, speed=a.speed, lang=lang)
    sf.write(os.path.join(a.out, f'line_{i:03d}.wav'), samples, sr)
    print(f'{i + 1}/{len(story["beats"])}  {beat["line"][:60]}', flush=True)
print(f'DONE: {len(story["beats"])} lines in {a.out}/ ({voice}, speed {a.speed})')
