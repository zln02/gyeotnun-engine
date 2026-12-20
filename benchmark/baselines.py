"""Offline, fixed binary classifiers. Evaluation labels never enter either model."""

import argparse
import json
import sys
import unicodedata
import warnings
from pathlib import Path

from kiwipiepy import Kiwi
from sklearn.exceptions import ConvergenceWarning
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import make_pipeline
from sklearn.svm import LinearSVC
from threadpoolctl import threadpool_limits


def load(path: Path, *, training: bool) -> tuple[list, list[str], list[bool]]:
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list) or (training and not rows):
        raise ValueError("JSON 배열을 사용하고 학습용 배열에는 예문을 넣으세요.")
    ids, texts, labels = [], [], []
    seen = set()
    for index, row in enumerate(rows, 1):
        if not isinstance(row, dict):
            raise ValueError(f"{index}행의 객체 형식을 확인하세요.")
        key, text = row.get("id"), row.get("text")
        if type(key) not in (str, int) or key == "" or key in seen:
            raise ValueError(f"{index}행의 id가 누락됐거나 중복됐습니다.")
        if not isinstance(text, str) or not text.strip():
            raise ValueError(f"{index}행의 text를 확인하세요.")
        seen.add(key)
        ids.append(key)
        texts.append(" ".join(unicodedata.normalize("NFKC", text).lower().split()))
        if training:
            if type(row.get("expected")) is not bool:
                raise ValueError(f"학습 자료 {index}행의 expected는 JSON 불리언이어야 합니다.")
            labels.append(row["expected"])
    if training and len(set(labels)) != 2:
        raise ValueError("학습 자료에는 true와 false가 모두 필요합니다.")
    return ids, texts, labels


def classifier(**features):
    return make_pipeline(
        TfidfVectorizer(
            lowercase=False,
            min_df=1,
            sublinear_tf=True,
            use_idf=True,
            smooth_idf=True,
            norm="l2",
            **features,
        ),
        LinearSVC(
            C=1.0,
            class_weight="balanced",
            penalty="l2",
            loss="squared_hinge",
            dual=True,
            random_state=42,
            max_iter=10_000,
            tol=1e-4,
        ),
    )


def predict(training_path: Path, evaluation_path: Path) -> list[dict]:
    _, texts, labels = load(training_path, training=True)
    analyzer = Kiwi(num_workers=0, model_type="cong")

    def morphs(text):
        return [f"{token.form}/{token.tag}" for token in analyzer.tokenize(text)]

    # A callable tokenizer keeps scikit-learn's adjacent-token n-grams enabled.
    character = classifier(analyzer="char", ngram_range=(2, 5))
    kiwi = classifier(
        analyzer="word", tokenizer=morphs, token_pattern=None, ngram_range=(1, 2)
    )
    character.fit(texts, labels)
    kiwi.fit(texts, labels)

    # Fit both vocabularies and both IDF vectors before opening the evaluation set.
    ids, messages, _ = load(evaluation_path, training=False)
    if not ids:
        return []
    return [
        {"id": key, "character": bool(c), "kiwi": bool(k)}
        for key, c, k in zip(
            ids, character.predict(messages), kiwi.predict(messages), strict=True
        )
    ]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("training", type=Path)
    parser.add_argument("evaluation", type=Path)
    args = parser.parse_args()
    with warnings.catch_warnings(), threadpool_limits(limits=1):
        warnings.simplefilter("error", ConvergenceWarning)
        try:
            predictions = predict(args.training, args.evaluation)
        except (OSError, ValueError, ConvergenceWarning) as error:
            parser.error(str(error))
    json.dump(predictions, sys.stdout, ensure_ascii=False, separators=(",", ":"))
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
