# Shiori コーディングテスト

- 開発日：2026-07-26
- テーマ：Markdown Link / Resolver / DOM
- 難易度：初級から中級
- 分類：追加学習用実装課題

---

## Problem 01. Markdown リンクを解析する

### 難易度

Level 1 — TypeScript / String

### 問題

Markdown の相対リンクを受け取り、ファイル名と anchor を分離する関数を実装する。

### 要件

- 相対パスからファイル名を取得する。
- `#` 以降を anchor として取得する。
- anchor が存在しない場合は null を返す。
- 文書内リンクにも対応する。
- URL エンコードされた文字列を処理する。
- 不正なエンコードで例外が発生しないようにする。

### スターターコード

```typescript
type ParsedLink = {
  filename: string;
  anchor: string | null;
};

function parseMarkdownLink(href: string): ParsedLink {
  // TODO

  return {
    filename: "",
    anchor: null,
  };
}
```

### 期待される結果

```typescript
parseMarkdownLink("./JLPT.md#grammar");

// {
//   filename: "JLPT.md",
//   anchor: "grammar"
// }

parseMarkdownLink("../docs/GENERAL.md");

// {
//   filename: "GENERAL.md",
//   anchor: null
// }

parseMarkdownLink("#section-1");

// {
//   filename: "",
//   anchor: "section-1"
// }
```

<details>
<summary>模範解答</summary>

```typescript
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseMarkdownLink(href: string): ParsedLink {
  const hashIndex = href.indexOf("#");

  const path = hashIndex === -1 ? href : href.slice(0, hashIndex);

  const rawAnchor = hashIndex === -1 ? "" : href.slice(hashIndex + 1);

  const normalizedPath = path.replace(/\\/g, "/");

  const filename = safeDecode(normalizedPath.split("/").pop() ?? "");

  return {
    filename,
    anchor: rawAnchor ? safeDecode(rawAnchor) : null,
  };
}
```

### 解説

indexOf() を使用して最初の `#` の位置を取得する。

slice() によってファイルパスと anchor を分離する。

split() と pop() を使用してパスの最後のファイル名を取得する。

decodeURIComponent() が失敗した場合に備えて try-catch を使用する。

この関数はローカル Markdown リンクの解析を練習するためのものである。

外部 URL やクエリ文字列の分類は別の処理で行う。

</details>

---

## Problem 02. 添付ファイル優先の Resolver を実装する

### 難易度

Level 2 — TypeScript / Array / Async

### 問題

現在のログの添付ファイルを最初に検索し、対象が存在しない場合のみ別ログを検索する関数を実装する。

### 要件

- attachments を最初に検索する。
- ファイル名が一致する添付ファイルを取得する。
- 添付ファイルが見つかった場合は DB 検索を実行しない。
- 添付ファイルが存在しない場合は別ログを検索する。
- 両方で見つからない場合は not-found を返す。

### スターターコード

```typescript
type Attachment = {
  id: string;
  name: string;
};

type Log = {
  id: string;
  source_filename: string;
};

type ResolveResult =
  | { type: "attachment"; id: string }
  | { type: "log"; id: string }
  | { type: "not-found" };

async function resolveMarkdownTarget(
  filename: string,
  attachments: Attachment[],
  findLog: (filename: string) => Promise<Log | null>,
): Promise<ResolveResult> {
  // TODO

  return { type: "not-found" };
}
```

<details>
<summary>模範解答</summary>

```typescript
async function resolveMarkdownTarget(
  filename: string,
  attachments: Attachment[],
  findLog: (filename: string) => Promise<Log | null>,
): Promise<ResolveResult> {
  if (!filename.trim()) {
    return { type: "not-found" };
  }

  const attachment = attachments.find((item) => item.name === filename);

  if (attachment) {
    return {
      type: "attachment",
      id: attachment.id,
    };
  }

  const log = await findLog(filename);

  if (log) {
    return {
      type: "log",
      id: log.id,
    };
  }

  return { type: "not-found" };
}
```

### 解説

find() を利用して現在のログの添付ファイルを検索する。

対象が見つかった場合は早期 return を行う。

これによって不要な DB 検索を防ぐことができる。

findLog を引数として受け取ることで、実際の DB に接続せずにテストできる構造となる。

### テスト例

```typescript
async function testResolver() {
  let lookupCount = 0;

  const attachments = [
    {
      id: "attachment-1",
      name: "GENERAL.md",
    },
  ];

  const findLog = async (filename: string): Promise<Log | null> => {
    lookupCount++;

    return filename === "JLPT.md"
      ? {
          id: "log-1",
          source_filename: filename,
        }
      : null;
  };

  const first = await resolveMarkdownTarget("GENERAL.md", attachments, findLog);

  console.assert(first.type === "attachment");
  console.assert(lookupCount === 0);

  const second = await resolveMarkdownTarget("JLPT.md", attachments, findLog);

  console.assert(second.type === "log");
  console.assert(lookupCount === 1);

  const third = await resolveMarkdownTarget("UNKNOWN.md", attachments, findLog);

  console.assert(third.type === "not-found");
  console.assert(lookupCount === 2);
}

testResolver();
```

### 注意点

この例ではファイル名の完全一致を使用している。

同名ファイルが複数存在する場合の曖昧性解決は追加課題とする。

DB 検索時の通信エラーは not-found と区別する必要がある。

</details>

---

## Problem 03. Markdown の anchor へ移動する

### 難易度

Level 3 — DOM / React

### 問題

anchor を受け取り、対応する見出しへスクロールする関数を実装する。

### 要件

- 空の anchor を処理する。
- 対象の DOM 要素を検索する。
- 対象が存在する場合のみスクロールする。
- 対象が存在しない場合は false を返す。

### スターターコード

```typescript
function scrollToAnchor(anchor: string | null): boolean {
  // TODO
  return false;
}
```

<details>
<summary>模範解答</summary>

```typescript
function scrollToAnchor(anchor: string | null): boolean {
  if (!anchor) {
    return false;
  }

  const id = anchor.startsWith("#") ? anchor.slice(1) : anchor;

  if (!id) {
    return false;
  }

  const target = document.getElementById(id);

  if (!target) {
    return false;
  }

  target.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });

  return true;
}
```

### React での利用例

```tsx
import { useEffect } from "react";

type Props = {
  content: string;
  anchor: string | null;
  isLoading: boolean;
};

function useMarkdownAnchor({ content, anchor, isLoading }: Props) {
  useEffect(() => {
    if (isLoading || !anchor) {
      return;
    }

    scrollToAnchor(anchor);
  }, [content, anchor, isLoading]);
}
```

### 解説

getElementById() を使用して対象の見出しを検索する。

対象が存在しない場合は scrollIntoView() を実行しない。

React では対象 Markdown のレンダリングが完了してから実行する必要がある。

この例は content と読み込み状態が実際の表示内容に対応していることを前提とする。

非同期レンダリングを行う場合は、レンダリング完了の通知などを利用する追加処理が必要になる場合がある。

</details>

---

## 自己評価

- [ ] 相対リンクからファイル名を取得できる。
- [ ] ファイル名と anchor を分離できる。
- [ ] find() を使用して配列を検索できる。
- [ ] async / await を使用できる。
- [ ] 早期 return の目的を説明できる。
- [ ] Fallback を実装できる。
- [ ] DOM の ID を利用して要素を取得できる。
- [ ] useEffect の依存配列を説明できる。
- [ ] データ構造に応じて Resolver を分離できる。

---

## 注意事項

これらの問題は当日の開発内容を基に作成した復習用課題である。

実際の Shiori のソースコードではない。

テスト例は期待される動作を示すものであり、実行済みのテスト結果ではない。
