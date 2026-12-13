# Q&A — 2026-10-09

### Q01. What was today's objective?

<details>
<summary>Show answer</summary>

**A.** Incrementally move article CRUD from React/Supabase to Fastify
APIs without disrupting the existing UI and data.

**Tip:** Preserve working behavior while migrating one endpoint at a
time.

</details>

### Q02. Which CRUD operations were verified?

<details>
<summary>Show answer</summary>

**A.** Create (`POST /api/logs`, 201), list (`GET /api/logs`, 200),
update (`PATCH /api/logs/:id`, 200), and move to trash
(`DELETE /api/logs/:id`, 204). A detail-read endpoint was also
implemented.

**Tip:** Verify both the HTTP response and the visible/recorded result.

</details>

### Q03. How does trash work?

<details>
<summary>Show answer</summary>

**A.** Ordinary deletion is a soft delete. The trash listing endpoint
returned 200, and permanent deletion returned 204 for an entry without
attachments.

**Tip:** Treat moving to trash and permanent deletion as distinct
operations.

</details>

### Q04. When are local attachments deleted?

<details>
<summary>Show answer</summary>

**A.** In the observed test, the file stayed on disk when the entry
moved to trash and disappeared when the entry was permanently deleted
from trash.

**Tip:** Keep attachments intact for as long as the entry can be
restored.

</details>

### Q05. Where are local attachments stored?

<details>
<summary>Show answer</summary>

**A.** In a user-selected folder accessed through the browser File
System Access API, under paths like `attachments/YYYY/MM/DD/UUID.ext`.
Deletion uses `removeEntry()`.

**Tip:** Browser folder access does not automatically grant Fastify
access to that folder.

</details>

### Q06. Can Shiori prevent deletion through Windows Explorer?

<details>
<summary>Show answer</summary>

**A.** Not reliably with the current architecture. Missing-file checks,
relinking, and versioned backups are more practical. Server-owned
storage and OS permissions are longer-term options.

**Tip:** Design both prevention and recovery mechanisms.

</details>

### Q07. What caused the TypeScript error?

<details>
<summary>Show answer</summary>

**A.** `validateContentBlocks()` expected `ReferenceItem[]`, but some
update inputs were typed `unknown[]`. Zod validation of reference
objects and their `id` fields was considered.

**Tip:** Validate external input rather than relying on unchecked type
assertions.

</details>

### Q08. Are client and server fully separated now?

<details>
<summary>Show answer</summary>

**A.** No. Some frontend features still call Supabase directly, and
Fastify currently uses Supabase PostgreSQL.

**Tip:** Aim for a frontend that knows API contracts, not database
internals.

</details>

### Q09. Is local PostgreSQL the primary datastore?

<details>
<summary>Show answer</summary>

**A.** Not yet. Local attachment storage exists, but the main database
has not been migrated to Windows PostgreSQL.

**Tip:** Prepare backups, permissions, and integrity checks before
migration.

</details>

### Q10. What comes next?

<details>
<summary>Show answer</summary>

**A.** Save a Git checkpoint, remove remaining direct database calls,
strengthen attachment deletion and recovery, and then prepare local
PostgreSQL migration.

**Tip:** Migrate, test, and stabilize one feature at a time.

</details>

### Q11. How do 201 and 204 differ?

<details>
<summary>Show answer</summary>

201 indicates creation; 204 has no response body. Do not parse it as JSON.

</details>

### Q12. Why might a saved entry be absent from the list?

<details>
<summary>Show answer</summary>

View filters may exclude it. Check persistence and visibility separately.

</details>

### Q13. What is partial failure?

<details>
<summary>Show answer</summary>

File deletion may succeed while database deletion fails. Retryable state management is needed.

</details>

### Q14. What about shared files?

<details>
<summary>Show answer</summary>

Check other references and avoid deletion if verification fails. Race protection is also needed.

</details>

### Q15. What remains for production?

<details>
<summary>Show answer</summary>

Fastify deployment, API configuration, and restoring or migrating the non-local dbCreate() branch.

</details>

