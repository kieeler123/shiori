# 2026-08-21 Shiori — Coding test

## 1. Implement viewer route selection.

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

## 2. Filter explicit test tags without excluding ordinary text.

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

  // Hide only entries explicitly marked with the test tag
  if (tags.some((tag) => tag.toLowerCase() === "test")) return true;

  // Hide clearly broken data only when one character repeats 20+ times
  const brokenRepeated = /(.)\1{19,}/;
  if (brokenRepeated.test(title) || brokenRepeated.test(content)) return true;

  return false;
}
```

## 3. Calculate PDF page width from the container.

```ts
const availableWidth = el.clientWidth - PAGE_SIDE_GAP;
setPageWidth(Math.max(320, availableWidth));
```
