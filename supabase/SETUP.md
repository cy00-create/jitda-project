# Supabase 전환 시작

기존 데이터는 이전하지 않습니다. 기존 `/api` 서버와 시연 데이터는 로컬 미리보기 호환용으로만 남겨 둡니다.

## 준비된 Supabase 기능

- Vite가 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`로 Supabase 클라이언트를 초기화합니다.
- 교사 이메일·비밀번호 가입과 로그인, 프로필 역할 확인을 Supabase Auth로 처리합니다.
- 새 교사 가입은 `pending` 상태로 만들어 승인 전에는 수업 데이터에 접근할 수 없습니다.
- 빈 대시보드 데이터와 수업 생성은 Supabase 테이블/RLS로 연결합니다.
- 비밀 `service_role` 키는 브라우저 코드에서 참조하지 않습니다.

## 첫 관리자 설정

1. 최신 `schema.sql`을 Supabase SQL Editor에서 실행합니다.
2. 미리보기 주소에 `?cloud=1`을 붙여 열고, 교사 가입 메뉴에서 관리자 계정으로 사용할 이메일을 가입합니다.
3. Supabase가 확인 이메일을 보내면 먼저 이메일을 확인합니다.
4. `bootstrap-admin.sql`을 SQL Editor에서 실행해 확인된 `cy0459@ewhain.net` 계정을 첫 관리자 겸 교사로 승인합니다.
5. 미리보기 `?cloud=1` 화면에서 로그인합니다.

## 현재 전환 범위

학생 로그인, 학생 명단·팀 편성·입장 코드, 대화·첨부, 성장 분석, AI 호출은 아직 Supabase로 옮기는 중입니다. Vercel용 정적 빌드 설정은 추가했지만, 이 기능들을 Edge Functions/Storage로 연결하고 권한 테스트를 끝내기 전에는 공개 배포하지 마세요.
