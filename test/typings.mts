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

import {
  detectChange, locateRoute, inspectMessage, type ChangeSignal, type RouteCandidate,
} from "gyeotnun-engine/split";
const signal: ChangeSignal = detectChange("기존 번호로 연락해 주세요.");
const candidate: RouteCandidate | null = locateRoute("새 번호로 연락해 주세요.");
const inspection = inspectMessage("새 번호로 연락해 주세요.");
const version: 1 = inspection.version;
const signalDecision: ChangeSignal["decision"] = inspection.intent.decision;
const possibleRoute: Span | undefined = inspection.route?.span;
// @ts-expect-error a destination can be absent even for a change
const unconditional: RouteCandidate = inspection.route;
// @ts-expect-error only plain text is accepted
inspectMessage({ text: "문자" });
