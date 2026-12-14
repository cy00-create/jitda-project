# Supabase 전환 시작

기존 데이터는 이전하지 않습니다. Supabase 연결 정보가 있는 미리보기와 배포는 Supabase 모드로 동작하고, 로컬 레거시 화면은 `?legacy=1`일 때만 사용합니다.

## 준비된 Supabase 기능

- Vite가 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`로 Supabase 클라이언트를 초기화합니다.
- 교사 이메일·비밀번호 가입과 로그인, 프로필 역할 확인을 Supabase Auth로 처리합니다.
- 새 교사 가입은 `pending` 상태로 만들어 승인 전에는 수업 데이터에 접근할 수 없습니다.
- 빈 대시보드, 수업·학급 생성, 학생 명단 관리, 연구팀 생성·팀원 배정·입장 코드 관리가 Supabase 테이블/RLS로 연결됩니다.
- 연구팀 입장 코드는 학생에게 보이는 연구팀 메타데이터와 분리된 `team_access` 테이블에 둡니다.
- 교사마다 Gemini·Upstage 키를 각각 암호화 저장하고, 현재 사용할 제공사를 수동으로 바꿉니다. Gemini 키를 미리 등록해 두어도 현재 Upstage 설정은 유지됩니다.
- 플랫폼 관리자는 이전 Edge Function secret의 Upstage 키를 승인된 자신의 Vault 저장소로 안전하게 가져올 수 있습니다. 키 원문은 브라우저로 반환하지 않습니다.
- 비밀 `service_role` 키는 브라우저 코드에서 참조하지 않습니다.

## 첫 관리자 설정

1. 최신 `schema.sql`을 Supabase SQL Editor에서 실행합니다.
2. 미리보기 주소에 `?cloud=1`을 붙여 열고, 교사 가입 메뉴에서 관리자 계정으로 사용할 이메일을 가입합니다.
3. Supabase가 확인 이메일을 보내면 먼저 이메일을 확인합니다.
4. `bootstrap-admin.sql`을 SQL Editor에서 실행해 확인된 `cy0459@ewhain.net` 계정에 플랫폼 관리자 권한과 교사 작업공간 접근 권한을 함께 설정합니다.
5. 같은 Supabase 이메일·비밀번호로 일반 화면의 교사 로그인에 들어가면 교사 작업공간이 열립니다. 왼쪽 `플랫폼 관리자` 메뉴로 승인 화면에 이동할 수 있습니다. 같은 이메일로 두 번째 Auth 계정을 가입하거나 기존 관리자 페이지가 만든 임시 비밀번호를 사용할 필요가 없습니다.

## 현재 전환 범위

### 학생 입장 함수 준비

1. Supabase `Authentication → Sign In / Providers`에서 `Anonymous Sign-Ins`를 켭니다. 학생은 이메일 없이 입장 코드와 이름으로 접속합니다.
2. 저장소 루트에서 `npm run deploy:supabase`를 실행하면 학생 입장·채팅 함수를 배포합니다. 설정된 `UPSTAGE_API_KEY`는 플랫폼 관리자가 개인 Vault로 기존 키를 가져올 때만 쓰입니다. Supabase CLI용 `sbp_` Personal Access Token과 Project Ref가 환경변수로 필요합니다. 토큰이 없으면 로컬에서 Supabase CLI로 로그인한 뒤 직접 배포할 수 있습니다. `verify_jwt = false`는 코드 확인 화면에 필요하며, 함수 내부에서는 학생 토큰과 팀 연결을 직접 검증합니다.
3. 플랫폼 관리자는 `/admin.html?cloud=1`에서 교사 가입을 승인합니다. 승인된 교사는 자신의 Supabase Auth 계정으로 교사 로그인 후 학급·명단·팀을 만들 수 있습니다. 관리자는 별도 플랫폼 운영 역할입니다.
4. 플랫폼 관리자 계정은 수업 설정의 `기존 Upstage 키 가져오기` 버튼으로 기존 공유 키를 자신의 암호화 Vault에 옮길 수 있습니다. 다른 교사는 자신의 제공사 키를 직접 입력합니다. API 키 저장은 해당 교사의 Vault Secret에 암호화 보관하며, 학생이나 브라우저에 키를 돌려주지 않습니다.

학생 질문·AI 응답, 첨부, Realtime 채팅은 `mentor-chat` Edge Function으로 처리합니다. API 키는 교사별로 Supabase Vault에 저장합니다. 성장 분석은 아직 이전 중이고, XLSX 출석부 미리보기는 클라우드 모드에서 지원하지 않습니다. 이 남은 기능의 이전과 전체 권한 테스트를 끝내기 전에는 공개 배포하지 마세요.
