"""Korean E5 model, loaded from pinned local files. No hosted inference or remote code."""

import os

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
import torch
from torch import nn
from transformers import AutoModel, AutoTokenizer

MODEL = "dragonkue/multilingual-e5-small-ko-v2"
REV = "fcfc26bf355882620c48df58be112275bd756f50"
LIMIT = 128
WIDTH = 384
N_TUNE = 2


def encoder():
    opts = {"revision": REV, "local_files_only": True, "trust_remote_code": False}
    tok = AutoTokenizer.from_pretrained(MODEL, **opts)
    model = AutoModel.from_pretrained(
        MODEL, use_safetensors=True, attn_implementation="eager", **opts
    )
    model.requires_grad_(False).eval()
    return tok, model


def tokenize(tok, texts):
    batch = tok(
        ["query: " + text for text in texts], padding=True, truncation=False, return_tensors="pt"
    )
    if batch.input_ids.shape[1] > LIMIT:
        raise ValueError("Input exceeds token budget. Review the complete text.")
    return batch


def mean(h, mask):
    w = mask.unsqueeze(-1)
    return (h * w).sum(1) / w.sum(1).clamp_min(1)


def extended(mask):
    return (1.0 - mask[:, None, None, :].float()) * torch.finfo(torch.float32).min


class Intent(nn.Module):
    def __init__(self, backbone):
        super().__init__()
        self.layers = nn.ModuleList(backbone.encoder.layer[-N_TUNE:])
        self.head = nn.Sequential(nn.LayerNorm(WIDTH), nn.Dropout(0.15), nn.Linear(WIDTH, 1))

    def forward(self, x, mask):
        attn = extended(mask)
        for layer in self.layers:
            x = layer(x, attention_mask=attn)[0]
        return self.head(mean(x, mask)).squeeze(1)


@torch.no_grad()
def features(tok, model, texts):
    batch = tokenize(tok, texts)
    vec, fixed = [], []
    for i in range(0, len(texts), 24):
        b = {k: v[i : i + 24] for k, v in batch.items()}
        h = model(**b, output_hidden_states=True)
        fixed.append(h.hidden_states[-N_TUNE - 1])
        vec.append(nn.functional.normalize(mean(h.last_hidden_state, b["attention_mask"])))
    return torch.cat(fixed), batch.attention_mask, torch.cat(vec)
