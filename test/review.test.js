import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { reviewContact } from "gyeotnun-engine/review";
import { analyzeContact } from "gyeotnun-engine";
const cjs = createRequire(import.meta.url)("gyeotnun-engine/review");
const fixture = (name) =>
  JSON.parse(readFileSync(new URL("../benchmark/" + name + ".json", import.meta.url)));

test("unchanged rule API and an independent learned margin", () => {
  for (const name of [
    "pairs",
    "hold",
    "confirm",
    "release",
    "direction-v2",
    "field-notice",
    "field-kr",
  ]) {
    for (const { text } of fixture(name)) {
      const result = reviewContact(text);
      assert.deepEqual(result, cjs.reviewContact(text));
      assert.deepEqual(result.rules, analyzeContact(text));
      assert(Number.isFinite(result.model.margin));
      if (result.rules.requestsChange !== result.model.requestsChange) {
        assert(result.reasons.includes("disagreement"));
        assert.equal(result.decision, "review");
      }
      if (result.decision !== "review") {
        assert.equal(result.decision === "change", result.rules.requestsChange);
        assert(!result.rules.conflict);
      }
    }
  }
});
test("empty and unknown text abstain, not an all-clear", () => {
  for (const s of ["", "  ", "🧊🧊🧊"]) {
    const out = reviewContact(s);
    assert.equal(out.decision, "review");
    assert(out.reasons.includes("no_features"));
  }
  assert.throws(() => reviewContact([]), TypeError);
  assert.throws(() => reviewContact("x".repeat(2049)), RangeError);
  assert.doesNotThrow(() => reviewContact("연락".repeat(1024)));
});
test("no raw content or identifying fragment is returned, and calls are isolated", () => {
  const t = "테스트원문 010-0000-0000 a@example.invalid 새 번호로 연락해 주세요.";
  const a = reviewContact(t);
  assert.doesNotMatch(JSON.stringify(a), /테스트원문|0000|example|새 번호/);
  const b = reviewContact("기존 번호에 남겨 줘.");
  assert.deepEqual(a, reviewContact(t));
  assert.deepEqual(b, reviewContact("기존 번호에 남겨 줘."));
});
test("canonical spelling, normalization and non-BMP input", () => {
  const t = "👩‍💻 새 번호로 연락해 주세요.";
  assert.deepEqual(reviewContact(t).model, reviewContact(t.normalize("NFD")).model);
  const r = reviewContact(t);
  assert.equal(
    t.slice(r.rules.events[0].target.span.start, r.rules.events[0].target.span.end),
    "새 번호",
  );
});
