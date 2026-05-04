# 💎 GEM Story

A social brand activation tool for GIA — think Strava stories, but for diamonds.

## The Idea

When someone gets engaged, the ring photo is one of the most shared moments on social media. Right now, GIA's name never appears in that moment.

GEM Story changes that. It lets anyone generate a small, elegant sticker showing their diamond's stats — carat, cut, color, clarity — and drop it on any photo or Instagram story. Like a Strava activity card, but for the most important jewelry purchase of someone's life.

## Two Paths 💍

**With a GIA-graded diamond** — verified stats with the GIA logo.  
**Without a GIA report** — self-reported stats, no logo. Still lets you show off the ring.

The goal is broad reach first. Not everyone has a GIA certificate, but everyone wants to share their ring.

## Current Prototype

A single-page sticker generator with:
- Three formats: **Card**, **Stories**, **Simple** (Strava-style strip)
- Three themes: Dark, Light, Blush
- Transparent background export for overlaying onto photos
- Optional background photo, personal note, and report number

## Vision / Roadmap ✨

- 💎 **Jewelry stories** — expand beyond a single stone to the full piece
- 📸 **AI ring scan** — computer vision estimates specs from a photo
- 🔍 **GIA Report Check integration** — verify and auto-fill from a real report

## Run Locally

Open `index.html` directly in a browser — no build step, no dependencies.

For Copy/Share buttons to work, serve via localhost:
```
python -m http.server 8000
```
Then open `http://localhost:8000`.

## Status

Prototype. Not a product — a brand initiative.
