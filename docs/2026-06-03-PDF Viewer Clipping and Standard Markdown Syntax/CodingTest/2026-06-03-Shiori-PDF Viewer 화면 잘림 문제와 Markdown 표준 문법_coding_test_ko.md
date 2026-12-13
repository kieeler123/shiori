# Shiori 코딩테스트

- 개발일: 2026-06-03
- 주제: CSS Overflow / DOM / React / Markdown
- 난이도: 초급부터 중급
- 분류: 추가 복습용 구현 과제

---

## Problem 01. PDF 화면 잘림 문제 수정

### 난이도

Level 1 — CSS 디버깅

### 문제

다음 코드에서는 PDF 페이지의 일부가 잘려 표시된다.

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

### 요구사항

- PDF 콘텐츠가 잘리지 않도록 한다.
- 페이지가 컨테이너보다 크면 가로 스크롤이 가능하도록 한다.
- 충분한 공간이 있다면 페이지를 중앙 정렬한다.

<details>
<summary>모범 답안</summary>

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

### 해설

overflow-x: auto는 가로 공간이 부족할 경우 스크롤을 가능하게 한다.

margin-inline: auto는 사용 가능한 가로 여백이 있을 때 페이지를 중앙에 배치한다.

</details>

---

## Problem 02. PDF 페이지 너비 계산 함수 구현

### 난이도

Level 2 — TypeScript

### 문제

컨테이너 너비, PDF 원본 너비, 좌우 여백을 전달받아 적절한 페이지 너비를 반환하는 함수를 구현한다.

### 요구사항

- PDF 원본 너비를 초과하지 않는다.
- 컨테이너의 사용 가능한 너비를 초과하지 않는다.
- 음수를 반환하지 않는다.
- 잘못된 숫자 입력을 처리한다.

### 시작 코드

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

### 테스트 케이스

```typescript
console.assert(calculatePageWidth(1000, 800) === 800);

console.assert(calculatePageWidth(600, 800) === 568);

console.assert(calculatePageWidth(20, 800) === 0);

console.assert(calculatePageWidth(NaN, 800) === 0);
```

<details>
<summary>모범 답안</summary>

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

### 해설

Math.max()는 계산 결과가 음수가 되는 것을 방지한다.

Math.min()은 PDF 페이지가 원본 너비를 초과하지 않도록 한다.

</details>

---

## Problem 03. 컨테이너 너비 변경 감지

### 난이도

Level 3 — React / TypeScript

### 문제

ResizeObserver를 활용하여 컨테이너 너비가 변경될 때 state를 갱신하는 컴포넌트를 구현한다.

### 요구사항

- useRef로 DOM 요소를 참조한다.
- useState로 컨테이너 너비를 관리한다.
- useEffect에서 ResizeObserver를 등록한다.
- 컴포넌트가 제거될 때 감시를 해제한다.

<details>
<summary>모범 답안</summary>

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

### 해설

useRef는 DOM 요소에 대한 참조를 유지한다.

ResizeObserver는 컨테이너 크기 변경을 감시한다.

useEffect의 클린업 함수에서 observer.disconnect()를 호출하여 불필요한 감시가 남는 것을 방지한다.

이 컴포넌트는 실제 PDF 렌더링 라이브러리를 사용하지 않는 레이아웃 연습용 예제이다.

</details>

---

## 자기 평가

- [ ] overflow-hidden의 동작을 설명할 수 있다.
- [ ] overflow-x-auto를 적절하게 사용할 수 있다.
- [ ] window.innerWidth와 clientWidth의 차이를 설명할 수 있다.
- [ ] 컨테이너 기준 너비 계산 함수를 구현할 수 있다.
- [ ] useRef로 DOM 요소를 참조할 수 있다.
- [ ] ResizeObserver를 등록하고 해제할 수 있다.
- [ ] PDF 파일 문제와 렌더링 문제를 구분할 수 있다.

---

## 주의 사항

이 문제들은 당시 개발 내용을 바탕으로 새롭게 작성한 추가 복습용 과제이다.

당일 실제 구현한 소스코드는 아니다.
