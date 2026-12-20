import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeContact as analyze } from "gyeotnun-engine";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const cjs = require("gyeotnun-engine");
const read = (name) =>
  JSON.parse(readFileSync(new URL("../benchmark/" + name + ".json", import.meta.url)));
for (const name of [
  "pairs",
  "hold",
  "confirm",
  "release",
  "field-kr",
  "field-notice",
  "field-overseas",
  "direction-v2",
]) {
  test("reviewed regression cases · " + name, () => {
    for (const row of read(name)) {
      const actual = analyze(row.text);
      assert.equal(actual.requestsChange, row.expected, row.id);
      assert.deepEqual(actual, cjs.analyzeContact(row.text));
      if (row.target) {
        const slice = (p) => row.text.slice(p.start, p.end);
        const requests = actual.events.filter(
          (e) => e.stance === "request" && ["contact", "save", "move"].includes(e.action),
        );
        assert.equal(requests.length, 1, row.id);
        assert.equal(actual.conflict, false, row.id);
        assert.equal(actual.intent, row.expected ? "switch" : "keep", row.id);
        assert.equal(slice(requests[0].target.span), row.target, row.id);
        assert.equal(slice(requests[0].verb), row.verb, row.id);
      }
    }
  });
}
test("do not infer an endpoint across missing or competing references", () => {
  for (const t of [
    "새 번호 또는 예전 번호 두 개가 있어. 그쪽으로 연락 부탁해.",
    "번호 바꿨어. 다른 얘기부터 할게. 그쪽으로 문자 줘.",
    "새 채널에서는 공지만 봅니다. 질문은 여기에 올려 주세요.",
    "새 방으로 옮기고 가구를 옮겨 줘.",
    "호텔 방 청소하고 새 방으로 옮겨 주세요.",
    "새 핸드폰에 사진을 저장해 줘.",
    "새 번호로 돈을 보내 주세요.",
    "새 번호로 연락해 달라는 문자 받았어요.",
    "새 번호로 연락하라고? 수상하네.",
    "새 번호로 연락해 주세요. 이건 사칭 문자 예시입니다.",
    "문자 예시입니다. 새 번호로 전화 부탁해.",
    "이 번호로 저장해 줘. 아니 취소. 원래 번호로 해.",
  ])
    assert.equal(analyze(t).requestsChange, false, t);
});
test("a prohibited call does not prohibit a separate text request", () => {
  const r = analyze("새 번호에는 전화하지 마. 문자로만 연락해.");
  assert.equal(r.requestsChange, true);
  assert.deepEqual(
    r.events.map((e) => e.stance),
    ["prohibit", "request"],
  );
  assert.equal(r.conflict, true);
});
test("preserve original endpoint, action and cancellation offsets through normalization", () => {
  const s = "☎️ 새 번\n호로 문자를 보내 주세요. 그 말은 취소.";
  const a = analyze(s);
  const e = a.events[0];
  const slice = (p) => s.slice(p.start, p.end);
  assert.equal(a.requestsChange, false);
  assert.deepEqual(
    [slice(e.target.span), slice(e.verb), slice(e.operator)],
    ["새 번\n호", "보내", "그 말은 취소"],
  );
});
test("international public scenarios, rewritten in Korean for development", () => {
  for (const t of [
    "엄마, 친구 폰에서 보내. 급해서 그러는데 새 번호로 왓츠앱 메시지 남겨 줘.",
    "엄마 폰을 떨어뜨렸어. 이게 내 새 번호야. 읽으면 답장 줘.",
    "엄마 너무 더워서 힘들어. 이 번호로 문자 줘.",
  ])
    assert.equal(analyze(t).requestsChange, true, t);
});

test("a suspended channel supplies context but never overrides an explicit existing address", () => {
  const s = "전화 상담을 잠시 중단합니다. 메일 help@example.invalid로 문의해 주세요.";
  const r = analyze(s);
  assert(r.requestsChange);
  assert.doesNotMatch(JSON.stringify(r), /help|example|invalid/);
  assert.equal(analyze("메일 help@example.invalid로 문의해 주세요.").requestsChange, false);
  assert.equal(analyze("전화 상담을 잠시 중단합니다. 기존 메일로 문의해 주세요.").intent, "keep");
  assert.equal(analyze("전화 대신 이메일로 문의해 주세요.").intent, "switch");
});
test("realistic length and repeated input remain bounded", () => {
  for (const unit of ["가", "🙂", "번호", "새 번호로 전화.", "e.x-a_m", "문자 친구 등록", "𝄞."]) {
    const input = unit.repeat(Math.ceil(2048 / unit.length)).slice(0, 2048);
    const first = analyze(input);
    assert.deepEqual(first, cjs.analyzeContact(input));
    for (const event of first.events) assert(event.target.span.end <= input.length);
  }
});
