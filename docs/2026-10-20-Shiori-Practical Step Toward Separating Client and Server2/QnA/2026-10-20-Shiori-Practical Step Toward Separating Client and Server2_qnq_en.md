# Shiori Permanent Deletion Development Notes — Q&A

### Q1. Objective?

<details><summary>Answer</summary>

Safely delete trashed posts while preserving browser-local attachments shared by other posts.

</details>

### Q2. Authentication and retrieval?

<details><summary>Answer</summary>

Resolved PowerShell INVALID_TOKEN errors by using a Supabase user Access Token from the authenticated browser session.

</details>

### Q3. Verified results?

<details><summary>Answer</summary>

Job status: WAITING_ATTACHMENTS. Four local attachments (three Markdown files and one PNG) passed reference-check API calls; all returned referenced: false. Zero completed attachments and no last error.

</details>

### Q4. Remaining tasks?

<details><summary>Answer</summary>

Verify referenced: true for a shared file; audit RLS and trashed-post visibility; address TOCTOU races; test browser file operations, result reporting, finalization, recovery, and integration.

</details>

### Q5. Was deletion completed?

<details><summary>Answer</summary>

No actual file or post deletion has been performed.

</details>

## IDs

- Post ID: `0ef6ee09-9309-4ce8-bb8f-153141d5159b`
- Job ID: `c6632a29-af2a-45c9-a55c-78744ab1a2ce`

## Additional study questions

Study additions below are proposals, not historical implementation or executed tests.

### Q06. What does false mean?

<details><summary>Answer</summary>

It means no reference was found by that check, not that deletion is safe.

</details>

### Q07. Why test true?

<details><summary>Answer</summary>

A shared fixture must demonstrate that the positive branch preserves the file.

</details>

### Q08. What is RLS?

<details><summary>Answer</summary>

Row-level security restricts visible rows; an invisible reference can cause a false negative.

</details>

### Q09. Why include trashed posts?

<details><summary>Answer</summary>

They may be restored and still need their attachments.

</details>

### Q10. What is TOCTOU?

<details><summary>Answer</summary>

A new reference may appear between checking and deleting; a coordinated reservation or lock design is needed.

</details>

### Q11. Why use a user access token?

<details><summary>Answer</summary>

It represents the authenticated user; never publish the token or substitute a service-role secret.

</details>

### Q12. Does a successful HTTP call prove file deletion?

<details><summary>Answer</summary>

No. Reference lookup, physical deletion and result reporting are separate operations.

</details>

### Q13. What if browser permission is denied?

<details><summary>Answer</summary>

Keep the operation incomplete and surface the error; do not report deletion success.

</details>

### Q14. Why make retries idempotent?

<details><summary>Answer</summary>

A repeated request should not duplicate completion records or damage another file.

</details>

### Q15. When should finalization be allowed?

<details><summary>Answer</summary>

Only after trusted completion evidence for every expected attachment and a fresh state check; this was not verified that day.

</details>
