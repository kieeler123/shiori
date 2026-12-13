# 2026-08-21 Shiori — Summary

### 1. List Format

- Added support for uploading Markdown files as attachments and viewing them inside Shiori.
- Identified inconsistent behavior when Markdown files were opened directly by browsers, especially between desktop and mobile environments.
- Added a dedicated `MarkdownViewerPage` to avoid depending on the browser's native Markdown handling.
- Added the `/logs/:logId/attachments/:attachmentId/markdown` route so Markdown attachments can be opened through Shiori.
- Reviewed and updated the detail query so `dbGet()` can retrieve attachment and link information required by the viewers.
- Used `react-markdown`, `remark-gfm`, and `rehype-raw` to render Markdown and documents containing supported raw HTML.
- Integrated Markdown styling with Shiori's existing theme system so colors change according to the currently selected theme.
- Identified that local image paths inside Markdown could not be loaded directly by the browser.
- Added an import process that uploads Markdown-related images to Supabase Storage as Shiori attachments.
- Connected image references inside Markdown with uploaded `AttachmentItem` objects and replaced them with Signed URLs when displaying the document.
- Added filename-based matching so relative paths such as `../image.png` can still be associated with uploaded attachments.
- Added support for processing HTML `<img>` elements contained inside Markdown documents.
- Chose responsive image sizing instead of fixed pixel sizes so images can adapt to different screen widths.
- Considered a layout where desktop screens can display approximately two images per row while smaller screens naturally fall back to one column.
- Updated the text portions of `LogContentRenderer` to render Markdown instead of displaying Markdown syntax as plain text on the log detail page.
- Created `getAttachmentViewerPath()` to centralize the logic that determines which internal viewer should open an attachment.
- Added an internal PDF route so PDF attachments can also be displayed inside Shiori instead of relying entirely on the browser's default PDF viewer.
- Generated Signed URLs for PDF attachments stored in Supabase and rendered them with `Document` and `Page` from `react-pdf`.
- Applied Shiori UI elements to the PDF Viewer, including the application background, borders, toolbar, back button, and total page count.
- Used `ResizeObserver` to measure the available PDF container width and resize rendered PDF pages according to the screen size.
- Expanded the PDF page container so the PDF itself can make better use of the available Shiori layout width.
- Confirmed that the internal layout of an existing PDF cannot reflow like Markdown because text and image positions are already fixed in the PDF.
- Decided to treat existing PDFs as original-layout documents and leave features such as zooming, opening in the browser, and downloading for later development.
- Stopped the current work after establishing the core Markdown/PDF Viewer structure, since the primary goal of reliably reading Markdown inside Shiori had been achieved.

> **Tip**
> This work went beyond simply displaying Markdown. It also established foundations for attachment handling, Storage integration, routing, themes, image resolution, and PDF viewing. Future file-type logic should remain centralized instead of being duplicated across individual components.

## Markdown / PDF attachments returned to the main page or failed to display images


### One-line Summary

- Markdown/PDF attachments had inconsistent routing and broken local image references → attachment viewing logic and asset resolution were distributed across multiple paths → dedicated `logId + attachmentId` viewers and shared viewer routing resolved the problem.

## `Updated row not found in view`: Valid long-form content disappearing from the list


### One-line Summary

- Long analyses disappeared → the cause was not content length but `test / 테스트` substring filters → removed content-based filters from the DB View and front end and kept explicit `test` tagging

## TypeScript TS5103: Invalid value for `--ignoreDeprecations`


### One-line Summary

- TS5103 occurred because of the TypeScript `ignoreDeprecations` setting → checked TypeScript configuration and GitHub synchronization → cleaned up unnecessary configuration files and rebuilt successfully
