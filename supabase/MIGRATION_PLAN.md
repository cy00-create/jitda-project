# Supabase migration checklist

## Current state

- The existing browser app still depends on the Node `/api` server. Supabase credentials alone do not replace these routes.
- The legacy store contains 22 account records (including 19 roster/student records), 4 projects, 21 teams, 52 messages, 7 attachments, 157 activity rows, and 19 growth drafts.
- Student roster accounts generally have no email address. They must remain roster records and must not be fabricated as email/password Auth users.
- Existing password hashes are not portable to Supabase Auth. Never migrate the hashes or salts.
- The service-role key is for one-off migration/server-only functions only. It must never use a `VITE_` name or be added to client code or Vercel frontend variables.

## Order of work

1. Run the latest `schema.sql`. It is designed to be rerun and includes student roster rows, short-lived room sessions, and a combined teacher/admin profile for the supplied project owner.
2. Create the supplied teacher Auth account in Supabase Authentication. The migration preflight confirms this account exists before writing any records.
3. Dry-run and then run the idempotent `npm run migrate:supabase -- --teacher-email=... [--apply]`; it maps legacy IDs, keeps student identities as roster rows, puts files in private Storage, and excludes password hashes/salts.
4. Confirm row counts and file counts in Supabase before switching any application traffic.
5. Move code-based student entry, AI calls, roster management, and other privileged actions into server-side Edge Functions. Students without email need a verified anonymous session bound to one team/member.
6. Replace browser `/api` calls with Supabase Auth/queries/functions while preserving the existing UI and RLS boundaries.
7. Add a Vite production build for Vercel. Set only the Supabase project URL and publishable key as frontend build variables; keep the service-role and Upstage keys in server-side secrets.
8. Test teacher/student access separation, room-code rotation, file privacy, record-preserving deletes, password recovery, and realtime conversations before deployment.

## Do not switch over yet

The SQL schema is only the database foundation. Do not deploy the current app as a static Vercel site yet: its `/api` server routes, login sessions, file handling, and AI calls have not been moved.
