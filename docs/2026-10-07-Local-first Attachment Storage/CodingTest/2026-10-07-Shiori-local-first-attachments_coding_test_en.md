# 2026-10-07 Shiori — Coding Test

## Problem 01. Storage Type Compatibility

### Difficulty

Beginner

### Task

Implement a function that treats legacy attachments
without storageType as Supabase attachments.

### Requirements

- Return local for local attachments.
- Return supabase for cloud attachments.
- Return supabase when storageType is undefined.

<details>
<summary>Show solution</summary>

```ts
type StorageType = "local" | "supabase";

type Attachment = {
  id: string;
  path: string;
  storageType?: StorageType;
};

function getStorageType(attachment: Attachment): StorageType {
  return attachment.storageType ?? "supabase";
}
```

### Explanation

The nullish coalescing operator preserves compatibility
with legacy attachment metadata.

</details>

---

## Problem 02. Blob URL Lifecycle

### Difficulty

Intermediate

### Task

Implement a React hook that generates a Blob URL
from a File.

### Requirements

- Create a URL only when a File exists.
- Release the previous URL when the File changes.
- Release the URL when the component unmounts.

<details>
<summary>Show solution</summary>

```tsx
import { useEffect, useState } from "react";

function useBlobUrl(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);

    setUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  return url;
}
```

### Explanation

The useEffect cleanup releases unused Blob URLs.

An actual viewer must also consider how long
its consumers need each URL.

</details>

---

## Problem 03. Idempotent File Deletion

### Difficulty

Intermediate

### Task

Implement a deletion function that treats
an already-absent file as a successful outcome.

### Requirements

- Return normally after successful deletion.
- Treat NotFoundError as success.
- Rethrow all other errors.

<details>
<summary>Show solution</summary>

```ts
async function removeFile(
  directory: FileSystemDirectoryHandle,
  fileName: string,
): Promise<void> {
  try {
    await directory.removeEntry(fileName);
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotFoundError") {
      return;
    }

    throw error;
  }
}
```

### Explanation

If the correct target is already absent,
the desired deletion state has been achieved.

Permission errors must not be treated as success.

This example assumes the directory and target filename
have already been verified.

</details>

---

## Problem 04. Pending Attachment Recovery

### Difficulty

Upper intermediate

### Task

Implement a Recovery function that decides whether
to preserve or delete a Pending attachment.

### Requirements

- Defer recently created records.
- Preserve files when database verification fails.
- Clear Pending without deleting referenced files.
- Delete confirmed unreferenced files.
- Clear Pending only after successful cleanup.
- Preserve Pending when deletion fails.

<details>
<summary>Show solution</summary>

```ts
type PendingAttachment = {
  id: string;
  path: string;
  createdAt: number;
};

type RecoveryDeps = {
  isReferenced: (path: string) => Promise<boolean>;
  deleteFile: (path: string) => Promise<void>;
  clearPending: (id: string) => Promise<void>;
};

type RecoveryResult = "deferred" | "preserved" | "deleted" | "retry";

async function recoverAttachment(
  pending: PendingAttachment,
  deps: RecoveryDeps,
  gracePeriodMs: number,
  now = Date.now(),
): Promise<RecoveryResult> {
  if (now - pending.createdAt < gracePeriodMs) {
    return "deferred";
  }

  try {
    const referenced = await deps.isReferenced(pending.path);

    if (referenced) {
      await deps.clearPending(pending.id);
      return "preserved";
    }

    await deps.deleteFile(pending.path);
    await deps.clearPending(pending.id);

    return "deleted";
  } catch {
    return "retry";
  }
}
```

### Explanation

Database verification failure must not return false.

The isReferenced dependency must throw when
verification cannot be completed.

Reference checks must include restorable logs in Trash.

This example assumes verified user identity,
root directory identity, and reference scope.

Concurrency between reference checks and deletion
requires additional protection.

</details>

---

## Problem 05. Promise Deduplication

### Difficulty

Upper intermediate

### Task

Implement a Recovery runner that prevents
duplicate execution within one service instance.

### Requirements

- Reuse the currently running Promise.
- Reset the running state after success or failure.
- Allow subsequent executions.

<details>
<summary>Show solution</summary>

```ts
function createRecoveryRunner(recover: () => Promise<void>) {
  let running: Promise<void> | null = null;

  return function run(): Promise<void> {
    if (running) {
      return running;
    }

    running = Promise.resolve()
      .then(recover)
      .finally(() => {
        running = null;
      });

    return running;
  };
}
```

### Explanation

Sharing the in-flight Promise prevents duplicate
execution within the same service instance.

Operations for different users or storage roots
must not share an unrelated Promise.

Cross-tab coordination requires a separate mechanism.

</details>

## Important Note

These are newly written learning examples,
not verified copies of the original Shiori implementation.

Execution tests and production integration have not
been performed.
