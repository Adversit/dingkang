# Calendar entry writes

The calendar continues to belong to the authenticated owner's `hub-workspace-calendar` unified state. Its existing `month:YYYY-MM` values, schema version 1, generic PUT, state history, import and export remain compatible. No database migration is required.

## User flow and ownership

Opening a new record or plan allocates one stable entry ID for the draft. Dates use Shanghai calendar days. Save sends one operation to the server. The server reads the owner's state, finds the entry by ID across month buckets, applies the operation, and uses the existing compare-and-swap writer for all touched buckets in one revision. This also handles legacy duplicate IDs left by earlier rescheduling. Unrelated entries and unrelated storage keys retain their values. The browser holds only drafts and the last returned snapshot.

## Interface

- Read and reload through the existing `GET /api/hub/state/hub-workspace-calendar`.
- Submit `PATCH /api/hub/calendar` with JSON `{expectedRevision, operation}`. Session, same-origin writes and the optional account-change guard follow the hub rules.
- Upserts use `{type:"upsert-record"|"upsert-plan", input:{id,date,title,note,...}}`. Plans require a valid `status`. The previous optional `sourceDate` hint remains acceptable. Deletes use `{type:"delete-record"|"delete-plan",id,date}`.
- Success returns the current `{values,revision,updatedAt}` snapshot. A stale revision returns 409 plus the latest snapshot; the user can reload or reapply the same operation. Clean retries keep the same ID and original creation time. An already-applied operation at the expected revision may return the existing snapshot without writing a new history item.
- Missing/invalid draft title, day, ID, operation and revision fail with 400. Signed-out and disallowed-origin requests follow existing server responses. A server/network failure leaves the draft available. Account switches discard stale responses and drafts. A write racing another device uses the existing database CAS.
- Remove the hook's client-side entire-calendar write, local mutation replay, and target-month-only ID lookup. Preserve previous generic imports and native module APIs.

## Affected paths and acceptance

Calendar editor, `lib/hub/use-workspace-calendar.ts`, `lib/hub/workspace-calendar.ts`, calendar API route and command validation, `lib/hub/server.ts` storage contract, backup preview, existing D1/Postgres bindings, domain and route tests. Verify same-month and cross-month rescheduling, old duplicate recovery, retry after a lost response, deleting a moved entry, unrelated data preservation, validation, old snapshots, and concurrent edits. Verify signed-in UI quick-add, reload, reschedule and error recovery on disposable local data.

## Backup preview alignment

The server's existing explicit unified-state module list also drives the browser's import preview. The campus multiplayer entry has native state and cannot accept a hub JSON import. Preview should reject such an entry before requesting its cloud snapshot. Older unified entries, archived application preferences, hub preferences and the calendar remain importable. Move the same list from the server module into a browser-safe contract; keep the export surface and identical server permissions. Cover a full server-supported backup and an attempted campus preview.

Writing a calendar imported from backup preserves additional bucket metadata, unrelated rows in their original stored form and extension fields on moved entries. The PATCH endpoint returns 422 before writing if existing month data cannot be read losslessly or its explicit schema version is unsupported. The generic export remains available for recovery. Each unsaved edit retains the revision it started from, including across imports. Resolving or retrying another entry's operation leaves the active draft intact.
