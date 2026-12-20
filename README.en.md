# Gyeotnun Engine

A dependency-free Korean contact-change parser for Node.js 18+ and modern browsers with `Intl.Segmenter`. It distinguishes requests to use a different contact route from advice to keep an existing one. It returns offsets into the caller’s text and does not send or store it.

[한국어](README.md) · [Download the offline demo](https://github.com/zln02/gyeotnun-engine/releases/download/v0.2.0/demo.html) · [Benchmark data](benchmark/) · [Type declarations](src/index.d.ts)

```sh
npm install https://github.com/zln02/gyeotnun-engine/releases/download/v0.2.0/gyeotnun-engine-0.2.0.tgz
```

```js
import { analyzeContact } from "gyeotnun-engine";

const text = "새 번호로 연락하고 기존 번호로는 연락하지 마세요.";
const result = analyzeContact(text);
console.log(result.intent); // switch
for (const event of result.events) {
  const { start, end } = event.target.span;
  console.log(event.stance, text.slice(start, end));
}
// request 새 번호
// prohibit 기존 번호
```

Use `require("gyeotnun-engine")` for CommonJS. For direct browser use, import the ES module in [src/index.js](src/index.js). Include the [MIT notice](LICENSE) with copies. Non-string inputs throw a TypeError and strings longer than 2,048 UTF-16 code units throw a RangeError. All spans are half-open UTF-16 offsets.

`requestsChange` indicates a detected redirection request. Inspect each event for the source, target, action and stance. A `known` target only denotes language suggesting an existing channel. `conflict` flags competing cues. Review the message before acting.

In a held-out set of 31 distinct Korean public sources rewritten as messages, v0.2.0 detected 5 of 15 change requests and incorrectly flagged 1 of 16 controls. It matched the original app on total correct labels (20/31) and missed one more request. v0.1.0 scored 18/31. Two of 32 test items used the same public notice. Both the [raw run](benchmark/reserve-first.json) and [source-level comparison](benchmark/by-source.json) are available. No human-reviewed inbox sample was used. Joining group chats, indirect channel changes, and quoted instructions remain difficult. This experimental parser cannot establish identity or determine fraud. Never use it for automatic blocking.

Run `npm run verify` and `npm run benchmark` in a clone. Submit fictional examples only, preferably pairs with opposite meanings. Never attach real messages or personal identifiers.
