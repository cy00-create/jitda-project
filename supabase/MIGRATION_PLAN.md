# Supabase migration checklist

## Current state

- The existing browser app still depends on the Node `/api` server. Supabase credentials alone do not replace these routes.
- The legacy store contains 22 account records (including 19 roster/student records), 4 projects, 21 teams, 52 messages, 7 attachments, 157 activity rows, and 19 growth drafts.
- Student roster accounts generally have no email address. They must remain roster records and must not be fabricated as email/password Auth users.
- Existing password hashes are not portable to Supabase Auth. Never migrate the hashes or salts.
- The service-role key is for one-off migration/server-only functions only. It must never use a `VITE_` name or be added to client code or Vercel frontend variables.

## Order of work

1. Re-run `schema.sql` after applying the initial schema. It is designed to be rerun and now includes student roster rows and short-lived room sessions for the existing code-plus-name student entry flow.
2. Implement and dry-run an idempotent migration from `data/store.json`; map legacy IDs, create Auth identities only where a real email exists, place student uploads/materials in the private Storage bucket, and exclude password hashes/salts.
3. Confirm row counts and file counts in Supabase before switching any application traffic.
4. Move code-based student entry, AI calls, roster management, and other privileged actions into server-side Edge Functions. Students without email need a verified anonymous session bound to one team/member.
5. Replace browser `/api` calls with Supabase Auth/queries/functions while preserving the existing UI and RLS boundaries.
6. Add a Vite production build for Vercel. Set only the Supabase project URL and publishable key as frontend build variables; keep the service-role and Upstage keys in server-side secrets.
7. Test teacher/student access separation, room-code rotation, file privacy, record-preserving deletes, password recovery, and realtime conversations before deployment.

## Do not switch over yet

The SQL schema is only the database foundation. Do not deploy the current app as a static Vercel site yet: its `/api` server routes, login sessions, file handling, and AI calls have not been moved.
