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

## 2. Editor POV — beat the slide-deck default

The most common AI-edit failure is not a bad color. It is **every beat becoming the same
rounded rectangle with a small ALL-CAPS label on top and a few words inside**. Each frame
looks tidy; the video feels like an HTML slide deck, not an edit.

**Reference scenes:** `examples/` in the kit root holds five lint-clean scenes (kinetic type,
animated SVG diagram, split compare, screen focus with clamped zoom, quiet beat). They are
pattern inspiration only: study the craft, never copy blindly — always adapt to the user's
brand and script.

### Think like the editor in the room
For every line, ask: **"What does the viewer genuinely need to SEE right now to understand
or feel this?"** Then choose from the full visual vocabulary:

| The line is… | Strong visual choices |
|---|---|
| About a real tool, app or product | Its screen recording or screenshot, big and zoomed to the action; its verified logo in context |
| Explaining how something works | Animated SVG diagram that builds; flow with nodes that connect; a visual metaphor drawn for this idea |
| A number or scale | The number huge, with a counter, bar, meter or gauge that fills to the real value |
| A comparison | Split screen or diagonal: real visuals on both sides, one difference highlighted |
| The key claim or punchline | Full-bleed kinetic typography on the frame (no box), or a hard cut to silence |
| Emotional, reflective | A quiet moment: one image or footage held, slow drift, no graphics |
| The speaker's view | The speaker's own footage; at most one word or underline |

A text card is right when the content *is* a card: a definition, a quote with its source,
a checklist item. It is wrong as the default wrapper.

### Signs you are drifting into a slide deck
- Three or more beats in a row with the same container, label and layout.
- Small uppercase "eyebrow" labels (`AGENT`, `STEP 1`, `ONE SIDE`) above most titles.
- No `<video>`, `<img>` or drawn SVG anywhere in a stretch of scenes.
- On-screen words are the narration repeated in a box.
- The background is one flat color that never changes.

None of these is a hard rule — a talking-head video and a data explainer need very different
balances. Use them as a mirror: when you see the pattern, ask the one question again.
`slop-check.mjs` raises `eyebrow-label-spam` and `text-box-scenes` **warnings** for the same reason.

### Keep backgrounds alive (deterministic)
One subtle depth layer per scene, in the brand palette:
- **Light:** a soft radial or linear gradient within one hue family, slightly off-center.
- **Texture:** SVG `feTurbulence` grain (fixed seed, opacity 0.04–0.10) plus an elliptical vignette.
- **Camera drift:** a slow scale or position change on the background plate across the whole
  scene, `sine.inOut`, 1.00 → 1.03–1.06. It must be a timeline tween, never a CSS animation.
- **Real footage or a blurred, darkened screen recording** behind the focal element.
The focal element must still win the grayscale value check.

---

## 3. Role-based durations and eases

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

## 4. Texture and depth (favored)

- **Film grain:** deterministic SVG `<feTurbulence>` with a fixed `seed`; animate only the
  `seed` attribute in fixed steps on the timeline (or keep it static). Opacity 0.04–0.10.
- **Vignette:** CSS radial/elliptical gradient overlay (`radial-gradient(ellipse at center,
  transparent 55%, rgba(<tinted near-black>, 0.45) 100%)`) on graphics layers. For footage,
  use `media-treatment`.
- **Reveals:** `clip-path: inset(...)` or SVG masks animated on the timeline.
- **Real footage first:** a real screen recording or camera shot beats any generated background.
- **Light:** one soft directional light gradient in the brand hue is enough.

---

## 5. The AI-slop ban list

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

### Layout
- **Slide-deck defaulting:** every beat in the same bordered text card (see section 2).
- **Eyebrow-label spam:** a small uppercase label above most titles.
- Dead flat static backgrounds with no depth at all.

### Content
- **Emoji as icons** (🚀✨🔥💡 lists). Use real logos (verified), simple line icons, or nothing.
- **Robotic buzzwords** on screen: "unlock", "unleash", "supercharge", "revolutionize",
  "game-changer", "seamless", "cutting-edge", "next-level", "elevate", "harness the power",
  "in today's fast-paced world", "dive in", "delve".
- Fake UI, fake dashboards, fake numbers, lorem ipsum, placeholder logos.
- Thin font weights (100–300).

---

## 6. The 5-point visual review rubric

After `npx hyperframes snapshot --review`, open each contact sheet with `read_file`:
`review-beats.jpg`, every `review-seam-NN.jpg`, and `review-phone.jpg`.
Score each scene 1–5 on:

| # | Criterion | 5 looks like | Common failures |
|---|---|---|---|
| 1 | **Alignment & safe zones** | Clean grid, text inside title-safe, 9:16 UI zones clear | Text touching edges, captions under Shorts buttons |
| 2 | **Contrast** | Focal element strongest in grayscale; text ≥ 4.5:1 | Grey on grey, text over busy footage without scrim |
| 3 | **Overlap & focal clarity** | One clear focal point per beat | Two things competing, elements colliding mid-transition |
| 4 | **Pacing & captions** | Readable at phone width, held long enough, on the word | Text gone before readable, paragraph captions over UI |
| 5 | **Human polish** | Feels edited by a person: the visual fits the line, varied modes, texture, intent | Slide-deck look (same card every beat), eyebrow labels everywhere, flat dead background, identical animations |

**Gate:** every scene must score ≥ 4 on all five before you call it done. Fix anything at 3
or below, re-snapshot that range (`--range START,END` or `--composition <id>`), and look again.
Report the scores to the user in one short table.

---

When you look at `review-beats.jpg`, also look at the sheet as a whole: if most thumbnails
share the same box-and-label shape, the edit is a slide deck — score human polish ≤ 3 and
re-plan those beats with the section 2 question.

---

## 7. Seams (cuts) check

In each `review-seam-NN.jpg` (frames at −0.2 … +0.2 s around a cut):
- No half-visible element popping in the frame before the cut.
- No flash of empty background.
- Eye-trace: the focal point after the cut is near where it was before.
- Exits complete (or nearly) before the cut frame.
