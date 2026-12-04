# Motion and Anti-AI-Slop — Reference Manual

Load this when writing GSAP timelines, choosing durations and eases, planning textures,
or when `scripts/slop-check.mjs` or a visual review flags "AI slop".

---

## 1. Determinism first (HyperFrames rules)

HyperFrames renders by seeking a **paused** timeline frame by frame. Anything that depends on
real time or randomness breaks the render.

**Required**
- `const tl = gsap.timeline({ paused: true });`
- Register it: `window.__timelines["<composition-id>"] = tl;`
- In sub-compositions, use `tl.fromTo(...)` so start values are explicit at every seek.
- Still scenes with no motion: add `data-no-timeline`.
- `<video>`: `muted playsinline`, or `data-has-audio="true"` when its sound is used.
- Every `<audio>`: an `id`, `class="clip"`, `data-start`, `data-volume`.

**Banned**
- `Math.random()` (use a seeded hash of the index if variety is needed).
- `setTimeout`, `setInterval`, `requestAnimationFrame`, `Date.now()` for animation.
- `repeat: -1` (infinite loops). Use a finite repeat count that ends with the scene.
- CSS `@keyframes`, `animation:` and `transition:` for anything visible in the render.
- Calling `.play()`, `.pause()` or setting `.currentTime` on media — the framework owns playback.
- Animating `width`, `height`, `top`, `left` on `<video>` — use `transform` (scale/x/y) on a wrapper.
- CSS `filter` on footage — use `npx hyperframes media-treatment` for grades, blur, grain, vignettes on video.

---

## 2. Role-based durations and eases

Motion should feel like real objects with weight. Pick by role:

| Role | Duration | Ease | Notes |
|---|---|---|---|
| Heavy UI panels, screenshots, windows | 0.45–0.60 s | `power3.out` or `power4.out` | **Zero overshoot** |
| Standard cards, labels, lower-thirds | 0.25–0.40 s | `power3.out` | Small travel (24–60 px) |
| Small accents (underline, dot, tick) | 0.18–0.30 s | `power2.out` | |
| Exits | ~0.20 s (faster than entrance) | `power2.in` | Exit before the next focal enters |
| Camera zoom / pan / punch-in | 0.70–1.00 s+ | `sine.inOut` | Max ~1.08–1.15× for subtle, up to 1.4× for emphasis |
| Text reveal per word | 0.04–0.08 s stagger | `power2.out` | Only for key lines, not every caption |
| Mask / clip-path reveal | 0.40–0.70 s | `power3.inOut` | |

**Banned by default:** `ease: "none"` / `linear` on spatial movement (x, y, scale, rotation),
`bounce`, `elastic`, and `back` with large overshoot. Linear is allowed only for opacity on
grain/texture or for progress bars that represent real time.

### Choreography
- **Stagger by importance**, not by DOM order. Focal element first, supporting elements 0.08–0.15 s later.
- **Do not animate everything.** Some elements should simply be there.
- **Vary entrances.** Never use the identical fade-up on every element in a video.
  Choose per role: mask reveal for titles, slide for panels, scale-from-0.96 for cards,
  draw-on for lines.
- **Exits clear the stage** before the next idea's focal element arrives (or overlap by ≤ 0.1 s).
- **Motivated motion only.** No idle floating, pulsing or rotating unless it means something
  (a live indicator, a loading state that is real).

---

## 3. Texture and depth (favored)

- **Film grain:** deterministic SVG `<feTurbulence>` with a fixed `seed`; animate only the
  `seed` attribute in fixed steps on the timeline (or keep it static). Opacity 0.04–0.10.
- **Vignette:** CSS radial/elliptical gradient overlay (`radial-gradient(ellipse at center,
  transparent 55%, rgba(<tinted near-black>, 0.45) 100%)`) on graphics layers. For footage,
  use `media-treatment`.
- **Reveals:** `clip-path: inset(...)` or SVG masks animated on the timeline.
- **Real footage first:** a real screen recording or camera shot beats any generated background.
- **Light:** one soft directional light gradient in the brand hue is enough.

---

## 4. The AI-slop ban list

`scripts/slop-check.mjs` catches most of these automatically. The visual review catches the rest.

### Color
- Generic **purple→cyan / violet→blue / indigo→teal** gradients ("SaaS gradient").
- Rainbow or multi-hue gradients as backgrounds.
- **Dead black `#000000`** / `rgb(0,0,0)` backgrounds.
- **Neon border overload:** glowing outlines on many elements at once.

### Surfaces
- **Decorative glassmorphism spam:** `backdrop-filter: blur()` on many cards. One glass panel
  with a real reason (over footage) is fine; three or more is slop.
- Drop shadows on everything; cards inside cards.

### Motion
- Identical fade-up (`y: 20 → 0, opacity 0 → 1`) on every element.
- Unmotivated idle loops (`repeat: -1`, floating icons, pulsing glows).
- Linear spatial motion; bouncy/elastic cartoon eases.

### Content
- **Emoji as icons** (🚀✨🔥💡 lists). Use real logos (verified), simple line icons, or nothing.
- **Robotic buzzwords** on screen: "unlock", "unleash", "supercharge", "revolutionize",
  "game-changer", "seamless", "cutting-edge", "next-level", "elevate", "harness the power",
  "in today's fast-paced world", "dive in", "delve".
- Fake UI, fake dashboards, fake numbers, lorem ipsum, placeholder logos.
- Thin font weights (100–300).

---

## 5. The 5-point visual review rubric

After `npx hyperframes snapshot --review`, open each contact sheet with `read_file`:
`review-beats.jpg`, every `review-seam-NN.jpg`, and `review-phone.jpg`.
Score each scene 1–5 on:

| # | Criterion | 5 looks like | Common failures |
|---|---|---|---|
| 1 | **Alignment & safe zones** | Clean grid, text inside title-safe, 9:16 UI zones clear | Text touching edges, captions under Shorts buttons |
| 2 | **Contrast** | Focal element strongest in grayscale; text ≥ 4.5:1 | Grey on grey, text over busy footage without scrim |
| 3 | **Overlap & focal clarity** | One clear focal point per beat | Two things competing, elements colliding mid-transition |
| 4 | **Pacing & captions** | Readable at phone width, held long enough, on the word | Text gone before readable, paragraph captions over UI |
| 5 | **Human polish** | Feels edited by a person: varied motion, texture, intent | Webpage look, slop-list items, identical animations |

**Gate:** every scene must score ≥ 4 on all five before you call it done. Fix anything at 3
or below, re-snapshot that range (`--range START,END` or `--composition <id>`), and look again.
Report the scores to the user in one short table.

---

## 6. Seams (cuts) check

In each `review-seam-NN.jpg` (frames at −0.2 … +0.2 s around a cut):
- No half-visible element popping in the frame before the cut.
- No flash of empty background.
- Eye-trace: the focal point after the cut is near where it was before.
- Exits complete (or nearly) before the cut frame.
