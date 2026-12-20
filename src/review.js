import { analyzeContact } from "./index.js";
import parameters from "./parameters.js";

// The classifier has no hand-written words, route patterns or exception list.
// Binary TF, character n-grams and L2 normalization match ml/train.py.
function score(text) {
  const chars = Array.from(
    "^" +
      text
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[\s\u001c-\u001f\u0085]/gu, "") +
      "$",
  );
  const seen = new Set();
  let sum = 0,
    squared = 0;
  for (let i = 0; i < chars.length - 1; ++i) {
    let term = chars[i];
    for (let j = i + 1; j < Math.min(i + 5, chars.length); ++j) {
      term += chars[j];
      if (seen.has(term) || !Object.hasOwn(parameters.terms, term)) continue;
      seen.add(term);
      const [idf, weight] = parameters.terms[term];
      sum += idf * weight;
      squared += idf * idf;
    }
  }
  return { margin: parameters.intercept + (squared ? sum / Math.sqrt(squared) : 0), matches: seen.size };
}

// A signal is never permission to act. Keep parser evidence and model output
// separate, and abstain when the two don't agree or evidence is weak.
export function reviewContact(text) {
  const rules = analyzeContact(text);
  const { margin, matches } = score(text);
  const requestsChange = margin >= 0;
  const reasons = [];
  if (!matches) reasons.push("no_features");
  else if (Math.abs(margin) < 0.35) reasons.push("weak_margin");
  if (rules.conflict || rules.intent === "unclear") reasons.push("ambiguous_evidence");
  if (requestsChange !== rules.requestsChange) reasons.push("disagreement");
  return {
    version: 1,
    decision: reasons.length ? "review" : requestsChange ? "change" : "no_signal",
    reasons,
    model: { id: "ko-char-v1", requestsChange, margin: Number(margin.toFixed(6)), matches },
    rules,
  };
}
