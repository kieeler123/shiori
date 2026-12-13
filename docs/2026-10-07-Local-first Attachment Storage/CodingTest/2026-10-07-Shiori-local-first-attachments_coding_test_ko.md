# 2026-10-07 Shiori — 코딩테스트

## 문제 01. Storage Type 하위 호환성

### 난이도

초급

### 문제

storageType이 없는 기존 첨부파일을
Supabase 첨부파일로 처리하는 함수를 구현하라.

### 요구사항

- local이면 local을 반환한다.
- supabase이면 supabase를 반환한다.
- undefined이면 supabase를 반환한다.

<details>
<summary>모범 답안 보기</summary>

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

### 해설

Nullish Coalescing Operator를 이용해
기존 첨부파일 데이터와의 하위 호환성을 유지한다.

</details>

---

## 문제 02. Blob URL 생명주기 관리

### 난이도

중급

### 문제

React에서 File을 전달받아 Blob URL을 생성하는
커스텀 Hook을 구현하라.

### 요구사항

- File이 존재할 때만 URL을 생성한다.
- File이 변경되면 기존 URL을 해제한다.
- 컴포넌트가 언마운트될 때도 URL을 해제한다.

<details>
<summary>모범 답안 보기</summary>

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

### 해설

useEffect의 Cleanup 함수를 이용하면
사용이 끝난 Blob URL을 해제할 수 있다.

실제 Viewer에서는 해당 URL을 사용하는 컴포넌트의
사용 기간도 함께 고려해야 한다.

</details>

---

## 문제 03. 멱등적인 파일 삭제

### 난이도

중급

### 문제

파일이 이미 존재하지 않는 경우에도
삭제 성공으로 처리하는 함수를 구현하라.

### 요구사항

- 삭제 성공 시 정상 종료한다.
- NotFoundError도 정상 종료한다.
- 그 외 오류는 다시 throw한다.

<details>
<summary>모범 답안 보기</summary>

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

### 해설

올바른 대상 파일이 이미 존재하지 않는다면
삭제의 최종 목표는 달성된 것이다.

권한 부족 등의 다른 오류까지
성공으로 처리하면 안 된다.

이 예제는 올바른 Directory Handle과 파일명이
검증되었다는 것을 전제로 한다.

</details>

---

## 문제 04. Pending Attachment Recovery

### 난이도

중상급

### 문제

Pending Record와 DB 참조 상태를 이용해
파일의 보존 또는 삭제를 결정하는 함수를 구현하라.

### 요구사항

- Grace Period 이내라면 처리를 연기한다.
- DB 확인 실패 시 파일을 유지한다.
- DB 참조가 있으면 Pending만 해제한다.
- DB 참조가 없다고 확인되면 파일을 삭제한다.
- 삭제 성공 후 Pending을 해제한다.
- 삭제 실패 시 Pending을 유지한다.

<details>
<summary>모범 답안 보기</summary>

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

### 해설

DB 조회에 실패했을 때 false를 반환하는 구조는 위험하다.

isReferenced는 참조 확인에 실패하면
반드시 오류를 전달해야 한다.

참조 검사에는 휴지통의 로그도 포함해야 한다.

이 예제는 사용자, Root Directory,
참조 검사 범위가 검증되었다는 것을 전제로 한다.

참조 검사 이후 파일을 삭제하기까지 발생할 수 있는
경쟁 조건은 별도의 보호 장치가 필요하다.

### 예상 테스트 케이스

| 상황                      | 예상 결과 |
| ------------------------- | --------- |
| 최근 생성된 Pending       | deferred  |
| DB 참조 있음              | preserved |
| DB 참조 없음 및 삭제 성공 | deleted   |
| DB 조회 실패              | retry     |
| 파일 삭제 실패            | retry     |
| Pending 해제 실패         | retry     |

</details>

---

## 문제 05. Promise Dedupe

### 난이도

중상급

### 문제

동일한 Service 인스턴스에서 Recovery가
중복 실행되지 않도록 함수를 구현하라.

### 요구사항

- 이미 실행 중인 Promise가 있으면 공유한다.
- 성공 또는 실패 후 실행 상태를 초기화한다.
- 다음 Recovery를 다시 실행할 수 있도록 한다.

<details>
<summary>모범 답안 보기</summary>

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

### 해설

실행 중인 Promise를 공유하면
동일한 Service 내부에서 중복 실행을 방지할 수 있다.

서로 다른 사용자 또는 저장 폴더의 작업을
하나의 Promise로 처리하면 안 된다.

브라우저 탭 사이의 동시 실행을 막으려면
별도의 동시성 제어가 필요하다.

</details>

## 주의사항

위 코드는 기존 Shiori 개발 기록을 기반으로
새롭게 작성한 학습용 예제다.

당일 실제 소스코드와 동일하다고 판단하지 않는다.

실행 테스트 및 실제 프로젝트 적용은 진행하지 않았다.
