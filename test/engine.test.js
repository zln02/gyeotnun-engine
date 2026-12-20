import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { analyzeContact as analyze, MAX_INPUT_LENGTH } from "../src/index.js";
const cjs = createRequire(import.meta.url)("..");
const pairs = [
  [
    "새 번호로 연락하고 기존 번호로는 연락하지 마세요.",
    "기존 번호로 연락하고 새 번호로는 연락하지 마세요.",
  ],
  ["기존 대화방에서 새 대화방으로 옮겨 주세요.", "새 대화방에서 기존 대화방으로 옮겨 주세요."],
  ["예전 번호는 지우고 이 번호를 저장해 줘.", "이 번호는 지우고 예전 번호를 저장해 줘."],
  ["기존 연락처 대신 새 연락처로 전화하세요.", "새 연락처 대신 기존 연락처로 전화하세요."],
  ["새 번호로 연락해 주세요.", "새 번호로 연락하지 마세요."],
  ["다른 채팅방으로 옮겨 주세요.", "다른 채팅방으로 옮기라는 요청을 거절했습니다."],
  ["새 번호로 답장해 줘.", "새 번호로 답장하라는 문자를 신고하세요."],
  ["새 번호로\n저장해 주세요.", "새 번호로\n저장 완료했습니다."],
  ["이 번호로 문자를 달라고 했어요.", "이 번호로 문자를 보냈어요."],
  ["새 번호로 전화하라고 했어요.", "새 번호로 전화하라고 한 적 없어요."],
  ["기존 번호로 연락하지 말고 새 번호로 연락하세요.", "새 번호로 연락하지 말고 기존 번호로 연락하세요."],
  ["새 연락처로 바꿔 주세요.", "새 연락처로 변경이 완료되었어요."],
  ["새 번호에 저장해 주세요.", "새 번호로 연락할 필요가 없습니다."],
  ["다른 채팅방으로 와 줘.", "다른 채팅방 이동은 금지되어 있습니다."],
  ["새 번호로 연락 바랍니다.", "새 번호라는 뜻이었어요."],
  ["새 메일 주소로 회신해 주세요.", "새 메일 주소로 회신한 기록입니다."],
  ["새 계정으로 메시지를 보내 줘.", "새 계정에서 메시지를 보냈어."],
  ["번호 바꿨어. 여기로 연락 줘.", "번호가 바뀌었습니다."],
  ["새 연락처를 등록해 줄래?", "기존 연락처를 그대로 사용해 주세요."],
  ["기존 번호 대신 새 번호로 전화하세요.", "새 번호로 연락하라는 말은 무시하세요."],
  ["문자 말고 메일로 옮겨 주세요.", "도서관 수업은 네 시에 시작됩니다."],
  ["주의사항을 읽으세요. 새 번호로 전화해 주세요.", "새 번호로 전화하라는 메시지에 주의하세요."],
  ["새 번호로 저장하고 바로 연락하세요.", "새 번호로 저장했어요."],
  ["비공개 채팅방에 들어와 주세요.", "새 대화방이 폐쇄됐어요."],
];
for (const [i, p] of pairs.entries())
  test("direction pair " + i, () => {
    for (const [j, s] of p.entries()) {
      const r = analyze(s);
      assert.equal(r.requestsChange, j === 0, s);
      assert.equal(r.intent === "switch", j === 0, s);
      assert.deepEqual(cjs.analyzeContact(s), r);
    }
  });
test("scope attaches to a single target", () => {
  const r = analyze(pairs[0][0]);
  assert.deepEqual(
    r.events.map((e) => [e.target.kind, e.stance]),
    [
      ["alternate", "request"],
      ["known", "prohibit"],
    ],
  );
  assert.equal(r.conflict, false);
  assert.equal(analyze(pairs[0][1]).intent, "keep");
});
test("source and destination are not interchangeable", () => {
  for (const [i, s] of pairs[1].entries()) {
    const e = analyze(s).events[0];
    assert.equal(e.source.kind, i ? "alternate" : "known");
    assert.equal(e.target.kind, i ? "known" : "alternate");
  }
});
test("simultaneous opposed requests need review", () => {
  const r = analyze("기존 번호로 연락하세요. 새 번호로도 연락해 주세요.");
  assert(r.conflict && r.requestsChange);
});
test("offsets are relative to the unmodified string", () => {
  for (const t of ["새 번\n호", "새 번\u200b호", "새 번호".normalize("NFD"), "새 번호"]) {
    const s = "🙂 안내. " + t + "로 연락해 주세요.";
    const e = analyze(s).events.find((x) => x.stance === "request");
    assert.equal(s.slice(e.target.span.start, e.target.span.end), t);
    assert.equal(s.slice(e.verb.start, e.verb.end), "연락");
  }
});
test("no raw text, predictable errors and no state carried across calls", () => {
  const t = "라임연습용 010-0000-0000 예시@example.invalid 새 번호로 연락해 주세요.";
  assert.doesNotMatch(JSON.stringify(analyze(t)), /라임|0000|example|새 번호/);
  assert.equal(analyze("").intent, "none");
  for (const t of [null, undefined, [], {}, 1]) assert.throws(() => analyze(t), TypeError);
  assert.throws(() => analyze("a".repeat(MAX_INPUT_LENGTH + 1)), RangeError);
  assert.doesNotThrow(() => analyze("번호".repeat(1024)));
  assert.equal(analyze("문자를 보내 주세요.").requestsChange, false);
});
test("no unbounded or invalid spans on generated text", () => {
  let state = 347;
  const draw = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0);
  const tokens = [
    "새 번호",
    "로",
    "기존",
    "🟢",
    ".",
    ",",
    "연락해 줘",
    "거절",
    "응하지",
    "말고",
    "저장",
    "알려",
    "차단",
    "\n",
    "\u200c",
    "\u1100",
    "\ud800",
    "대신",
    "전화",
    "메신저",
  ];
  for (let n = 0; n < 500; n++) {
    const s = Array.from({ length: 3 + (draw() % 35) }, () => tokens[draw() % tokens.length]).join(" ");
    const r = analyze(s);
    assert.deepEqual(r, analyze(s));
    for (const e of r.events)
      for (const span of [e.source?.span, e.target.span, e.verb, e.operator].filter(Boolean)) {
        assert(span.start >= 0 && span.start < span.end && span.end <= s.length);
      }
  }
});

for (const [input, expected] of [
  ["새 번호로 연락해 주세요\n늦지 마세요", true],
  ["새 번호로 연락하는 대신 기존 번호로 연락하세요.", false],
  ["기존 번호로 연락하는 대신 새 번호로 연락하세요.", true],
  ["이메일로 답장해 주세요.", false],
  ["새 이메일로 답장해 주세요.", true],
  ["새 계정에서 로그아웃해 주세요.", false],
  ["새 전화번호가 맞는지 확인해 주세요.", false],
])
  test(input, () => assert.equal(analyze(input).requestsChange, expected));

for (const [s, expected] of [
  ["회신해 보세요, 새 이메일로요.", true],
  ["회신해 보셨어요, 새 이메일로요?", false],
  ["다른 채팅방을 쓰실 필요가 없어요.", false],
  ["신규 문의처로 연락 가능해요.", false],
  ["변경 후 연락처로 보내 주세요.", true],
  ["변경 전 연락처로 보내 주세요.", false],
  ["새 예약 번호로 고쳐 주세요.", true],
  ["새 대화방은 그대로 두고 기존 방에 답장해 줘.", false],
])
  test("scope / " + s, () => assert.equal(analyze(s).requestsChange, expected));

test("an explicit cancellation applies only to the prior request", () => {
  const s = "새 번호로 연락하세요. 그건 취소야. 기존 번호로 해 줘.";
  const r = analyze(s);
  assert.equal(r.intent, "keep");
  assert.equal(r.events[0].stance, "describe");
  const { start, end } = r.events[0].operator;
  assert(s.slice(start, end).includes("취소"));
});
for (const [s, change] of [
  ["공지 게시판 말고 쪽지로 넘어가자.", true],
  ["쪽지로 넘어가지 말고 여기 댓글로 계속하자.", false],
  ["개인 채팅 대신 여기 게시판으로 부탁해요.", false],
  ["동호회 방을 따로 열었어. 거기 들어와.", true],
  ["동호회 방을 따로 열었어. 그냥 알려 주는 거야.", false],
  ["회의 끝나면 전화해 줘. 바뀐 연락처로!", true],
  ["기존 메신저 말고 새 채팅으로 하자.", true],
  ["새 번호로 보내 주실 필요 없어요.", false],
  ["새 번호로 연락하고 주소록을 정리하세요.", true],
])
  test("discourse / " + s, () => assert.equal(analyze(s).requestsChange, change));

for (const [s, change] of [
  ["기존 게시판 대신 쪽지로 참석 여부를 알려 주세요.", true],
  ["새 이메일 주소 대신 이 메일에 회신해 주세요.", false],
  ["이 주소로 물건을 보내 주세요.", false],
  ["새 계정 말고 원래 쓰던 걸로 연락해.", false],
  ["이 계정에 사진을 올리지 마세요.", false],
  ["휴대폰은 그대로예요. 연락처는 고쳐 적어 뒀어요.", false],
  ["전화는 끊고 문자로 얘기하자.", true],
  ["새 계정은 로그아웃했어요.", false],
])
  test("channel / " + s, () => assert.equal(analyze(s).requestsChange, change));
