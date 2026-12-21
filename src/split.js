import splitWeights from "./split-weights.js";
import { makeDecoder } from "./frame-core.js";
import frameWeights from "./frame-weights.js";
import contextWeights from "./context-weights.js";

const readers = [makeDecoder(frameWeights), makeDecoder(contextWeights)];
function validate(text) {
  if (typeof text !== "string") throw new TypeError("Expected a string");
  if (text.length > 2048) throw new RangeError("Maximum input length is 2048 UTF-16 units");
}
function svm(text) {
  const chars = Array.from(
    "^" +
      text
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[\s\u001c-\u001f\u0085]/gu, "") +
      "$",
  );
  const seen = new Set();
  let dot = 0,
    norm = 0;
  for (let i = 0; i < chars.length; i++) {
    let t = "";
    for (let k = i; k < Math.min(i + 5, chars.length); k++) {
      t += chars[k];
      if (seen.has(t) || !Object.hasOwn(splitWeights.words, t)) continue;
      seen.add(t);
      const [idf, w] = splitWeights.words[t];
      dot += idf * w;
      norm += idf * idf;
    }
  }
  return [splitWeights.offset + (norm ? dot / Math.sqrt(norm) : 0), seen.size];
}
const roundSplit = (v) => Number(v.toFixed(6));
// Independent decision. Only sequence logits and message features are read.
export function detectChange(text) {
  validate(text);
  const [linear, matches] = svm(text);
  const eligible = text.trim().length > 0 && matches >= 3;
  const sequence = eligible
    ? readers.reduce((acc, read) => acc + read(text, true).margin, 0) / readers.length
    : 0;
  const score = linear + 0.08 * sequence;
  const decision = !eligible || Math.abs(score) < 0.22 ? "review" : score > 0 ? "change" : "no_signal";
  return {
    decision,
    margin: roundSplit(score),
    linear: roundSplit(linear),
    sequence: roundSplit(sequence),
  };
}
const windows = [
  [-1, 0],
  [0, 1],
  [-2, 0],
  [0, 2],
  [-3, 0],
  [0, 3],
  [0, 4],
  [-1, 1],
  [-1, 2],
  [-2, 1],
  [-2, -1],
  [1, 2],
  [2, 3],
  [3, 4],
  [1, 3],
  [2, 4],
  [-3, -1],
];
function boundaryScores(chars) {
  const t = ["^", "^", "^", ...chars, "$", "$", "$", "$"];
  const scores = [];
  for (let i = 0; i <= chars.length; i++) {
    const z = splitWeights.bias.slice();
    const add = (term) => {
      const row = splitWeights.local[term];
      if (row) for (let j = 0; j < 3; j++) z[j] += row[j];
    };
    const pos = i + 3;
    for (const [a, b] of windows) add(a + ":" + t.slice(pos + a, pos + b).join(""));
    if (!i) add("begin");
    if (i === chars.length) add("end");
    scores.push(z);
  }
  return scores;
}
// Score complete candidate spans, including destinations unseen during training.
// Bounded length keeps runtime linear in message length. Offsets are UTF-16.
export function locateRoute(text) {
  validate(text);
  const chars = Array.from(text),
    n = chars.length;
  const scores = boundaryScores(chars);
  const offsets = [0];
  for (const c of chars) offsets.push(offsets.at(-1) + c.length);
  let top = null,
    runner = null;
  for (let i = 0; i < n; i++) {
    if (!/[\p{L}\p{N}\[]/u.test(chars[i])) continue;
    let inside = 0;
    for (let j = i + 1; j <= Math.min(n, i + 32); j++) {
      const c = chars[j - 1];
      if (/[\n\r!?。]/u.test(c)) break;
      inside += Math.max(-5, Math.min(5, scores[j - 1][2]));
      if (j - i < 2 || !/[\p{L}\p{N}\]]/u.test(c)) continue;
      const score = scores[i][0] + scores[j][1] + (0.45 * inside) / (j - i);
      if (!top || score > top.score) {
        runner = top;
        top = { score, start: offsets[i], end: offsets[j] };
      } else if (!runner || score > runner.score) runner = { score };
    }
  }
  if (!top || top.score < 0) return null;
  return {
    span: { start: top.start, end: top.end },
    score: roundSplit(top.score),
    gap: runner ? roundSplit(top.score - runner.score) : null,
  };
}
export function inspectMessage(text) {
  const intent = detectChange(text);
  const route = intent.decision === "change" ? locateRoute(text) : null;
  return { version: 1, intent, route };
}
