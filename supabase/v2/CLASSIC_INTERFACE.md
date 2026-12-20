# V2 classic interface, compatibility stage
This is the owner's original FunDesk interface copied from main at 2fef6f98b5cbafbba568d894c5a70a7ab84b305b into v2/classic/. It is an additive preview, not a replacement of the current V2 homepage or V1.
- Teacher class state reads and writes the already active fd2_workspace_rows through the new owner-only classic RPCs, using revision checks and preserving unrecognized top-level fields.
- Previous legacy-compatible V2 fundesk_teacher_data rows are not overwritten; 8 class payloads differ and require explicit reconciliation before student-facing legacy RPCs can be connected.
- V1 and V2 browser storage prefixes are separate. V2-only CSP and explicit fetch allowlist reject V1 traffic. Original asset blobs are reused without changes.
- Legacy student sharing, legacy science game, QR teacher login, image library and live writing transport remain disabled pending independent V2 port. AI adaptive exam and service workspace continue through existing V2 pages. Teacher-only classic assessment editor/history and classroom pet interactions operate on workspace data. No claim of complete feature parity.
- Migration 22 was installed only on V2; synthetic rollback tests confirmed owner guard, CAS and unknown-field preservation. Browser teacher login still needs verification.
