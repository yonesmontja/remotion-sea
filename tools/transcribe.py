"""Transkripsi kata per kata (faster-whisper, lokal & gratis) -> content/<slug>/transcript.json

Pakai:
    pip install faster-whisper
    python tools/transcribe.py <slug> [--model small] [--video public/media/<slug>/edited.mp4]

Koreksi ejaan otomatis: tambahkan "replace" di content/<slug>/storyboard.json, mis.
    "replace": {"payoffnya": "payoff-nya"}
"""
import argparse
import json
import os
import re

root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ap = argparse.ArgumentParser()
ap.add_argument("slug")
ap.add_argument("--model", default="small")
ap.add_argument("--video")
ap.add_argument("--lang", default="id")
a = ap.parse_args()

cdir = os.path.join(root, "content", a.slug)
sb = json.load(open(os.path.join(cdir, "storyboard.json"), encoding="utf8"))
video = a.video or os.path.join(root, "public", sb["video"])
replace = sb.get("replace", {})

from faster_whisper import WhisperModel  # noqa: E402

model = WhisperModel(a.model, device="auto", compute_type="int8")
segments, info = model.transcribe(video, language=a.lang, word_timestamps=True, vad_filter=True)
words = []
for seg in segments:
    for w in seg.words:
        txt = w.word.strip()
        core = re.sub(r"[^\w-]", "", txt)
        if core in replace:
            txt = txt.replace(core, replace[core])
        words.append({"w": txt, "start": round(w.start, 2), "end": round(w.end, 2)})

out = {"source": f"faster-whisper {a.model} ({info.language})", "duration": round(info.duration, 3), "words": words}
json.dump(out, open(os.path.join(cdir, "transcript.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(f"{len(words)} kata, {info.duration:.2f} dtk -> content/{a.slug}/transcript.json")
print(" · ".join(f"{w['w']} {w['start']}" for w in words))
print(f"\nMode FINAL aktif. Cek jangkar yang mungkin hilang: npm run storyboard -- {a.slug}")
