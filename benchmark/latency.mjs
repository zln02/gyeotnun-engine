// This measures parser execution only. No logging of messages or parameter inputs.
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { analyzeContact, MAX_INPUT_LENGTH } from "../src/index.js";
const messages = [
  "field-kr",
  "field-notice",
  "field-overseas",
  "field-followup",
  "field-fresh",
  "field-reserve-kr",
  "field-reserve-notice",
].flatMap((name) =>
  JSON.parse(readFileSync(new URL("./" + name + ".json", import.meta.url))).map((r) => r.text),
);
const maximal = ["새 번호로 연락하지 마세요. 기존 번호로 회신하세요. ", "번호", "가", "🙂", "문자."].map(
  (s) => s.repeat(Math.ceil(MAX_INPUT_LENGTH / s.length)).slice(0, MAX_INPUT_LENGTH),
);
function run(inputs, count) {
  const times = [];
  for (let i = 0; i < inputs.length * 2; i++) analyzeContact(inputs[i % inputs.length]);
  for (let i = 0; i < count; i++) {
    const msg = inputs[i % inputs.length];
    const start = performance.now();
    analyzeContact(msg);
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  const q = (p) => Number(times[Math.ceil(p * count) - 1].toFixed(4));
  return { samples: inputs.length, calls: count, medianMs: q(0.5), p95Ms: q(0.95), p99Ms: q(0.99) };
}
console.log(
  JSON.stringify(
    {
      runtime: process.version,
      platform: process.platform,
      arch: process.arch,
      publicAdaptations: run(messages, messages.length * 30),
      maxLength: run(maximal, 250),
    },
    null,
    2,
  ),
);
