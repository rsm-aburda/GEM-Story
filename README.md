# GEM Story by GIA

A social brand activation for GIA:

- **GEM Story** (the main product): enter a GIA report number and get a verified sticker (with an optional QR code) to drop on a photo or story. Works for every report type: diamonds, colored diamonds, colored stones and pearls. Open to anyone, no sign-in.
- **Asset Library** (secondary, working name): a signed-in library of GIA marketing assets (motion graphics, social templates, 4Cs education) for jewelers and small brands. Not called "GEM Studio": that name is already in use elsewhere. The final name is still open.

## The Idea

When someone gets engaged, the ring photo is one of the most shared moments on social media. Right now, GIA's name never appears in that moment.

GEM Story changes that. Think of a Strava activity card, but for the most important jewelry purchase of someone's life. Retailers already post GIA reports next to their stones (e.g. "1.64 ct Tourmaline · Brazil · No indications of heating"). GEM Story gives them, and their customers, a verified sticker that does it properly.

## Live Prototype

Live at: [rsm-aburda.github.io/GEM-Story](https://rsm-aburda.github.io/GEM-Story)

| Page | What it is |
|---|---|
| `index.html` | GEM Story: report lookup, sample report per type, sticker builder, copy/share |
| `library.html` | Asset Library (working name): public landing with library preview and early-access sign-up, plus a demo signed-in view (`library.html#studio`) |
| `embed.html` | GEM Story on Report Check: a mock of GIA Report Check with the live GEM Story button next to the report actions |
| `embed.js` | Script Report Check loads to render the GEM Story button and open the widget |
| `sticker.html` | Redirect to `index.html` so old links keep working |

### Report types

Every sticker shows the same layout: a header, one headline figure and three details. The fields come from what each GIA report prints, using the report's own wording.

| Report | Headline | Details |
|---|---|---|
| Diamond Grading Report / Dossier | Carat weight | Cut (round brilliants only; GIA doesn't grade cut on fancy shapes, so those show Shape), Color, Clarity |
| Colored Diamond Grading Report | Carat weight | Color Origin, Color (e.g. Fancy Vivid Pink), Clarity |
| Identification & Origin Report (colored stones) | Carat weight | Variety, or Species when there's no variety; Geographic Origin; Treatment (e.g. "No indications of heating") |
| Pearl Identification Report | Weight | Environment, Shape, Color |

Trade names stay off the sticker. A "Paraiba" tourmaline shows as **Tourmaline**: GIA mentions "paraiba" only in the report comments.

**Lab-grown is not in the demo.** Since Oct 1, 2025, GIA no longer gives lab-grown diamonds 4Cs color and clarity grades. They get a Premium or Standard quality assessment instead, which needs its own sticker design.

Sample reports on the landing: `6495581397` (diamond), `3001` (colored diamond), `4001` (ruby), `4002` (tourmaline), `5001` (pearl). The four-digit numbers are demo-only.

### GEM Story today

- Landing screen with report number lookup, ring carousel and one sample per report type
- Two formats: **Banner** (horizontal strip) and **Card** (stacked)
- Three themes: Dark, Light, Blush
- All details or headline only, optional QR code back to Report Check
- Transparent background with optional glass backdrop
- Copy to clipboard or share from the browser
- Deep link: `index.html?report=6495581397` skips the landing
- Widget mode: `index.html?embed=1&report=…` is the compact pop-up opened from Report Check

### Report Check button

```html
<script src="https://rsm-aburda.github.io/GEM-Story/embed.js" defer></script>
<div data-gem-sticker="6495581397"></div>
```

Report Check fills in the report being viewed. The button sits in the report header, on the same row as Email Report, and opens the GEM Story widget in an overlay. This is for GIA Report Check only, not for retailer or customer sites.

### Sign-up emails

In this demo, the early-access form only saves sign-ups in the visitor's own browser. The live version will collect them; point `SIGNUP_ENDPOINT` in `library.html` at the real form endpoint.

## Roadmap

1. **Report Check button (first release).** A GEM Story button on GIA Report Check opens the mini widget pre-filled with the report being viewed. `embed.html` is the mock of this.
2. **Every report type.** Started: diamonds, colored diamonds, colored stones and pearls. Still to do: a lab-grown sticker for the Premium/Standard assessment, Diamond Origin, Cultured Pearl Classification, and mapping real report data per type.
3. **Asset Library.** Name to be decided. Sign-in with a GIA account, a real asset library, seasonal campaign kits.
4. Later: full jewelry pieces, AI ring scan.

## Guardrails

GIA's mark never sits beside a retailer's logo. Stickers use only the wording printed on the report. Library assets explain GIA reports and aren't an endorsement of any retailer, brand or product.

## Run Locally

Open `index.html` directly in a browser. No build step, no dependencies.

For Copy/Share buttons to work, serve via localhost:

```
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Status

Prototype. Not a product yet. Demo data only; nothing is looked up or stored.
