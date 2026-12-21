// Archived first policy. The exact original code is in commit 7ea9c7d.
import { reviewContact } from "../../src/review.js";
import { makeDecoder } from "../../src/frame-core.js";
import frameWeights from "../../src/frame-weights.js";
const parse = makeDecoder(frameWeights);
export function inferContact(text) {
  const prior = reviewContact(text);
  const frame = parse(text);
  const base = prior.model.margin;
  const candidates = frame.roles;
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
