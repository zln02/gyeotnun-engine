import { readFileSync, writeFileSync } from "node:fs";
const file = (path) => new URL("../" + path, import.meta.url);
const page = readFileSync(file("examples/index.html"), "utf8");
const src = readFileSync(file("src/index.js"), "utf8");
const marker = "import { analyzeContact } from '../src/index.js';";
if (page.split(marker).length !== 2 || /<\/script/i.test(src))
  throw new Error("Inline bundle check failed");
writeFileSync(
  file("demo.html"),
  page.replace(marker, () => src.replace(/^export /gm, "")),
);
