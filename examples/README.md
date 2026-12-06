# Example scenes — pattern inspiration

Five small, neutral HyperFrames compositions that show the craft the kit asks for.
**Study the craft, never copy blindly — always adapt to the user's brand and script.**

| File | Shows | Use it when the line needs… |
|---|---|---|
| `kinetic-type.html` | Full-bleed type, no card, mask reveal, one accent move | A strong statement or hook with nothing real to show |
| `svg-diagram.html` | Animated SVG flow + progress meter, steps synced to narration | A process, a structure, a "how it works" |
| `split-compare.html` | Two real objects side by side, clip-path wipes, divider, subtle depth | Before/after, this vs that, old vs new |
| `screen-focus.html` | Real screen recording in a frame, clamped zoom on a wrapper, outline + SVG-mask dim | A tutorial step: "click here", "look at this setting" |
| `quiet-beat.html` | Almost nothing: one short line, light drift, grain, vignette | A breath after a key point or before a new chapter |

## Rules they follow

- One paused GSAP timeline registered on `window.__timelines["main"]`; no `Math.random`,
  timers, CSS animations or infinite repeats.
- One `fromTo()` per property per element; later moves use `to()` (seek-safe).
- Only transforms, opacity, clip-path and SVG attributes are animated (no layout properties).
- Theme-agnostic: every color comes from `--bg`, `--surface`, `--accent`, `--text`.
  The values in `:root` are only examples — replace them with the brand profile.
- Depth layers (light, vignette, grain) sit **below** the content and carry
  `data-layout-ignore`, so HyperFrames' layout audit checks only the real content.
- Grain is an SVG `feTurbulence` with a fixed `seed` (identical on every render).
- Black is used only inside an SVG `<mask>` (a stencil, never seen on screen).

## Assets

`split-compare.html` expects `assets/left.jpg` and `assets/right.jpg`; `screen-focus.html`
expects `assets/screen-recording.mp4`. Use the creator's **real** files. Never generate fake
UI or screenshots to fill these slots.

## How to adapt one

1. Pick the pattern that answers "what does the viewer need to SEE on this line?".
2. Copy only the technique into the project's own scene (sub-composition), not the file as-is.
3. Replace palette, fonts, words and timings (beat times come from `boards/aligned-words.json`).
4. Vary it: if two scenes in a row use the same pattern, change the entrance, layout or pace.
5. Run the QA gate: `slop-check.mjs`, `hyperframes lint --json`, `hyperframes check --json`.

## Tested with HyperFrames 0.10.15

Each file was placed in a test project (with generated test media) and checked:
`slop-check.mjs` 0 errors / 0 warnings, `hyperframes lint --json` 0 findings,
`hyperframes check --json` `ok: true`. Three `check` warnings are intentional:
- `split-compare`: a label waits inside its mask before it rises (`container_overflow`).
- `screen-focus`: the zoomed wrapper is larger than its frame while pushed in (`container_overflow`).
- `quiet-beat`: frame 0 shows only the background (`first_frame_empty`); it is a mid-video
  breath, never the film's first frame or thumbnail.
