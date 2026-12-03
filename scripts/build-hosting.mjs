import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const rootDir = process.cwd();
const tmpDir = path.join(rootDir, ".tmp");
const cacheDir = path.join(tmpDir, "cache");

fs.mkdirSync(tmpDir, { recursive: true });
fs.mkdirSync(cacheDir, { recursive: true });

const env = {
  ...process.env,
  TMPDIR: tmpDir,
  TMP: tmpDir,
  TEMP: tmpDir,
  XDG_CACHE_HOME: cacheDir,
  npm_config_cache: cacheDir,
};

function runNodeScript(label, scriptRelativePath, args = []) {
  const fullPath = path.join(rootDir, scriptRelativePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Script tidak ditemukan: ${scriptRelativePath}`);
  }
  console.log(`\n=== [${label}] ===`);
  const res = spawnSync(process.execPath, [fullPath, ...args], {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

try {
  const enginesPostinstall = path.join(
    rootDir,
    "node_modules",
    "@prisma",
    "engines",
    "scripts",
    "postinstall.js"
  );
  if (fs.existsSync(enginesPostinstall)) {
    runNodeScript(
      "Prisma Engines Postinstall",
      "node_modules/@prisma/engines/scripts/postinstall.js"
    );
  }

  runNodeScript("Prisma Generate", "node_modules/prisma/build/index.js", [
    "generate",
  ]);
  runNodeScript("Prisma DB Push", "node_modules/prisma/build/index.js", [
    "db",
    "push",
    "--skip-generate",
  ]);
  runNodeScript("Database Seed", "prisma/seed.mjs");
  runNodeScript("Next.js Build", "node_modules/next/dist/bin/next", ["build"]);
} finally {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup failures
  }
}
