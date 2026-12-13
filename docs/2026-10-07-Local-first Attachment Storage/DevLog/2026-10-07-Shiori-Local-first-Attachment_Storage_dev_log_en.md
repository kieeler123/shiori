# 2026-10-07 Shiori — Development Journal

## 1. Basic Information

- Date: 2026-10-07
- Project: Shiori
- Topic: Local-first Attachment Storage
- Category: Architecture / Storage / Recovery
- Status: Core implementation and additional design

## 2. Development Background

Shiori originally relied on Supabase Storage
for attachment files.

As learning records, images, and PDF documents accumulate,
long-term cloud storage usage also increases.

The goal was therefore to store new attachments locally
while retaining Supabase for authentication, database
operations, and metadata management.

## 3. Browser Filesystem Restrictions

Browsers cannot freely manipulate arbitrary local paths.

The File System Access API was introduced so users
could explicitly select a storage directory.

The selected FileSystemDirectoryHandle is persisted
in IndexedDB.

However, restoring a handle does not guarantee
that filesystem permission is currently granted.

queryPermission() and requestPermission() must
be treated as separate operations.

## 4. Relative Path Management

Absolute filesystem paths would create dependence
on a particular drive or environment.

The following relative path structure was adopted.

attachments/YYYY/MM/DD/<UUID>.<extension>

Files are resolved relative to the selected root directory.

## 5. Backward Compatibility

Migrating every existing Supabase attachment
was considered unnecessary.

The storageType field was introduced so Local
and Supabase attachments could coexist.

Legacy records without storageType are interpreted
as Supabase attachments.

This allows the storage strategy for new files to change
without breaking existing learning records.

## 6. Attachment Resolver

If every UI component independently determines
the storage provider, file handling logic becomes duplicated.

A common attachment resolver was introduced.

- Supabase: Signed URL
- Local: Blob URL

Local files are displayed using URL.createObjectURL().

Unused URLs are released with URL.revokeObjectURL().

The objective was to separate UI presentation
from physical storage implementation.

## 7. Trash and Physical Deletion

Deleting attachments during soft deletion would
prevent restored logs from displaying their original files.

Attachments are therefore preserved while logs
remain in Trash.

Physical deletion belongs to permanent log deletion.

An already-absent file can produce NotFoundError.

When the correct target is already absent,
the desired deletion state has been achieved.

The deletion operation was made idempotent
by treating that condition as success.

## 8. Editor Transaction

Existing attachments must be distinguished from files
created during the current editing session.

A successful save preserves files that remain referenced.

Newly created files removed before saving are cleaned up.

Cancellation rolls back only files created
during the current session.

Existing attachments must not be accidentally deleted.

## 9. Limitations of In-memory State

Tracking information such as createdAttachmentsRef
disappears after a refresh or browser termination.

Files created on the local disk may remain.

The application can then lose the information required
to distinguish committed files from unresolved files.

React state alone cannot manage the attachment lifecycle
across browser termination.

## 10. IndexedDB Version 2

The shiori-local-storage database was upgraded
from version 1 to version 2.

The existing handles store was preserved.

A pending-attachments object store was introduced.

Newly created Local files are recorded in a Pending Journal.

Records are cleared after successful commits,
rollbacks, or completed cleanup.

This enables unresolved files to be discovered
during a later application session.

## 11. Crash Recovery

A Pending Record does not automatically identify
an orphan file.

The database commit may have succeeded immediately
before the browser terminated.

Only the removal of the Pending Record may have failed.

Recovery therefore checks shiori_items.attachments.

Referenced files are preserved and their Pending
Records are cleared.

Only confirmed unreferenced files are deleted.

The Pending Record is cleared after successful cleanup.

## 12. Fail-safe Design

Treating database verification failure as
an absent reference could destroy valid files.

Files and Pending Records are preserved when:

- Database verification fails.
- Local filesystem permission is unavailable.
- Physical deletion fails.

The operation remains available for a later retry.

## 13. Trash References and Grace Period

Logs in Trash remain valid attachment owners.

Even when is_deleted is true,
their files must remain available for restoration.

Recently created Pending files may still be actively edited.

A grace period was introduced to reduce
premature Recovery cleanup.

## 14. Automatic Recovery

Running Recovery unconditionally from App.tsx
could start database verification before authentication
has been restored.

Automatic Recovery was therefore placed inside
RequireAuthOutlet after authentication.

LocalAttachmentRecoveryRunner executes Recovery
as a background maintenance task.

Recovery failure must not prevent the application
from rendering.

## 15. Duplicate Execution Design

Instead of relying exclusively on React useRef,
service-level sharing of an in-flight Promise was considered.

This Promise deduplication approach can reduce
duplicate execution within one service instance.

It is recorded as a design direction,
not a confirmed completed implementation.

## 16. Lessons Learned

- File storage and metadata management can be separated.
- Directory handles and access permissions are different.
- React memory state is not persistent.
- Pending means verification, not deletion.
- The database and filesystem do not share one transaction.
- Idempotency supports reliable Recovery and retries.
- Fail-safe design preserves data under uncertainty.

## 17. Future Verification

Additional verification candidates include:

- Recovery conflicts between browser tabs.
- Service-level Promise deduplication.
- Failure between file creation and journal persistence.
- Safety when changing the selected root directory.
- Races between reference verification and deletion.
- Retrying after permission failures.

## 18. Reflection

Initially, the task appeared to be a simple migration
from Supabase Storage to local disk storage.

However, the implementation required consideration
of creation, presentation, editing, cancellation,
Trash, permanent deletion, refreshes, browser crashes,
and Recovery.

Local-first is not simply about storing files locally.

It is an architecture that takes responsibility
for a file throughout its entire lifecycle.

## 19. Suggested Commit Message

feat: introduce local-first attachment storage and crash recovery

Introduce the Local-first attachment architecture
and establish persistent crash recovery foundations.

This is a suggested commit message.
An actual Git commit has not been verified.
