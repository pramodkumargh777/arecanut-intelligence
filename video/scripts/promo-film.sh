#!/usr/bin/env bash
# The brand promo as a documentary film, Kannada and English (src/PromoFilm.tsx, script in src/data/shorts/promoFilm.ts):
# narration → voice + caption timings → today's rates → music composed to the voice → render → loudness.
#   bash scripts/promo-film.sh                → out/other/promo/adike-naadi-promo-kn.mp4 and -en.mp4
#   LANGS=en bash scripts/promo-film.sh       → one language only
#   STILLS="30 300 900" bash scripts/promo-film.sh   → stills only, for checking
# Kannada voice: Sarvam "anand" (SARVAM_API_KEY in .daily.env), as in the harvest short; English: edge-tts Prabhat.
# The website cards it shows are live captures in public/shorts/promo (refresh them before a new cut).
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
[ -f .daily.env ] && set -a && . ./.daily.env && set +a
mkdir -p out/other/promo
for lang in ${LANGS:-kn en}; do
  ID="film-$lang"
  if [ -z "${REUSE_VOICE:-}" ] || [ ! -f "out/$ID-props.json" ]; then
    node -e "import('./src/data/shorts/promoFilm.ts').then(m=>require('fs').writeFileSync('out/$ID-narration.json',JSON.stringify({scenes:m.filmNarration('$lang')})))"
    if [ "$lang" = "kn" ]; then
      voice/.venv/bin/python voice/sarvam_explainer.py "$ID" "${SPEAKER:-anand}" "${PACE:-1.0}"
    else
      voice/.venv/bin/python voice/explainer_tts.py "$ID" en
    fi
  fi
  # Today's rates for the chat answer (the same public API as the website); keeps the last good data if it fails.
  node -e "
import('./src/data/rates.ts').then(async (m) => {
  const fs = require('fs'); const p = JSON.parse(fs.readFileSync('out/$ID-props.json', 'utf8'));
  try { p.data = await m.fetchRates(AbortSignal.timeout(30000)); } catch (e) { console.log('! rates not fetched: ' + e.message); }
  p.lang = '$lang'; fs.writeFileSync('out/$ID-props.json', JSON.stringify(p));
});"
  node -e "
const fs=require('fs');const p=JSON.parse(fs.readFileSync('out/$ID-props.json','utf8'));
const tl=p.timeline.map((s,i,a)=>({key:s.key,frames:i<a.length-1?s.frames-p.transition:s.frames}));
fs.writeFileSync('out/$ID-music.json',JSON.stringify({timeline:tl,lang:'$lang',cut:'film'}));"
  voice/.venv/bin/python scripts/make-music.py --props "out/$ID-music.json" >/dev/null
  node -e "
const fs=require('fs');const p=JSON.parse(fs.readFileSync('out/$ID-props.json','utf8'));const m=JSON.parse(fs.readFileSync('out/$ID-music.json','utf8'));
p.music=m.promoMusic;fs.writeFileSync('out/$ID-props.json',JSON.stringify(p));"
  if [ -n "${STILLS:-}" ]; then
    for fr in $STILLS; do npx --no-install remotion still src/index.ts PromoFilm "out/$ID-still-$fr.png" --frame="$fr" --props="./out/$ID-props.json" --log=error; done
    continue
  fi
  OUT="out/other/promo/adike-naadi-promo-$lang.mp4"
  npx --no-install remotion render src/index.ts PromoFilm "$OUT" --codec h264 --crf 16 --props="./out/$ID-props.json" --log=error
  bash scripts/loudnorm.sh "$OUT"
  echo "✓ video/$OUT"
done
