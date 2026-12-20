import { analyzeContact, type ContactAnalysis, type Span } from "gyeotnun-engine";
const r: ContactAnalysis = analyzeContact("새 번호로 전화해 주세요.");
const hit: Span | undefined = r.events[0]?.target.span;
// @ts-expect-error callers must provide text
analyzeContact(101);
