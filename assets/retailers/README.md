# Approved retail partner logos

GEM Story co-branding is a **closed list**. Retailers cannot upload artwork or
edit report data from the app — a logo only appears on a sticker if GIA puts the
file in this folder and registers the partner in `RETAILERS` in `index.html`.

## Adding a partner

1. Get the logo approved by GIA brand/legal.
2. Save the **white / reversed** mark here, named after the partner id:
   `signet.svg`, `jared.png`, `kay.svg` … (`.svg`, `.png` and `.jpg` all work,
   as do the explicit `<id>-white.svg` / `<id>-white.png` names).
3. Add one line to `RETAILERS` in `index.html`:

```js
jared: { id:'jared', name:'Jared', wordmark:'JARED' },
```

That's it — files are found by convention, so there are no paths to wire up and
the picker rebuilds itself. `wordmark` is only the typeset placeholder shown
before the artwork lands.

Export trimmed to the mark with no surrounding padding. The logo is scaled to
sit beside the GIA logo, so a horizontal lockup reads best.

## Light theme

White artwork is all that's needed. On the Light theme the white mark is placed
on a dark chip so it stays legible. If a partner wants bespoke dark artwork
there instead, add `<id>-black.svg` (or `-black.png`) and it will be used
automatically.

## Current partners

| Partner | id | Artwork |
| --- | --- | --- |
| Signet Jewelers | `signet` | `signet.png` (white, 600x600) |
| Jared | `jared` | `jared.png` (white, 600x600) |

Both files are centred on a square canvas with wide transparent margins; the
app crops to the mark on load, so they render at the same visual weight as the
GIA logo. Until a file is present the sticker and picker typeset the wordmark
instead, so layouts can be reviewed without placeholder art.
