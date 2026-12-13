# Shiori Permanent Deletion Development Notes — Essay

Safely delete trashed posts while preserving browser-local attachments shared by other posts.

Resolved PowerShell INVALID_TOKEN errors by using a Supabase user Access Token from the authenticated browser session.

Job status: WAITING_ATTACHMENTS. Four local attachments (three Markdown files and one PNG) passed reference-check API calls; all returned referenced: false. Zero completed attachments and no last error.

Verify referenced: true for a shared file; audit RLS and trashed-post visibility; address TOCTOU races; test browser file operations, result reporting, finalization, recovery, and integration.

No actual file or post deletion has been performed.

## Reference IDs

- Post ID: `0ef6ee09-9309-4ce8-bb8f-153141d5159b`
- Job ID: `c6632a29-af2a-45c9-a55c-78744ab1a2ce`

## Verification checkpoint

Authenticate → retrieve job → check references → stop before deletion.

| Check | Result |
|---|---|
| INVALID_TOKEN | Resolved |
| Job | `WAITING_ATTACHMENTS` |
| Markdown / PNG | 3 / 1 |
| Reference checks | 4 / 4 (`false`) |
| Completed | 0 / 4 |
| Actual deletion | Not executed |

## Technical study notes

Study additions below are proposals, not historical implementation or executed tests.

- **What does false mean?** It means no reference was found by that check, not that deletion is safe.
- **Why test true?** A shared fixture must demonstrate that the positive branch preserves the file.
- **What is RLS?** Row-level security restricts visible rows; an invisible reference can cause a false negative.
- **Why include trashed posts?** They may be restored and still need their attachments.
- **What is TOCTOU?** A new reference may appear between checking and deleting; a coordinated reservation or lock design is needed.
- **Why use a user access token?** It represents the authenticated user; never publish the token or substitute a service-role secret.
- **Does a successful HTTP call prove file deletion?** No. Reference lookup, physical deletion and result reporting are separate operations.
- **What if browser permission is denied?** Keep the operation incomplete and surface the error; do not report deletion success.
- **Why make retries idempotent?** A repeated request should not duplicate completion records or damage another file.
- **When should finalization be allowed?** Only after trusted completion evidence for every expected attachment and a fresh state check; this was not verified that day.

## Next session

Test shared fixtures without deletion, audit visibility, design race protection, then verify browser operations, reporting, finalization and recovery.
