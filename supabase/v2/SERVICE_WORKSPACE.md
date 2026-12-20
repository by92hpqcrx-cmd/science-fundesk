# V2 teaching tools integration
V2 project only: hqkbakpsdxwkelzgorcy. Do not run on V1.
- Install 21_service_workspace.sql once. This migration has already been applied to the designated V2 project. RLS and no table grants; owner-only private implementations and public invoker adapters.
- Source snapshots imported privately: 28 V1 contact entries, 10 pre-existing V2 contact entries; 8 V1 teaching resource links, one quicklink ordering record and one image metadata record; 3 science classes and 7 science sessions. All three source payloads were compared for exact JSON equality after insertion.
- No source share/reply tokens, V1 login keys, student login credentials, or actual imported payloads in this repository. Image binary not migrated.
- Contacts and materials use an independent revision-checked editing overlay. Original V1/V2 snapshots remain unchanged. Contact collisions use V2 edits, previous V2, then legacy; source entries remain visible. No V1 writes.
- Classroom pet, student science king results, digital/writing/Kahoot assessment and schedule records are queried from the existing V2 workspace only. History views do not implement original live pet economy, student/parent notebook shares, live science game, or advanced assessment workflow.
- Smoke script uses synthetic edits inside a rollback transaction and checks CAS, owner authorization, direct access denial, and read-only science history. Node tests cover overlay and safe hyperlink rules.
- No V1 paths modified. Deployment requires merge to main; actual teacher browser sign-in still needs verification.
