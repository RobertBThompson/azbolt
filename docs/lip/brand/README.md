# LIP brand art

Robert's brand art (2026-12-10), kept here as the source for the app's
icons and logos:

| File | What it is | Used for |
|---|---|---|
| `lip-icon-crosshair-source.png` | Teal rounded-square tile, cream crosshair, orange centre, long shadow. 1536 px, RGB; the area outside the rounded corners is opaque white. | All app icons |
| `lip-logo-horizontal-compass-source.png` | Compass rose + serif "LIP." with orange dot, dark teal on transparent. 2400x896 RGBA. | Header logo |
| `lip-icon-with-wordmark-source.png` | Teal rounded-square tile with ring, crosshair and cream "LIP." wordmark, transparent outside the tile. 1600 px RGBA. | Link-preview (og) image |

## What was generated

- `apps/lip/static/favicon.ico` (16/32/48), `favicon-16.png`, `favicon-32.png`, `favicon-48.png`:
  the rounded tile with the white corners made transparent (a rounded-rectangle
  mask fitted to the tile edge, 4x supersampled, white matte removed from the
  anti-aliased edge).
- `apps/lip/static/apple-touch-icon.png` (180), `icons/icon-192.png`,
  `icons/icon-512.png`, `icons/icon-512-maskable.png`: full-bleed teal squares.
  The source is scaled up 15% about its centre and cropped, which cuts off the
  rounded corners, the white corners and the thin dark rim on the tile edge, and
  keeps the long shadow. The crosshair stays inside the maskable safe zone (the
  central circle of 80% diameter). These are committed, like Chief's; the LIP
  build no longer runs `gen-icons.js`.
- `apps/lip/static/brand/logo-horizontal-light*.png`: the horizontal logo
  recoloured cream (#FDEBC1) so it reads on the dark teal top bar. The orange
  centre is unchanged. 1x/2x/3x are 44/88/132 px tall.
- `apps/lip/static/brand/logo-horizontal-dark*.png`: the original dark teal
  logo, trimmed, for light backgrounds (not used in the app yet).
- `apps/lip/static/og-image.png` (1200x630): the wordmark tile on cream, for
  link previews (`og:image` in `src/app.html`).

Both transparent sources carry stray magenta in fully and nearly transparent
pixels (leftover matte colour). It was cleared by zeroing alpha on magenta
pixels below 20/255 and zeroing RGB wherever alpha is 0, so it cannot bleed
when the images are resized.
