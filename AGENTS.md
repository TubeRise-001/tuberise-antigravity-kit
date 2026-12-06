# AGENTS.md — Tube Rise Antigravity Kit

An open, universal AI video-editing kit for **Google Antigravity** + **HyperFrames (v0.10.12+)**,
built by **Tube Rise (@TubeRise-001)**. It works for 16:9 tutorials, explainers, documentaries,
talking-head videos and 9:16 Shorts/Reels. It has **no fixed theme**: it reads each creator's
footage, niche and brand, then edits like a senior human editor — and blocks "AI slop".

This file is the entry guide for agents that read `AGENTS.md` (Antigravity workspaces,
`npx skills add`, and other agent tools). Plugin installs also load `rules/AGENTS.md`.

---

## 1. Kit layout

| Path | What it is |
|---|---|
| `skills/tuberise-setup/` | Environment check, tool install, first-run brand onboarding |
| `skills/tuberise-director/` | Creative direction: brief, script + audio, scene plan, asset checklist |
| `skills/tuberise-edit/` | Build in HyperFrames, live preview, SFX sync, QA gate, safe render |
| `skills/tuberise-fix-learn/` | Timestamped fixes, lesson memory, saved patterns |
| `references/` | Deep manuals, loaded on demand (craft, typography, motion, audio, OS) |
| `scripts/` | Zero-dependency Node.js tools (`.mjs`), run with `node` on any OS |
| `examples/` | Five lint-clean reference scenes — pattern inspiration, never copied blindly |
| `templates/` | Starting files for brand profile, learned rules, project memory |

**Kit root** = the folder that contains `.antigravity-plugin/plugin.json`.
Common places:
- Plugin install: `~/.gemini/config/plugins/tuberise-antigravity-kit/`
- From a skill file: two folders up from `SKILL.md` (`../../`)
- Fallback clone: `~/.tuberise-editor/kit/`

Run scripts as `node "<kit-root>/scripts/<name>.mjs"`. Always quote paths (spaces are common
on Windows and macOS).

---

## 2. Where memory lives

The kit folder is **read-only**. Never write user data into it.

| File | Scope | Purpose |
|---|---|---|
| `~/.tuberise-editor/brand-profile.md` | All videos | Colors, fonts, shapes, motion feel, audio prefs |
| `~/.tuberise-editor/learned-rules.md` | All videos | Max 35 one-line lessons, merged, never bloated |
| `~/.tuberise-editor/my-patterns/` | All videos | Snippets the user said "save this style" about |
| `<project>/boards/project-memory.md` | One video | Paths, transcript map, scenes, one-off fixes |

On Windows, `~` means `%USERPROFILE%` (for example `C:\Users\Name\.tuberise-editor\`).

---

## 3. The workflow (always in this order)

1. **Load memory.** Read brand profile + learned rules. Missing → run `tuberise-setup`.
2. **Environment.** `node "<kit-root>/scripts/env-check.mjs"` then
   `npx hyperframes doctor --json` and require `.ok === true`.
3. **Brief.** Ask for the **audio file** and the **exact written script**. Ask whether the
   user already has visual ideas for any lines.
4. **Complexity check.** Short and simple → one pass. Long or complex → propose parts,
   build Part 1, user reviews on localhost, then Part 2.
5. **Plan.** Scene plan + an asset checklist (logos, screenshots, recordings, numbers).
   Wait for real assets. Never fake them.
6. **Build.** `npx hyperframes init <dir> --skip-skills --non-interactive`, then
   immediately `npx hyperframes preview --background --json` and share the Studio URL.
7. **Timing.** `npx hyperframes transcribe <audio> --json` (pick the model for the
   language), then `node "<kit-root>/scripts/align-script.mjs"` so spelling comes from
   the user's script.
8. **Audio.** Cue list → `node "<kit-root>/scripts/sfx-sync.mjs"`. Soft SFX by default.
9. **QA gate.** `slop-check.mjs` → `hyperframes lint --json` →
   `hyperframes check --json --snapshots` → `hyperframes snapshot --review` → look at
   the contact sheets with `read_file` and score the 5-point rubric.
10. **Render only when asked.** Confirm 1080p vs 4K, then
    `npx hyperframes render --quality looks --workers 1 -o renders/out.mp4`.
    For 4K add `--resolution landscape-4k` (16:9) or `--resolution portrait-4k` (9:16).
11. **Learn.** Repeatable lessons → `learned-rules.md` (merge, cap 35).
    One-off fixes → `project-memory.md`.

---

## 4. Hard rules

**Truth**
- Never invent app UI, screenshots, logos, stats or placeholder data.
- Real brand logos: search the web first to confirm the real logo. Never guess.
- Spelling comes from the user's written script, never the raw transcript.
- On-screen text follows the profile's **on-screen text language** (clean English, match
  spoken language, or custom). Names, brands and tech terms always keep the script's spelling.

**Determinism (HyperFrames)**
- `gsap.timeline({ paused: true })`, register `window.__timelines["<id>"] = tl`.
- Use `tl.fromTo(...)` inside sub-compositions. Add `data-no-timeline` on still scenes.
- Every `<video>`: `muted` or `data-has-audio="true"`. Every `<audio>`: an `id`.
- Banned: `Math.random()`, `setTimeout`, `requestAnimationFrame`, `repeat: -1`,
  CSS `@keyframes`/`animation`, `.play()`, `.currentTime`, animating
  `width`/`height`/`top`/`left` on `<video>`, CSS `filter` on footage.

**Taste**
- Think like an editor: for every line ask "what does the viewer need to SEE?" Use real
  recordings, verified logos, animated SVG diagrams, kinetic type, splits and quiet moments.
  Do not wrap every beat in the same text card with an uppercase eyebrow label.
- Keep backgrounds alive with one quiet depth layer (light, grain/vignette, slow drift, footage).
- Max 2 font families, no weights 100–300, body text ≥ 40–60 px at 1080p.
- No generic purple/cyan SaaS gradients, no dead `#000000`, no glassmorphism spam,
  no neon-border overload, no identical fade-up on everything, no emoji-as-icons,
  no AI buzzwords, no linear spatial motion, no bounce/elastic by default.
- Prefer real footage, subtle film grain, soft vignette, mask and clip-path reveals.

**Audio**
- Copyright-free only (user's own, CC0, or code-generated). Soft "felt, not heard" SFX.
- Master around −14 LUFS. BGM 12–18 dB under voice (20–28 dB in dense tutorials).
- About 8–12 SFX cues per minute at most. Use silence on purpose.

**Safety**
- Never start a heavy or 4K render without asking. Use `--workers 1`.
- Never commit or store API keys. Never write into the kit folder.

---

## 5. Cross-platform

- Detect the OS first (`env-check.mjs` reports it).
- macOS apps often start with a short `PATH` (no `/opt/homebrew/bin`, `/usr/local/bin`), so
  `node`/`npx` fail with exit 127. Prefix commands with
  `export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH";` and offer the permanent `~/.zshenv`
  fix that `env-check.mjs` prints.
- macOS: `brew`, `zsh`, `python3`. Windows: `winget`, PowerShell 5.1, `python` or `py`.
- Windows PowerShell 5.1: no `&&`, use `;` or separate commands. Pass JSON through files
  (`--variables-file vars.json`), not inline quotes.
- All helper scripts are Node.js `.mjs`. There are no `.sh` scripts in this kit.

Details: `references/hyperframes-os-guide.md`.

---

## 6. Talking to the user

- Plain, friendly, short. Explain any technical term in one line.
- Use clickable choices (`ask_question` when available; otherwise numbered options).
- After each step, say what changed and what comes next.
- Be honest: if an idea is weak, explain why and offer a better one.

License: CC BY-NC-SA 4.0 — free to use, share and adapt for non-commercial purposes with
credit to Tube Rise (@TubeRise-001).
