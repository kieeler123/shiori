# コーディングテスト — 2026-10-09

学習用の新規例。実行未検証。実際のAPI契約・ReferenceItem全体の定義は原文にないため簡略化した。削除候補は削除許可ではない。

### 01. 204の空本文を安全に扱うAPI関数を実装する。

<details>
<summary>解答を見る</summary>

```ts
async function request(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (response.status === 204) return undefined;
  return response.json();
}
```

</details>

### 02. unknownから参照IDをZodで検証する。

<details>
<summary>解答を見る</summary>

```ts
import { z } from "zod";
const referenceSchema = z.object({ id: z.string().trim().min(1) });
const referencesSchema = z.array(referenceSchema);
function parseReferences(input: unknown) {
  return referencesSchema.parse(input);
}
```

</details>

### 03. ページングURLを構築する。

<details>
<summary>解答を見る</summary>

```ts
function buildListUrl(page: number, limit: number, sort: "recent" | "views") {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1) throw new Error("Invalid pagination");
  return `/api/logs?${new URLSearchParams({ page: String(page), limit: String(limit), sort })}`;
}
```

</details>

### 04. 添付を保持するsoft deleteを実装する。

<details>
<summary>解答を見る</summary>

```ts
type Entry = { id: string; isDeleted: boolean; attachments: string[] };
function moveToTrash(entry: Entry): Entry {
  return { ...entry, isDeleted: true };
}
```

</details>

### 05. 共有参照確認に失敗したら削除候補にしない。

<details>
<summary>解答を見る</summary>

```ts
async function planCleanup(path: string, isReferenced: (path: string) => Promise<boolean>) {
  try {
    return await isReferenced(path) ? "preserve" : "candidate";
  } catch { return "defer"; }
}
```

</details>

