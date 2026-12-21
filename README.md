# 곁눈 엔진 · 한국어 연락처 변경 요청 감지

“새 번호로 연락해 줘”와 “새 번호로 연락하라는 문자를 받았어”를 구별하는 오프라인 실험입니다. **변경 요청이 있는지** 먼저 판단하고, **어느 번호나 채널을 가리키는지** 별도로 찾습니다. 인용이나 과거 사건을 지시로 오인할 수 있습니다.

[오프라인 체험](https://github.com/zln02/gyeotnun-engine/releases/download/v0.5.0/demo.html) · [시험판 v0.5.0](https://github.com/zln02/gyeotnun-engine/releases/tag/v0.5.0) · [비교 시험과 오답](benchmark/v5/) · [기존 기술](docs/prior-art.md) · [English](README.en.md)

![연락처 변경 신호와 추정 경로를 나누어 확인하는 오프라인 화면](docs/demo.png)

**공개 자료를 한국어로 다시 쓴 76건**에서 이전 버전과 비교했습니다. 보류는 28건에서 9건으로 줄었고, 변경 요청 38건 중 감지한 건수는 23건에서 32건으로 늘었습니다. 잘못 표시한 변경은 1건에서 4건으로 늘었습니다. 최종 경로를 정확히 표시한 건수는 18/38입니다. 실제 수신 문자나 고령자 대상 시험은 진행하지 않았습니다.

**자동 연락이나 차단에 사용하지 마세요.** 사기 여부나 발신자 신원은 알 수 없습니다. 원문을 읽는 사람의 확인이 필요합니다. [도입 전 한계](docs/adoption.md)

## 가져다 쓰기

Node.js 18 이상 또는 `Intl.Segmenter`를 지원하는 최신 브라우저에서 동작합니다. 런타임 의존성, API 키, 서버가 필요 없습니다. GitHub 릴리스에서 설치합니다.

```sh
npm install https://github.com/zln02/gyeotnun-engine/releases/download/v0.5.0/gyeotnun-engine-0.5.0.tgz
```

### v0.5 변경 요청과 경로를 분리해 읽기

```js
import { inspectMessage } from "gyeotnun-engine/split";

const text = "엄마, 나 아들이야. 아빠한테 새 번호로 연락해 줘.";
const { intent, route } = inspectMessage(text);
console.log(intent.decision); // change
if (route) console.log(text.slice(route.span.start, route.span.end)); // 새 번호
```

- `detectChange(text)`는 변경 신호 `change`, 판단 보류 `review`, 신호 없음 `no_signal`을 반환합니다. 신호가 없어도 안전을 뜻하지 않습니다.
- `locateRoute(text)`는 문장 안의 후보 한 곳 또는 `null`을 반환합니다. 취소한 지시에도 후보가 남을 수 있으므로 사용자 화면에는 `inspectMessage`를 쓰세요.
- `inspectMessage`는 변경 신호가 있을 때만 경로 추출을 실행합니다. 후보가 없어도 감지 결과를 유지합니다. 경로는 ‘새 번호’ 같은 UTF-16 원문 위치이며 실제 연락처나 연락 권한을 의미하지 않습니다. 점수는 확률로 해석할 수 없습니다. [타입](src/split.d.ts)

### v0.4 요청자·행동자·수신자·최종 경로

```js
import { inferContact } from "gyeotnun-engine/frames";

const text = "엄마, 나 아들이야. 아빠한테 새 번호로 연락해 줘. 정정할게. 기존 번호로 연락해 줘.";
const result = inferContact(text);
console.log(result.decision, result.model.state); // no_signal restore
const { route } = result.roles;
if (route) console.log(text.slice(route.start, route.end)); // 기존 번호
```

| 필드 | 예문에서 추정한 구간 |
|---|---|
| `requester` 부탁한 사람 | 아들 |
| `actor` 연락을 할 사람 | 엄마 |
| `recipient` 연락받을 사람 | 아빠 |
| `route` 마지막에 지정한 곳 | 기존 번호 |
| `discarded` 앞서 나온 다른 경로 | 새 번호 |

`change`는 다른 경로를 쓰라는 단서, `no_signal`은 그런 요청을 찾지 못했다는 뜻입니다. `review`는 원문을 다시 봐야 한다는 뜻이며 모든 역할이 `null`입니다. 생략되거나 불분명한 사람을 추정하지 마세요. 결과는 잘못된 구간을 가리킬 수 있습니다. `model.state`는 문장 흐름에 대한 모델의 가설입니다. 화면에는 `decision`을 먼저 적용하세요. [전체 필드](src/frames.d.ts)

### v0.3 글자 모델과 규칙 비교

```js
import { reviewContact } from "gyeotnun-engine/review";

const report = reviewContact("새 번호로 연락해 주세요.");
console.log(report.decision); // change
console.log(report.model.requestsChange); // true
console.log(report.rules.events); // 규칙으로 찾은 원문 위치
```

| `decision` | 화면에서 할 일 |
|---|---|
| `change` | 다른 연락 경로를 사용하라는 단서가 있어 원문을 보여 줍니다. |
| `review` | 두 방식의 판단이 다르거나 단서가 약합니다. 사용자가 맥락을 확인할 수 있게 합니다. |
| `no_signal` | 변경 신호가 뚜렷하지 않습니다. 발신자와 문자의 안전은 알 수 없습니다. |

`model.margin`은 분류 경계와의 거리를 나타내는 점수이며 확률이 아닙니다. `reasons`에는 보류 이유가 담깁니다. `rules.events`의 구간은 기존 규칙이 찾은 표현으로, 학습 모델의 판단 이유를 설명하지 않습니다. [반환 타입](src/review.d.ts)

### 기존 규칙의 근거 위치만 가져오기

```js
import { analyzeContact } from "gyeotnun-engine";

const text = "기존 번호 대신 새 번호로 연락해 주세요.";
const result = analyzeContact(text);
console.log(result.intent, result.requestsChange); // switch true

for (const event of result.events) {
  const { start, end } = event.target.span;
  console.log(event.stance, event.action, text.slice(start, end));
  // request contact 새 번호
}
```

CommonJS에서는 `const { analyzeContact } = require("gyeotnun-engine")`으로 불러옵니다. TypeScript 선언 파일도 포함합니다. 브라우저에서 번들러 없이 쓰려면 [src/index.js](src/index.js)를 프로젝트에 복사하고 모듈 경로를 지정하세요. [MIT 고지](LICENSE)를 함께 두세요.

코드 없이 확인하려면 위의 **오프라인 체험 파일**을 내려받아 브라우저에서 여세요. 본문을 입력하면 변경 신호와 경로 후보를 따로 확인할 수 있습니다.

## 어떻게 구분하나요?

`inspectMessage`는 글자 조합을 학습한 선형 분류기와 양방향 GRU 두 개의 점수를 합칩니다. 경로의 시작·끝·내부는 별도의 분류기 세 개로 찾습니다. [학습 코드](ml/split_train.py) · [고정 평가 기준](benchmark/v5/protocol.md) · [v0.4 비교](benchmark/release/)

`inferContact`는 문장을 앞뒤로 읽는 두 소형 신경망으로 일곱 가지 상태와 다섯 종류의 원문 구간을 함께 추정합니다. 새 연락 경로를 표시하려면 두 모델이 같은 구간을 가리키거나 한 모델과 규칙이 동일한 구간을 지목해야 합니다. [학습과 판단 방식](ml/frames.md)

`reviewContact`는 공백을 제거한 뒤 한국어 2~5글자 조합의 가중치로 요청 신호를 분류합니다. 본문을 전송하거나 저장하지 않습니다. 기기 내에서 실행되는 [선택 사항인 E5 결합 모델](ml/)은 별도 Python 도구입니다. 브라우저에는 포함하지 않았습니다.

기존 `analyzeContact`가 원문을 표시하는 과정은 다음과 같습니다.

1. **위치 보존**　한글을 정규화하고 불필요한 공백과 일부 줄바꿈을 합칩니다. 결과 위치는 원래 문자열을 기준으로 돌려줍니다.
2. **경로와 방향 연결**　‘대신’, ‘에서’, ‘으로’ 등으로 출발지와 목적지를 연결합니다. 요청이 먼저 나오고 목적지가 뒤에 오는 짧은 문장도 처리합니다.
3. **행동별 판단**　연락, 저장, 이동, 삭제, 확인을 나누고 요청·금지·설명에 해당하는 표현을 찾습니다. 인접 문장의 일부 생략된 대상과 취소 표현, 앞에서 설명한 채널 중단을 연결합니다.
4. **근거 반환**　원문, 전화번호, 링크를 결과에 넣지 않습니다. 외부 전송과 자체 저장도 없습니다. 표시할 때는 사용자의 입력을 HTML로 삽입하지 말고 `textContent`를 사용하세요.

[기존 곁눈 웹앱](https://github.com/zln02/gyeotnun)에서 다루던 연락처 변경 과제를 분리해 개인 후속 연구로 구현한 모듈입니다. 기존 앱, OCR 모델, 팀 서버 코드는 포함하지 않습니다.

## 규칙 API 반환값

| 필드 | 의미 |
|---|---|
| `intent` | `switch` 대체 경로 사용 요청 · `keep` 기존 경로 사용 요청 · `reject` 대체 경로 거절·제거 · `unclear` 판단 보류 · `mention` 단순 언급 · `none` 관련 사건 미검출 |
| `requestsChange` | 새 경로 사용·등록·이동을 요청하는 표현을 하나 이상 찾음 |
| `conflict` | 다른 경로로 옮기라는 신호와 기존 경로 유지 또는 대체 경로 거절 신호가 함께 있음 |
| `events[]` | `source` 출발지 후보, `target` 관련 대상, `action` 행동, `stance` 요청·금지·설명·불명확, `verb` 행동 표현 위치, `operator` 판단에 사용한 단서 위치 |
| `target.kind` | `known` 기존 경로를 가리키는 말 · `alternate` 다른 경로를 가리키는 말 · `unspecified` 구분 어려움 |

위치는 자바스크립트 `slice(start, end)`와 같은 UTF-16 단위입니다. 끝 위치는 포함하지 않습니다. 근거가 없는 선택 항목은 `null`입니다. 한 입력은 최대 2,048단위입니다. 초과하면 `RangeError`, 문자열이 아니면 `TypeError`가 발생합니다. [타입 명세](src/index.d.ts)

## 이전 v0.3.0 시험

이전 판의 시험 자료 62건은 이번 판에서 학습에 사용했습니다. 아래는 v0.3.0 당시 공개 보도와 기관 안내를 한국어로 다시 쓴 62건에서 **보류 없이 분류했을 때**의 결과입니다. 개발용 문장과 분리했고 변경 요청은 30건입니다.

| 방식 | 정답 | 요청 누락 | 잘못 표시 |
|---|---:|---:|---:|
| 기존 v0.2.0 규칙 | 42/62 | 16/30 | 4/32 |
| 작은 글자 모델 | 52/62 | 2/30 | 8/32 |
| 한국어 E5 추가 학습 | 50/62 | 10/30 | 2/32 |
| 글자 모델과 E5 결합 | 53/62 | 2/30 | 7/32 |

결합 방식은 더 많이 잡았지만 오인이 늘었습니다. 별도로 의미를 뒤집은 합성 문장 30개에서는 기존 규칙이 22개, 결합 모델이 19개를 맞혔습니다. 실제 수신 문자 표본이나 고령자 사용성 시험 결과는 없습니다.

[첫 실행·오류·검토 비율](benchmark/ml/) · [학습 코드와 가중치 사용법](ml/) · [기존 판 비교](benchmark/) · [기능이 겹치는 제품](docs/prior-art.md)

## 개발과 기여

```sh
git clone https://github.com/zln02/gyeotnun-engine.git
cd gyeotnun-engine
npm run verify
npm run benchmark
npm run benchmark:frames
npm run benchmark:split
```

실제 수신 문자 대신 의미가 비슷한 가상 예문을 보내 주세요. ‘바꾸라는 문장’과 ‘바꾸지 말라는 문장’을 한 쌍으로 제시하고, 예상 결과와 사용한 버전을 적으면 회귀 테스트에 도움이 됩니다. 개인정보와 실제 번호는 포함하지 마세요.

[MIT License](LICENSE) · 2026 zln02
