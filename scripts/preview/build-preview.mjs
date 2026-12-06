/**
 * Builds a browser-previewable copy of the production bundle:
 *   dist/  ->  dist-preview/   with the Tauri IPC shim injected.
 * Purely a design/QA tool; never shipped inside the app.
 */
import { cp, mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const dist = path.join(root, "dist");
const out = path.join(root, "dist-preview");

if (!existsSync(dist)) {
  console.error("dist/ is missing — run `npm run build` first.");
  process.exit(1);
}

await cp(dist, out, { recursive: true });
await mkdir(out, { recursive: true });
await copyFile(path.join(root, "scripts/preview/mock-tauri.js"), path.join(out, "mock-tauri.js"));
await copyFile(path.join(root, "docs/demo-lake.png"), path.join(out, "demo-lake.png"));

for (const page of ["index.html", "quick.html"]) {
  const file = path.join(out, page);
  if (!existsSync(file)) continue;
  let html = await readFile(file, "utf8");
  if (!html.includes("mock-tauri.js")) {
    html = html.replace("<head>", '<head><script src="/mock-tauri.js"></script>');
  }
  await writeFile(file, html, "utf8");
}

console.log("dist-preview ready");
