# 2026-10-07 Shiori — コーディングテスト

## 問題01. Storage Typeの後方互換性

### 難易度

初級

### 問題

storageTypeが存在しない旧添付ファイルを
Supabaseとして扱う関数を実装せよ。

### 要件

- localはlocalとして返す。
- supabaseはsupabaseとして返す。
- undefinedはsupabaseとして返す。

<details>
<summary>模範解答を見る</summary>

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

### 解説

Nullish Coalescing Operatorを利用して、
旧データとの互換性を維持する。

</details>

---

## 問題02. Blob URLのライフサイクル

### 難易度

中級

### 問題

ReactでFileを受け取り、Blob URLを生成する
カスタムHookを実装せよ。

### 要件

- Fileが存在する場合のみURLを生成する。
- Fileが変更された場合は以前のURLを解放する。
- アンマウント時にもURLを解放する。

<details>
<summary>模範解答を見る</summary>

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

### 解説

useEffectのCleanupによって、
不要になったBlob URLを解放する。

実際のViewerではURLの利用期間も考慮する必要がある。

</details>

---

## 問題03. 冪等なファイル削除

### 難易度

中級

### 問題

ファイルがすでに存在しない場合も
成功として扱う削除関数を実装せよ。

### 要件

- 削除成功時は正常終了する。
- NotFoundErrorは正常終了する。
- その他のエラーは再送出する。

<details>
<summary>模範解答を見る</summary>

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

### 解説

正しい対象ファイルが存在しない場合、
削除の最終状態は達成済みである。

権限エラーなどを成功として扱ってはいけない。

この例では正しいDirectory Handleと
ファイル名が検証済みであることを前提とする。

</details>

---

## 問題04. Pending Recovery

### 難易度

中上級

### 問題

Pending RecordとDB参照状態から、
ファイルの保持または削除を判定する関数を実装せよ。

### 要件

- Grace Period内は処理を延期する。
- DB確認失敗時はファイルを保持する。
- DB参照ありの場合はPendingだけを解除する。
- 参照なしの場合は削除成功後にPendingを解除する。
- 削除失敗時はPendingを維持する。

<details>
<summary>模範解答を見る</summary>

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

### 解説

DB確認失敗時にfalseを返す設計は危険である。

isReferencedは確認失敗時に例外を送出する必要がある。

また、参照確認にはゴミ箱のログも含める。

この例は正しいユーザー、Root Directory、
参照範囲が確認済みであることを前提とする。

参照確認と削除の間の競合対策は別途必要である。

</details>

---

## 問題05. Promise Dedupe

### 難易度

中上級

### 問題

Recoveryの重複実行を防止する関数を実装せよ。

### 要件

- 実行中のPromiseがあれば共有する。
- 成功・失敗後に実行状態を解除する。
- 次回の実行を可能にする。

<details>
<summary>模範解答を見る</summary>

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

### 解説

実行中のPromiseを共有することで、
同じService内の重複実行を防ぐ。

ユーザーや保存先が異なる処理を
同一のPromiseとして扱ってはいけない。

別タブ間の排他制御には別の仕組みが必要である。

</details>

## 注意事項

以上は学習用の新規サンプルであり、
当日のShiori実装そのものではない。

実行テストおよび本番環境への適用は未確認である。
