# HyperFrames + OS Guide — Reference Manual

Load this for installs, environment problems, command flags, Windows/macOS/Linux
differences, preview, QA and render commands.

---

## 1. Minimum versions

| Tool | Minimum | Check |
|---|---|---|
| Node.js | 22.19 | `node --version` |
| FFmpeg | 5.0 | `ffmpeg -version` |
| FFprobe | 5.0 | `ffprobe -version` |
| HyperFrames | 0.10.12 | `npx hyperframes --version` |
| Headless Chrome | pinned by HyperFrames | `npx hyperframes browser ensure` |

Fast check (kit script, JSON output):
```
node "<kit-root>/scripts/env-check.mjs"
```
Then the official doctor — it always exits 0, so **gate on `.ok`**:
```
npx hyperframes doctor --json
```
Continue only when the JSON has `"ok": true`. Otherwise read its findings and fix them.

---

## 2. Detecting the OS

`env-check.mjs` reports `os.platform` (`darwin`, `win32`, `linux`), the shell hint and the
package manager to suggest. Use it before giving any install command.

| | macOS | Windows | Linux |
|---|---|---|---|
| Shell in Antigravity | zsh | **Windows PowerShell 5.1** | bash |
| Package manager | `brew` | `winget` | `apt` / `dnf` / `pacman` |
| Python (only if a tool needs it) | `python3` | `python` or `py` | `python3` |
| Home folder | `~` = `/Users/<name>` | `~` = `C:\Users\<name>` (`$env:USERPROFILE`) | `~` = `/home/<name>` |
| Path separator | `/` | `\` (Node accepts `/` too) | `/` |

### Exit code 127 = the terminal cannot find the tool

Antigravity (like many desktop apps) can start its terminal with a short `PATH` that does not
include where Homebrew, the Node installer or winget put the tools. Symptoms: `node`, `npx`,
`ffmpeg` or `npx hyperframes doctor` exit with **127** although the tools are installed.

`env-check.mjs` looks in the usual folders anyway and prints `path.fix`:

| OS | Usual folders it checks | This-session fix |
|---|---|---|
| macOS (Apple Silicon) | `/opt/homebrew/bin` | `export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"` |
| macOS (Intel) / Node installer | `/usr/local/bin` | same as above |
| Version managers | `~/.volta/bin`, `~/.nvm/versions/node/<v>/bin`, fnm | printed by the script |
| Windows | `C:\Program Files\nodejs`, `%LOCALAPPDATA%\Microsoft\WinGet\Links`, winget's `Gyan.FFmpeg…\bin`, `C:\ffmpeg\bin`, Chocolatey, Scoop | `$env:Path = "<folders>;" + $env:Path` |

If `node` itself is not found, run the script with the full path first:
`/opt/homebrew/bin/node "<kit-root>/scripts/env-check.mjs"` (macOS) or
`& "C:\Program Files\nodejs\node.exe" "<kit-root>\scripts\env-check.mjs"` (Windows).

Each agent command may run in a fresh shell, so put the this-session fix in front of every
command until the permanent fix is applied. The permanent fix (only with the user's OK):
- macOS: `echo 'export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"' >> ~/.zshenv`
  (`~/.zshenv` is read by every zsh, including non-interactive ones), then restart Antigravity.
- Windows: the `[Environment]::SetEnvironmentVariable(...)` line from `path.fix.permanent`,
  then restart Antigravity.

---

## 3. Install commands

### macOS
```
brew install node
brew install ffmpeg
brew install git
```
If `brew` is missing, tell the user to install Homebrew from https://brew.sh (they run it
themselves; it asks for their password).

### Windows (PowerShell 5.1 — one command per line)
```
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
winget install Git.Git
```
After installing, the user must **close and reopen** the terminal (or restart Antigravity) so
`PATH` updates. Verify with `node --version` and `ffmpeg -version`.

### Linux (Debian/Ubuntu)
```
sudo apt update
sudo apt install -y ffmpeg git
```
Node 22.19+: install from https://nodejs.org or with a version manager (distro packages are
often too old). The user runs `sudo` commands themselves.

### HyperFrames (all OS)
```
npx hyperframes browser ensure
npx skills add heygen-com/hyperframes
```
To refresh HyperFrames' own agent skills later:
```
npx hyperframes skills update
```

---

## 4. Windows PowerShell 5.1 rules

- **No `&&` or `||`.** Run commands one by one, or join with `;` (runs even if the first fails).
- **Quote paths with spaces** using double quotes: `node "C:\Users\Avi Singh\kit\scripts\env-check.mjs"`.
- **Never pass inline JSON** on the command line (PowerShell strips the inner quotes).
  Write JSON to a file and pass the file: `--variables-file vars.json`.
- Environment variables: `$env:NAME = "value"` (not `export`).
- `curl` in 5.1 is an alias for `Invoke-WebRequest`; use `curl.exe` if real curl is needed.
- Null device is `NUL`, not `/dev/null`.
- No `.sh` scripts. Every kit helper is `node <script>.mjs`.

---

## 5. Project lifecycle commands

### Create
```
npx hyperframes init <dir> --skip-skills --non-interactive
```
The blank template uses placeholder colors (`--ground: #000`) and a generic font.
**Replace them immediately** with the brand profile values — `slop-check.mjs` flags `#000`.

### Live preview (start right after init)
```
npx hyperframes preview --background --json
```
Read the port from the JSON and give the user the Studio link:
`http://localhost:<port>/#project/<project-name>`.
Check that the URL answers before sharing it. Tell the user they can watch changes live and
report fixes by timestamp.

### Transcribe (local, no API key)
```
npx hyperframes transcribe <audio> --json
```
- Writes `assets/transcript.json` (words with `text`, `start`, `end`). It overwrites on each run.
- **Model choice matters.** The default English model can **translate** non-English speech
  into English. Choose explicitly:
  - English: `--model small.en`
  - Hindi / Hinglish / other languages: `--model small --language hi` (or the right code)
  - Speech over music: `--model medium.en` (English) or `--model medium --language <code>`
- Optional better engine (asks to download ~640 MB — ask the user first):
  `npx hyperframes models install parakeet`
- Narration language comes from the brand profile: `--language <lang-code>` (`hi`, `en`, `ta`, …).
- Then align with the user's script:
  ```
  node "<kit-root>/scripts/align-script.mjs" --transcript assets/transcript.json --script boards/script.txt --out boards/aligned-words.json
  ```

### Transcription engine (whisper.cpp) — and what to do without it
whisper.cpp is **not** bundled. HyperFrames looks for it in this order:
`$HYPERFRAMES_WHISPER_PATH` → `whisper-cli` on `PATH` (plus Homebrew's folders on macOS) →
its own cached build → `brew install whisper-cpp` (macOS, automatic) → build from source,
which needs **git + cmake + a C/C++ compiler**. `env-check.mjs` reports this under
`transcription` (`ready`, `method`, `missing`, `fallbacks`).

| OS | Usual state | Fix |
|---|---|---|
| macOS | Homebrew present → installs itself on first use | Without Homebrew: install it, then `brew install whisper-cpp` |
| Linux | Needs build tools | `sudo apt-get install -y git cmake build-essential` (user runs sudo) |
| Windows | **Often missing cmake and the C++ build tools** | See below |

Windows options (one command per line; ask before large downloads):
1. Build tools: `winget install -e --id Git.Git`, `winget install -e --id Kitware.CMake`,
   `winget install -e --id Microsoft.VisualStudio.2022.BuildTools --override "--passive --add Microsoft.VisualStudio.Workload.VCTools"`.
   Reopen the terminal; the first transcribe then builds whisper.cpp (a few minutes, once).
2. Prebuilt binary, no build: `whisper-bin-x64.zip` from
   https://github.com/ggml-org/whisper.cpp/releases → unzip → set
   `$env:HYPERFRAMES_WHISPER_PATH = "<full path to whisper-cli.exe>"`
   (permanent: `[Environment]::SetEnvironmentVariable("HYPERFRAMES_WHISPER_PATH", "<path>", "User")`).
3. Existing subtitles: `npx hyperframes transcribe subtitles.srt` (or `.vtt`) imports them into
   `assets/transcript.json`. Timing is per cue, so word timing is approximate; still run
   `align-script.mjs` for spelling, and check precise cuts by ear.
4. English-only narration: `npx hyperframes models install parakeet`, then
   `npx hyperframes transcribe <audio> --json --engine parakeet`. Parakeet does not cover Hindi.

### Quality gate (in this order)
```
node "<kit-root>/scripts/slop-check.mjs" .
npx hyperframes lint --json
npx hyperframes check --json --snapshots
npx hyperframes snapshot --review
```
- `lint` while writing; `check --json` is the full gate (lint, runtime, layout, contrast).
  While a lint error remains, layout and contrast audits do not run.
- `snapshot --review` writes `review-beats.jpg`, `review-seam-NN.jpg` and `review-phone.jpg`
  under `.hyperframes/artifacts/snapshots/`. Open them with `read_file` and score the rubric
  in `motion-and-anti-slop.md`.
- Focused re-checks after a fix: `snapshot --range START,END` or `--composition <id>`.

### Footage treatments
```
npx hyperframes media-treatment
```
Use this for grades, blur, grain and vignettes on video. Never CSS `filter` on footage.

### Render (only after the user approves)
Ask first: "1080p or 4K?" Then:
```
npx hyperframes render --quality looks --workers 1 -o renders/out-1080p.mp4
```
For 4K, the resolution flag is **required** (without it the render stays 1080p):
```
npx hyperframes render --resolution landscape-4k --quality looks --workers 1 -o renders/out-4k.mp4
npx hyperframes render --resolution portrait-4k --quality looks --workers 1 -o renders/out-4k.mp4
```
- `landscape-4k` = 3840×2160 (16:9), `portrait-4k` = 2160×3840 (9:16). Keep the composition
  authored at 1920×1080 / 1080×1920; HyperFrames supersamples it to 4K.
- `--quality draft` while iterating; `looks` for review; `delivery` for the final master.
- **Always `--workers 1`** on personal machines (Windows and macOS). Each worker launches its
  own Chrome; several at once can exhaust RAM and fill the disk with frame caches fast.
- After render: confirm the file is non-empty and its duration matches the root
  `data-duration`:
  ```
  ffprobe -v error -show_entries format=duration -of csv=p=0 renders/out.mp4
  ```
  Then look at a few decoded frames.

---

## 6. Troubleshooting

| Problem | Fix |
|---|---|
| `doctor` says Chrome missing | `npx hyperframes browser ensure` |
| Exit code 127 for `node` / `npx` / `ffmpeg` | Short app `PATH` — use `path.fix` from `env-check.mjs` (section 2) |
| `ffmpeg` not found after install (Windows) | Reopen the terminal / restart Antigravity; check `where.exe ffmpeg` |
| Node too old | Install Node 22.19+ (LTS) and reopen the terminal |
| Preview port busy | Stop the old preview or let HyperFrames pick another port; read it from `--json` |
| Silent render | An `<audio>` lacks an `id`; fix and re-run `lint` |
| Footage frames wrong / vanish | `data-start` on both a `<video>` and its plain parent — keep timing on one |
| Render very slow or machine freezes | `--workers 1`, `--quality draft`, close other Chrome windows |
| Heavy page times out in check/snapshot | Raise `--timeout` |
| Transcript in English but audio is Hinglish | Re-run with `--model small --language hi` |
| `whisper-cpp not found` / build failed (Windows) | Build tools, prebuilt `whisper-cli.exe`, `.srt` import or Parakeet — see "Transcription engine" |

---

## 7. Paths to remember

| What | Where |
|---|---|
| Kit (plugin install) | `~/.gemini/config/plugins/tuberise-antigravity-kit/` |
| Kit (fallback clone) | `~/.tuberise-editor/kit/` |
| User memory | `~/.tuberise-editor/` |
| Project memory | `<project>/boards/project-memory.md` |
| Snapshots | `<project>/.hyperframes/artifacts/snapshots/` |
| Renders | `<project>/renders/` |
