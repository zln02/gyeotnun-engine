"""Run only after finalizing models. Labels never enter either classifier."""

import argparse
import json
import subprocess
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

from corpus import DATA, ROOT, WORK, corpus, digest, dump, load, normalize
from pairs import augment
from predict import Predictor

HERE = DATA / "ml"
FILES = ("family", "notice", "world", "contrast")


def canonical(url):
    u = urlsplit(url)
    assert u.scheme in ("https", "http") and not u.username and not u.password
    q = sorted(
        (k, v)
        for k, v in parse_qsl(u.query)
        if k.lower()
        not in {"page", "pageno", "pageindex", "s_keyword", "s_field", "utm_source", "utm_medium"}
    )
    return u.netloc.removeprefix("www."), u.path.rstrip("/"), tuple(q)


def run():
    p = argparse.ArgumentParser()
    p.add_argument("--head", type=Path, default=WORK / "intent.safetensors")
    p.add_argument("--output", type=Path, default=WORK / "scores.json")
    args = p.parse_args()
    manifest = load(HERE / "sealed.json")
    urls = {
        canonical(r["url"])
        for f in DATA.glob("field-*.json")
        for r in load(f)
        if isinstance(r, dict) and "url" in r
    }
    original = corpus()

    def key(s):
        return "".join(c for c in normalize(s) if c.isalnum())

    texts = {key(r["text"]) for r in original + augment(original, normalize)}
    samples = []
    for name in FILES:
        path = HERE / (name + ".json")
        assert digest(path.read_bytes()) == manifest[name]
        for r in load(path):
            assert isinstance(r["expected"], bool)
            assert key(r["text"]) and key(r["text"]) not in texts, r["id"]
            texts.add(key(r["text"]))
            if name != "contrast":
                u = canonical(r["url"])
                assert u not in urls, r["id"]
                urls.add(u)
            samples.append({"id": r["id"], "text": r["text"]})
    assert len({r["id"] for r in samples}) == len(samples)
    predictor = Predictor(args.head)
    inputs = [r["text"] for r in samples]
    node = subprocess.run(
        [
            "node",
            "--input-type=module",
            "-e",
            (
                'import {reviewContact as f} from "./src/review.js";import fs from "node:fs";'
                'console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,"utf8")).map(f)))'
            ),
        ],
        input=json.dumps(inputs),
        capture_output=True,
        text=True,
        check=True,
        cwd=ROOT,
    )
    browser = json.loads(node.stdout)
    learned = []
    for start in range(0, len(inputs), 16):
        learned.extend(predictor.scores(inputs[start : start + 16]))
    output = []
    for r, b, s in zip(samples, browser, learned, strict=True):
        assert abs(b["model"]["margin"] - s["compact"]) < 0.000002, r["id"]
        output.append(
            dict(
                id=r["id"],
                rule=b["rules"]["requestsChange"],
                decision=b["decision"],
                reasons=b["reasons"],
                **s,
            )
        )
    dump(args.output, output)


if __name__ == "__main__":
    run()
