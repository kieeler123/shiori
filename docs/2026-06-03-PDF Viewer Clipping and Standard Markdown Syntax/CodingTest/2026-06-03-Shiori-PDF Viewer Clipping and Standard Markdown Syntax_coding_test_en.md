# Shiori Coding Test

- Development Date: 2026-06-03
- Topic: CSS Overflow / DOM / React / Markdown
- Difficulty: Beginner to Intermediate
- Category: Additional Practice Exercises

---

## Problem 01. Fix PDF Clipping

### Difficulty

Level 1 — CSS Debugging

### Problem

Part of the PDF page is clipped in the following code.

```html
<div class="viewer">
  <div class="pdf-page">PDF Content</div>
</div>
```

```css
.viewer {
  width: 100%;
  overflow: hidden;
}

.pdf-page {
  width: 800px;
}
```

### Requirements

- Do not clip the PDF content.
- Enable horizontal scrolling when the page exceeds the container width.
- Center the page when sufficient space is available.

<details>
<summary>Sample Solution</summary>

```css
.viewer {
  width: 100%;
  overflow-x: auto;
}

.pdf-page {
  width: 800px;
  margin-inline: auto;
}
```

### Explanation

overflow-x: auto enables horizontal scrolling when the available width is insufficient.

margin-inline: auto centers the page when additional horizontal space is available.

</details>

---

## Problem 02. Calculate PDF Page Width

### Difficulty

Level 2 — TypeScript

### Problem

Implement a function that calculates the appropriate PDF page width using the container width, original PDF width, and horizontal padding.

### Requirements

- Do not exceed the original PDF width.
- Do not exceed the available container width.
- Never return a negative width.
- Handle invalid numeric values.

### Starter Code

```typescript
function calculatePageWidth(
  containerWidth: number,
  originalWidth: number,
  padding: number = 16,
): number {
  // TODO
  return 0;
}
```

### Test Cases

```typescript
console.assert(calculatePageWidth(1000, 800) === 800);

console.assert(calculatePageWidth(600, 800) === 568);

console.assert(calculatePageWidth(20, 800) === 0);

console.assert(calculatePageWidth(NaN, 800) === 0);
```

<details>
<summary>Sample Solution</summary>

```typescript
function calculatePageWidth(
  containerWidth: number,
  originalWidth: number,
  padding: number = 16,
): number {
  if (
    !Number.isFinite(containerWidth) ||
    !Number.isFinite(originalWidth) ||
    !Number.isFinite(padding) ||
    containerWidth <= 0 ||
    originalWidth <= 0 ||
    padding < 0
  ) {
    return 0;
  }

  const availableWidth = Math.max(0, containerWidth - padding * 2);

  return Math.min(availableWidth, originalWidth);
}
```

### Explanation

Math.max() prevents the calculated width from becoming negative.

Math.min() prevents the displayed page from exceeding its original width.

</details>

---

## Problem 03. Observe Container Width

### Difficulty

Level 3 — React / TypeScript

### Problem

Implement a component that updates its state whenever the container width changes using ResizeObserver.

### Requirements

- Reference the DOM element using useRef.
- Manage the container width using useState.
- Register ResizeObserver using useEffect.
- Disconnect the observer when the component unmounts.

<details>
<summary>Sample Solution</summary>

```tsx
import { useEffect, useRef, useState } from "react";

export default function PdfViewerPractice() {
  const containerRef = useRef<HTMLDivElement>(null);

  const [width, setWidth] = useState(0);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const updateWidth = () => {
      setWidth(container.clientWidth);
    };

    updateWidth();

    const observer = new ResizeObserver(updateWidth);

    observer.observe(container);

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        overflowX: "auto",
      }}
    >
      <p>Container width: {width}px</p>

      <div
        style={{
          width: Math.min(width, 800),
          marginInline: "auto",
          background: "#eee",
        }}
      >
        PDF Preview
      </div>
    </div>
  );
}
```

### Explanation

useRef maintains a reference to the DOM element.

ResizeObserver monitors changes in the container dimensions.

The cleanup function disconnects the observer when the component unmounts, preventing unnecessary observation.

This component is a layout exercise and does not use an actual PDF rendering library.

</details>

---

## Self-Assessment

- [ ] I can explain overflow-hidden.
- [ ] I can use overflow-x-auto appropriately.
- [ ] I understand the difference between window.innerWidth and clientWidth.
- [ ] I can calculate width based on a container.
- [ ] I can reference DOM elements using useRef.
- [ ] I can register and disconnect ResizeObserver.
- [ ] I can distinguish PDF file issues from rendering issues.

---

## Notes

These exercises were created for additional practice based on the original development session.

They are not the actual source code implemented on that date.
