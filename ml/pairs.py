"""Counterfactual training pairs only. These templates are never loaded by either runtime."""

from itertools import product

# Each destination occurs equally in both classes. In multi-route sentences
# the same bag of words can mean opposite things when the arguments are swapped.
ROUTES = [
    ("기존 번호로", "새 번호로", "연락", "전화"),
    ("원래 전화번호로", "바뀐 전화번호로", "전화", "연락"),
    ("이전 연락처로", "이 연락처로", "연락", "회신"),
    ("예전 번호로", "지금 받은 번호로", "문자", "답장"),
    ("쓰던 이메일로", "변경된 이메일로", "회신", "문의"),
    ("원래 주소로", "새 주소로", "메일", "회신"),
    ("현재 대화방으로", "다른 대화방으로", "연락", "답장"),
    ("기존 채널에", "새로 연 채널에", "문의", "연락"),
    ("원래 방에", "새 방에", "입장", "참여"),
    ("원래 계정으로", "새 계정으로", "답장", "회신"),
    ("저장된 번호로", "임시 번호로", "문자", "연락"),
    ("늘 쓰던 메일로", "아래 메일로", "답장", "연락"),
]
FRAMES = [
    "{use} {verb}해 주세요.",
    "내일부터 {use} {verb} 부탁드립니다.",
    "{avoid}는 {other}하지 말고 {use} {verb}해 줄래?",
    "{use} {verb}하고 {avoid}는 {other}하지 마세요.",
    "전에 {avoid} {other}했던 건 잊고 이제 {use} {verb}해.",
    "{avoid} {verb}하라는 얘기는 취소야. {use} {verb}해 줘.",
    "다들 {use} {verb}하세요. {avoid}는 하지 마세요.",
    "{use} 바로 {verb}해 줘. {avoid} {other}하는 건 안 돼.",
]
ENDINGS = [
    ("{new} {v}하자.", "{new} {v}하자는 말은 거절했어."),
    ("{new} {v} 바랍니다.", "{new} {v}하라는 문자에 주의하세요."),
    ("오늘 {new} {v}해 볼래?", "어제 {new} {v}했었어."),
    ("{new} {v}해 주시면 감사하겠습니다.", "{new} {v}하지 않으셔도 됩니다."),
]


def augment(seed_rows, clean):
    seen = {r["text"] for r in seed_rows}
    rows = []
    for n, ((old, new, v, other), template) in enumerate(product(ROUTES, FRAMES + ENDINGS)):
        samples = []
        for pos in (False, True):
            use, avoid = (new, old) if pos else (old, new)
            pattern = template if isinstance(template, str) else template[0 if pos else 1]
            samples.append(
                clean(pattern.format(use=use, avoid=avoid, verb=v, other=other, new=new, v=v))
            )

        if any(text in seen for text in samples):
            continue
        for label, text in enumerate(samples):
            rows.append(
                {"id": f"augment/{n}-{label}", "text": text, "expected": bool(label), "group": None}
            )
            seen.add(text)
    return rows
