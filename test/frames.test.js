import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { inferContact } from "gyeotnun-engine/frames";
import { reviewContact } from "gyeotnun-engine/review";
import { makeDecoder } from "../src/frame-core.js";
import order from "../src/frame-weights.js";
import context from "../src/context-weights.js";
const cjs = createRequire(import.meta.url)("gyeotnun-engine/frames");
const parts = (text) => {
  const x = inferContact(text);
  return Object.fromEntries(
    Object.entries(x.roles).map(([k, v]) => [k, v ? text.slice(v.start, v.end) : null]),
  );
};
test("two JS decoders reproduce separate Python training probes", () => {
  for (const [w, f] of [
    [order, "training"],
    [context, "context-training"],
  ]) {
    const read = makeDecoder(w);
    const data = JSON.parse(
      readFileSync(new URL("../benchmark/frames/" + f + ".json", import.meta.url)),
    );
    for (const p of data.parity) {
      const r = read(p.text);
      assert.equal(r.state, p.state);
      assert(Math.abs(r.margin - p.margin) < 0.003);
      const tags = Array.from(p.text, () => 0);
      for (const span of r.spans) tags.fill(w.slots.indexOf(span.key), span.start, span.end);
      assert.deepEqual(tags, p.tags);
    }
  }
});
test("separate requester, actor, recipient and endpoint", () => {
  assert.deepEqual(parts("엄마, 나 아들이야. 아빠한테 새 번호로 연락해 줘."), {
    requester: "아들",
    actor: "엄마",
    recipient: "아빠",
    route: "새 번호",
    discarded: null,
  });
  assert.equal(parts("📱 엄마, 누나한테 새 번호로 연락해 줘.").recipient, "누나");
  assert.equal(parts("새 번호로 연락해 주세요.").actor, null);
});
test("replacing an instruction in either direction invalidates the first route", () => {
  for (const [a, b, v, state] of [
    ["새 번호", "기존 번호", "no_signal", "restore"],
    ["기존 번호", "새 번호", "change", "replace"],
  ]) {
    const s = "아빠, 엄마한테 " + a + "로 연락해 줘. 정정할게. " + b + "로 연락해 줘.";
    const out = inferContact(s);
    assert.equal(out.model.state, state);
    assert.equal(out.decision, v);
    assert.equal(parts(s).route, b);
    assert.equal(parts(s).discarded, a);
  }
});
test("withdrawals and sender plans have no live destination", () => {
  for (const [s, v] of [
    ["새 번호로 전화해 줘. 그 말은 취소야.", "cancel"],
    ["이번엔 제가 새 번호로 연락할게요.", "self"],
  ]) {
    const out = inferContact(s);
    assert.equal(out.model.state, v);
    assert.equal(out.decision, "no_signal");
    assert.equal(out.roles.route, null);
  }
});
test("ambiguous or unknown input does not publish a guessed contact", () => {
  for (const s of ["", "🥨🥨", "새 번호로 전화해 줘. 기존 번호로 전화해 줘."]) {
    const x = inferContact(s);
    assert.equal(x.decision, "review");
    assert(x.reasons.length);
    assert(Object.values(x.roles).every((v) => v === null));
  }
  assert.throws(() => inferContact(1), TypeError);
  assert.throws(() => inferContact("🚲".repeat(1025)), RangeError);
});
test("offline modules agree, no text echo or invalid offsets", () => {
  for (const s of [
    "비공개테스트 010-0000-0000 새 번호로 연락해 줘.",
    "🚲".repeat(1024),
    "가".repeat(2048),
    "엄마, 새 번호로 연락해 줘.",
    "새 번호로 연락해 주세요.".normalize("NFD"),
    "\u200b😅👩‍💻🙈",
  ]) {
    const x = inferContact(s);
    assert.deepEqual(cjs.inferContact(s), x);
    assert.deepEqual(x.prior, reviewContact(s));
    assert(Number.isFinite(x.model.margin));
    assert(!JSON.stringify(x).includes("010-0000-0000"));
    if (x.decision === "change") assert(x.roles.route);
    const taken = new Set();
    for (const v of Object.values(x.roles).filter(Boolean)) {
      assert(v.start >= 0 && v.end <= s.length && v.start < v.end);
      for (let i = v.start; i < v.end; i++) {
        assert(!taken.has(i));
        taken.add(i);
      }
    }
  }
});
