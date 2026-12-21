# 순서와 역할을 함께 읽는 소형 한국어 모델

곁눈 엔진 v0.4.0은 웹에서 `inferContact(text)`로 실행됩니다. 한 번의 호출에는 한 사람이 보낸 메시지 하나를 사용하세요. 앞선 호출이나 실제 주소록을 기억하지 않습니다. 한 문장 안의 취소와 정정까지 읽지만, 여러 사람이 번갈아 발화한 채팅 기록에서 사람의 신원을 복원할 수 없습니다.

## 구조

의도와 그 구성 요소를 함께 찾는 [공동 학습 연구](https://aclanthology.org/N18-2118/)를 참고했습니다. 구현은 글자 단위의 양방향 GRU입니다. 두 모델은 각각 32차원 글자 표현과 방향별 40개 은닉값을 씁니다. 양쪽 끝, 평균, 최댓값을 모아 지시의 최종 상태를 추정합니다. 글자별로 역할을 분류하는 출력층도 같은 표현을 학습합니다. 별도의 범용 신원 확인 모델은 없습니다.

- 상태는 변경, 유지, 취소·금지, 새 경로로 정정, 기존 경로로 정정, 인용·설명, 말한 사람 자신의 행동입니다. 변경과 새 경로로 정정 두 상태의 점수 합을 나머지와 로그 공간에서 비교합니다.
- 구간은 요청자, 행동자, 수신자, 쓰라고 한 곳, 폐기되거나 사용하지 않는 곳입니다. 발신자를 인증하지 않습니다. 모델은 한 역할에 한 구간만 남기고, 한 글자 후보는 제외합니다. 글자가 붙어 있거나 호칭이 길거나 경로가 여러 개면 구간을 잘못 고를 수 있습니다. 생략된 값은 `null`로 둘 수 있습니다.
- [첫 모델](frames.py)의 6,229개는 이전 이진 자료 778개와 합성 자료 5,451개입니다. 이전 자료 중 공개 재서술 184건에는 [부분 주석](anchors.py)이 있습니다. 이전 이진 자료는 분류 손실에서 총 세 번 사용하고 추가 두 번은 역할 학습을 가립니다. [상황 모델](contexts.py)은 같은 개발 자료에 서비스 공지, 자기 행동, 호칭, 새 경로·기존 경로를 대조한 2,215개를 추가했습니다. 두 수치를 더한 값은 고유 문장 수가 아닙니다.
- 합성 자료에는 어색한 호칭·조사와 실제 사용자가 쓰지 않는 문장이 섞일 수 있습니다. 최종 데이터는 독립적으로 수집했습니다. 첫 번째와 두 번째 시험을 분석해 설계를 바꿨으므로 두 묶음의 재실행은 개발 점수입니다.
- 숫자 가중치는 텐서별 16비트 정수로 변환됩니다. [브라우저 실행기](../src/frame-core.js)가 원문의 UTF-16 위치를 보존합니다. [판정](../src/frame-policy.js) 뒤 [같은 경로를 지목하는지](../src/frames.js) 확인합니다. 위치 일치는 의미의 정확성을 보장하지 않습니다. 점수는 확률이 아닙니다.

## 재현

Python 3.12와 [의존성 목록](requirements.txt)을 사용했습니다. 두 모델에 필요한 패키지는 PyTorch와 NumPy입니다. 기기별 수치 오차가 있을 수 있습니다. `config.yaml`은 JSON으로도 읽을 수 있습니다. 공개 분류기의 파일은 덮어쓰지 않습니다.

```sh
python3.12 -m venv .venv
.venv/bin/pip install -r ml/requirements.txt
.venv/bin/python ml/train_frames.py --include-v3
cmp benchmark/.work/v4-release/weights.js src/frame-weights.js
.venv/bin/python ml/train_frames.py --include-v3 --contexts
cmp benchmark/.work/v4-release/weights.js src/context-weights.js
npm run verify
npm run benchmark:frames
```

두 학습 실행은 같은 임시 출력 경로를 쓰므로 순서대로 대조하세요. [첫 학습 기록](../benchmark/frames/training.json)과 [두 번째 학습 기록](../benchmark/frames/context-training.json)에 설정과 학습 손실, 합성 예시의 Python 출력을 남겼습니다. JavaScript 검사에서는 두 모델의 상태·글자별 태그·점수 오차를 확인합니다. 학습 자료나 오류 보고에 개인 메시지를 추가하지 마세요.

[선택형 E5](README.md)를 기존 방식으로 설치한 경우에만 `.venv/bin/python ml/recheck.py`를 실행하면 됩니다. 최종 시험에서 보류된 문장만 재검토하는 사후 실험입니다. [최종판 결과](../benchmark/release/)에는 적용하지 않았습니다.
