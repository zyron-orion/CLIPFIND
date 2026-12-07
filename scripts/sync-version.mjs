#!/usr/bin/env node
/**
 * Keep the version in package.json, src-tauri/Cargo.toml and
 * src-tauri/tauri.conf.json in sync.
 *
 *   node scripts/sync-version.mjs 1.0.6   # set everywhere
 *   node scripts/sync-version.mjs         # print the current versions
 *   node scripts/sync-version.mjs --check # fail if they disagree (CI)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = {
  package: join(root, "package.json"),
  cargo: join(root, "src-tauri", "Cargo.toml"),
  tauri: join(root, "src-tauri", "tauri.conf.json"),
};

const readVersion = () => ({
  package: JSON.parse(readFileSync(files.package, "utf8")).version,
  cargo: readFileSync(files.cargo, "utf8").match(/^version = "([^"]+)"/m)?.[1],
  tauri: JSON.parse(readFileSync(files.tauri, "utf8")).version,
});

const current = readVersion();
const next = process.argv[2];

if (!next) {
  console.log(current);
  process.exit(0);
}

if (next === "--check") {
  const unique = new Set(Object.values(current));
  if (unique.size !== 1) {
    console.error(`version mismatch: ${JSON.stringify(current)}`);
    process.exit(1);
  }
  console.log(`version ${Object.values(current)[0]} is in sync`);
  process.exit(0);
}

if (!/^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$/.test(next)) {
  console.error(`not a valid version: ${next}`);
  process.exit(1);
}

const replace = (file, pattern, value) =>
  writeFileSync(file, readFileSync(file, "utf8").replace(pattern, value));

replace(files.package, /"version": "[^"]+"/, `"version": "${next}"`);
replace(files.cargo, /^version = "[^"]+"/m, `version = "${next}"`);
replace(files.tauri, /"version": "[^"]+"/, `"version": "${next}"`);
console.log(`version ${Object.values(current).join(" / ")} -> ${next}`);
