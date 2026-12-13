# 2026-08-21 Shiori — Development journal

### 3. Essay Format

Today's work focused on improving Shiori's attachment system, particularly the ability to view Markdown and PDF documents inside the application. The original objective was relatively simple: make attached Markdown files readable in a consistent way without depending on browser-specific behavior. As implementation progressed, however, it became clear that Markdown viewing was connected to several other systems, including routing, attachment data, Supabase Storage, image paths, themes, detail-page rendering, and PDF viewing.

The first major change was moving away from opening Markdown files directly in the browser and introducing a dedicated `MarkdownViewerPage`. This reduced differences between desktop and mobile browsers because Shiori itself became responsible for rendering the document. Using `react-markdown`, `remark-gfm`, and `rehype-raw` made it possible to process Markdown and supported HTML content inside the application. The viewer was also connected to Shiori's existing theme variables, allowing Markdown documents to follow the currently selected application theme.

Images inside Markdown introduced another important problem. The source Markdown contained local relative paths such as `../image.png`, but a web application cannot directly access files that previously existed on the user's local computer. The solution was to upload images selected with the Markdown document to Supabase Storage and manage them as Shiori attachments. During viewing, the application extracts the filename from each Markdown image reference, finds the corresponding `AttachmentItem`, creates a Signed URL, and substitutes that URL for the original local path.

The log detail page was improved as well. Previously, portions of the content were displayed as ordinary text, which caused Markdown syntax such as headings and bold markers to remain visible. Markdown rendering was added to the text portions of `LogContentRenderer`, bringing the detail view closer to the dedicated Markdown Viewer. Attachment routing was also moved toward a common structure through `getAttachmentViewerPath()`, reducing the need for multiple components to independently decide how Markdown and PDF files should be opened.

PDF support was then incorporated into the same internal viewing approach. A dedicated `PdfViewerPage` retrieves PDF files through Supabase Signed URLs and renders them with `react-pdf`. The surrounding viewer can follow Shiori's layout and theme, and the rendered page size can respond to the available container width. However, an existing PDF cannot reflow its internal content in the same way as Markdown because the positions of text and images are already fixed when the PDF is created. This limitation was accepted as a characteristic of the format rather than something the viewer should attempt to redesign.

As a result, the work expanded beyond the original Markdown-reading task, but it also established useful foundations for future development. Shiori now has the beginnings of dedicated Markdown and PDF viewers, attachment-based image resolution, theme-aware document rendering, and centralized viewer routing. Rather than continuing to add more features immediately, this is a useful point to stabilize the current implementation. Features such as PDF zooming, opening files in the browser, downloading attachments, and a dedicated image viewer can be added later when they become necessary.

> **Tip**
> The most important architectural result is not making Markdown and PDF behave identically. It is keeping their format-specific behavior while integrating both into a consistent Shiori attachment and viewer system.

## Markdown / PDF attachments returned to the main page or failed to display images

### Problem

- Opening a Markdown attachment navigated to `/api/attachments/view?...` and then returned to the Shiori main page `/`.
- Even after creating a Markdown Viewer, local images inside Markdown were still rendered as broken images.
- Attachment opening behavior differed between the detail page and the edit page, so the same Markdown or PDF file behaved differently depending on where it was opened.
- PDFs could be opened inside Shiori, but rendered pages initially appeared too small compared with the available viewer width.
- There was no single runtime exception explaining the entire problem; routing, Storage, and rendering behavior were interacting with each other.

> **Tip**
> When no clear error message exists, separate the problem into navigation, data retrieval, and rendering instead of judging only from what appears on screen.

### Situation

- The attachment system was being extended so `.md`, `.pdf`, `.png`, and related files could be viewed inside Shiori.
- Markdown was somewhat readable through desktop browsers, but mobile browsers did not apply the same presentation.
- Markdown documents contained local relative paths such as:

```html
<img src="../20260820_225156.png" alt="scene1" width="49%">
```

- The expected behavior was for Markdown and PDF files to open through dedicated Shiori viewers, while Markdown images would be resolved from image attachments stored with the same log.
- The edit page and detail page were also expected to use the same viewer behavior.

> **Tip**
> A local path such as `../image.png` and a browser URL path with the same text are not equivalent. In a web application, the path is resolved relative to the current URL.

### Investigation

#### Check #1 — Inspect the URL used when opening Markdown

```ts
window.open(
  `/api/attachments/view?url=${encodeURIComponent(item.publicUrl)}`,
  "_blank",
);
```

- Opening Markdown first navigated to `/api/attachments/view?...` and then ended at `/`.
- `App.tsx` contained a fallback route that redirected undefined paths to the main page.

```tsx
<Route path="*" element={<Navigate to="/" replace />} />
```

- The likely cause was that the local Vite environment was not processing `/api/attachments/view` as the expected serverless API route and instead passed the request into the SPA router.

> **Tip**
> When a URL briefly reaches the expected route and then returns to `/`, inspect the router fallback before assuming the attachment handler itself failed.

#### Check #2 — Inspect image paths inside the Markdown

```html
<img src="../20260820_225156.png" alt="scene1">
```

- `ReactMarkdown` with `rehype-raw` successfully created the `<img>` element.
- However, only a broken image icon and the `alt` text were displayed.
- This indicated that HTML rendering itself was working, while the `src` was resolving to a URL that did not exist in the web application.

> **Tip**
> If a broken image icon and alt text appear, the tag usually exists correctly. The next check should be the actual network request made for the image source.

#### Check #3 — Inspect the attachment storage model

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

- Attachments were stored as a JSON array on the log row rather than in a separate attachments table.
- The viewer therefore needed to load the log using `logId` and then find the specific attachment inside `attachments`.

```ts
const attachment =
  log.attachments?.find(
    (item) => item.id === attachmentId,
  ) ?? null;
```

> **Tip**
> Viewer route design should reflect the database model. When attachments belong to a log JSON field, `logId + attachmentId` is a natural lookup key.

#### Check #4 — Compare detail and edit page opening logic

```ts
const isMarkdown = ...
const isPdf = ...
```

- Both `LogContentRenderer` and `AttachmentEditor` contained their own file-type checks and open behavior.
- The detail page had already moved to the new viewer routes, while the edit page still contained the older `/api/attachments/view` logic.
- This explained why the same attachment behaved differently depending on the screen.

> **Tip**
> File-type detection and viewer route generation should be centralized rather than repeated inside multiple UI components.

### Cause

```text
Issue 1:
Open Markdown through /api/attachments/view
↓
Local Vite environment does not process it as expected API
↓
Request reaches SPA router
↓
Unknown route
↓
* fallback route
↓
/
```

```text
Issue 2:
Markdown contains
../image.png
↓
Browser resolves it relative to current web URL
↓
No matching web resource exists
↓
404 / broken image
```

```text
Issue 3:
AttachmentEditor and LogContentRenderer
use separate file-opening logic
↓
Edit and detail pages behave differently
```

- The root cause was not one isolated syntax error. It was a combination of API routing, React Router fallback behavior, Storage attachment lookup, local Markdown paths, and duplicated viewer-opening logic.

> **Tip**
> For multi-layer bugs, separate routing, data, and rendering concerns before changing code. This makes it easier to identify which layer actually fails.

### Fix

#### Add a dedicated Markdown Viewer route

```tsx
<Route
  path="/logs/:logId/attachments/:attachmentId/markdown"
  element={<MarkdownViewerPage />}
/>
```

- Markdown files are now rendered inside Shiori instead of being passed directly to the browser.

#### Use the same route model for PDFs

```tsx
<Route
  path="/logs/:logId/attachments/:attachmentId/pdf"
  element={<PdfViewerPage />}
/>
```

- PDF files also use `logId + attachmentId` to locate the attachment.

#### Centralize viewer route selection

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

- Both detail and edit screens can now use the same viewer-path decision.

#### Resolve Markdown images through attachments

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

- Relative image paths such as `../image.png` are matched against image attachments belonging to the same log and replaced with Signed URLs.

#### Improve PDF page sizing

```ts
const availableWidth =
  el.clientWidth - PAGE_SIDE_GAP;

setPageWidth(
  Math.max(320, availableWidth),
);
```

- `ResizeObserver` measures the viewer width and passes an appropriate width to `react-pdf`.
- The internal layout of an existing PDF remains fixed, so the viewer only controls page scaling rather than document reflow.

> **Tip**
> After the fix, responsibilities became clearer: Markdown uses MarkdownViewer, PDF uses PdfViewer, and viewer route selection is handled by a shared function.

### Lessons Learned

- Browser-relative paths are not the same as local filesystem-relative paths.
- A React Router fallback can make a failed API path look like a redirect to the home page.
- Even without a visible exception, checking the URL, network requests, database data, and renderer in order can reveal the failure point.
- Attachment viewer behavior should be centralized instead of being duplicated across screens.
- Markdown can reflow through HTML and CSS, while an existing PDF retains its fixed internal layout.
- Viewing an existing document and generating a new document are separate responsibilities.

> **Tip**
> A key debugging question was not only whether the handler code was correct, but whether the request ever reached that code at all.

### One-line Summary

- Markdown/PDF attachments had inconsistent routing and broken local image references → attachment viewing logic and asset resolution were distributed across multiple paths → dedicated `logId + attachmentId` viewers and shared viewer routing resolved the problem.

---

## `Updated row not found in view`: Valid long-form content disappearing from the list

### Problem

- When Japanese sentence-analysis Markdown was saved or updated, the row existed in `shiori_items` but sometimes did not appear on the main page.
- During updates, the application showed the error `Updated row not found in view`.
- The initial assumption was that analyses containing five or more sentences, or long Markdown documents, were exceeding a maximum content-length limit.

### Situation

- The issue appeared while saving long Markdown documents that analyzed several Japanese sentences together.
- Short content often saved successfully, so the temporary workflow was to save a short version first and then replace it with the full analysis from the edit screen.
- The expected behavior was for long analyses with enough contextual sentences to save normally and remain visible on both the main list and detail page.

### Investigation

#### Check #1: DB View length conditions

```sql
and char_length(trim(title)) >= 2
and char_length(trim(content)) >= 30
```

- `shiori_items_v` required a title of at least two characters and content of at least 30 characters, but it had no maximum content-length condition.
- Therefore, having five or more sentences or several thousand characters was not itself a reason for the View to exclude a row.

#### Check #2: Fetching the row after an update

```ts
const row = await dbGet(id);

if (!row) throw new Error("Updated row not found in view");
```

- After `dbUpdate()` updated `shiori_items`, it called `dbGet()`, which read the row again through `shiori_items_v`.
- This meant the UPDATE could succeed while the subsequent View query returned `null`, causing the error whenever the updated row no longer satisfied the View filters.

#### Check #3: `test / 테스트` filters in the View

```sql
and title !~~* '%test%'::text
and content !~~* '%test%'::text
and title !~~* '%테스트%'::text
and content !~~* '%테스트%'::text
```

- These conditions were originally added to hide disposable test data whenever the title or content contained `test` or `테스트`.
- In real sentence-analysis documents, however, those words can be legitimate content, so valid rows were being removed from the View.
- After these conditions were removed, the affected rows became visible in `shiori_items_v`.

#### Check #4: Front-end list filtering

```ts
if (tags.some((tag) => tag.toLowerCase() === "test")) return true;

if (titleLower.includes("test")) return true;
if (contentLower.includes("test")) return true;
if (title.includes("테스트")) return true;
if (content.includes("테스트")) return true;
```

- The main page still failed to show the rows after the View was fixed, so `shouldHideFromList()` was inspected.
- The front end contained the same `test / 테스트` substring rules and removed otherwise valid rows immediately before rendering the list.
- This was the direct reason the data could exist in both the base table and View while still being absent from the main page.

### Cause

```ts
if (contentLower.includes("test")) return true;
if (content.includes("테스트")) return true;
```

- The real cause was not a maximum length limit. The application was inferring whether a row was test data from words appearing anywhere inside its content.
- Longer documents naturally have a greater chance of containing ordinary words such as `test` or `테스트`, which made the issue look like a long-content failure.
- The same policy was also duplicated in the DB View and front-end filter, so fixing only one layer did not completely resolve the behavior.

### Fix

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

- Removed the `test / 테스트` substring conditions for title and content from the DB View.
- Removed the corresponding `includes("test")` and `includes("테스트")` checks from `shouldHideFromList()`.
- Changed the policy so disposable test entries are identified explicitly with a `test` tag rather than inferred from normal document text.
- No maximum content-length restriction was added, allowing long contextual sentence analyses to remain valid.

### Lessons Learned

- A row existing in the database does not guarantee that it will appear through a View or in the UI; debugging should trace the complete path from save → View → Repository → Filter → UI.
- Detecting test data from words inside user content creates false positives. Explicit metadata such as a `test` tag or `is_test` field is safer.
- Duplicating the same filtering policy across the DB and front end makes debugging harder because changing one layer may leave the other layer filtering the data.

### One-line Summary

- Long analyses disappeared → the cause was not content length but `test / 테스트` substring filters → removed content-based filters from the DB View and front end and kept explicit `test` tagging

---

## TypeScript TS5103: Invalid value for `--ignoreDeprecations`

### Problem

- A TypeScript configuration error occurred while Vercel was building the project.
- The `ignoreDeprecations` setting in `tsconfig.app.json` and `tsconfig.node.json` caused a `TS5103` error.

```text
tsconfig.app.json(7,27): error TS5103: Invalid value for '--ignoreDeprecations'.
tsconfig.node.json(13,27): error TS5103: Invalid value for '--ignoreDeprecations'.
Error: Command "npm run build" exited with 1
```

### Situation

- I was deploying a Vite + React + TypeScript project to Vercel through GitHub.
- The configuration files had been modified locally, but the Vercel build environment still produced a TypeScript configuration error.
- The expected behavior was for `npm run build` to finish successfully and for the Vercel deployment to complete.

### Investigation

#### Check #1

I checked the TypeScript settings inside `tsconfig.app.json` and `tsconfig.node.json`.

```json
{
  "compilerOptions": {
    "ignoreDeprecations": "6.0"
  }
}
```

- I confirmed that `ignoreDeprecations` was set to `"6.0"`.
- I suspected that this value could become invalid depending on the installed TypeScript version and its supported configuration values.

#### Check #2

I removed the unnecessary `tsconfig.app.json` and `tsconfig.node.json` files and ran the local build again.

```bash
npm run build
```

- Red error indicators were still visible in VS Code immediately after deleting the files.
- After running `npm run build`, the build completed successfully and the error indicators disappeared.
- This suggested that the TypeScript Server or the editor may have temporarily retained information from the previous configuration.

### Cause

```json
"ignoreDeprecations": "6.0"
```

- `ignoreDeprecations` is used to temporarily suppress warnings related to deprecated TypeScript configuration options.
- If the specified value is not supported by the currently installed TypeScript version, a `TS5103` error can occur.
- In addition, when local changes and the files actually pushed to GitHub are different, Vercel may appear to be building with an older configuration.

### Fix

I removed the unnecessary TypeScript configuration files and rebuilt the project.

```bash
npm run build
```

If `TS5103` occurs again in the future, I can remove the following temporary setting.

```json
"ignoreDeprecations": "6.0"
```

- Since the build currently succeeds, there is no need to modify the working configuration unnecessarily.
- If the same error appears after a TypeScript version change, `ignoreDeprecations` should be one of the first settings to check.
- When a Vercel build fails, I should also verify that the latest commit was actually pushed to GitHub.

### Lessons Learned

- `ignoreDeprecations` should be treated as a temporary migration setting rather than a permanent solution.
- VS Code diagnostics and the actual result of `npm run build` may not always match, so the real build result should be checked.
- For Vercel build errors, it is important to verify not only the local environment but also the exact code and configuration that were pushed to GitHub.

### One-line Summary

- TS5103 occurred because of the TypeScript `ignoreDeprecations` setting → checked TypeScript configuration and GitHub synchronization → cleaned up unnecessary configuration files and rebuilt successfully
