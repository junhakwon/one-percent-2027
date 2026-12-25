# 1% 2027

2027년 목표(SMART 9개 + 만다라트 64개 행동)를 매일 1%씩 기록하는 개인용 PWA.
기록은 기기 안(localStorage)에 저장됩니다. `firebase-config.js`를 채우면 로그인한 기기끼리 Firestore로 동기화됩니다 (sync.js, 규칙은 firestore.rules).

Safari로 https://junhakwon.github.io/one-percent-2027/ 를 열고 공유 → 홈 화면에 추가.

## 화면 모드
- 기본: 팔각형 사무실 (room.js, Three.js 0.160 CDN). 8개의 벽 = 8개 목표. 두루마리에 목표와 한 일을 적어 보내면 캡슐이 기송관으로 내려오고, 가운데 직원이 읽고 그 목표의 벽에 붙여요. 벽을 누르면 날짜·시간순 기록 전체.
- 폴백: WebGL 없음 / 로딩 실패 / 컨텍스트 손실 / 사용자가 2D 선택 시 기존 2D 화면.
- 롤백: `git checkout v4-orbit` (행성 궤도 3D), `git checkout v3-2d` (3D 이전).
