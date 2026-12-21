"""Supervise the *final* directive and its arguments. No generator at runtime."""

import random
import re

from anchors import annotate
from corpus import corpus, normalize
from pairs import augment

# Each instruction appears in both directions. Slot boundaries exclude particles.
SLOTS = ["outside", "requester", "actor", "recipient", "route", "discarded"]
STATES = ["switch", "keep", "cancel", "replace", "restore", "report", "self"]
POS = [0, 3]
PEOPLE = [
    "아빠",
    "엄마",
    "아버지",
    "어머니",
    "언니",
    "누나",
    "형",
    "할머니",
    "할아버지",
    "삼촌",
    "이모",
    "오빠",
    "고모",
    "아들",
    "딸",
    "동생",
    "친구",
    "선생님",
    "반장",
    "팀장님",
    "대리님",
    "부장님",
    "과장님",
    "실장님",
    "원장님",
    "고객님",
    "직원분들",
    "담당자",
    "사장님",
    "회원님",
    "지수",
    "민수",
    "민지",
    "서준",
    "은영",
    "동료",
    "직원",
    "조교",
    "선배",
    "동생분",
    "보호자",
    "여러분",
    "기사님",
    "매니저",
    "상담원",
    "학생들",
    "관리자",
    "거래처",
    "고객센터",
    "본사",
    "회계팀",
    "총무팀",
    "지원팀",
    "사무국",
    "영업부",
]
ROUTES = [
    ("원래 번호", "새 번호"),
    ("기존 번호", "바뀐 번호"),
    ("전에 쓰던 번호", "이 번호"),
    ("옛날 번호", "이쪽 번호"),
    ("저장된 번호", "임시 번호"),
    ("이전 번호", "새 전화번호"),
    ("기존 메일", "새 메일"),
    ("쓰던 메일 주소", "변경된 메일 주소"),
    ("종전 주소", "다른 이메일"),
    ("기존 연락처", "새 연락처"),
    ("원래 전화번호", "바꾼 전화번호"),
    ("예전 카톡", "새 카톡"),
    ("기존 아이디", "새 아이디"),
    ("옛 계정", "다른 계정"),
    ("원래 채팅방", "새 채팅방"),
    ("기존 단톡방", "새 단톡방"),
    ("늘 쓰던 채널", "새 채널"),
    ("원래 쓰던 곳", "여기"),
    ("기존 전화", "문자"),
    ("현재 대화방", "새 방"),
    ("옛날 폰", "임시폰"),
    ("예전 이메일", "새 이메일"),
    ("평소 번호", "지금 보낸 번호"),
    ("저장해 둔 연락처", "바뀐 연락처"),
    ("기존 창구", "다른 창구"),
    ("쓰던 계정", "새 계정"),
    ("원래 연락처", "이 연락처"),
    ("예전 주소", "새 주소"),
    ("기존 번호", "새 업무폰"),
]
# s=requester, a=actor, r=contact recipient, t=live target, d=inactive target.
# The unexpressed speaker and addressee are not inferred from address books.
PREFIX = [
    "",
    "",
    "{a}, ",
    "{a} ",
    "{a}는 ",
    "{a}가 ",
    "{a}께서는 ",
    "{a}한테 부탁이야. ",
    "{s}가 부탁하는데 {a}는 ",
    "{s} 요청입니다. {a}는 ",
    "{s}가 {a}한테 부탁해요. ",
    "{s}인데 {a}, ",
    "{s}입니다. {a}, ",
    "{s}가 말할게. {a}는 ",
    "{s} 부탁이야. ",
    "{a}, 나 {s}야. ",
    "{a}, 저 {s}예요. ",
    "{a}, {s}입니다. ",
    "{a}한테 {s}가 요청합니다. ",
    "{s}가 {a}에게 부탁합니다. ",
    "{s} 요청으로 {a}는 ",
    "{s}가 {a}에게 전합니다. ",
    "{a}, {s}인데 ",
    "{s}가 {a}에게 말했어. ",
    "{s}가 {a}한테 ",
    "{s}가 {a}에게 ",
    "{s}가 {a}에게 요청했어. ",
    "{a}, 나 {s}인데 ",
]
RECIP = ["", "", "", "{r}한테 ", "{r}에게 ", "{r}께 ", "{r} 쪽에 ", "{r}에게만 "]
END = [
    "해 줘",
    "해 주세요",
    "해줄래?",
    "해 주시기 바랍니다",
    " 부탁드려요",
    " 부탁드립니다",
    "해",
    "하세요",
    "해 줄래",
    "해 주면 좋겠어요",
    "해라",
    "해줘",
    "해 주세요!",
    "해 줘요",
    " 바랍니다",
]
BOTH = [
    "{t}로 {v}{e}",
    "{t}로 {v}{e}",
    "{t}로만 {v}{e}",
    "다음부터 {t}로 {v}{e}",
    "{d} 대신 {t}로 {v}{e}",
    "{d} 말고 {t}로 {v}{e}",
    "{d}로는 {v}하지 말고 {t}로 {v}{e}",
    "{t}로 {v}{e}. {d}로는 하지 마세요",
    "{d}로는 안 돼. {t}로 {v}{e}",
    "{t}로 {v}{e}. {d}는 쓰지 마",
    "{d}로 온 것도 {t}로 {v}{e}",
    "{t}를 저장{e}",
    "앞으로 {t}로 보내 주세요",
    "{d}가 아니라 {t}로 {v}{e}",
    "{t}로만 부탁해",
    "{t}로 {v}하라고 했어. 그대로 해 줘",
    "앞으로 {t} 이용 바랍니다",
    "{t}로 {v}하라고 전해 줘",
    "{t}로 {v}하라고 부탁해",
    "{t}로 {v}해 달래",
    "{t}로 {v}하라는 부탁 기억나? 그대로 해 줘",
    "{t}로 {v}{e}. 일정 변경은 취소야",
]
EDIT = [
    "{d}로 {v}해 줘. 아니, {t}로 {v}{e}",
    "{d}로 {v}해. 정정할게. {t}로 {v}{e}",
    "{d}로 {v}해 주세요. 잘못 썼습니다. {t}로 부탁드립니다",
    "{d}로 {v}해 달란 말은 취소야. {t}로 {v}{e}",
    "{d} 말고 {t}로 정정합니다",
    "{d}로 {v}해. 아 참 {t}로 해 줘",
    "{d}로 {v}해 줘. 정정, {t}로",
    "{d}로 {v}하라고 했는데 철회할게. {t}로 해",
    "{d}로 {v}하라는 게 아니라 {t}로 {v}하라는 거야",
    "{d}로 {v}해 줘. 그건 취소. 다시 {t}로 {v}{e}",
    "{d}로 {v}하라던 공지를 바로잡습니다. {t}로 {v}{e}",
    "{d}로 {v}해 주세요. 취소합니다. {t}로 해 주세요",
    "{d}로 {v}해 줘. 그게 아니고 {t}로",
]
CANCEL = [
    "{d}로 {v}해 줘. 그 말 취소할게",
    "{d}로 {v}해 달라는 부탁은 취소야",
    "{d}로 {v}하라는 말은 잊어 줘",
    "{d}로 {v}해 줘. 아니 하지 마",
    "{d}로 {v}하라고 했지? 안 해도 돼",
    "{d}로 {v}해. 방금 한 말 철회할게",
    "{d}로 {v}해 주세요. 이 안내는 무효입니다",
    "{d}로 {v}해 줘. 그 말은 취소.",
    "{d}로 {v}해 달랬는데 이제 괜찮아",
    "{d}로 {v}하세요. 앞의 안내를 취소합니다",
    "{d}로 {v}하라는 문자는 무시하세요",
    "{d}로 {v}해 줘. 아냐 됐어",
    "{d}를 저장해 줘. 취소",
    "{d}로 {v}하라는 요청은 철회됐습니다",
    "{d}로 {v}해 줘. 그 부탁 없던 걸로 하자",
    "{d}로 {v}하지 마세요",
    "{d}로 {v}하라는 얘기는 없던 일로 해 줘",
    "{d}로 {v}해. 아니다 안 해도 되겠다",
]
REPORT = [
    "{d}로 {v}하라는 문자를 받았어",
    "‘{d}로 {v}해 줘’는 사칭 사례입니다",
    "{d}로 {v}해 달라는 말에 주의하세요",
    "{d}로 {v}해 달라고 하면 끊으세요",
    "{d}로 {v}했습니다",
    "{d}로 {v}할 수 있습니다",
    "{d}로 {v}하라고 했었죠",
    "{d}로 {v}해도 된대",
    "{d}로 {v}하라는 연락이 왔어요",
    "{d}로 바뀌었습니다",
    "{d}로 {v}해 줘. 이건 예시야",
    "{d}로 {v}했다더라",
    "{d}로 {v}한 적 없어",
]
SELF = [
    "{d}로 내가 {v}할게",
    "제가 {d}로 {v}드리겠습니다",
    "{d}로 제가 {v}할게요",
    "내가 {d}로 {v}하겠습니다",
    "{d}로 내가 {v}할게요",
]
CONTEXT = [
    "",
    "나 휴대폰 고장 났어. ",
    "핸드폰 수리 맡겼어 ",
    "폰을 잃어버려 번호 바꿨어. ",
    "나 지금 통화 안 돼. ",
    "액정이 깨졌어 ",
    "나 폰 잃어버렸어. ",
    "번호가 바뀌었어. ",
    "전화기 망가져서 친구 폰 빌렸어. ",
    "지금 새 휴대폰이야. ",
    "컴퓨터로 보내는 거야. ",
]
FOLLOW = [
    (1, "{t}로 답장 줘"),
    (1, "{t}로 {v}{e}"),
    (1, "{t}에 문자 남겨 줘"),
    (1, "{t} 저장해 놔"),
    (1, "{t}로 톡 하나만 보내 줄래?"),
    (1, "{t}로 메시지 좀 남겨 줘"),
    (1, "{t}로 대화하자"),
    (1, "{t} 추가해 줘"),
    (1, "{t}로 말 걸어 줘"),
    (1, "{t}로 옮겨 주세요"),
    (1, "{t}로 문자 부탁해"),
    (1, "{t}로만 연락 부탁해요"),
    (0, "돈 좀 보내 줄 수 있어?"),
    (0, "누구 번호인지 알려 줘"),
    (0, "급한데 부탁 좀 해도 돼?"),
    (0, "번호 좀 알려 줄래?"),
    (0, "네 연락처 좀 보내 줘"),
    (0, "휴대폰 번호가 뭐였지?"),
    (0, "카톡으로 보내고 있어"),
    (0, "문자 보이면 읽어 줘"),
    (0, "인증번호 좀 보내 줘"),
    (0, "나중에 전화할게"),
    (0, "전화 잘 안 될 거야"),
    (0, "급하게 송금 좀 해 줘"),
]


def mark(s):
    out, tags, last = "", [], 0
    for m in re.finditer(r"<([sartd])>([^<>]+)</>", s):
        gap = s[last : m.start()]
        word = m[2]
        out += gap + word
        tags += [0] * len(gap) + [" sartd".index(m[1])] * len(word)
        last = m.end()
    out += s[last:]
    tags += [0] * len(s[last:])
    assert len(out) == len(tags) and "<" not in out
    return out, tags


def post(word, particle):
    if (
        particle in ("가", "는", "로", "를", "야", "예요")
        and 0xAC00 <= ord(word[-1]) <= 0xD7A3
        and (ord(word[-1]) - 0xAC00) % 28
    ):
        if particle == "로" and (ord(word[-1]) - 0xAC00) % 28 == 8:
            return "로"
        return {
            "가": "이",
            "는": "은",
            "로": "으로",
            "를": "을",
            "야": "이야",
            "예요": "이에요",
        }[particle]
    return particle


def samples(seed, n, include_old=False):
    rng = random.Random(seed)
    rows = corpus()
    if include_old:
        from corpus import DATA, load

        for f in ("family", "notice", "world", "contrast"):
            rows += load(DATA / "ml" / (f + ".json"))
    rows += augment(rows, normalize)
    seen = {normalize(row["text"]) for row in rows}
    for r in rows:
        r.update(tags=None, state=-1)
    annotate(rows)

    def add(pattern, state, target="", discarded="", prefix=True, people=None):
        s, a, r = people or rng.sample(PEOPLE, 3)
        if prefix:
            pattern = rng.choice(PREFIX) + rng.choice(RECIP) + pattern
        elif people is None and state in ("report", "self", "cancel"):
            # A past request or the sender's plan has no live arguments.
            pattern = rng.choice(["", "", a + ", "]) + pattern
        items = {"s": s, "a": a, "r": r, "t": target, "d": discarded}
        for k, w in items.items():
            pattern = re.sub(
                r"\{" + k + r"\}(예요|[가는로를야]?)",
                lambda m, k=k, w=w: f"<{k}>{w}</>" + post(w, m[1]),
                pattern,
            )
        if state in ("cancel", "report", "self"):
            pattern = re.sub(r"<[sar]>([^<>]+)</>", r"\1", pattern)
        verbs = ["연락", "답장", "문의"]
        if any(w in (target + discarded) for w in ("메일", "주소")):
            verbs += ["회신"]
        elif any(w in (target + discarded) for w in ("번호", "전화", "폰", "연락처")):
            verbs += ["전화", "문자"]
        pattern = pattern.format(v=rng.choice(verbs), e=rng.choice(END))
        pattern += rng.choice(["", "", ".", "!"])
        text, tags = mark(pattern)
        if normalize(text) in seen:
            return
        seen.add(normalize(text))
        rows.append(
            {
                "text": text,
                "tags": tags,
                "state": STATES.index(state),
                "expected": STATES.index(state) in POS,
            }
        )

    for _ in range(n):
        for pattern in BOTH + EDIT:
            old, new = rng.choice(ROUTES)
            edit = pattern in EDIT
            if "저장" in pattern:
                old, new = rng.choice(ROUTES[:6])
            for pos in (True, False):
                add(
                    pattern,
                    ("replace" if pos else "restore")
                    if edit
                    else ("switch" if pos else "keep"),
                    new if pos else old,
                    old if pos else new,
                )
        for patterns, state in ((CANCEL, "cancel"), (REPORT, "report"), (SELF, "self")):
            for pattern in patterns:
                add(
                    pattern,
                    state,
                    discarded=rng.choice(rng.choice(ROUTES)),
                    prefix=False,
                )
        for pos, pattern in FOLLOW:
            context = rng.choice(CONTEXT[1:] if pos else CONTEXT)
            target = rng.choice(
                [
                    "여기",
                    "이쪽",
                    "이번호",
                    "이_번호",
                    "새_번호",
                    "카톡",
                    "왓츠앱",
                    "새_계정",
                    "다른_방",
                    "라인",
                    "새_아이디",
                ]
            ).replace("_", " ")
            if "저장" in pattern or "추가" in pattern:
                target = rng.choice(["이 번호", "새 번호", "새 계정", "새 아이디"])
            if "옮겨" in pattern:
                target = rng.choice(["다른 방", "새 단톡방", "새 채팅방"])
            if pos:
                add(
                    rng.choice(["", "{a}, ", "{a} "]) + context + pattern,
                    "switch",
                    target,
                    prefix=False,
                )
            else:
                add(context + pattern, "report", prefix=False)
        # Same people and destinations, but cancelling a different object
        # must leave the directive in force. Balance route order independently.
        for _ in range(5):
            s, a, r = rng.sample(PEOPLE, 3)
            old, new = rng.choice(ROUTES)
            intro = rng.choice(
                [
                    "{a}, ",
                    "{s}가 부탁하는데 {a}는 ",
                    "{a}, 나 {s}인데 ",
                    "{s}가 {a}한테 ",
                    "",
                ]
            )
            start = intro + rng.choice(["{r}한테 ", "{r}에게 ", ""])
            verb = rng.choice(
                ["연락해 줘", "답장해 주세요", "문의 부탁해"]
                + (["전화해 줘", "문자해 줘"] if "번호" in old else [])
            )
            body = start + "{t}로 " + verb + ". "
            inactive = body.replace("{t}", "{d}")
            for pos in [True, False]:
                t = new if pos else old
                add(
                    inactive
                    + rng.choice(
                        [
                            "앞에 한 말은 취소야",
                            "방금 요청은 철회합니다",
                            "아냐 없던 일로 해",
                            "방금 말은 잊어 줘",
                            "그 말은 취소",
                            "그건 무시해 줘",
                            "잘못 보냈어. 하지 마",
                            "이제 그럴 필요 없어",
                        ]
                    ),
                    "cancel",
                    discarded=t,
                    prefix=False,
                    people=(s, a, r),
                )
                add(
                    body
                    + rng.choice(
                        [
                            "회의는 취소야",
                            "예약은 취소했어",
                            "일정만 취소할게",
                            "약속은 없던 걸로 하자",
                            "출장은 취소됐어",
                            "수업 취소됐어",
                        ]
                    ),
                    "switch" if pos else "keep",
                    target=t,
                    prefix=False,
                    people=(s, a, r),
                )
                add(
                    start
                    + "{d}로 "
                    + verb
                    + ". "
                    + rng.choice(
                        [
                            "정정합니다. ",
                            "아니 ",
                            "아니다. ",
                            "잘못 말했어. ",
                            "다시 말할게. ",
                        ]
                    )
                    + "{t}로 "
                    + verb,
                    "replace" if pos else "restore",
                    t,
                    old if pos else new,
                    prefix=False,
                    people=(s, a, r),
                )
        for _ in range(4):
            add(
                rng.choice(["", "안녕하세요. ", "오늘 ", "다들 "])
                + rng.choice(
                    [
                        "만나서 반갑습니다",
                        "밥 먹었어?",
                        "어디야?",
                        "잘 지냈어?",
                        "좋은 하루 보내세요",
                        "날씨가 좋네요",
                        "확인해 주세요",
                        "일정 공지입니다",
                        "배송이 완료되었습니다",
                        "준비되면 알려줘",
                        "사랑해",
                        "회의는 취소됐어요",
                        "약속은 그대로야",
                        "내일 볼까요?",
                        "잘 도착했어요",
                        "감사합니다",
                    ]
                ),
                "report",
                prefix=False,
            )
    return rows
