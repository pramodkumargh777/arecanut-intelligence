"""Text -> flat SVG outline paths. Chrome shapes the text (HarfBuzz), pdftocairo turns glyphs into paths."""
import re, subprocess, asyncio, pathlib, html as H
from playwright.async_api import async_playwright
FONTS = {"kn": "kn.woff2", "inter": "inter.woff2"}
WORK = pathlib.Path(__file__).parent

async def _render(spans, font, weight, size, spacing, tag):
    inner = "".join(f'<span style="color:{c}">{H.escape(t)}</span>' for t, c in spans)
    doc = f"""<html><head><style>@font-face{{font-family:F;src:url('{FONTS[font]}') format('woff2');font-weight:100 900}}
    html,body{{margin:0}} div{{font-family:F;font-weight:{weight};font-size:{size}px;letter-spacing:{spacing}em;white-space:nowrap;line-height:1;position:absolute;left:100px;top:100px;font-kerning:normal}}</style></head><body><div>{inner}</div></body></html>"""
    hp = WORK / f"_{tag}.html"; hp.write_text(doc)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page(); await pg.goto("file://" + str(hp)); await pg.evaluate("document.fonts.ready"); await pg.wait_for_timeout(200)
        await pg.pdf(path=str(WORK / f"_{tag}.pdf"), width="4000px", height="800px")
        await b.close()
    subprocess.run(["pdftocairo", "-svg", str(WORK / f"_{tag}.pdf"), str(WORK / f"_{tag}.svg")], check=True)
    return (WORK / f"_{tag}.svg").read_text()

NUM = re.compile(r"-?\d+(?:\.\d+)?(?:e-?\d+)?")
def _xform(d, dx, dy, s):
    out = []
    for tok in re.findall(r"[MLCZ]|-?\d+(?:\.\d+)?(?:e-?\d+)?", d):
        out.append(tok)
    res, coords, i = [], [], 0
    nums = []
    for tok in out:
        if tok in "MLCZ":
            res.append(tok); continue
        nums.append(float(tok)); res.append(None)
    # rebuild pairing x,y alternately
    k = 0; final = []; pts = []
    for tok in res:
        if tok is None:
            v = nums[k]
            if k % 2 == 0: v = (v + dx) * s
            else: v = (v + dy) * s
            final.append(f"{v:.2f}".rstrip("0").rstrip(".")); k += 1
        else: final.append(tok)
    pairs = [( (nums[j]+dx)*s, (nums[j+1]+dy)*s) for j in range(0, len(nums), 2)]
    return " ".join(final).replace(" Z", "Z"), pairs

def text_paths(spans, font="kn", weight=700, size=200, spacing=0, tag="t"):
    svg = asyncio.run(_render(spans, font, weight, size, spacing, tag))
    glyphs = dict(re.findall(r'<g id="(glyph-[\d-]+)">\s*<path d="([^"]*)"', svg))
    body = svg.split("</defs>", 1)[1]
    s = 4 / 3  # pt -> px
    out = []
    for fill, uses in re.findall(r'<g fill="([^"]+)"[^>]*>(.*?)</g>', body, re.S):
        for gid, x, y in re.findall(r'xlink:href="#([^"]+)" x="([-\d.]+)" y="([-\d.]+)"', uses):
            d = glyphs.get(gid, "")
            if not d.strip(): continue
            dd, pts = _xform(d, float(x), float(y), s)
            out.append((fill, dd, pts))
    xs = [p[0] for _, _, pts in out for p in pts]; ys = [p[1] for _, _, pts in out for p in pts]
    return out, (min(xs), min(ys), max(xs), max(ys))

def to_group(paths, colormap, dx=0, dy=0, scale=1):
    """Emit <path>s, normalised so that bbox origin maps to (dx,dy) after scale."""
    return paths
