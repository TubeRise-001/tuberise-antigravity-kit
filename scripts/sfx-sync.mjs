#!/usr/bin/env node
// sfx-sync.mjs — Tube Rise Antigravity Kit
// Deterministic SFX & BGM injector for HyperFrames. Reads a JSON cue list (visual event
// times), applies lead-in offsets per sound type, snaps to frames, applies soft default
// volumes, and writes <audio> clips between marker comments in index.html:
//
//   <!-- SFX START --> ... <!-- SFX END -->
//   <!-- BGM START --> ... <!-- BGM END -->
//
// Re-running replaces the blocks (never duplicates). If markers are missing they are
// inserted just before the closing tag of the root composition (data-composition-id).
//
// Zero dependencies. Cross-platform. License: CC BY-NC-SA 4.0 — Tube Rise (@TubeRise-001)

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const HELP = `sfx-sync.mjs — write frame-accurate SFX/BGM clips into a HyperFrames index.html

Usage:
  node sfx-sync.mjs --cues <cues.json> --html <index.html> [options]

Required:
  --cues <file>     JSON cue list (see format below)
  --html <file>     The HyperFrames root composition (usually index.html)

Options:
  --dry-run         Print the computed clips and warnings; do not write the file
  --style <s>       soft (default) | punchy  — scales default volumes (punchy = x1.6, max 1)
  --fps <n>         Frame rate for snapping (default: cues.fps, else 30)
  --track <n>       First data-track-index for SFX (default 20; BGM uses 10)
  --no-check-files  Do not warn about missing audio files
  -h, --help        Show this help

Cue format:
  {
    "fps": 30,
    "style": "soft",
    "sfx": [
      { "at": 4.2, "type": "whoosh", "src": "assets/sfx/whoosh.wav" },
      { "at": 8.0, "type": "riser",  "src": "assets/sfx/riser.wav", "duration": 1.5 },
      { "at": 9.1, "type": "click",  "src": "assets/sfx/click.wav", "volume": 0.2 }
    ],
    "bgm": [
      { "src": "assets/music/bed.mp3", "start": 0, "duration": 58, "volume": 0.16, "fadeIn": 1.5, "fadeOut": 2.5 }
    ]
  }

  "at" is the VISUAL event time in seconds (root timeline); it is snapped to the nearest
  frame, then the lead-in is applied at millisecond precision. Lead-in rules:
    whoosh, swell : starts at  at - 0.015  (or at - peak when "peak" is given)
    riser         : starts at  at - duration  (ends exactly on the cut; duration required)
    tap, click, pop, hit, other : starts at  at
    "offset"      : manual override added to "at" (negative = earlier)

  Optional per cue: id, volume, duration, peak, offset, fadeIn, fadeOut, track, note.

Exit codes: 0 written (or dry-run ok), 1 cue errors, 2 bad arguments or unreadable files.`;

// ---------------------------------------------------------------- defaults
const SOFT_VOLUME = { whoosh: 0.30, swell: 0.28, tap: 0.25, click: 0.25, pop: 0.25, riser: 0.30, hit: 0.35, default: 0.30 };
const WHOOSH_LEAD = 0.015;
const MAX_CUES_PER_MIN = 12;
const MIN_GAP = 0.25;

// ---------------------------------------------------------------- args
const argv = process.argv.slice(2);
const opts = { cues: null, html: null, dryRun: false, style: null, fps: null, track: 20, checkFiles: true };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const next = () => { const v = argv[++i]; if (v === undefined) bad(`${a} needs a value`); return v; };
  if (a === "-h" || a === "--help") { process.stdout.write(HELP + "\n"); process.exit(0); }
  else if (a === "--cues") opts.cues = next();
  else if (a === "--html") opts.html = next();
  else if (a === "--dry-run") opts.dryRun = true;
  else if (a === "--style") { opts.style = next(); if (!["soft", "punchy"].includes(opts.style)) bad("--style must be soft or punchy"); }
  else if (a === "--fps") { opts.fps = Number(next()); if (!(opts.fps > 0)) bad("--fps must be a positive number"); }
  else if (a === "--track") { opts.track = Number(next()); if (!Number.isInteger(opts.track) || opts.track < 0) bad("--track must be a non-negative integer"); }
  else if (a === "--no-check-files") opts.checkFiles = false;
  else bad(`Unknown option: ${a}\nRun with --help to see options.`);
}
if (!opts.cues || !opts.html) bad("Both --cues and --html are required. Run with --help.");

function bad(msg) { process.stderr.write(msg + "\n"); process.exit(2); }

// ---------------------------------------------------------------- load
let cues, html;
try { cues = JSON.parse(fs.readFileSync(opts.cues, "utf8").replace(/^﻿/, "")); } catch (e) { bad(`Cannot read cues ${opts.cues}: ${e.message}`); }
try { html = fs.readFileSync(opts.html, "utf8"); } catch (e) { bad(`Cannot read html ${opts.html}: ${e.message}`); }

const fps = opts.fps || Number(cues.fps) || 30;
const style = opts.style || cues.style || "soft";
if (!["soft", "punchy"].includes(style)) bad(`style in cues must be soft or punchy (got ${style})`);
const volScale = style === "punchy" ? 1.6 : 1;
const htmlDir = path.dirname(path.resolve(opts.html));

const errors = [];
const warnings = [];
const snap = (t) => Math.round(t * fps) / fps;
const fmt = (n) => String(Math.round(n * 1000) / 1000);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cue";

const DEFAULT_LEN = { whoosh: 0.6, swell: 1.2, tap: 0.15, click: 0.15, pop: 0.25, hit: 0.5, riser: 1.5, default: 0.6 };
const probeCache = new Map();
function probeDuration(src) {
  if (/^(https?:)?\/\//i.test(src)) return null;
  const file = path.resolve(htmlDir, src);
  if (probeCache.has(file)) return probeCache.get(file);
  let d = null;
  if (fs.existsSync(file)) {
    const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8", timeout: 15000, windowsHide: true });
    const v = Number(String(r.stdout || "").trim());
    if (!r.error && r.status === 0 && v > 0) d = v;
  }
  probeCache.set(file, d);
  return d;
}

function checkFile(src, label) {
  if (!opts.checkFiles) return;
  if (/^(https?:)?\/\//i.test(src)) { warnings.push(`${label}: remote src "${src}" — download it into assets/ so renders are deterministic.`); return; }
  if (!fs.existsSync(path.resolve(htmlDir, src))) warnings.push(`${label}: file not found: ${src}`);
}

// ---------------------------------------------------------------- SFX
const sfxIn = Array.isArray(cues.sfx) ? cues.sfx : [];
const bgmIn = Array.isArray(cues.bgm) ? cues.bgm : [];
if (!Array.isArray(cues.sfx) && cues.sfx !== undefined) errors.push(`"sfx" must be an array.`);
if (!Array.isArray(cues.bgm) && cues.bgm !== undefined) errors.push(`"bgm" must be an array.`);

const usedIds = new Set();
const uniqueId = (base) => { let id = base, n = 2; while (usedIds.has(id)) id = `${base}-${n++}`; usedIds.add(id); return id; };

const sfx = [];
sfxIn.forEach((c, i) => {
  const label = `sfx[${i}]`;
  if (!c || typeof c !== "object") { errors.push(`${label}: must be an object`); return; }
  const at = Number(c.at);
  if (!Number.isFinite(at) || at < 0) { errors.push(`${label}: "at" must be a number of seconds >= 0`); return; }
  if (!c.src || typeof c.src !== "string") { errors.push(`${label}: "src" is required`); return; }
  const type = String(c.type || "default").toLowerCase();

  let start;
  let rule;
  if (Number.isFinite(Number(c.offset))) { start = at + Number(c.offset); rule = `offset ${c.offset}s`; }
  else if (type === "whoosh" || type === "swell") {
    const peak = Number.isFinite(Number(c.peak)) ? Number(c.peak) : WHOOSH_LEAD;
    start = at - peak; rule = `lead-in ${peak}s to peak`;
  } else if (type === "riser") {
    const d = Number(c.duration);
    if (!(d > 0)) { errors.push(`${label}: riser needs "duration" (seconds) so it can end on the cut`); return; }
    start = at - d; rule = `ends on cut (${d}s riser)`;
  } else { start = at; rule = "frame-accurate"; }

  // Snap the VISUAL event to a frame, then keep the lead-in at millisecond precision
  // (a 15 ms lead is shorter than one frame and would vanish if the start were snapped).
  start = snap(at) - (at - start);
  if (start < 0) { warnings.push(`${label}: start ${fmt(start)}s is before 0; clamped to 0.`); start = 0; }
  start = Math.round(start * 1000) / 1000;

  const baseVol = c.volume !== undefined ? Number(c.volume) : (SOFT_VOLUME[type] ?? SOFT_VOLUME.default) * volScale;
  if (!(baseVol >= 0)) { errors.push(`${label}: "volume" must be >= 0`); return; }
  const volume = Math.min(baseVol, 3.98);
  if (style === "soft" && volume > 0.6) warnings.push(`${label}: volume ${volume} is loud for the soft style ("felt, not heard").`);

  const id = uniqueId(c.id ? slug(c.id) : `sfx-${String(i + 1).padStart(2, "0")}-${slug(type)}`);
  checkFile(c.src, label);
  // Every clip gets an explicit length: without data-duration HyperFrames treats audio as
  // running to the end of the composition, so short SFX would "overlap" on their lane.
  let duration = Number(c.duration) > 0 ? Number(c.duration) : probeDuration(c.src);
  if (!duration) {
    duration = DEFAULT_LEN[type] ?? DEFAULT_LEN.default;
    warnings.push(`${label}: could not measure ${c.src} with ffprobe; assumed ${duration}s. Add "duration" to the cue.`);
  }
  sfx.push({
    id, type, src: c.src, at, start, rule, volume: Math.round(volume * 1000) / 1000,
    duration: Math.round(duration * 1000) / 1000,
    fadeIn: Number(c.fadeIn) > 0 ? Number(c.fadeIn) : null,
    fadeOut: Number(c.fadeOut) > 0 ? Number(c.fadeOut) : null,
    track: Number.isInteger(c.track) ? c.track : null,
    note: c.note ? String(c.note) : "",
  });
});

sfx.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));

// Track lanes: put overlapping cues on separate lanes so Studio shows them cleanly.
const laneEnds = [];
for (const s of sfx) {
  if (s.track !== null) continue;
  const end = s.start + s.duration;
  let lane = laneEnds.findIndex((e) => e <= s.start);
  if (lane === -1) { lane = laneEnds.length; laneEnds.push(end); } else laneEnds[lane] = end;
  s.track = opts.track + lane;
}

// Density and spacing warnings
for (let i = 1; i < sfx.length; i++) {
  const gap = Math.abs(sfx[i].at - sfx[i - 1].at);
  // A riser ending on the cut paired with a hit on the cut is intentional.
  const pair = (sfx[i].type === "riser") !== (sfx[i - 1].type === "riser");
  if (gap < MIN_GAP && !pair) warnings.push(`${sfx[i - 1].id} and ${sfx[i].id} are only ${fmt(gap)}s apart (min ${MIN_GAP}s) — merge or drop one.`);
}
if (sfx.length) {
  for (let i = 0; i < sfx.length; i++) {
    const windowCount = sfx.filter((s) => s.at >= sfx[i].at && s.at < sfx[i].at + 60).length;
    if (windowCount > MAX_CUES_PER_MIN) { warnings.push(`${windowCount} SFX cues within 60s starting at ${fmt(sfx[i].at)}s (cap about ${MAX_CUES_PER_MIN}/min).`); break; }
  }
}

// ---------------------------------------------------------------- BGM
const bgm = [];
bgmIn.forEach((b, i) => {
  const label = `bgm[${i}]`;
  if (!b || typeof b !== "object" || !b.src) { errors.push(`${label}: "src" is required`); return; }
  const start = snap(Math.max(0, Number(b.start) || 0));
  const volume = b.volume !== undefined ? Number(b.volume) : 0.16;
  if (!(volume >= 0)) { errors.push(`${label}: "volume" must be >= 0`); return; }
  if (volume > 0.3) warnings.push(`${label}: BGM volume ${volume} may fight the voice (aim 12–18 dB under voice ≈ 0.13–0.25).`);
  checkFile(b.src, label);
  bgm.push({
    id: uniqueId(b.id ? slug(b.id) : `bgm-${String(i + 1).padStart(2, "0")}`),
    src: b.src, start, volume: Math.round(volume * 1000) / 1000,
    duration: Number(b.duration) > 0 ? snap(Number(b.duration)) : null,
    trimStart: Number(b.trimStart) > 0 ? Number(b.trimStart) : null,
    fadeIn: Number(b.fadeIn) > 0 ? Number(b.fadeIn) : null,
    fadeOut: Number(b.fadeOut) > 0 ? Number(b.fadeOut) : null,
    track: Number.isInteger(b.track) ? b.track : 10 + i,
  });
});

// ---------------------------------------------------------------- render blocks
function audioTag(a, indent, comment) {
  const attrs = [
    `id="${esc(a.id)}"`, `class="clip"`, `src="${esc(a.src)}"`,
    `data-start="${fmt(a.start)}"`,
    a.duration ? `data-duration="${fmt(a.duration)}"` : null,
    a.trimStart ? `data-media-start="${fmt(a.trimStart)}"` : null,
    `data-track-index="${a.track}"`,
    `data-volume="${fmt(a.volume)}"`,
    a.fadeIn ? `data-fade-in="${fmt(a.fadeIn)}"` : null,
    a.fadeOut ? `data-fade-out="${fmt(a.fadeOut)}"` : null,
  ].filter(Boolean).join(" ");
  return `${indent}<audio ${attrs}></audio>${comment ? ` <!-- ${comment.replace(/--/g, "-")} -->` : ""}`;
}

function block(name, items, indent, describe) {
  const lines = [`${indent}<!-- ${name} START — generated by tuberise sfx-sync.mjs; edit the cue file, not this block -->`];
  for (const it of items) lines.push(audioTag(it, indent, describe(it)));
  lines.push(`${indent}<!-- ${name} END -->`);
  return lines.join("\n");
}

if (errors.length) {
  process.stdout.write(JSON.stringify({ tool: "tuberise sfx-sync", ok: false, errors, warnings }, null, 2) + "\n");
  process.exit(1);
}

// Find insertion point: existing markers, else before the root composition's closing tag.
function findRootClose(src) {
  const open = /<([a-zA-Z][\w-]*)\b[^>]*\bdata-composition-id\s*=\s*["'][^"']*["'][^>]*>/.exec(src);
  if (!open) return -1;
  const tag = open[1].toLowerCase();
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
  re.lastIndex = open.index + open[0].length;
  let depth = 1, m;
  while ((m = re.exec(src))) {
    if (m[0].endsWith("/>")) continue;
    depth += m[1] ? -1 : 1;
    if (depth === 0) return m.index;
  }
  return -1;
}

function lineIndentAt(src, index) {
  const ls = src.lastIndexOf("\n", index - 1) + 1;
  return (src.slice(ls, index).match(/^[ \t]*/) || [""])[0];
}

function upsert(src, name, items, describe) {
  const re = new RegExp(`[ \\t]*<!--\\s*${name} START[\\s\\S]*?<!--\\s*${name} END\\s*-->`, "g");
  const matches = src.match(re) || [];
  if (matches.length > 1) bad(`Found ${matches.length} "${name} START/END" blocks in ${opts.html}; keep only one.`);
  if (matches.length === 1) {
    const at = src.search(re);
    const indent = lineIndentAt(src, at + matches[0].search(/</));
    return src.replace(re, block(name, items, indent, describe));
  }
  if (!items.length) return src;
  const close = findRootClose(src);
  if (close === -1) bad(`No element with data-composition-id found in ${opts.html}, and no ${name} markers to replace.`);
  const closeIndent = lineIndentAt(src, close);
  const indent = closeIndent + "  ";
  const lineStart = src.lastIndexOf("\n", close - 1) + 1;
  const onlyWs = /^[ \t]*$/.test(src.slice(lineStart, close));
  const insertAt = onlyWs ? lineStart : close;
  const text = block(name, items, indent, describe) + "\n" + (onlyWs ? "" : closeIndent);
  return src.slice(0, insertAt) + text + src.slice(insertAt);
}

let outHtml = html;
outHtml = upsert(outHtml, "BGM", bgm, () => "");
outHtml = upsert(outHtml, "SFX", sfx, (s) => `${s.type} @ ${fmt(s.at)}s visual, ${s.rule}${s.note ? " — " + s.note : ""}`);

const summary = {
  tool: "tuberise sfx-sync",
  ok: true,
  dryRun: opts.dryRun,
  html: opts.html,
  fps,
  style,
  sfx: sfx.map(({ id, type, at, start, rule, volume, track, src }) => ({ id, type, at, start: Number(fmt(start)), rule, volume, track, src })),
  bgm: bgm.map(({ id, start, volume, duration, track, src }) => ({ id, start, volume, duration, track, src })),
  counts: { sfx: sfx.length, bgm: bgm.length },
  warnings,
  changed: outHtml !== html,
};

if (!opts.dryRun && outHtml !== html) fs.writeFileSync(opts.html, outHtml, "utf8");
process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
process.exit(0);
