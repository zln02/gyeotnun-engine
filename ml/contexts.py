"""Supplemental contrast training: action vs notice, deictic vs explicit.
All values originate from development vocabulary or synthetic templates.
"""

from random import Random

from corpus import normalize
from frames import PEOPLE, POS, ROUTES, STATES, mark, post


def supplement(rows, seed):
    rng = Random(seed)
    seen = {normalize(x["text"]) for x in rows}

    def emit(s, state):
        text, tags = mark(s)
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

    services = [
        "카카오톡 채널",
        "공식 채팅방",
        "새 상담 채널",
        "고객 지원 게시판",
        "고객센터 메일",
        "학교 이메일",
        "대표 전화번호",
        "모바일 앱",
        "상담 전화",
        "다른 계정",
        "업무용 이메일",
        "담당 부서 주소",
        "오픈채팅방",
        "안내 게시판",
        "온라인 문의 창구",
        "새 고객센터",
        "온라인 상담",
        "행정실 연락처",
        "이메일",
        "새 메신저",
        "일대일 문의함",
        "지원팀 메일",
        "운영자 계정",
        "공식 홈페이지",
        "비상 연락처",
    ]
    people = [
        "신청자",
        "학생",
        "이용자",
        "선생님",
        "회원님",
        "담당자",
        "접수하신 분",
        "학부모님",
        "전공자",
        "교직원",
        "입주민",
        "고객님",
        "수강생",
        "재학생",
        "신입 회원",
    ]
    adj = ["해당", "아래", "신규", "별도", "변경된", "임시", "다음", "전용", "새로운"]
    for _ in range(160):
        mode = rng.choice(services)
        a = rng.choice(people)
        x = rng.choice(["", f"<a>{a}</>" + post(a, "는") + " ", f"<a>{a}</>께서는 "])
        p = rng.choice(
            [
                "기존 창구 운영이 종료됩니다. ",
                "점검으로 연결이 안 될 때에는 ",
                "업무 중에는 통화가 어려우니 ",
                "기존 서비스가 종료되어 ",
                "상담 번호가 변경되었습니다. ",
                "앞으로는 전화 대신 ",
                "전화 상담을 잠시 중단합니다. ",
                "종전 방식의 접수는 불가능합니다. ",
            ]
        )
        w = rng.choice([mode, rng.choice(adj) + " " + mode])
        t = f"<t>{w}</>"
        d = rng.choice(
            [
                "연락 바랍니다",
                "문의해 주세요",
                "회신해 주시기 바랍니다",
                "요청해 주세요",
                "문의 부탁드립니다",
                "연락 부탁드려요",
                "문의 남겨 주세요",
                "연락해 주시면 됩니다",
                "문의 요망",
            ]
        )
        end = rng.choice(
            [
                ".",
                "",
                " 감사합니다.",
                ". 순서대로 답변 드립니다.",
                ". 불편을 드려 죄송합니다.",
                ". 업무 시간에만 가능합니다.",
            ]
        )
        emit(p + x + t + post(w, "로") + " " + d + end, "switch")
        emit(p + x + t + post(w, "를") + " 이용해 주세요" + end, "switch")
        emit(
            rng.choice(
                ["참여를 원하시면 ", "안내를 받으시려면 ", "새 소식을 받으시려면 "]
            )
            + x
            + f"<t>{rng.choice(['새 채널', '카카오톡 채널', '공식 계정', '상담 채널', '단체 채팅방', '동아리 단톡방'])}</>"
            + rng.choice(
                [
                    "에 가입 바랍니다.",
                    "에 참여해 주세요.",
                    "에 들어와 주세요.",
                    "에 접속해 주세요.",
                ]
            ),
            "switch",
        )
        emit(
            rng.choice(
                [
                    "별도 안내 없이 ",
                    "이번 학기부터 ",
                    "점검 후 ",
                    "기존 고객은 ",
                    "금일부터 ",
                    "서비스 개편으로 ",
                ]
            )
            + w
            + post(w, "로")
            + rng.choice(
                [
                    " 연락 가능합니다.",
                    " 연락드리겠습니다.",
                    " 문의하실 수도 있습니다.",
                    " 안내가 자동으로 발송됩니다.",
                    " 이관되었습니다.",
                    " 정보가 옮겨집니다.",
                    " 주소가 바뀌었습니다.",
                ]
            ),
            "report",
        )
        emit(
            rng.choice(
                [
                    "신청 시 ",
                    "문제가 있으면 ",
                    "답변을 받으시려면 ",
                    "수정할 사항이 있으면 ",
                    "접수할 때 ",
                ]
            )
            + rng.choice(["회원 정보와 ", "변경 전후 ", "성명과 ", "신청자 본인의 "])
            + rng.choice(["휴대폰 번호", "이메일", "메일 주소", "연락처"])
            + rng.choice(
                [
                    " 기재 바랍니다.",
                    " 모두 알려 주세요.",
                    " 확인해 주세요.",
                    " 남겨 주시면 됩니다.",
                    " 보내 주시기 바랍니다.",
                ]
            ),
            "report",
        )
    for _ in range(185):
        a = rng.choice(
            [
                "아빠",
                "엄마",
                "아버지",
                "어머니",
                "누나",
                "형",
                "언니",
                "삼촌",
                "할머니",
                "이모",
                "오빠",
                "고모",
            ]
        )
        pre = f"<a>{a}</>" + rng.choice([" ", " 나야. ", ", ", "~ ", " 나 "])
        situation = rng.choice(
            [
                "휴대폰 고장 나서 수리 중이야. ",
                "폰 잃어버렸어 ",
                "전화번호 바꿨어. ",
                "나 액정이 나갔어 ",
                "아까 말한 대로 ",
                "지금 통화 안 돼서 ",
                "전화기 물에 빠뜨렸어 ",
                "",
            ]
        )
        p = pre + situation
        t = rng.choice(
            [
                "새 번호",
                "이 번호",
                "임시 번호",
                "이쪽",
                "여기",
                "지금 번호",
                "바뀐 번호",
                "다른 번호",
                "새 연락처",
            ]
        )
        extra = rng.choice(
            [
                "",
                " 바빠서 그래",
                " 빨리 좀",
                " 부탁할 게 있어",
                " 확인하면 알려줘",
                " 통화는 안 돼",
            ]
        )
        app = rng.choice(
            ["카톡", "라인", "왓츠앱", "메신저", "카카오톡", "텔레그램", "새 계정"]
        )
        emit(
            p
            + f"<t>{t}</>"
            + post(t, "로")
            + rng.choice(
                [
                    " 연락해 줘",
                    " 답 좀 줘",
                    " 문자부터 남겨 줘",
                    " 연락 부탁해",
                    " 톡 줘",
                    " 바로 문자 줘",
                ]
            )
            + extra,
            "switch",
        )
        emit(
            p
            + f"<t>{app}</>"
            + post(app, "로")
            + rng.choice(
                [
                    " 다시 연락해 줘",
                    " 글 하나 남겨 줘",
                    " 답장할래?",
                    " 연락 부탁해",
                    " 먼저 말 걸어 줄래?",
                ]
            )
            + extra,
            "switch",
        )
        emit(
            p
            + f"<t>{rng.choice(['새 번호', '임시 번호', '이 번호', '새 휴대폰 번호', '새 연락처'])}</>"
            + rng.choice(
                [" 저장해 줘", " 등록 부탁해", " 추가해 줘", "로 친구 추가 좀 해 줄래?"]
            )
            + extra,
            "switch",
        )
        emit(
            a
            + " "
            + situation
            + rng.choice(
                [
                    "도와줄 수 있어?",
                    "신분증이 필요해",
                    "급한데 돈 좀 부탁해",
                    "카톡 확인해 봐",
                    "문자 읽었어?",
                    "인증이 안 되네",
                    "전화가 잘 안 돼",
                    "나중에 연락할게",
                    "돈 이체해 줘",
                    "번호 뭐였지?",
                    "사진 좀 찍어 줘",
                ]
            )
            + extra,
            "report",
        )
    for _ in range(180):
        who, actor, recipient = rng.sample(PEOPLE, 3)
        p = (
            f"<s>{who}</>"
            + rng.choice(["입니다. ", "인데 ", " 부탁이야. ", " 요청이야. "])
            + f"<a>{actor}</>"
            + rng.choice([", ", " "])
            + f"<r>{recipient}</>"
            + rng.choice(["에게 ", "한테 ", "께 "])
        )
        old, new = rng.choice(ROUTES)
        for dest, state in [(old, "keep"), (new, "switch")]:
            live = f"<t>{dest}</>" + post(dest, "로")
            emit(p + live + " 연락해 줘.", state)
        emit(
            f"{who}입니다. {actor}, {recipient}한테 <d>{new}</>"
            + post(new, "로")
            + " 제가 연락할게요.",
            "self",
        )
        emit(
            f"{who}인데 {actor}, {recipient}한테 <d>{new}</>"
            + post(new, "로")
            + " 연락하지 마.",
            "cancel",
        )
    return rows
