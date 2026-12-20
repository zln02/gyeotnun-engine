// Keep first occurrence by file order; ignore board pagination on the same post.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (n) => JSON.parse(readFileSync(new URL(n + ".json", import.meta.url)));
const primary = read("reserve-first");
const extra = read("reserve-comparison");
assert.deepEqual(primary.hashes, extra.hashes);
const all = Object.keys(primary.hashes).flatMap(read);
const seen = new Map(),
  excluded = [];
const rows = all.filter((r) => {
  const u = new URL(r.url);
  u.hash = "";
  if (u.pathname.endsWith("/read.jsp") && u.searchParams.has("id") && u.searchParams.has("code")) {
    for (const key of ["page", "s_field", "s_keyword"]) u.searchParams.delete(key);
  }
  u.searchParams.sort();
  if (seen.has(u.href)) {
    excluded.push({ kept: seen.get(u.href), removed: r.id });
    return false;
  }
  seen.set(u.href, r.id);
  return true;
});
const results = {};
for (const [name, run] of Object.entries({
  ...extra.results,
  v010: primary.v010,
  engine: primary.engine,
})) {
  const errors = rows.filter((r) => run.errors.includes(r.id));
  const fn = errors.filter((r) => r.expected).length,
    fp = errors.length - fn;
  const tp = rows.filter((r) => r.expected).length - fn;
  const tn = rows.length - tp - fn - fp;
  const frac = (a, b) => (b ? Number((a / b).toFixed(4)) : null);
  results[name] = {
    tp,
    fn,
    fp,
    tn,
    correct: tp + tn,
    precision: frac(tp, tp + fp),
    recall: frac(tp, tp + fn),
    f1: frac(2 * tp, 2 * tp + fp + fn),
    errors: errors.map((r) => r.id),
  };
}
console.log(JSON.stringify({ raw: all.length, excluded, sources: rows.length, results }, null, 2));
