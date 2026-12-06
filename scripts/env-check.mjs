#!/usr/bin/env node
// env-check.mjs — Tube Rise Antigravity Kit
// Cross-platform (Windows / macOS / Linux) environment checker for HyperFrames work.
// Zero dependencies. Prints clean JSON. Exit 0 when every required tool passes, 1 otherwise.
//
// Checks: OS, shell, Node.js (>= 22.19), FFmpeg (>= 5), FFprobe (>= 5), npx, git,
// and HyperFrames (>= 0.10.12) via the local npx cache (no download unless --install-check).
//
// License: CC BY-NC-SA 4.0 — Tube Rise (@TubeRise-001)

import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

const HELP = `env-check.mjs — check tools needed for the Tube Rise kit + HyperFrames

Usage:
  node env-check.mjs [options]

Options:
  --pretty           Human-readable table instead of JSON
  --skip-hyperframes Do not check the HyperFrames CLI version
  --install-check    Allow npx to download HyperFrames to read its version (slower)
  --timeout <ms>     Per-command timeout (default 20000)
  -h, --help         Show this help

PATH repair:
  Desktop apps often start with a short PATH (no /opt/homebrew/bin, /usr/local/bin or the
  Windows Node/FFmpeg folders), so tools exit with 127. This script also looks in those
  folders, uses them for its checks, and prints a "path.fix" with a this-session line and a
  permanent fix. If \`node\` itself is not found, run this script with node's full path:
    macOS:   /opt/homebrew/bin/node env-check.mjs   (or /usr/local/bin/node)
    Windows: & "C:\\Program Files\\nodejs\\node.exe" env-check.mjs

Output (JSON):
  { ok, os: {platform, release, arch, shell, packageManager, home},
    path: { repaired, toolsFoundOnlyOutsidePath, addedDirs, fix: {thisSession, permanent} },
    checks: { node, ffmpeg, ffprobe, npx, git, hyperframes },
    transcription: { ready, method, note, whisper, cmake, cxxCompiler, missing, fallbacks },
    memoryDir: { path, exists, brandProfile, learnedRules },
    hints: [ ...OS-specific install commands for anything missing ] }

Transcription (whisper.cpp for \`hyperframes transcribe\`) is reported but never changes
\`ok\`: there are fallbacks (prebuilt whisper-cli, importing .srt/.vtt, Parakeet for English).

Exit codes: 0 = all required tools OK, 1 = something required is missing or too old,
2 = bad arguments.`;

const REQUIRED = {
  node: "22.19.0",
  ffmpeg: "5.0.0",
  ffprobe: "5.0.0",
  hyperframes: "0.10.12",
};

// ---------- args ----------
const args = process.argv.slice(2);
const opts = { pretty: false, skipHf: false, installCheck: false, timeout: 20000 };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "-h" || a === "--help") {
    process.stdout.write(HELP + "\n");
    process.exit(0);
  } else if (a === "--pretty") opts.pretty = true;
  else if (a === "--skip-hyperframes") opts.skipHf = true;
  else if (a === "--install-check") opts.installCheck = true;
  else if (a === "--timeout") {
    const v = Number(args[++i]);
    if (!Number.isFinite(v) || v <= 0) fail(`--timeout needs a positive number`);
    opts.timeout = v;
  } else fail(`Unknown option: ${a}\nRun with --help to see options.`);
}

function fail(msg) {
  process.stderr.write(msg + "\n");
  process.exit(2);
}

// ---------- helpers ----------
const platform = process.platform; // 'darwin' | 'win32' | 'linux' | ...
const isWin = platform === "win32";

// ---------- PATH repair ----------
// Desktop apps (Antigravity, VS Code forks) often start with a minimal PATH that lacks
// /opt/homebrew/bin, /usr/local/bin or the Windows Node/FFmpeg folders. Then `node`, `npx`
// and `ffmpeg` exit with 127 ("command not found") even though they are installed.
// We look in the usual install folders, add the ones that exist, and report a fix.
const PATH_KEY = isWin ? Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") || "Path" : "PATH";
const originalPath = process.env[PATH_KEY] || "";
const sep = path.delimiter;

function existingDirs(list) {
  return list.filter(Boolean).filter((d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } });
}

function globDirs(parent, test, child = "") {
  try {
    return fs.readdirSync(parent).filter(test).sort().reverse().map((n) => path.join(parent, n, child));
  } catch { return []; }
}

function commonBinDirs() {
  const home = os.homedir();
  if (platform === "darwin" || platform === "linux") {
    return existingDirs([
      "/opt/homebrew/bin", "/opt/homebrew/sbin", "/usr/local/bin", "/opt/local/bin",
      "/home/linuxbrew/.linuxbrew/bin", "/snap/bin",
      path.join(home, ".volta", "bin"), path.join(home, ".local", "bin"),
      path.join(home, ".local", "share", "fnm", "aliases", "default", "bin"),
      ...globDirs(path.join(home, ".nvm", "versions", "node"), (n) => /^v\d/.test(n), "bin").slice(0, 1),
      path.dirname(process.execPath),
    ]);
  }
  if (isWin) {
    const pf = process.env.ProgramFiles || "C:\\Program Files";
    const pf86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
    const local = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
    const roaming = process.env.APPDATA || path.join(home, "AppData", "Roaming");
    const wingetPkgs = path.join(local, "Microsoft", "WinGet", "Packages");
    const ffmpegWinget = globDirs(wingetPkgs, (n) => /^Gyan\.FFmpeg/i.test(n))
      .flatMap((d) => globDirs(d, (n) => /^ffmpeg-/i.test(n), "bin"));
    return existingDirs([
      path.join(pf, "nodejs"), path.join(pf86, "nodejs"),
      path.join(local, "Microsoft", "WinGet", "Links"),
      ...ffmpegWinget,
      "C:\\ffmpeg\\bin", path.join(pf, "ffmpeg", "bin"),
      path.join(process.env.ProgramData || "C:\\ProgramData", "chocolatey", "bin"),
      path.join(home, "scoop", "shims"),
      path.join(roaming, "npm"),
      path.join(local, "Volta", "bin"), path.join(pf, "Volta"),
      path.join(pf, "Git", "cmd"),
      path.dirname(process.execPath),
    ]);
  }
  return [];
}

const norm = (d) => (isWin ? d.toLowerCase().replace(/\\+$/, "") : d.replace(/\/+$/, ""));
const currentDirs = new Set(originalPath.split(sep).filter(Boolean).map(norm));
const addedDirs = commonBinDirs().filter((d) => !currentDirs.has(norm(d)));
const uniqueAdded = [...new Map(addedDirs.map((d) => [norm(d), d])).values()];
if (uniqueAdded.length) process.env[PATH_KEY] = [...uniqueAdded, originalPath].filter(Boolean).join(sep);

function whichIn(dirs, name) {
  const exts = isWin ? (process.env.PATHEXT || ".EXE;.CMD;.BAT").split(";").map((e) => e.toLowerCase()) : [""];
  for (const d of dirs) {
    for (const e of exts) {
      const f = path.join(d, name + e);
      try { if (fs.statSync(f).isFile()) return f; } catch { /* keep looking */ }
    }
  }
  return null;
}

function run(cmd, cmdArgs, timeout = opts.timeout) {
  // On Windows, npx/npm are .cmd shims and need a shell to resolve.
  const needsShell = isWin && /^(npx|npm)$/i.test(cmd);
  const res = spawnSync(cmd, cmdArgs, {
    encoding: "utf8",
    timeout,
    shell: needsShell,
    windowsHide: true,
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  });
  if (res.error) return { ok: false, error: res.error.code || res.error.message, out: "" };
  return { ok: res.status === 0, status: res.status, out: `${res.stdout || ""}\n${res.stderr || ""}` };
}

function parseVersion(text) {
  if (!text) return null;
  // Matches 7.1, 6.1.1, 22.19.0, n7.0, 2026-12-01 git builds are ignored
  const m = String(text).match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return null;
  return `${m[1]}.${m[2]}.${m[3] ?? "0"}`;
}

function cmpVersion(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

function versionCheck(name, version, min, required = true, extra = {}) {
  if (!version) return { found: false, version: null, min, required, ok: !required, ...extra };
  const ok = min ? cmpVersion(version, min) >= 0 : true;
  return { found: true, version, min: min || null, required, ok, ...extra };
}

function findCachedHyperframes() {
  const candidates = [];
  const local = path.join(process.cwd(), "node_modules", "hyperframes", "package.json");
  candidates.push({ file: local, where: "project node_modules" });
  const cacheRoots = [
    process.env.npm_config_cache,
    isWin && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "npm-cache") : null,
    path.join(os.homedir(), ".npm"),
  ].filter(Boolean);
  for (const root of cacheRoots) {
    const npxDir = path.join(root, "_npx");
    let entries = [];
    try { entries = fs.readdirSync(npxDir); } catch { continue; }
    for (const e of entries) {
      candidates.push({ file: path.join(npxDir, e, "node_modules", "hyperframes", "package.json"), where: "npx cache" });
    }
  }
  let best = null;
  for (const c of candidates) {
    try {
      const v = parseVersion(JSON.parse(fs.readFileSync(c.file, "utf8")).version);
      if (v && (!best || cmpVersion(v, best.version) > 0)) best = { version: v, where: c.where };
    } catch { /* not there */ }
  }
  return best;
}

function detectShell() {
  if (isWin) {
    // PSModulePath with "WindowsPowerShell" and no PS7 marker suggests PowerShell 5.1.
    const psmp = process.env.PSModulePath || "";
    if (process.env.PSExecutionPolicyPreference !== undefined || psmp) {
      return /PowerShell\\7|powershell\\7/i.test(psmp) ? "powershell-7" : "powershell-5.1";
    }
    return process.env.ComSpec ? path.basename(process.env.ComSpec).toLowerCase() : "cmd";
  }
  if (process.env.SHELL) return path.basename(process.env.SHELL);
  return platform === "darwin" ? "zsh (macOS default)" : "sh";
}

function detectLinuxPm() {
  for (const pm of ["apt", "dnf", "pacman", "zypper"]) {
    const r = run(pm, ["--version"], 5000);
    if (r.ok) return pm;
  }
  return null;
}

function packageManager() {
  if (platform === "darwin") {
    const r = run("brew", ["--version"], 8000);
    return { name: "brew", found: r.ok, version: r.ok ? parseVersion(r.out) : null };
  }
  if (isWin) {
    const r = run("winget", ["--version"], 8000);
    return { name: "winget", found: r.ok, version: r.ok ? parseVersion(r.out) : null };
  }
  const pm = detectLinuxPm();
  return { name: pm || "unknown", found: Boolean(pm), version: null };
}

// ---------- checks ----------
const checks = {};

checks.node = versionCheck("node", parseVersion(process.versions.node), REQUIRED.node, true, {
  path: process.execPath,
});

const ff = run("ffmpeg", ["-hide_banner", "-version"]);
checks.ffmpeg = versionCheck("ffmpeg", ff.ok ? parseVersion(ff.out.match(/ffmpeg version\s+\S+/)?.[0] ?? ff.out) : null, REQUIRED.ffmpeg);

const fp = run("ffprobe", ["-hide_banner", "-version"]);
checks.ffprobe = versionCheck("ffprobe", fp.ok ? parseVersion(fp.out.match(/ffprobe version\s+\S+/)?.[0] ?? fp.out) : null, REQUIRED.ffprobe);

const npx = run("npx", ["--version"]);
checks.npx = versionCheck("npx", npx.ok ? parseVersion(npx.out) : null, null, true);

const git = run("git", ["--version"]);
checks.git = versionCheck("git", git.ok ? parseVersion(git.out) : null, null, false);

if (opts.skipHf) {
  checks.hyperframes = { skipped: true, required: true, ok: true, min: REQUIRED.hyperframes };
} else if (!checks.npx.found) {
  checks.hyperframes = { found: false, version: null, min: REQUIRED.hyperframes, required: true, ok: false, note: "npx missing" };
} else {
  // --no-install reads only the local npx cache; --yes allows a download.
  const hfArgs = opts.installCheck ? ["--yes", "hyperframes@latest", "--version"] : ["--no-install", "hyperframes", "--version"];
  const hf = run("npx", hfArgs, opts.installCheck ? Math.max(opts.timeout, 180000) : opts.timeout);
  let v = hf.ok ? parseVersion(hf.out) : null;
  let via = "npx";
  if (!v) {
    // npx --no-install can miss a cached copy; read the npx cache and local node_modules directly.
    const found = findCachedHyperframes();
    if (found) { v = found.version; via = found.where; }
  }
  checks.hyperframes = versionCheck("hyperframes", v, REQUIRED.hyperframes, true, {
    note: v ? `found via ${via}` : "not in npx cache yet — it downloads on first `npx hyperframes` (or re-run with --install-check)",
  });
  // Not cached is not a hard failure: npx downloads it on first use.
  if (!v) checks.hyperframes.ok = true;
  if (!v) checks.hyperframes.cached = false;
}

// ---------- memory dir ----------
const home = os.homedir();
const memPath = path.join(home, ".tuberise-editor");
const memoryDir = {
  path: memPath,
  exists: fs.existsSync(memPath),
  brandProfile: fs.existsSync(path.join(memPath, "brand-profile.md")),
  learnedRules: fs.existsSync(path.join(memPath, "learned-rules.md")),
  myPatterns: fs.existsSync(path.join(memPath, "my-patterns")),
};

// ---------- PATH report ----------
const originalDirs = originalPath.split(sep).filter(Boolean);
const toolsOnlyInAddedDirs = ["node", "npx", "ffmpeg", "ffprobe", "git"].filter(
  (t) => !whichIn(originalDirs, t) && whichIn(uniqueAdded, t),
);
const neededDirs = uniqueAdded.filter((d) => toolsOnlyInAddedDirs.some((t) => whichIn([d], t)));
let pathFix = null;
if (neededDirs.length) {
  if (isWin) {
    const list = neededDirs.join(";");
    pathFix = {
      thisSession: `$env:Path = "${list};" + $env:Path`,
      permanent: `[Environment]::SetEnvironmentVariable("Path", "${list};" + [Environment]::GetEnvironmentVariable("Path", "User"), "User")`,
      note: "Run the permanent command only with the user's OK, then restart Antigravity.",
    };
  } else {
    const list = neededDirs.join(":");
    const rc = platform === "darwin" ? "~/.zshenv" : "~/.profile";
    pathFix = {
      thisSession: `export PATH="${list}:$PATH"`,
      permanent: `echo 'export PATH="${list}:$PATH"' >> ${rc}`,
      note: `Prefix each terminal command with the thisSession line until the permanent fix (${rc}) is in place; run it only with the user's OK, then restart Antigravity.`,
    };
  }
}
const pathInfo = {
  repaired: toolsOnlyInAddedDirs.length > 0,
  toolsFoundOnlyOutsidePath: toolsOnlyInAddedDirs,
  addedDirs: neededDirs,
  fix: pathFix,
};

// ---------- hints ----------
const pm = packageManager();
const hints = [];
if (pathFix) {
  hints.push(`Your terminal's PATH is missing ${neededDirs.join(", ")} (that is why commands exit with 127). For this session: ${pathFix.thisSession}`);
  hints.push(`Permanent fix (ask the user first): ${pathFix.permanent}`);
}
const mac = platform === "darwin";
const needs = (k) => checks[k] && checks[k].required !== false && !checks[k].ok;
const missingOptional = (k) => checks[k] && checks[k].found === false;

if (mac && !pm.found) hints.push("Install Homebrew first from https://brew.sh (you run it; it asks for your password).");
if (isWin && !pm.found) hints.push("winget not found: install 'App Installer' from the Microsoft Store, then reopen PowerShell.");

if (needs("node")) {
  if (mac) hints.push("brew install node");
  else if (isWin) hints.push("winget install OpenJS.NodeJS.LTS");
  else hints.push("Install Node.js 22.19+ from https://nodejs.org (distro packages are often too old).");
}
if (needs("ffmpeg") || needs("ffprobe")) {
  if (mac) hints.push("brew install ffmpeg");
  else if (isWin) hints.push("winget install Gyan.FFmpeg");
  else hints.push(pm.name === "apt" ? "sudo apt install -y ffmpeg" : `Install ffmpeg with ${pm.name || "your package manager"}`);
}
if (needs("npx")) hints.push("npx comes with Node.js — reinstall Node.js 22.19+.");
if (missingOptional("git")) {
  if (mac) hints.push("brew install git");
  else if (isWin) hints.push("winget install Git.Git");
  else hints.push(pm.name === "apt" ? "sudo apt install -y git" : `Install git with ${pm.name || "your package manager"}`);
}
if (checks.hyperframes && checks.hyperframes.found && !checks.hyperframes.ok) {
  hints.push("HyperFrames is older than 0.10.12 — run: npx hyperframes@latest --version");
}
// ---------- transcription readiness (optional: never changes `ok`) ----------
// HyperFrames looks for whisper.cpp in this order: $HYPERFRAMES_WHISPER_PATH → `whisper-cli`
// on PATH (and Homebrew's folders on macOS) → its own cached build → `brew install whisper-cpp`
// (macOS) → building from source with git + cmake + a C/C++ compiler.
function detectTranscription() {
  const pathDirs = (process.env[PATH_KEY] || "").split(sep).filter(Boolean);
  const exe = isWin ? ".exe" : "";
  const envPath = process.env.HYPERFRAMES_WHISPER_PATH;
  let whisper = { found: false, path: null, source: null };
  if (envPath && fs.existsSync(envPath)) whisper = { found: true, path: envPath, source: "HYPERFRAMES_WHISPER_PATH" };
  if (!whisper.found) {
    const onPath = whichIn(pathDirs, "whisper-cli") || (mac ? whichIn(["/opt/homebrew/bin", "/usr/local/bin"], "whisper-cli") : null);
    if (onPath) whisper = { found: true, path: onPath, source: "system" };
  }
  if (!whisper.found) {
    const roots = [path.join(home, ".cache", "hyperframes")];
    if (isWin && process.env.LOCALAPPDATA) roots.push(path.join(process.env.LOCALAPPDATA, "hyperframes"));
    for (const r of roots) {
      const b = path.join(r, "whisper", "whisper.cpp", "build");
      const hit = [path.join(b, "bin", "Release", "whisper-cli" + exe), path.join(b, "bin", "whisper-cli" + exe), path.join(b, "whisper-cli" + exe)]
        .find((f) => fs.existsSync(f));
      if (hit) { whisper = { found: true, path: hit, source: "hyperframes cached build" }; break; }
    }
  }

  const cm = run("cmake", ["--version"], 10000);
  const cmake = { found: cm.ok, version: cm.ok ? parseVersion(cm.out) : null };

  let cxx = { found: false, detail: null };
  if (isWin) {
    const vswhere = path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Microsoft Visual Studio", "Installer", "vswhere.exe");
    if (fs.existsSync(vswhere)) {
      const r = run(vswhere, ["-latest", "-products", "*", "-requires", "Microsoft.VisualStudio.Component.VC.Tools.x86.x64", "-property", "installationPath"], 10000);
      const dir = r.ok ? r.out.trim().split(/\r?\n/)[0] : "";
      if (dir) cxx = { found: true, detail: `Visual Studio C++ build tools (${dir})` };
    }
    if (!cxx.found && whichIn(pathDirs, "cl")) cxx = { found: true, detail: "cl.exe on PATH" };
  } else if (mac) {
    // Do not call clang/cc directly: without the Command Line Tools they open an install popup.
    const xs = run("xcode-select", ["-p"], 5000);
    if (xs.ok && xs.out.trim()) cxx = { found: true, detail: `Xcode Command Line Tools (${xs.out.trim().split("\n")[0]})` };
  } else {
    const c = ["c++", "g++", "clang++", "cc"].map((n) => whichIn(pathDirs, n)).find(Boolean);
    if (c) cxx = { found: true, detail: c };
  }

  const brewOk = mac && pm.found;
  let method;
  if (whisper.found) method = "ready";
  else if (brewOk) method = "homebrew-on-first-use";
  else if (checks.git.found && cmake.found && cxx.found) method = "build-on-first-use";
  else method = "unavailable";

  const missing = whisper.found || brewOk ? [] : [!checks.git.found && "git", !cmake.found && "cmake", !cxx.found && "C/C++ compiler"].filter(Boolean);
  const notes = {
    ready: `whisper.cpp found (${whisper.source}).`,
    "homebrew-on-first-use": "First `hyperframes transcribe` runs `brew install whisper-cpp` automatically (a few minutes, once).",
    "build-on-first-use": "First `hyperframes transcribe` builds whisper.cpp from source (a few minutes, once).",
    unavailable: `Local whisper.cpp cannot be set up yet (missing: ${missing.join(", ")}). Use a fix or a fallback below.`,
  };
  return {
    ready: method !== "unavailable",
    method,
    note: notes[method],
    whisper,
    cmake,
    cxxCompiler: cxx,
    missing,
    fallbacks: method === "unavailable" ? [
      isWin ? "Prebuilt binary: download whisper-bin-x64.zip from https://github.com/ggml-org/whisper.cpp/releases, unzip it, find whisper-cli.exe (often in a Release subfolder), then $env:HYPERFRAMES_WHISPER_PATH = \"<full path to whisper-cli.exe>\""
            : "Prebuilt or self-built whisper-cli: put it on PATH or set HYPERFRAMES_WHISPER_PATH to its full path",
      "Import existing subtitles: npx hyperframes transcribe subtitles.srt (or .vtt) — timing is per cue, so word timing is approximate",
      "English-only narration: npx hyperframes models install parakeet, then transcribe with --engine parakeet (ask first: large download)",
    ] : [],
  };
}
const transcription = detectTranscription();
if (!transcription.ready) {
  if (isWin) {
    if (transcription.missing.includes("git")) hints.push("Transcription: winget install -e --id Git.Git");
    if (transcription.missing.includes("cmake")) hints.push("Transcription: winget install -e --id Kitware.CMake");
    if (transcription.missing.includes("C/C++ compiler")) hints.push('Transcription: winget install -e --id Microsoft.VisualStudio.2022.BuildTools --override "--passive --add Microsoft.VisualStudio.Workload.VCTools"   (large download; ask first)');
    hints.push("Transcription without building: see transcription.fallbacks (prebuilt whisper-cli.exe, import .srt/.vtt, or Parakeet for English).");
  } else if (platform === "linux") {
    hints.push("Transcription: sudo apt-get install -y git cmake build-essential   (user runs sudo), or see transcription.fallbacks.");
  } else if (mac) {
    hints.push("Transcription: install Homebrew (https://brew.sh), then: brew install whisper-cpp");
  }
}

if (isWin && hints.length) hints.push("After winget installs, close and reopen the terminal (or restart Antigravity) so PATH updates.");
hints.push("Then run: npx hyperframes browser ensure");
hints.push("Then run: npx hyperframes doctor --json   (continue only when .ok is true)");

// ---------- result ----------
const requiredKeys = ["node", "ffmpeg", "ffprobe", "npx", "hyperframes"];
const ok = requiredKeys.every((k) => checks[k] && checks[k].ok);

const result = {
  tool: "tuberise env-check",
  ok,
  os: {
    platform,
    name: mac ? "macOS" : isWin ? "Windows" : platform === "linux" ? "Linux" : platform,
    release: os.release(),
    arch: process.arch,
    shell: detectShell(),
    packageManager: pm,
    home,
    python: mac || platform === "linux" ? "python3" : "python or py",
  },
  path: pathInfo,
  checks,
  transcription,
  memoryDir,
  hints,
};

if (opts.pretty) {
  const rows = Object.entries(checks).map(([k, v]) => {
    const status = v.skipped ? "skipped" : v.ok ? (v.found === false ? "not cached" : "OK") : v.found ? "TOO OLD" : "MISSING";
    return `${k.padEnd(12)} ${(v.version || "-").padEnd(10)} ${(v.min ? ">= " + v.min : "").padEnd(12)} ${status}`;
  });
  const lines = [
    `Tube Rise env-check — ${result.os.name} ${result.os.release} (${result.os.arch}), shell: ${result.os.shell}`,
    "",
    `${"tool".padEnd(12)} ${"version".padEnd(10)} ${"needed".padEnd(12)} status`,
    ...rows,
    "",
    pathInfo.repaired
      ? `PATH: ${toolsOnlyInAddedDirs.join(", ")} found only in ${neededDirs.join(", ")} (not on your terminal PATH) — see fix below.`
      : "PATH: OK",
    `Transcription (whisper.cpp): ${transcription.ready ? "OK" : "NOT READY"} — ${transcription.note}`,
    `Memory folder: ${memPath} — ${memoryDir.exists ? "exists" : "not created yet"}; brand profile: ${memoryDir.brandProfile ? "yes" : "no"}`,
    "",
    ok ? "All required tools OK." : "Some required tools are missing or too old.",
    "",
    "Next steps:",
    ...hints.map((h) => `  - ${h}`),
  ];
  process.stdout.write(lines.join("\n") + "\n");
} else {
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}

process.exit(ok ? 0 : 1);
