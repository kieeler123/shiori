# Shiori コーディングテスト

- 開発日：2026-06-03
- テーマ：CSS Overflow / DOM / React / Markdown
- 難易度：初級から中級
- 分類：復習用実装課題

---

## Problem 01. PDF の表示切れを修正する

### 難易度

Level 1 — CSS Debugging

### 問題

次のコードでは、PDF ページの一部が切れて表示される。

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

### 要件

- PDF ページの内容を切り取らない。
- コンテナより大きい場合は横方向にスクロールできるようにする。
- コンテナに十分な幅がある場合は中央に配置する。

<details>
<summary>模範解答</summary>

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

### 解説

overflow-x: auto を使用することで、横幅が不足する場合にスクロールできる。

margin-inline: auto は、利用可能な余白がある場合にページを中央に配置する。

</details>

---

## Problem 02. PDF ページ幅を計算する

### 難易度

Level 2 — TypeScript

### 問題

コンテナの幅、PDF の元の幅、左右の余白を受け取り、適切なページ幅を返す関数を実装する。

### 要件

- PDF の元の幅を超えない。
- コンテナの利用可能な幅を超えない。
- 負の値を返さない。
- 無効な数値を処理する。

### スターターコード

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

### テストケース

```typescript
console.assert(calculatePageWidth(1000, 800) === 800);

console.assert(calculatePageWidth(600, 800) === 568);

console.assert(calculatePageWidth(20, 800) === 0);

console.assert(calculatePageWidth(NaN, 800) === 0);
```

<details>
<summary>模範解答</summary>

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

### 解説

Math.max() は負の幅を防ぐために使用する。

Math.min() は PDF の元の幅を超えないようにするために使用する。

</details>

---

## Problem 03. コンテナの幅を監視する

### 難易度

Level 3 — React / TypeScript

### 問題

ResizeObserver を使用して、コンテナの幅が変更されたときに state を更新するコンポーネントを実装する。

### 要件

- useRef で DOM 要素を参照する。
- useState でコンテナ幅を管理する。
- useEffect で ResizeObserver を登録する。
- アンマウント時に監視を解除する。

<details>
<summary>模範解答</summary>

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

### 解説

useRef は DOM 要素への参照を保持する。

ResizeObserver はコンテナのサイズ変更を監視する。

useEffect のクリーンアップ処理で監視を解除することにより、不要な監視処理が残ることを防ぐ。

この例は PDF レンダリングライブラリを使用しないレイアウト練習用のコンポーネントである。

</details>

---

## 自己評価

- [ ] overflow-hidden の動作を説明できる。
- [ ] overflow-x-auto を適切に使用できる。
- [ ] window.innerWidth と clientWidth の違いを説明できる。
- [ ] コンテナ幅を基準とした計算ができる。
- [ ] useRef で DOM 要素を参照できる。
- [ ] ResizeObserver の登録と解除ができる。
- [ ] 元の PDF と表示処理の問題を区別できる。

---

## 注意事項

これらの問題は当日の開発内容を基に作成した追加学習用の課題である。

当日に実装した実際のソースコードではない。
