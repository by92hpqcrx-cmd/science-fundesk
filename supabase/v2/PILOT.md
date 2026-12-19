# Pilot runbook (not production)
1. Restore verified database and Storage backup into a separate project. Run 00–03 and require zero mismatches.
2. Run 04 and 05. Review all existing storage.objects policies for broad access before uploading. No student RPC grant yet.
3. Run upload-assets.mjs with staging-only credentials in environment variables. Never put service keys in browser or GitHub. Source images remain intact; mixed-question images are not extracted yet.
4. Provision synthetic sessions and individual tokens as admin. Test cross-session denial, expired/closed session, exact retry after close, conflicting retry, concurrent same-student requests and 30/60/100 distinct students. Only then grant pilot RPC execution. No real student data in load tests.
5. Client adapter is standalone, not wired into existing UI. Pending answers are sensitive local data; use managed devices, clear after confirmed receipt, and provide recovery/export before real deployment.
6. No cutover or deletion. Rollback is simply stop pilot; V1 remains authoritative. Future live results require explicit reconciliation before rollback.
