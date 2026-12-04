#!/usr/bin/env python3
"""Kannada voice with Sarvam AI's Bulbul text-to-speech (an Indian model trained for Indian languages).

Reads SARVAM_API_KEY from video/.daily.env (never printed). Each call returns one WAV clip.

  voice/.venv/bin/python voice/sarvam_tts.py samples        → out/voice-samples/<model>-<speaker>.wav, one per voice
"""
import base64
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
URL = "https://api.sarvam.ai/text-to-speech"


def api_key() -> str:
    for line in (ROOT / ".daily.env").read_text("utf-8").splitlines():
        if line.startswith("SARVAM_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"')
    raise SystemExit("SARVAM_API_KEY is missing from video/.daily.env")


def speak(text: str, speaker: str, path: Path, model: str = "bulbul:v3", pace: float = 1.0, extra: dict | None = None) -> None:
    body = {"text": text, "target_language_code": "kn-IN", "speaker": speaker, "model": model, "pace": pace, "speech_sample_rate": 24000, **(extra or {})}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={"api-subscription-key": api_key(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as res:
            audio = json.load(res)["audios"][0]
    except urllib.error.HTTPError as err:
        raise SystemExit(f"Sarvam {err.code}: {err.read().decode()[:400]}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(base64.b64decode(audio))


SAMPLE = ("ಅರ್ಧ ಒಣಗಿದ ಅಡಿಕೆ ಚೀಲಕ್ಕೆ ಹೋದ್ರೆ, ಬೆಲೆ ಅಲ್ಲೇ ಕುಸಿಯುತ್ತೆ! ಈ ಕಥೆ ನೋಡಿ. "
          "ಒಂದೇ ಊರು, ಒಂದೇ ಸೀಸನ್. ರಮೇಶ, ಸುರೇಶ, ಇಬ್ಬರ ತೋಟದಲ್ಲೂ ಒಳ್ಳೆ ಬೆಳೆ. "
          "ರಮೇಶ ಅವಸರ ಮಾಡಿದ. ಎಳೆ, ಬಲಿತ, ಮಧ್ಯಂತರ, ಎಲ್ಲಾ ಕಾಯಿ ಒಟ್ಟಿಗೆ ಕೊಯ್ದು, ಒಟ್ಟಿಗೆ ಒಣಗಿಸಿದ.")

if __name__ == "__main__" and sys.argv[1:2] == ["samples"]:
    voices = [("bulbul:v3", s) for s in (sys.argv[2:] or ["anand", "vijay", "gokul", "kavitha", "roopa"])] 
    for model, speaker in voices:
        out = ROOT / "out" / "voice-samples" / f"{model.split(':')[1]}-{speaker}.wav"
        speak(SAMPLE, speaker, out, model=model)
        print("✓", out.relative_to(ROOT))
