import { readFileSync } from "node:fs";
import { reviewContact } from "../../src/review.js";
const samples = ["family", "notice", "world"].flatMap((name) =>
  JSON.parse(readFileSync(new URL(name + ".json", import.meta.url), "utf8")).map((r) => r.text),
);
for (const text of samples) reviewContact(text);
const times = [];
for (let i = 0; i < 30; ++i)
  for (const text of samples) {
    const start = performance.now();
    reviewContact(text);
    times.push(performance.now() - start);
  }
times.sort((a, b) => a - b);
const pct = (p) => Number(times[Math.ceil(times.length * p) - 1].toFixed(4));
console.log(
  JSON.stringify(
    {
      node: process.version,
      arch: process.arch,
      samples: samples.length,
      calls: times.length,
      p50Ms: pct(0.5),
      p95Ms: pct(0.95),
    },
    null,
    2,
  ),
);
