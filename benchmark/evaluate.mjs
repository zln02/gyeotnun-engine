// Compare matched rows. Official reference classifier is the pinned, self-contained v0.1.0.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { analyzeContact } from "../src/index.js";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const sets = process.argv.slice(2);
if (!sets.length) throw Error("Supply one or more dataset names");
const baseline = execFileSync("git", ["show", "1d4098e9aa3f679d6a637abf84238a8e2127356f:src/index.js"], {
  encoding: "utf8",
  cwd: new URL(".", import.meta.url),
});
assert.equal(sha(baseline), "a3613d1b512ae5fc09d8b9541b8c31747c058fefb07bd01f7195c9dd8ea74810");
const { analyzeContact: old } = await import(
  "data:text/javascript;base64," + Buffer.from(baseline).toString("base64")
);
const compact = (s) =>
  s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\p{P}\s\p{Cf}]/gu, "");
const texts = new Set(
  ["pairs", "hold", "confirm", "release"].flatMap((n) =>
    JSON.parse(read(n + ".json")).map((x) => compact(x.text)),
  ),
);
const ids = new Set(),
  sources = new Set(),
  data = [],
  hashes = {};
for (const set of sets) {
  assert(
    /^(field-(kr|notice|followup|overseas|fresh|reserve-kr|reserve-notice)|direction-v2)$/.test(set),
  );
  const bytes = read(set + ".json");
  hashes[set] = sha(bytes);
  const rows = JSON.parse(bytes);
  for (const r of rows) {
    assert(typeof r.expected === "boolean" && r.id && !ids.has(r.id));
    ids.add(r.id);
    assert(r.text && !texts.has(compact(r.text)), "duplicate " + r.id);
    texts.add(compact(r.text));
    if (r.url) {
      assert(["http:", "https:"].includes(new URL(r.url).protocol) && r.title && r.basis);
      sources.add(r.url.split("#")[0]);
    } else {
      assert(
        r.target &&
          r.verb &&
          r.pair &&
          r.text.split(r.target).length === 2 &&
          r.text.split(r.verb).length === 2,
        r.id,
      );
    }
    data.push({ ...r, set });
  }
}
function score(rows, fn) {
  let tp = 0,
    fnMiss = 0,
    tn = 0,
    fp = 0;
  const errors = [],
    evidenceErrors = [],
    pairs = new Map();
  for (const r of rows) {
    const y = fn(r.text);
    if (y.requestsChange !== r.expected) errors.push(r.id);
    if (r.expected) y.requestsChange ? tp++ : fnMiss++;
    else y.requestsChange ? fp++ : tn++;
    if (r.target) {
      const slice = (p) => p && r.text.slice(p.start, p.end);
      const requests = y.events.filter(
        (e) => e.stance === "request" && ["contact", "save", "move"].includes(e.action),
      );
      const exact =
        y.intent === (r.expected ? "switch" : "keep") &&
        !y.conflict &&
        requests.length === 1 &&
        requests[0].target.kind === (r.expected ? "alternate" : "known") &&
        slice(requests[0].target.span) === r.target &&
        slice(requests[0].verb) === r.verb;
      if (!exact) evidenceErrors.push(r.id);
      if (!pairs.has(r.pair)) pairs.set(r.pair, []);
      pairs.get(r.pair).push(r);
    }
  }
  const safe = (a, b) => (b ? Number((a / b).toFixed(4)) : null);
  const result = {
    tp,
    fn: fnMiss,
    fp,
    tn,
    correct: tp + tn,
    precision: safe(tp, tp + fp),
    recall: safe(tp, tp + fnMiss),
    f1: safe(2 * tp, 2 * tp + fnMiss + fp),
    errors,
  };
  if (pairs.size) {
    for (const pair of pairs.values())
      assert(pair.length === 2 && pair[0].expected !== pair[1].expected);
    const both = (err) =>
      [...pairs.values()].filter((pair) => pair.every((r) => !err.includes(r.id))).length;
    Object.assign(result, {
      pairs: pairs.size,
      correctPairs: both(errors),
      exactEvidence: rows.length - evidenceErrors.length,
      exactPairs: both(evidenceErrors),
      evidenceErrors,
    });
  }
  return result;
}
const comparison = (rows) => ({
  rows: rows.length,
  v010: score(rows, old),
  engine: score(rows, analyzeContact),
});
const bySet = Object.fromEntries(sets.map((n) => [n, comparison(data.filter((r) => r.set === n))]));
console.log(
  JSON.stringify(
    {
      hashes,
      implementation: sha(read("../src/index.js")),
      sources: sources.size,
      bySet,
      ...comparison(data),
    },
    null,
    2,
  ),
);
