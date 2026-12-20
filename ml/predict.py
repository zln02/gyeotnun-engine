"""Local text inference. No downloads. Each stdin line is one JSON string."""

import argparse
import json
import sys
from pathlib import Path

import torch
from corpus import ROOT, WORK, digest, normalize
from encoder import N_TUNE, Intent, encoder, tokenize
from safetensors.torch import load_file

HEAD_SHA = "f94fed1b1272a67563c4f45710bda67f9fe1d0077da24f0bc9e441348e1e8607"


def small():
    path = ROOT / "src/parameters.js"
    return json.loads(path.read_text(encoding="utf-8").removeprefix("export default "))


def compact_score(params, text):
    s = "^" + "".join(normalize(text).split()) + "$"
    terms = params["terms"]
    grams = dict.fromkeys(
        s[i : i + n] for i in range(len(s)) for n in range(2, 6) if i + n <= len(s)
    )
    values = [terms[g] for g in grams if g in terms]
    norm = sum(i * i for i, _ in values) ** 0.5
    return params["intercept"] + (sum(i * w for i, w in values) / norm if norm else 0)


class Predictor:
    def __init__(self, head, *, check=True):
        torch.set_num_threads(4)
        if check and digest(head.read_bytes()) != HEAD_SHA:
            raise ValueError("Unexpected model digest")
        self.params = small()
        self.tok, self.model = encoder()
        self.intent = Intent(self.model)
        self.intent.load_state_dict(load_file(str(head)), strict=True)
        self.intent.eval()
        # Last layers live in the tuned module. Run the frozen lower stack once.
        self.model.encoder.layer = self.model.encoder.layer[:-N_TUNE]

    @torch.inference_mode()
    def scores(self, texts):
        batch = tokenize(self.tok, [normalize(s) for s in texts])
        x = self.model(**batch).last_hidden_state
        logits = self.intent(x, batch.attention_mask).tolist()
        results = []
        for s, logit in zip(texts, logits):
            char = compact_score(self.params, s)
            fused = char + 0.25 * logit
            results.append(
                {
                    "compact": round(char, 6),
                    "tuned": round(logit, 6),
                    "hybrid": round(fused, 6),
                    "review": (abs(fused) < 0.35 or (char >= 0) != (logit >= 0)),
                }
            )
        return results

    def predict(self, text):
        if not isinstance(text, str):
            raise TypeError("Expected one JSON string")
        if not text.strip() or len(text.encode("utf-16-le")) // 2 > 2048:
            return {"decision": "review", "reason": "input_length"}
        if len(self.tok.encode("query: " + normalize(text))) > 128:
            return {"decision": "review", "reason": "token_limit"}
        data = self.scores([text])[0]
        decision = (
            "review" if data.pop("review") else "change" if data["hybrid"] >= 0 else "no_signal"
        )
        return {"decision": decision, "margins": data}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--head", type=Path, default=WORK / "intent.safetensors")
    ap.add_argument(
        "--local-training", action="store_true", help="allow a locally reproduced head digest"
    )
    args = ap.parse_args()
    predictor = Predictor(args.head, check=not args.local_training)
    for line in sys.stdin:
        try:
            response = predictor.predict(json.loads(line))
        except (ValueError, TypeError, UnicodeError):
            response = {"decision": "review", "reason": "invalid_input"}
        print(json.dumps(response), flush=True)
