#!/usr/bin/env python3
"""Step 2 of the daily pipeline: Kannada and English voice-over with edge-tts.

edge-tts is an open-source client for Microsoft's online neural voices: fast, no GPU, no model download, so it runs
in seconds on a laptop or a free cloud runner. Note: it uses the Microsoft Edge read-aloud service without an official
licence, so Microsoft could change or stop it; the daily video is then made without voice.

Reads out/narration.json, writes public/voice/today/<lang>/<scene>.mp3 and records each clip's length in
out/today-props-<lang>.json so the video's scenes stretch to fit the voice.

  python tts.py          normal run (called by scripts/daily.sh)
  python tts.py --check  one test line per language → out/voice-test-kn.mp3, out/voice-test-en.mp3

Settings (environment):
  VOICE_KN    Kannada voice (default kn-IN-GaganNeural; female: kn-IN-SapnaNeural)
  VOICE_EN    English voice (default en-IN-PrabhatNeural; female: en-IN-NeerjaNeural)
  VOICE_RATE_KN / VOICE_RATE_EN  speaking speed (defaults -6% / -3%); VOICE_RATE sets both
  VOICE_ONLY  space-separated scenes to voice, for quick tests (e.g. "glance")
  VOICE_ENGINE_KN  "edge" (default: Microsoft Gagan) or "sarvam" (Sarvam AI's Kannada voice "anand", pauses evened as in
                   voice/sarvam_explainer.py). If Sarvam fails, the Kannada
                   video falls back to Gagan, so the daily video is never left without a voice.
"""
import asyncio
import json
import math
import os
import sys
from pathlib import Path

import edge_tts
from mutagen.mp3 import MP3

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
VOICES = {"kn": os.environ.get("VOICE_KN", "kn-IN-GaganNeural"), "en": os.environ.get("VOICE_EN", "en-IN-PrabhatNeural")}
# A touch slower than the service default reads less rushed, especially in Kannada.
RATES = {
    "kn": os.environ.get("VOICE_RATE_KN", os.environ.get("VOICE_RATE", "-6%")),
    "en": os.environ.get("VOICE_RATE_EN", os.environ.get("VOICE_RATE", "-3%")),
}
RATE = RATES["kn"]
ONLY = set(os.environ.get("VOICE_ONLY", "").split())
FPS = 30
# CUT=30: the 30-second Story cut, with its own script, clips and props (…-30), beside the full video's.
SUF = "-30" if os.environ.get("CUT") == "30" else ""
OUT = ROOT / "public" / "voice" / f"today{SUF}"


async def speak(text: str, voice: str, path: Path, rate: str = RATE) -> float:
    """Saves one clip and returns its length in seconds; retries brief network failures."""
    last = None
    for attempt in range(3):
        try:
            await edge_tts.Communicate(text, voice, rate=rate).save(str(path))
            if path.exists() and path.stat().st_size > 0:
                return MP3(path).info.length
        except Exception as err:  # network hiccup or service change
            last = err
        await asyncio.sleep(2 * (attempt + 1))
    raise RuntimeError(f"edge-tts failed ({voice}): {last}")


def use_sarvam() -> bool:
    # Gagan suits the daily rate read-out better (Sarvam was tried on 26 Nov 2026); Sarvam only on request.
    return os.environ.get("VOICE_ENGINE_KN", "edge") == "sarvam"


def sarvam_scene(text: str, path: Path) -> float:
    """One scene in Sarvam's Kannada "anand", pauses and pace evened; returns its length in seconds. The words are
    heard back and any difference is logged (rates read as words come back as digits, so nothing is re-voiced)."""
    import wave
    from sarvam_explainer import even_pace, mismatches, tighten, transcribe, word_times
    from sarvam_tts import speak as sarvam_speak
    spoken = text.split()
    sarvam_speak(text, os.environ.get("SARVAM_SPEAKER", "anand"), path, pace=float(os.environ.get("SARVAM_PACE", "1.0")))
    tighten(path)
    even_pace(path, spoken, word_times(spoken, path))
    try:
        heard = transcribe(path)
        missed = [w for w in mismatches(spoken, heard) if not any(ch.isdigit() for ch in w)]
        if missed:
            print(f"    (heard differently, check by ear if it matters: {', '.join(missed[:8])})", flush=True)
    except Exception:
        pass
    with wave.open(str(path)) as w:
        return w.getnframes() / w.getframerate()


async def speak_with_cues(sentences: list[str], voice: str, path: Path, rate: str) -> tuple[float, list[dict]]:
    """Like speak(), and also when each sentence starts (frames from the clip's start), from the voice's own sentence
    marks, so the video can light up the row being read. Falls back to timing by length if no marks come."""
    text = " ".join(sentences)
    for attempt in range(3):
        try:
            audio, marks = bytearray(), []
            async for chunk in edge_tts.Communicate(text, voice, rate=rate, boundary="SentenceBoundary").stream():
                if chunk["type"] == "audio":
                    audio += chunk["data"]
                elif chunk["type"] == "SentenceBoundary":
                    marks.append(round(chunk["offset"] / 1e7 * FPS))
            path.write_bytes(audio)
            seconds = MP3(path).info.length
            if len(marks) != len(sentences):  # marks missing or merged: share the clip by sentence length
                total, at, marks = sum(len(x) for x in sentences), 0, []
                for x in sentences:
                    marks.append(round(seconds * FPS * at / total)); at += len(x)
            return seconds, [{"text": x, "at": m} for x, m in zip(sentences, marks)]
        except Exception as err:  # network hiccup
            last = err
            await asyncio.sleep(2 * (attempt + 1))
    raise RuntimeError(f"edge-tts failed ({voice}): {last}")


async def check() -> None:
    lines = {"kn": "ನಮಸ್ಕಾರ, ಇದು ಅಡಿಕೆ ನಾಡಿ. ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆ.", "en": "Hello, this is Areca Pulse. Today's arecanut rates."}
    (ROOT / "out").mkdir(exist_ok=True)
    for lang, text in lines.items():
        path = ROOT / "out" / f"voice-test-{lang}.mp3"
        seconds = await speak(text, VOICES[lang], path, RATES[lang])
        print(f"✓ {path} ({seconds:.1f}s, {VOICES[lang]})")


async def main() -> None:
    narration = json.loads((ROOT / "out" / f"narration{SUF}.json").read_text("utf-8"))
    failed = []
    for lang, scenes in narration["langs"].items():
        try:
            props_path = ROOT / "out" / f"today-props-{lang}{SUF}.json"
            props = json.loads(props_path.read_text("utf-8"))
            out = OUT / lang
            out.mkdir(parents=True, exist_ok=True)
            clips = {}
            engine = "sarvam" if lang == "kn" and use_sarvam() else "edge"
            for scene, sentences in scenes.items():
                if not sentences or (ONLY and scene not in ONLY):
                    continue
                text = " ".join(sentences)
                if engine == "sarvam":
                    try:
                        path = out / f"{scene}.wav"
                        seconds = sarvam_scene(text, path)
                        clips[scene] = {"src": f"voice/today{SUF}/{lang}/{scene}.wav", "frames": math.ceil(seconds * FPS)}
                        print(f"  {lang} {scene}: {seconds:.1f}s (Sarvam anand)", flush=True)
                        continue
                    except Exception as err:  # credits, network or service change: this scene, and the rest, use Gagan
                        print(f"! Sarvam failed ({err}); {lang} continues with {VOICES[lang]}", file=sys.stderr)
                        engine = "edge"
                path = out / f"{scene}.mp3"
                seconds, cues = await speak_with_cues(sentences, VOICES[lang], path, RATES[lang])
                clips[scene] = {"src": f"voice/today{SUF}/{lang}/{scene}.mp3", "frames": math.ceil(seconds * FPS), "cues": cues}
                print(f"  {lang} {scene}: {seconds:.1f}s", flush=True)
            props["voice"] = clips
            props_path.write_text(json.dumps(props), "utf-8")
            used = "Sarvam anand" if engine == "sarvam" else VOICES[lang]
            print(f"✓ {lang} voice-over ready ({len(clips)} scenes, {used})")
        except Exception as err:  # one language failing must not cost the other its voice
            print(f"! {lang} voice-over failed: {err}", file=sys.stderr)
            failed.append(lang)
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(check() if "--check" in sys.argv else main())
