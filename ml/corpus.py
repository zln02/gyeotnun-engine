"""Training data only. New audit rows are loaded exclusively by the sealed evaluator."""

import hashlib
import json
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "benchmark"
WORK = DATA / ".work" / "v3"
SYNTHETIC = ("pairs", "hold", "confirm", "release", "direction-v2")
WEB = (
    "field-kr",
    "field-notice",
    "field-overseas",
    "field-followup",
    "field-fresh",
    "field-reserve-kr",
    "field-reserve-notice",
)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def normalize(s):
    return " ".join(unicodedata.normalize("NFKC", s).lower().split())


def corpus():
    rows = []
    seen = set()
    for name in SYNTHETIC + WEB:
        for r in load(DATA / (name + ".json")):
            if r["id"] == "U14":  # Same notice as T16 in v0.2.0.
                continue
            text = normalize(r["text"])
            assert text not in seen and isinstance(r["expected"], bool)
            seen.add(text)
            rows.append(
                {
                    "id": name + "/" + r["id"],
                    "text": text,
                    "expected": r["expected"],
                    "group": urlsplit(r["url"]).hostname if "url" in r else None,
                }
            )
    assert len(rows) == 398 and sum(bool(r["group"]) for r in rows) == 122
    return rows
