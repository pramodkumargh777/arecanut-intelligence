#!/usr/bin/env bash
# "Black pepper is here", the launch film of the site's pepper pages, Kannada and English (src/PepperFilm.tsx, script and
# figures in src/data/shorts/pepperFilm.ts): narration → voice + caption timings → music composed to the voice → render → loudness.
#   bash scripts/pepper-film.sh                → out/other/pepper/black-pepper-launch-kn.mp4 and -en.mp4, each with a cover
#   LANGS=en bash scripts/pepper-film.sh       → one language only
#   REUSE_VOICE=1 STILLS="30 300 900" bash scripts/pepper-film.sh   → stills only, for checking
# Voice: edge-tts (free). VOICE=sarvam uses Sarvam "anand" for Kannada, which needs credits and SARVAM_API_KEY in .daily.env.
# The 3D pepper is rendered once, about 25 minutes (the frames are not in git):
#   blender -b -P scripts/blender/pepper/pour.py -- --out out/pepper --frames 1-170 --samples 24 --scale 0.8 --green-from 118
# The website cards are captures of /black-pepper at 430 px, 3x, in public/shorts/pepper: refresh them, FIGURES and the
# spoken numbers together, so what is said, drawn and shown is one day's price.
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
[ -f .daily.env ] && set -a && . ./.daily.env && set +a
OUTDIR=out/other/pepper
mkdir -p "$OUTDIR"
for take in black green; do
  mkdir -p "public/shorts/pepper/$take"
  for png in out/pepper/$take/*.png; do
    jpg="public/shorts/pepper/$take/$(basename "${png%.png}").jpg"
    [ "$jpg" -nt "$png" ] || ffmpeg -y -loglevel error -i "$png" -q:v 2 "$jpg"
  done
done
for lang in ${LANGS:-kn en}; do
  ID="pepper-$lang"
  if [ -z "${REUSE_VOICE:-}" ] || [ ! -f "out/$ID-props.json" ]; then
    node -e "import('./src/data/shorts/pepperFilm.ts').then(m=>require('fs').writeFileSync('out/$ID-narration.json',JSON.stringify({scenes:m.pepperNarration('$lang')})))"
    if [ "$lang" = "kn" ] && [ "${VOICE:-}" = "sarvam" ]; then voice/.venv/bin/python voice/sarvam_explainer.py "$ID" anand 1.0
    else VOICE_RATE="${VOICE_RATE:-+4%}" voice/.venv/bin/python voice/explainer_tts.py "$ID" "$lang"; fi
  fi
  node -e "
const fs=require('fs');const p=JSON.parse(fs.readFileSync('out/$ID-props.json','utf8'));p.lang='$lang';
fs.writeFileSync('out/$ID-props.json',JSON.stringify(p));
const tl=p.timeline.map((s,i,a)=>({key:s.key,frames:i<a.length-1?s.frames-p.transition:s.frames}));
fs.writeFileSync('out/$ID-music.json',JSON.stringify({timeline:tl,lang:'$lang',cut:'pepper'}));"
  voice/.venv/bin/python scripts/make-music.py --props "out/$ID-music.json" >/dev/null
  node -e "
const fs=require('fs');const p=JSON.parse(fs.readFileSync('out/$ID-props.json','utf8'));
p.music=JSON.parse(fs.readFileSync('out/$ID-music.json','utf8')).promoMusic;fs.writeFileSync('out/$ID-props.json',JSON.stringify(p));"
  if [ -n "${STILLS:-}" ]; then
    for fr in $STILLS; do npx --no-install remotion still src/index.ts PepperFilm "out/$ID-still-$fr.png" --frame="$fr" --props="./out/$ID-props.json" --log=error; done
    continue
  fi
  OUT="$OUTDIR/black-pepper-launch-$lang.mp4"
  npx --no-install remotion render src/index.ts PepperFilm "$OUT" --codec h264 --crf 16 --props="./out/$ID-props.json" --log=error
  bash scripts/loudnorm.sh "$OUT"
  # Cover: the hook with its question on screen, just before the first cut.
  COVER=$(node -p "JSON.parse(require('fs').readFileSync('out/$ID-props.json','utf8')).timeline[0].frames-24")
  npx --no-install remotion still src/index.ts PepperFilm "$OUTDIR/black-pepper-launch-$lang-cover.png" --frame="$COVER" --props="./out/$ID-props.json" --log=error
  echo "✓ video/$OUT"
done
