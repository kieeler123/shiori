# Shiori Permanent Deletion Development Notes — Essay

Safely delete trashed posts while preserving browser-local attachments shared by other posts.

Resolved PowerShell INVALID_TOKEN errors by using a Supabase user Access Token from the authenticated browser session.

Job status: WAITING_ATTACHMENTS. Four local attachments (three Markdown files and one PNG) passed reference-check API calls; all returned referenced: false. Zero completed attachments and no last error.

Verify referenced: true for a shared file; audit RLS and trashed-post visibility; address TOCTOU races; test browser file operations, result reporting, finalization, recovery, and integration.

No actual file or post deletion has been performed.

## Reference IDs

- Post ID: `0ef6ee09-9309-4ce8-bb8f-153141d5159b`
- Job ID: `c6632a29-af2a-45c9-a55c-78744ab1a2ce`
