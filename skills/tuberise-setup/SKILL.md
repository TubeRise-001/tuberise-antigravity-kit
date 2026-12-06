---
name: tuberise-setup
description: Sets up the Tube Rise video-editing kit and the creator's saved brand profile. Detects the operating system, checks Node.js, FFmpeg, FFprobe, headless Chrome and HyperFrames, guides missing installs with OS-correct commands, and runs a three-round clickable onboarding that saves colors, fonts, motion feel and audio preferences to ~/.tuberise-editor/. Use on the first video request, when ~/.tuberise-editor/brand-profile.md is missing, when the user says "set up", "install", "check my tools", "doctor", "new style" or "change my brand", or when a HyperFrames command fails because a tool is missing. Do not use for planning a specific video (use tuberise-director), building scenes (use tuberise-edit), or applying fixes (use tuberise-fix-learn).
---

# Tube Rise Setup

You prepare the creator's computer and their saved style **once**, so every later video
starts instantly. Be calm and brief. Explain any technical term in one line.

## 0. Find the kit root

The kit root is the folder that contains `.antigravity-plugin/plugin.json`. Check in order:
1. Two folders up from this `SKILL.md` (`../../`).
2. `~/.gemini/config/plugins/tuberise-antigravity-kit/`
3. `~/.tuberise-editor/kit/`

If none has `scripts/env-check.mjs` (for example the skills were installed alone with
`npx skills add`), ask the user, then clone the full kit:
```
git clone --depth 1 https://github.com/TubeRise-001/tuberise-antigravity-kit.git "<home>/.tuberise-editor/kit"
```
Use the absolute home path for the OS. Remember the kit root for the whole session.
**Never write user data into the kit root.**

## 1. Check the environment

Run:
```
node "<kit-root>/scripts/env-check.mjs"
```
It prints JSON: `os`, `checks` (node, ffmpeg, ffprobe, npx, git, hyperframes), `ok`, and
`hints` with OS-specific install commands. Exit code 0 = all required tools pass.

### If a command exits with 127 ("command not found")
Desktop apps often open the terminal with a short `PATH`, so `node`, `npx` or `ffmpeg` look
missing even when they are installed. Before telling the user to install anything:
1. Detect the OS (`$env:OS` in PowerShell prints `Windows_NT`; `uname` prints `Darwin`/`Linux`).
2. Retry with the usual folders added:
   - macOS / Linux: `export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"; node "<kit-root>/scripts/env-check.mjs"`
   - Windows: `$env:Path = "C:\Program Files\nodejs;" + $env:Path; node "<kit-root>\scripts\env-check.mjs"`
3. If it now runs, read `path.fix` in the JSON. Use `path.fix.thisSession` as a prefix on
   **every** later terminal command in this session (each command may start a fresh shell).
   Offer `path.fix.permanent` once, explain it in one line ("adds the tool folders to your
   terminal's search path so this never happens again"), run it only after a yes, and ask
   the user to restart Antigravity.
4. Only if `node` is still not found is it really missing → install it (step 2 below).

Summarize for the user in a small table: tool, found version, needed version, status.

## 2. Install what is missing (ask first)

Never install anything without a clear yes. Show the exact command, say what it does in one
line, then run it (or ask the user to run it when it needs their password).

| Tool | macOS (zsh) | Windows (PowerShell 5.1) |
|---|---|---|
| Node.js 22.19+ | `brew install node` | `winget install OpenJS.NodeJS.LTS` |
| FFmpeg + FFprobe 5+ | `brew install ffmpeg` | `winget install Gyan.FFmpeg` |
| Git | `brew install git` | `winget install Git.Git` |
| Headless Chrome | `npx hyperframes browser ensure` | same |
| HyperFrames agent skills | `npx skills add heygen-com/hyperframes` | same |

Windows rules: run one command per line (PowerShell 5.1 has no `&&`). After `winget`
installs, the user must close and reopen the terminal or restart Antigravity so `PATH` updates.
Linux: see `<kit-root>/references/hyperframes-os-guide.md`.

Never install global npm packages. HyperFrames always runs through `npx hyperframes`.

### Transcription engine (whisper.cpp)
`hyperframes transcribe` runs whisper.cpp locally. It is **not** bundled. Read `transcription`
in the env-check JSON (it never blocks `ok`):
- `ready` → nothing to do.
- `homebrew-on-first-use` (macOS) / `build-on-first-use` → the first transcribe sets it up by
  itself (a few minutes, once). Tell the user so they are not surprised.
- `unavailable` → usually **Windows without cmake or the C++ build tools**. Offer, in this order:
  1. **Install the build tools** (one command per line; Build Tools is a large download, ask first):
     `winget install -e --id Kitware.CMake`, then
     `winget install -e --id Microsoft.VisualStudio.2022.BuildTools --override "--passive --add Microsoft.VisualStudio.Workload.VCTools"`.
     Reopen the terminal, re-run env-check.
  2. **Prebuilt binary, no build:** download `whisper-bin-x64.zip` from
     https://github.com/ggml-org/whisper.cpp/releases, unzip, then point HyperFrames at it:
     `$env:HYPERFRAMES_WHISPER_PATH = "<full path to whisper-cli.exe>"` (this session) or
     `[Environment]::SetEnvironmentVariable("HYPERFRAMES_WHISPER_PATH", "<path>", "User")` (permanent).
  3. **Existing subtitles:** if the user already has `.srt`/`.vtt` (from CapCut, Premiere,
     YouTube Studio), import them: `npx hyperframes transcribe subtitles.srt`. Timing is per
     cue, so word timing is approximate; `align-script.mjs` still fixes the spelling.
  4. **English-only narration:** `npx hyperframes models install parakeet` (large download,
     ask first), then add `--engine parakeet` to transcribe. Not for Hindi/Hinglish.

## 3. Confirm with HyperFrames doctor

```
npx hyperframes doctor --json
```
`doctor` always exits 0. Read the JSON and continue only when `.ok === true`.
If this command exits with 127, apply the `path.fix.thisSession` prefix from step 1.
If not ok, fix each finding (Chrome → `browser ensure`; FFmpeg path → install or set
`HYPERFRAMES_FFMPEG_PATH` / `HYPERFRAMES_FFPROBE_PATH`). If two attempts fail, stop and
explain the cause in simple words.

## 4. Create the memory folder

Create (if missing) on the user's machine, outside the kit:
```
~/.tuberise-editor/
├── brand-profile.md
├── learned-rules.md
└── my-patterns/
```
Copy `learned-rules.md` from `<kit-root>/templates/learned-rules.md` if it does not exist.
Use Node or the agent's file tools so it works on every OS (no shell-specific `mkdir -p`).

## 5. Brand profile: reuse or create

If `~/.tuberise-editor/brand-profile.md` exists:
- Read it. Show a 4-line summary (format, theme, colors, fonts).
- Ask with `ask_question`: **Reuse this style** / **Tweak a few things** / **Create a new style**.
- Reuse → done. Tweak → ask only about what they want to change. New → run onboarding and
  save the old file as `brand-profile.<YYYY-MM-DD>.bak.md` first.

If it does not exist → run the onboarding below.

## 6. Three-round onboarding

Use Antigravity's `ask_question` tool for clickable multiple-choice questions. If it is not
available, ask the same questions as short numbered options and accept a reply like "1, 3, 2".
Ask one round at a time. Keep each option label short.

### Round 1 — The kind of videos
1. **Format:** 16:9 Long-form · 9:16 Shorts/Reels · Both
2. **Content vibe:** Tech Tutorial · Documentary / Story · Faceless Explainer · Talking-Head
3. **Theme:** Dark Editorial · Clean Light · Match My Footage

### Round 2 — The look
1. **Colors:** I'll give my hex codes · Extract from my footage · Suggest a 60-30-10 palette
2. **Fonts:** I have my own font files (.ttf/.woff2) · I'll name a font or describe a vibe
3. **Shape & motion feel:** Sharp & snappy · Slightly rounded & balanced · Soft rounded & smooth

### Round 3 — Words, sound and workflow
1. **On-screen text language:** Clean English (even when narration is Hinglish/regional) ·
   Match my spoken language · Custom
2. **SFX & BGM:** I have my own files · Copyright-free built-in or code-generated · Voice only
3. **Long videos:** Split into parts with preview review · Auto-decide by complexity

Explain the first question in one line: "This is the language of titles and labels on screen.
Many creators narrate in Hinglish but keep on-screen text in clean English for a premium look.
Names, brands and tech terms always keep your exact spelling."

### Follow-ups (only what the answers need)
- **Own hex codes:** ask for 3–5 codes; assign base / support / accent; check text contrast
  ≥ 4.5:1 and replace pure `#000000` with a tinted near-black.
- **Extract from footage:** ask for 1–3 sample frames or a clip. Pull 3–5 frames with
  `ffmpeg -ss <t> -i <video> -frames:v 1 frame-<n>.png`, look at them with `read_file`,
  and propose a palette with reasons. Let the user approve.
- **Suggest:** propose one palette matching the vibe and theme, with hex codes and why.
- **Own fonts:** ask for the file paths; note them; they will be copied into each project's
  `assets/fonts/`.
- **Font by name/vibe:** suggest 2 options (primary sans + secondary) from Google Fonts / OFL
  only. Confirm the license is OFL or Apache with `search_web` if unsure. Download `.woff2`
  files into the project's `assets/fonts/` when a project exists; in the profile, record
  the family names and source URLs. Never use weights 100–300.
- **Own SFX/BGM:** ask for the folder path; record it.
- **Custom on-screen language:** ask for one line describing it (for example "Hindi in
  Devanagari for titles, English for tech labels") and save it word for word.
- **Narration language:** ask which language they usually speak in (needed later to pick the
  transcription model) and save it next to the on-screen language.

### Mapping feel to motion defaults
| Feel | Corner radius | Card ease | Card duration |
|---|---|---|---|
| Sharp & snappy | 0–4 px | `power4.out` | 0.25 s |
| Slightly rounded & balanced | 8–12 px | `power3.out` | 0.32 s |
| Soft rounded & smooth | 20–28 px | `power2.out` | 0.40 s |

## 7. Save the profile

Write `~/.tuberise-editor/brand-profile.md` using the structure of
`<kit-root>/templates/brand-profile.md`. Fill every field with concrete values (hex codes,
font names, numbers). Leave nothing as a placeholder except fields the user skipped
(write "not set").

Then show the user:
- A 6-line summary of their style.
- The file path, and that they can edit it any time.
- What to say next: "Edit my new video: here is my audio and my exact script."

## 8. Rules

- Never ask for API keys or passwords. If a user pastes a secret, warn them and do not save it.
- Never write into the kit folder.
- Never install anything without a yes.
- If the user only wants a tools check, stop after step 3.
- Keep the conversation short: one round of questions per message.
