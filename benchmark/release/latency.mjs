import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { inferContact } from "../../src/frames.js";
import { reviewContact } from "../../src/review.js";
const data = ["family", "notice", "world"]
  .flatMap((n) => JSON.parse(readFileSync(new URL("../ml/" + n + ".json", import.meta.url))))
  .map((r) => r.text);
const stats = {
  node: process.version,
  arch: process.arch,
  os: process.platform,
  corpus: "ml (development replay)",
  n: data.length,
  loops: 10,
};
for (const f of [reviewContact, inferContact]) {
  for (const t of data) f(t);
  const times = [];
  for (let i = 0; i < stats.loops; i++)
    for (const t of data) {
      const start = performance.now();
      f(t);
      times.push(performance.now() - start);
    }
  times.sort((a, b) => a - b);
  const percentile = (q) => Number(times[Math.ceil(q * times.length) - 1].toFixed(3));
  stats[f.name] = { p50ms: percentile(0.5), p95ms: percentile(0.95) };
}
console.log(JSON.stringify(stats, null, 2));
