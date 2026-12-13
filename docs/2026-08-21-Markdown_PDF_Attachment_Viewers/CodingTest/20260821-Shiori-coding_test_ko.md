# 2026-08-21 Shiori — 코딩테스트

## 1. Viewer 경로 판별 함수를 구현하라.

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

## 2. 본문의 test 단어가 아니라 명시적 태그로 필터링하라.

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

  // 명시적으로 test 태그가 붙은 글만 숨김
  if (tags.some((tag) => tag.toLowerCase() === "test")) return true;

  // 같은 문자가 20회 이상 연속되는 명백히 깨진 데이터만 숨김
  const brokenRepeated = /(.)\1{19,}/;
  if (brokenRepeated.test(title) || brokenRepeated.test(content)) return true;

  return false;
}
```

## 3. 컨테이너 너비로 PDF 표시 폭을 계산하라.

```ts
const availableWidth = el.clientWidth - PAGE_SIDE_GAP;
setPageWidth(Math.max(320, availableWidth));
```
