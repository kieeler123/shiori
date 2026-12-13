# Shiori Development Log

- Development Date: 2026-06-03
- Project: Shiori
- Topic: PDF Viewer Clipping and Markdown Record Management
- Category: Bug Fix / Debugging / UI Improvement

---

## 1. Development Background

A clipping issue occurred when viewing learning materials and development records as PDF documents inside Shiori.

The issue was observed on both desktop and mobile devices.

Since PDF documents are an important format for accessing archived records, it was necessary to provide a reliable viewing environment.

---

## 2. Problem Discovery

When displaying a PDF page inside the Viewer, part of the content was clipped outside the visible area.

Initially, I suspected a problem with the Markdown-to-PDF conversion process.

### Initial Hypotheses

- A problem with PDF generation.
- A problem with the PDF generation library.
- A corrupted PDF file.
- A problem with the PDF Viewer rendering process.

---

## 3. Debugging Process

### Step 01. Verify the Original PDF

I opened the original PDF file directly and confirmed that its contents displayed correctly.

Based on this result, I decided to investigate the internal rendering process of Shiori rather than the PDF file itself.

### Step 02. Investigate PDF Viewer CSS

I reviewed the CSS configuration of the PDF rendering component.

During this investigation, I discovered the overflow-hidden setting.

Because overflow-hidden hides content extending beyond the boundaries of its container, it contributed to the PDF clipping issue.

### Step 03. Investigate Page Width Calculation

I confirmed that PDF page width was calculated using window.innerWidth.

However, the width of the browser viewport does not necessarily match the actual width of the Viewer container.

As a result, the PDF page could become wider than its available display area.

### Step 04. Identify the Root Cause

I determined that the main contributing factors were the Viewer CSS configuration and layout calculations rather than the PDF generation process.

---

## 4. Solution

The following changes were made.

- Removed overflow-hidden.
- Applied overflow-x-auto.
- Centered the PDF page.
- Considered container-based width calculation.

### Conceptual Example

The following code illustrates the changes. It is not the actual source code from the original development session.

Before:

```css
.viewer {
  overflow: hidden;
}
```

After:

```css
.viewer {
  overflow-x: auto;
}
```

---

## 5. Results

The PDF clipping issue was resolved.

Correct PDF display was confirmed on both desktop and mobile devices.

However, the proposed container-based width calculation should be distinguished from the changes that were actually completed.

---

## 6. Reviewing Markdown Record Management

Previous development records sometimes used custom bullet symbols.

Example:

```text
● Fix PDF Viewer
● Investigate CSS
● Organize Markdown
```

Although this format is understandable to humans, Markdown parsers may not recognize it as a standard list.

Standard Markdown syntax will be preferred in future records.

```markdown
- Fix PDF Viewer
- Investigate CSS
- Organize Markdown
```

Using standard syntax makes it easier to preserve document structure when converting between Markdown, HTML, and PDF.

---

## 7. Technical Lessons

### Separating Data from Rendering

Even when the original data is valid, the rendering process may contain problems.

Investigating data generation, rendering, CSS, and layout separately helps identify the root cause more effectively.

### The Impact of CSS

CSS affects not only visual design but also the accessibility of displayed content.

Incorrect overflow settings can prevent users from viewing otherwise valid content.

### Container-Based Design

Responsive interfaces should consider the actual space available to individual components rather than relying only on the browser viewport width.

---

## 8. Development Status

| Task                              | Status      |
| --------------------------------- | ----------- |
| Investigate PDF clipping          | Completed   |
| Verify original PDF               | Completed   |
| Investigate overflow-hidden       | Completed   |
| Apply overflow-x-auto             | Completed   |
| Center PDF page                   | Completed   |
| Verify desktop display            | Completed   |
| Verify mobile display             | Completed   |
| Container-based width calculation | Considered  |
| Migrate existing Markdown records | Future task |

---

## 9. Future Development Tasks

- Consider implementing container-based page width calculation.
- Study how to use ResizeObserver.
- Gradually migrate records to standard Markdown syntax.
- Improve the responsive behavior of the PDF Viewer.

---

## 10. Reflection

Today I investigated a clipping issue in the Shiori PDF Viewer.

Initially, I suspected a problem with PDF generation. However, verifying the original file allowed me to narrow the investigation to the rendering layer.

I learned how overflow-hidden and page width calculations can affect the display of otherwise valid content.

This experience demonstrated the importance of examining each processing layer instead of identifying the cause solely from the visible symptom.

I also reaffirmed the importance of standard Markdown syntax for long-term document management and conversion between formats.

In future development sessions, I want to understand not only how to fix problems but also why the fixes work.

---

## 11. Suggested Commit Message

```text
fix: resolve PDF viewer clipping and improve layout
```

This is a suggested commit message for documentation purposes. It is not a verified historical Git commit.
