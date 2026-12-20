# 곁눈 엔진 · Gyeotnun Engine

**“새 번호로 연락하고 기존 번호로는 연락하지 마세요.”**<br>
**“기존 번호로 연락하고 새 번호로는 연락하지 마세요.”**

두 문장의 단어는 같습니다. 연락하라는 곳이 다릅니다. 곁눈 엔진은 한국어 메시지에서 **연락할 대상과 하지 말라는 행동을 따로 찾아** 원문 속 위치와 함께 반환합니다.

[English](README.en.md) · [오프라인 체험 파일](https://github.com/zln02/gyeotnun-engine/releases/download/v0.1.0/demo.html) · [80건 비교 결과](benchmark/) · [설계와 선행 기술](docs/prior-art.md) · [릴리스](https://github.com/zln02/gyeotnun-engine/releases/tag/v0.1.0)

![예문을 바꾸면 연락할 곳과 금지된 행동을 나누어 표시하는 곁눈 엔진 체험 화면](docs/demo.png)

## 가져다 쓰기

Node.js 18 이상 또는 `Intl.Segmenter`를 지원하는 최신 브라우저에서 동작합니다. 런타임 의존성, API 키, 서버가 필요 없습니다. GitHub 릴리스에서 설치합니다.

```sh
npm install https://github.com/zln02/gyeotnun-engine/releases/download/v0.1.0/gyeotnun-engine-0.1.0.tgz
```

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

코드 없이 확인하려면 위의 **오프라인 체험 파일**을 내려받아 브라우저에서 여세요. 두 예문, 직접 입력, 근거 강조와 JSON 보기를 제공합니다.

## 어떻게 구분하나요?

1. **위치 보존**　한글을 정규화하고 불필요한 공백과 일부 줄바꿈을 합칩니다. 결과 위치는 원래 문자열을 기준으로 돌려줍니다.
2. **경로와 방향 연결**　‘대신’, ‘에서’, ‘으로’ 등으로 출발지와 목적지를 연결합니다. 요청이 먼저 나오고 목적지가 뒤에 오는 짧은 문장도 처리합니다.
3. **행동별 판단**　연락, 저장, 이동, 삭제, 확인을 나누고 요청·금지·설명에 해당하는 표현을 찾습니다. 바로 앞 문장의 일부 지시어나 취소 표현만 연결합니다.
4. **근거 반환**　원문, 전화번호, 링크를 결과에 넣지 않습니다. 외부 전송과 자체 저장도 없습니다. 표시할 때는 사용자의 입력을 HTML로 삽입하지 말고 `textContent`를 사용하세요.

[기존 곁눈 웹앱](https://github.com/zln02/gyeotnun)에서 다루던 연락처 변경 과제를 분리해 새로 구현한 규칙 기반 모듈입니다. 기존 앱, OCR 모델, 팀 서버 코드는 포함하지 않습니다.

## 반환값

| 필드 | 의미 |
|---|---|
| `intent` | `switch` 대체 경로 사용 요청 · `keep` 기존 경로 사용 요청 · `reject` 대체 경로 거절·제거 · `unclear` 판단 보류 · `mention` 단순 언급 · `none` 관련 사건 미검출 |
| `requestsChange` | 새 경로 사용·등록·이동을 요청하는 표현을 하나 이상 찾음 |
| `conflict` | 다른 경로로 옮기라는 신호와 기존 경로 유지 또는 대체 경로 거절 신호가 함께 있음 |
| `events[]` | `source` 출발지 후보, `target` 관련 대상, `action` 행동, `stance` 요청·금지·설명·불명확, `verb` 행동 표현 위치, `operator` 판단에 사용한 단서 위치 |
| `target.kind` | `known` 기존 경로를 가리키는 말 · `alternate` 다른 경로를 가리키는 말 · `unspecified` 구분 어려움 |

위치는 자바스크립트 `slice(start, end)`와 같은 UTF-16 단위입니다. 끝 위치는 포함하지 않습니다. 근거가 없는 선택 항목은 `null`입니다. 한 입력은 최대 2,048단위입니다. 초과하면 `RangeError`, 문자열이 아니면 `TypeError`가 발생합니다. [타입 명세](src/index.d.ts)

## 어디까지 검증했나요?

규칙을 고정한 뒤 처음 본 합성 문장 80개로 비교했습니다. 각 쌍은 의미가 반대인 두 문장입니다. 두 문장을 모두 맞혀야 한 쌍을 맞힌 것으로 셉니다.

| 구현 | 문장 정답 | 쌍 정답 | 요청 누락 | 과잉 표시 |
|---|---:|---:|---:|---:|
| 곁눈 엔진 v0.1.0 | **57/80** | **17/40** | 15/40 | 8/40 |
| 기존 곁눈 | 47/80 | 8/40 | 23/40 | 10/40 |
| Kiwi 형태소 + 선형 분류기 | 47/80 | 8/40 | 19/40 | 14/40 |
| 글자 조합 + 선형 분류기 | 42/80 | 4/40 | 15/40 | 23/40 |
| 단어 조합 규칙 | 41/80 | 3/40 | 23/40 | 16/40 |

**사용 한계**　인용된 과거 공지, 생략된 목적지, 여러 문장에 걸친 정정에서 오류가 남습니다. `known`은 문장의 표현을 뜻합니다. 실제 연락처나 발신자 신원을 확인하지 않습니다. 이 도구는 사기 여부를 판정하지 않습니다. 메시지 자동 차단, 신고, 발신자 인증에 단독으로 사용하지 마세요.

[평가 문장 전체](benchmark/release.json) · [오류 목록과 비교 조건](benchmark/) · [보완 전 2차에서 기존 앱보다 낮았던 결과](benchmark/hold-first.json)

## 개발과 기여

```sh
git clone https://github.com/zln02/gyeotnun-engine.git
cd gyeotnun-engine
npm run verify
npm run benchmark
```

실제 수신 문자 대신 의미가 비슷한 가상 예문을 보내 주세요. ‘바꾸라는 문장’과 ‘바꾸지 말라는 문장’을 한 쌍으로 제시하고, 예상 결과와 사용한 버전을 적으면 회귀 테스트에 도움이 됩니다. 개인정보와 실제 번호는 포함하지 마세요.

[MIT License](LICENSE) · 2026 zln02
