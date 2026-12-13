# 코딩테스트 — 2026-10-09

새 학습용 예제이며 실행 미검증. 실제 쿼리 계약과 ReferenceItem 전체 정의가 원문에 없어 단순화했다. 삭제 후보는 삭제 허가가 아니다.

### 01. 204 빈 본문을 안전하게 처리하라.

<details>
<summary>정답 및 해설 보기</summary>

```ts
async function request(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (response.status === 204) return undefined;
  return response.json();
}
```

</details>

### 02. unknown 입력의 참조 ID를 Zod로 검증하라.

<details>
<summary>정답 및 해설 보기</summary>

```ts
import { z } from "zod";
const referenceSchema = z.object({ id: z.string().trim().min(1) });
const referencesSchema = z.array(referenceSchema);
function parseReferences(input: unknown) {
  return referencesSchema.parse(input);
}
```

</details>

### 03. 페이지네이션 URL을 구성하라.

<details>
<summary>정답 및 해설 보기</summary>

```ts
function buildListUrl(page: number, limit: number, sort: "recent" | "views") {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1) throw new Error("Invalid pagination");
  return `/api/logs?${new URLSearchParams({ page: String(page), limit: String(limit), sort })}`;
}
```

</details>

### 04. 첨부파일을 유지하는 soft delete를 구현하라.

<details>
<summary>정답 및 해설 보기</summary>

```ts
type Entry = { id: string; isDeleted: boolean; attachments: string[] };
function moveToTrash(entry: Entry): Entry {
  return { ...entry, isDeleted: true };
}
```

</details>

### 05. 참조 확인 실패 시 삭제 후보에서 제외하라.

<details>
<summary>정답 및 해설 보기</summary>

```ts
async function planCleanup(path: string, isReferenced: (path: string) => Promise<boolean>) {
  try {
    return await isReferenced(path) ? "preserve" : "candidate";
  } catch { return "defer"; }
}
```

</details>

