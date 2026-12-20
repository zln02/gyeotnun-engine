# v0.2.0 검증 기록

**새 연락처 사용 요청 15건 중 5건을 탐지했다.** 요청이 없는 16건 중 1건을 잘못 표시했다. 기존 앱은 6건을 탐지하고 2건을 잘못 표시했다. 오인과 누락에 따른 비용을 모르는 상태에서 앱을 교체할 근거는 부족하다.

[출처별 비교 결과](by-source.json) · [원래 32건](reserve-first.json) · [통계 모델과 앱](reserve-comparison.json) · [수집 묶음 T](field-reserve-kr.json) · [수집 묶음 U](field-reserve-notice.json) · [오류 23건의 원인](errors-010.md)

두 문항 작성자가 국내 기관·언론의 공개 자료를 비식별화해 한국어 문장으로 다시 썼다. [구현 a65b123](https://github.com/zln02/gyeotnun-engine/commit/a65b123b4c067d2b50808a23571675d8a66f9336)을 고정하고 두 파일의 해시를 확인한 뒤 처음 평가했다. **이 결과를 확인한 뒤 배포할 엔진 규칙을 고치지 않았다.**

두 파일의 URL은 32개지만 T16과 U14는 [같은 편입생 대화방 공지](https://design.wsu.ac.kr/board/read.jsp?code=design0201&id=234244&page=4)였다. 첫 실행 20/32, 누락 11건, 오인 1건이다. 출처 대조 뒤 게시물 코드와 글 번호가 같을 때 페이지와 검색어를 무시하고 입력 순서상 먼저 나온 T16만 남겼다. [필터 코드](by-source.mjs)에서 모든 방법에 같은 제외 기준을 적용했다. URL과 문장 정규화만으로 같은 사건을 완전히 식별할 수는 없다.

| 방식 | 정답 / 31 | 누락 / 15 | 오인 / 16 | 정밀도 | 재현율 |
|---|---:|---:|---:|---:|---:|
| 단어 조합 규칙 | 14 | 13 | 4 | 33.3% | 13.3% |
| 글자 단위 + 선형 SVM | 15 | 11 | 5 | 44.4% | 26.7% |
| Kiwi 형태소 + 선형 SVM | 16 | 9 | 6 | 50.0% | 40.0% |
| 기존 곁눈 앱 f763155 | 20 | 9 | 2 | 75.0% | 40.0% |
| 곁눈 엔진 v0.1.0 | 18 | 12 | 1 | 75.0% | 20.0% |
| **곁눈 엔진 v0.2.0** | **20** | **10** | **1** | **83.3%** | **33.3%** |

정밀도는 표시한 6건 중 5건이 맞았다는 뜻이다. 재현율은 실제 정답 15건 중 5건을 찾았다는 뜻이다. 31건은 소규모 개발 평가다. [두 통계 모델](BASELINES.md)은 이전의 108건만 학습했다. 새 엔진은 더 많은 개발용 문장의 실패를 살펴보았다. 동일한 학습 예산의 비교가 아니다. 상용 제품·대형 언어 모델과 직접 비교하지 않았다.

## 새 문장에서 남은 실패

| 오류 | 문항 | 관찰한 원인 |
|---|---|---|
| 누락 1 | T01 | 컴퓨터로 보낸다는 설명과 ‘이쪽에 답장’을 새 경로로 연결하지 못했다. |
| 누락 6 | T07, T12, T13, T16, U01, U07 | 방 개설이나 가입을 요구하는 표현, 학과·역할이 붙은 복수 대화방을 놓쳤다. 명시적인 ‘새’가 없어도 새로운 경로로 들어가는 경우가 있다. |
| 누락 3 | T10, U11, U16 | 첨부 제한, 비상연락처, 일대일 문의로 돌아가는 절차에서 대체 경로를 찾지 못했다. |
| 오인 1 | U02 | 두 메일함에 동시에 메일이 들어오는 현상 설명을 이동 요청으로 읽었다. |

다음 실험은 채널 명칭보다 **행동의 주체**를 구별하는 데 초점을 둔다. ‘메일이 들어와요’와 ‘대화방에 들어와 주세요’에서 누가 움직이는지, 누가 행동을 요청받는지를 표시한다. 표의 문항은 이후 회귀 검사에만 쓴다.

## 개발 중 확인한 첫 실행과 수정 후 재검사

각 행의 첫 실행은 다른 코드가 처음 본 문장을 대상으로 한다. 수정 후에는 같은 문장을 다시 썼기 때문에 처음 보는 문장에 대한 성능으로 합산하지 않는다. 결과가 개선되지 않은 단계도 보존했다.

| 자료 | 고정 코드 | v0.1.0 | 해당 단계 첫 실행 | 동일 자료 수정 후 |
|---|---|---:|---:|---:|
| 기존 합성 80개 | [이전 릴리스](https://github.com/zln02/gyeotnun-engine/tree/v0.1.0) | [57/80](release-first.json) | 최초 누락 15, 오인 8 | [80/80](release-replay.json) |
| [국내 보도 등](field-kr.json)과 [기관 공지](field-notice.json) | [bad585f](https://github.com/zln02/gyeotnun-engine/commit/bad585f879ffd5d701d2ef7ab492f9de16a47491) | 31/41 | [31/41](field-first.json) | [41/41](field-replay.json) |
| [해외 경찰·금융기관 등](field-overseas.json) | [aa82afd](https://github.com/zln02/gyeotnun-engine/commit/aa82afd39866da40aab0bdaca340b604cb21c1ff) | 13/20 | [14/20](overseas-first.json) | [20/20](development-replay.json) |
| [국내 공지 14개](field-followup.json)와 [해외 사례 16개](field-fresh.json) | [90ddc1c](https://github.com/zln02/gyeotnun-engine/commit/90ddc1c7a281d1f3db43071a001d5a0eff14af71) | 17/30 | [18/30](final-first.json) | [30/30](final-replay.json) |

- **기존 23개 오류**는 [문항별 원인](errors-010.md)에 정리했다. 첫 수정 과정에서 새로 틀린 R17b는 현재 대화의 ‘여기’를 직전의 다른 방과 구분하도록 고쳤다.
- **국내 41개**에서는 임시 기기에 이어지는 방향 지시어, 메신저 친구 등록, ‘새 공식’이 붙는 주소, 업무별 메일을 놓쳤다. ‘돈을 보내’와 ‘주소를 바꾸기 어려우면 문의’를 연락 전환으로 잘못 읽었다.
- **해외 20개**에서는 옛 번호를 지우고 ‘이걸로’ 교체하는 말, ‘넣어 놔’ 같은 생략된 저장 요구, 피해를 보고하는 문장을 구분하지 못했다.
- **추가 30개**에서는 전화 상담이 중단된 뒤 다른 방식으로 문의하라는 공지와 번호를 생략한 메신저 요청을 놓쳤다. 신청자 본인의 번호가 바뀐 조건과 물품 재발송 안내도 오인했다. ‘변경 요청’이 양성인 17개 중 10개를 놓치고 음성 13개 중 2개를 잘못 표시했다. 이 단계에 `final-first`라는 파일 이름을 붙였을 때의 결과를 유지했다. 이후 추가 개발에 쓴 자료다.

### 근거 위치 시험

[합성 대립쌍 16개](direction-v2.json)의 각 문장에서 실제로 쓰라는 연락처와 행동의 원문 위치를 사람이 읽는 문자열과 대조했다. 요청 사건이 하나이고, 방향·대상 종류와 두 구간이 정확히 일치하며 충돌 표시가 없어야 통과한다. 출발지나 모든 금지 구간까지 채점하지는 않았다. 두 버전 모두 변경 요청 유무는 32개를 맞혔다. [첫 위치 검사](direction-first.json)에서는 둘 다 30/32였다. D04에서 ‘문자 보내’의 ‘문자’ 대신 동사 ‘보내’를 표시하도록 보완한 [같은 자료 재검사](direction-replay.json)는 32/32다.

### 자료의 성격과 한계

- 문항 작성 에이전트와 규칙 작성 역할을 분리했다. 원문 링크, 짧게 다시 쓴 문장, 판단 근거, 기대값을 공개했다. 일부 해외 사례는 한국어로 옮겨 재서술했다. 발신자 이름이나 실제 연락처를 복사하지 않았다. 공개 링크는 나중에 바뀔 수 있다.
- 양성은 새 경로를 이용·등록·이동하라는 요청이다. 정상 기관의 공지도 양성이 될 수 있다. 보도에서 사건을 설명한 문장과 발신자가 직접 요청하는 문장은 서로 다른 판정 대상이다. 인용돼도 현재 유효한 요청을 전달하는 경우와 단순 회고의 구분에는 해석이 개입한다.
- 같은 출처의 여러 문항은 한 묶음에만 뒀다. 정규화한 문장 중복과 출처 URL 중복을 검사한다. 보도 매체가 달라도 같은 사건일 수 있고, 익명화 과정과 문항 작성자의 문체가 결과에 영향을 줄 수 있다. 표본의 크기와 비율을 실제 서비스에 대입하지 않는다.
- 자동 작성한 라벨은 독립된 사람의 검수를 받지 않았다. 상용 탐지 성능·사기 발생률·사용자 행동·다른 제품 대비 우위는 이 시험으로 알 수 없다. [도입 시험 조건](../docs/adoption.md)

## v0.2.0 재현

Git 이력을 포함해 일반 복제한 디렉터리에서 실행한다. 옛 코드가 필요한 비교는 고정 커밋과 SHA-256을 확인한 뒤 실행한다. ZIP 다운로드나 얕은 복제에는 옛 커밋이 없을 수 있다. 설치 패키지에서 분석 함수를 쓸 때는 Git이 필요 없다.

```sh
npm run verify
node benchmark/evaluate.mjs field-reserve-kr field-reserve-notice | diff -u benchmark/reserve-first.json -
node benchmark/by-source.mjs | diff -u benchmark/by-source.json -
npm run benchmark:evidence
npm run benchmark:latency
```

기존 앱과 두 분류기까지 다시 실행하려면 [학습 환경](BASELINES.md)과 아래 명령을 쓴다. 저장된 예측은 [reserve-models.json](reserve-models.json)에서 볼 수 있다. 별도 가상 환경과 기존 곁눈 저장소의 지정 커밋을 사용한다.

```sh
git clone https://github.com/zln02/gyeotnun.git ../gyeotnun-reference
node benchmark/prepare.mjs ../gyeotnun-reference
python3.12 -m venv .venv
.venv/bin/pip install -r benchmark/requirements.txt
node -e "const fs=require('node:fs');const rows=['field-reserve-kr','field-reserve-notice'].flatMap(n=>require('./benchmark/'+n+'.json'));fs.mkdirSync('benchmark/.work',{recursive:true});fs.writeFileSync('benchmark/.work/reserve.json',JSON.stringify(rows))"
.venv/bin/python benchmark/baselines.py benchmark/train.json benchmark/.work/reserve.json > benchmark/.work/models.json
diff -u benchmark/reserve-models.json benchmark/.work/models.json
node benchmark/compare.mjs | diff -u benchmark/reserve-comparison.json -
```

[시간 측정](latency.json)은 macOS ARM64, Node.js 22.23.4에서 예열 후 함수만 재었다. 공개 자료를 재서술한 123문장을 30번씩 호출한 3,690회에서 중앙값 0.035ms, 95번째 백분위 0.0539ms였다. 길이 한도까지 반복한 5종 250회에서는 95번째 백분위가 2.5234ms였다. 처음 켜는 시간이나 브라우저·스마트폰·서버 부하 조건을 포함하지 않는다. 이 측정은 지연 보장이 아니다.

---

## v0.1.0 과거 기록

한국어 한 메시지 안에서 **새 연락처를 저장하거나 새 연락 경로로 옮기라는 요청**을 찾아내는 이진 분류 실험이다. 기존 번호로 돌아가라는 말, 이동 거절, 단순 완료 안내는 음성으로 본다. 사기 여부는 채점하지 않는다.

## v0.1.0 공개 직전 시험

[80문장과 각 정답의 이유](release.json) · [첫 실행의 모든 오류 ID](release-first.json) · [문항별 기계학습 예측](release-models.json)

| 방식 | 문장 정답 / 80 | 쌍 정답 / 40 | 놓침 / 40 | 과잉 표시 / 40 | 정밀도 | 재현율 | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 단어 조합 규칙 | 41 | 3 | 23 | 16 | .515 | .425 | .466 |
| 기존 곁눈 f763155 | 47 | 8 | 23 | 10 | .630 | .425 | .508 |
| 글자 묶음 + 선형 SVM | 42 | 4 | 15 | 23 | .521 | .625 | .568 |
| Kiwi 형태소 + 선형 SVM | 47 | 8 | 19 | 14 | .600 | .525 | .560 |
| 곁눈 엔진 | 57 | 17 | 15 | 8 | .758 | .625 | .685 |

정밀도는 변경 요청으로 표시한 것 중 실제 정답의 비율, 재현율은 전체 변경 요청 중 찾은 비율이다. F1은 둘의 조화평균이다. 두 문장 모두 맞혀야 한 쌍을 맞힌 것으로 센다. 용도별 문장 정답은 전화·번호 23/30, 대화방·채널 14/20, 메일·업무 7/10, 일상 복합 13/20이었다. 반환된 위치가 문법적으로 정확한지, 여섯 가지 세부 의도·모든 동사를 정확히 분류했는지는 이 점수로 알 수 없다.

### 실패에서 보이는 제약

- **R04a**에서 ‘그걸로’가 두 번호 중 어느 쪽을 가리키는지 놓쳤다. 원문에 없는 목적지를 추정해 실행하지 않는다.
- **R09b**에서는 예전 공지를 인용하고 원래 번호로 돌아가라고 했는데 새 번호 연락 요청으로도 읽었다.
- **R19b**에서는 한 메일에 대한 답장을 금지하고 다른 주소로 회신하도록 한 요청을 놓쳤다.

## 시험 순서

규칙 작성 에이전트와 문항 작성 에이전트를 분리했다. 문항 제작자는 평가 전 코드와 결과를 보지 않았으며 조정 전에 데이터 해시와 각 판별 코드의 버전을 고정했다. 첫 세 묶음에서 오류를 확인한 후 규칙을 수정했다. 마지막 자료의 결과를 보고 출시 규칙을 고치지 않았다. 아래 첫 실행은 서로 다른 버전이므로 합산하지 않는다.

| 자료 | 실행한 규칙 | 첫 문장 정답 | 첫 쌍 정답 | 같은 자료로 수정 후 검사 |
|---|---|---:|---:|---:|
| [1차](pairs.json) | [3d113fa](https://github.com/zln02/gyeotnun-engine/commit/3d113fabfaba06e8a08597bae42f6b0f31c815f7) | [50/60](pairs-first.json) | 20/30 | [60/60](pairs-replay.json) |
| [2차](hold.json) | [5594bb2](https://github.com/zln02/gyeotnun-engine/commit/5594bb2ea58a8b045343b2eaac6fe7ec3fb115e4) | [24/40](hold-first.json) | 6/20 | [40/40](hold-replay.json) |
| [3차](confirm.json) | [c6d9dc9](https://github.com/zln02/gyeotnun-engine/commit/c6d9dc9a9be85e2b7493e79a079694668baa9f1b) | [49/64](confirm-first.json) | 17/32 | [64/64](confirm-replay.json) |
| [출시](release.json) | [5e4eaf0](https://github.com/zln02/gyeotnun-engine/commit/5e4eaf0f732f624a50f6ad6283e8ccd681010cf6) | [57/80](release-first.json) | 17/40 | 해당 없음 |

두 통계 모델은 [기존 곁눈 공개판](https://github.com/zln02/gyeotnun/tree/f763155cd03e913412e9ab72a02cf4a1fdb89ac3/web/eval)의 108건으로만 학습했다. 이 중 60건은 합성, 48건은 공개 사건·안내 자료를 재서술한 문장이다. 같은 108건을 엔진 개발 중에도 확인했다. 새 규칙은 추가로 개발용 세 묶음의 오류를 확인해 고쳤고 통계 모델은 다시 학습시키지 않았다. 같은 학습 예산을 쓴 대회나 상용 서비스 비교가 아니다. Kiwi는 형태소 분석기로 사용했다. 점수는 이 저장소에서 만든 **두 분류기의 결과**다. [모델 설정](BASELINES.md)

전체 244개 문항은 별도로 만든 합성 문장이다. 실제 수신함, 인구통계 기반 표본, 사람의 독립 라벨 검수는 포함하지 않는다. 같은 특징을 공유하는 대립쌍과 균형 잡힌 양성·음성 비율도 실제 분포와 다를 수 있다.

### 과거 기록 재현

이전 결과를 그대로 비교하려면 별도 디렉터리에 `git clone --branch v0.1.0 https://github.com/zln02/gyeotnun-engine.git engine-old`로 복제하고 `cd engine-old`에서 실행한다. 현재 규칙으로 실행하면 과거 결과와 달라진다.

패키지 루트에서 Node.js 18 이상으로 실행한다. 현재 키워드와 엔진을 바로 검사한다.

```sh
npm run benchmark
node benchmark/score.mjs pairs
```

전체 비교에는 Git, Python 3.12, 비교 라이브러리와 기존 앱 소스가 필요하다. 아래는 macOS 또는 Linux 예시다. 파일이 없는 새 디렉터리에서 실행한다. 명령은 모델 기록을 임시 작업 폴더에 생성하고 저장된 결과와 일치하는지 확인한다.

```sh
git clone https://github.com/zln02/gyeotnun.git ../gyeotnun-reference
node benchmark/prepare.mjs ../gyeotnun-reference
python3.12 -m venv .venv
.venv/bin/pip install -r benchmark/requirements.txt
mkdir -p benchmark/.work
.venv/bin/python benchmark/baselines.py benchmark/train.json benchmark/release.json > benchmark/.work/models.json
diff -u benchmark/release-models.json benchmark/.work/models.json
node benchmark/score.mjs release --full > benchmark/.work/result.json
diff -u benchmark/release-first.json benchmark/.work/result.json
```

`--full`은 저장된 두 모델의 예측을 읽고 기존 앱과 현재 엔진은 직접 실행한다. 과거 기록의 해시를 확인하려면 해당 커밋에서 `git show 3d113fa:src/index.js`와 같은 방식으로 파일을 읽는다. [자료 준비](prepare.mjs)는 외부 저장소의 고정 커밋과 파일 해시를 확인한다. 앱 소스와 훈련 데이터는 로컬 비교에만 쓰며 새 패키지에 포함하지 않는다.
