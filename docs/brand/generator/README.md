# Brand asset generator

Regenerates every logo, icon, share card and cover from one master (`mark.py`), so all sizes stay identical.

- `mark.py`: the palm-and-pulse mark (palettes `DARK` / `LIGHT`; `wm` = stroke weight for small sizes).
- `outline.py`: turns text into outlined SVG paths. Chrome shapes the Kannada (HarfBuzz), `pdftocairo` outlines it.
- `build.py`: writes everything to `out/`.

Needs: Python 3, Playwright with Chrome, `pdftocairo` (poppler), `rsvg-convert`, ImageMagick. Copy
`noto-sans-kannada-kannada-wght-normal.woff2` → `kn.woff2` and `inter-latin-wght-normal.woff2` → `inter.woff2`
(from `node_modules/@fontsource-variable/…/files/`) into this folder, then run `python3 build.py`.
Both fonts are SIL Open Font Licence, so outlining them into the logo is permitted.
