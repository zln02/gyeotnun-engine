import { readFileSync, writeFileSync } from "node:fs";
const file = (path) => new URL("../" + path, import.meta.url);
const read = (path) => readFileSync(file(path), "utf8");
const page = read("examples/index.html");
const marker = "import { reviewContact } from '../src/review.js';";
const src = [
  read("src/index.js"),
  read("src/parameters.js").replace(/^export default /, "const parameters = ") + ";",
  read("src/review.js").replace(/^import .*$/gm, ""),
]
  .join("\n")
  .replace(/^export /gm, "");
if (page.split(marker).length !== 2 || /<\/script/i.test(src) || /^import /m.test(src))
  throw new Error("Inline bundle check failed");
writeFileSync(
  file("demo.html"),
  page.replace(marker, () => src),
);
