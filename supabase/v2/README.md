# FunDesk V2 phase 1 — staging only
Do not run on production. No application cutover. Existing V1 is authoritative.
Use a separate Supabase project restored from a verified backup (database and Storage). Do not commit exports or credentials.
Run 00_preflight.sql, then 01_schema.sql, 02_backfill.sql, 03_verify.sql. Verification must return zero mismatches. Repeat backfill only against a frozen snapshot; changed source records intentionally fail verification rather than overwrite. No student access or live writes are enabled yet.
Design: per-owner image deduplication, immutable legacy paper snapshot excluding answers and main image, independent answer object entries, ordinal mapping to preserve duplicate IDs and ordering. Mixed question images remain in the paper JSON for lossless import; later Storage migration must extract them too. Main image stored as text temporarily, preserving exact data URL. Private Storage upload and readback verification are next milestones.
Rollback before cutover: simply continue V1; no source rows are changed. Do not drop V2 tables until backup and review. After future cutover, reverse synchronization is required.
Tests required: exact reconstruction, duplicate IDs, empty answers, tenant isolation, anonymous denial, 30/60/100 simultaneous submissions, retry and restore. No tests against a live database have been run.
