# Gyeotnun Engine

A dependency-free Korean contact-change parser for Node.js 18+ and modern browsers with `Intl.Segmenter`. It distinguishes requests to use a different contact route from advice to keep an existing one. It returns offsets into the caller’s text and does not send or store it.

[한국어](README.md) · [Download the offline demo](https://github.com/zln02/gyeotnun-engine/releases/download/v0.5.0/demo.html) · [Benchmark data](benchmark/v5/) · [Type declarations](src/split.d.ts)

```sh
npm install https://github.com/zln02/gyeotnun-engine/releases/download/v0.5.0/gyeotnun-engine-0.5.0.tgz
```

### v0.5 · Detect a request before extracting a route

```js
import { inspectMessage } from "gyeotnun-engine/split";

const text = "엄마, 나 아들이야. 아빠한테 새 번호로 연락해 줘.";
const { intent, route } = inspectMessage(text);
console.log(intent.decision); // change
if (route) console.log(text.slice(route.span.start, route.span.end)); // 새 번호
```

`detectChange` scores intent independently. `locateRoute` can match even a withdrawn route. Use `inspectMessage` for review. Only a change signal can expose a candidate. A missing route does not change the decision. Scores are uncalibrated. Never automate contact, identity checks or blocking from this output.

On 76 new Korean paraphrases of public sources, deferrals fell from 28 to 9 compared with v0.4. Detection rose from 23 to 32 of 38 requests. False alarms rose from 1 to 4 of 38 negatives. The displayed route matched exactly in 18 of 38 requests. These are curated, AI-rewritten examples without independent human labels. Run `npm run benchmark:split` to replay the comparison.

### v0.4 · Tracking roles, withdrawals and corrections

```js
import { inferContact } from "gyeotnun-engine/frames";
const message = "엄마, 나 아들이야. 아빠한테 새 번호로 연락해 줘. 정정할게. 기존 번호로 연락해 줘.";
const { decision, model, roles } = inferContact(message);
console.log(decision, model.state); // no_signal restore
if (roles.route) console.log(message.slice(roles.route.start, roles.route.end)); // 기존 번호
```

The two local bidirectional GRUs jointly predict argument spans and the final directive. Requester, actor, recipient, active and discarded route are optional UTF-16 spans. A review decision clears all five. No output authenticates a sender. Never use a predicted span to call, redirect or block automatically.

On the last 40 held-out public paraphrases, the frames API deferred 18 vs 19 for v0.3. Both missed two requests and produced one false flag. Only 7 of 20 explicit routes matched the reference string. A separate synthetic challenge had 5 deferrals across 28 cases. See [all three frozen runs](benchmark/release/). Run `npm run benchmark:frames` for reproduction.

### Earlier APIs

The experimental review API uses a trained Korean character classifier and the independent rule parser. It asks for review on conflicting or weak evidence. The optional [Korean E5 model](ml/) runs in Python. The browser package does not download it.

```js
import {reviewContact} from "gyeotnun-engine/review";
console.log(reviewContact("새 번호로 연락해 주세요.").decision); // change
```

The original parser API is unchanged.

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

The earlier v0.3 evaluation used 62 then-unseen, de-identified adaptations of public messages. Of 30 requests, the original rules missed 16 and the character model missed 2. False flags increased from 4 to 8. Fine-tuned E5 alone missed 10 with 2 false flags. Combining it with the character model missed 2 with 7 false flags. The browser review API deferred 33 of 62 items, including 17 requests. A separate synthetic contrast test exposed a miss even when both systems agreed. Do not interpret silence as safety. Never use this tool for authentication or automatic blocking.

Run `npm run verify` and `npm run benchmark` in a clone. Submit fictional examples only, preferably pairs with opposite meanings. Never attach real messages or personal identifiers.
