# 학습 모듈

[v0.4 역할과 취소·정정 학습](frames.md) · [v0.4 평가](../benchmark/release/)

## v0.3 기기에서 한국어 E5 분류기 실행하기

웹용 [작은 모델](../src/review.js)은 독립적으로 실행된다. 이 폴더는 E5와의 비교와 결합이 필요한 개발자를 위한 선택 사항이다. [시험 결과](../benchmark/ml/README.md)를 먼저 확인한다.

## 설치와 한 번의 다운로드

GitHub의 v0.3.0 소스 루트에서 실행한다. 아래 예시는 macOS ARM64와 Python 3.12에서 검증한 환경이다. GitHub 릴리스의 [선택 가중치](https://github.com/zln02/gyeotnun-engine/releases/download/v0.3.0/ko-e5-gyeotnun.zip)는 마지막 두 층과 분류층만 담고 있다. [기반 모델](https://huggingface.co/dragonkue/multilingual-e5-small-ko-v2/tree/fcfc26bf355882620c48df58be112275bd756f50) 전체는 Hugging Face에서 별도로 받는다. 분석할 문장을 다운로드 명령에 전달하지 않는다.

```sh
python3.12 -m venv .venv
.venv/bin/pip install -r ml/requirements.txt
.venv/bin/python ml/fetch.py
mkdir -p benchmark/.work/v3
curl -fL https://github.com/zln02/gyeotnun-engine/releases/download/v0.3.0/ko-e5-gyeotnun.zip -o benchmark/.work/v3/ko-e5-gyeotnun.zip
unzip -q benchmark/.work/v3/ko-e5-gyeotnun.zip -d benchmark/.work/v3
cp benchmark/.work/v3/ko-e5-gyeotnun/intent.safetensors benchmark/.work/v3/intent.safetensors
```

## 오프라인 실행

```sh
export HF_HUB_OFFLINE=1
echo '"새 번호로 연락해 주세요."' | .venv/bin/python ml/predict.py
.venv/bin/python ml/evaluate.py
.venv/bin/python ml/latency.py
```

한 줄에 JSON 문자열 하나를 전달하면 결과 한 줄을 반환한다. 개인 메시지를 셸 기록에 쓰지 않는다. 파일에 저장된 로그나 분석 서버가 필요 없다. `--head`로 별도 파일을 지정할 수 있다. 기본값은 공개한 가중치의 SHA-256을 대조한다. 모델을 직접 재학습한 경우에만 `ml/predict.py --local-training`을 사용한다. 초과 입력을 임의로 자르지 않고 검토를 요청한다. 공백만 있는 입력, 2,048 UTF-16 단위 초과, 접두사와 특수 토큰을 포함한 128토큰 초과가 해당한다.

`margins`에는 작은 모델, E5, 결합의 점수가 담긴다. 결합 점수는 글자 모델 점수 + E5 점수 × 0.25이다. 0 이상은 변경 요청 쪽 신호다. 두 모델이 다르게 읽거나 결합 점수의 절댓값이 0.35 미만이면 `review`로 보류한다. 점수는 확률이 아니다. `no_signal`은 안전을 보증하지 않는다. 자동 차단이나 연락처 변경에 사용하지 않는다.

`ml/evaluate.py`는 [시험 파일 해시](../benchmark/ml/sealed.json), 문장과 URL 중복, JavaScript와 Python의 글자 모델 점수 일치를 검사한다. Node.js 18 이상도 필요하다. 새 예측은 `benchmark/.work/v3/scores.json`에 쓴다. 원래의 [첫 예측](../benchmark/ml/predictions.json)과 비교할 때 기기에 따른 미세한 소수점 차이가 있을 수 있다. 다음 명령으로 재학습할 수 있다.

```sh
.venv/bin/python ml/train.py
.venv/bin/python ml/train.py --augment
```

기본 학습은 `benchmark/.work/v3/initial`, 추가 학습은 `benchmark/.work/v3`에 쓴다. 개발용 분할 기록을 갱신하므로 검증용 복제본에서 실행한다. 공개된 작은 모델은 자동으로 교체되지 않는다. `compact.json` 앞에 `export default `를 붙인 것이 [src/parameters.js](../src/parameters.js)다. 학습용 중간 파일은 기기 안에서 직접 만든 것만 `--reuse`로 이용한다.

## 학습 구조와 크기

- 작은 모델은 공백을 제거하고 문장 양끝을 표시한 뒤 2~5글자 단위가 있는지를 본다. 두 문장 이상에서 관찰된 9,677개 특징에 희소도 가중치를 주고 정규화한 다음 로지스틱 회귀로 분류한다. 자바스크립트 계수 파일은 340,229바이트다. 단어별 예외 목록을 읽지 않는다.
- [한국어 E5](https://huggingface.co/dragonkue/multilingual-e5-small-ko-v2)는 384차원 문장 표현을 만든다. `query: ` 접두사를 사용한다. 임베딩과 아래 열 층은 고정했다. 평균 풀링을 쓰는 마지막 두 층과 분류층은 여섯 번 반복 학습했다. 고정 표현에 선형 분류기만 붙이는 방식도 개발 단계에서 비교했다. 기반 모델의 가중치 파일은 약 449MiB, 별도 배포하는 조정 가중치는 약 13.5MiB다. JavaScript 패키지에 E5를 넣지 않았다.
- 예열 후 맥북에서 한 문장씩 실행했다. [작은 모델과 규칙](../benchmark/ml/js-time.json)의 중앙값은 0.0979ms, [E5와 글자 모델](../benchmark/ml/python-time.json)의 중앙값은 16.4182ms였다. 서로 다른 런타임과 실행 횟수에 대한 관찰이다. 서버 처리량이나 휴대폰 속도를 보장하지 않는다.
- 소스와 JavaScript 패키지는 MIT를 따른다. 별도 E5 가중치의 변경 내역과 Apache 2.0 및 원 기반 모델의 MIT 고지는 배포 압축 파일에 포함했다.
