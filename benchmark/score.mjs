// Run from the package root. No training. Baseline outputs are a separate, pinned input.
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { strict as assert } from "node:assert";
import { analyzeContact } from "../src/index.js";
const filename = process.argv[2] ?? "pairs";
if (!["pairs", "hold", "confirm", "release"].includes(filename))
  throw Error("Use pairs, hold, confirm or release");
const file = (name) => new URL(name, import.meta.url);
const data = (name) => JSON.parse(readFileSync(file(name + ".json")));
const hash = (path) =>
  createHash("sha256")
    .update(readFileSync(file(path)))
    .digest("hex");
const rows = data(filename);
const dataset = hash(filename + ".json");
assert.equal(dataset, readFileSync(file(filename + ".sha256"), "utf8").split(/\s/)[0]);
const groups = new Map();
const compact = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\s\p{Cf}]/gu, "");
const prior =
  filename === "release"
    ? [...data("pairs"), ...data("hold"), ...data("confirm")]
    : filename === "confirm"
      ? [...data("pairs"), ...data("hold")]
      : filename === "hold"
        ? data("pairs")
        : [];
const excluded = new Set(prior.map((x) => compact(x.text)));
if (existsSync(file("train.json"))) for (const x of data("train")) excluded.add(compact(x.text));
const ids = new Set();
for (const { id, text, expected, pair } of rows) {
  assert(
    typeof id === "string" &&
      !ids.has(id) &&
      typeof pair === "string" &&
      text.trim() &&
      typeof expected === "boolean",
  );
  assert(!excluded.has(compact(text)), "Exact duplicate in comparison sets: " + id);
  ids.add(id);
  excluded.add(compact(text));
  if (!groups.has(pair)) groups.set(pair, []);
  groups.get(pair).push(id);
}
for (const pair of groups.values()) {
  assert.equal(pair.length, 2);
  assert.equal(rows.filter((x) => pair.includes(x.id) && x.expected).length, 1);
}
const runs = {};
function score(name, classify) {
  const errors = [];
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  for (const x of rows) {
    const found = classify(x);
    assert.equal(typeof found, "boolean");
    if (found !== x.expected) errors.push(x.id);
    if (found) x.expected ? tp++ : fp++;
    else x.expected ? fn++ : tn++;
  }
  const correctPairs = [...groups.values()].filter((ids) =>
    ids.every((id) => !errors.includes(id)),
  ).length;
  const frac = (a, b) => (b ? Number((a / b).toFixed(4)) : null);
  runs[name] = {
    tp,
    fp,
    tn,
    fn,
    correct: tp + tn,
    correctPairs,
    precision: frac(tp, tp + fp),
    recall: frac(tp, tp + fn),
    f1: frac(2 * tp, 2 * tp + fp + fn),
    errors,
  };
}
const route =
  /(?:새|대체|다른|바뀐|임시|신규|별도|개인|이|알려준|보내준|새로운|변경된)(?:전화번호|번호|연락처|계정|폰|방|대화방|채팅방|메신저|카톡|메일|이메일|채널|아이디)/u;
const action =
  /연락|전화|답|회신|메시지|문자|저장|이동|등록|추가|옮|들어|오세|톡|보내|통화|넘어|바꿔|대화|사용|입장|참여/u;
score("keyword", (x) => route.test(compact(x.text)) && action.test(compact(x.text)));
if (process.argv.includes("--full")) {
  const { assess } = await import("./app.mjs");
  const predictions = data(filename + "-models");
  assert.deepEqual(
    predictions.map((x) => x.id),
    rows.map((x) => x.id),
  );
  const byId = new Map(predictions.map((x) => [x.id, x]));
  score("previous", (x) => assess(x.text).signals.includes("contact"));
  for (const name of ["character", "kiwi"]) score(name, (x) => byId.get(x.id)[name]);
}
score("engine", (x) => analyzeContact(x.text).requestsChange);
const output = {
  dataset,
  implementation: hash("../src/index.js"),
  rows: rows.length,
  pairs: groups.size,
  runs,
};
if (process.argv.includes("--full"))
  output.inputs = {
    app: hash("app.mjs"),
    train: hash("train.json"),
    baselines: hash("baselines.py"),
    modelOutputs: hash(filename + "-models.json"),
  };
console.log(JSON.stringify(output, null, 2));
