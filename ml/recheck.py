"""Exploratory comparison only. Never modifies the frozen decisions.

Use the existing v0.3 Python API unchanged when the browser abstains.
This answers a separate deployment question, not a new release score.
"""

from pathlib import Path

from corpus import DATA, WORK, dump, load
from predict import Predictor


def main():
    model = Predictor(WORK / "intent.safetensors")
    root = DATA / "release"
    predictions = {r["id"]: r["current"] for r in load(root / "results.json")["rows"]}
    out = {}
    for kind, files in (("web", ["notice", "world"]), ("synthetic", ["roles"])):
        summary = {
            "answeredAgain": 0,
            "newTP": 0,
            "newTN": 0,
            "newFP": 0,
            "newFN": 0,
            "review": 0,
        }
        votes = {}
        for f in files:
            for r in load(root / (f + ".json")):
                if predictions[r["id"]] != "review":
                    continue
                decision = model.predict(r["text"])["decision"]
                votes[r["id"]] = decision
                if decision == "review":
                    summary["review"] += 1
                    continue
                summary["answeredAgain"] += 1
                flag = decision == "change"
                summary[
                    "new"
                    + ("T" if flag == r["expected"] else "F")
                    + ("P" if flag else "N")
                ] += 1
        out[kind] = {"summary": summary, "votes": votes}
        print(kind, summary)
    target = (
        Path(__file__).resolve().parents[1]
        / "benchmark"
        / ".work"
        / "v4-release"
        / "recheck.json"
    )
    dump(target, out)


if __name__ == "__main__":
    main()
