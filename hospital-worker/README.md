# Hospital community API

이 Worker는 hospital 폴더의 정적 사이트를 위한 공유 데이터 API입니다. 기존 newyear-worker와 분리되어 있어 새해 카운트다운 Worker를 수정하지 않습니다.

## 포함 기능

- Durable Object SQLite에 사용자, 개인실 17개, 공지, 게시글, 점수를 저장
- 계정 가입/로그인, 비밀번호 PBKDF2-SHA-256 해시 저장
- 서버에서 서명한 만료형 Bearer 세션
- 방 선점은 서버의 조건부 갱신으로 처리하여 중복 소유를 방지
- 방 소유자만 가구 배치와 방문 설정 변경
- 관리자만 공지 등록/삭제, 방 초기화/양도, 게시글 삭제
- CORS는 https://ggil123.github.io 에서 오는 요청만 허용

## Cloudflare 배포

1. Cloudflare 대시보드에서 Workers & Pages → Create application → Connect to Git을 선택합니다.
2. 저장소 GGIL123/GGIL123.github.io를 선택합니다.
3. Root directory를 hospital-worker로 지정합니다.
4. Build command와 Build output directory는 비워 둡니다. Wrangler 설정은 wrangler.jsonc입니다.
5. 배포한 Worker의 Settings → Variables and Secrets에서 아래 두 항목을 Secret으로 추가합니다.
   - ADMIN_KEY: 관리자 로그인에 사용할 비밀번호. 공개하지 마세요.
   - SESSION_SECRET: 세션 서명용 무작위 비밀값. ADMIN_KEY와 다른 값으로 설정합니다.
6. Secret 저장 후 Worker를 다시 배포합니다.

기본 Worker 주소는 다음과 같습니다.

https://ggil123-hospital.bubbledotdev.workers.dev

Cloudflare 계정의 workers.dev 하위 도메인이 다르면 실제 주소를 확인한 뒤 hospital/index.html의 API_BASE 값을 바꿔야 합니다.

## 주의

- 관리자 키와 세션 비밀값을 HTML/JavaScript에 입력하거나 공개 저장소에 커밋하지 마세요.
- 미리보기 상태는 각 브라우저 localStorage에만 저장됩니다. 모든 사용자의 방/공지/게시판을 공유하려면 Worker를 배포해야 합니다.
- 기본 날씨 위치는 인천이며 Open-Meteo 공개 API를 사용합니다.
