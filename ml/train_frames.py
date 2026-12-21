"""Train a compact, offline joint Korean tagger. No new audit files are read."""

import argparse
import json
import random
import time
from collections import Counter

import numpy as np
import torch
from corpus import DATA, ROOT, digest, dump, load
from frames import POS, SLOTS, STATES, samples
from torch import nn
from torch.nn import functional as F

CFG = load(ROOT / "ml/config.yaml")  # JSON is a YAML subset
WORK = DATA / ".work/v4-release"


class FrameModel(nn.Module):
    def __init__(self, size):
        super().__init__()
        d, h = CFG["dim"], CFG["hidden"]
        self.embed = nn.Embedding(size, d, padding_idx=0)
        self.fwd = nn.GRU(d, h, batch_first=True)
        self.bwd = nn.GRU(d, h, batch_first=True)
        self.tag = nn.Linear(2 * h, len(SLOTS))
        self.act = nn.Linear(6 * h, len(STATES))
        self.drop = nn.Dropout(CFG["dropout"])

    def forward(self, ids):
        live = ids != 0
        lengths = live.sum(1)
        flip = (lengths[:, None] - 1 - torch.arange(ids.shape[1])).clamp_min(0)
        ix = torch.arange(len(ids))
        if self.training:
            ids = ids.masked_fill(live & (torch.rand(ids.shape) < CFG["mask"]), 1)
        x = self.drop(self.embed(ids))
        a, _ = self.fwd(x)
        b, _ = self.bwd(x[ix[:, None], flip])
        edge = torch.cat((a[ix, lengths - 1], b[ix, lengths - 1]), -1)
        z = torch.cat((a, b[ix[:, None], flip]), -1)
        avg = (z * live.unsqueeze(-1)).sum(1) / lengths[:, None]
        mx = z.masked_fill(~live.unsqueeze(-1), -10.0).amax(1)
        tags = self.tag(self.drop(z))
        act = self.act(self.drop(torch.cat((edge, avg, mx), -1)))
        margin = act[:, POS].logsumexp(1) - act[
            :, [i for i in range(len(STATES)) if i not in POS]
        ].logsumexp(1)
        return tags, act, margin


def export(model, chars):
    out = {
        "chars": chars,
        "dim": CFG["dim"],
        "hidden": CFG["hidden"],
        "states": STATES,
        "slots": SLOTS,
        "parameters": {},
    }
    # Symmetric int16 per tensor, decoded once in JS. No model runtime dependency.
    for name, value in model.state_dict().items():
        scale = value.abs().max().item() / 32767
        out["parameters"][name] = [
            scale,
            torch.round(value.flatten() / scale).int().tolist(),
        ]
    target = WORK / "weights.js"
    target.write_text(
        "export default "
        + json.dumps(out, ensure_ascii=False, separators=(",", ":"))
        + "\n"
    )
    print(target, target.stat().st_size, digest(target.read_bytes()))


def run():
    opts = argparse.ArgumentParser()
    opts.add_argument(
        "--include-v3",
        action="store_true",
        help="Include the old 62+30 as development rows",
    )
    opts.add_argument("--contexts", action="store_true")
    args = opts.parse_args()
    seed = CFG["seed"]
    torch.set_num_threads(CFG["threads"])
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    WORK.mkdir(parents=True, exist_ok=True)
    rows = samples(seed, CFG["replicates"], args.include_v3)
    if args.contexts:
        from contexts import supplement

        rows = supplement(rows, seed + 1)
    chars = "".join(sorted(set("".join(x["text"] for x in rows))))
    vocab = {c: i + 2 for i, c in enumerate(chars)}
    model = FrameModel(len(chars) + 2)
    opt = torch.optim.AdamW(model.parameters(), lr=CFG["lr"])
    weights = torch.tensor([0.28, 1.0, 1.0, 1.0, 1.0, 1.0])
    meta = {
        "config": CFG,
        "counts": dict(Counter(x["state"] for x in rows)),
        "development": len(rows),
        "includeV3": args.include_v3,
        "sha256": digest(
            json.dumps(
                [
                    {k: r[k] for k in ("text", "tags", "state", "expected")}
                    for r in rows
                ],
                ensure_ascii=False,
            ).encode()
        ),
    }
    print(meta)
    history = []
    training = rows + [{**r, "tags": None} for r in rows if r["state"] < 0] * 2
    ids = nn.utils.rnn.pad_sequence(
        [torch.tensor([vocab[c] for c in x["text"]]) for x in training],
        batch_first=True,
    )
    tags = nn.utils.rnn.pad_sequence(
        [torch.tensor(x["tags"] or [-100] * len(x["text"])) for x in training],
        batch_first=True,
        padding_value=-100,
    )
    acts = torch.tensor([x["state"] for x in training])
    labels = torch.tensor([int(x["expected"]) for x in training]).float()
    t = time.time()
    for epoch in range(CFG["epochs"]):
        if epoch == CFG["epochs"] * 2 // 3:
            opt.param_groups[0]["lr"] *= 0.35
        model.train()
        lengths = (ids != 0).sum(1)
        shuffled = torch.argsort(lengths + torch.rand(len(training)) * 18)
        batches = list(shuffled.split(CFG["batch"]))
        random.shuffle(batches)
        losses = []
        for ix in batches:
            length = int((ids[ix] != 0).sum(1).max())
            tag, act, m = model(ids[ix, :length])
            active = acts[ix] >= 0
            loss = F.binary_cross_entropy_with_logits(m, labels[ix])
            if active.any():
                loss += F.cross_entropy(act[active], acts[ix][active])
            if (tags[ix] != -100).any():
                loss += 1.6 * F.cross_entropy(
                    tag.transpose(1, 2), tags[ix, :length], weight=weights
                )
            opt.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            opt.step()
            losses.append(loss.item())
        history.append(round(float(np.mean(losses)), 6))
        print(epoch + 1, history[-1], round(time.time() - t, 1))
        if epoch + 1 == CFG["epochs"]:
            model.eval()
            export(model, chars)
            # Runtime parity fixtures are drawn from training only.
            with torch.no_grad():
                probes = [len(rows) // 3, len(rows) // 2, len(rows) - 2]
                tag, act, m = model(ids[probes])
                parity = [
                    {
                        "text": rows[j]["text"],
                        "margin": round(m[i].item(), 5),
                        "state": STATES[act[i].argmax()],
                        "tags": tag[i, : len(rows[j]["text"])].argmax(-1).tolist(),
                    }
                    for i, j in enumerate(probes)
                ]
            dump(WORK / "training.json", dict(**meta, loss=history, parity=parity))


if __name__ == "__main__":
    run()
