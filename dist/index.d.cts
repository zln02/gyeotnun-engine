/** Half-open UTF-16 indices into the original input. Use text.slice(start, end). */
export interface Span {
  start: number;
  end: number;
}
export interface Endpoint {
  kind: "known" | "alternate" | "unspecified";
  channel: "phone" | "chat" | "email" | "contact";
  span: Span;
}
export interface ContactEvent {
  source: Endpoint | null;
  target: Endpoint;
  action: "contact" | "move" | "save" | "remove" | "verify" | "mention";
  stance: "request" | "prohibit" | "describe" | "unclear";
  verb: Span | null;
  operator: Span | null;
}
export interface ContactAnalysis {
  version: 1;
  intent: "switch" | "keep" | "reject" | "mention" | "unclear" | "none";
  requestsChange: boolean;
  conflict: boolean;
  events: ContactEvent[];
}
export declare const MAX_INPUT_LENGTH: 2048;
/** Detect a redirection request. Does not validate identity or classify fraud.
 * @throws TypeError on a non-string or RangeError if text.length exceeds MAX_INPUT_LENGTH.
 */
export declare function analyzeContact(text: string): ContactAnalysis;
