# 1% 2027

2027년 목표(SMART 9개 + 만다라트 64개 행동)를 매일 1%씩 기록하는 개인용 PWA.
기록은 휴대폰 안(localStorage)에만 저장됩니다.

Safari로 https://junhakwon.github.io/one-percent-2027/ 를 열고 공유 → 홈 화면에 추가.

## 화면 모드
- 기본: 팔각형 사무실 (room.js, Three.js 0.160 CDN). 8개의 벽 = 8개 목표. 두루마리에 목표와 한 일을 적어 보내면 캡슐이 기송관으로 내려오고, 가운데 직원이 읽고 그 목표의 벽에 붙여요. 벽을 누르면 날짜·시간순 기록 전체.
- 폴백: WebGL 없음 / 로딩 실패 / 컨텍스트 손실 / 사용자가 2D 선택 시 기존 2D 화면.
- 롤백: `git checkout v4-orbit` (행성 궤도 3D), `git checkout v3-2d` (3D 이전).

## 🗓️ 플래너로 보기 (planner.js)
- 메뉴 → "플래너로 보기" (2D는 타임캡슐 맨 위 버튼). 1년 12개월 × 31일을 한 장에.
- 하루 칸의 가로 색 선 = 그날 한 목표들 (옅은 선 = 계획한 루틴 요일). 세로 색 띠 = 기간(마스킹테이프), 🚩/★ = 마일스톤.
- 범례를 눌러 목표별로 켜고 끄기, 전체/분기 확대, 칸을 눌러 그날 바로 기록, 띠 끝 손잡이를 끌어 기간 수정, 포스터·배경화면 PNG 저장.
- 데이터: `S.plan` {theme, hide, dow, spans, ev}. 2027 공휴일(대체공휴일 포함)은 planner.js의 HOL.

## 사실적인 코너 (corner.js)
- 강아지: 한 덩어리로 이어진 스킨 메시 + 여러 겹의 털 셰이더 (tools/blender/dog_skin.py). 기존 포즈를 그대로 사용.
- 침대·책장: 나뭇결, 천, 그림자를 Cycles로 구운 모델 하나 (tools/blender/corner.py).
- 🎾 공: 누르면 날아가고 강아지가 물어 와요 (Rapier, 처음 던질 때만 내려받음).
- 💎 고화질: 메뉴에서 켜는 선택 기능 (N8AO + postprocessing). 느린 기기에서는 스스로 꺼져요.
- 모델 다시 만들기: `tools/blender/build_all.ps1` (Blender + Node.js).
