"""Fit 3 independent classifiers. No test labels, rule outputs or IDs enter features."""

import argparse
import copy
import json
import time

import numpy as np
import torch
from corpus import ROOT, WORK, corpus, digest, dump, normalize
from encoder import MODEL, REV, Intent, encoder, features
from pairs import augment
from safetensors.torch import save_file
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.preprocessing import StandardScaler

SEED = 145
EPOCHS = 6
BATCH = 24
FOLDS = 4


def gram_text(text):
    return "^" + "".join(text.split()) + "$"


def compact(train, labels, test):
    tf = TfidfVectorizer(
        preprocessor=gram_text,
        analyzer="char",
        ngram_range=(2, 5),
        min_df=2,
        binary=True,
        sublinear_tf=False,
        norm="l2",
    )
    x = tf.fit_transform(train)
    head = LogisticRegression(C=8, class_weight="balanced", max_iter=1000).fit(x, labels)
    vocab = {
        word: [round(float(i), 7), round(float(w), 7)]
        for word, i, w in zip(tf.get_feature_names_out(), tf.idf_, head.coef_[0])
    }
    out = {"version": 1, "intercept": round(float(head.intercept_[0]), 7), "terms": vocab}
    return head.decision_function(tf.transform(test)), out


def frozen(v, train, test, labels):
    scaler = StandardScaler().fit(v[train])
    head = LogisticRegression(C=0.04, class_weight="balanced", max_iter=1000)
    head.fit(scaler.transform(v[train]), labels)
    return head.decision_function(scaler.transform(v[test]))


def tuned(base, x, mask, train, test, labels):
    torch.manual_seed(SEED)
    gen = torch.Generator().manual_seed(SEED)
    model = copy.deepcopy(Intent(base)).requires_grad_(True)
    y = torch.tensor(labels, dtype=torch.float32)
    objective = torch.nn.BCEWithLogitsLoss(pos_weight=(1 - y).sum() / y.sum())
    optim = torch.optim.AdamW(
        [
            {"params": model.layers.parameters(), "lr": 5e-5},
            {"params": model.head.parameters(), "lr": 0.0015},
        ],
        weight_decay=0.01,
    )
    model.train()
    for _ in range(EPOCHS):
        for order in torch.randperm(len(train), generator=gen).split(BATCH):
            idx = train[order.numpy()]
            size = int(mask[idx].sum(1).max())
            optim.zero_grad(set_to_none=True)
            pred = model(x[idx, :size], mask[idx, :size])
            loss = objective(pred, y[order])
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optim.step()
    model.eval()
    with torch.no_grad():
        scores = torch.cat(
            [model(x[ix], mask[ix]) for ix in np.array_split(test, max(1, len(test) // 24))]
        )
    return scores.numpy(), model


def train_all():
    args = argparse.ArgumentParser()
    args.add_argument("--reuse", action="store_true", help="reuse local frozen encoder features")
    args.add_argument("--augment", action="store_true", help="add contrastive training pairs")
    opts = args.parse_args()
    torch.set_num_threads(4)
    torch.use_deterministic_algorithms(True)
    np.random.seed(SEED)
    torch.manual_seed(SEED)
    data = corpus()
    if opts.augment:
        data.extend(augment(data, normalize))
    texts = np.array([r["text"] for r in data])
    y = np.array([int(r["expected"]) for r in data])
    group = np.array([r["group"] for r in data])
    web = np.array([i for i, r in enumerate(data) if r["group"]])
    manifest = digest(json.dumps(data, ensure_ascii=False, sort_keys=True).encode())
    tok, base = encoder()
    WORK.mkdir(parents=True, exist_ok=True)
    featurefile = WORK / ("features-" + manifest[:16] + "-" + REV[:8] + ".pt")
    if opts.reuse and featurefile.exists():
        x, mask, v = torch.load(featurefile, weights_only=True)
    else:
        x, mask, v = features(tok, base, texts)
        torch.save((x, mask, v), featurefile)
    print("frozen features", list(x.shape), flush=True)
    v = v.numpy()
    splitter = StratifiedGroupKFold(n_splits=FOLDS, shuffle=True, random_state=SEED)
    logs = []
    for fold, (_, valid) in enumerate(splitter.split(web, y[web], group[web])):
        started = time.time()
        test = web[valid]
        train = np.setdiff1d(np.arange(len(texts)), test)
        assert not set(group[test]).intersection(set(group[train]))
        a, _ = compact(texts[train], y[train], texts[test])
        b = frozen(v, train, test, y[train])
        c, _ = tuned(base, x, mask, train, test, y[train])
        for i, sa, sb, sc in zip(test, a, b, c):
            logs.append(
                {
                    "id": data[i]["id"],
                    "fold": fold,
                    "expected": bool(y[i]),
                    "compact": round(float(sa), 6),
                    "frozen": round(float(sb), 6),
                    "tuned": round(float(sc), 6),
                }
            )
        print(
            "fold", fold, "rows", len(test), "seconds", round(time.time() - started, 1), flush=True
        )
        dump(WORK / "partial.json", logs)
    assert len({r["id"] for r in logs}) == len(web)
    logname = "augmented" if opts.augment else "no-augmentation"
    dump(
        ROOT / f"benchmark/ml/{logname}.json",
        {"encoder": MODEL, "revision": REV, "corpus": manifest, "rows": logs},
    )
    idx = np.arange(len(texts))
    _, small = compact(texts, y, texts[:1])
    _, model = tuned(base, x, mask, idx, idx[:1], y)
    out = WORK if opts.augment else WORK / "initial"
    out.mkdir(parents=True, exist_ok=True)
    (out / "compact.json").write_text(
        json.dumps(small, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
    save_file(model.state_dict(), str(out / "intent.safetensors"))
    print("saved", manifest)
    for kind in ["compact", "frozen", "tuned"]:
        score = np.array([r[kind] for r in logs])
        expected = np.array([r["expected"] for r in logs])
        print(
            kind,
            "correct",
            int(((score >= 0) == expected).sum()),
            "miss",
            int(((score < 0) & expected).sum()),
            "false alarm",
            int(((score >= 0) & ~expected).sum()),
        )


if __name__ == "__main__":
    train_all()
