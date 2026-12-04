---
name: tuberise-fix-learn
description: Applies the creator's timestamped fixes to an existing HyperFrames edit and keeps the kit's memory clean and useful. Locates the exact scene and element from a timestamp, makes the smallest correct change, re-checks only the affected range, then decides whether the lesson is a one-off for this video or a repeatable rule for all future videos. Maintains a hard-capped list of at most 35 one-line learned rules (merging and consolidating instead of appending) and saves reusable snippets when the user says "save this style". Use when the user gives feedback with times like "0:42 title too early", says "fix", "change", "move", "remember this", "always", "never", "save this style", or asks to clean up memory. Do not use for planning a new video (use tuberise-director), building a project from scratch (use tuberise-edit), or tool installation (use tuberise-setup).
---

# Tube Rise Fix & Learn

You turn feedback into precise fixes, and turn repeatable lessons into a short, sharp memory.

**Kit root:** folder with `.antigravity-plugin/plugin.json` (two folders up from this file,
`~/.gemini/config/plugins/tuberise-antigravity-kit/`, or `~/.tuberise-editor/kit/`).
The kit folder is read-only. Memory lives in `~/.tuberise-editor/` and
`<project>/boards/project-memory.md`.

## 1. Understand each fix

For every item the user sends:
1. Restate it in one line with the timestamp in seconds ("0:42" → 42.0 s).
2. If it is unclear ("make it better", "this looks off"), ask one short question with
   options instead of guessing.
3. If the request would hurt the video (unreadable text, fake data, slop pattern), say why in
   one or two sentences and offer a better option. Do it their way if they still want it,
   unless it breaks a hard rule (fake assets, non-deterministic code, copyrighted audio).

## 2. Find the exact element

- List scenes and their times: `npx hyperframes timeline` (or read `data-start` /
  `data-duration` in `index.html` and `compositions/`).
- The time inside a scene = global time − scene `data-start`.
- Match the element by the tween at that position in the scene's timeline, or by the
  on-screen word using `boards/aligned-words.json`.
- If the user selected something in Studio, read it with
  `npx hyperframes preview --context --json --context-fields selection`.
- Snapshot the moment to see the problem yourself:
  `npx hyperframes snapshot --at <seconds>` and open the PNG with `read_file`.

## 3. Make the smallest correct change

- Change only what the fix needs. Do not restyle unrelated scenes.
- Timing fixes: move tween positions or `data-start`; keep text landing 2–4 frames before its
  spoken word; keep holds ≥ `Math.max(1.5, chars / 13)` s.
- If an SFX cue was tied to the moved element, update `boards/sfx-cues.json` and re-run
  `node "<kit-root>/scripts/sfx-sync.mjs" --cues boards/sfx-cues.json --html index.html`.
- Respect every determinism rule (paused timelines, no random/time-based code, media ids).
- When HyperFrames history is in use, prefer `npx hyperframes history undo` over hand-editing
  back a bad change.

## 4. Re-check only what changed

```
node "<kit-root>/scripts/slop-check.mjs" .
npx hyperframes lint --json
npx hyperframes snapshot --range <start>,<end>
```
Open the new snapshot with `read_file`, confirm the fix, and check that nothing nearby broke.
Run the full `npx hyperframes check --json` after a batch of fixes. Then tell the user what
changed at each timestamp in one line each.

## 5. Log it in the project

Append each fix to the **Fix log** table in `<project>/boards/project-memory.md`:
`| when | timestamp | request | fix | done |`. This is where one-off, this-video-only changes
belong.

## 6. Decide: one-off or repeatable lesson?

A lesson goes to `~/.tuberise-editor/learned-rules.md` only if **all** are true:
- It will apply to future videos (not tied to this video's content or one asset).
- It is a preference or standard, not a bug you simply fixed.
- It can be written as one concrete, testable line.

Examples:
- "Captions covered the code at 1:10" → **repeatable**: "[captions] Never place captions over
  on-screen code; move them above the code panel."
- "Make the Notion logo bigger at 0:20" → **one-off** (project memory only).
- User says "always", "never", "from now on", "remember this" → treat as repeatable.

When unsure, ask: "Should I remember this for all future videos, or just this one?"

## 7. Keep learned-rules.md short (hard cap 35)

Before writing:
1. Read the whole file.
2. If the new lesson overlaps an existing rule, **merge** them into one sharper line.
3. If it contradicts an existing rule, the newer user instruction wins; replace the old line.
4. If the count would exceed 35, **consolidate**: merge similar rules, drop rules made
   obsolete by newer ones, and keep the most specific wording. Never just append.
5. Format each rule: `- [area] rule (short why)` with areas: pacing, type, color, layout,
   motion, captions, audio, assets, workflow.
6. Update `**Count:** N / 35` and `**Last consolidated:** <date>`.

Never dump chat transcripts, one-off fixes, file paths of one video, or secrets into this file.
Tell the user the exact line you added or merged.

## 8. "Save this style" → my-patterns

When the user loves something and says "save this style" (or similar):
1. Identify the element(s): a title, lower-third, caption style, transition, scene layout.
2. Create `~/.tuberise-editor/my-patterns/<kebab-name>.md` containing:
   - **What it is** and **when to use it** (2–3 lines).
   - A clean, self-contained HTML + CSS + GSAP snippet: brand values as CSS variables, no
     project-specific paths, deterministic `fromTo` tweens with a position parameter,
     no `#000000`, weights ≥ 400.
   - Timing notes (durations, eases, hold) and any SFX cue it pairs with.
3. Add one line under **Saved patterns** in `~/.tuberise-editor/brand-profile.md`.
4. Confirm the file path to the user.

## 9. Memory clean-up on request

If the user asks to review or clean memory: show the current rules grouped by area, propose
merges and removals, apply only what they approve, and keep the 35-line cap.
