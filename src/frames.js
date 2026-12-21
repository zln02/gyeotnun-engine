import { reviewContact } from "./review.js";
import frameWeights from "./frame-weights.js";

// Two GRU directions, same gate order as torch.nn.GRU. Each input character
// has exactly one position; keep UTF-16 offsets even for unknown characters.
const { hidden: H, dim: D, states, slots } = frameWeights;
const vocab = new Map(Array.from(frameWeights.chars, (c, i) => [c, i + 2]));
const tensors = Object.fromEntries(
  Object.entries(frameWeights.parameters).map(([name, [scale, ints]]) => [
    name,
    Float32Array.from(ints, (v) => v * scale),
  ]),
);
function project(out, weights, bias, input) {
  let k = 0;
  for (let i = 0; i < out.length; i++) {
    let sum = bias[i];
    for (let j = 0; j < input.length; j++) sum += weights[k++] * input[j];
    out[i] = sum;
  }
  return out;
}
function linear(name, n, input) {
  return project(new Float32Array(n), tensors[name + ".weight"], tensors[name + ".bias"], input);
}
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
function scan(ids, features, reverse) {
  const layer = reverse ? "bwd." : "fwd.";
  const prev = new Float32Array(H);
  const x = new Float32Array(3 * H),
    y = new Float32Array(3 * H);
  const emb = tensors["embed.weight"];
  for (let t = 0; t < ids.length; t++) {
    const i = reverse ? ids.length - 1 - t : t;
    const start = ids[i] * D;
    project(
      x,
      tensors[layer + "weight_ih_l0"],
      tensors[layer + "bias_ih_l0"],
      emb.subarray(start, start + D),
    );
    project(y, tensors[layer + "weight_hh_l0"], tensors[layer + "bias_hh_l0"], prev);
    for (let j = 0; j < H; j++) {
      const r = sigmoid(x[j] + y[j]),
        z = sigmoid(x[H + j] + y[H + j]);
      const n = Math.tanh(x[2 * H + j] + r * y[2 * H + j]);
      prev[j] = n + z * (prev[j] - n);
    }
    features[i].set(prev, reverse ? H : 0);
  }
  return prev;
}
function decode(text) {
  const chars = Array.from(text),
    ids = chars.map((c) => vocab.get(c) ?? 1);
  const features = ids.map(() => new Float32Array(2 * H));
  const summary = new Float32Array(6 * H);
  summary.set(scan(ids, features, false));
  summary.set(scan(ids, features, true), H);
  summary.fill(-10, 4 * H);
  const spans = [];
  let start = 0;
  for (let i = 0; i < ids.length; i++) {
    const vec = features[i];
    for (let j = 0; j < 2 * H; j++) {
      summary[2 * H + j] += vec[j] / ids.length;
      summary[4 * H + j] = Math.max(summary[4 * H + j], vec[j]);
    }
    const logits = linear("tag", slots.length, vec);
    const max = Math.max(...logits),
      k = logits.indexOf(max);
    const strength = 1 / logits.reduce((sum, v) => sum + Math.exp(v - max), 0);
    const end = start + chars[i].length;
    if (k > 0) {
      const p = spans.at(-1);
      if (p?.key === slots[k] && p.end === start) {
        p.end = end;
        p.total += strength;
        p.length++;
      } else spans.push({ start, end, key: slots[k], total: strength, length: 1 });
    }
    start = end;
  }
  const logits = linear("act", states.length, summary);
  const state = states[logits.indexOf(Math.max(...logits))];
  let positive = 0,
    negative = 0;
  for (let i = 0; i < states.length; i++) {
    if (["switch", "replace"].includes(states[i])) positive += Math.exp(logits[i]);
    else negative += Math.exp(logits[i]);
  }
  const margin = Math.log(positive / negative);
  return { state, margin, spans, known: ids.filter((i) => i > 1).length };
}
function argumentsOf(text, frame) {
  const spans = { requester: null, actor: null, recipient: null, route: null, discarded: null };
  const scores = {};
  for (const part of frame.spans) {
    const { key } = part;
    let { start, end } = part;
    const score = part.total / part.length;
    if (score < (key === "route" || key === "discarded" ? 0.6 : 0.78)) continue;
    while (start < end && /\s/u.test(text[start])) start++;
    while (end > start && /\s/u.test(text[end - 1])) end--;
    const isRoute = key === "route" || key === "discarded";
    if (!isRoute && start > 0 && /[\p{L}\p{N}]/u.test(text[start - 1])) continue;
    if (end - start < 2) continue;
    if (end <= start || !/[\p{L}\p{N}]/u.test(text.slice(start, end))) continue;
    if (key === "route" || score > (scores[key] ?? 0)) {
      spans[key] = { start, end };
      scores[key] = score;
    }
  }
  if (["cancel", "self", "report"].includes(frame.state)) {
    spans.requester = spans.actor = spans.recipient = spans.route = null;
  }
  return spans;
}
export function inferContact(text) {
  const prior = reviewContact(text);
  const frame = text.trim() ? decode(text) : { state: "report", margin: 0, spans: [], known: 0 };
  // Opposite high-confidence votes or an inconsistent action stay unresolved.
  const base = prior.model.margin;
  const candidates = argumentsOf(text, frame);
  // For a revision or retraction, let strong evidence from word order
  // outweigh the unordered n-grams of the now obsolete instruction.
  const edited =
    candidates.discarded !== null &&
    (["cancel", "self"].includes(frame.state) ||
      (["replace", "restore"].includes(frame.state) && candidates.route !== null)) &&
    Math.abs(frame.margin) >= 4;
  const margin = edited ? 0.2 * base + 0.4 * frame.margin : base + 0.2 * frame.margin;
  const changeState = ["switch", "replace"].includes(frame.state);
  const reasons = [];
  if (!prior.model.matches || frame.known < 2) reasons.push("no_features");
  if (Math.abs(margin) < 0.56) reasons.push("weak_margin");
  if (
    changeState !== margin > 0 ||
    (!edited && Math.sign(base) !== Math.sign(margin) && Math.abs(base) >= 0.45)
  )
    reasons.push("conflict");
  const decision = reasons.length ? "review" : margin > 0 ? "change" : "no_signal";
  return {
    version: 1,
    decision,
    reasons,
    model: {
      id: "ko-frame-v1",
      state: frame.state,
      edited,
      margin: +margin.toFixed(6),
      sequenceMargin: +frame.margin.toFixed(6),
    },
    roles:
      decision === "review"
        ? { requester: null, actor: null, recipient: null, route: null, discarded: null }
        : candidates,
    prior,
  };
}
