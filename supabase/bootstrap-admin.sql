-- Run only after signing up with this email through the Supabase-backed app.
-- This is a fresh account setup; it does not import any previous data.
update public.profiles as profile
set role = 'admin',
    email = lower(auth_user.email),
    is_admin = true,
    teacher_access = true,
    approval_status = 'approved',
    updated_at = now()
from auth.users as auth_user
where profile.id = auth_user.id
  and lower(auth_user.email) = 'cy0459@ewhain.net'
  and auth_user.email_confirmed_at is not null;

-- Show a safe diagnosis without exposing passwords or tokens.
with auth_account as (
  select id, email_confirmed_at
  from auth.users
  where lower(email) = 'cy0459@ewhain.net'
), profile_status as (
  select p.role, p.is_admin, p.teacher_access, p.approval_status
  from public.profiles p
  join auth_account a on a.id = p.id
)
select
  exists(select 1 from auth_account) as supabase_auth_account_exists,
  coalesce((select email_confirmed_at is not null from auth_account), false) as email_confirmed,
  exists(select 1 from profile_status) as profile_exists,
  coalesce((select is_admin and role = 'admin' and approval_status = 'approved' and teacher_access from profile_status), false) as ready_admin_account,
  case
    when not exists(select 1 from auth_account) then 'Supabase Authentication > Users에서 이메일 계정을 먼저 만들어 주세요.'
    when not coalesce((select email_confirmed_at is not null from auth_account), false) then 'Supabase Authentication에서 이메일을 확인(Confirm)해 주세요.'
    when not exists(select 1 from profile_status) then 'schema.sql을 다시 실행해 프로필 자동 생성 트리거를 적용해 주세요.'
    when coalesce((select is_admin and role = 'admin' and approval_status = 'approved' and teacher_access from profile_status), false) then '플랫폼 관리자와 교사 작업공간 접근이 모두 설정됐습니다.'
    else 'bootstrap-admin.sql을 다시 실행해 주세요.'
  end as next_step;
