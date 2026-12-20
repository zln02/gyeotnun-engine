"""Local one-message timing, never prints input text."""

import json
import platform
import time
from math import ceil

from corpus import DATA, WORK, load
from predict import Predictor

samples = [
    x["text"]
    for name in ("family", "notice", "world")
    for x in load(DATA / "ml" / (name + ".json"))
]
t0 = time.perf_counter()
p = Predictor(WORK / "intent.safetensors")
startup = (time.perf_counter() - t0) * 1000
for text in samples[:8]:
    p.predict(text)
times = []
for _ in range(3):
    for text in samples:
        t = time.perf_counter()
        p.predict(text)
        times.append((time.perf_counter() - t) * 1000)
times.sort()
print(
    json.dumps(
        {
            "arch": platform.machine(),
            "python": platform.python_version(),
            "samples": len(samples),
            "calls": len(times),
            "loadMs": round(startup, 3),
            "p50Ms": round(times[ceil(len(times) * 0.5) - 1], 4),
            "p95Ms": round(times[ceil(len(times) * 0.95) - 1], 4),
        },
        indent=2,
    )
)
