# 2026-10-07 Shiori — Q&A

## Q01. Why migrate to Local-first storage?

<details>
<summary>Show answer</summary>

To reduce long-term Supabase Storage usage while retaining
Supabase authentication, database operations, and metadata.

The goal was to separate file storage without replacing
the entire backend.

</details>

## Q02. Can a browser freely write to any local path?

<details>
<summary>Show answer</summary>

No.

The File System Access API requires users to explicitly
select and authorize a directory.

This restriction protects the user's filesystem.

</details>

## Q03. Why persist directory handles in IndexedDB?

<details>
<summary>Show answer</summary>

To remember the selected directory across reloads.

However, a persisted handle does not guarantee
that access permission is currently granted.

Permission must be checked separately.

</details>

## Q04. What happens to legacy Supabase attachments?

<details>
<summary>Show answer</summary>

They remain supported without migration.

attachment.storageType ?? "supabase"

This fallback preserves backward compatibility.

</details>

## Q05. How are Local files displayed?

<details>
<summary>Show answer</summary>

Read the File through the File System Access API.

Generate a Blob URL using URL.createObjectURL().

The UI displays the file through that URL.

</details>

## Q06. Are attachments deleted during soft deletion?

<details>
<summary>Show answer</summary>

No.

A log in Trash may be restored later.
Its attachments must therefore remain available.

Physical deletion belongs to permanent log deletion.

</details>

## Q07. What happens when editing is cancelled?

<details>
<summary>Show answer</summary>

Roll back only files created during the current session.

Attachments that existed before editing must be preserved.

</details>

## Q08. Why is a Pending Journal necessary?

<details>
<summary>Show answer</summary>

React state and refs exist in memory.

Refreshing or terminating the browser can destroy
tracking information while files remain on disk.

IndexedDB preserves unresolved attachment records.

</details>

## Q09. Does Pending always mean orphaned?

<details>
<summary>Show answer</summary>

No.

The database commit may have succeeded immediately
before the browser terminated.

Pending means verification is required.
It does not mean the file should be deleted.

</details>

## Q10. How does Recovery identify orphan files?

<details>
<summary>Show answer</summary>

Check shiori_items.attachments.

- Referenced: preserve.
- Confirmed unreferenced: delete.
- Verification failed: preserve and retry.

</details>

## Q11. What if database verification fails?

<details>
<summary>Show answer</summary>

Do not delete the file.

Unable to verify and confirmed unreferenced
are fundamentally different states.

This is a core fail-safe principle.

</details>

## Q12. Why include logs in Trash?

<details>
<summary>Show answer</summary>

Trashed logs remain restorable.

Even when is_deleted is true,
their attachment references remain valid.

</details>

## Q13. Why treat NotFoundError as success?

<details>
<summary>Show answer</summary>

The desired deletion state is that the target file is absent.

If the correct target is already absent,
that state has already been achieved.

This makes cleanup idempotent.

</details>

## Q14. Why introduce a grace period?

<details>
<summary>Show answer</summary>

Recently created Pending files may still be actively edited.

A grace period reduces premature cleanup.

However, it does not eliminate every concurrency risk.

</details>

## Q15. Why avoid running Recovery directly from App.tsx?

<details>
<summary>Show answer</summary>

Recovery depends on authenticated database access.

Running it before authentication is restored
may prevent reliable reference verification.

RequireAuthOutlet provides a safer execution point.

</details>

## Q16. Why revoke Blob URLs?

<details>
<summary>Show answer</summary>

Blob URLs retain references to browser-managed resources.

URL.revokeObjectURL() releases URLs that are no longer needed.

Do not revoke a URL while an active consumer still needs it.

</details>

## Q17. Why preserve existing stores during migration?

<details>
<summary>Show answer</summary>

Adding a feature should not destroy existing directory handles.

IndexedDB version 2 preserves the handles store
and adds pending-attachments.

</details>

## Q18. What is an editor transaction?

<details>
<summary>Show answer</summary>

It coordinates file preservation and cleanup according
to Save, Cancel, and failure outcomes.

The database and local filesystem do not share
one atomic transaction.

Pending Records and compensating rollback are therefore useful.

</details>

## Q19. What is Promise deduplication?

<details>
<summary>Show answer</summary>

When a Recovery operation is already running,
reuse its Promise instead of starting another operation.

This reduces duplicate execution within one service instance.

It does not provide cross-tab locking.

The original record describes this as a design direction.

</details>

## Q20. Why store relative paths?

<details>
<summary>Show answer</summary>

Relative paths reduce dependence on a specific drive
or operating system path.

The selected root directory is used to resolve the file.

The identity of the correct root directory must also
be considered for safe filesystem operations.

</details>

## Conclusion

When uncertain, preserve the file and retry later.
