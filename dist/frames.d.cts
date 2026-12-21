import type { Span } from "./index.cjs";
import type { ContactReview } from "./review.cjs";
export type FrameState = "switch" | "keep" | "cancel" | "replace" | "restore" | "report" | "self";
export type FrameRole = "requester" | "actor" | "recipient" | "route" | "discarded";
export interface FrameReview {
  version: 1;
  /** Contact redirection only. Never authorizes an action or authenticates a sender. */
  decision: ContactReview["decision"];
  reasons: ("no_features" | "weak_margin" | "conflict" | "weak_route" | "route_conflict")[];
  model: {
    id: "ko-frame-v1";
    /** Selected sequence model hypothesis. Check decision before displaying it. */
    state: FrameState;
    /** High-evidence ordered edit or self-plan with an inactive route. */
    edited: boolean;
    /** Corroborated state or overlapping change destinations. */
    supported: boolean;
    margin: number;
    sequenceMargin: number;
  };
  /** Partial hypotheses only. No guessed identities. Half-open UTF-16 offsets. */
  roles: Record<FrameRole, Span | null>;
  prior: ContactReview;
}
export declare function inferContact(text: string): FrameReview;
