import { assessFrame } from "./frame-policy.js";

// A positive verdict must be grounded at the same location by two readers.
// A repeated string in a different clause is NOT agreement. An earlier
// discarded endpoint must never substitute for the final destination.
function corroborate(a, b, report) {
  const x = a.roles.route,
    y = b.roles.route;
  if (!x && !y) return null;
  const same = (p, q) => p && q && p.start === q.start && p.end === q.end;
  const meets = (p, q) => p && q && Math.max(p.start, q.start) < Math.min(p.end, q.end);
  const unavailable = (v) =>
    [report.roles.discarded, a.roles.discarded, b.roles.discarded].some((s) => meets(v, s));
  const exact = report.prior.rules.events
    .filter((e) => e.stance === "request" && e.target.kind !== "known")
    .map((e) => e.target.span)
    .filter((v) => !unavailable(v) && (same(v, x) || same(v, y)));
  if (exact.length === 1) return exact[0];
  if (!meets(x, y)) return null;
  const route = report.roles.route;
  if (!route || unavailable(route)) return null;
  const contained = report.prior.rules.events
    .filter((e) => e.stance === "request" && e.target.kind !== "known")
    .map((e) => e.target.span)
    .filter((v) => !unavailable(v) && meets(v, x) && meets(v, y));
  if (
    contained.length === 1 &&
    contained[0].end - contained[0].start >= Math.min(x.end - x.start, y.end - y.start)
  )
    return contained[0];
  return route;
}
export function inferContact(text) {
  const { report, a, b } = assessFrame(text);
  if (report.decision !== "change") return report;
  const route = corroborate(a, b, report);
  if (!route) {
    return {
      ...report,
      decision: "review",
      reasons: ["route_conflict"],
      roles: { requester: null, actor: null, recipient: null, route: null, discarded: null },
    };
  }
  const roles = { ...report.roles, route };
  for (const k of ["requester", "actor", "recipient"]) {
    const p = roles[k];
    if (p && p.start < route.end && route.start < p.end) roles[k] = null;
  }
  return { ...report, roles };
}
