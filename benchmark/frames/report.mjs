// Re-run both published JS engines, including abstentions, on exactly the same inputs.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { inferContact as first } from "./draft.mjs";
import { inferContact as release } from "../../src/frames.js";
import { assessFrame } from "../../src/frame-policy.js";
const last = process.argv.includes("--release");
const final = last || process.argv.includes("--second");
const second = (text) => assessFrame(text).report;
const inferContact = last ? release : final ? second : first;
import { reviewContact } from "../../src/review.js";
const path = (n) =>
  new URL((last ? "../release/" : final ? "../check/" : "") + n + ".json", import.meta.url);
const read = (n) => JSON.parse(readFileSync(path(n)));
const hashes = read("sealed");
const digest = (b) => createHash("sha256").update(b).digest("hex");
const unique = new Set(),
  urls = new Set(),
  texts = new Set();
const normalized = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\p{Z}\s]/gu, "");
function key(s) {
  const u = new URL(s);
  for (const k of [...u.searchParams.keys()])
    if (/^utm_|^(?:fbclid|gclid)$/i.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  return u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/$/, "") + u.search;
}
const oldNames = [
  "field-kr",
  "field-notice",
  "field-overseas",
  "field-followup",
  "field-fresh",
  "field-reserve-kr",
  "field-reserve-notice",
  "ml/family",
  "ml/notice",
  "ml/world",
  "ml/contrast",
  "pairs",
  "hold",
  "confirm",
  "release",
  "direction-v2",
];
if (final) oldNames.push("frames/family", "frames/notice", "frames/world", "frames/roles");
if (last) oldNames.push("check/family", "check/notice", "check/world", "check/roles");
for (const f of oldNames)
  for (const r of read("../" + f)) {
    if (r.url) urls.add(key(r.url));
    texts.add(normalized(r.text));
  }
function check(f) {
  const b = readFileSync(path(f));
  assert.equal(digest(b), hashes[f]);
  return JSON.parse(b).map((r) => {
    assert.equal(typeof r.expected, "boolean");
    assert(!unique.has(r.id));
    unique.add(r.id);
    const repeated = [];
    if (texts.has(normalized(r.text))) repeated.push("text");
    texts.add(normalized(r.text));
    if (f !== "roles") {
      assert(r.url && r.title && r.basis);
      const u = key(r.url);
      if (urls.has(u)) repeated.push("url");
      urls.add(u);
    } else {
      assert.equal(["switch", "replace"].includes(r.state), r.expected);
      assert(r.pair);
    }
    return { ...r, group: f, repeated };
  });
}
const fields = ["requester", "actor", "recipient", "route"];
function infer(r) {
  const { text, expected, id, state, pair, group, repeated } = r;
  const x = inferContact(text);
  const p = reviewContact(text);
  assert.deepEqual(x.prior, p);
  const spans = {};
  for (const name of fields) {
    if (!(name in r)) continue;
    const s = x.roles[name],
      word = s ? text.slice(s.start, s.end) : null;
    const gold = r[name];
    assert(
      gold === null || (typeof gold === "string" && gold.length > 0 && text.includes(gold)),
      id + "/" + name,
    );
    spans[name] =
      gold === null
        ? word === null
          ? "absent"
          : "spurious"
        : word === null
          ? "missing"
          : word === gold
            ? "exact"
            : "different";
  }
  return {
    id,
    group,
    expected,
    pair,
    state,
    repeated,
    rule: p.rules.requestsChange,
    char: p.model.requestsChange,
    sequence: x.model.sequenceMargin > 0,
    combined: x.model.margin > 0,
    previous: p.decision,
    second: last ? second(text).decision : undefined,
    current: x.decision,
    draft: final ? first(text).decision : undefined,
    reason: x.reasons,
    predicted: x.model.state,
    spans,
  };
}
function score(rows, k) {
  const report = { tp: 0, fp: 0, tn: 0, fn: 0, review: 0, positiveReview: 0, errors: [] };
  const passed = new Map();
  for (const r of rows) {
    const x = r[k],
      b = x === true || x === "change",
      wait = x === "review";
    if (r.pair) passed.set(r.pair, (passed.get(r.pair) ?? 0) + Number(!wait && b === r.expected));
    if (wait) {
      report.review++;
      report.positiveReview += +r.expected;
      continue;
    }
    report[b ? (r.expected ? "tp" : "fp") : r.expected ? "fn" : "tn"]++;
    if (b !== r.expected) report.errors.push(r.id);
  }
  if (passed.size) report.bothCorrect = [...passed.values()].filter((v) => v === 2).length;
  report.answered = rows.length - report.review;
  report.correct = report.tp + report.tn;
  return report;
}
function summary(rows) {
  const out = { n: rows.length, positive: rows.filter((r) => r.expected).length };
  for (const key of ["rule", "char", "sequence", "combined", "previous", "current"])
    out[key] = score(rows, key);
  if (final) out.draft = score(rows, "draft");
  if (last) out.second = score(rows, "second");
  out.slots = {};
  for (const name of fields) {
    const vals = rows.map((r) => r.spans[name]).filter(Boolean);
    if (!vals.length) continue;
    const cnt = (k) => vals.filter((v) => v === k).length;
    out.slots[name] = {
      present: vals.length - cnt("absent") - cnt("spurious"),
      exact: cnt("exact"),
      different: cnt("different"),
      missing: cnt("missing"),
      absent: cnt("absent"),
      spurious: cnt("spurious"),
    };
  }
  if (rows.some((r) => r.state)) {
    out.stateExact = rows.filter((r) => r.predicted === r.state).length;
    out.states = {};
    for (const s of [...new Set(rows.map((r) => r.state))]) {
      const g = rows.filter((r) => r.state === s);
      out.states[s] = {
        n: g.length,
        stateExact: g.filter((r) => r.predicted === s).length,
        ...score(g, "current"),
      };
    }
  }
  return out;
}
const groups = last ? ["notice", "world"] : ["family", "notice", "world"];
const web = groups.flatMap(check).map(infer);
const roles = check("roles").map(infer);
for (const pair of new Set(roles.map((r) => r.pair)))
  assert.equal(roles.filter((r) => r.pair === pair).length, 2);
const replay = ["family", "notice", "world"].flatMap((f) => read("../ml/" + f)).map(infer);
const result = { web: summary(web), roles: summary(roles), trainingReplay: summary(replay), groups: {} };
for (const g of groups) result.groups[g] = summary(web.filter((r) => r.group === g));
if (final) {
  result.firstWebReplay = summary(
    ["family", "notice", "world"].flatMap((f) => read("../frames/" + f)).map(infer),
  );
  result.firstRolesReplay = summary(read("../frames/roles").map(infer));
}
if (last) {
  result.secondWebReplay = summary(
    ["family", "notice", "world"].flatMap((f) => read("../check/" + f)).map(infer),
  );
  result.secondRolesReplay = summary(read("../check/roles").map(infer));
}
const duplicate = web
  .concat(roles)
  .filter((r) => r.repeated.length > 0)
  .map((r) => r.id);
result.overlap = duplicate;
if (duplicate.length) result.uniqueWeb = summary(web.filter((r) => !r.repeated.length));
const data = JSON.parse(JSON.stringify({ result, rows: [...web, ...roles] }));
if (process.argv.includes("--record"))
  writeFileSync(path("results"), JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
else assert.deepEqual(data, read("results"));
for (const [k, v] of Object.entries({
  web: result.web,
  roles: result.roles,
  development: result.trainingReplay,
  ...result.groups,
})) {
  console.log(
    k,
    v.n,
    v.positive,
    ["rule", "char", "sequence", "combined", "previous", "current"]
      .map((a) => {
        const s = v[a];
        return a + "=" + [s.correct, s.fp, s.fn, s.review, s.positiveReview].join("/");
      })
      .join(" "),
  );
}
console.log("overlap", duplicate, "roles", result.roles.stateExact, result.roles.current.bothCorrect);
console.log("web", result.web.slots, "roles", result.roles.slots);
