#!/usr/bin/env node
/**
 * Starts the backend (:4000) and the panel (:3000) together.
 *
 *   npm run dev          development mode (hot reload), installs dependencies on first run
 *   npm run dev:share    production build of the panel, reachable from other computers on the same network
 *   npm run setup        only install dependencies in both apps
 *
 * No dependencies: plain Node. Stop everything with Ctrl+C.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const share = args.has("--share");
const installOnly = args.has("--install-only");
const isWindows = process.platform === "win32";

if (Number(process.versions.node.split(".")[0]) < 20) {
  console.error(`Node 20.9 or newer is required (this is ${process.versions.node}).`);
  process.exit(1);
}

const apps = [
  { name: "backend", dir: "apps/backend", color: "\x1b[36m", dev: "npm run dev", prod: "npm start", health: "http://localhost:4000/api/health" },
  { name: "panel", dir: "apps/panel", color: "\x1b[35m", dev: "npm run dev", prod: "npm run start -- -H 0.0.0.0 -p 3000", health: "http://localhost:3000/login" },
];

function run(command, cwd) {
  return spawnSync(command, { cwd, stdio: "inherit", shell: true });
}

// Dependencies: our own lockfiles, installed without lifecycle scripts.
for (const app of apps) {
  const cwd = path.join(root, app.dir);
  if (!existsSync(path.join(cwd, "node_modules"))) {
    console.log(`Installing dependencies for ${app.name}...`);
    if (run("npm install --ignore-scripts", cwd).status !== 0) process.exit(1);
  }
}
if (installOnly) {
  console.log("Dependencies are installed.");
  process.exit(0);
}

if (share) {
  console.log("Building the panel for sharing (takes about a minute)...");
  if (run("npm run build", path.join(root, "apps/panel")).status !== 0) process.exit(1);
}

const children = [];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    try {
      if (isWindows) spawnSync(`taskkill /pid ${child.pid} /T /F`, { shell: true, stdio: "ignore" });
      else process.kill(-child.pid);
    } catch {
      // already gone
    }
  }
  process.exit(code);
}

function pipe(stream, label, color) {
  let pending = "";
  stream.on("data", (chunk) => {
    pending += chunk.toString();
    const lines = pending.split(/\r?\n/);
    pending = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) console.log(`${color}[${label}]\x1b[0m ${line}`);
  });
}

for (const app of apps) {
  const child = spawn(share ? app.prod : app.dev, {
    cwd: path.join(root, app.dir),
    shell: true,
    // stdin closed on purpose: `tsx watch` waits for input and never starts the server when it is an open pipe.
    stdio: ["ignore", "pipe", "pipe"],
    detached: !isWindows,
    env: { ...process.env, BACKEND_URL: process.env.BACKEND_URL ?? "http://localhost:4000", FORCE_COLOR: "0" },
  });
  children.push(child);
  pipe(child.stdout, app.name, app.color);
  pipe(child.stderr, app.name, app.color);
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`${app.name} stopped (exit ${code}). Shutting everything down.`);
      stop(code || 1);
    }
  });
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

async function ready(url) {
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      const response = await fetch(url);
      if (response.status < 500) return true;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

const results = await Promise.all(apps.map((app) => ready(app.health)));
if (results.every(Boolean)) {
  const lan = Object.values(os.networkInterfaces())
    .flat()
    .filter((entry) => entry && entry.family === "IPv4" && !entry.internal)
    .map((entry) => entry.address);
  console.log("\n\x1b[32mPICKAPP is running\x1b[0m");
  console.log("  Panel:   http://localhost:3000");
  console.log("  API:     http://localhost:4000/api/health");
  if (share) for (const address of lan) console.log(`  Network: http://${address}:3000   (same Wi-Fi or LAN; allow Node in the firewall if asked)`);
  console.log("  Stop with Ctrl+C.\n");
} else {
  console.error("The apps did not answer in time. Check the messages above.");
  stop(1);
}
