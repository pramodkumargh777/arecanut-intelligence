#!/usr/bin/env python3
"""Voice-over and caption timings for an explainer reel with Sarvam AI's Kannada voice (voice/sarvam_tts.py).

Same input and output as voice/explainer_tts.py (out/<id>-narration.json → public/voice/<id>/<scene>.wav and
out/<id>-props.json), so the reels use either voice unchanged. Each scene is spoken in one request, so a scene's
sentences carry their intonation into each other. Sarvam reports no word timings, so they are estimated: the pauses
in the clip (ffmpeg silencedetect) are matched, in order, to the script's commas and full stops, and the words between
two pauses share that stretch by their length in letters.

  voice/.venv/bin/python voice/sarvam_explainer.py harvest-kn [speaker] [pace]
"""
import json
import os
import re
import subprocess
import sys
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from explainer_tts import FPS, HOLD, TRANSITION, parse  # noqa: E402
from sarvam_tts import speak  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
BREATH = 30  # frames of air after a scene's last word before the cut begins (with LEAD: about 1.1 s between scenes, like the tips short)
# Extra seconds on screen (in frames) where the viewer has something to read or remember: the real figures, the lesson.
HOLD_MORE = {"rush": 12, "cloud": 18, "market": 36, "lesson": 24}  # cloud: a beat before the story turns to Suresh
# Pauses inside a line, by the mark that ends the phrase. The tips short (edge-tts, areca-mistakes) breathes about
# 0.85 s at a full stop and 0.15-0.2 s at a comma; Sarvam's clips, once tightened, had only ~0.3 s at a full stop,
# which made the story sound rushed even though Anand speaks more slowly than the tips voice.
STOP_PAUSE = 0.72   # . ! ? :
COMMA_PAUSE = 0.28  # , ;
LEAD = 3     # frames into a scene before its voice starts


def seconds(path: Path) -> float:
    with wave.open(str(path)) as w:
        return w.getnframes() / w.getframerate()


def pauses(path: Path, noise: int = -34) -> list[tuple[float, float]]:
    """Silent stretches in the clip, as (start, end) seconds."""
    out = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", f"silencedetect=noise={noise}dB:d=0.11", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", out)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    return list(zip(starts, ends))


def tighten(path: Path) -> None:
    """Evens out the voice's rhythm in place. Sarvam stops for nearly half a second at every comma in a list and leaves
    varying silence at the ends of a clip, so a line can feel halting and then rushed. Each inner pause is scaled to
    60% within 0.12–0.32 s (a full stop still breathes longer than a comma), and the clip keeps just 40 ms of silence
    at its start and 60 ms at its end, so every scene join gets the same breath."""
    import numpy as np
    with wave.open(str(path)) as w:
        params, rate = w.getparams(), w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    total = len(x) / rate
    keep, at = [], 0.0
    found = pauses(path, noise=-45)
    for a, b in found:
        b = min(b, total)
        if a <= 0.01:                      # leading silence
            at = max(0.0, b - 0.09)
            continue
        if b >= total - 0.01:              # trailing silence
            keep.append((at, min(total, a + 0.09)))
            at = None
            break
        target = min(0.34, max(0.18, (b - a) * 0.6))  # at least 90 ms of air either side of a word
        keep.append((at, a + target / 2))
        at = b - target / 2
    if at is not None:
        keep.append((at, total))
    fade = int(rate * 0.008)
    parts = []
    for a, b in keep:
        seg = x[int(a * rate): int(b * rate)].astype(np.float32)
        if len(seg) > 2 * fade:
            seg[:fade] *= np.linspace(0, 1, fade)
            seg[-fade:] *= np.linspace(1, 0, fade)
        parts.append(seg)
    y = np.concatenate(parts).clip(-32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setparams(params)
        w.writeframes(y.tobytes())


def transcribe(path: Path) -> str:
    """Kannada speech recognition (Sarvam saarika), to hear back what the voice actually said."""
    import uuid
    import urllib.request
    from sarvam_tts import api_key
    boundary = uuid.uuid4().hex
    body = b"".join([
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"language_code\"\r\n\r\nkn-IN\r\n".encode(),
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\nsaarika:v2.5\r\n".encode(),
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"clip.wav\"\r\nContent-Type: audio/wav\r\n\r\n".encode(),
        path.read_bytes(), f"\r\n--{boundary}--\r\n".encode()])
    req = urllib.request.Request("https://api.sarvam.ai/speech-to-text", data=body,
                                 headers={"api-subscription-key": api_key(), "Content-Type": f"multipart/form-data; boundary={boundary}"})
    with urllib.request.urlopen(req, timeout=120) as res:
        return json.load(res).get("transcript", "")


def mismatches(spoken: list[str], heard: str) -> list[str]:
    """Script words the recogniser did not hear as written (order-aware). Spoken-only spellings (ಒಂದೇಏ) count as their word."""
    import difflib
    same = {"ಹೋದರೆ": "ಹೋದ್ರೆ", "ಇಲ್ಲ": "ಇಲ್ಲಾ", "ಹಿಡಿಯಿತು": "ಹಿಡೀತು", "ಬೂಸ್ಟ್": "ಬೂಷ್ಟು", "ಒಣಗಿಸುವ": "ಒಣಗಿಸೋ"}
    norm = lambda w: (lambda x: same.get(x, x))(re.sub(r"[^\u0C80-\u0CFFa-zA-Z0-9]", "", w).replace("ಏ", ""))
    want = [norm(w) for w in spoken]
    got = [norm(w) for w in heard.split()]
    out = []
    for tag, i1, i2, _, _ in difflib.SequenceMatcher(a=want, b=got, autojunk=False).get_opcodes():
        if tag in ("replace", "delete"):
            out += spoken[i1:i2]
    return out


def word_times(spoken: list[str], clip: Path) -> list[tuple[float, float]]:
    total = seconds(clip)
    found = pauses(clip)
    speech_from = found[0][1] if found and found[0][0] < 0.05 else 0.0
    speech_to = found[-1][0] if found and found[-1][1] > total - 0.05 else total
    inner = [p for p in found if p[0] > speech_from + 0.05 and p[1] < speech_to - 0.05]
    # Words after which the voice may pause: those ending in punctuation. Each pause is matched to the mark whose
    # expected time (by letters spoken so far) is nearest, in order, by dynamic programming; unmatched pauses are
    # ordinary breaths inside a phrase, and unmatched marks are spoken through.
    marks = [i for i, w in enumerate(spoken[:-1]) if re.search(r"[,.!?;:]$", w)]
    weights = [max(1, len(re.sub(r"[^\w]", "", w))) + 1 for w in spoken]
    span = speech_to - speech_from
    expect = [speech_from + span * sum(weights[: i + 1]) / sum(weights) for i in marks]
    mids = [(a + b) / 2 for a, b in inner]
    n, m = len(marks), len(inner)
    INF = float("inf")
    cost = [[INF] * (m + 1) for _ in range(n + 1)]
    take = [[False] * (m + 1) for _ in range(n + 1)]
    for j in range(m + 1):
        cost[0][j] = 0.0
    for i in range(1, n + 1):
        cost[i][0] = cost[i - 1][0] + 1.0  # a mark with no pause: small penalty
        for j in range(1, m + 1):
            skip_pause = cost[i][j - 1]
            skip_mark = cost[i - 1][j] + 1.0
            match = cost[i - 1][j - 1] + abs(mids[j - 1] - expect[i - 1]) - (0.6 if re.search(r"[.!?]$", spoken[marks[i - 1]]) else 0.3) * (inner[j - 1][1] - inner[j - 1][0]) * 4
            best = min(skip_pause, skip_mark, match)
            cost[i][j] = best
            take[i][j] = best == match
    pairs, i, j = [], n, m
    while i > 0 and j > 0:
        if take[i][j]:
            pairs.append((marks[i - 1], inner[j - 1])); i -= 1; j -= 1
        elif cost[i][j] == cost[i][j - 1]:
            j -= 1
        else:
            i -= 1
    pairs.reverse()
    marks = [k for k, _ in pairs]
    inner = [p for _, p in pairs]
    # Anchors: (word index that ends a stretch, time that stretch ends, time the next starts).
    bounds = [(-1, None, speech_from)] + [(i, a, b) for i, (a, b) in zip(marks, inner)] + [(len(spoken) - 1, speech_to, None)]
    times: list[tuple[float, float]] = []
    for (i0, _, t0), (i1, t1, _) in zip(bounds, bounds[1:]):
        words = spoken[i0 + 1 : i1 + 1]
        weights = [max(1, len(re.sub(r"[^\w]", "", w))) + 1 for w in words]
        t = t0
        for w in weights:
            d = (t1 - t0) * w / sum(weights)
            times.append((t, t + d))
            t += d
    return times


TARGET_RATE = 6.6  # Kannada syllables per second of speech: Anand's natural median


def syllables(text: str) -> int:
    """Kannada syllables, approximately: each vowel or consonant letter not silenced by a virama."""
    # A doubled vowel written only for the voice (ಒಂದೇಏ) lengthens a syllable; it does not add one.
    return len(re.findall(r"[\u0C85-\u0C94\u0C95-\u0CB9](?!\u0CCD)", text.replace("ೇಏ", "ೇ")))


def even_pace(path: Path, spoken: list[str], wt: list[tuple[float, float]]) -> None:
    """Evens the speaking speed phrase by phrase, in place. The voice slows on names and on stressed words ("ರಮೇಶ ಮತ್ತು
    ಸುರೇಶ", "ಒಂದೇ ಸೀಸನ್" ran at 4–5 syllables a second against 6–7 elsewhere), which sounds like dragging. A phrase
    (words up to a comma or full stop) slower than 90% of the target is sped up, one faster than 112% slowed down, by
    at most 15% / 8%, pitch kept (ffmpeg atempo); the pauses between phrases are left as they are.
    Word times are estimated from the pauses, so when the clip's pauses do not line up one-to-one with the script's
    commas and full stops the phrase edges are guesses: a tempo change could then land mid-word and make one phrase
    rush and the next drag. In that case the clip is left at Sarvam's own, natural pace."""
    total = seconds(path)
    inner = [p for p in pauses(path) if p[0] > 0.02 and p[1] < total - 0.02]
    marks = sum(1 for w in spoken[:-1] if re.search(r"[,.!?;:]$", w))
    if len(inner) != marks:
        print(f"    even pace skipped: {len(inner)} pauses for {marks} marks, timings too uncertain", flush=True)
        return
    phrases, start = [], 0
    for i, w in enumerate(spoken):
        if re.search(r"[,.!?;:]$", w) or i == len(spoken) - 1:
            phrases.append((start, i)); start = i + 1
    cuts, chain = [], []
    at = 0.0
    for i0, i1 in phrases:
        a, b = wt[i0][0], wt[i1][1]
        n = syllables(" ".join(spoken[i0:i1 + 1]))
        rate = n / max(b - a, 0.05)
        factor = 1.0
        if n >= 3 and rate < TARGET_RATE * 0.9:
            factor = min(1.15, TARGET_RATE * 0.95 / rate)
        elif n >= 3 and rate > TARGET_RATE * 1.12:
            factor = max(0.92, TARGET_RATE * 1.05 / rate)
        if a > at:
            cuts.append((at, a, 1.0))
        cuts.append((a, b, factor))
        at = b
    cuts.append((at, None, 1.0))
    if all(abs(f - 1.0) < 0.01 for _, _, f in cuts):
        return
    parts = []
    for k, (a, b, f) in enumerate(cuts):
        end = f":end={b:.4f}" if b is not None else ""
        tempo = f",atempo={f:.4f}" if abs(f - 1.0) >= 0.01 else ""
        parts.append(f"[0:a]atrim=start={a:.4f}{end},asetpts=PTS-STARTPTS{tempo}[s{k}]")
    graph = ";".join(parts) + ";" + "".join(f"[s{k}]" for k in range(len(cuts))) + f"concat=n={len(cuts)}:v=0:a=1[out]"
    tmp = path.with_suffix(".even.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-filter_complex", graph, "-map", "[out]", str(tmp)], check=True)
    tmp.replace(path)


def breathe(path: Path, spoken: list[str]) -> None:
    """Gives each phrase its pause, in place: STOP_PAUSE at a full stop or question, COMMA_PAUSE at a comma. Only the
    pauses matched to a punctuation mark (as word_times matches them) are resized, and only their silent middle is
    changed, so no word is cut. Running it again leaves a clip as it is."""
    import numpy as np
    wt = word_times(spoken, path)
    found = pauses(path)
    with wave.open(str(path)) as w:
        params, rate = w.getparams(), w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32)
    edits = []
    for i, word in enumerate(spoken[:-1]):
        m = re.search(r"[,.!?;:]$", word)
        if not m:
            continue
        end, nxt = wt[i][1], wt[i + 1][0]
        hit = [p for p in found if abs(p[0] - end) < 0.02 and abs(p[1] - nxt) < 0.02]
        if not hit:
            continue  # a mark spoken through: leave it
        a, b = hit[0]
        want = STOP_PAUSE if m.group(0) in ".!?:" else COMMA_PAUSE
        if abs((b - a) - want) > 0.03 and b - a > 0.1:
            edits.append((a, b, want))
    if not edits:
        return
    keep, fade, at = [], int(rate * 0.008), 0
    for a, b, want in edits:
        ia, ib = int((a + 0.04) * rate), int((b - 0.04) * rate)  # keep 40 ms of the real room tone either side
        seg = x[at:ia].copy()
        if len(seg) > fade:
            seg[-fade:] *= np.linspace(1, 0, fade)
        keep += [seg, np.zeros(max(0, int((want - 0.08) * rate)), np.float32)]
        at = ib
    tail = x[at:].copy()
    if len(tail) > fade:
        tail[:fade] *= np.linspace(0, 1, fade)
    keep.append(tail)
    y = np.concatenate(keep).clip(-32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setparams(params)
        w.writeframes(y.tobytes())


def main(rid: str, speaker: str, pace: float) -> None:
    narration = json.loads((ROOT / "out" / f"{rid}-narration.json").read_text("utf-8"))
    out = ROOT / "public" / "voice" / rid
    out.mkdir(parents=True, exist_ok=True)
    if not os.environ.get("ONLY") and not os.environ.get("REUSE"):
        for old in list(out.glob("*.mp3")) + list(out.glob("*.wav")):
            old.unlink()
    timeline = []
    scenes = narration["scenes"]
    for n, scene in enumerate(scenes):
        text, spoken, tokens = parse(scene["say"])
        clip = out / f"{scene['key']}.wav"
        only = set(os.environ.get("ONLY", "").split())
        best = None
        if (os.environ.get("REUSE") or (only and scene["key"] not in only)) and clip.exists():
            best = ([], clip.read_bytes())
        for attempt in range(0 if best else 4):
            speak(text, speaker, clip, pace=scene.get("pace", pace))
            tighten(clip)
            missed = mismatches(spoken, transcribe(clip))
            if best is None or len(missed) < len(best[0]):
                best = (missed, clip.read_bytes())
            if not missed:
                break
        clip.write_bytes(best[1])
        if not os.environ.get("REUSE") and not (only and scene["key"] not in only):
            even_pace(clip, spoken, word_times(spoken, clip))
        breathe(clip, spoken)
        if best[0]:
            print(f"  ! {scene['key']}: heard differently: {', '.join(best[0])}", flush=True)
        wt = word_times(spoken, clip)
        clip_frames = round(seconds(clip) * FPS)
        words = []
        for display, idx, brk in tokens:
            a, b = wt[idx[0]][0], wt[idx[-1]][1]
            f0 = round(a * FPS) + LEAD
            words.append({"text": display, "from": f0, "to": max(f0 + 3, round(b * FPS) + LEAD), "brk": brk})
        last = n == len(scenes) - 1
        seen = LEAD + clip_frames + BREATH + HOLD.get(scene["key"], 0) + HOLD_MORE.get(scene["key"], 0)
        timeline.append({"key": scene["key"], "frames": seen + (0 if last else TRANSITION), "delay": 0, "voice": f"voice/{rid}/{scene['key']}.wav",
                         "voiceFrom": 0, "voiceTo": clip_frames, "voiceFrames": clip_frames, "words": words, "lead": LEAD})
        print(f"  {scene['key']}: {seen / FPS:.1f}s ({len(pauses(clip))} pauses for {sum(1 for w in spoken[:-1] if re.search(r'[,.!?;:]$', w))} marks)", flush=True)
    # The voice starts LEAD frames into each scene: shift its clip by delaying the voice sequence.
    for e in timeline:
        e["delay"] = e.pop("lead")
        for w in e["words"]:
            w["from"] -= e["delay"]
            w["to"] -= e["delay"]
    props = {"timeline": timeline, "transition": TRANSITION, "lang": "kn"}
    (ROOT / "out" / f"{rid}-props.json").write_text(json.dumps(props, ensure_ascii=False), "utf-8")
    total = sum(s["frames"] for s in timeline) - TRANSITION * (len(timeline) - 1)
    print(f"✓ {rid}: {total / FPS:.1f}s with Sarvam {speaker} (pace {pace})")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "anand", float(sys.argv[3]) if len(sys.argv) > 3 else 1.0)
