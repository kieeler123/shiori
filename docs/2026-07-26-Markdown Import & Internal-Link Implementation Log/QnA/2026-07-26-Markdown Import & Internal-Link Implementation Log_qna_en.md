# Shiori Technical Questions and Answers

- Development Date: 2026-07-26
- Topic: Markdown Import / Internal Link / Resolver
- Purpose: Technical Review and Interview Preparation

---

## Q1. Why did Markdown links fail after import?

<details>
<summary>Answer and Explanation</summary>

Markdown relative links were interpreted as ordinary browser-relative URLs.

The application navigated to routes that did not exist in React Router and was redirected to the main page by the catch-all route.

Markdown file paths and application routes are different, so a link-resolution mechanism was required.

</details>

---

## Q2. Why was source_filename added?

<details>
<summary>Answer and Explanation</summary>

It was added to preserve the original imported Markdown filename in the database.

This allows a `.md` link to resolve to another Shiori log originating from the corresponding file.

</details>

---

## Q3. Why was source_filename insufficient?

<details>
<summary>Answer and Explanation</summary>

Multiple Markdown files attached to one log are not separate logs.

For example, when GENERAL.md, JLPT.md, and JLPT-ANSWER.md belong to the same log, their targets must be resolved using attachment.name.

</details>

---

## Q4. What caused Markdown target not found?

<details>
<summary>Answer and Explanation</summary>

LogContentRenderer searched for `.md` link targets using dbFindBySourceFilename().

However, the actual target was an attachment belonging to the current log.

The search mechanism did not match the target's data structure.

</details>

---

## Q5. How was the detail-page link problem resolved?

<details>
<summary>Answer and Explanation</summary>

The resolver was changed to search the current log's attachments first.

When a matching attachment exists, it navigates to:

```text
/logs/:logId/attachments/:attachmentId/markdown
```

Only when no matching attachment exists does it fall back to a source_filename lookup.

</details>

---

## Q6. What is the responsibility of MarkdownViewerPage?

<details>
<summary>Answer and Explanation</summary>

It displays Markdown attachments and handles navigation between attachments belonging to the same log.

It extracts the filename from a relative link, compares it with attachment.name, and retrieves the corresponding attachment.id.

The attachment ID is then used to navigate through the React Router Viewer route.

</details>

---

## Q7. How are .md#anchor links handled?

<details>
<summary>Answer and Explanation</summary>

The link is separated into a filename and an anchor.

After the destination Markdown has finished rendering, document.getElementById() retrieves the target heading.

If the element exists, scrollIntoView() moves the viewport to it.

</details>

---

## Q8. Why is rehype-slug required?

<details>
<summary>Answer and Explanation</summary>

It generates IDs for Markdown headings.

Anchor links reference DOM element IDs, so headings need corresponding IDs before anchor navigation can work.

</details>

---

## Q9. How were relative image paths handled?

<details>
<summary>Answer and Explanation</summary>

Local image paths in Markdown and HTML were matched against attachments belonging to the current log.

A Supabase Storage Signed URL was generated for the matching image.

The existing mechanism that replaces image paths before rendering was preserved.

</details>

---

## Q10. What is the final link-resolution priority?

<details>
<summary>Answer and Explanation</summary>

The detail page uses the following order:

1. Attachments belonging to the current log.
2. Another log identified by source_filename.

The Markdown Viewer primarily searches Markdown attachments belonging to the current log.

</details>

---

## Q11. What is the difference between source_filename and attachment.name?

<details>
<summary>Answer and Explanation</summary>

source_filename represents the original filename of Markdown imported as log content.

attachment.name represents the filename of an individual attachment.

They may contain identical filenames, but their data structures and search targets are different.

</details>

---

## Q12. What is the difference between remark-gfm and rehype-raw?

<details>
<summary>Answer and Explanation</summary>

remark-gfm supports GitHub Flavored Markdown features such as tables, strikethrough, and task lists.

rehype-raw parses HTML embedded in Markdown.

Extending Markdown syntax and parsing HTML are different responsibilities.

</details>

---

## Q13. What are the benefits of separating resolver responsibilities?

<details>
<summary>Answer and Explanation</summary>

It makes the search targets and processing responsibilities explicit.

Separating log lookup from attachment lookup reduces the likelihood of using an incorrect resolution mechanism.

It also makes future link types easier to introduce without unnecessarily affecting existing features.

</details>

---

## Q14. How should a link-resolution problem be debugged?

<details>
<summary>Answer and Explanation</summary>

Inspect the following information in sequence:

1. Original href.
2. Parsed filename.
3. Anchor.
4. Current log attachments.
5. Matched attachment.id.
6. source_filename lookup result.
7. Final navigate() path.
8. Rendered DOM elements.

The objective is to identify the exact processing stage where the target becomes unavailable.

</details>

---

## Q15. What precautions are necessary when using rehype-raw?

<details>
<summary>Answer and Explanation</summary>

Processing HTML from untrusted Markdown may introduce unsafe elements or attributes.

HTML sanitization and URL validation should be considered.

A library such as rehype-sanitize may be used as part of the solution.

This is an additional study topic, not a security implementation confirmed in the original development record.

</details>

---

## Interview Answer

I improved Markdown import and internal navigation in Shiori.

Initially, relative Markdown links were interpreted as ordinary URLs, causing the application to navigate to invalid routes.

I discovered that Markdown imported as log content and Markdown stored as attachments required different resolution mechanisms.

I changed the detail-page resolver to search attachments belonging to the current log first and fall back to source_filename lookup only when necessary.

The Markdown Viewer was responsible for navigation between attachments within the same log.

I also supported heading IDs and anchor navigation using rehype-slug.

This experience taught me the importance of separating responsibilities according to the underlying data structure.
