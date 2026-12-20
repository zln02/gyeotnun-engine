# 한국어 연락 경로 변경 요청을 구분하는 설계 근거

“원래 번호 말고 새 번호로 연락해”와 “새 번호 말고 원래 번호로 연락해”에는 같은 단어가 나온다. 두 문장에서 확인할 것은 **상대가 쓰지 말라는 경로와 실제로 쓰라는 경로가 각각 어디인가**이다.

아래는 오픈소스 문서와 공공기관의 사례 안내를 읽고 정리한 설계 참고 자료다. 성능 비교는 [별도 실험](../benchmark/)에서 수행했다. 외부 구현을 제품 코드에 포함하지 않았다. 예문은 설명용으로 직접 만든 문장이며 구현 결과나 성능 비교 자료로 쓰지 않는다.

## 기존 기술에서 참고할 점

| 원문 | 문서에서 확인한 기능 | 곁눈에 적용할 판단과 한계 |
| --- | --- | --- |
| [Kiwi 한국어 분석기](https://github.com/bab2min/kiwipiepy/blob/main/README.md) · [품사표](https://bab2min.github.io/kiwipiepy/v0.21.0/kr/) | 형태소의 품사와 원문 위치를 제공한다. 인용격 조사와 인용 부호, 연결·종결 어미를 구별한다. | “연락하래”와 “연락하라는 문자를 조심해”에서 인용 뒤의 말까지 확인한다. 품사만으로 전달된 요청과 예방 안내를 결정할 수 없다. |
| [negspaCy 부정 범위 규칙](https://github.com/jenojp/negspacy/blob/master/README.md) | 대상 앞뒤의 부정 표현, 부정처럼 보이는 예외, 적용 범위를 끊는 표현을 따로 둔다. | “전화하지 말고 새 방으로 와”에서 금지는 앞 행동에만 적용한다. 기본 규칙은 영어 임상 문장용이므로 한국어 어미와 대조 표현은 별도로 시험한다. |
| [spaCy의 SpanRuler](https://spacy.io/api/spanruler) · [규칙 적용 예시](https://spacy.io/usage/rule-based-matching) | 표현에 이름을 붙여 추출하고, 원문에서 겹치는 후보도 함께 유지할 수 있다. | 이전 경로·새 경로·행동·금지의 위치를 각각 남긴 뒤 같은 절에서 연결한다. 표현이 겹친다는 사실만으로 목적지가 결정되지는 않는다. |
| [Google libphonenumber](https://github.com/google/libphonenumber) · [번호 검증의 한계](https://github.com/google/libphonenumber/blob/master/FAQ.md) | 본문에서 번호를 찾고 번호 체계에 맞는지 검사한다. 현재 사용자나 연결 가능성은 보증하지 않는다. | 숫자가 없어도 “이제 개인 톡으로 와”는 이동 요청이다. 번호 언급만으로 변경 요청이나 발신자 신원을 판정하지 않는다. |
| [sae4K 한국어 지시문 연구](https://github.com/warnikchow/sae4k) | 지시문의 의도와 대상 내용을 분리하는 과제를 제안한다. | 발화 전체에 하나의 의미만 붙이면 한 문장에 있는 요청과 금지의 목적지가 달라지는 현상을 잃을 수 있다. |
| [Thunder-KoNUBench](https://aclanthology.org/2026.findings-acl.324/) | 한국어의 다양한 부정 현상을 따로 평가한다. | 극성 반전 예문 양쪽이 모두 맞는지를 문항별 정답 수와 함께 센다. |
| [Scam Museum 판정 명세](https://github.com/panjiaryasoma/Scam-Museum/blob/main/docs/03_data_eval/EVIDENCE_DECISION_CONTRACT.md) | 새 번호라는 주장과 보호 조언 등을 별도 단서로 다룬다. | 새 번호 공지와 실제 이동 요청을 구분한다. 신뢰도와 발신자 신원은 추정하지 않는다. |

## 경로의 종류와 방향을 바꿔 보는 시험

| 사례 근거 | 합성 대조 문장 | 분리해 확인할 항목 |
| --- | --- | --- |
| [싱가포르 ScamShield의 지인 사칭 사례](https://www.scamshield.gov.sg/i-want-protection-from-scams/learn-to-recognise-scams/fake-friend-call-scams/) | “번호가 바뀌었어” / “바뀐 번호로 답해 줘” / “바뀐 번호 대신 저장해 둔 번호로 확인해” | 변경 사실, 새 번호 사용 요청, 기존 번호로 복귀를 구별한다. |
| [미국 FTC의 대화 플랫폼 이동 사례](https://consumer.ftc.gov/consumer-alerts/2025/02/looking-love-watch-out-scammers) | “이 대화방 말고 개인 메신저로 와” / “개인 메신저 말고 이 대화방에 남아” | 다른 채널로 이동하는 요구와 현재 채널을 유지하는 요구를 구별한다. |

두 기관은 사기 과정에서 나타난 사례를 설명한다. 해당 표현이 한국어 문자에서 얼마나 흔한지, 사기일 확률이 얼마인지는 이 자료로 알 수 없다. 검증할 때는 **새 경로 요청 누락**, **거절·예방 안내 오인**, **이동 방향 반전**을 따로 기록한다.

## 도입을 검토할 때 비교할 기능

| 필요한 일 | 먼저 검토할 도구와 공개 근거 | 곁눈에서 따로 점검할 부분 |
|---|---|---|
| 채팅에서 외부 메신저로 유도하는 메시지 관리 | [Stream의 Platform Bypass](https://getstream.io/moderation/docs/java/guides/platform-circumvention-prevention/)는 대화를 외부 채널로 옮기도록 유도하는 경우를 다룬다. | 같은 메신저 안에서 기존 채널과 다른 채널을 가르고, 전화번호를 바꾸라는 말과 유지하라는 말의 원문 위치를 구분해야 할 때 시험한다. |
| 문자 전체의 스미싱 위험과 이유 설명 | [카카오뱅크 기술 소개](https://www.kakaocorp.com/page/detail/11361)는 스미싱 탐지와 근거 설명을 함께 다룬다. [톡세이프가드 소스](https://github.com/jiwon-5570/talk-safeguard-mcp)는 피싱 유형과 URL 단서를 분석한다. | 곁눈으로 발신자나 URL의 안전성을 판별할 수 없다. 기존 제품에서 연락 경로 정보를 따로 표시할 때만 보조 신호로 검토한다. |
| 외부로 메시지를 보내지 않고 한국어 요청 범위 표시 | [곁눈 함수](../src/index.js)는 설치 후 기기에서 동작한다. [대립쌍 평가](../benchmark/direction-first.json)는 방향, 대상, 행동의 위치를 따로 채점한다. | 단순 정규식으로 충분한 짧은 고정 서식에는 의존성을 더할 이유가 약하다. 실제 도입처의 같은 자료에서 단순 규칙과 비교한다. |

위 비교는 문서의 기능 범위에 근거한다. 타사 서비스의 한국어 성능·속도·비용과 직접 대조하지 않았다. 유일한 기술이라는 근거도 없다.

### 새 개발 예문을 만든 자료

[영국 노팅엄셔 경찰 자료 38쪽](https://www.nottinghamshire.pcc.police.uk/Document-Library/Our-Work/NFP/fraud-victim-booklet-final.pdf#page=38)과 [Which? 보도](https://www.which.co.uk/news/article/notorious-hi-mum-and-dad-scam-spreads-from-whatsapp-to-text-message-an7N34c0gVbP)는 비슷한 친구 휴대전화 사례다. [캐나다 Global News 보도](https://globalnews.ca/news/10384839/bc-broken-phone-scam-warning/)는 새 번호 고지 뒤의 답장 요구, [영국 Independent 보도](https://www.independent.co.uk/news/uk/home-news/heatwave-text-scam-hi-mum-warning-b3011917.html)는 더위와 함께 언급된 연락 요구를 다룬다. 세 상황을 [개발 검사](../test/intent.test.js)에서 한국어로 짧게 다시 썼다. 이 예문은 별도 성능 표에 합산하지 않았다.
