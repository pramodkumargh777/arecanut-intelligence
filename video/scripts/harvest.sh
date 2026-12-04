#!/usr/bin/env bash
# Kannada short "harvest and drying mistakes that can cut your price": narration → voice + caption timings → music →
# render. Photos and their depth layers are prepared in public/shorts/harvest (see the reel's header comment).
#   bash scripts/harvest.sh               → out/other/shorts/harvest-mistakes-kn.mp4
#   STILLS="30 300 900" bash scripts/harvest.sh   → stills only, for checking
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
ID="harvest-kn"
mkdir -p out/other/shorts
node -e "import('./src/data/shorts/harvestTips.ts').then(m=>require('fs').writeFileSync('out/$ID-narration.json',JSON.stringify({scenes:m.harvestNarration()})))"
# Voice: Sarvam AI's Kannada "anand" by default (needs SARVAM_API_KEY in .daily.env); VOICE=edge for the free Microsoft voice.
if [ "${VOICE:-sarvam}" = "edge" ]; then
  VOICE_RATE_KN="${VOICE_RATE_KN:-+16%}" voice/.venv/bin/python voice/explainer_tts.py "$ID" kn
else
  voice/.venv/bin/python voice/sarvam_explainer.py "$ID" "${SPEAKER:-anand}" "${PACE:-1.0}"
fi
node -e "
const fs=require('fs');const p=JSON.parse(fs.readFileSync('out/$ID-props.json','utf8'));
const tl=p.timeline.map((s,i,a)=>({key:s.key,frames:i<a.length-1?s.frames-p.transition:s.frames}));
fs.writeFileSync('out/$ID-music.json',JSON.stringify({timeline:tl,lang:'kn',cut:'harvest'}));"
voice/.venv/bin/python scripts/make-music.py --props "out/$ID-music.json" >/dev/null
node -e "
const fs=require('fs');const p=JSON.parse(fs.readFileSync('out/$ID-props.json','utf8'));const m=JSON.parse(fs.readFileSync('out/$ID-music.json','utf8'));
p.music=m.promoMusic;fs.writeFileSync('out/$ID-props.json',JSON.stringify(p));"
if [ -n "${STILLS:-}" ]; then
  for fr in $STILLS; do npx --no-install remotion still src/index.ts HarvestReel "out/$ID-still-$fr.png" --frame="$fr" --props="./out/$ID-props.json" --log=error; done
  exit 0
fi
OUT="${OUT:-out/other/shorts/harvest-mistakes-kn.mp4}"
npx --no-install remotion render src/index.ts HarvestReel "$OUT" --codec h264 --crf 16 --props="./out/$ID-props.json" --log=error
bash scripts/loudnorm.sh "$OUT"
echo "✓ video/$OUT"
