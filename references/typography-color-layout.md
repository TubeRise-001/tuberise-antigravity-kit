# Typography, Color and Layout — Reference Manual

Load this when choosing fonts, sizes, colors, safe zones, layouts, or when a review flags
readability, contrast or "looks like a webpage".

---

## 1. Typography

### Families
- **Maximum two families.** About 80% a clean sans (body, labels, UI callouts) and about 20%
  a secondary face (serif, condensed or script) for titles and emphasis.
- Fonts come from the user's own files or OFL/Google Fonts. Download into
  `assets/fonts/` as `.woff2` and load with `@font-face`. Never hot-link a CDN font in a
  render (network timing breaks determinism).
- Confirm the license is OFL or Apache before using any font the agent downloads.

### Weights
- **Banned: 100, 200, 300.** Thin strokes disappear after YouTube compression and on phones.
- Body: 500–600. Titles: 700–800. Use weight contrast instead of extra families.

### Sizes at 1080p (1920×1080 or 1080×1920)

| Role | Minimum | Typical |
|---|---|---|
| Body / labels | 40 px | 44–60 px |
| Key words / callouts | 56 px | 64–96 px |
| Titles | 80 px | 96–160 px |
| Captions (long-form) | 44 px | 48–56 px |
| Captions (Shorts) | 56 px | 60–80 px |

Author at 1080p even for 4K delivery (`--resolution landscape-4k` supersamples, so sizes scale for you). Only a composition authored natively at 3840×2160 needs ×2. Test on the phone sheet from `snapshot --review` (360 px wide).

### Reading time
`hold (seconds) = Math.max(1.5, charCount / 13)` — count characters including spaces.

### Line length and spacing
- Max ~32 characters per line for on-screen text; ~42 for captions.
- Line-height 1.1–1.2 for titles, 1.3–1.4 for body.
- Letter-spacing: slightly tight (−0.01em to −0.02em) for big titles; 0 for body;
  +0.04em to +0.08em only for small all-caps labels.
- Never justify text. Left-align or center by layout intent.

---

## 2. Safe zones

### 16:9 (1920×1080)
- **Action-safe (90%):** keep all important visuals inside 96 px left/right and 54 px
  top/bottom.
- **Title-safe (80%):** keep all text inside 192 px left/right and 108 px top/bottom.
- Leave the bottom-right corner clear in the last ~20 s if end-screen elements are planned.

### 9:16 (1080×1920) Shorts / Reels
Platform UI covers parts of the frame. Keep key text and faces inside:
- Top: avoid the first ~220 px (status bar, title/handle overlays).
- Bottom: avoid the last ~380 px (caption, audio label, buttons).
- Right: avoid the last ~140 px (like/comment/share column).
- Left: keep ~60 px margin.
- Best zone for hook text: vertical band roughly 22%–62% of the height.

---

## 3. Color

### The 60-30-10 rule
- **60% base** — backgrounds and large surfaces.
- **30% support** — panels, cards, secondary text.
- **10% accent** — only what must grab attention (key word, active step, progress).
If the accent appears everywhere, it stops being an accent.

### Grayscale value check first
Before judging hue, view the frame in grayscale (desaturate the snapshot mentally or with
`ffmpeg -vf hue=s=0` on a still). The focal element must have the strongest value contrast.
If it disappears in grayscale, fix lightness before touching hue.

### Contrast
- Text vs background: **WCAG ≥ 4.5:1** for body, ≥ 3:1 for very large titles (≥ 96 px bold).
- `npx hyperframes check --json` reports contrast failures with a `suggestedColor`.
- Text over footage: add a soft gradient scrim or a darkened region, not a heavy box.

### Never dead black
- Use a tinted near-black instead of `#000000` (for example `#0E0F12`, `#111315`, or a
  near-black tinted toward the brand hue). Pure black looks flat and crushes after compression.
- Same idea for pure white on large areas: prefer `#F4F4F2`-style off-whites.

### Theme bases
- **Dark editorial:** tinted near-black base, warm or neutral off-white text, one accent.
- **Clean light:** off-white base, near-black text, one saturated accent at 10%.
- **Match my footage:** sample 3–5 colors from key frames of the user's footage, pick the
  base from the most common dark/light value, and the accent from the most distinctive hue.

### Banned palettes (see `motion-and-anti-slop.md`)
Generic purple→cyan / violet→blue SaaS gradients, rainbow gradients, neon on everything.

---

## 4. The four contrast levers

When something does not stand out, change **one** lever at a time:

1. **Color** — value first, then hue and saturation.
2. **Texture** — grain, blur, pattern vs flat.
3. **Size** — scale the focal element up or the rest down.
4. **Shape** — a rounded element among sharp ones, a circle among rectangles.

---

## 5. Script-driven layouts

Choose layout from what the line is about, not from a template.

| Script line is about… | Layout |
|---|---|
| One thing (a tool, a number, a word) | **1-object focus:** centered or on a third, large, everything else quiet |
| Two things (A vs B, before/after) | **2-object split** (left/right) or **diagonal** (top-left to bottom-right) |
| A sequence (steps) | **Linear row/column**, reveal in reading order, active step accented |
| The speaker explaining UI | **Speaker + UI half:** speaker on one side, UI on the other darkened or blurred so the speaker stays primary |
| A process or system | **Diagram** with 3–5 nodes max per frame |
| An emotional moment | **Full-bleed footage**, minimal or no text |

Keep consistent positions for repeat elements (lower-thirds, step counters) across the video.

---

## 6. Breaking down a reference (3-layer method)

When the user shares a reference video or image, describe it in three layers before
copying anything:

1. **Assets** — what exists: footage, screenshots, shapes, type, icons, textures.
2. **Effects** — how assets are treated: grain, glow, blur, masks, color grade, shadows.
3. **Animation** — how it moves: durations, eases, order, camera moves, cut timing.

Rebuild the *principles* with the creator's own brand. Never copy another creator's
logo, characters or exact design.

---

## 7. "Looks like a webpage" — causes and fixes

| Symptom | Fix |
|---|---|
| Everything in rounded cards with drop shadows | Remove cards; put type directly on the frame with a scrim |
| Navigation-bar-like headers | Delete; videos are not websites |
| Many small elements spread evenly | One focal element, large; the rest removed or dimmed |
| Flat solid background | Add depth: subtle grain, vignette, a real footage plate, or light gradient in brand hue |
| Default system font | Use the brand font at proper weight and size |
| Buttons with "Learn more" | Never put web UI in a video |
