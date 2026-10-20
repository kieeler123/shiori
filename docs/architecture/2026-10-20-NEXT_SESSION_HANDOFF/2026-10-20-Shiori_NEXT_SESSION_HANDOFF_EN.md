# Shiori Permanent Deletion — Next Development Session Handoff

> Record date: 2026-10-21  
> Project: `H:\shiori`  
> Tech stack: React / Vite / TypeScript, Fastify, Supabase

## 1. Development Goal

Safely permanently delete trashed posts while preserving browser-local attachments referenced by other posts. Keep attachment processing separate from final post deletion and manage failures and retries.

## 2. Verified Results So Far

| Item | Verified result |
| --- | --- |
| Supabase user Access Token authentication | Successful |
| `GET /api/logs/:id/permanent/status` | Successful |
| Deletion job status | `WAITING_ATTACHMENTS` |
| Local attachments | 4 (3 Markdown, 1 PNG) |
| `POST /api/logs/:id/attachments/reference-check` | All 4 requests succeeded |
| Reference-check results | All 4 returned `referenced: false` |
| Completed attachments | 0 |
| Last error | `null` |
| Actual file deletion / final deletion | Not performed |

**Interpretation:** No matching local file path was found in other posts visible to the current query. Preservation of a genuinely shared file remains **untested**.

### Test Identifiers

```text
logId: 0ef6ee09-9309-4ce8-bb8f-153141d5159b
jobId: c6632a29-af2a-45c9-a55c-78744ab1a2ce
status: WAITING_ATTACHMENTS (at last check)
```

Attachments:

| attachmentId | path |
| --- | --- |
| `9c539df7-f82d-4e38-9da4-524bdee1e878` | `attachments/2026/10/07/9c539df7-f82d-4e38-9da4-524bdee1e878.md` |
| `5efa4c65-ad11-4f05-8b44-db11b1381f46` | `attachments/2026/10/07/5efa4c65-ad11-4f05-8b44-db11b1381f46.md` |
| `72481fa7-837c-4a7d-94f1-0c8ab0d04140` | `attachments/2026/10/07/72481fa7-837c-4a7d-94f1-0c8ab0d04140.md` |
| `cf60d069-cee1-4902-8890-a9c6ccafff45` | `attachments/2026/10/07/cf60d069-cee1-4902-8890-a9c6ccafff45.png` |

## 3. Relevant Backend Code

Work has focused on these files under `apps/api/src/modules/shiori/`:

- `routes.ts`: API routing and `requireAuth` middleware
- `controller.ts`: Request validation and response handling
- `service.ts`: Deletion job ownership, status, and attachment snapshot validation
- `repository.ts`: Supabase RPC calls and reference lookup by local file path in other posts

Related endpoints:

```text
POST /api/logs/:id/permanent/prepare
GET  /api/logs/:id/permanent/status
POST /api/logs/:id/attachments/reference-check
POST /api/log-deletion-jobs/:jobId/attachments/result
POST /api/log-deletion-jobs/:jobId/finalize
```

The legacy direct permanent-deletion endpoint was configured to be disabled (HTTP 410).

**Note:** A successful full TypeScript build and complete frontend integration have not been confirmed by recent test output.

## 4. Top Priorities for the Next Session

### A. Shared-File Preservation Test

- [ ] Create two test posts isolated from real user files
- [ ] Prepare test data so both posts reference the same `local` file path
- [ ] Put only one post in the trash / deletion job
- [ ] Verify that the reference-check API returns `referenced: true`
- [ ] Verify that the reference is also found when the other post is in the trash
- [ ] Record the results **without deleting any files**

### B. RLS and Reference Visibility

- [ ] Inspect the RLS policies on `shiori_items`
- [ ] Confirm authenticated Repository queries include both active and trashed posts
- [ ] Eliminate false negatives caused by posts hidden from the query
- [ ] Verify user ownership boundaries, path comparison, and storage-type conditions

### C. Subsequent Integration Testing

- [ ] Design mitigation for TOCTOU race conditions between reference checking and file deletion
- [ ] Test browser File System Access API handling of permission denial and missing files
- [ ] Verify `DELETED` / `PRESERVED` result reporting
- [ ] Test finalization, duplicate calls, and retries
- [ ] Test frontend integration and the TypeScript build

## 5. PowerShell Commands to Resume

First, ensure the Shiori backend is running. Set the `$baseUrl` port to match the **actual server configuration**.

```powershell
cd H:\shiori
$baseUrl = "http://localhost:3000/api"  # Example; confirm the actual port
$logId = "0ef6ee09-9309-4ce8-bb8f-153141d5159b"
$accessToken = (Read-Host "Supabase user access_token").Trim()
$headers = @{
  Authorization = "Bearer $accessToken"
  "Content-Type" = "application/json"
}

# Read-only: recheck the current job status
$status = Invoke-RestMethod -Method Get `
  -Uri "$baseUrl/logs/$logId/permanent/status" `
  -Headers $headers
$status | ConvertTo-Json -Depth 10
```

**Token safety:** Use only the user's `access_token`, not the `anon key`, `service_role key`, or `refresh_token`. Never share token values in chat, Git, or logs.

Attachment reference check (does not delete files):

```powershell
foreach ($attachment in $status.attachments) {
  $body = @{
    attachmentId = $attachment.id
    path = $attachment.path
  } | ConvertTo-Json

  try {
    $result = Invoke-RestMethod -Method Post `
      -Uri "$baseUrl/logs/$logId/attachments/reference-check" `
      -Headers $headers -Body $body

    [PSCustomObject]@{
      File = $attachment.name
      Referenced = $result.referenced
      Result = "SUCCESS"
    }
  } catch {
    [PSCustomObject]@{
      File = $attachment.name
      Referenced = $null
      Result = "ERROR: $($_.Exception.Message)"
    }
  }
}
```

## 6. Safety Rules and Cautions

- Do not delete real local files before verification is complete
- Do not use real user files in shared-reference tests
- Hold off on calling `attachments/result` and `finalize` until validation is complete
- Do not treat `referenced: false` as sufficient proof that deletion is safe
- Consider TOCTOU races in which a new reference appears after the check
- Requery the job status instead of assuming the previous `WAITING_ATTACHMENTS` status is still current

## 7. Prompt to Start the Next Conversation

> I want to resume development of Shiori's permanent-deletion feature. Supabase authentication and deletion job status retrieval succeeded. All four local attachment reference-check requests succeeded and returned `referenced: false`. No actual deletion has been performed. Next, I want to **verify that `referenced: true` is returned when two separate test posts reference the same local file**. Please guide me through the PowerShell commands and acceptance criteria one step at a time, without deleting any files.

---

**Tip:** Save this document in the project's `docs/` directory for session handoff and test history.
