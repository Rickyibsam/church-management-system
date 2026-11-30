# Supabase project

Project ref: `qgpvtvepneoixuropdlp`.

The live project has 128 recorded migrations. The repository now contains 128 SQL migration files with exact version/name matches to the Supabase migration ledger. Eleven previously missing SQL sources were reconstructed from the live schema and function definitions. A clean-environment migration run and schema comparison remain part of final acceptance; do not apply migrations to production without reviewing the current ledger first.

Private Storage buckets include `church-private-documents`, `support-attachments` and `platform-backups`. Never make identity-document or backup buckets public, and never upload real identity documents or service-role keys into GitHub.

Church registration requires one official church email. Staff accounts are created through `create-church-user` using Church ID + username + password; individual staff email addresses and SMTP are not required. The legacy `invite-church-member` email endpoint is disabled.

The scheduled backup worker is deployed. On a clean Supabase project, configure the five-minute `platform-backup-worker` pg_cron HTTP job with that project's URL and publishable key after deploying the Edge Function. Never place the service-role key in a cron command or frontend build variable.

Apply migrations only after reviewing the target project and current migration history.
