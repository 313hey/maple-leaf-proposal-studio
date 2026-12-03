# Separate security audit items

## Anonymous access to shared business data — high priority

Repository `supabase/schema.sql` grants `anon`/`authenticated` SELECT, INSERT, UPDATE and DELETE on projects, attractions and class templates, with `using (true)` and `with check (true)` policies. If production uses these policies, anyone with the public site configuration can read, modify or delete shared records.

Production policies have not been queried or changed. This is independent of PR #8's performance review. A separate owner-approved audit should verify deployed policies and define team authentication, authorized roles and recovery requirements before implementing any RLS changes. No policy migration is part of PR #8.
