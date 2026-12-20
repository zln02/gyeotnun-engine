"""Explicit one-time model download, separate from local inference and training."""

from encoder import MODEL, REV
from huggingface_hub import snapshot_download

if __name__ == "__main__":
    snapshot_download(
        repo_id=MODEL,
        revision=REV,
        allow_patterns=[
            "model.safetensors",
            "config.json",
            "tokenizer.json",
            "tokenizer_config.json",
            "special_tokens_map.json",
            "README.md",
        ],
    )
