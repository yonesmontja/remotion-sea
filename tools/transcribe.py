"""Transkripsi kata per kata (faster-whisper, lokal & gratis) -> content/<slug>/transcript.json

Pakai:
    pip install faster-whisper
    python tools/transcribe.py <slug> [--model small] [--video public/media/<slug>/edited.mp4]
    python tools/transcribe.py <slug> --mentah     # rekaman mentah (potong.sumber) -> transcript-mentah.json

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
ap.add_argument("--mentah", action="store_true", help="transkripsi rekaman mentah untuk potong otomatis")
a = ap.parse_args()

cdir = os.path.join(root, "content", a.slug)
sb = json.load(open(os.path.join(cdir, "storyboard.json"), encoding="utf8"))
src_rel = (sb.get("potong") or {}).get("sumber") if a.mentah else sb["video"]
if a.mentah and not src_rel and not a.video:
    raise SystemExit("potong.sumber belum diisi di storyboard.json")
video = a.video or os.path.join(root, "public", src_rel)
replace = sb.get("replace", {})

from faster_whisper import WhisperModel  # noqa: E402
import glob  # noqa: E402
import shutil  # noqa: E402
import subprocess  # noqa: E402

import numpy as np  # noqa: E402


def ffmpeg_cmd():
    """ffmpeg sistem, atau ffmpeg yang ikut terpasang bersama Remotion (node_modules)."""
    if shutil.which("ffmpeg"):
        return [shutil.which("ffmpeg")], None
    for d in sorted(glob.glob(os.path.join(root, "node_modules", "@remotion", "compositor-*"))):
        exe = os.path.join(d, "ffmpeg.exe" if os.name == "nt" else "ffmpeg")
        if os.path.exists(exe):
            env = dict(os.environ)
            for k in ("LD_LIBRARY_PATH", "DYLD_LIBRARY_PATH", "PATH"):
                env[k] = d + os.pathsep + env.get(k, "")
            return [exe], env
    raise SystemExit("ffmpeg tidak ditemukan. Jalankan `npm install` atau pasang ffmpeg.")


def load_audio(path):
    """Audio 16 kHz mono lewat ffmpeg.
    Menghindari bug PyAV versi baru di decoder bawaan faster-whisper."""
    cmd, env = ffmpeg_cmd()
    raw = subprocess.run(
        cmd + ["-nostdin", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", "-f", "wav", "-"],
        check=True, capture_output=True, env=env,
    ).stdout
    data = raw[raw.find(b"data") + 8:]
    return np.frombuffer(data[: len(data) // 2 * 2], np.int16).astype(np.float32) / 32768.0


def find_silences(audio, sr=16000, hop=0.02, min_len=0.25):
    """Bagian hening dari kerasnya suara (lebih andal daripada timestamp kata Whisper yang suka 'melar')."""
    n = int(sr * hop)
    frames = audio[: len(audio) // n * n].reshape(-1, n)
    db = 20 * np.log10(np.sqrt((frames.astype(np.float64) ** 2).mean(axis=1)) + 1e-9)
    lo, hi = np.percentile(db, 10), np.percentile(db, 90)
    thr = lo + 0.3 * (hi - lo)
    out, start = [], None
    for i, quiet in enumerate(np.append(db < thr, False)):
        if quiet and start is None:
            start = i
        elif not quiet and start is not None:
            if (i - start) * hop >= min_len:
                out.append([round(start * hop, 2), round(i * hop, 2)])
            start = None
    return out


model = WhisperModel(a.model, device="auto", compute_type="int8")
# Rekaman mentah: dorong Whisper ikut menuliskan "eee/emm" supaya bisa dibuang (biasanya dilewati diam-diam).
prompt = "Eee, jadi, emm, gini ya. Eh, mmm, oke, eee." if a.mentah else None
audio = load_audio(video)
segments, info = model.transcribe(audio, language=a.lang, word_timestamps=True, vad_filter=True, initial_prompt=prompt)
words = []
for seg in segments:
    for w in seg.words:
        txt = w.word.strip()
        core = re.sub(r"[^\w-]", "", txt)
        if core in replace:
            txt = txt.replace(core, replace[core])
        words.append({"w": txt, "start": round(w.start, 2), "end": round(w.end, 2)})

out = {"source": f"faster-whisper {a.model} ({info.language})", "duration": round(info.duration, 3), "words": words}
name = "transcript-mentah.json" if a.mentah else "transcript.json"
if a.mentah:
    out["sumber"] = src_rel
    out["hening"] = find_silences(audio)
json.dump(out, open(os.path.join(cdir, name), "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(f"{len(words)} kata, {info.duration:.2f} dtk -> content/{a.slug}/{name}")
if a.mentah:
    raise SystemExit(0)
print(" · ".join(f"{w['w']} {w['start']}" for w in words))
print(f"\nMode FINAL aktif. Cek jangkar yang mungkin hilang: npm run storyboard -- {a.slug}")
