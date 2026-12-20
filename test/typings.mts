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
