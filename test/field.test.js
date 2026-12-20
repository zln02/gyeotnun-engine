import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { analyzeContact } from "gyeotnun-engine";
import { createRequire } from "node:module";
const common = createRequire(import.meta.url)("gyeotnun-engine");
const read = (name) => readFileSync(new URL("../benchmark/" + name + ".json", import.meta.url), "utf8");
const compact = (s) =>
  s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\p{P}\s\p{Cf}]/gu, "");
test("separate evaluation rounds by source URL, protect frozen labels, reproduce errors", () => {
  const texts = new Set(
    ["pairs", "hold", "confirm", "release"].flatMap((name) =>
      JSON.parse(read(name)).map((r) => compact(r.text)),
    ),
  );
  const ids = new Set(),
    urls = new Map();
  for (const log of ["development-replay", "direction-replay", "final-replay", "reserve-first"]) {
    const saved = JSON.parse(read(log));
    const errors = [];
    for (const [name, digest] of Object.entries(saved.hashes)) {
      const raw = read(name);
      assert.equal(createHash("sha256").update(raw).digest("hex"), digest);
      for (const r of JSON.parse(raw)) {
        assert(!ids.has(r.id) && !texts.has(compact(r.text)), r.id);
        ids.add(r.id);
        texts.add(compact(r.text));
        assert.doesNotMatch(r.text, /https?:|\b01[0-9][ -]?\d{3,4}[ -]?\d{4}|[\w.]+@[\w.]+/);
        if (r.url) {
          const key = r.url.split("#")[0];
          assert(!urls.has(key) || urls.get(key) === name, r.id);
          urls.set(key, name);
        }
        const result = analyzeContact(r.text);
        assert.deepEqual(result, common.analyzeContact(r.text));
        if (result.requestsChange !== r.expected) errors.push(r.id);
        for (const e of result.events)
          for (const span of [e.target.span, e.source?.span, e.verb, e.operator].filter(Boolean)) {
            assert(
              Number.isInteger(span.start) &&
                Number.isInteger(span.end) &&
                span.start >= 0 &&
                span.start < span.end &&
                span.end <= r.text.length,
              r.id,
            );
          }
      }
    }
    // Fail on any change, including improvements, until the new run is explicitly reviewed.
    assert.deepEqual(errors, saved.engine.errors);
  }
});
