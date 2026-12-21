import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { detectChange, locateRoute, inspectMessage } from "gyeotnun-engine/split";

const cjs = createRequire(import.meta.url)("gyeotnun-engine/split");

test("the linear component reproduces the training probes before the sequence adjustment", () => {
  const training = new URL("../benchmark/v5/training.json", import.meta.url);
  const { probes } = JSON.parse(readFileSync(training, "utf8"));
  assert.ok(probes.length);
  for (const { text, margin } of probes) {
    assert.ok(Math.abs(detectChange(text).linear - margin) < 0.00001);
  }
});

test("inspectMessage reports only the selected expression at original UTF-16 offsets", () => {
  for (const [text, expected] of [
    ["📱 엄마, 누나한테 새 번호로 연락해 줘.", "새 번호"],
    ["문자 상담은 종료됐습니다. 이제 새 채팅방으로 문의해 주세요.", "새 채팅방"],
    ["앞으로는 새 메일로 연락해 주세요.", "새 메일"],
  ]) {
    const result = inspectMessage(text);
    assert.equal(result.version, 1);
    assert.equal(result.intent.decision, "change");
    assert.deepEqual(result.intent, detectChange(text));
    assert.deepEqual(result.route, locateRoute(text));
    const start = text.indexOf(expected);
    assert.deepEqual(result.route.span, { start, end: start + expected.length });
    assert.ok(Number.isFinite(result.route.score));
    assert.ok(result.route.gap === null || result.route.gap >= 0);
  }
});

test("a route can be present in a cancelled or ambiguous message but must stay hidden", () => {
  for (const [text, decision] of [
    ["새 번호로 전화해 줘. 그 말은 취소야.", "no_signal"],
    ["새 번호로 전화해 줘. 기존 번호로 전화해 줘.", "review"],
  ]) {
    assert.ok(locateRoute(text));
    const result = inspectMessage(text);
    assert.equal(result.intent.decision, decision);
    assert.equal(result.route, null);
  }
});

test("a predicted change does not force an invented destination", () => {
  const r = inspectMessage("이걸로 바꿔 줘.");
  assert.equal(r.intent.decision, "change");
  assert.equal(r.route, null);
});

test("empty or unknown messages abstain and all entry points enforce UTF-16 input bounds", () => {
  for (const text of ["", "  ", "🥨🥨"]) {
    const r = inspectMessage(text);
    assert.equal(r.intent.decision, "review");
    assert.equal(r.route, null);
  }
  for (const fn of [detectChange, locateRoute, inspectMessage]) {
    assert.throws(() => fn({ text: "새 번호" }), TypeError);
    assert.throws(() => fn("🚲".repeat(1024) + "가"), RangeError);
    assert.doesNotThrow(() => fn("🚲".repeat(1024)));
  }
});

test("ESM and CommonJS agree and expose no original text", () => {
  for (const text of [
    "비공개테스트 010-0000-0000 a@example.invalid 새 번호로 연락해 주세요.",
    "새 번호로 연락해 주세요.".normalize("NFD"),
    "📱 기존 번호로 연락해 주세요.",
    "새 번호로 전화해 줘. 기존 번호로 전화해 줘.",
  ]) {
    const actual = inspectMessage(text);
    assert.deepEqual(cjs.inspectMessage(text), actual);
    assert.deepEqual(cjs.detectChange(text), actual.intent);
    assert.deepEqual(cjs.locateRoute(text), locateRoute(text));
    assert.deepEqual(Object.keys(actual).sort(), ["intent", "route", "version"]);
    assert.doesNotMatch(JSON.stringify([actual, locateRoute(text)]), /비공개|0000-0000|example|번호/);
    for (const key of ["margin", "linear", "sequence"]) {
      assert.ok(Number.isFinite(actual.intent[key]));
    }
  }
});
