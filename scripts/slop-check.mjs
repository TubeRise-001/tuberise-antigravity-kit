#!/usr/bin/env node
// slop-check.mjs — Tube Rise Antigravity Kit
// Offline, zero-dependency static linter that catches "AI slop" and non-deterministic
// patterns in HyperFrames scenes (HTML / CSS / JS).
//
// Output: JSON (default) or --pretty text with file:line:col. Exit 1 when any error is found
// (or any warning with --strict), 0 when clean, 2 on bad arguments.
//
// Suppress a single line on purpose by adding the text  slop-check-ignore  in a comment on it.
//
// License: CC BY-NC-SA 4.0 — Tube Rise (@TubeRise-001)

import fs from "node:fs";
import path from "node:path";

const HELP = `slop-check.mjs — anti-AI-slop + determinism linter for HyperFrames scenes

Usage:
  node slop-check.mjs [paths...] [options]

  paths            Files or folders to scan (default: current folder).
                   Scans .html .htm .css .js .mjs .jsx .ts .tsx
                   Skips node_modules, .git, .hyperframes, renders, dist, build.

Options:
  --pretty         Human-readable "file:line:col  severity  rule  message" output
  --strict         Exit 1 on warnings too (not only errors)
  --ignore <list>  Comma-separated rule ids to skip (e.g. --ignore buzzword,emoji)
  --list-rules     Print every rule id with its severity and exit
  -h, --help       Show this help

Per-line opt-out: put  slop-check-ignore  in a comment on that line.

Layout warnings (whole composition, never errors):
  eyebrow-label-spam  4+ small uppercase / badge labels across the scanned files
  text-box-scenes     3+ scenes (and at least half of the text scenes) that are only text
                      inside bordered/rounded boxes, with no <video>, <img> or drawn <svg>
  Scan the whole project folder so these see every scene.

Exit codes: 0 clean (or warnings only), 1 errors found (or warnings with --strict),
2 bad arguments or unreadable path.`;

// ---------------------------------------------------------------- rules metadata
const RULES = {
  "dead-black": { severity: "error", fix: "Use a tinted near-black such as #0E0F12 or a near-black in the brand hue. (Black inside <mask>, <clipPath> or mask-image is allowed.)" },
  "saas-gradient": { severity: "error", fix: "Replace the purple/cyan gradient with the brand palette (one hue family, value-based depth)." },
  "rainbow-gradient": { severity: "warning", fix: "Limit gradients to one hue family from the brand palette." },
  "infinite-repeat": { severity: "error", fix: "Use a finite repeat that ends with the scene; never repeat: -1." },
  "nondeterministic": { severity: "error", fix: "Drive everything from the paused GSAP timeline; use a seeded hash instead of Math.random()." },
  "css-animation": { severity: "error", fix: "Move the motion into the paused GSAP timeline (CSS animations do not seek)." },
  "css-transition": { severity: "warning", fix: "Avoid CSS transitions on rendered elements; animate with the timeline." },
  "media-playback": { severity: "error", fix: "Never call .play()/.pause() or set .currentTime; HyperFrames owns media playback." },
  "thin-weight": { severity: "error", fix: "Use font-weight 400 or more (500+ for body on video)." },
  "linear-spatial": { severity: "error", fix: "Use power2/power3.out for UI or sine.inOut for camera moves; linear only for opacity/texture." },
  "cartoon-ease": { severity: "warning", fix: "Avoid bounce/elastic/large back overshoot by default; use power3.out." },
  "filter-on-footage": { severity: "error", fix: "Use `npx hyperframes media-treatment` for grades/blur/grain on video, not CSS filter." },
  "glassmorphism-spam": { severity: "error", fix: "Keep at most 2 backdrop-filter panels per file, only where there is a real reason." },
  "neon-overload": { severity: "warning", fix: "Use glow on one focal element at most; remove neon borders elsewhere." },
  "identical-fade-up": { severity: "warning", fix: "Vary entrances by role: mask reveal for titles, slide for panels, scale for cards." },
  "buzzword": { severity: "warning", fix: "Replace with plain, specific words from the creator's script." },
  "emoji-spam": { severity: "error", fix: "Use real verified logos, simple line icons, or nothing — not emoji as icons." },
  "emoji": { severity: "warning", fix: "Prefer a real icon or plain text over emoji in on-screen graphics." },
  "placeholder-content": { severity: "error", fix: "Never ship placeholder or fake content; ask the user for the real asset or text." },
  "audio-missing-id": { severity: "error", fix: "Give every <audio> an id (the mixer ignores id-less audio; the render is silent)." },
  "video-audio-flag": { severity: "error", fix: "Add `muted playsinline` or data-has-audio=\"true\" to every <video>." },
  "video-layout-animation": { severity: "error", fix: "Animate transform (x, y, scale) on a wrapper, never width/height/top/left on <video>." },
  "eyebrow-label-spam": { severity: "warning", fix: "Keep small uppercase labels only where they add information (a chapter number, a source); let the visual or the title carry the beat." },
  "text-box-scenes": { severity: "warning", fix: "Ask what the viewer needs to SEE: a real recording, a verified logo, an animated SVG diagram, full-bleed kinetic type or a quiet moment — not the same bordered text box." },
};

// Project-level findings are collected while scanning and evaluated at the end.
const project = { cssUpperClasses: new Set(), cardClasses: new Set(), labels: [], segments: [] };
// Class names that almost always mean an eyebrow/badge label …
const EYEBROW_STRONG = /(^|[-_])(eyebrow|kicker|overline|pretitle|pre-title|supertitle|super-title|badge|pill|chip|tagline)([-_]|$)/i;
// … and generic ones that count only when the label is also styled uppercase.
const EYEBROW_WEAK = /(^|[-_])(label|tag|category|section-label|caption-top)([-_]|$)/i;

const BUZZWORDS = [
  "unlock", "unleash", "supercharge", "revolutionize", "revolutionise", "game-changer", "game changer",
  "seamless", "seamlessly", "cutting-edge", "cutting edge", "next-level", "next level", "elevate your",
  "harness the power", "in today's fast-paced world", "fast-paced world", "dive in", "dive into", "delve",
  "transformative", "empower", "synergy", "skyrocket", "10x your", "level up your", "ultimate guide",
];

const PLACEHOLDERS = [
  /lorem ipsum/i, /\bdolor sit amet\b/i, /\byour logo\b/i, /\bcompany name\b/i, /\bplaceholder\b/i,
  /\bacme (inc|corp)\b/i, /\bjohn doe\b/i, /\bjane doe\b/i, /\b123[- ]?456[- ]?7890\b/, /\bexample\.com\b/i,
];

// ---------------------------------------------------------------- args
const argv = process.argv.slice(2);
const opts = { pretty: false, strict: false, ignore: new Set(), paths: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "-h" || a === "--help") { process.stdout.write(HELP + "\n"); process.exit(0); }
  else if (a === "--pretty") opts.pretty = true;
  else if (a === "--strict") opts.strict = true;
  else if (a === "--list-rules") {
    for (const [id, r] of Object.entries(RULES)) process.stdout.write(`${id.padEnd(24)} ${r.severity}\n`);
    process.exit(0);
  } else if (a === "--ignore") {
    const v = argv[++i];
    if (!v) bad("--ignore needs a comma-separated list of rule ids");
    for (const id of v.split(",").map((s) => s.trim()).filter(Boolean)) {
      if (!RULES[id]) bad(`Unknown rule id in --ignore: ${id} (see --list-rules)`);
      opts.ignore.add(id);
    }
  } else if (a.startsWith("--")) bad(`Unknown option: ${a}\nRun with --help to see options.`);
  else opts.paths.push(a);
}
if (opts.paths.length === 0) opts.paths.push(".");

function bad(msg) { process.stderr.write(msg + "\n"); process.exit(2); }

// ---------------------------------------------------------------- file discovery
const EXT = new Set([".html", ".htm", ".css", ".js", ".mjs", ".jsx", ".ts", ".tsx"]);
const SKIP_DIRS = new Set(["node_modules", ".git", ".hyperframes", "renders", "dist", "build", ".next", ".cache"]);

function collect(p, out) {
  let st;
  try { st = fs.statSync(p); } catch { bad(`Cannot read path: ${p}`); }
  if (st.isDirectory()) {
    for (const name of fs.readdirSync(p).sort()) {
      if (SKIP_DIRS.has(name)) continue;
      const child = path.join(p, name);
      let cst;
      try { cst = fs.statSync(child); } catch { continue; }
      if (cst.isDirectory()) collect(child, out);
      else if (EXT.has(path.extname(name).toLowerCase())) out.push(child);
    }
  } else if (st.isFile()) out.push(p);
}

const files = [];
for (const p of opts.paths) collect(p, files);

// ---------------------------------------------------------------- masking comments
// Replace comment characters with spaces (newlines kept) so line/col stay correct.
function blank(s) { return s.replace(/[^\n]/g, " "); }

function maskCode(src) {
  // JS/CSS: strip /* */ and // comments, keep strings intact.
  let out = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === "/" && d === "*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      out += blank(src.slice(i, stop));
      i = stop;
    } else if (c === "/" && d === "/" && src[i - 1] !== ":" && src[i - 1] !== "\\") {
      const end = src.indexOf("\n", i);
      const stop = end === -1 ? n : end;
      out += blank(src.slice(i, stop));
      i = stop;
    } else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < n && src[j] !== c) {
        if (src[j] === "\\") j++;
        else if (src[j] === "\n" && c !== "`") break;
        j++;
      }
      out += src.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

function maskHtml(src) {
  // Remove <!-- --> comments, then mask comments inside <script> and <style> blocks.
  let s = src.replace(/<!--[\s\S]*?-->/g, (m) => blank(m));
  s = s.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (_, a, body, b) => a + maskCode(body) + b);
  s = s.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, a, body, b) => a + maskCode(body) + b);
  return s;
}

// Visible-text regions for buzzword/emoji checks: HTML text outside tags, script and style;
// plus quoted strings inside scripts (text set from JS).
function visibleText(masked, isHtml) {
  if (!isHtml) {
    // Only string literals in JS/TS files.
    return masked.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|[^\n]/g, (m, str) => (str ? str : " "));
  }
  let s = masked.replace(/<style\b[\s\S]*?<\/style>/gi, (m) => blank(m));
  s = s.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (_, a, body, b) =>
    blank(a) + body.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|[^\n]/g, (m, str) => (str ? str : " ")) + blank(b));
  s = s.replace(/<[^>]*>/g, (m) => blank(m));
  return s;
}

// ---------------------------------------------------------------- color helpers
const NAMED = {
  purple: "#800080", violet: "#ee82ee", indigo: "#4b0082", magenta: "#ff00ff", fuchsia: "#ff00ff",
  cyan: "#00ffff", aqua: "#00ffff", blue: "#0000ff", teal: "#008080", turquoise: "#40e0d0",
  blueviolet: "#8a2be2", mediumpurple: "#9370db", darkviolet: "#9400d3", deepskyblue: "#00bfff",
  dodgerblue: "#1e90ff", royalblue: "#4169e1", red: "#ff0000", orange: "#ffa500", yellow: "#ffff00",
  lime: "#00ff00", green: "#008000", pink: "#ffc0cb", hotpink: "#ff69b4",
};

function hexToRgb(h) {
  let x = h.replace("#", "");
  if (x.length === 3 || x.length === 4) x = x.slice(0, 3).split("").map((c) => c + c).join("");
  if (x.length === 8) x = x.slice(0, 6);
  if (x.length !== 6) return null;
  return [0, 2, 4].map((k) => parseInt(x.slice(k, k + 2), 16));
}

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function colorsIn(text) {
  const out = [];
  const re = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b|rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)[^)]*\)|hsla?\(\s*(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%[^)]*\)|\b([a-z]+)\b/gi;
  let m;
  while ((m = re.exec(text))) {
    if (m[1]) { const rgb = hexToRgb("#" + m[1]); if (rgb) out.push(rgbToHsl(rgb)); }
    else if (m[2] !== undefined) out.push(rgbToHsl([+m[2], +m[3], +m[4]]));
    else if (m[5] !== undefined) out.push([((+m[5] % 360) + 360) % 360, +m[6] / 100, +m[7] / 100]);
    else if (m[8] && NAMED[m[8].toLowerCase()]) out.push(rgbToHsl(hexToRgb(NAMED[m[8].toLowerCase()])));
  }
  return out;
}

const vivid = ([, s, l]) => s >= 0.35 && l >= 0.15 && l <= 0.85;
const isPurple = (c) => vivid(c) && c[0] >= 250 && c[0] <= 320;
const isCyanBlue = (c) => vivid(c) && c[0] >= 170 && c[0] < 250;

// ---------------------------------------------------------------- scanning
const violations = [];

function makeLineIndex(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  return (index) => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= index) lo = mid; else hi = mid - 1; }
    return { line: lo + 1, column: index - starts[lo] + 1 };
  };
}

function scanFile(file) {
  const raw = fs.readFileSync(file, "utf8");
  const ext = path.extname(file).toLowerCase();
  const isHtml = ext === ".html" || ext === ".htm";
  const isCss = ext === ".css";
  const masked = isHtml ? maskHtml(raw) : maskCode(raw);
  const rawLines = raw.split("\n");
  const pos = makeLineIndex(raw);
  const rel = path.relative(process.cwd(), file) || file;

  const add = (rule, index, message, extra = {}) => {
    if (opts.ignore.has(rule)) return;
    const { line, column } = pos(index);
    const src = rawLines[line - 1] ?? "";
    if (/slop-check-ignore/.test(src)) return;
    violations.push({
      file: rel, line, column, rule, severity: RULES[rule].severity, message,
      excerpt: src.trim().slice(0, 160), fix: RULES[rule].fix, ...extra,
    });
  };

  const each = (re, fn) => { re.lastIndex = 0; let m; while ((m = re.exec(masked))) { fn(m); if (m[0] === "") re.lastIndex++; } };

  // --- dead black
  // Black inside a mask or clip path is a stencil value (black = hidden), never seen on
  // screen, so it is exempt: <mask>…</mask>, <clipPath>…</clipPath>, and CSS/JS mask values.
  const maskRanges = [];
  each(/<(mask|clipPath)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, (m) => maskRanges.push([m.index, m.index + m[0].length]));
  each(/(?:-webkit-)?mask(?:-image|-border(?:-source)?)?\s*:[^;{}"'\n]*|(?:Webkit)?[mM]ask(?:Image)?\s*:\s*["'`][^"'`]*["'`]/g,
    (m) => maskRanges.push([m.index, m.index + m[0].length]));
  const inMask = (i) => maskRanges.some(([a, b]) => i >= a && i < b);
  const black = (index, message) => { if (!inMask(index)) add("dead-black", index, message); };
  each(/#(?:000000|000)(?![0-9a-f])/gi, (m) => black(m.index, `Dead black ${m[0]} — looks flat and crushes after compression.`));
  each(/rgba?\(\s*0\s*[, ]\s*0\s*[, ]\s*0\s*(?:[,/]\s*(1(?:\.0+)?|100%)\s*)?\)/gi, (m) => {
    const hasAlpha = /,\s*[\d.]+%?\s*\)|\/\s*[\d.]+%?\s*\)/.test(m[0]);
    if (!hasAlpha || m[1]) black(m.index, `Dead black ${m[0]}.`);
  });
  each(/(?:^|[;{\s"'])(?:background(?:-color)?|color|fill|--[\w-]+)\s*:\s*black\b/gi, (m) =>
    black(m.index + m[0].search(/black/i), "Dead black keyword `black`."));

  // --- gradients
  each(/(?:repeating-)?(?:linear|radial|conic)-gradient\(/gi, (m) => {
    // capture balanced parentheses
    let depth = 0, j = m.index + m[0].length - 1;
    for (; j < masked.length; j++) {
      if (masked[j] === "(") depth++;
      else if (masked[j] === ")") { depth--; if (depth === 0) break; }
    }
    const body = masked.slice(m.index, j + 1);
    const cols = colorsIn(body.replace(/^[a-z-]+gradient\(/i, ""));
    const hasPurple = cols.some(isPurple);
    const hasCyan = cols.some(isCyanBlue);
    if (hasPurple && hasCyan) add("saas-gradient", m.index, "Generic purple→cyan/blue \"SaaS\" gradient.");
    else {
      const hues = cols.filter(vivid).map((c) => c[0]);
      if (hues.length >= 3) {
        const sorted = [...hues].sort((a, b) => a - b);
        let maxGap = 360 - sorted[sorted.length - 1] + sorted[0];
        for (let k = 1; k < sorted.length; k++) maxGap = Math.max(maxGap, sorted[k] - sorted[k - 1]);
        if (360 - maxGap > 180) add("rainbow-gradient", m.index, "Multi-hue / rainbow gradient spanning more than 180° of hue.");
      }
    }
  });

  // --- determinism
  each(/repeat\s*:\s*-\s*1\b/g, (m) => add("infinite-repeat", m.index, "Infinite loop (repeat: -1) breaks seek-based rendering."));
  each(/\b(Math\.random|setTimeout|setInterval|requestAnimationFrame|Date\.now|performance\.now)\s*\(/g, (m) =>
    add("nondeterministic", m.index, `${m[1]}() is not deterministic under frame-by-frame seeking.`));
  each(/@(?:-webkit-)?keyframes\b/g, (m) => add("css-animation", m.index, "CSS @keyframes animation."));
  each(/(?:^|[;{\s"'])animation(?:-name)?\s*:\s*(?!none\b)[^;"'}\n]+/gi, (m) => add("css-animation", m.index + m[0].search(/animation/i), "CSS animation property."));
  each(/(?:^|[;{\s"'])transition\s*:\s*(?!none\b)[^;"'}\n]+/gi, (m) => add("css-transition", m.index + m[0].search(/transition/i), "CSS transition on an element."));
  each(/\.\s*(play|pause)\s*\(\s*\)|\.currentTime\s*=(?!=)/g, (m) => add("media-playback", m.index, `Direct media control (${m[0].trim()}).`));

  // --- typography
  each(/font-weight\s*:\s*(\d{3})\b|fontWeight\s*:\s*["']?(\d{3})\b|font-weight\s*:\s*(lighter)\b/gi, (m) => {
    const w = m[1] || m[2];
    if (m[3] || Number(w) < 400) add("thin-weight", m.index, `Thin font weight ${w || m[3]} disappears on phones and after compression.`);
  });
  each(/wght@([\d;.,]+)/g, (m) => {
    const weights = m[1].split(/[;,]/).map((x) => Number(x.split("..")[0])).filter(Number.isFinite);
    if (weights.some((w) => w < 400)) add("thin-weight", m.index, `Font URL requests thin weights (${m[1]}).`);
  });

  // --- motion
  each(/ease\s*:\s*["'](none|linear|Linear\.easeNone|power0(?:\.\w+)?)["']/g, (m) => {
    // Find the enclosing { ... } of this tween vars object.
    const open = masked.lastIndexOf("{", m.index);
    const close = masked.indexOf("}", m.index);
    const obj = open !== -1 && close !== -1 ? masked.slice(open, close + 1) : masked.slice(Math.max(0, m.index - 200), m.index + 200);
    if (/\b(x|y|xPercent|yPercent|scale|scaleX|scaleY|rotation|rotate|left|top|right|bottom|z|motionPath)\s*:/.test(obj)) {
      add("linear-spatial", m.index, `Linear ease ("${m[1]}") on spatial movement looks robotic.`);
    }
  });
  each(/ease\s*:\s*["'](bounce|elastic)[\w.()\d, ]*["']/gi, (m) => add("cartoon-ease", m.index, `Cartoon ease ${m[1]}.`));
  each(/ease\s*:\s*["']back\.\w+\(\s*([\d.]+)\s*\)["']/g, (m) => {
    if (Number(m[1]) > 1.7) add("cartoon-ease", m.index, `Large back overshoot (${m[1]}).`);
  });

  // identical fade-up: the same {opacity:0, y:N} "from" signature used 5+ times
  const sig = new Map();
  each(/\{\s*(?:opacity\s*:\s*0\s*,\s*y\s*:\s*(-?\d+)|y\s*:\s*(-?\d+)\s*,\s*opacity\s*:\s*0)\s*[,}]/g, (m) => {
    const y = m[1] ?? m[2];
    if (!sig.has(y)) sig.set(y, []);
    sig.get(y).push(m.index);
  });
  for (const [y, idxs] of sig) {
    if (idxs.length >= 5) add("identical-fade-up", idxs[0], `Identical fade-up (opacity 0, y ${y}) used ${idxs.length} times in this file.`, { count: idxs.length });
  }

  // --- surfaces
  const glass = [];
  each(/backdrop-filter\s*:\s*(?!none\b)[^;"'}\n]*blur/gi, (m) => glass.push(m.index));
  each(/backdropFilter\s*:\s*["'][^"']*blur/g, (m) => glass.push(m.index));
  if (glass.length >= 3) add("glassmorphism-spam", glass[0], `Decorative glassmorphism used ${glass.length} times in this file.`, { count: glass.length });

  const neon = [];
  each(/(?:box|text)-shadow\s*:[^;"'}\n]*?\b0(?:px)?\s+0(?:px)?\s+(\d{2,})px[^;"'}\n]*/gi, (m) => {
    const cols = colorsIn(m[0]);
    if (Number(m[1]) >= 12 && cols.some(vivid)) neon.push(m.index);
  });
  if (neon.length >= 4) add("neon-overload", neon[0], `Neon glow used ${neon.length} times in this file.`, { count: neon.length });

  // filter on footage: CSS rules whose selector targets video, or inline style on <video>
  if (isHtml || isCss) {
    each(/([^{}]*\bvideo\b[^{}]*)\{([^}]*)\}/gi, (m) => {
      const selector = m[1];
      if (/@media|@supports/.test(selector)) return;
      const f = m[2].search(/(?:^|[;\s])filter\s*:\s*(?!none\b)/i);
      if (f !== -1) add("filter-on-footage", m.index + m[1].length + 1 + f, "CSS filter on a <video>.");
      const lay = m[2].search(/(?:^|[;\s])transition\s*:[^;]*(width|height|top|left)/i);
      if (lay !== -1) add("video-layout-animation", m.index + m[1].length + 1 + lay, "Layout properties animated on <video>.");
    });
  }

  // --- media tags
  if (isHtml) {
    each(/<audio\b[^>]*>/gi, (m) => {
      if (!/\sid\s*=\s*["']?[^\s"'>]+/i.test(m[0])) add("audio-missing-id", m.index, "<audio> without an id.");
    });
    each(/<video\b[^>]*>/gi, (m) => {
      const t = m[0];
      if (!/\bmuted\b/i.test(t) && !/data-has-audio\s*=\s*["']?true/i.test(t)) add("video-audio-flag", m.index, "<video> is neither muted nor marked data-has-audio=\"true\".");
      if (/style\s*=\s*["'][^"']*\bfilter\s*:/i.test(t)) add("filter-on-footage", m.index, "Inline CSS filter on a <video>.");
    });
  }
  // GSAP tweens that target a video element with layout props
  each(/\.(?:to|from|fromTo|set)\(\s*["'`][^"'`]*\bvideo\b[^"'`]*["'`]\s*,([^)]*)\)/g, (m) => {
    if (/\b(width|height|top|left)\s*:/.test(m[1])) add("video-layout-animation", m.index, "Tween animates width/height/top/left on a <video>.");
    if (/\bfilter\s*:/.test(m[1])) add("filter-on-footage", m.index, "Tween animates CSS filter on a <video>.");
  });

  // --- collect data for project-level layout checks
  collectLayout(masked, rel, pos, isHtml, isCss);

  // --- visible text: buzzwords, placeholders, emoji
  if (!isCss) {
    const vis = visibleText(masked, isHtml);
    const lower = vis.toLowerCase();
    for (const w of BUZZWORDS) {
      const re = new RegExp(`(^|[^a-z])${w.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&").replace(/ /g, "\\s+")}(?![a-z])`, "g");
      let m;
      while ((m = re.exec(lower))) add("buzzword", m.index + m[1].length, `AI buzzword "${w}".`);
    }
    for (const re of PLACEHOLDERS) {
      const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
      let m;
      while ((m = g.exec(vis))) add("placeholder-content", m.index, `Placeholder/fake content "${m[0]}".`);
    }
    const emojiRe = /\p{Extended_Pictographic}/gu;
    const emojis = [];
    let em;
    while ((em = emojiRe.exec(vis))) {
      // ignore ©, ®, ™ which are Extended_Pictographic but typographic
      if (/[\u00a9\u00ae\u2122]/.test(em[0])) continue;
      emojis.push(em.index);
    }
    if (emojis.length >= 3) add("emoji-spam", emojis[0], `Emoji used as icons ${emojis.length} times in this file.`, { count: emojis.length });
    else for (const i of emojis) add("emoji", i, "Emoji in on-screen text.");
  }
}

// ---------------------------------------------------------------- layout (slide-deck) checks
const classesOf = (attrs) => ((attrs.match(/\bclass\s*=\s*["']([^"']*)["']/i) || [])[1] || "").split(/\s+/).filter(Boolean);
const styleOf = (attrs) => (attrs.match(/\bstyle\s*=\s*["']([^"']*)["']/i) || [])[1] || "";

function isCardDecl(body) {
  const bg = /(?:^|[;\s{])background(?:-color)?\s*:\s*(?!\s*(?:none|transparent|inherit|initial|unset)\b)[^;]+/i.test(body);
  const border = /(?:^|[;\s{])border(?:-(?:top|right|bottom|left))?\s*:\s*(?!\s*(?:none|0)\b)[^;]*\d/i.test(body);
  const radius = /border-radius\s*:\s*(\d+(?:\.\d+)?)(px|rem|em|%)/i.exec(body);
  const rounded = radius && (radius[2] === "px" ? Number(radius[1]) >= 6 : Number(radius[1]) > 0.3);
  const shadow = /box-shadow\s*:\s*(?!\s*none\b)/i.test(body);
  return bg && (border || rounded || shadow);
}

function cssRules(css, fn) {
  const re = /([^{}@]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) fn(m[1].trim(), m[2]);
}

function lastCompoundClasses(selector) {
  return selector.split(",").flatMap((s) => {
    const last = s.trim().split(/[\s>+~]+/).pop() || "";
    return [...last.matchAll(/\.([\w-]+)/g)].map((x) => x[1]);
  });
}

function elementEnd(src, openIndex, tag) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
  re.lastIndex = openIndex;
  let depth = 0, m;
  while ((m = re.exec(src))) {
    if (m[0].endsWith("/>")) { if (depth === 0) return m.index + m[0].length; continue; }
    depth += m[1] ? -1 : 1;
    if (depth === 0) return m.index + m[0].length;
  }
  return src.length;
}

function isCapsLabel(text) {
  const t = text.replace(/&[a-z]+;|&#\d+;/gi, " ").trim();
  const letters = t.replace(/[^\p{L}]/gu, "");
  if (letters.length < 4 || t.length > 40) return false;
  if (letters !== letters.toUpperCase() || letters === letters.toLowerCase()) return false;
  const words = t.split(/\s+/).filter(Boolean);
  return words.length <= 5 && (words.length >= 2 || letters.length >= 5);
}

function collectLayout(masked, rel, pos, isHtml, isCss) {
  // CSS rules (from <style> blocks or .css files): uppercase classes and card-like classes.
  const cssText = isCss ? masked : [...masked.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  cssRules(cssText, (sel, body) => {
    const cls = lastCompoundClasses(sel);
    // Eyebrow signature: uppercase + tracking, or uppercase at a small size (not a big title).
    if (/text-transform\s*:\s*uppercase/i.test(body)) {
      const size = /font-size\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);
      const tracked = /letter-spacing\s*:\s*(?:0?\.\d+|[1-9][\d.]*)(?:em|px|rem)/i.test(body);
      if (tracked || !size || Number(size[1]) < 56) cls.forEach((c) => project.cssUpperClasses.add(c));
    }
    if (isCardDecl(body)) cls.forEach((c) => project.cardClasses.add(c));
  });
  if (!isHtml) return;

  const body = masked.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, " "));

  // Label candidates: element + its first direct text (text inside SVG diagrams is skipped:
  // axis and node labels are real information, not eyebrow badges).
  const svgRanges = [...body.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)].map((x) => [x.index, x.index + x[0].length]);
  const tagRe = /<([a-z][\w-]*)\b([^>]*)>([^<]*)/gi;
  let m;
  while ((m = tagRe.exec(body))) {
    const tag = m[1].toLowerCase();
    if (["title", "script", "style", "option", "code", "pre"].includes(tag)) continue;
    if (svgRanges.some(([a, b]) => m.index > a && m.index < b)) continue;
    const text = m[3].trim();
    if (!text) continue;
    project.labels.push({ file: rel, index: m.index, ...pos(m.index), text: text.slice(0, 40), classes: classesOf(m[2]), inlineUpper: /text-transform\s*:\s*uppercase/i.test(styleOf(m[2])) });
  }

  // Scene segments: leaf elements with data-composition-id or a "scene" class.
  const segRe = /<([a-z][\w-]*)\b([^>]*(?:data-composition-id\s*=|class\s*=\s*["'][^"']*\bscene\b)[^>]*)>/gi;
  const segs = [];
  while ((m = segRe.exec(body))) {
    const end = elementEnd(body, m.index, m[1]);
    const idm = m[2].match(/\b(?:data-composition-id|id)\s*=\s*["']([^"']+)["']/i);
    segs.push({ start: m.index, end, id: idm ? idm[1] : `scene@${pos(m.index).line}` });
  }
  const leaves = segs.filter((s) => !segs.some((o) => o !== s && o.start > s.start && o.end <= s.end));
  const list = leaves.length ? leaves : [{ start: 0, end: body.length, id: rel }];
  for (const s of list) {
    const html = body.slice(s.start, s.end);
    const svgs = [...html.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)].map((x) => x[0]);
    const meaningfulSvg = svgs.some((svg) => !/feTurbulence/i.test(svg) && (svg.match(/<(path|circle|rect|line|polyline|polygon|ellipse|use|image|text)\b/gi) || []).length >= 3);
    const hasVisual = /<(video|img|canvas|picture|iframe|object|lottie-player)\b/i.test(html) || meaningfulSvg || /background(?:-image)?\s*:[^;"']*url\(/i.test(html);
    const text = html.replace(/<[^>]*>/g, " ").replace(/&[a-z]+;/gi, " ").replace(/\s+/g, " ").trim();
    const cardEls = [...html.matchAll(/<[a-z][\w-]*\b([^>]*)>/gi)].map((x) => x[1]);
    project.segments.push({ file: rel, id: s.id, ...pos(s.start), hasVisual, hasText: text.length >= 2, cardEls });
  }
}

function evaluateLayout() {
  // Eyebrow / badge label spam across the composition.
  const labels = project.labels.filter((l) => {
    const short = l.text.split(/\s+/).length <= 5 && l.text.length <= 40;
    const utilityUpper = l.classes.includes("uppercase") && l.classes.some((c) => /^(tracking-|text-(xs|sm|base|lg|xl)$)/.test(c));
    const upperStyled = l.inlineUpper || utilityUpper || l.classes.some((c) => project.cssUpperClasses.has(c));
    const strong = l.classes.some((c) => EYEBROW_STRONG.test(c));
    const weak = l.classes.some((c) => EYEBROW_WEAK.test(c));
    return (short && (strong || upperStyled || (weak && isCapsLabel(l.text)))) || isCapsLabel(l.text);
  });
  if (labels.length >= 4 && !opts.ignore.has("eyebrow-label-spam")) {
    const first = labels[0];
    const samples = [...new Set(labels.map((l) => l.text))].slice(0, 8);
    violations.push({
      file: first.file, line: first.line, column: first.column, rule: "eyebrow-label-spam", severity: "warning",
      message: `${labels.length} small uppercase/badge labels across the composition (${samples.map((s) => `"${s}"`).join(", ")}). Reads like a slide deck.`,
      excerpt: first.text, fix: RULES["eyebrow-label-spam"].fix, count: labels.length, samples,
      locations: labels.slice(0, 20).map((l) => `${l.file}:${l.line}`),
    });
  }

  // Scenes that are only text inside bordered boxes, with no visual object.
  const isUtilityCard = (cls) => cls.some((c) => /^rounded(-(md|lg|xl|2xl|3xl|\[.+\]))?$/.test(c)) && cls.some((c) => /^bg-/.test(c)) && cls.some((c) => /^(border|shadow)(-|$)/.test(c));
  const isCard = (attrs) => { const cls = classesOf(attrs); return cls.some((c) => project.cardClasses.has(c)) || isUtilityCard(cls) || isCardDecl(styleOf(attrs)); };
  const textScenes = project.segments.filter((s) => s.hasText);
  const boxOnly = textScenes.filter((s) => !s.hasVisual && s.cardEls.some(isCard));
  if (boxOnly.length >= 3 && boxOnly.length / Math.max(1, textScenes.length) >= 0.5 && !opts.ignore.has("text-box-scenes")) {
    const first = boxOnly[0];
    violations.push({
      file: first.file, line: first.line, column: first.column, rule: "text-box-scenes", severity: "warning",
      message: `${boxOnly.length} of ${textScenes.length} scenes are only text inside bordered boxes, with no video, image or drawn SVG (${boxOnly.slice(0, 6).map((s) => s.id).join(", ")}).`,
      excerpt: "", fix: RULES["text-box-scenes"].fix, count: boxOnly.length,
      locations: boxOnly.map((s) => `${s.file}:${s.line} (${s.id})`),
    });
  }
}

for (const f of files) {
  try { scanFile(f); } catch (e) { bad(`Failed to scan ${f}: ${e.message}`); }
}
evaluateLayout();

violations.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column);
const errors = violations.filter((v) => v.severity === "error").length;
const warnings = violations.filter((v) => v.severity === "warning").length;
const failed = errors > 0 || (opts.strict && warnings > 0);

const byRule = {};
for (const v of violations) byRule[v.rule] = (byRule[v.rule] || 0) + 1;

if (opts.pretty) {
  const lines = violations.map((v) => `${v.file}:${v.line}:${v.column}  ${v.severity.padEnd(7)}  ${v.rule.padEnd(22)}  ${v.message}`);
  lines.push("");
  lines.push(`${files.length} file(s) scanned · ${errors} error(s) · ${warnings} warning(s) → ${failed ? "FAIL" : "PASS"}`);
  process.stdout.write(lines.join("\n") + "\n");
} else {
  process.stdout.write(JSON.stringify({
    tool: "tuberise slop-check",
    ok: !failed,
    strict: opts.strict,
    scanned: files.length,
    files: files.map((f) => path.relative(process.cwd(), f) || f),
    summary: { errors, warnings, byRule },
    violations,
  }, null, 2) + "\n");
}

process.exit(failed ? 1 : 0);
