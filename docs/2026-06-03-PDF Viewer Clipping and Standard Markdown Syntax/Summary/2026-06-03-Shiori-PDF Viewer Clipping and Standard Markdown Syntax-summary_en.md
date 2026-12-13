# Shiori Development Record

- Development Date: 2026-06-03
- Project: Shiori
- Topic: PDF Viewer Clipping and Standard Markdown Syntax
- Category: UI / CSS / PDF Rendering / Markdown

---

## 1. List Format

### Objectives

- Resolve the clipping issue in the PDF Viewer.
- Ensure that PDF documents can be viewed correctly on desktop and mobile devices.
- Understand the difference between PDF generation and PDF rendering.
- Understand the relationship between PDF page width and container width.
- Review document management using standard Markdown syntax.

### Work Completed Today

- Investigated the clipping issue in the Shiori PDF Viewer.
- Confirmed that the issue occurred on both desktop and mobile devices.
- Opened the original PDF file and confirmed that it displayed correctly.
- Investigated the Viewer rendering layer instead of focusing only on PDF generation.
- Reviewed the CSS configuration of the PDF rendering component.
- Identified `overflow-hidden` as one of the causes of the clipping issue.
- Investigated the PDF page width calculation.
- Confirmed that the calculation was based on `window.innerWidth`.
- Identified a possible mismatch between viewport width and actual container width.
- Removed `overflow-hidden`.
- Applied `overflow-x-auto`.
- Centered the PDF page.
- Considered calculating page width using the actual container width.
- Confirmed that PDF documents displayed correctly on desktop and mobile devices.
- Reviewed the importance of standard Markdown syntax.
- Examined the difference between custom bullet symbols and standard Markdown lists.
- Considered gradually migrating existing development records to standard Markdown formatting.

---

## 2. Problem and Root Cause

### Observed Problem

The original PDF file was valid, but part of the page was clipped inside the Shiori PDF Viewer.

### Initial Assumptions

- Markdown-to-PDF conversion issue
- PDF generation library issue
- Corrupted PDF file

### Findings

- Content was clipped by `overflow-hidden`.
- PDF page width did not accurately reflect the parent container width.
- Page width calculation depended on `window.innerWidth`.

---

## 3. Core Technical Concepts

### overflow-hidden

Hides content that extends beyond the boundaries of its container.

When used with large content such as PDF pages, it can make parts of the content inaccessible.

### overflow-x-auto

Allows horizontal scrolling when content exceeds the available container width.

It is useful for PDF pages, wide tables, and other large content.

### window.innerWidth

Returns the width of the browser viewport.

It does not directly represent the width available inside an individual component.

### clientWidth

Returns the inner width of a DOM element.

It can be used to implement responsive layouts based on the actual container width.

### Standard Markdown Syntax

Standard Markdown lists normally use `-`, `*`, or `+`.

Using standard syntax helps Markdown parsers recognize the semantic structure of a document.

---

## 4. Rendering Architecture

PDF File
↓
PDF Rendering Process
↓
PDF Page
↓
Viewer Container
↓
CSS Layout
↓
User Interface

Even when the PDF file is valid, incorrect container sizing or CSS configuration can cause rendering problems.

---

## 5. Results

- Resolved the PDF Viewer clipping issue.
- Enabled horizontal scrolling.
- Centered the PDF page.
- Confirmed correct display on desktop and mobile devices.
- Understood the importance of investigating generation and rendering separately.
- Established a preference for standard Markdown formatting.

---

## 6. Future Tasks

- Consider implementing page width calculation based on the actual container width.
- Study responsive resizing using ResizeObserver.
- Gradually migrate existing records to standard Markdown formatting.
- Continue improving the responsive behavior of the PDF Viewer.

---

## 7. Documentation Notes

The original development records do not contain exact modified file names or complete source code.

Container-based width calculation was considered but was not documented as a completed implementation.

ResizeObserver is a suggested topic for future study.
