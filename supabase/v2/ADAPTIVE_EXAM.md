# FD2 V2 — AI 智慧適性速測（獨立測試站）
## Deployment order (staging only)
1. Confirm the selected Supabase project is the independent FD2 staging project. Do not execute the migration on V1/production. The migration assumes the FD2 owner archive from 15/17 has been installed.
2. Run `18_adaptive_exam.sql` once. It creates two private adaptive exam tables and narrowly scoped RPCs. It does not modify V1, historical archives, or other submission tables.
3. In the staging SQL editor, run `18_adaptive_exam_smoke.sql`. It creates synthetic test records and rolls back. Verify the notice and manually test 2 devices in the V2 UI, retry after disconnect, refresh and stop collection. Do not enter real student names or use scores for official grades until staging checks are complete.
4. Deploy only the `v2/` frontend files to the V2 test entry, then sign in as the existing authorized pilot teacher.
5. Select units or import a JSON bank, select count, start tier and weights, create test-seat invitation cards. Invite tokens are displayed once, hashed at rest, and carried in a URL fragment; students cannot see other seats or full question banks through this RPC. Print the invitation cards privately; do not share them publicly.
6. Student: scan own QR, answer each question once, no backtracking. A retry resends the same index; the database serializes each participant's changes and returns the existing state. Final submission is stored when the last question is accepted. Teacher can refresh results and export CSV.
7. If a tier runs out, prefer the nearest eligible unasked tier, lower on equal distance. Grade = weighted raw points / (question count × highest weight) × 100. This is a rule-based formative measure, not a calibrated psychometric CAT model. The public practice bank is useful for pilots only; use a private question JSON bank for formal assessments.
8. No migration has been run or live multi-device test completed by this code change. V2 remains a staging system; its adaptive scores are independent, not merged into V1 historical data.

Question JSON format: `[{ "id": "unique-1", "unit":"01-01", "topic":"動物", "difficulty":"難", "question":"題幹", "options":["A","B","C","D"], "answer":0 }]`; answer is zero-based. Include all three tiers (易／中／難) and unique questions.

Local unit test: `node --test v2/adaptive.test.mjs`. SQL smoke must pass separately against the staging database. No service-role keys or real student credentials are committed.
