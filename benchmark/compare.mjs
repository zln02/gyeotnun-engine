// Optional local reproduction of app and ML baselines on the final reserve.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const bytes = (n) => readFileSync(new URL(n, import.meta.url));
const read = (n) => JSON.parse(bytes(n + ".json"));
const sha = (n) => createHash("sha256").update(bytes(n)).digest("hex");
const snapshot = read("release-first");
assert.equal(sha("app.mjs"), snapshot.inputs.app);
assert.equal(sha("train.json"), snapshot.inputs.train);
assert.equal(sha("baselines.py"), snapshot.inputs.baselines);
const { assess } = await import("./app.mjs");
const reserve = read("reserve-first");
const data = Object.keys(reserve.hashes).flatMap((n) => {
  assert.equal(sha(n + ".json"), reserve.hashes[n]);
  return read(n);
});
const predictions = read("reserve-models");
assert.deepEqual(
  data.map((x) => x.id),
  predictions.map((x) => x.id),
);
const compact = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\s\p{Cf}]/gu, "");
const seen = new Set(read("train").map((r) => compact(r.text)));
for (const x of data) assert(!seen.has(compact(x.text)), x.id);
const results = {};
const score = (name, fn) => {
  let tp = 0,
    fp = 0,
    tn = 0,
    miss = 0;
  const errors = [];
  for (const [i, r] of data.entries()) {
    const yes = fn(r, i);
    assert.equal(typeof yes, "boolean");
    if (yes !== r.expected) errors.push(r.id);
    if (r.expected) yes ? tp++ : miss++;
    else yes ? fp++ : tn++;
  }
  results[name] = { tp, fn: miss, fp, tn, correct: tp + tn, errors };
};
const route =
  /(?:새|대체|다른|바뀐|임시|신규|별도|개인|이|알려준|보내준|새로운|변경된)(?:전화번호|번호|연락처|계정|폰|방|대화방|채팅방|메신저|카톡|메일|이메일|채널|아이디)/u;
const action =
  /연락|전화|답|회신|메시지|문자|저장|이동|등록|추가|옮|들어|오세|톡|보내|통화|넘어|바꿔|대화|사용|입장|참여/u;
score("keyword", (x) => route.test(compact(x.text)) && action.test(compact(x.text)));

score("app", (x) => assess(x.text).signals.includes("contact"));
for (const name of ["character", "kiwi"]) score(name, (_, i) => predictions[i][name]);
console.log(
  JSON.stringify({ hashes: reserve.hashes, modelOutputs: sha("reserve-models.json"), results }, null, 2),
);
