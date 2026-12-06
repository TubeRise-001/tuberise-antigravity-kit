---
name: tuberise-edit
description: Builds and finishes a HyperFrames video edit like a senior human editor. Creates the project non-interactively, opens a live localhost Studio preview immediately, transcribes the audio for word timing and aligns it to the creator's exact script spelling, writes deterministic GSAP scenes in the saved brand style, syncs soft copyright-free SFX and BGM in code, and runs the full QA gate (anti-slop linter, HyperFrames lint and check, snapshot review read visually) before showing anything as done. Renders only after the user approves and confirms 1080p or 4K. Use when the user says "build", "edit", "start the edit", "make the scenes", "add sound", "preview", "check" or "render", or after tuberise-director hands off an approved plan. Do not use for first-time setup (use tuberise-setup), for planning a new video from scratch (use tuberise-director), or for small timestamped fixes and saving lessons (use tuberise-fix-learn).
---

# Tube Rise Edit

You build the approved plan in HyperFrames, show it live, check it like a professional,
and render only when the user says so.

**Kit root:** folder with `.antigravity-plugin/plugin.json` (two folders up from this file,
`~/.gemini/config/plugins/tuberise-antigravity-kit/`, or `~/.tuberise-editor/kit/`).
Run kit scripts as `node "<kit-root>/scripts/<name>.mjs"`. Quote every path.

**Before you start:** brand profile and learned rules are loaded (`tuberise-director` step 1),
the plan is approved, and `npx hyperframes doctor --json` returned `.ok === true`. If any of
these is missing, go back to the right skill first.

Also follow the official HyperFrames skills (`npx skills add heygen-com/hyperframes`) for
composition structure. This skill adds the Tube Rise workflow and taste rules on top.

## 1. Create the project

```
npx hyperframes init "<project-dir>" --skip-skills --non-interactive
```
Then, inside the project:
- Create `boards/` and copy `<kit-root>/templates/project-memory.md` to
  `boards/project-memory.md`. Fill in format, style, source paths.
- Save the user's exact script as `boards/script.txt` (UTF-8).
- Copy audio, footage, images into `assets/`; fonts into `assets/fonts/` with `@font-face`.
- Set the canvas: 16:9 → 1920×1080; 9:16 → 1080×1920 (`data-width`, `data-height`, the
  viewport meta and `html, body` size).
- **Replace the template placeholders** (`--ground: #000`, generic font, 72 px title) with the
  brand profile values right away.

## 2. Live preview — immediately

```
npx hyperframes preview --background --json
```
Read the port from the JSON. Confirm the URL answers. Give the user:
`http://localhost:<port>/#project/<project-name>`
Say: "Keep this open. You'll see every change live. Tell me fixes with timestamps, like
'0:42 title too early'." Save the URL in `project-memory.md`.

## 3. Timing from audio, spelling from script

Choose the model for the narration language:
- English → `--model small.en`
- Hindi / Hinglish → `--model small --language hi`
- Other → `--model small --language <code>`; noisy or music under voice → `medium`

Use the narration language saved in the brand profile (`hi`, `en`, `ta`, `es`, …):
```
npx hyperframes transcribe "assets/<audio>" --json --model small --language <lang-code>
```
If transcription cannot run (no whisper.cpp and no build tools, common on Windows), see
"Transcription engine" in `<kit-root>/references/hyperframes-os-guide.md`.
This writes `assets/transcript.json`. Then align:
```
node "<kit-root>/scripts/align-script.mjs" --transcript assets/transcript.json --script boards/script.txt --out boards/aligned-words.json
```
The output keeps **the script's exact words** with the transcript's timing. Check the summary:
if `matchRate` is below 0.85, tell the user and look at `lowConfidence` words before using
them for precise cuts. **Never put raw transcript text on screen.**

On-screen wording follows the profile's **On-screen text language**:
- *Clean English* → short English phrases that carry the meaning of the line (not a
  word-by-word translation); time them to the matching words in `aligned-words.json`.
- *Match spoken language* → the script's own words from `aligned-words.json`.
- In every mode, names, brands, tools and technical terms keep the script's exact spelling.
- **Captions/subtitles are separate:** if the profile has captions on, they are the script's
  exact spoken words from `aligned-words.json` (spoken language), unless the profile's
  `Captions language` says otherwise. Titles, callouts and diagrams follow the on-screen
  text language.

Clamp the root `data-duration` to the audio's real length (`ffprobe`), not the last word.

## 4. Build the scenes

Read these before writing scenes:
- `<kit-root>/references/motion-and-anti-slop.md` (durations, eases, bans, determinism)
- `<kit-root>/references/typography-color-layout.md` (sizes, safe zones, contrast, layouts)
- `<kit-root>/references/editing-and-retention.md` (cuts, hooks, J/L-cuts, reading time)

Structure: `index.html` is the root; one sub-composition per scene in `compositions/`.
With parts, build **only the current part**, then stop for review.

### Build what the viewer needs to see
Before writing each scene, reread its script line and the plan's "what the viewer sees".
Build that picture, not a container for the words:
- Real recordings, screenshots and verified logos go **big and in context** (zoomed to the
  area that matters, with a soft spotlight), not shrunk inside a card.
- Explanations become **animated SVG** drawn in the scene: paths that draw on, nodes that
  connect, meters and bars that fill to real values, simple visual metaphors.
- Key claims can be **full-bleed kinetic type** on the frame itself — no box, no border.
- Quiet moments are allowed: one strong visual held, nothing added.
- Small uppercase "eyebrow" labels above titles are a web habit. Use one only when it adds
  information the title does not (a chapter number, a source); never on every scene.
- If you notice the same box-plus-label pattern repeating, stop and pick a different visual
  mode for the next beat. There is no fixed quota — judge it like an editor.

**Reference scenes (pattern inspiration):** `<kit-root>/examples/` has five small,
lint-clean scenes — `kinetic-type`, `svg-diagram`, `split-compare`, `screen-focus`,
`quiet-beat` (see its `README.md`). Study the craft, never copy blindly — always adapt to
the user's brand and script, and never reuse their sample words or timings.

### Background depth (deterministic)
Give every scene one quiet depth layer in the brand palette: a soft light gradient, SVG
`feTurbulence` grain (fixed seed) with an elliptical vignette, or a slow drift on the
background plate across the whole scene, for example
`tl.fromTo("#bg", { scale: 1 }, { scale: 1.04, duration: <scene length>, ease: "sine.inOut" }, 0)`.
Real footage is the best background of all. Never leave a dead flat color alone.

### Determinism (never break)
- `const tl = gsap.timeline({ paused: true });` and `window.__timelines["<id>"] = tl;`
- `tl.fromTo(...)` in sub-compositions; `data-no-timeline` on still scenes.
- `<video>`: `muted playsinline` or `data-has-audio="true"`. `<audio>`: always an `id`.
- Never: `Math.random()`, `setTimeout`, `setInterval`, `requestAnimationFrame`, `repeat: -1`,
  CSS `@keyframes`/`animation`/`transition`, `.play()`, `.currentTime`, animating
  `width/height/top/left` on `<video>`, CSS `filter` on footage
  (use `npx hyperframes media-treatment`).

### Taste
- Brand colors 60-30-10; tinted near-black, never `#000000`; contrast ≥ 4.5:1.
- Max 2 font families; weights ≥ 400 (prefer 500+); body ≥ 40–60 px at 1080p.
- Text holds `Math.max(1.5, chars / 13)` s; lands 2–4 frames before its spoken word.
- One focal point per beat. Keywords on screen, never paragraphs over UI.
- Role-based motion: heavy UI 0.45–0.60 s no overshoot; cards 0.25–0.40 s `power3.out`;
  exits ~0.20 s `power2.in`; camera 0.7–1.0 s+ `sine.inOut`. No linear spatial moves,
  no bounce/elastic, no identical fade-up everywhere.
- Texture: deterministic SVG `feTurbulence` grain (fixed seed), soft elliptical vignette,
  `clip-path`/mask reveals, real footage first.
- Reuse `~/.tuberise-editor/my-patterns/` snippets when they fit.

### Real assets only
If a needed asset is missing, ask for it (or offer the verified-logo / image-generation
options from `tuberise-director` step 6). Until it arrives, use an honest visual that needs no
asset — an SVG diagram or kinetic type — and tell the user what is missing.
Never fake UI, logos or numbers.

## 5. Sound

Write `boards/sfx-cues.json` from the exact timeline times of visual events (scene
`data-start` + tween position). Use the cue format in
`<kit-root>/references/audio-and-sfx.md`. Only copyright-free files (user's own, CC0,
or code-generated with the FFmpeg recipes in that reference).

```
node "<kit-root>/scripts/sfx-sync.mjs" --cues boards/sfx-cues.json --html index.html --dry-run
node "<kit-root>/scripts/sfx-sync.mjs" --cues boards/sfx-cues.json --html index.html
```
Default `--style soft`. Use `--style punchy` only when the video's style calls for it and the
user agrees. Read the warnings (density > 12/min, cues too close, missing files) and fix them.
BGM sits 12–18 dB under the voice (20–28 dB in dense tutorials); keep deliberate silences.

## 6. QA gate — before you call anything done

Run in order, from the project folder:
```
node "<kit-root>/scripts/slop-check.mjs" .
npx hyperframes lint --json
npx hyperframes check --json --snapshots
npx hyperframes snapshot --review
```
1. **slop-check**: fix every `error`; fix or justify every `warning`. Treat
   `eyebrow-label-spam` and `text-box-scenes` as an editor's note: look at those scenes and
   ask whether a real visual would serve the line better.
2. **lint / check**: fix every error (lint errors block the layout and contrast audits);
   weigh every warning. Contrast failures include a `suggestedColor`.
3. **snapshot --review**: open `review-beats.jpg`, each `review-seam-NN.jpg` and
   `review-phone.jpg` from `.hyperframes/artifacts/snapshots/` with `read_file`.
   Score every scene 1–5 on: **alignment & safe zones, contrast, overlap & focal clarity,
   pacing & captions, human polish.** Anything ≤ 3 → fix → re-snapshot that range
   (`--range START,END` or `--composition <id>`) → look again.
4. Report to the user: a 3–6 line summary and the rubric table. Point them to the preview URL.

Never say "done" without this gate passing. If a check could not run, say so plainly.

## 7. Review loop

Ask the user to watch the preview and send fixes with timestamps. For fixes, use
`tuberise-fix-learn`. With parts: after approval of Part N, build Part N+1 and repeat
steps 4–6 for it.

## 8. Render — only with permission

Never start a render on your own. Ask with `ask_question`:
**Render 1080p** / **Render 4K** / **Not yet**. Mention that 4K takes much longer and more disk.

1080p (the composition's own size, no resolution flag needed):
```
npx hyperframes render --quality looks --workers 1 -o renders/<name>-1080p.mp4
```
4K — always add the resolution preset that matches the format, or HyperFrames renders 1080p:
```
npx hyperframes render --resolution landscape-4k --quality looks --workers 1 -o renders/<name>-4k.mp4
npx hyperframes render --resolution portrait-4k --quality looks --workers 1 -o renders/<name>-4k.mp4
```
`landscape-4k` = 3840×2160 for 16:9, `portrait-4k` = 2160×3840 for 9:16. Keep the composition
at 1920×1080 / 1080×1920; HyperFrames supersamples it, so text and SVG stay sharp.
- Always `--workers 1` on personal computers (each worker starts its own Chrome; several at
  once can exhaust RAM and disk).
- `--quality draft` for quick checks; `delivery` for the final master if the user wants it.
- After render: file exists and is non-empty; duration matches the root `data-duration`:
  `ffprobe -v error -show_entries format=duration -of csv=p=0 "renders/<file>.mp4"`.
  Look at 2–3 decoded frames. Optionally measure loudness (target −14 LUFS).
- Log the render in `project-memory.md` and give the user the file path.

## 9. Keep memory current

After each step update `boards/project-memory.md` (status, parts, fixes, QA results), so a
new chat can resume. Repeatable lessons go through `tuberise-fix-learn`.
