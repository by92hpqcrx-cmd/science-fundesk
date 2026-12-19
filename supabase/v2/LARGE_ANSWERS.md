# Large answer pilot

500 KiB x 100: 41 client acknowledgements, 70 rows observed, 90 s client timeout, SQL statement timeouts. Cumulative successful statement statistics cannot isolate the bottleneck.

Next design (not implemented): private answer bucket, server-issued scoped upload URL, immutable object path per participant/request, verify byte length and SHA-256 server-side before finalizing a small database record. Do not trust client metadata or expose service credentials. Preserve local IndexedDB until verified receipt. Reconcile orphan uploads and enforce session deadlines and quotas. Test real strokes, compressed and incompressible payloads, multiple devices and retry after lost acknowledgement. Status RPC in 06 is scoped to token and exact request; false is not proof of permanent failure. Never clear existing pilot records until reconciled.
