import { analyzeContact, type ContactAnalysis, type Span } from "gyeotnun-engine";
const r: ContactAnalysis = analyzeContact("새 번호로 전화해 주세요.");
const hit: Span | undefined = r.events[0]?.target.span;
// @ts-expect-error callers must provide text
analyzeContact(101);

import { reviewContact, type ContactReview } from "gyeotnun-engine/review";
const reviewed: ContactReview = reviewContact("새 채널로 옮겨 주세요.");
const decision: "change" | "no_signal" | "review" = reviewed.decision;
// @ts-expect-error the model does not accept objects
reviewContact({ text: "문자" });

import { inferContact, type FrameReview } from "gyeotnun-engine/frames";
const frame: FrameReview = inferContact("새 번호로 연락해 주세요.");
const liveRoute: Span | null = frame.roles.route;
// @ts-expect-error only plain text allowed
inferContact({ text: "문자" });
