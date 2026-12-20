// Reads public fixtures from the exact app revision. No download and no inherited app code in the package.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const cwd = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL("../../gyeotnun/", import.meta.url));
const revision = "f763155cd03e913412e9ab72a02cf4a1fdb89ac3";
const raw = (p) => execFileSync("git", ["show", revision + ":web/" + p], { cwd });
const sha = (b) => createHash("sha256").update(b).digest("hex");
const rows = ["new-contact", "field-sources", "new-public", "last-open", "closed"].flatMap((name) => {
  const bytes = raw("eval/" + name + ".json");
  if (
    sha(bytes) !==
    raw("eval/" + name + ".sha256")
      .toString()
      .trim()
      .split(/\s/)[0]
  )
    throw Error("App fixture mismatch");
  return JSON.parse(bytes).map(({ id, text, expected }) => ({
    id,
    text,
    expected: expected.includes("contact"),
  }));
});
const dir = (name) => new URL(name, import.meta.url);
const src = raw("src/signals.js");
if (sha(src) !== "80ab164c9e69f94b6fbf0e3b11ff87c6f22b86a5e1e51f9b0bdf0f294c2b3e8a")
  throw Error("App revision mismatch");
writeFileSync(dir("train.json"), JSON.stringify(rows, null, 2) + "\n");
writeFileSync(dir("app.mjs"), src);
console.log("Prepared", rows.length, "training rows", sha(readFileSync(dir("train.json"))));
