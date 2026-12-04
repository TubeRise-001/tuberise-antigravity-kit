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

Output (JSON):
  { ok, os: {platform, release, arch, shell, packageManager, home},
    checks: { node, ffmpeg, ffprobe, npx, git, hyperframes },
    memoryDir: { path, exists, brandProfile, learnedRules },
    hints: [ ...OS-specific install commands for anything missing ] }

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
  return process.env.SHELL ? path.basename(process.env.SHELL) : "sh";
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

// ---------- hints ----------
const pm = packageManager();
const hints = [];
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
  checks,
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
