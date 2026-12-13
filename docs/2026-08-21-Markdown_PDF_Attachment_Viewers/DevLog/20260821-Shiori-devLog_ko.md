# 2026-08-21 Shiori — 개발일지

### 3. 에세이 형식

오늘은 Shiori의 첨부파일 기능을 중심으로 Markdown과 PDF를 애플리케이션 내부에서 열어볼 수 있는 구조를 정리했다. 처음 목표는 비교적 단순했다. 첨부한 Markdown 파일을 브라우저 환경에 관계없이 안정적으로 읽을 수 있도록 만드는 것이었다. 하지만 구현을 진행하면서 Markdown 표시 기능 하나가 라우팅, 첨부파일 데이터, Supabase Storage, 이미지 경로, 테마, 상세화면 렌더링, PDF Viewer 등 여러 기능과 연결되어 있다는 것을 확인하게 되었다.

가장 먼저 Markdown 파일을 브라우저에서 직접 여는 방식에서 벗어나 전용 `MarkdownViewerPage`를 사용하는 방식으로 변경했다. 이렇게 하면 데스크톱과 모바일 브라우저가 Markdown을 서로 다르게 처리하는 문제를 줄일 수 있다. `react-markdown`, `remark-gfm`, `rehype-raw`를 사용해 Markdown과 지원되는 HTML 내용을 Shiori 내부에서 처리하고, 기존 테마의 CSS 변수를 활용하여 현재 선택된 Shiori 테마에 맞게 문서 색상도 함께 변경되도록 구성했다.

다음으로 해결해야 했던 문제는 Markdown 내부 이미지였다. 원본 Markdown에는 `../image.png`와 같은 로컬 상대경로가 포함되어 있었지만 웹 애플리케이션에서는 사용자의 PC에 존재했던 파일을 해당 경로로 직접 가져올 수 없다. 그래서 Markdown과 함께 선택한 이미지를 Supabase Storage에 업로드하고 Shiori의 첨부파일로 관리하도록 변경했다. Viewer에서는 Markdown의 이미지 경로에서 파일명을 추출하고 해당 이름을 가진 `AttachmentItem`을 찾은 뒤 Signed URL을 생성하여 원래 로컬 경로를 교체하도록 했다.

로그 상세화면도 함께 개선했다. 이전에는 본문의 일부가 일반 텍스트로 출력되고 있었기 때문에 제목이나 굵은 글씨 같은 Markdown 문법이 그대로 보이는 문제가 있었다. `LogContentRenderer`의 텍스트 부분에도 Markdown 렌더링을 적용하여 상세화면과 전용 Markdown Viewer의 표시 방식을 더 가깝게 만들었다. 또한 Markdown과 PDF 중 어떤 Viewer를 사용할지 여러 컴포넌트가 각자 판단하지 않도록 `getAttachmentViewerPath()`를 만들면서 첨부파일 Viewer 경로 결정도 공통 구조로 정리하기 시작했다.

PDF 역시 Shiori 내부에서 볼 수 있도록 `react-pdf` 기반의 전용 Viewer를 구성했다. Supabase Storage의 Signed URL을 사용해 PDF를 가져오고 각 페이지를 렌더링하며, Viewer 주변에는 Shiori의 배경, 테두리, 툴바, 뒤로가기와 페이지 수 같은 UI를 적용했다. PDF 페이지 자체의 표시 크기는 화면 폭에 맞게 조정할 수 있었지만 기존 PDF 내부의 글과 이미지 위치는 생성 시점에 고정되어 있기 때문에 Markdown처럼 화면 크기에 따라 내용 자체를 다시 배치할 수는 없다는 점도 확인했다. 이 부분은 PDF 형식의 특성으로 받아들이고 기존 PDF는 원본 레이아웃을 유지하여 보여주는 용도로 사용하기로 했다.

결과적으로 처음 계획했던 Markdown 읽기 기능보다 훨씬 넓은 범위를 수정하게 되었지만, 앞으로 필요한 기반도 함께 만들어졌다. Markdown Viewer, 이미지 경로 해결, 테마 적용, PDF Viewer, 첨부파일 Viewer 라우팅을 한 번에 정리할 수 있었고, 이후에는 이 구조를 기반으로 기능을 단계적으로 확장할 수 있다. 지금은 기능을 계속 추가하기보다 여기까지를 하나의 안정적인 작업 단위로 마무리하는 것이 적절하다. 추후 필요할 때 PDF 확대·축소, 브라우저에서 열기, 다운로드, 이미지 전용 Viewer 같은 기능을 추가하면 Shiori의 첨부파일 시스템을 자연스럽게 발전시킬 수 있다.

> **팁**
> 이번 작업의 핵심은 Markdown과 PDF를 완전히 같은 방식으로 만드는 것이 아니라, 각 파일 형식의 특성은 유지하면서 Shiori의 공통 첨부파일 관리와 Viewer 체계 안으로 통합한 것이다.

## Markdown / PDF 첨부파일을 열면 메인화면으로 돌아가거나 이미지가 깨지는 문제

### 문제

- Markdown 첨부파일을 열면 `/api/attachments/view?...` 경로로 이동한 뒤 Shiori 메인화면 `/`로 돌아가는 문제가 발생했다.
- Markdown 전용 Viewer를 만든 이후에도 Markdown 내부 로컬 이미지가 깨진 이미지로 표시되었다.
- 상세화면과 편집화면의 첨부파일 열기 방식이 서로 달라 동일한 Markdown이나 PDF 파일도 화면에 따라 다르게 동작했다.
- PDF는 Shiori 내부에서 열 수 있게 되었지만 처음에는 사용 가능한 Viewer 폭에 비해 PDF 페이지가 너무 작게 렌더링되는 문제도 있었다.
- 하나의 명확한 런타임 에러가 발생한 것이 아니라 라우팅, Storage, 렌더링 구조가 서로 겹치면서 발생한 동작 문제였다.

> **팁**
> 명확한 에러 메시지가 없는 문제는 화면 결과만 보지 말고 URL 이동, 데이터 조회, Renderer 실행을 각각 분리해서 확인하는 것이 좋다.

### 상황

- Shiori에서 `.md`, `.pdf`, `.png` 등의 첨부파일을 애플리케이션 내부에서 읽을 수 있도록 기능을 구현하고 있었다.
- Markdown은 데스크톱 브라우저에서는 어느 정도 열렸지만 모바일에서는 같은 디자인이 적용되지 않았다.
- Markdown 내부에는 다음과 같은 로컬 상대경로가 포함되어 있었다.

```html
<img src="../20260820_225156.png" alt="scene1" width="49%">
```

- 기대한 동작은 Markdown과 PDF가 Shiori 전용 Viewer에서 열리고, Markdown 안의 이미지도 같은 로그에 첨부된 이미지 파일을 찾아 표시하는 것이었다.
- 또한 편집화면과 상세화면 어느 곳에서 열더라도 동일한 Viewer 동작을 사용하는 것을 기대했다.

> **팁**
> 로컬 Markdown의 `../image.png`와 웹 애플리케이션의 `../image.png`는 같은 문자열이어도 의미가 다르다. 웹에서는 현재 URL을 기준으로 상대경로가 해석된다.

### 디버깅 순서

1. Markdown을 열었을 때 실제 URL 이동 경로 확인
2. React Router fallback 동작 확인
3. Markdown 내부 이미지의 실제 `src` 확인
4. 로그에 저장된 `attachments` 데이터 구조 확인
5. 상세화면과 편집화면의 첨부파일 열기 코드 비교
6. Viewer 전용 라우트와 Signed URL 생성 과정 확인
7. 공통 Viewer 경로 함수로 중복 로직 제거
8. 수정 후 Markdown / PDF / 이미지 각각 재검증

> **팁**
> 여러 계층이 관련된 문제는 라우팅 → 데이터 → 렌더링 순서로 좁혀가면 같은 코드를 반복해서 수정하는 일을 줄일 수 있다.

### 조사 과정

#### 확인 ① — Markdown을 열 때 실제 URL 확인

```ts
window.open(
  `/api/attachments/view?url=${encodeURIComponent(item.publicUrl)}`,
  "_blank",
);
```

- Markdown을 열면 먼저 `/api/attachments/view?...`로 이동했지만 최종적으로 `/`가 표시되었다.
- `App.tsx`에는 정의되지 않은 모든 경로를 메인화면으로 보내는 fallback Route가 존재했다.

```tsx
<Route path="*" element={<Navigate to="/" replace />} />
```

- 로컬 Vite 환경에서 `/api/attachments/view`가 의도한 Serverless API로 실행되지 않고 SPA Router로 넘어가는 것으로 판단했다.

> **팁**
> 원하는 경로가 잠깐 보였다가 `/`로 돌아간다면 함수 내부 오류보다 먼저 Router의 fallback 설정을 확인하는 것이 빠르다.

#### 확인 ② — Markdown 내부 이미지 경로 확인

```html
<img src="../20260820_225156.png" alt="scene1">
```

- `ReactMarkdown`과 `rehype-raw`를 통해 `<img>` 태그 자체는 정상적으로 생성되었다.
- 하지만 이미지 대신 깨진 이미지 아이콘과 `alt` 텍스트가 표시되었다.
- 따라서 HTML 렌더링 문제가 아니라 `src`가 웹에서 존재하지 않는 경로로 해석되고 있다는 것을 확인했다.

> **팁**
> 깨진 이미지 아이콘과 alt 텍스트가 보인다면 `<img>` 생성은 성공했을 가능성이 높다. 다음에는 Network에서 해당 `src` 요청의 상태코드를 확인하면 된다.

#### 확인 ③ — 첨부파일 저장 구조 확인

```ts
.insert({
  user_id: user.id,
  title: v.title,
  content: v.content,
  tags: v.tags,
  table_data: input.table_data ?? null,
  attachments: input.attachments ?? [],
  links: input.links ?? [],
})
```

- 첨부파일은 별도의 `attachments` 테이블이 아니라 로그 Row의 `attachments` JSON 배열에 저장되고 있었다.
- 따라서 Viewer에서는 `attachmentId`만 조회할 수 없고 `logId`로 로그를 가져온 뒤 배열 내부에서 해당 첨부파일을 찾아야 했다.

```ts
const attachment =
  log.attachments?.find(
    (item) => item.id === attachmentId,
  ) ?? null;
```

> **팁**
> Viewer URL 구조는 실제 DB 저장 모델에 맞추는 것이 좋다. 로그 내부 JSON 배열에 첨부파일이 들어간다면 `logId + attachmentId` 구조가 자연스럽다.

#### 확인 ④ — 상세화면과 편집화면 코드 비교

```ts
const isMarkdown = ...
const isPdf = ...
```

- `LogContentRenderer`와 `AttachmentEditor`에서 각각 파일 형식을 판단하고 파일을 여는 코드를 가지고 있었다.
- 상세화면은 새 Viewer 경로를 사용하도록 수정되었지만 편집화면에는 기존 `/api/attachments/view` 코드가 남아 있었다.
- 이 때문에 동일한 첨부파일도 상세화면과 편집화면에서 서로 다른 동작을 보였다.

> **팁**
> 파일 형식 판별과 Viewer URL 생성을 여러 컴포넌트에 복사하면 한쪽만 수정되는 문제가 쉽게 생긴다. 공통 함수로 빼는 것이 안전하다.

### 원인

```text
문제 1:
Markdown을 /api/attachments/view로 열기
↓
로컬 Vite에서 API로 정상 처리되지 않음
↓
SPA Router로 전달
↓
정의되지 않은 Route
↓
* fallback
↓
/
```

```text
문제 2:
Markdown 내부
../image.png
↓
브라우저가 현재 웹 URL 기준으로 경로 해석
↓
실제 웹 리소스가 존재하지 않음
↓
404 / 깨진 이미지
```

```text
문제 3:
AttachmentEditor와 LogContentRenderer가
각자 다른 파일 열기 로직을 보유
↓
편집화면과 상세화면 동작 불일치
```

- 원인은 단일 문법 오류가 아니라 API 경로, React Router fallback, Storage 첨부파일 구조, Markdown 로컬 경로, 중복된 Viewer 열기 로직이 함께 얽혀 있었던 것이었다.

> **팁**
> 원인이 여러 개인 에러에서는 모든 코드를 한 번에 바꾸기보다 라우팅, 데이터, 렌더링 계층을 분리해서 확인하는 것이 좋다.

### 해결

#### Markdown 전용 Viewer Route 추가

```tsx
<Route
  path="/logs/:logId/attachments/:attachmentId/markdown"
  element={<MarkdownViewerPage />}
/>
```

- Markdown 파일을 브라우저에 직접 전달하지 않고 Shiori 내부 전용 Viewer에서 렌더링하도록 변경했다.

#### PDF도 같은 Route 구조로 통일

```tsx
<Route
  path="/logs/:logId/attachments/:attachmentId/pdf"
  element={<PdfViewerPage />}
/>
```

- PDF도 `logId + attachmentId`를 이용해 해당 첨부파일을 찾도록 변경했다.

#### Viewer 경로 판별 공통화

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

- 상세화면과 편집화면이 동일한 Viewer 경로 판별을 사용할 수 있게 했다.

#### Markdown 이미지 경로를 첨부파일로 해결

```ts
const attachment =
  findAttachmentBySourcePath(
    sourcePath,
    log.attachments ?? [],
  );

const signedUrl =
  await createAttachmentUrl(attachment);

resolvedMarkdown =
  resolvedMarkdown
    .split(sourcePath)
    .join(signedUrl);
```

- Markdown의 `../image.png`에서 파일명을 추출하고 같은 로그에 저장된 이미지 첨부파일을 찾아 Signed URL로 교체했다.

#### PDF 페이지 표시 폭 개선

```ts
const availableWidth =
  el.clientWidth - PAGE_SIDE_GAP;

setPageWidth(
  Math.max(320, availableWidth),
);
```

- `ResizeObserver`로 실제 Viewer 폭을 확인하고 `react-pdf`의 페이지 크기를 화면에 맞도록 조정했다.
- 기존 PDF 내부 레이아웃은 이미 고정되어 있으므로 Viewer에서는 문서 재배치가 아니라 페이지 전체 크기 조절만 담당하도록 정리했다.

> **팁**
> 수정 후에는 Markdown은 MarkdownViewer, PDF는 PdfViewer, Viewer 경로 판별은 공통 함수라는 역할 분리가 명확해졌다.

### 배운 점

- 브라우저의 상대경로와 로컬 파일시스템의 상대경로는 동일하지 않다.
- React Router fallback 때문에 API 경로 실패가 메인화면 이동처럼 보일 수 있다.
- 에러 메시지가 없어도 URL, Network, DB 데이터, Renderer를 순서대로 확인하면 문제 지점을 찾을 수 있다.
- 첨부파일 Viewer 동작은 화면마다 따로 구현하지 말고 공통화하는 것이 안전하다.
- Markdown은 HTML/CSS 기반으로 재배치할 수 있지만 기존 PDF의 내부 레이아웃은 Viewer가 변경할 수 없다.
- 기존 파일을 보는 Viewer와 새 파일을 생성하는 기능은 서로 다른 책임으로 나누어 생각해야 한다.

> **팁**
> 이번 디버깅에서 가장 중요한 확인 중 하나는 코드가 맞는지를 보는 것뿐 아니라 실제 요청이 그 코드까지 도달했는지를 확인하는 것이었다.

### 한 줄 요약

- Markdown/PDF 첨부파일의 라우팅과 이미지 경로, Viewer 동작이 서로 달랐다 → API fallback과 로컬 상대경로, 중복 Open 로직이 원인이었다 → `logId + attachmentId` 기반 전용 Viewer와 공통 Viewer 경로 처리로 통일해 해결했다.

---

## `Updated row not found in view`: 정상적인 긴 분석 글이 목록에서 사라지는 문제

### 문제

- 일본어 문장 분석 Markdown을 저장하거나 수정하면 데이터는 `shiori_items`에 존재하지만 메인 화면에 표시되지 않는 경우가 발생했다.
- 수정 과정에서는 `Updated row not found in view`라는 에러 메시지가 나타났다.
- 처음에는 5문장 이상의 분석이나 긴 Markdown이 최대 글자 수 제한에 걸려 발생하는 문제라고 판단했다.

### 상황

- 여러 일본어 문장을 한 번에 분석한 긴 Markdown을 Shiori에 저장하는 과정에서 문제가 발생했다.
- 짧은 내용을 먼저 저장하면 성공하는 경우가 있어, 먼저 짧게 작성한 뒤 수정 화면에서 전체 분석문으로 교체하는 방식으로 사용하고 있었다.
- 기대한 동작은 문맥 파악에 필요한 여러 문장을 포함한 긴 분석도 정상 저장되고 메인 목록과 상세 화면에서 모두 표시되는 것이었다.

### 디버깅 순서

1. `Updated row not found in view` 에러가 발생하는 코드 위치를 확인했다.
2. `shiori_items` 원본 테이블과 `shiori_items_v` View에 데이터가 존재하는지 비교했다.
3. DB View의 최소·최대 길이 조건을 확인했다.
4. `dbUpdate()` 이후 `dbGet()`이 어떤 테이블을 조회하는지 추적했다.
5. View의 `test / 테스트` 문자열 필터를 제거하고 다시 확인했다.
6. View에는 나타나지만 메인 화면에 없는 상태를 확인한 뒤 프론트의 `shouldHideFromList()`를 조사했다.
7. DB와 프론트 양쪽에 중복된 문자열 기반 테스트 데이터 필터가 실제 원인임을 확인했다.

### 조사 과정

#### 확인 ①: DB View 길이 조건

```sql
and char_length(trim(title)) >= 2
and char_length(trim(content)) >= 30
```

- `shiori_items_v`에는 제목 최소 2자, 본문 최소 30자 조건만 존재했고 본문의 최대 길이 제한은 없었다.
- 따라서 5문장 이상이거나 수천 자라는 이유만으로 View에서 제외되는 구조는 아니었다.

#### 확인 ②: 업데이트 후 View 재조회

```ts
const row = await dbGet(id);

if (!row) throw new Error("Updated row not found in view");
```

- `dbUpdate()`는 `shiori_items` 업데이트 성공 후 `dbGet()`을 호출했고, `dbGet()`은 원본 테이블이 아니라 `shiori_items_v`를 조회했다.
- 따라서 UPDATE가 성공했더라도 수정된 내용이 View 조건에 걸리면 `row`가 `null`이 되어 해당 에러가 발생할 수 있었다.

#### 확인 ③: View의 `test / 테스트` 필터

```sql
and title !~~* '%test%'::text
and content !~~* '%test%'::text
and title !~~* '%테스트%'::text
and content !~~* '%테스트%'::text
```

- 막 쓰는 글이나 테스트용 데이터를 숨기기 위해 제목이나 본문에 `test / 테스트`가 포함되면 View에서 제외하도록 만들어져 있었다.
- 그러나 실제 문장 분석에서도 `테스트`나 `test`는 정상적인 표현으로 등장할 수 있어 정상 데이터까지 View에서 사라졌다.
- 해당 조건을 제거한 뒤에는 문제가 된 데이터가 `shiori_items_v`에 정상적으로 표시되는 것을 확인했다.

#### 확인 ④: 프론트엔드 목록 필터

```ts
if (tags.some((tag) => tag.toLowerCase() === "test")) return true;

if (titleLower.includes("test")) return true;
if (contentLower.includes("test")) return true;
if (title.includes("테스트")) return true;
if (content.includes("테스트")) return true;
```

- View를 수정한 뒤에도 메인 화면에는 글이 나타나지 않아 `shouldHideFromList()`를 추가로 확인했다.
- 프론트에도 동일한 `test / 테스트` 문자열 필터가 남아 있어 DB와 View에 정상적으로 존재하는 글을 렌더링 직전에 다시 제거하고 있었다.
- 이것이 최종적으로 `DB에는 있는데 메인 화면에는 없는` 현상을 만든 직접적인 원인이었다.

### 원인

```ts
if (contentLower.includes("test")) return true;
if (content.includes("테스트")) return true;
```

- 실제 원인은 최대 글자 수 제한이 아니라 본문에 포함된 특정 문자열만으로 테스트 데이터 여부를 추측한 필터였다.
- 긴 문서일수록 `test`, `테스트`처럼 정상적으로 사용할 수 있는 단어가 포함될 확률이 높아져 체감상 긴 글에서 에러가 발생하는 것처럼 보였다.
- 같은 정책이 DB View와 프론트엔드 양쪽에 중복되어 있었기 때문에 한쪽만 수정해서는 문제가 완전히 해결되지 않았다.

### 해결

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

- DB View에서 제목과 본문의 `test / 테스트` 부분 일치 조건을 제거했다.
- 프론트의 `shouldHideFromList()`에서도 `includes("test")`, `includes("테스트")` 조건을 제거했다.
- 테스트용 글은 본문 내용을 추측해서 판별하지 않고 명시적인 `test` 태그로 구분하도록 변경했다.
- 문맥 분석에 필요한 긴 콘텐츠를 그대로 사용할 수 있도록 최대 글자 수 제한은 추가하지 않았다.

### 배운 점

- DB에 데이터가 있다는 사실과 View 및 UI에서 표시된다는 사실은 별개이므로 저장 → View → Repository → Filter → UI 전체 흐름을 단계별로 확인해야 한다.
- 사용자 본문의 단어를 기준으로 테스트 데이터를 판별하면 정상 콘텐츠를 오탐할 수 있으므로 `test` 태그나 `is_test` 같은 명시적인 메타데이터가 더 안전하다.
- 동일한 필터 정책을 DB와 프론트에 중복 구현하면 한쪽만 수정했을 때 문제가 남을 수 있으므로 각 계층의 책임을 명확하게 나누는 것이 좋다.

### 한 줄 요약

- 긴 분석 글이 목록에서 사라짐 → 최대 길이가 아니라 `test / 테스트` 부분 일치 필터가 정상 본문을 제거 → DB View와 프론트의 문자열 필터를 제거하고 명시적인 `test` 태그 방식으로 변경

---

## TypeScript TS5103: Invalid value for `--ignoreDeprecations`

### 문제

- Vercel에서 프로젝트를 빌드하는 과정에서 TypeScript 설정 파일 관련 에러가 발생했다.
- `tsconfig.app.json`과 `tsconfig.node.json`의 `ignoreDeprecations` 설정에서 `TS5103` 에러가 출력되었다.

```text
tsconfig.app.json(7,27): error TS5103: Invalid value for '--ignoreDeprecations'.
tsconfig.node.json(13,27): error TS5103: Invalid value for '--ignoreDeprecations'.
Error: Command "npm run build" exited with 1
```

### 상황

- Vite + React + TypeScript 프로젝트를 GitHub에 push한 뒤 Vercel을 통해 배포하고 있었다.
- 로컬에서는 설정 파일을 수정한 상태였지만 Vercel 빌드 환경에서는 TypeScript 설정 에러가 발생했다.
- 기대한 동작은 `npm run build`가 정상적으로 완료되고 Vercel 배포까지 성공하는 것이었다.

### 디버깅 순서

1. Vercel에서 출력된 에러 메시지를 확인했다.
2. 에러가 발생한 `tsconfig.app.json`, `tsconfig.node.json`의 위치를 확인했다.
3. `ignoreDeprecations`에 설정된 값을 확인했다.
4. TypeScript 버전과 설정값의 호환성 문제를 의심했다.
5. 불필요한 설정 파일을 제거하고 `npm run build`를 다시 실행했다.
6. 빌드가 정상적으로 완료되는 것을 확인했다.

### 조사 과정

#### 확인 ①

`tsconfig.app.json`과 `tsconfig.node.json`에 들어 있는 TypeScript 설정을 확인했다.

```json
{
  "compilerOptions": {
    "ignoreDeprecations": "6.0"
  }
}
```

- `ignoreDeprecations` 값이 `"6.0"`으로 설정되어 있는 것을 확인했다.
- 설치된 TypeScript 버전과 지원되는 설정값에 따라 해당 값이 유효하지 않을 수 있다고 판단했다.

#### 확인 ②

더 이상 필요하지 않은 `tsconfig.app.json`과 `tsconfig.node.json`을 제거하고 로컬에서 다시 빌드했다.

```bash
npm run build
```

- 파일을 삭제한 직후에는 VS Code에 빨간 에러 표시가 남아 있었다.
- 하지만 `npm run build`를 실행한 뒤에는 빌드가 정상적으로 완료됐고 에러 표시도 사라졌다.
- TypeScript Server 또는 에디터가 이전 설정 정보를 일시적으로 캐시하고 있었을 가능성이 있다.

### 원인

```json
"ignoreDeprecations": "6.0"
```

- `ignoreDeprecations`는 deprecated된 TypeScript 설정과 관련된 경고를 일정 기간 무시하기 위한 임시 설정이다.
- 현재 사용하는 TypeScript 버전에서 해당 값을 지원하지 않으면 `TS5103` 에러가 발생할 수 있다.
- 또한 로컬에서 수정한 내용과 GitHub에 실제로 push된 파일이 다르면 Vercel이 이전 설정을 기준으로 빌드하는 것처럼 보일 수 있다.

### 해결

불필요해진 TypeScript 설정 파일을 제거한 뒤 프로젝트를 다시 빌드했다.

```bash
npm run build
```

향후 `TS5103`이 다시 발생한다면 다음 임시 설정을 삭제할 수 있다.

```json
"ignoreDeprecations": "6.0"
```

- 현재는 빌드가 정상적으로 되므로 동작하는 설정을 불필요하게 변경하지 않는다.
- TypeScript 버전을 변경한 뒤 동일한 에러가 발생하면 `ignoreDeprecations`를 우선적으로 확인한다.
- Vercel에서 빌드 에러가 발생하면 최신 commit이 GitHub에 실제로 push되었는지도 함께 확인한다.

### 배운 점

- `ignoreDeprecations`는 영구적인 해결책이 아니라 deprecated 설정을 정리하기 전 사용하는 임시적인 마이그레이션 설정으로 이해해야 한다.
- VS Code에 표시되는 에러와 실제 `npm run build` 결과가 항상 일치하는 것은 아니므로 최종적으로 실제 빌드 결과를 확인해야 한다.
- Vercel 빌드 에러를 디버깅할 때는 로컬 환경뿐 아니라 GitHub에 실제 반영된 코드와 설정까지 확인하는 습관이 중요하다.

### 한 줄 요약

- TypeScript `ignoreDeprecations` 설정으로 TS5103 발생 → TypeScript 설정과 GitHub 반영 상태 확인 → 불필요한 설정 파일을 정리하고 다시 빌드하여 해결
