-- Run only after signing up with this email through the Supabase-backed app.
-- This is a fresh account setup; it does not import any previous data.
update public.profiles as profile
set role = 'teacher',
    is_admin = true,
    approval_status = 'approved',
    updated_at = now()
from auth.users as auth_user
where profile.id = auth_user.id
  and lower(auth_user.email) = 'cy0459@ewhain.net'
  and auth_user.email_confirmed_at is not null;

-- Confirm exactly one account is ready. This returns the row count, not secrets.
select count(*) as ready_admin_accounts
from public.profiles
where is_admin = true
  and role = 'teacher'
  and approval_status = 'approved';
