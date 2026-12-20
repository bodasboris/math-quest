# Math Quest V3 — cloud development branch
V2 stays on main until the backend, access checks, and real cross-device test pass.
V3 uses Supabase Auth and PostgreSQL, with row-level security. No credentials, actual student records, or private keys are committed.

## Provisioning (owner only)
1. Create a dedicated Supabase project (choose a spending limit/free plan as appropriate; no paid resources without approval).
2. Execute schema.sql as project database administrator. Review the policies and verify unauthenticated access is denied.
3. In Auth settings disable public sign-ups. Create two users in Authentication / Users (email+password, or parent-controlled email alias for the student); do not commit credentials. Confirm email addresses via the owner-approved account creation flow.
4. Use the UUIDs from Authentication / Users to insert the parent and student rows. Example below uses placeholders, not actual IDs:
```sql
insert into public.mq_profiles (id,nickname,role) values
 ('PARENT-USER-UUID','Parent','parent'),
 ('STUDENT-USER-UUID','Student','student');
insert into public.mq_parent_links(parent_id,student_id) values ('PARENT-USER-UUID','STUDENT-USER-UUID');
```
5. Populate cloud-config.js with the project URL and **publishable** key only. Never use a secret or service_role key. Set site URL in Auth to the existing GitHub Pages URL.
6. Before merging, test student A and a second test student B, linked/unlinked parent accounts, unauthenticated access, direct API mutation attempts on other profiles, role/membership writes, and persistence from a second device. Delete disposable test identities via authorized admin after testing.
7. Keep the production game unchanged until real data writes, authorized reads, and denied cross-account access have been verified.

## What gets collected
- Explicit login vs signed-in page/app resume, server opening/last-seen times, device category (computer vs phone/tablet), approximate active time.
- Full and targeted attempts, elapsed response time, hint use, exact question/answers, completed vs ended early.
- Parent dashboard: login/activity history, scores, practice exam pass/fail (80% internal goal, not placement readiness), skill trends, prioritized practice plan, CSV export.
- Time is approximate, not an audit-grade clock; the client sends capped foreground heartbeat estimates with a 60-second idle window. Background or abruptly closed sessions may lose their last interval. Device overlap may double-count time.
- Questions and scoring are client-side, not tamper-proof. V3 is for personal practice, not high-stakes testing.
- V2 local history cannot reliably be attributed to a specific account, so V3 does not migrate it into a student's cloud record.
- Browser-local pending writes are kept under the authenticated user's ID for retries and removed as they sync. No third-party analytics, no device fingerprinting. Do not store student names, birthdays, school identifiers, or passwords in code.
