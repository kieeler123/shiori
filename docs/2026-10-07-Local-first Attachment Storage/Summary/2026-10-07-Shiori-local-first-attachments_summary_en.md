# 2026-10-07 Shiori — Summary

## 1. Development Theme

Local-first Attachment Storage

Reduce dependence on Supabase Storage while safely
managing the complete attachment lifecycle.

## 2. Work Completed Today

### 01. Local-first Migration

- Changed new attachments to local disk storage.
- Retained Supabase for authentication, database operations,
  and metadata management.
- Preserved compatibility with existing cloud attachments.

### 02. File System Access API

- Allowed users to explicitly select a storage directory.
- Persisted FileSystemDirectoryHandle in IndexedDB.
- Separated handle persistence from access permission.

### 03. Relative Path Management

Store relative paths instead of absolute filesystem paths.

attachments/YYYY/MM/DD/<UUID>.<extension>

This avoids dependence on a particular drive or
operating system path.

### 04. Storage Abstraction

- Introduced storageType: "local" | "supabase".
- Interpreted legacy records without storageType as Supabase.
- Avoided unnecessary migration of existing cloud files.

### 05. Attachment Resolver

- Supabase files use Signed URLs.
- Local files use Blob URLs.
- UI components remain independent of physical storage.

### 06. Blob URL Lifecycle

- Generate Blob URLs with URL.createObjectURL().
- Release unused URLs with URL.revokeObjectURL().
- Avoid unnecessarily retaining browser resources.

### 07. Trash and Physical Deletion

- Preserve attachments during soft deletion.
- Keep files available for restoration.
- Reserve physical deletion for permanent log deletion.

### 08. Idempotent Deletion

- Treat NotFoundError as an already-completed deletion.
- Focus on the desired final state: the file is absent.
- Allow deletion operations to be retried safely.

### 09. Editor Transaction

- Track files created during the current editing session.
- Preserve referenced files after a successful save.
- Clean up newly created files removed before saving.
- Roll back only newly created files on cancellation.
- Preserve existing attachments.

### 10. IndexedDB Migration

- Upgraded shiori-local-storage from version 1 to 2.
- Preserved the existing handles object store.
- Added the pending-attachments object store.

### 11. Persistent Pending Journal

- Record newly created Local attachments.
- Clear records after successful commits, rollbacks,
  or completed deletions.
- Persistently track unresolved files.

### 12. Refresh and Browser Crash Protection

- Avoid relying exclusively on React state and useRef.
- Retrieve unresolved attachment records from IndexedDB.
- Enable Recovery during a later application session.

### 13. Crash Recovery

Compare Pending Records with shiori_items.attachments.

- Referenced: preserve file and clear Pending.
- Confirmed unreferenced: delete file and clear Pending.
- Verification failed: preserve file and Pending.

### 14. Trash Reference Checks

- Include logs with is_deleted = true.
- Do not classify restorable attachments as orphan files.

### 15. Grace Period

- Avoid immediately processing recently created records.
- Protect files that may still be actively edited.

### 16. Permission Management

- A persisted directory handle may still require permission.
- Separate queryPermission() from requestPermission().

### 17. Fail-safe Recovery

Preserve files and Pending Records when:

- Database verification fails.
- Local filesystem permission is unavailable.
- Physical deletion fails.

Uncertainty must never be interpreted as permission
to delete a file.

### 18. Automatic Recovery

- Do not run Recovery unconditionally from App.tsx.
- Run it after authentication inside RequireAuthOutlet.
- Use LocalAttachmentRecoveryRunner.
- Execute maintenance as a background operation.
- Do not block application rendering on Recovery failure.

### 19. Duplicate Execution Design

- Considered alternatives to relying solely on useRef.
- Designed service-level sharing of an in-flight Promise.
- Identified Promise deduplication as a future direction.
- This is a design record, not confirmed implementation.

## 3. Core Technologies

| Technology             | Responsibility                         |
| ---------------------- | -------------------------------------- |
| File System Access API | Local file operations                  |
| IndexedDB              | Persistent handles and Pending Records |
| Supabase               | Authentication, DB, legacy Storage     |
| Signed URL             | Cloud file access                      |
| Blob URL               | Local file presentation                |
| Transaction            | Commit and rollback                    |
| Recovery               | Unresolved file recovery               |
| Idempotency            | Safe retries                           |
| Grace Period           | Premature deletion protection          |
| Fail-safe              | Data preservation under uncertainty    |

## 4. Results

- Established coexistence between Local and Supabase.
- Separated attachment presentation from physical storage.
- Organized editor attachment lifecycle management.
- Introduced persistent Pending Records.
- Established Recovery for refreshes and browser crashes.
- Prioritized preservation when verification fails.

## 5. Future Verification

The following are additional verification and improvement
candidates, not confirmed completed work.

- Recovery conflicts across multiple browser tabs.
- Service-level Promise deduplication.
- Failure between file creation and journal persistence.
- Safety when changing the selected root directory.
- Races between reference verification and physical deletion.
- Recovery under different filesystem permission states.

## 6. One-line Summary

Local-first is not merely a storage location choice.
It is an architecture for safely managing a file
from creation to final deletion.
