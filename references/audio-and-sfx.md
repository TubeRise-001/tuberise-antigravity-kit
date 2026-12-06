# Audio, SFX and BGM — Reference Manual

Load this when choosing sound effects or music, writing the SFX cue list, running
`scripts/sfx-sync.mjs`, or mixing levels.

---

## 1. Sources: copyright-free only

Allowed, in this order of preference:
1. **The user's own files** (they confirm they own or licensed them).
2. **Code-generated** sound (FFmpeg or Node) — fully original, zero credit needed.
3. **CC0 / public-domain** packs (no attribution required, commercial use allowed).
4. HyperFrames built-in or registry audio **only when its license is clearly CC0 or
   royalty-free with no credit required.**

Never use: ripped music, "free with attribution" tracks without telling the user,
trending sounds from social apps, or anything with unclear licensing.
If unsure about a license, do not use the file — ask the user.

Store every audio file under the project's `assets/sfx/` or `assets/music/` and log its
source and license in `boards/project-memory.md`.

---

## 2. Soft SFX by default ("felt, not heard")

Default palette for a clean, premium feel:

| Type | Character | Default volume (`data-volume`) |
|---|---|---|
| `whoosh` | Airy, short (0.2–0.5 s), low-passed | 0.30 |
| `tap` | Soft click/tick, no harsh transient | 0.25 |
| `click` | UI click for real on-screen clicks | 0.25 |
| `pop` | Gentle, low-pitched | 0.25 |
| `riser` | Slow, subtle tension (0.6–2 s) | 0.30 |
| `hit` | Soft low thump for a reveal | 0.35 |
| `swell` | Reverse cymbal-like soft swell | 0.28 |

**Only go punchier** (louder, brighter, more cues) when the video's style truly calls for it —
fast Shorts, gaming, high-energy hype — and the user agrees. Use `--style punchy` in
`sfx-sync.mjs` for that.

**Never by default:** cartoon boings, laser zaps, record scratches, airhorns, harsh
camera-shutter clicks, loud stingers.

---

## 3. Sync in code, never by eye

1. Build the visuals first. Take exact event times from the GSAP timeline positions
   (the second argument of `tl.fromTo(..., <position>)`) plus the composition's `data-start`.
2. Write `boards/sfx-cues.json` (format below). `at` is the **visual event time**
   (the moment the eye sees the hit), not the audio file start.
3. Run:
   ```
   node "<kit-root>/scripts/sfx-sync.mjs" --cues boards/sfx-cues.json --html index.html --dry-run
   node "<kit-root>/scripts/sfx-sync.mjs" --cues boards/sfx-cues.json --html index.html
   ```
4. The script computes the real start of each clip with lead-in offsets, snaps to frames,
   and rewrites only the `<!-- SFX START -->…<!-- SFX END -->` and
   `<!-- BGM START -->…<!-- BGM END -->` blocks. Running it again replaces the blocks
   (it never duplicates).

### Automatic lead-in offsets

| Type | Clip starts at | Why |
|---|---|---|
| `whoosh`, `swell` | `at − 0.015 s` (or `at − peak` if `peak` is given) | The loudest part of a whoosh lands on the motion peak |
| `riser` | `at − duration` | The riser ends exactly on the cut |
| `tap`, `click`, `pop`, `hit` | `at` (frame-accurate) | Transients must hit the frame |
| any, with `offset` | `at + offset` | Manual override (negative = earlier) |

The visual `at` time is snapped to the nearest frame at the project fps (default 30); the
lead-in is then applied at millisecond precision, because a 15 ms lead is shorter than one
frame and would vanish if the clip start itself were snapped.

### Cue file format (`boards/sfx-cues.json`)

```json
{
  "fps": 30,
  "style": "soft",
  "sfx": [
    { "at": 4.20, "type": "whoosh", "src": "assets/sfx/whoosh-soft.wav", "note": "title enters" },
    { "at": 8.00, "type": "riser", "src": "assets/sfx/riser.wav", "duration": 1.5, "note": "cut to demo" },
    { "at": 9.10, "type": "click", "src": "assets/sfx/click.wav", "volume": 0.2 },
    { "at": 12.4, "type": "whoosh", "src": "assets/sfx/whoosh-soft.wav", "peak": 0.12 }
  ],
  "bgm": [
    { "src": "assets/music/bed.mp3", "start": 0, "duration": 58, "volume": 0.16, "fadeIn": 1.5, "fadeOut": 2.5 }
  ]
}
```

Optional per-cue fields: `id`, `volume`, `duration`, `peak`, `offset`, `fadeIn`, `fadeOut`,
`track`. The script warns about missing files, cue density above 12/min, and cues closer
than 0.25 s.

---

## 4. Mixing standards

### Priority
**Dialogue first.** Every decision serves the voice being clear.

### Loudness
- Master target: **−14 LUFS integrated** (YouTube normalizes to about this), true peak
  ≤ −1 dBTP.
- Voice alone should sit around −16 to −18 LUFS before music; adjust with
  `npx hyperframes normalize-audio` or FFmpeg `loudnorm` on the voice file.
- Measure the final render:
  ```
  ffmpeg -i renders/out.mp4 -af loudnorm=print_format=summary -f null -
  ```
  (On Windows PowerShell, use `NUL` instead of `-` as the last argument if `-` fails.)

### BGM under voice
- **12–18 dB below the voice** in normal sections.
- **20–28 dB below** in dense tutorials (lots of UI, numbers, steps).
- These gaps are **between measured loudness levels**, not `data-volume` values. Calibrate:

### Calibrate `data-volume` from measured loudness (never guess)
`data-volume` is **linear gain on that file** (1.0 = unchanged, 0.5 ≈ −6 dB, 0.25 ≈ −12 dB,
max 3.98 ≈ +12 dB). It is relative to how loud the file already is, so the same 0.13 can be
too loud on a mastered track and too quiet on a soft one.
1. Measure integrated loudness of the voice and the BGM:
   ```
   ffmpeg -hide_banner -nostats -i assets/voice.wav -af ebur128 -f null -
   ffmpeg -hide_banner -nostats -i assets/bgm.mp3 -af ebur128 -f null -
   ```
   Read `I: … LUFS` under "Integrated loudness" in the Summary at the end. If only part of the
   BGM is used (`data-media-start`), measure that part: add `-ss <start> -t <seconds>`
   before `-i`. (PowerShell: use `NUL` instead of the last `-` if it fails.)
2. If the voice clip has its own `data-volume` other than 1, add `20 × log10(voiceVolume)` to
   the voice LUFS.
3. `targetBgmLUFS = voiceLUFS − gap` (gap 12–18 dB, or 20–28 dB in dense tutorials).
4. `gainDb = targetBgmLUFS − bgmLUFS`, then `data-volume = 10^(gainDb / 20)` (3 decimals).
   Example: voice −16, BGM −9, gap 18 → target −34 → gain −25 dB → `data-volume="0.056"`.
5. Write it with `sfx-sync.mjs` (BGM `volume`), fine-tune by ear in Studio, then check the
   render's loudness (above). HyperFrames can also match one clip to another's LUFS:
   `npx hyperframes normalize-audio`.
- Rule of thumb only: gain −12 dB ≈ 0.25, −18 dB ≈ 0.126, −24 dB ≈ 0.063, −28 dB ≈ 0.04.
- Duck further while the voice speaks and rise in gaps if the creator wants a "breathing"
  bed (HyperFrames `volume` automation; see the HyperFrames `media-use` / audio skills).

### Density
- About **8–12 SFX cues per minute** at most for long-form. Shorts can go slightly higher
  only in punchy style.
- **No wall-to-wall music.** Music should enter with intent (hook, chapter starts, montage)
  and leave with intent. 20–40% of a tutorial can be voice only.
- **Strategic silence:** about **0.4 s** of silence (music dipped or stopped) before a
  punchline, reveal or key number.

---

## 5. Code-generated SFX (zero credit, zero license risk)

Create soft effects with FFmpeg. Run each command separately (works in zsh and PowerShell).

Soft whoosh (filtered noise with a fade envelope, 0.4 s):
```
ffmpeg -y -f lavfi -i "anoisesrc=color=pink:duration=0.4:amplitude=0.6" -af "highpass=f=300,lowpass=f=3500,afade=t=in:d=0.18,afade=t=out:st=0.2:d=0.2,volume=0.6" assets/sfx/whoosh-soft.wav
```

Soft tap (short sine blip, 60 ms):
```
ffmpeg -y -f lavfi -i "sine=frequency=880:duration=0.06" -af "afade=t=out:st=0.01:d=0.05,lowpass=f=4000,volume=0.5" assets/sfx/tap-soft.wav
```

Gentle riser (1.5 s rising tone + noise):
```
ffmpeg -y -f lavfi -i "aevalsrc=0.25*sin(2*PI*(200+300*t/1.5)*t):d=1.5" -af "afade=t=in:d=1.2,afade=t=out:st=1.4:d=0.1,lowpass=f=2500" assets/sfx/riser-soft.wav
```

Soft low hit (100 ms):
```
ffmpeg -y -f lavfi -i "sine=frequency=70:duration=0.25" -af "afade=t=out:st=0.02:d=0.23,volume=0.9" assets/sfx/hit-soft.wav
```

Always listen once (or check `ffprobe` duration and peak with `volumedetect`) before syncing.

---

## 6. Audio QA checklist

1. Voice is always clearly understandable on phone speakers.
2. No SFX lands on top of a key spoken word (shift by a few frames if needed).
3. Cue density ≤ 12/min; no clusters of 3+ cues within 1 s unless intentional.
4. Music enters and exits with purpose; at least one silence before a key moment.
5. Every `<audio>` has an `id`, `class="clip"`, `data-start`, `data-volume`
   (`npx hyperframes lint --json` must show no `media_missing_id`).
6. Final loudness ≈ −14 LUFS, true peak ≤ −1 dBTP.
7. Every file's license is logged in `boards/project-memory.md`.
