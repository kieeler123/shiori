# Shiori Development Log

- Development Date: 2026-07-26
- Project: Shiori
- Topic: Markdown Import, Internal Links, and Resolver Responsibilities
- Category: Feature / Bug Fix / Refactoring / Architecture

---

## 1. Development Background

Shiori manages learning materials and development records in Markdown format.

However, displaying Markdown as readable text alone does not fully preserve the original document structure or relationships between documents.

Japanese learning materials often contain related documents such as GENERAL.md, JLPT.md, and JLPT-ANSWER.md.

These documents needed to remain connected after being imported into Shiori.

---

## 2. Development Objectives

The objective was to improve Markdown rendering and create a structure that supports navigation between related documents.

The development covered:

- Markdown content import
- Related image uploads
- GFM table rendering
- Markdown links between separate logs
- Navigation between attachments belonging to the same log
- Internal anchor navigation
- Navigation to specific headings in other documents

---

## 3. Reviewing Markdown Import

I first reviewed the import process in MarkdownImportButton.

Markdown files and related images could be selected together and processed by importMarkdownAssets.

The imported Markdown was then reflected in the content field of LogEditor.

### Processing Structure

```text
MarkdownImportButton
  ↓
Select Markdown and related images
  ↓
importMarkdownAssets
  ↓
Upload related images
  ↓
LogEditor
  ↓
Apply imported content
```

This structure allows Markdown to be stored as log content.

---

## 4. Adding source_filename

When Markdown is stored as log content, the relationship between its original filename and log ID must be preserved.

Consider the following Markdown link:

```markdown
[Open Questions](./JLPT.md)
```

The browser interprets JLPT.md as a relative URL.

However, Shiori stores the document as a log, so the corresponding log ID must be resolved from the original filename.

I added source_filename to support this relationship.

### Affected Components and Functions

- dbCreate
- dbUpdate
- SELECT_DETAIL
- shiori_items_v
- dbFindBySourceFilename()

This established a mechanism for finding another log using its original filename.

---

## 5. Initial Link Problem

Clicking a relative Markdown link caused the application to navigate to a route that did not exist in React Router.

The catch-all route sometimes redirected the application to the main page.

### Problem Structure

```text
Markdown relative link
  ↓
Ordinary browser URL interpretation
  ↓
Invalid application route
  ↓
Catch-all route
  ↓
Main page
```

Markdown relative paths needed to be resolved into valid application routes rather than being used directly.

---

## 6. Investigating Markdown target not found

Even after introducing source_filename lookup, the detail page sometimes reported Markdown target not found.

However, the same link worked inside the Markdown Viewer.

The investigation revealed that Shiori supported two different Markdown storage models.

### Storage Model A

Each Markdown document is imported as a separate log.

```text
GENERAL.md → Log A
JLPT.md → Log B
JLPT-ANSWER.md → Log C
```

In this model, source_filename can identify another log.

### Storage Model B

Multiple Markdown documents are attached to one log.

```text
Log A
  ├─ GENERAL.md
  ├─ JLPT.md
  └─ JLPT-ANSWER.md
```

In this model, the Markdown documents are not separate logs.

They must be resolved using attachment.name rather than source_filename.

---

## 7. Root Cause

LogContentRenderer treated `.md` links as references to separate logs.

However, the actual target was an attachment belonging to the current log.

The link itself was not necessarily incorrect. The resolution mechanism failed to distinguish the target's data structure.

This was not merely a routing problem. It was also an architectural problem involving resolver responsibilities.

---

## 8. Separating Resolver Responsibilities

The detail-page resolver was changed to use the following sequence:

1. Search the current log's attachments.
2. Retrieve attachment.id when a matching attachment exists.
3. Navigate to the Markdown Viewer route.
4. Search another log only when no attachment matches.

### Conceptual Structure Before the Fix

```text
.md link
  ↓
source_filename lookup
  ↓
No matching log
  ↓
Markdown target not found
```

### Structure After the Fix

```text
.md link
  ↓
Search attachments
  ├─ Found
  │    ↓
  │  Markdown Viewer
  │
  └─ Not found
       ↓
     source_filename lookup
```

The existing source_filename resolver was preserved as a fallback rather than removed.

This allowed both Markdown storage models to coexist.

---

## 9. Improving MarkdownViewerPage

MarkdownViewerPage was updated to retain attachments belonging to the current log.

It extracts a filename from a relative link and compares it with attachment.name.

The matching attachment.id is used to navigate to:

```text
/logs/:logId/attachments/:attachmentId/markdown
```

This enabled navigation from GENERAL.md to JLPT.md and then to JLPT-ANSWER.md.

---

## 10. Implementing Anchor Navigation

In addition to navigation between Markdown files, the Viewer needed to support navigation to specific headings.

### Supported Link Formats

```markdown
[Grammar Explanation](./JLPT.md#grammar)

[Current Document Explanation](#explanation)
```

### Processing Flow

```text
href
  ↓
Separate filename and anchor
  ↓
Load destination Markdown
  ↓
Render Markdown
  ↓
Generate heading IDs using rehype-slug
  ↓
document.getElementById()
  ↓
scrollIntoView()
```

Scrolling must occur after the target DOM element has been rendered.

---

## 11. Markdown Rendering

The following libraries were used for Markdown rendering.

| Library        | Responsibility                      |
| -------------- | ----------------------------------- |
| react-markdown | Render Markdown as React components |
| remark-gfm     | Support GFM syntax such as tables   |
| rehype-raw     | Parse embedded HTML                 |
| rehype-slug    | Generate heading IDs                |

Each library has a different responsibility.

Future rendering improvements should consider which processing stage needs to be modified.

---

## 12. Image Resolution

The existing mechanism that associates local Markdown image paths with attachments was preserved.

### Processing Structure

```text
Markdown image path
  ↓
Search matching attachment
  ↓
Supabase Storage
  ↓
Generate Signed URL
  ↓
Replace image path
  ↓
Render Markdown
```

This allows uploaded images to be displayed in Shiori even when the original Markdown uses local relative paths.

---

## 13. Development Status

| Task                                  | Status                   |
| ------------------------------------- | ------------------------ |
| Review Markdown import                | Completed                |
| Add source_filename                   | Completed                |
| Resolve other logs                    | Completed                |
| Render GFM tables                     | Completed                |
| Improve relative link handling        | Completed                |
| Search attachments first              | Completed                |
| Fall back to log lookup               | Completed                |
| Navigate between Markdown attachments | Completed                |
| Support anchor navigation             | Completed                |
| Preserve image resolution             | Completed                |
| Handle duplicate filenames            | Additional consideration |
| HTML sanitization                     | Additional consideration |
| Automated testing                     | No execution record      |

Completed statuses are based on the original development records.

They do not represent new verification in the current environment.

---

## 14. Technical Lessons

### Understanding Data Structures

Markdown imported as log content and Markdown stored as an attachment require different search mechanisms.

Understanding how data is stored is as important as understanding how it appears on the screen.

### Separation of Responsibilities

Rather than assigning every operation to one resolver, responsibilities should be separated according to the search target.

### Using Fallback Logic

Existing features can be preserved while supporting additional use cases by changing the resolution priority.

### Rendering and Execution Timing

Anchor navigation cannot work correctly if the target DOM element has not yet been rendered.

Asynchronous loading and rendering completion must be considered.

---

## 15. Future Tasks

- Centralize filename normalization.
- Handle duplicate filenames.
- Distinguish missing targets from communication errors.
- Review expired Signed URL handling.
- Study HTML sanitization.
- Create unit tests for resolver logic.
- Verify the timing of Markdown loading and anchor navigation.

These are additional study topics and future development proposals.

---

## 16. Reflection

Today's development focused on turning imported Markdown into connected documents rather than merely readable text.

Initially, the objective was to render Markdown tables, images, and links correctly.

However, the implementation revealed that Markdown links could represent either another log or an attachment belonging to the current log.

A source_filename lookup alone could not resolve Markdown attachments.

I therefore separated the responsibilities of the detail page and Markdown Viewer and adopted an attachment-first resolution structure.

The most important result was not simply fixing a broken link. It was understanding how to separate resolver responsibilities according to the underlying data structure.

In future development, I want to consider data ownership, existing functionality, and extensibility before introducing new features.

---

## 17. Suggested Commit Message

```text
feat: improve Markdown import and internal link resolution
```

This is a suggested commit message, not a verified historical Git commit.

This development log was reconstructed from the original list, question-and-answer document, and essay.
