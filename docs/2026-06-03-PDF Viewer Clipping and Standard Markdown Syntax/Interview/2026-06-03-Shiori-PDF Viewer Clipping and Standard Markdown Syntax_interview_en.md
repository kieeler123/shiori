# Shiori Technical Questions and Answers

- Development Date: 2026-06-03
- Topic: PDF Viewer / CSS / Markdown
- Purpose: Technical Review and Interview Preparation

---

## Q1. What did you develop today?

<details>
<summary>Answer and Explanation</summary>

I investigated a clipping issue in the Shiori PDF Viewer and corrected its CSS and layout configuration.

I also reviewed document management using standard Markdown syntax.

</details>

---

## Q2. How did you confirm that the original PDF file was valid?

<details>
<summary>Answer and Explanation</summary>

I opened the original PDF file outside the Shiori Viewer and confirmed that it displayed correctly.

This allowed me to focus on the Viewer rendering layer instead of the PDF generation process.

</details>

---

## Q3. What is overflow-hidden?

<details>
<summary>Answer and Explanation</summary>

It is a CSS setting that hides content extending beyond the boundaries of its container.

When a PDF page is wider than its parent container, parts of the page may become inaccessible.

</details>

---

## Q4. Why did you use overflow-x-auto?

<details>
<summary>Answer and Explanation</summary>

I used it to enable horizontal scrolling when the PDF page exceeded the available container width.

Instead of simply clipping the content, the Viewer allows users to scroll to the remaining areas.

</details>

---

## Q5. What is window.innerWidth?

<details>
<summary>Answer and Explanation</summary>

It is a browser property that returns the width of the viewport.

It does not directly represent the width of an individual component or parent container.

</details>

---

## Q6. What problems can occur when width calculation depends only on window.innerWidth?

<details>
<summary>Answer and Explanation</summary>

The calculation may not accurately reflect sidebars, margins, padding, or parent container dimensions.

As a result, the PDF page may become wider than the actual available display area.

</details>

---

## Q7. What is clientWidth?

<details>
<summary>Answer and Explanation</summary>

It is a DOM property that returns the inner width of an element.

It includes padding but excludes borders, margins, and vertical scrollbars.

It can be used to calculate layouts based on actual container dimensions.

</details>

---

## Q8. What is ResizeObserver?

<details>
<summary>Answer and Explanation</summary>

ResizeObserver is a browser API that monitors changes in the dimensions of DOM elements.

It can detect container size changes caused by opening or closing a sidebar, even when the browser viewport remains unchanged.

Its implementation was not confirmed in the original development record. It is included as an additional study topic.

</details>

---

## Q9. What is the difference between PDF generation and PDF rendering?

<details>
<summary>Answer and Explanation</summary>

PDF generation creates a PDF file from source documents or data.

PDF rendering processes an existing PDF file and displays its contents on the screen.

A valid PDF file may still be displayed incorrectly if the rendering layer has problems.

</details>

---

## Q10. Why should standard Markdown syntax be used?

<details>
<summary>Answer and Explanation</summary>

Standard syntax allows Markdown parsers to recognize the semantic structure of documents.

For example, using `-` instead of a custom `●` symbol allows the content to be interpreted as a standard Markdown list.

However, standard Markdown syntax alone does not guarantee that every PDF conversion issue will be resolved.

</details>

---

## Q11. How should a UI rendering issue be investigated?

<details>
<summary>Answer and Explanation</summary>

1. Reproduce the issue.
2. Verify the original data.
3. Identify the affected environments.
4. Investigate the rendering process.
5. Inspect CSS and parent layouts.
6. Review width and height calculations.
7. Verify the result across multiple screen sizes.

The goal is to isolate the affected processing layer rather than relying only on assumptions.

</details>

---

## Q12. What was the most important lesson from this development session?

<details>
<summary>Answer and Explanation</summary>

A visual problem does not necessarily indicate a problem with the original file or data.

Separating data generation, rendering, CSS, and layout makes debugging more systematic and effective.

</details>

---

## Interview Answer

I investigated a clipping issue in the Shiori PDF Viewer.

Initially, I suspected the PDF generation process. However, after confirming that the original PDF file was valid, I focused on the Viewer rendering layer and CSS configuration.

I identified overflow-hidden and page width calculation as contributing factors.

I improved the layout by applying overflow-x-auto and centering the PDF page. I then confirmed that the document displayed correctly on both desktop and mobile devices.

This experience taught me the importance of separating data generation from rendering when debugging application issues.
