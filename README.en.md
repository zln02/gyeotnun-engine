# Gyeotnun Engine

A dependency-free Korean contact-change parser for Node.js 18+ and modern browsers with `Intl.Segmenter`. It distinguishes requests to use a different contact route from advice to keep an existing one. It returns offsets into the caller’s text and does not send or store it.

[한국어](README.md) · [Download the offline demo](https://github.com/zln02/gyeotnun-engine/releases/download/v0.1.0/demo.html) · [Benchmark data](benchmark/release.json) · [Type declarations](src/index.d.ts)

```sh
npm install https://github.com/zln02/gyeotnun-engine/releases/download/v0.1.0/gyeotnun-engine-0.1.0.tgz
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

On 80 unseen synthetic Korean messages, v0.1.0 got 57 binary labels correct, including both sides of 17 of 40 contrast pairs. It missed 15 of 40 requests and flagged 8 of 40 controls. This is an experimental aid. Never infer sender identity, fraud, or safety from its output. Quoted messages, changes of mind and omitted referents are known problems.

Run `npm run verify` and `npm run benchmark` in a clone. Submit fictional examples only, preferably pairs with opposite meanings. Never attach real messages or personal identifiers.
