# Tube Rise Antigravity Kit

**An AI senior video editor for Google Antigravity + HyperFrames.**
Built by **Tube Rise ([@TubeRise-001](https://github.com/TubeRise-001))**.

This kit turns Antigravity into a calm, experienced video editor and creative director.
It edits **your** video, in **your** style — 16:9 YouTube tutorials, explainers,
documentaries, talking-head videos and 9:16 Shorts/Reels.

There is no fixed color theme, no fixed crop, no rigid template. The kit learns your
brand once, remembers it, and adapts to every new video — while blocking the
"AI slop" look (purple gradients, glass cards everywhere, robotic fade-ups, fake UI).

---

## What it does

- **Remembers you.** Your colors, fonts, motion feel and audio taste are saved once in
  `~/.tuberise-editor/`. New chat, new video — no repeat setup.
- **Never misspells your words.** It takes timing from your audio and spelling from your
  written script. Hinglish, brand names and tech terms stay exactly as you wrote them.
- **Your on-screen language.** Narrate in Hinglish (or any language) and choose clean English,
  your spoken language, or a custom mix for titles and labels.
- **Edits like an editor, not a slide maker.** For every line it asks what the viewer needs to
  *see* — real recordings, verified logos, animated diagrams, kinetic type, quiet moments —
  instead of wrapping every beat in the same text box.
- **Never fakes anything.** No invented screenshots, logos or numbers. It gives you a
  checklist of what it needs and waits.
- **Shows you live.** A localhost preview opens before the first scene is built, so you can
  watch and say "fix the title at 0:42".
- **Edits in parts.** Long videos are built part by part, with your review between parts.
- **Syncs sound in code.** Soft, copyright-free SFX land on the exact frame, never by eye.
- **Checks its own work.** An anti-slop linter, HyperFrames checks, and a visual review of
  contact sheets before anything is called "done".
- **Asks before heavy renders.** You choose 1080p or true 4K (`--resolution landscape-4k` / `portrait-4k`).

---

## Requirements

| Tool | Version | Why |
|---|---|---|
| [Google Antigravity](https://antigravity.google) | latest | The agent that runs this kit |
| [Node.js](https://nodejs.org) | **22.19 or newer** | Runs HyperFrames and the kit's scripts |
| FFmpeg + FFprobe | **5.0 or newer** | Video and audio processing |
| Git | any recent | Installing the kit |
| HyperFrames | **0.10.12 or newer** | Runs through `npx hyperframes` (no global install) |

You do **not** need Python for this kit.

---

## Install

### Option A — One command (recommended)

```bash
agy plugin install https://github.com/TubeRise-001/tuberise-antigravity-kit
```

This installs the whole kit (skills, rules, scripts, references) as an Antigravity plugin.

### Option B — Skills only, with `npx skills`

```bash
npx skills add TubeRise-001/tuberise-antigravity-kit
```

On first run, the setup skill clones the full kit to `~/.tuberise-editor/kit/` so the
scripts and reference manuals are available too.

### Option C — Manual

```bash
git clone https://github.com/TubeRise-001/tuberise-antigravity-kit.git
```

Open the cloned folder (or a workspace that contains it) in Antigravity.

---

## First-time setup on your computer

The setup skill checks everything for you, but here is what it installs if something is missing.

### macOS (Terminal, zsh)

```bash
brew install node ffmpeg git
```

```bash
npx hyperframes browser ensure
```

```bash
npx skills add heygen-com/hyperframes
```

### Windows (PowerShell)

```powershell
winget install OpenJS.NodeJS.LTS
```

```powershell
winget install Gyan.FFmpeg
```

```powershell
winget install Git.Git
```

Close and reopen PowerShell, then:

```powershell
npx hyperframes browser ensure
```

```powershell
npx skills add heygen-com/hyperframes
```

> **Windows tip:** Antigravity's terminal uses Windows PowerShell 5.1. It does not support `&&`.
> Run commands one by one. This kit has no `.sh` scripts — every helper is a Node.js `.mjs` file,
> so it works the same on Windows, macOS and Linux.

> **macOS tip — "exit code 127":** Antigravity's terminal can start without Homebrew's folders
> on its `PATH`, so `node` or `npx` look missing. `env-check.mjs` detects this and prints the
> exact fix. If even `node` is not found, run it as `/opt/homebrew/bin/node scripts/env-check.mjs`
> (or `/usr/local/bin/node …`).

### Check everything

From the kit folder:

```bash
node scripts/env-check.mjs
```

```bash
npx hyperframes doctor --json
```

---

## Starter prompts

Copy any of these into Antigravity:

**First time**
> Set up the Tube Rise editing kit on my computer and create my brand profile.

**New video**
> Let's edit a new video. Here is my voiceover audio: `voice.mp3` and my exact script: `script.txt`.
> It's a 16:9 tech tutorial, about 6 minutes.

**Shorts**
> Make a 9:16 Short from `clip.mp4`. Use my saved brand style. Script is in `short-script.txt`.

**Fixes**
> At 0:42 the title comes in too early and at 1:10 the caption covers the screen recording. Fix both.

**Teach it**
> Remember this for all my future videos: never put captions over code on screen.

**Save a style you love**
> I love this lower-third. Save this style.

---

## How it works

```
Load memory → Check tools → Ask for audio + exact script → Your visual ideas?
→ Complexity check (one pass or parts) → Scene plan + asset checklist
→ Init project → Live preview link → Transcribe + align spelling
→ Build scenes → Sync SFX/BGM → QA gate (slop-check, lint, check, snapshot review)
→ You review → Fixes → Render (only when you say)
→ Save lessons
```

### The four skills

| Skill | Job |
|---|---|
| `tuberise-setup` | Detects your OS, checks Node/FFmpeg/HyperFrames, runs a 3-round brand onboarding |
| `tuberise-director` | Creative director: brief, script + audio, scene plan, asset checklist, image rules |
| `tuberise-edit` | Builds in HyperFrames, live preview, SFX sync, QA gate, safe render |
| `tuberise-fix-learn` | Applies timestamped fixes, keeps memory clean, saves patterns you love |

### The helper scripts (Node.js, zero dependencies)

| Script | What it does |
|---|---|
| `scripts/env-check.mjs` | Checks OS, Node, FFmpeg, FFprobe, npx, HyperFrames; repairs a short `PATH`; prints JSON with fix hints |
| `scripts/slop-check.mjs` | Scans scenes for AI-slop patterns, slide-deck repetition and non-deterministic code; prints `file:line` |
| `scripts/align-script.mjs` | Merges transcript timing with your script's exact spelling |
| `scripts/sfx-sync.mjs` | Writes SFX/BGM clips into `index.html` from a cue list, frame-accurate |

Run any script with `--help` to see its options.

### Reference scenes

`examples/` has five small, lint-clean HyperFrames scenes — kinetic type, an animated SVG
diagram, a split compare, a screen-recording focus with clamped zoom, and a quiet beat. They
are **pattern inspiration**: the agent studies the craft and adapts it to your brand and
script; it never copies them as-is. See [`examples/README.md`](examples/README.md).

### Your memory (outside the kit, never uploaded)

```
~/.tuberise-editor/
├── brand-profile.md     your style
├── learned-rules.md     up to 35 one-line lessons
└── my-patterns/         snippets you said "save this style" about
```

Each video also gets `boards/project-memory.md` inside its own project folder.

---

## Privacy and safety

- The kit never asks for or stores API keys. If a tool needs one, keep it in a `.env` file
  that is not committed.
- Your brand profile and lessons stay on your computer.
- Audio is copyright-free only: your own files, CC0, or generated in code.
- Heavy renders always ask first and use `--workers 1` to protect your RAM and disk.

---

## Credits

Made by **Tube Rise** — [@TubeRise-001](https://github.com/TubeRise-001).
Built on [HyperFrames](https://github.com/heygen-com/hyperframes) and
[Google Antigravity](https://antigravity.google).

## License

[CC BY-NC-SA 4.0](LICENSE) — Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International.

- ✅ Use it, share it, and adapt it for your own videos.
- ✅ Credit **Tube Rise (@TubeRise-001)** with a link to this repo.
- ✅ Share your changes under the same license.
- ❌ Do not sell this kit or use it in a commercial product or paid service.

Videos you make with the kit are yours.

> Note: CC BY-NC-SA is a content license, not an OSI "open source" software license.
> It was chosen on purpose to keep this kit free and non-commercial.
