# GEM Sticker & GEM Studio by GIA

A social brand activation for GIA, in two parts:

- **GEM Sticker**: enter a GIA report number and get a verified sticker (with an optional QR code) to drop on a photo or story. Open to anyone, no sign-in.
- **GEM Studio**: a signed-in library of GIA marketing assets (motion graphics, social templates, 4Cs education) for jewelers and small brands. Working name for the Retailer Support surface.

GEM Sticker is for the stone. GEM Studio is for the storefront.

## The Idea

When someone gets engaged, the ring photo is one of the most shared moments on social media. Right now, GIA's name never appears in that moment.

GEM Sticker changes that. Think of a Strava activity card, but for the most important jewelry purchase of someone's life. GEM Studio gives the jewelers who sell GIA-graded stones the same polish for their own channels.

## Live Prototype

Live at: [rsm-aburda.github.io/GEM-Story](https://rsm-aburda.github.io/GEM-Story)

| Page | What it is |
|---|---|
| `index.html` | GEM Studio (Retailer Support by GIA): a digital asset library. Public landing with library preview and early-access sign-up, plus a demo signed-in view (`index.html#studio`) with 4Cs, motion, social, campaign and guideline collections and a detail panel per asset (version, usage rights, expiry, tags) |
| `sticker.html` | GEM Sticker: report lookup, sticker builder, copy/share |
| `embed.html` | What is GEM Sticker: explainer with a mock of GIA Report Check with the live GEM Sticker button next to the report actions |
| `embed.js` | Script Report Check loads to render the GEM Sticker button and open the widget |

### GEM Sticker today

- Landing screen with report number lookup and ring carousel
- Two formats: **Banner** (horizontal strip) and **Card** (stacked)
- Three themes: Dark, Light, Blush
- All 4Cs or Carat Only, optional QR code back to Report Check
- Transparent background with optional glass backdrop
- Copy to clipboard or share from the browser
- Links to GEM Studio and the Report Check mock from under Share Sticker
- Deep link: `sticker.html?report=6495581397` skips the landing
- Widget mode: `sticker.html?embed=1&report=…` is the compact pop-up opened from Report Check

### Report Check button

```html
<script src="https://rsm-aburda.github.io/GEM-Story/embed.js" defer></script>
<div data-gem-sticker="6495581397"></div>
```

Report Check fills in the report being viewed; the button sits in the report header, on the same row as Email Report. Clicking it opens the GEM Sticker widget in an overlay. The mock uses sample report 6495581397. This is for GIA Report Check only, not for retailer or customer sites.

### Sign-up emails

In this demo, the early-access form only saves sign-ups in the visitor's own browser. The live version will collect them; point `SIGNUP_ENDPOINT` in `index.html` at the real form endpoint.

## Roadmap

1. **Report Check button (first release).** A GEM Sticker button on GIA Report Check opens the mini widget pre-filled with the report being viewed. `embed.html` is the mock of this.
2. **Every report type.** Each report shows its own fields: diamonds (4Cs, natural or lab-grown), colored stones (species, origin), pearls, and so on. Field mapping still to be defined per report type.
3. **GEM Studio.** Sign-in with a GIA account, a real asset library, seasonal campaign kits.
4. Later: full jewelry pieces, AI ring scan.

## Guardrails

GIA's mark never sits beside a retailer's logo. Studio assets explain GIA reports and aren't an endorsement of any retailer, brand or product.

## Run Locally

Open `index.html` (GEM Studio) directly in a browser. No build step, no dependencies.

For Copy/Share buttons to work, serve via localhost:

```
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Status

Prototype. Not a product yet. Demo data only; nothing is looked up or stored.
