# Shiori Development Record

- Development Date: 2026-07-26
- Project: Shiori
- Topic: Markdown Import, Internal Links, and Attachment Navigation
- Category: React / TypeScript / Supabase / Markdown / Routing

---

## 1. List Format

### Objectives

- Import Markdown into Shiori while preserving content, tables, links, and images.
- Enable relative navigation between Markdown files attached to the same log.
- Support Markdown imported as log content and Markdown stored as attachments.
- Preserve the original document structure and link relationships.
- Separate the responsibilities of the detail page and Markdown Viewer.

### Work Completed Today

- Reviewed the Markdown import flow in `MarkdownImportButton`.
- Reviewed how Markdown files and related images are selected together and processed by `importMarkdownAssets`.
- Confirmed that `LogEditor` places imported Markdown into `content`.
- Added `source_filename` to preserve the original Markdown filename.
- Added `source_filename` handling to `dbCreate` and `dbUpdate`.
- Added `source_filename` to `SELECT_DETAIL`.
- Adjusted the `shiori_items_v` database view design to expose `source_filename`.
- Added `dbFindBySourceFilename()` to resolve another log using its original filename.
- Used `react-markdown`, `remark-gfm`, `rehype-raw`, and `rehype-slug` in `LogContentRenderer`.
- Enabled GFM table rendering.
- Prevented local `.md` links from being interpreted as ordinary browser-relative URLs.
- Changed detail-page link resolution to search the current log's `attachments` first.
- Added a fallback to `source_filename` lookup when no matching attachment exists.
- Updated `MarkdownViewerPage` to retain attachments belonging to the current log.
- Resolved Markdown attachments by comparing the linked filename with `attachment.name`.
- Retrieved the corresponding `attachment.id` for navigation.
- Enabled navigation such as `GENERAL.md → JLPT.md → JLPT-ANSWER.md`.
- Added support for `.md#anchor` links.
- Added support for `#anchor` links within the current Markdown document.
- Used `rehype-slug` to generate heading IDs.
- Preserved the existing local-image resolution mechanism using Supabase Signed URLs.
- Separated external HTTP/HTTPS links from internal Markdown links.
- Configured external links to open in a new tab.
- Investigated the `Markdown target not found` issue.
- Identified differences between detail-page and Viewer link-resolution mechanisms.
- Separated the responsibilities of the detail renderer and Markdown attachment viewer.

---

## 2. Problems Encountered

### Problem 01. Broken Markdown Relative Links

Markdown relative links were interpreted as ordinary browser-relative URLs.

The application navigated to routes that did not exist in React Router and was redirected to the main page by the catch-all route.

### Problem 02. Markdown target not found

The detail page searched for Markdown link targets using `source_filename`.

However, the actual target was an attachment belonging to the current log rather than a separate log.

### Problem 03. Inconsistent Behavior Between Pages

The detail page and Markdown Viewer used different data and resolution mechanisms.

Consequently, the same Markdown link could behave differently depending on where it was displayed.

---

## 3. Two Markdown Storage Models

| Item             | Imported Content | Markdown Attachment     |
| ---------------- | ---------------- | ----------------------- |
| Storage unit     | Log              | Attachment              |
| Content          | content          | Attachment content      |
| Filename         | source_filename  | attachment.name         |
| Identifier       | log.id           | attachment.id           |
| Search target    | Another log      | Current log attachments |
| Display location | LogDetailPage    | MarkdownViewerPage      |

Both models use Markdown, but their data structures and identification mechanisms are different.

---

## 4. Final Architecture

```text
LogDetailPage
  ↓
LogContentRenderer
  ↓ .md link
Search current log attachments
  ├─ Found
  │    ↓
  │  MarkdownViewerPage
  │
  └─ Not found
       ↓
     dbFindBySourceFilename()
       ↓
     Another log detail page
```

```text
MarkdownViewerPage
  ↓
Parse relative link
  ↓
Separate filename and anchor
  ↓
Search attachment.name
  ↓
Retrieve attachment.id
  ↓
Navigate through React Router
  ↓
Load and render Markdown
  ↓
Scroll to the heading if an anchor exists
```

---

## 5. Core Technical Concepts

### react-markdown

A library that parses Markdown and renders it as React components.

### remark-gfm

A plugin that supports GitHub Flavored Markdown features, including tables, strikethrough, and task lists.

### rehype-raw

A plugin that parses HTML embedded in Markdown.

Untrusted HTML requires additional security measures such as sanitization.

### rehype-slug

A plugin that generates IDs for Markdown headings.

These IDs allow anchor links to reference specific headings.

### React Router

Manages navigation within a React application.

Markdown relative paths must be resolved into valid application routes instead of being passed directly to the browser.

### Resolver

A mechanism that interprets a link or identifier and determines its actual destination.

### Fallback

An alternative resolution mechanism used when the primary search cannot find a target.

### Signed URL

A signed URL provides time-limited access to a file stored in Supabase Storage.

---

## 6. Main Components and Functions

| Name                   | Responsibility                            |
| ---------------------- | ----------------------------------------- |
| MarkdownImportButton   | Import Markdown files                     |
| importMarkdownAssets   | Upload related images                     |
| LogEditor              | Apply imported content                    |
| dbCreate               | Create logs                               |
| dbUpdate               | Update logs                               |
| SELECT_DETAIL          | Specify detail query columns              |
| shiori_items_v         | Database view for log retrieval           |
| dbFindBySourceFilename | Resolve logs by original filename         |
| LogContentRenderer     | Render content and resolve links          |
| MarkdownViewerPage     | Display and navigate Markdown attachments |

---

## 7. Results

- Established a structure for rendering Markdown content, tables, images, and links.
- Enabled link resolution between Markdown documents imported as separate logs.
- Enabled navigation between Markdown attachments belonging to the same log.
- Resolved the Markdown target not found issue on the detail page.
- Supported document-to-document and internal anchor navigation.
- Preserved the existing image-resolution mechanism.
- Supported both Markdown storage models.
- Clearly separated link-resolution responsibilities.

---

## 8. Future Tasks

The following items are additional study and development proposals.

- Handle duplicate Markdown filenames.
- Centralize filename normalization.
- Verify URL-encoded filename handling.
- Handle missing anchor targets.
- Review expired Signed URL handling.
- Consider HTML sanitization when using rehype-raw.
- Create unit tests for link-resolution logic.

---

## 9. Documentation Notes

This record was reconstructed from the original list, question-and-answer document, and essay.

The original records do not contain complete source code, Git diffs, or automated test results.

Additional study proposals are not documented as completed implementations.
