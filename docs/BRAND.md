# ಅಡಿಕೆ ನಾಡಿ · Adike Naadi brand in the product

**ಅಡಿಕೆ ನಾಡಿ · Adike Naadi** is the face of the brand (logo, avatars, share card, social names). **Areca Pulse** stays
as the English-interface name and for trader/business contexts. Decided 4 Dec 2026; see "Naming" below.

**The mark (Dec 2026):** a slender arecanut palm (ivory trunk, green crownshaft, a ripe nut bunch, arching fronds)
standing on a horizon that carries one heartbeat. ನಾಡಿ means pulse; the land and the market's pulse in one line.
All files are generated from one master, so every size matches; text in every logo file is outlined (no font needed).

The approved vector assets are in [docs/brand/](brand/). This page is the brand guide for the product: where each
asset is used, the palette, and the usage rules.

**Positioning:** a clear, dependable view of arecanut market prices, movements and intelligence. Calm and premium,
inspired by the arecanut palm landscape, without looking like a conventional agriculture portal.

The sidebar closes with the brand tagline, **Know the market. See the opportunity.**, and the supporting
caption, **Prices, trends, and insights for your next move.** Both are localized in Kannada. Source dates
and price units remain alongside the data rather than in the sidebar.

## Where each asset is used

| Asset | Used for | File in the app |
|---|---|---|
| `icon.svg` | Mark for light backgrounds (44:34 slot, heavier strokes for small sizes): light header lockup and footer | `frontend/src/assets/areca-pulse-icon.svg` |
| `icon-dark.svg` | Mark for dark backgrounds (44:34 slot): dark-theme header lockup and footer | `frontend/src/assets/areca-pulse-mark-dark.svg` |
| `app-icon.svg` | Rounded forest square: collapsed menu in dark theme | `frontend/src/assets/areca-pulse-app-icon.svg` |
| `favicon.svg` | Browser tab: simplified mark (no nuts or heartbeat, heavier strokes) so it reads at 16px | `frontend/public/favicon.svg` |
| `avatar-square.svg` (PNG export 512) | iOS home-screen icon and the Organization logo in structured data. Full-bleed square: iOS rounds the corners itself | `frontend/public/apple-touch-icon.png` |
| `og-image.svg` (PNG export 1200×630) | Link previews on WhatsApp, Facebook and X: Kannada-first | `frontend/public/og-image.png` |
| Ask Areca Pulse mark (PNG, 160 px, transparent corners) | The assistant only: beside its page title and as the answer avatar on wider screens. The site's palm in a speech bubble, so it reads as part of Areca Pulse while saying "ask". Not a replacement for the site logo | `frontend/src/assets/ask-areca-pulse.png` |
| `logo-horizontal-light.svg` / `logo-horizontal-dark.svg` | Wide placements: letterheads, slides, video end cards. `areca-pulse-logo-dark.svg` in the app is a copy, no longer imported | `docs/brand/` |
| `logo-stacked-light.svg` / `logo-stacked-dark.svg` | Square-ish placements: posters, stickers | `docs/brand/` |

Social profile images (avatar 1080 PNG, X/Facebook/YouTube covers) are exported in `Claude outputs/brand-kit/`.
Every social avatar uses the same text-free mark on forest green.

In light mode the sidebar does not shrink the full horizontal logo. At sidebar width its descriptor and tagline would be about
4px tall, and an SVG loaded through `<img>` cannot use the app's Inter font. The sidebar instead pairs `icon.svg`
with a live-text wordmark in the logo's colours (`BrandLockup` in `frontend/src/components/AppShell.tsx`). The guide
asks for exactly this at small sizes.

The header theme control switches instantly between light and dark. Before the app renders, the external
`frontend/public/theme-init.js` reads the `areca-pulse-theme` local storage preference; without a saved choice it
uses light on every device and does not follow the system colour scheme. A manually selected preference is kept.
The dark tokens in `frontend/src/styles.css` and chart palette in `frontend/src/components/chartPalette.ts`
apply across routes. Favicon and iOS app icon use their existing branded assets in both modes.

## Logo usage

- Light logo on white or pale surfaces; dark (reversed) logo on forest-green or dark surfaces.
- Keep proportions; never stretch, skew, outline, shadow or add gradients or extra taglines.
- At small sizes use `icon.svg`, `app-icon.svg` or `favicon.svg` instead of shrinking the wordmark.
- Keep clear space around the mark of about the height of the capital "A".
- Avoid busy photography behind the logo; use a solid or quiet background.

## Typography

- Inter for Latin text (already bundled through `@fontsource-variable/inter`).
- Noto Sans Kannada, or a tested system fallback, for Kannada.
- Tabular numerals for prices and aligned data columns.
- Shared hierarchy: 28px page titles, 20px section titles and 16px subheadings; page and section titles
  reduce to 25px and 18px on phones. Supporting text stays smaller and muted without reducing contrast.
- Key snapshot and forecast values use 30px numerals (26px on phones); latest market prices use 22px.
  Sell or wait emphasizes typical movement and the break-even percentage, not every supporting statistic.

## Phone layouts

- At widths up to 700px, latest-rate rows place prices below market details so neither is clipped.
- Header commodity/search tools expand from a localized **Market tools** button; desktop controls stay visible.
- Charts observe their container size directly so resizing or rotating does not leave an oversized canvas.
- Wide tables scroll inside their cards, with no inset gap behind the frozen first column.
  Sell or wait includes a localized swipe hint; retain all month columns.
- Check English and Kannada at 320, 360, 375, 393, 412 and 430 CSS pixels, including larger browser text.

## Colour tokens

The kit's palette is merged into the existing tokens in `frontend/src/styles.css`. There is no second stylesheet.

| App token | Brand colour | Notes |
|---|---|---|
| `--brand` | Forest Green `#0B3D2E` | Identity, primary actions, selected states |
| `--brand-deep` | Deep Forest `#06271E` | Dark surfaces |
| `--brand-leaf` | Leaf Green `#6E9F43` | 3.1:1 on white: only large or bold text (e.g. "Pulse" in the wordmark) and graphics |
| `--brand-leaf-light`, `--brand-sap`, `--brand-ivory`, `--brand-cocoa` | Supporting accents | Use sparingly |
| `--ink` / `--muted` / `--subtle` | `#17211D` / `#525F57` / `#5E6C64` | 16.5:1, 6.7:1 and 5.5:1 on white; `--subtle` is 4.9:1 on `--brand-tint` |
| `--line` / `--surface-2` | `#D3DCD3` / `#F6F8F4` | Card borders and soft surfaces |
| `--control-line` | `#86928A` (dark `#6A8274`) | Input and select borders: at least 3:1 on `--surface` and `--surface-2` in both themes |

Data surfaces stay neutral. Price rises and falls always carry an arrow and a word ("up", "down"). They are currently
also coloured green (`#166534`) and red (`--bad-ink`). The guide warns against equating direction with benefit, since
a rise helps a seller and costs a buyer. Whether to make them neutral is an open product decision (see below).

## Icons

Interface icons come from one family, [lucide-react](https://lucide.dev), so line style and corner shape match
everywhere. The few brand marks lucide does not carry (WhatsApp, Instagram, X, YouTube in `SiteFooter.tsx`) are
drawn on the same 24-unit grid.

| Size | Use | Examples |
|---|---|---|
| 14px | Inside or beside small text (13–14px) | Up/down arrows on a rate, "Source ↗", chips, "All rates →" |
| 16px | Regular interface icons beside body text | Navigation, search field, card headings, footer contact links |
| 18px | Icon buttons and actions that stand alone | Menu, theme toggle, send, the arrows on home's "Explore further" links |
| 24px | Feature icons and empty states, inside a box or circle | No-data state, WhatsApp report badge, Data quality heading |

- **Stroke:** lucide's default (2) everywhere. Do not pass `strokeWidth`, so lines weigh the same at every size.
- **Colour:** icons inherit text colour (`currentColor`). Forest green (`--brand`) for primary icons; leaf green
  (`--brand-leaf`) only for selected states and highlights, never as the colour of small text beside the icon.
- **Menu and phone bottom bar:** the one exception. Their main links use our own two-tone drawings
  (`frontend/src/components/MenuIcon.tsx`), 18px on computers and 24px on phones, drawn with lucide's stroke of 2. In the menu each link keeps one quiet
  colour (`--icon` in `styles.css`, lighter in dark mode); the bottom bar shows the same drawings in grey, and in
  green for the current tab. Bright red is left out, since it means a falling price. "More tools" stays plain.
- **Crops in the phone menu:** cut-out heaps with no frame (`frontend/src/assets/crops/*-heap.webp`), the chosen one marked by
  a dark name and a bar on the line below. `node scripts/crop-heaps.mjs` rebuilds them from photographs already on the site.
  Black pepper is adapted from [Black Peppercorns](https://commons.wikimedia.org/wiki/File:Black_Peppercorns.jpg) by Xitop753
  and cardamom from [Cardamom dry](https://commons.wikimedia.org/wiki/File:Cardamom_dry.jpg) by Karikkan, both CC BY-SA 4.0:
  those two heaps carry the same licence, and both authors are credited at the foot of the harvest guides.
- **Backgrounds:** cards share one surface. Do not give each card or icon its own coloured background.
- **Labels:** an icon sits beside a word wherever a grower might not know the symbol. An icon alone is allowed only
  for universal controls (close, menu, theme, copy, send), and it always carries an `aria-label` in the page's
  language. Decorative icons next to a label are `aria-hidden`.
- **Why not larger:** the site leads with text and numbers. Icons are sized to their label, so they never outweigh
  it or push rates down on a phone.

A test in `frontend/src/pages/product-experience.test.tsx` fails if any icon uses a size outside 14 / 16 / 18 / 24
or sets `strokeWidth`.

## Naming

- **ಅಡಿಕೆ ನಾಡಿ · Adike Naadi**: logo, social display names, share card, structured-data `Organization.name` (with
  `alternateName` Adike Naadi and Areca Pulse), Kannada page titles.
- **Areca Pulse**: the English interface, English page titles, "Ask Areca Pulse", B2B material.
- Romanised spelling is always **Adike Naadi** (two words, double a). Never "Adike Nadu", "AdikeNaadi" or "Naadi Adike".
- The old tagline "Know the market. See the opportunity." is removed from the logo files: it leans towards trading
  advice. The sidebar still shows it until a replacement is approved with growers.
Keep internal identifiers unchanged unless a separate migration is approved. These include the repository and
package names, `ANI_*` environment variables, the `X-ANI-Relay-Token` header, database, migration and source keys
(`ani-reference-index:…`), log messages, and browser storage keys (`ani-language`, `ani-admin-token`). Renaming the
storage keys would reset every reader's saved language.

## Domain and contact

- Site: **https://adikenaadi.com** (the build default in `frontend/vite.config.ts`; `VITE_SITE_URL` overrides it).
- Public email: **contact@adikenaadi.com**. Grower reports also go to WhatsApp **+91 86608 62841**.
- Social: Instagram **@naadiadike** (https://www.instagram.com/naadiadike/), X **@adikenaadi** (https://x.com/adikenaadi),
  YouTube **@adikenaadi** (https://www.youtube.com/@adikenaadi), Facebook Page **adikenaadi** (https://www.facebook.com/adikenaadi).
  Defined in `CONTACT.social` (`brand.tsx`), shown as icons in the footer, and listed as `sameAs` in `index.html`.
- Both are defined once in `CONTACT` (`frontend/src/services/brand.tsx`) and shown in every page's footer: as an
  "Email us" button next to "Chat on WhatsApp" in the report panel (the page address is filled into the message), and as
  contact lines under the brand. The email is repeated in `index.html`'s structured data and in the generated
  `/.well-known/security.txt`; change all three together.
- Write the domain in lower case, without `www.` or `https://`, wherever it appears as text.

## Open items

- Decide whether price-direction colours (`.hold-up` / `.hold-down` in `styles.css`) should become neutral, per the
  guide's "price direction must not be equated with financial benefit".
- Kannada text uses the system's Kannada font (Noto Sans Kannada, Kannada Sangam MN or Nirmala UI, whichever the
  device has). Bundling Noto Sans Kannada would make it consistent, but it adds a font package and download weight.
- The concept board in the original kit (nut-and-leaf mark, different greens) is not a production asset and does not
  match the approved SVGs. Follow the SVGs and this palette.
