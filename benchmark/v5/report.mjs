import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { inferContact } from "../../src/frames.js";
import { inspectMessage, locateRoute } from "../../src/split.js";
const file = (n) => new URL(n + ".json", import.meta.url);
const load = (n) => JSON.parse(readFileSync(file(n)));
const manifest = load("sealed");
const byId = new Set(),
  urlset = new Set(),
  textset = new Set();
const key = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}]/gu, "");
function urlkey(s) {
  const u = new URL(s);
  for (const k of [...u.searchParams.keys()])
    if (/^utm_|^(?:gclid|fbclid|page|pageindex|pageno)$/i.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  return u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/$/, "") + u.search;
}
for (const d of [
  "field-kr",
  "field-notice",
  "field-overseas",
  "field-followup",
  "field-fresh",
  "field-reserve-kr",
  "field-reserve-notice",
  ...["ml", "frames", "check", "release"].flatMap((f) =>
    (f === "release" ? ["notice", "world"] : ["notice", "world", "family"]).map((n) => f + "/" + n),
  ),
]) {
  for (const r of load("../" + d)) {
    textset.add(key(r.text));
    urlset.add(urlkey(r.url));
  }
}
const data = ["family", "notice", "world"].flatMap((group) => {
  const b = readFileSync(file(group));
  assert.equal(createHash("sha256").update(b).digest("hex"), manifest[group]);
  return JSON.parse(b).map((r) => {
    assert(!byId.has(r.id));
    byId.add(r.id);
    assert(typeof r.expected === "boolean" && r.basis && r.title && r.url);
    if (r.route != null) assert(r.expected && r.text.includes(r.route) && r.route.length > 0, r.id);
    const duplicate = textset.has(key(r.text)) || urlset.has(urlkey(r.url));
    textset.add(key(r.text));
    urlset.add(urlkey(r.url));
    return { ...r, group, duplicate };
  });
});
const e5 = new Map(load("e5").map((r) => [r.id, r]));
const votes = data.map((r) => {
  const prior = inferContact(r.text);
  const x = inspectMessage(r.text);
  const y = locateRoute(r.text);
  const m = e5.get(r.id);
  assert(m);
  const match = (s) =>
    !s ? "absent" : r.text.slice(s.start, s.end) === r.route ? "exact" : "different";
  const vote = (v) => (v >= 0 ? "change" : "no_signal");
  return {
    group: r.group,
    id: r.id,
    expected: r.expected,
    duplicate: r.duplicate,
    previous: prior.decision,
    linear: vote(x.intent.linear),
    sequence: vote(x.intent.sequence),
    e5: m.tuned,
    hybrid: m.hybrid,
    current: x.intent.decision,
    raw: vote(x.intent.margin),
    slots:
      r.expected && r.route
        ? {
            previous: match(prior.decision === "change" ? prior.roles.route : null),
            alone: match(y?.span),
            shown: match(x.route?.span),
          }
        : null,
  };
});
function score(rows) {
  let positives = rows.filter((r) => r.expected).length;
  const out = { n: rows.length, positives, negative: rows.length - positives };
  for (const name of ["previous", "linear", "sequence", "e5", "hybrid", "raw", "current"]) {
    const s = { tp: 0, fp: 0, tn: 0, fn: 0, review: 0, positiveReview: 0, errors: [] };
    for (const r of rows) {
      const a = r[name];
      if (a === "review") {
        s.review++;
        if (r.expected) s.positiveReview++;
        continue;
      }
      assert(["no_signal", "change"].includes(a));
      const p = a === "change";
      s[p ? (r.expected ? "tp" : "fp") : r.expected ? "fn" : "tn"]++;
      if (p !== r.expected) s.errors.push(r.id);
    }
    out[name] = s;
  }
  const explicit = rows.filter((r) => r.slots);
  out.routes = { explicit: explicit.length };
  for (const k of ["previous", "alone", "shown"])
    out.routes[k] = Object.fromEntries(
      ["exact", "different", "absent"].map((a) => [a, explicit.filter((r) => r.slots[k] === a).length]),
    );
  return out;
}
const scores = {
  all: score(votes),
  family: score(votes.filter((r) => r.group === "family")),
  world: score(votes.filter((r) => r.group === "world")),
  notice: score(votes.filter((r) => r.group === "notice")),
};
const overlap = votes.filter((r) => r.duplicate).map((r) => r.id);
if (overlap.length) scores.unique = score(votes.filter((r) => !r.duplicate));
const output = { scores, overlap, votes };
if (process.argv.includes("--record"))
  writeFileSync(file("results"), JSON.stringify(output, null, 2) + "\n", { flag: "wx" });
else assert.deepEqual(output, load("results"));
console.log(JSON.stringify({ all: scores.all, overlap }));
