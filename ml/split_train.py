"""Independent Korean message and character-boundary estimators, v0.5.

Only past data is loaded. Neither a predicted route nor a route annotation
is ever a feature in the message classifier.
"""

import hashlib
import json
from urllib.parse import urlsplit

import numpy as np
from contexts import supplement
from corpus import DATA, dump, load, normalize
from frames import samples
from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.svm import LinearSVC

SEED = 42
WORK = DATA / ".work/v5"
ARCHIVE = ("frames", "check", "release")


def development():
    base = samples(SEED, 34, True)
    base = supplement(base, SEED + 1)
    out = []
    for i, r in enumerate(base):
        host = r.get("group") or (urlsplit(r["url"]).hostname if r.get("url") else None)
        role = None
        if r.get("tags") and r["expected"]:
            inds = [j for j, t in enumerate(r["tags"]) if t == 4]
            if inds and max(inds) - min(inds) + 1 == len(inds):
                role = (min(inds), max(inds) + 1)
        out.append((r["text"], int(r["expected"]), host, role))
    for folder in ARCHIVE:
        for name in ("family", "notice", "world", "roles"):
            path = DATA / folder / (name + ".json")
            if not path.exists():
                continue
            for row in load(path):
                s = row["text"]
                w = row.get("route")
                where = None
                if row["expected"] and w and s.count(w) == 1:
                    a = s.index(w)
                    where = a, a + len(w)
                out.append(
                    (
                        s,
                        int(row["expected"]),
                        urlsplit(row["url"]).hostname if name != "roles" else None,
                        where,
                    )
                )
    return out


def message(s):
    return "^" + "".join(normalize(s).split()) + "$"


def classifier(rows):
    vec = TfidfVectorizer(
        analyzer="char", ngram_range=(1, 5), min_df=3, binary=True, lowercase=False
    )
    x = vec.fit_transform([message(r[0]) for r in rows])
    y = np.array([r[1] for r in rows])
    weight = np.array([6.0 if r[2] else 1.0 for r in rows])
    clf = LinearSVC(
        C=1.0, class_weight="balanced", random_state=SEED, max_iter=5000, dual=True
    ).fit(x, y, sample_weight=weight)
    return vec, clf


def local(s, i):
    # Left, right, across-boundary and displaced character features.
    t = "^^^" + s + "$$$$"
    k = i + 3
    for start, end in (
        (-1, 0),
        (0, 1),
        (-2, 0),
        (0, 2),
        (-3, 0),
        (0, 3),
        (0, 4),
        (-1, 1),
        (-1, 2),
        (-2, 1),
        (-2, -1),
        (1, 2),
        (2, 3),
        (3, 4),
        (1, 3),
        (2, 4),
        (-3, -1),
    ):
        yield str(start) + ":" + t[k + start : k + end]
    if i == 0:
        yield "begin"
    if i == len(s):
        yield "end"


def fit_boundaries(rows):
    obs = []
    rng = np.random.default_rng(SEED)
    for text, y, host, where in rows:
        if not where:
            continue
        if not host and rng.random() > 0.52:
            continue
        for i in range(len(text) + 1):
            obs.append(
                (
                    list(local(text, i)),
                    where[0] == i,
                    where[1] == i,
                    where[0] <= i < where[1],
                    6.0 if host else 1.0,
                )
            )
    vec = CountVectorizer(analyzer=lambda t: t, min_df=3, binary=True)
    x = vec.fit_transform(o[0] for o in obs)
    models = []
    for k in (1, 2, 3):
        y = np.array([o[k] for o in obs], dtype=np.int32)
        clf = LogisticRegression(
            C=2.0, max_iter=700, solver="liblinear", random_state=SEED
        ).fit(x, y, sample_weight=[o[4] for o in obs])
        models.append(clf)
    return vec, models


def train():
    rows = development()
    WORK.mkdir(parents=True, exist_ok=True)
    print(
        "rows",
        len(rows),
        "web",
        sum(bool(r[2]) for r in rows),
        "spans",
        sum(bool(r[3]) for r in rows),
    )
    web = [r for r in rows if r[2]]
    synth = [r for r in rows if not r[2]]
    folds = []
    y = [r[1] for r in web]
    for a, b in StratifiedGroupKFold(n_splits=4, shuffle=True, random_state=SEED).split(
        web, y, [r[2] for r in web]
    ):
        v, m = classifier(synth + [web[i] for i in a])
        pred = m.decision_function(v.transform([message(web[i][0]) for i in b]))
        folds.extend(
            [[web[i][0], web[i][1], round(float(w), 6)] for i, w in zip(b, pred)]
        )
    dump(WORK / "oof.json", folds)
    v, m = classifier(rows)
    word = {
        t: [round(float(idf), 6), round(float(coef), 6)]
        for t, idf, coef in zip(v.get_feature_names_out(), v.idf_, m.coef_[0])
    }
    print(
        len(word),
        "grams",
        sum((s >= 0) == bool(y) for _, y, s in folds),
        "of",
        len(folds),
    )
    b, heads = fit_boundaries(rows)
    terms = {
        t: [round(float(h.coef_[0, i]), 4) for h in heads]
        for i, t in enumerate(b.get_feature_names_out())
        if any(abs(h.coef_[0, i]) > 0.018 for h in heads)
    }
    out = {
        "offset": float(m.intercept_[0]),
        "words": word,
        "local": terms,
        "bias": [float(h.intercept_[0]) for h in heads],
    }
    target = WORK / "split-weights.js"
    target.write_text(
        "export default "
        + json.dumps(out, ensure_ascii=False, separators=(",", ":"))
        + "\n"
    )
    probes = [
        {
            "text": r[0],
            "margin": round(
                float(m.decision_function(v.transform([message(r[0])]))[0]), 6
            ),
        }
        for r in synth[1000:1004]
    ]
    dump(
        WORK / "training.json",
        {
            "size": len(rows),
            "web": len(web),
            "spanLabels": sum(bool(r[3]) for r in rows),
            "vocabulary": len(word),
            "boundaryFeatures": len(terms),
            "foldCorrect": sum((s >= 0) == bool(y) for _, y, s in folds),
            "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
            "probes": probes,
        },
    )
    print(target.stat().st_size, "bytes")


if __name__ == "__main__":
    train()
