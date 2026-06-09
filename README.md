# GEM Story by GIA

A social brand activation tool for GIA. Think Strava stories, but for diamonds.

## The Idea

When someone gets engaged, the ring photo is one of the most shared moments on social media. Right now, GIA's name never appears in that moment.

GEM Story changes that. It lets anyone generate a small, elegant sticker showing their diamond's stats and drop it on any photo or Instagram story. Like a Strava activity card, but for the most important jewelry purchase of someone's life.

## Two Paths

**GIA-verified:** Enter a real GIA report number to get a "Verified by GIA" sticker with the official seal.

**Self-reported:** No report number needed. Stats show without the GIA mark.

The goal is broad reach first. Not everyone has a GIA certificate, but everyone wants to share their ring.

## Current Prototype (v1.7)

Live at: [rsm-aburda.github.io/GEM-Story](https://rsm-aburda.github.io/GEM-Story)

Single-page sticker generator with:

- Landing screen with GIA report number lookup and carousel of ring examples
- Two sticker formats: **Simple 1** (horizontal strip) and **Simple 2** (stacked card)
- Three themes: Dark, Light, Blush
- Stat display toggle: All 4Cs or Carat Only
- Transparent background export with optional glass backdrop
- Copy to clipboard or share directly from the browser
- Preloaded demo reports for quick demos (1234, 5678, 1111)

## Sticker Design

**Simple 1 (horizontal strip):** NATURAL/LAB-GROWN label + VERIFIED BY + GIA logo on the left, stone stats on the right. One clean strip meant to overlay on a photo or story.

**Simple 2 (stacked card):** Origin at top, large carat weight, 3-column stats grid, VERIFIED BY + GIA logo at the bottom.

## Vision

- Jewelry stories: expand beyond a single stone to the full piece
- AI ring scan: computer vision estimates specs from a photo
- GIA Report Check integration: verify and auto-fill from a real report
- Retailer co-branding: embedded in purchase confirmation emails (Blue Nile, Brilliant Earth)

## Run Locally

Open `index.html` directly in a browser. No build step, no dependencies.

For Copy/Share buttons to work, serve via localhost:

```
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Status

Prototype. Not a product yet. A brand activation initiative for the GIA product team.
