#!/usr/bin/env node
// align-script.mjs — Tube Rise Antigravity Kit
// Aligns HyperFrames `transcribe` word timestamps with the creator's exact written script.
// Timing comes from the transcript; spelling comes ONLY from the script — so Hinglish words,
// brand names and technical terms are never misspelled on screen.
//
// Works with Roman-script, Devanagari (Hindi) and mixed transcripts: Devanagari words are
// transliterated to a phonetic Latin key before comparison.
//
// Zero dependencies. Cross-platform. License: CC BY-NC-SA 4.0 — Tube Rise (@TubeRise-001)

import fs from "node:fs";
import path from "node:path";

const HELP = `align-script.mjs — merge transcript timing with the script's exact spelling

Usage:
  node align-script.mjs --transcript <transcript.json> --script <script.txt> [options]

Required:
  --transcript <file>   JSON from \`npx hyperframes transcribe\` (assets/transcript.json).
                        Accepts [{text,start,end}], {words:[...]}, {segments:[{words}]}.
  --script <file>       The creator's exact script (UTF-8 text or Markdown).

Options:
  --out <file>          Write the result here (default: print to stdout)
  --words-only          Output only [{id,text,start,end}] (caption-ready)
  --keep-brackets       Keep [stage directions] and (notes) from the script (default: skip them)
  --keep-headings       Treat Markdown "# Heading" lines as narration (default: skip them)
  --min-confidence <n>  Words below this go into "lowConfidence" (default 0.6)
  --pretty              Print a short human summary to stderr as well
  -h, --help            Show this help

Output (default):
  { summary: { scriptWords, transcriptWords, matched, interpolated, matchRate, avgConfidence },
    words: [ { id, text, start, end, confidence, heard, line, interpolated } ],
    lines: [ { line, text, start, end } ],
    lowConfidence: [ { id, text, heard, confidence, start } ] }

Exit codes: 0 success, 1 alignment too weak (matchRate < 0.3), 2 bad arguments or input.`;

// ---------------------------------------------------------------- args
const argv = process.argv.slice(2);
const opts = { transcript: null, script: null, out: null, wordsOnly: false, keepBrackets: false, keepHeadings: false, minConf: 0.6, pretty: false };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const next = () => { const v = argv[++i]; if (v === undefined) bad(`${a} needs a value`); return v; };
  if (a === "-h" || a === "--help") { process.stdout.write(HELP + "\n"); process.exit(0); }
  else if (a === "--transcript") opts.transcript = next();
  else if (a === "--script") opts.script = next();
  else if (a === "--out") opts.out = next();
  else if (a === "--words-only") opts.wordsOnly = true;
  else if (a === "--keep-brackets") opts.keepBrackets = true;
  else if (a === "--keep-headings") opts.keepHeadings = true;
  else if (a === "--pretty") opts.pretty = true;
  else if (a === "--min-confidence") { opts.minConf = Number(next()); if (!(opts.minConf >= 0 && opts.minConf <= 1)) bad("--min-confidence must be 0..1"); }
  else bad(`Unknown option: ${a}\nRun with --help to see options.`);
}
if (!opts.transcript || !opts.script) bad("Both --transcript and --script are required. Run with --help.");

function bad(msg) { process.stderr.write(msg + "\n"); process.exit(2); }

// ---------------------------------------------------------------- load transcript
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); }
  catch (e) { bad(`Cannot read JSON ${file}: ${e.message}`); }
}

function extractWords(data) {
  let list = null;
  if (Array.isArray(data)) list = data;
  else if (data && Array.isArray(data.words)) list = data.words;
  else if (data && Array.isArray(data.segments)) list = data.segments.flatMap((s) => (Array.isArray(s.words) ? s.words : [s]));
  else if (data && Array.isArray(data.transcription)) list = data.transcription;
  else if (data && data.result && Array.isArray(data.result.words)) list = data.result.words;
  if (!list) bad("Transcript JSON has no word list ([...], .words, .segments[].words).");
  const out = [];
  for (const w of list) {
    if (!w) continue;
    const text = String(w.text ?? w.word ?? w.token ?? "").trim();
    const start = Number(w.start ?? w.startTime ?? w.from ?? (w.offsets ? w.offsets.from / 1000 : NaN));
    const end = Number(w.end ?? w.endTime ?? w.to ?? (w.offsets ? w.offsets.to / 1000 : NaN));
    if (!text || !Number.isFinite(start) || !Number.isFinite(end)) continue;
    // Some engines emit "hello world" as one item; split evenly by characters.
    const parts = text.split(/\s+/).filter(Boolean);
    if (parts.length === 1) out.push({ text, start, end });
    else {
      const total = parts.reduce((s, p) => s + p.length, 0) || 1;
      let t = start;
      for (const p of parts) { const d = ((end - start) * p.length) / total; out.push({ text: p, start: t, end: t + d }); t += d; }
    }
  }
  out.sort((a, b) => a.start - b.start);
  return out;
}

// ---------------------------------------------------------------- load script
function readScript(file) {
  let txt;
  try { txt = fs.readFileSync(file, "utf8").replace(/^﻿/, ""); } catch (e) { bad(`Cannot read script ${file}: ${e.message}`); }
  const words = [];
  const lines = [];
  let lineNo = 0;
  for (let rawLine of txt.split(/\r?\n/)) {
    // Markdown headings are section labels, not narration (unless --keep-headings).
    if (/^\s{0,3}#{1,6}\s+/.test(rawLine) && !opts.keepHeadings) continue;
    let line = rawLine
      .replace(/^\s{0,3}#{1,6}\s+/, "")     // markdown heading marks
      .replace(/^\s*[-*>]\s+/, "")           // bullets / quotes
      .replace(/[*_`]{1,3}/g, "");           // emphasis marks
    if (!opts.keepBrackets) line = line.replace(/\[[^\]]*\]|\([^)]*\)/g, " ");
    if (!line.trim()) continue;
    lineNo++;
    const tokens = line.split(/\s+/).filter((t) => t && normalize(t).length > 0);
    if (!tokens.length) continue;
    lines.push({ line: lineNo, text: line.trim().replace(/\s+/g, " ") });
    for (const t of tokens) words.push({ text: t, line: lineNo });
  }
  return { words, lines };
}

// ---------------------------------------------------------------- normalization
const DEV_CONS = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
  "ष": "sh", "स": "s", "ह": "h", "ळ": "l", "क़": "q", "ख़": "kh", "ग़": "g", "ज़": "z", "ड़": "r", "ढ़": "rh", "फ़": "f",
};
const DEV_VOWEL = { "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o", "ऍ": "e" };
const DEV_MATRA = { "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e" };
const DEV_DIGIT = "०१२३४५६७८९";

function transliterateDevanagari(s) {
  if (!/[ऀ-ॿ]/.test(s)) return s;
  const chars = [...s.normalize("NFC")];
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    let c = chars[i];
    if (chars[i + 1] === "़") { c = c + "़"; i++; } // nukta
    if (DEV_CONS[c] !== undefined) {
      out += DEV_CONS[c];
      const nx = chars[i + 1];
      if (nx === "्") { i++; continue; }            // virama: no vowel
      if (nx && DEV_MATRA[nx] !== undefined) { out += DEV_MATRA[nx]; i++; continue; }
      out += "a";                                           // inherent vowel
    } else if (DEV_VOWEL[c] !== undefined) out += DEV_VOWEL[c];
    else if (DEV_MATRA[c] !== undefined) out += DEV_MATRA[c];
    else if (c === "ं" || c === "ँ") out += "n";  // anusvara / chandrabindu
    else if (c === "ः") out += "h";                     // visarga
    else if (DEV_DIGIT.includes(c)) out += String(DEV_DIGIT.indexOf(c));
    else if (c === "्" || c === "़") continue;
    else out += c;
  }
  return out;
}

function normalize(s) {
  return transliterateDevanagari(String(s))
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

// Phonetic key: smooths common Hinglish/English spelling variation (aa/a, ee/i, w/v, z/j, ph/f…).
function phonetic(s) {
  let x = normalize(s);
  x = x.replace(/ph/g, "f").replace(/(?<=[kgcjtdpbs])h/g, "")
    .replace(/w/g, "v").replace(/z/g, "j").replace(/q/g, "k").replace(/x/g, "ks").replace(/ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/c/g, "k")
    .replace(/ee|ii|ey|ie/g, "i").replace(/oo|uu/g, "u").replace(/aa/g, "a").replace(/ai|ay|ei/g, "e").replace(/au|aw|ou/g, "o")
    .replace(/y$/g, "i")
    .replace(/(.)\1+/g, "$1");
  if (x.length > 2) x = x.replace(/a$/, ""); // schwa deletion: "kara" ≈ "kar"
  if (x.length > 2) x = x.replace(/([aeiou])n$/, "$1"); // final nasal: "mein" ≈ "mai", "hain" ≈ "he"
  return x;
}

const NUM_WORDS = { zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", ek: "1", do: "2", teen: "3", char: "4", paanch: "5", panch: "5" };

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function ratio(a, b) {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

const simCache = new Map();
function similarity(a, b) {
  const key = a + "\u0000" + b;
  if (simCache.has(key)) return simCache.get(key);
  const na = normalize(a), nb = normalize(b);
  let s;
  if (!na || !nb) s = 0;
  else if (na === nb) s = 1;
  else if ((NUM_WORDS[na] ?? na) === (NUM_WORDS[nb] ?? nb)) s = 0.95;
  else s = Math.max(ratio(na, nb), 0.97 * ratio(phonetic(a), phonetic(b)));
  simCache.set(key, s);
  return s;
}

// ---------------------------------------------------------------- alignment (banded DP)
const MATCH_T = 0.55;
const score = (sim) => (sim >= MATCH_T ? 1 + sim : (sim - MATCH_T) * 2 - 0.2);
const GAP_SCRIPT = -0.7;     // script word with no audio (skipped / unclear)
const GAP_TRANSCRIPT = -0.35; // extra spoken token (filler, repeat)

function align(S, T) {
  const n = S.length, m = T.length;
  const B = Math.max(200, Math.ceil(0.2 * Math.max(n, m)));
  const W = 2 * B + 5;
  const NEG = -1e9;
  const dp = new Float64Array((n + 1) * W).fill(NEG);
  const mv = new Uint8Array((n + 1) * W); // 1=M11 2=M12 3=M21 4=DELS 5=INST
  const center = (i) => (n === 0 ? 0 : Math.round((i * m) / n));
  const idx = (i, j) => { const k = j - center(i) + B + 2; return k >= 0 && k < W ? i * W + k : -1; };
  const get = (i, j) => { if (i < 0 || j < 0) return NEG; const k = idx(i, j); return k === -1 ? NEG : dp[k]; };

  const k0 = idx(0, 0); if (k0 !== -1) dp[k0] = 0;
  for (let i = 0; i <= n; i++) {
    const c = center(i);
    for (let j = Math.max(0, c - B - 2); j <= Math.min(m, c + B + 2); j++) {
      if (i === 0 && j === 0) continue;
      const k = idx(i, j); if (k === -1) continue;
      let best = NEG, move = 0, v;
      if (i >= 1 && j >= 1) { v = get(i - 1, j - 1) + score(similarity(S[i - 1].text, T[j - 1].text)); if (v > best) { best = v; move = 1; } }
      if (i >= 1 && j >= 2) { v = get(i - 1, j - 2) + score(similarity(S[i - 1].text, T[j - 2].text + T[j - 1].text)) - 0.15; if (v > best) { best = v; move = 2; } }
      if (i >= 2 && j >= 1) { v = get(i - 2, j - 1) + score(similarity(S[i - 2].text + S[i - 1].text, T[j - 1].text)) - 0.15; if (v > best) { best = v; move = 3; } }
      if (i >= 1) { v = get(i - 1, j) + GAP_SCRIPT; if (v > best) { best = v; move = 4; } }
      if (j >= 1) { v = get(i, j - 1) + GAP_TRANSCRIPT; if (v > best) { best = v; move = 5; } }
      dp[k] = best; mv[k] = move;
    }
  }

  // traceback
  const map = Array.from({ length: n }, () => null); // script i -> {tokens:[j...], sim, shared}
  let i = n, j = m, extra = 0;
  while (i > 0 || j > 0) {
    const k = idx(i, j);
    const move = k === -1 ? (i > 0 ? 4 : 5) : mv[k];
    if (move === 1) { map[i - 1] = { tokens: [j - 1], sim: similarity(S[i - 1].text, T[j - 1].text) }; i--; j--; }
    else if (move === 2) { map[i - 1] = { tokens: [j - 2, j - 1], sim: similarity(S[i - 1].text, T[j - 2].text + T[j - 1].text) }; i--; j -= 2; }
    else if (move === 3) {
      const sim = similarity(S[i - 2].text + S[i - 1].text, T[j - 1].text);
      map[i - 2] = { tokens: [j - 1], sim, shared: 0 }; map[i - 1] = { tokens: [j - 1], sim, shared: 1 }; i -= 2; j--;
    } else if (move === 4) { i--; }
    else if (move === 5) { extra++; j--; }
    else break;
  }
  return { map, extra };
}

// ---------------------------------------------------------------- main
const transcript = extractWords(readJson(opts.transcript));
const { words: scriptWords, lines: scriptLines } = readScript(opts.script);
if (!scriptWords.length) bad("The script has no words.");
if (!transcript.length) bad("The transcript has no timed words.");

const { map, extra } = align(scriptWords, transcript);
const r3 = (x) => Math.round(x * 1000) / 1000;

const out = scriptWords.map((w, i) => {
  const a = map[i];
  if (a && a.sim >= MATCH_T) {
    const toks = a.tokens.map((j) => transcript[j]);
    let start = toks[0].start, end = toks[toks.length - 1].end;
    if (a.shared !== undefined) {
      // two script words heard as one token: split its time by character length
      const pair = a.shared === 0 ? [w, scriptWords[i + 1]] : [scriptWords[i - 1], w];
      const l0 = normalize(pair[0].text).length || 1, l1 = normalize(pair[1].text).length || 1;
      const mid = start + ((end - start) * l0) / (l0 + l1);
      if (a.shared === 0) end = mid; else start = mid;
    }
    return { id: `w${i}`, text: w.text, start, end, confidence: Math.round(a.sim * 100) / 100, heard: toks.map((t) => t.text).join(" "), line: w.line, interpolated: false };
  }
  return { id: `w${i}`, text: w.text, start: null, end: null, confidence: 0, heard: a ? a.tokens.map((j) => transcript[j].text).join(" ") : null, line: w.line, interpolated: true };
});

// Interpolate unmatched words between their matched neighbours, by character length.
const audioStart = transcript[0].start, audioEnd = transcript[transcript.length - 1].end;
for (let i = 0; i < out.length; ) {
  if (!out[i].interpolated) { i++; continue; }
  let j = i;
  while (j < out.length && out[j].interpolated) j++;
  const t0 = i > 0 ? out[i - 1].end : audioStart;
  const t1 = j < out.length ? out[j].start : audioEnd;
  const span = Math.max(0, t1 - t0);
  const lens = out.slice(i, j).map((w) => Math.max(1, normalize(w.text).length));
  const total = lens.reduce((s, x) => s + x, 0);
  let t = t0;
  for (let k = i; k < j; k++) {
    const d = (span * lens[k - i]) / total;
    out[k].start = t; out[k].end = t + d; t += d;
  }
  i = j;
}

// Monotonic clean-up and rounding.
let prevEnd = 0;
for (const w of out) {
  if (w.start < prevEnd) w.start = prevEnd;
  if (w.end < w.start + 0.04) w.end = w.start + 0.04;
  w.start = r3(w.start); w.end = r3(w.end);
  prevEnd = w.start; // allow touching/overlap at word boundary only via start ordering
}

const matched = out.filter((w) => !w.interpolated).length;
const matchRate = Math.round((matched / out.length) * 1000) / 1000;
const avgConfidence = Math.round((out.reduce((s, w) => s + w.confidence, 0) / out.length) * 100) / 100;

const lines = scriptLines.map((l) => {
  const ws = out.filter((w) => w.line === l.line);
  return { line: l.line, text: l.text, start: ws.length ? ws[0].start : null, end: ws.length ? ws[ws.length - 1].end : null, words: ws.length };
});

const lowConfidence = out.filter((w) => w.confidence < opts.minConf).map((w) => ({ id: w.id, text: w.text, heard: w.heard, confidence: w.confidence, start: w.start, interpolated: w.interpolated }));

const summary = {
  scriptWords: out.length,
  transcriptWords: transcript.length,
  matched,
  interpolated: out.length - matched,
  extraTranscriptWords: extra,
  matchRate,
  avgConfidence,
  verdict: matchRate >= 0.85 ? "good" : matchRate >= 0.6 ? "check low-confidence words" : matchRate >= 0.3 ? "weak — check transcribe model/language" : "failed — wrong audio, wrong script, or wrong transcribe language",
};

const result = opts.wordsOnly
  ? out.map(({ id, text, start, end }) => ({ id, text, start, end }))
  : {
      tool: "tuberise align-script",
      source: { transcript: path.basename(opts.transcript), script: path.basename(opts.script) },
      summary,
      words: out,
      lines,
      lowConfidence,
    };

const json = JSON.stringify(result, null, 2) + "\n";
if (opts.out) {
  fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
  fs.writeFileSync(opts.out, json, "utf8");
  process.stdout.write(JSON.stringify({ ok: matchRate >= 0.3, out: opts.out, summary }, null, 2) + "\n");
} else {
  process.stdout.write(json);
}
if (opts.pretty) {
  process.stderr.write(`Aligned ${matched}/${out.length} script words (match rate ${matchRate}, avg confidence ${avgConfidence}); ${lowConfidence.length} low-confidence. Verdict: ${summary.verdict}\n`);
}
process.exit(matchRate >= 0.3 ? 0 : 1);
