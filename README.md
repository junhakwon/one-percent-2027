# 1% 2027

2027년 목표(SMART 9개 + 만다라트 64개 행동)를 매일 1%씩 기록하는 개인용 PWA.
기록은 휴대폰 안(localStorage)에만 저장됩니다.

Safari로 https://junhakwon.github.io/one-percent-2027/ 를 열고 공유 → 홈 화면에 추가.

## 화면 모드
- 기본: 3D 궤도 (orbit.js, Three.js 0.160 CDN). 핵 = 나(성장 지수), 행성 = 목표(궤도 위 각도 = 진도, 👻 = 계획 페이스), 위성 = 만다라트 행동, 바깥 띠 = 365일.
- 폴백: WebGL 없음 / 로딩 실패 / 컨텍스트 손실 / 사용자가 2D 선택 시 기존 2D 화면.
- 롤백: `git checkout v3-2d` (3D 이전 버전 태그).
