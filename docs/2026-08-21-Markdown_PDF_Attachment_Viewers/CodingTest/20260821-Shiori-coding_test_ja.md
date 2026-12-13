# 2026-08-21 Shiori — コーディングテスト

## 1. Viewer のルートを判定する関数を実装せよ。

```ts
export function getAttachmentViewerPath(
  item: AttachmentItem,
  logId?: string,
) {
  if (!logId) return null;

  const fileName = item.name.toLowerCase();

  const isMarkdown =
    fileName.endsWith(".md") ||
    fileName.endsWith(".markdown") ||
    item.mimeType.startsWith("text/markdown");

  const isPdf =
    fileName.endsWith(".pdf") ||
    item.mimeType === "application/pdf";

  if (isMarkdown) {
    return `/logs/${logId}/attachments/${item.id}/markdown`;
  }

  if (isPdf) {
    return `/logs/${logId}/attachments/${item.id}/pdf`;
  }

  return null;
}
```

## 2. 本文の test という単語を除外せず、明示的なタグで判定せよ。

```ts
export function shouldHideFromList(log: {
  title?: string;
  content?: string;
  tags?: string[];
}) {
  const title = (log.title ?? "").trim();
  const content = (log.content ?? "").trim();
  const tags = log.tags ?? [];

  if (title.length < 2) return true;
  if (content.length < 30) return true;

  // 明示的に test タグが付いた記事だけを隠す
  if (tags.some((tag) => tag.toLowerCase() === "test")) return true;

  // 同じ文字が20回以上連続する、明らかに壊れたデータだけを隠す
  const brokenRepeated = /(.)\1{19,}/;
  if (brokenRepeated.test(title) || brokenRepeated.test(content)) return true;

  return false;
}
```

## 3. PDF の表示幅をコンテナ幅から計算せよ。

```ts
const availableWidth = el.clientWidth - PAGE_SIDE_GAP;
setPageWidth(Math.max(320, availableWidth));
```
