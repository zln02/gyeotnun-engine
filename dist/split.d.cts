import type { Span } from "./index.cjs";
export interface ChangeSignal {
  decision: "change" | "review" | "no_signal";
  /** Raw, uncalibrated model scores. */
  margin: number;
  linear: number;
  sequence: number;
}
export interface RouteCandidate {
  /** Possible mention, not a resolved address or permission to use it. */
  span: Span;
  score: number;
  gap: number | null;
}
export declare function detectChange(text: string): ChangeSignal;
export declare function locateRoute(text: string): RouteCandidate | null;
export declare function inspectMessage(text: string): {
  version: 1;
  intent: ChangeSignal;
  route: RouteCandidate | null;
};
