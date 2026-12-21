"""Frozen v0.3 E5 comparator. Run once after sealing evaluation data."""

import json

from corpus import DATA, WORK, digest, load
from predict import Predictor

root = DATA / "v5"
manifest = load(root / "sealed.json")
model = Predictor(WORK / "intent.safetensors")
votes = []
for group in ("family", "notice", "world"):
    path = root / (group + ".json")
    assert digest(path.read_bytes()) == manifest[group]
    for r in load(path):
        response = model.predict(r["text"])
        m = response.get("margins")
        votes.append(
            {
                "id": r["id"],
                "tuned": ("change" if m["tuned"] >= 0 else "no_signal")
                if m
                else "review",
                "hybrid": response["decision"],
            }
        )
with (root / "e5.json").open("x") as stream:
    stream.write(json.dumps(votes, indent=2) + "\n")
