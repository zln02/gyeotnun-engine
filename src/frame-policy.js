import { reviewContact } from "./review.js";
import { makeDecoder } from "./frame-core.js";
import frameWeights from "./frame-weights.js";
import contextWeights from "./context-weights.js";

const orderReader = makeDecoder(frameWeights);
const contextReader = makeDecoder(contextWeights);
const emptyRoles = () => ({
  requester: null,
  actor: null,
  recipient: null,
  route: null,
  discarded: null,
});
const changed = (s) => s === "switch" || s === "replace";
function editEvidence(f) {
  const revised = ["replace", "restore"].includes(f.state) && f.roles.route;
  return Boolean(
    f.roles.discarded && (revised || ["cancel", "self"].includes(f.state)) && Math.abs(f.margin) >= 4,
  );
}
function overlap(a, b) {
  return !!(a && b && a.start < b.end && a.end > b.start);
}
function resolveRoles(main, other, prior) {
  const roles = emptyRoles();
  // Preserve a whole span if both readers point to overlapping parts of it.
  for (const key of Object.keys(roles)) {
    const a = main.roles[key],
      b = other.roles[key];
    if (!a || !b) roles[key] = a ?? b;
    else if (overlap(a, b)) roles[key] = b.end - b.start > a.end - a.start ? b : a;
    else roles[key] = a;
  }
  // Prefer a complete overlapping endpoint over a substring. Never join
  // disjoint locations, nor let a role span reuse another argument.
  const route = roles.route;
  if (route) {
    const matches = prior.rules.events.filter(
      (e) => e.stance === "request" && overlap(route, e.target.span),
    );
    if (matches.length === 1) {
      const exact = matches[0].target.span;
      if (exact.start <= route.start && exact.end >= route.end) roles.route = exact;
    }
    if (overlap(roles.route, roles.discarded)) {
      roles.route =
        [main, other].map((x) => x.roles.route).find((v) => v && !overlap(v, roles.discarded)) ?? null;
    }
  }
  const used = [roles.route, roles.discarded];
  for (const key of ["actor", "recipient", "requester"]) {
    if (used.some((v) => overlap(v, roles[key]))) roles[key] = null;
    used.push(roles[key]);
  }
  if (["cancel", "self", "report"].includes(main.state)) {
    roles.requester = roles.actor = roles.recipient = roles.route = null;
  }
  return roles;
}
export function assessFrame(text) {
  const prior = reviewContact(text); // includes input validation
  const a = orderReader(text),
    b = contextReader(text);
  const base = prior.model.margin;
  const sequence = 0.5 * (a.margin + b.margin);
  const edited = editEvidence(a) && editEvidence(b) && changed(a.state) === changed(b.state);
  const consistent = changed(a.state) === changed(b.state);
  const supported =
    consistent &&
    Math.min(Math.abs(a.margin), Math.abs(b.margin)) >= 2 &&
    Math.sign(a.margin) === Math.sign(b.margin) &&
    (changed(a.state) ? overlap(a.roles.route, b.roles.route) : a.state === b.state);
  const margin = edited || supported ? 0.2 * base + 0.4 * sequence : base + 0.2 * sequence;
  const positive = margin > 0;
  const [main, other] = changed(b.state) === positive ? [b, a] : [a, b];
  const roles = resolveRoles(main, other, prior);
  const reasons = [];
  if (!prior.model.matches || Math.min(a.known, b.known) < 2) reasons.push("no_features");
  if (Math.abs(margin) < 0.56) reasons.push("weak_margin");
  if (
    changed(main.state) !== positive ||
    (!edited && !supported && Math.sign(base) !== Math.sign(margin) && Math.abs(base) >= 0.45) ||
    (!consistent && (Math.abs(sequence) < 2 || (Math.max(a.margin, b.margin) > 0 && !positive)))
  )
    reasons.push("conflict");
  if (positive && (!roles.route || sequence < 0.5)) reasons.push("weak_route");
  const decision = reasons.length ? "review" : positive ? "change" : "no_signal";
  return {
    a,
    b,
    report: {
      version: 1,
      decision,
      reasons,
      model: {
        id: "ko-frame-v1",
        state: main.state,
        edited,
        supported,
        margin: +margin.toFixed(6),
        sequenceMargin: +sequence.toFixed(6),
      },
      roles: decision === "review" ? emptyRoles() : roles,
      prior,
    },
  };
}
