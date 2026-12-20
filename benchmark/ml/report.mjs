// Re-score the frozen predictions with Node only. Always count abstentions explicitly.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { reviewContact } from "../../src/review.js";
const raw = (n) => readFileSync(new URL(n, import.meta.url));
const read = (n) => JSON.parse(raw(n + ".json"));
const digest = (b) => createHash("sha256").update(b).digest("hex");
const manifest = read("sealed");
const preds = new Map(read("predictions").map((p) => [p.id, p]));
const ids = new Set();
function dataset(n) {
  assert.equal(digest(raw(n + ".json")), manifest[n]);
  return read(n).map((x) => {
    const p = preds.get(x.id);
    assert(p && !ids.has(x.id));
    ids.add(x.id);
    const a = reviewContact(x.text);
    assert.equal(p.rule, a.rules.requestsChange, x.id);
    assert.equal(p.decision, a.decision, x.id);
    assert.deepEqual(p.reasons, a.reasons, x.id);
    assert(Math.abs(p.compact - a.model.margin) < 0.000002, x.id);
    return { ...p, expected: x.expected, pair: x.pair };
  });
}
function score(rows, name) {
  const errors = [],
    deferred = [];
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  for (const r of rows) {
    let outcome = name === "rule" ? r.rule : r[name] >= 0;
    if (name === "decision" || name === "semanticDecision") {
      if (name === "decision" ? r.decision === "review" : r.review) {
        deferred.push(r.id);
        continue;
      }
      outcome = name === "decision" ? r.decision === "change" : r.hybrid >= 0;
    }
    if (outcome !== r.expected) errors.push(r.id);
    if (outcome) r.expected ? tp++ : fp++;
    else r.expected ? fn++ : tn++;
  }
  const ratio = (a, b) => (b ? Number((a / b).toFixed(4)) : null);
  const s = {
    tp,
    fn,
    fp,
    tn,
    correct: tp + tn,
    total: rows.length,
    precision: ratio(tp, tp + fp),
    recall: ratio(tp, tp + fn),
    f1: ratio(2 * tp, 2 * tp + fp + fn),
    errors,
  };
  if (name === "decision" || name === "semanticDecision") {
    delete s.precision;
    delete s.recall;
    delete s.f1;
    Object.assign(s, {
      deferred,
      coverage: ratio(rows.length - deferred.length, rows.length),
      deferredPositive: rows.filter((x) => x.expected && deferred.includes(x.id)).length,
    });
  }
  if (rows[0].pair) {
    const groups = new Set(rows.map((x) => x.pair));
    assert(
      [...groups].every(
        (g) =>
          rows.filter((x) => x.pair === g).length === 2 &&
          rows.filter((x) => x.pair === g && x.expected).length === 1,
      ),
    );
    s.pairCount = groups.size;
    s.correctPairs = [...groups].filter((g) =>
      rows.filter((x) => x.pair === g).every((x) => !errors.includes(x.id) && !deferred.includes(x.id)),
    ).length;
  }
  return s;
}
const summarize = (
  rows,
  models = ["rule", "compact", "tuned", "hybrid", "decision", "semanticDecision"],
) => Object.fromEntries(models.map((m) => [m, score(rows, m)]));
const sources = Object.fromEntries(["family", "notice", "world"].map((n) => [n, dataset(n)]));
const web = Object.values(sources).flat(),
  pairs = dataset("contrast");
assert.equal(ids.size, preds.size);
const development = Object.fromEntries(
  ["no-augmentation", "augmented"].map((n) => {
    const rows = read(n).rows.map((x) => ({ ...x, hybrid: x.compact + 0.25 * x.tuned }));
    return [n, summarize(rows, ["compact", "frozen", "tuned", "hybrid"])];
  }),
);
const out = {
  web: summarize(web),
  bySourceGroup: Object.fromEntries(Object.entries(sources).map(([n, rows]) => [n, summarize(rows)])),
  contrast: summarize(pairs),
  development,
};
console.log(JSON.stringify(out, null, 2));
