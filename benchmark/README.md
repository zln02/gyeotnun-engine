# 무엇을 비교했나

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

## 재현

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
