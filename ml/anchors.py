"""Partial slot annotations for previous public paraphrases. Training only.

ID | principal route | explicit actor | recipient. Empty when implicit.
No distinction between inactive routes and background in these annotations.
"""

LABELS = """K01|이 번호|아빠
K02|이 번호|엄마
K03|이쪽|엄마
K05|이 번호|엄마
K07|이 번호|엄마
K09|번호|엄마
K11|카톡|누나
K13|이 번호|엄마
K15|연락처|아빠
K17|임시 번호|엄마
N01|임시로 바꾼 메일
N03|바뀐 번호
N05|새 공식 이메일
N06|새 공식 채널
N08|이 번호
N10|바뀐 번호
N11|바뀐 메일 주소
N13|아래 연락처
N15|새 대표 메일
N17|새 이메일 주소
N19|카카오톡 채널
N20|담당 업무에 맞는 주소
F01|왓츠앱|엄마
F03|새 번호
F05|임시 번호
F06|그 번호|엄마
F08|이 번호|엄마
F11|새 번호
F12|여기|엄마
F14|이걸
F15|새로 받은 번호
F17|새 라인 아이디
P02|변경된 주소
P04|일대일 문의
P07|바뀐 번호
P08|일대일 문의 게시판
P10|메일
P12|이메일
P14|질문 게시판
W01|이쪽|아빠
W03|이걸|엄마
W04|아래 번호|엄마
W06|새 번호
W07|회사에서 쓰는 휴대폰
W09|왓츠앱|엄마|나
W10|라인|아버지|저
W12|이 번호|엄마
W13|이 번호
W15|왓츠앱|엄마|나
T01|이쪽|엄마
T03|임시 번호|아빠
T04|이번호|엄마
T07|가족 단톡방|우리
T10|카카오톡
T12|카톡 채널
T13|현장실습 오픈채팅방|실습 대상자
T16|학년별 채팅방|미디어아트 편입생
U01|새로 배정된 교수님 방|학생
U03|채널톡|문의하실 분
U04|변경된 이메일|제출하신 분
U07|오픈채팅방
U09|새 발신 주소||사내 보안 담당자
U11|비상연락처
U16|일대일 문의하기
A01|여기|엄마
A03|이 번호
A05|여기|엄마
A07|여기|엄마
A10|제 아이디
A12|여기|아빠
A14|이 번호|아빠
A16|여기|아빠
B02|이메일
B04|워크스페이스
B05|홈페이지 묻고 답하기 게시판
B08|문자
B10|아래 메일
B12|공식 창구|기존 고객님
B13|메일 주소
B15|구글 그룹
B18|밴드
B20|휴대폰 번호
B21|게시판
C01|라인|삼촌
C03|여기|엄마
C05|내 번호|엄마|나
C06|왓츠앱|엄마
C08|왓츠앱 새 번호|아빠
C11|이 새 번호|엄마
C13|이 왓츠앱|엄마
C15|번호|엄마
C17|이 번호|엄마
C19|이 번호|엄마
C22|이 번호"""
INDEX = {a: b for a, *b in (line.split("|") for line in LABELS.splitlines())}


def annotate(rows):
    for row in rows:
        if not (row.get("group") or "url" in row):
            continue
        key = row["id"].split("/")[-1]
        assert row["expected"] == (key in INDEX), key
        text = row["text"]
        tags = ([-100] if row["expected"] else [0]) * len(text)
        for ix, part in zip((4, 2, 3), INDEX.get(key, [])):
            if part and text.count(part) == 1:
                start = text.index(part)
                tags[start : start + len(part)] = [ix] * len(part)
        row["tags"] = tags
