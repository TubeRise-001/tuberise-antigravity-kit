# Editing and Retention — Reference Manual

Load this when planning scene order, cut rhythm, hooks, pacing, outros, or when a review
says "it feels slow", "it feels busy" or "people drop off".

---

## 1. Walter Murch's Rule of Six

When choosing where to cut, weigh six things in this order (percent = how much each matters):

| Priority | Criterion | Weight | Question to ask |
|---|---|---|---|
| 1 | Emotion | 51% | Does this cut keep the feeling the viewer should have right now? |
| 2 | Story | 23% | Does it move the idea forward? |
| 3 | Rhythm | 10% | Does it land on a natural beat of speech or music? |
| 4 | Eye-trace | 7% | Is the viewer's eye already where the new shot's focus is? |
| 5 | 2D plane | 5% | Is screen direction consistent? |
| 6 | 3D space | 4% | Is spatial continuity believable? |

**Rule:** If you must sacrifice one, sacrifice from the bottom. Never break emotion or story
to make a cut "look clean".

For creator videos, translate this as:
- **Emotion** = the viewer's curiosity, confidence or surprise.
- **Story** = the script's argument or the tutorial's next step.
- **Eye-trace** = put the next focal point where the last one was (same screen third).

---

## 2. Format-matched cut rhythm

A "beat" is how long one visual idea stays before something meaningful changes
(new shot, new element, camera move or emphasis).

| Format / section | Typical beat | Notes |
|---|---|---|
| Hook (0–5 s) | 2–3 s | Fast proof, not fast noise |
| Shorts / Reels body | 1.5–3 s | Every beat must earn the next swipe-free second |
| Tech tutorial | 4–6 s | Slower while the viewer reads UI; faster in recaps |
| Faceless explainer | 3–5 s | Pair every claim with a visual |
| Documentary / story | Varied, 3–12 s | Let emotional moments breathe; speed up in montage |
| Talking-head | 5–10 s on speaker | Break with B-roll, zoom punch-ins, or text on key words |

**Vary the rhythm.** Three equal beats in a row feel robotic. Use a long-short-short or
short-short-long pattern around important lines.

---

## 3. The hook (0–5 seconds)

The first five seconds must show **proof**, not a promise.

- Show the result first (the finished app, the final edit, the surprising number) — but only
  if it is real and the user provided it.
- Put the core claim on screen in **≤ 7 words**.
- No logo intro, no "Hey guys, welcome back" before the proof.
- First visual change within **1 s**; second within **3 s**.
- Sound: a soft rise or a clean cut into voice, never a loud stinger by default.

**Hook test:** Mute the video and watch 0–5 s. Can you tell what the video is about and why
it is worth watching? If not, re-plan the hook.

---

## 4. Cuts that feel human

### J-cut and L-cut
- **J-cut:** the next scene's audio starts *before* its picture (audio leads). Use when the
  narration starts a new idea — the viewer hears it, then sees it.
- **L-cut:** the current audio continues *over* the next picture (picture leads). Use when
  showing the result of what was just said.
- In HyperFrames: offset the visual scene's `data-start` 0.2–0.6 s after (J) or before (L)
  the narration phrase start taken from the aligned transcript.

### Cut on action
Cut during motion (a cursor click, a hand gesture, a panel sliding) rather than after it ends.
The motion hides the cut. Cut 1–3 frames into the movement.

### Cut on the word
Visual changes land on the **stressed syllable** of the key word, not the start of the sentence.
Use `boards/aligned-words.json` word start times. Lead by 2–4 frames (0.07–0.13 s at 30 fps)
for text so it is readable when the word is heard.

### The dry-cut test
Before adding transitions, play the sequence with **hard cuts only**. If it works dry, the
transitions are decoration you can add sparingly. If it fails dry, a transition will not
save it — fix the order or timing.

Transition budget: at most one stylized transition per ~30 s of long-form. Hard cuts are
the default.

---

## 5. Cognitive load: one idea per beat

- **One focal point per beat.** If two things move at once, one must be secondary
  (smaller, dimmer, or slower).
- **No paragraph subtitles while narrating UI.** The viewer cannot read and watch the screen
  at the same time. Show 1–4 key words or nothing.
- **Text on screen ≠ full transcript.** Show keywords, numbers, names, and the one-line
  takeaway. Captions (if the creator wants them) are separate and short (max ~6 words/line,
  2 lines). Designed text (titles, callouts, diagrams) follows the profile's on-screen text
  language; word-for-word captions follow the spoken language unless the profile says otherwise.
- **Reveal in reading order.** Left to right, top to bottom (or the creator's language order).
- **Hold long enough to read.** Use `hold = Math.max(1.5, charCount / 13)` seconds
  (≈13 characters per second for an average viewer on a phone).
- **Remove before you add.** When a scene feels busy, delete an element before shrinking it.

---

## 6. Retention structure for long-form

| Part | Share of runtime | Job |
|---|---|---|
| Hook | 0–5 s | Proof + promise |
| Setup | next 15–30 s | Why this matters, what they will get |
| Body | chapters of 60–180 s | One clear outcome per chapter; start each with a mini-hook |
| Re-hooks | every 45–90 s | Pattern change: new visual mode, question, or preview of payoff |
| Payoff | before the outro | The promised result, shown clearly |
| Outro | ~7 s | One bridge to the next video, then end |

**Pattern changes** (use one at a time): switch from screen recording to speaker, add a
diagram, zoom punch-in, a still with a question, a split-screen comparison, a 0.4 s silence.

---

## 7. Outro: the clean ~7-second single bridge

- One sentence that bridges to **one** next video ("If you want X, this video shows how").
- One end-screen layout matching the platform's end-screen zones.
- No second CTA stacking (subscribe + bell + comment + Patreon all at once).
- Music resolves; voice ends; 0.5–1 s of tail, then cut.

---

## 8. Shorts / Reels specifics (9:16)

- First frame must work as a still (it is the thumbnail in many feeds).
- Hook text in the upper-middle, inside safe margins (see `typography-color-layout.md`).
- No slow fades in the first 2 s.
- Loop-friendly endings: the last line can lead back into the first frame.
- Keep total length honest: cut every sentence that does not add.

---

## 9. Tutorials specifically

- Zoom to the area of action **before** the click, not after (camera move 0.7–1.0 s,
  `sine.inOut`).
- Hold on the result for at least 1.5 s after a step completes.
- Highlight with a soft spotlight (darken the rest by 30–50%) rather than arrows everywhere.
- Never show fake UI to illustrate a step. If the recording is missing, ask for it.

---

## 10. Pacing review checklist

Watch at 1× with sound, then at 1.5×:

1. Is there a visual change at least every beat length for this format?
2. Does any shot overstay after its point is made?
3. Are key words on screen when they are spoken (±0.15 s)?
4. Are there three or more identical beats in a row? Vary one.
5. Is there at least one breath (pause or silence) per minute?
6. Does every chapter start with a reason to keep watching?
7. Does the outro end within ~7 s of the final point?
