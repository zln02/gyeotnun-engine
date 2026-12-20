import type { ContactAnalysis } from "./index.cjs";
export type ReviewReason = "no_features" | "weak_margin" | "ambiguous_evidence" | "disagreement";
export interface ContactReview {
  version: 1;
  /** No decision authenticates the sender or authorizes any action. */
  decision: "change" | "review" | "no_signal";
  reasons: ReviewReason[];
  model: {
    id: "ko-char-v1";
    requestsChange: boolean;
    /** Signed margin, not a calibrated probability. */
    margin: number;
    matches: number;
  };
  /** Rule-based spans are not explanations of learned weights. */
  rules: ContactAnalysis;
}
export declare function reviewContact(text: string): ContactReview;
