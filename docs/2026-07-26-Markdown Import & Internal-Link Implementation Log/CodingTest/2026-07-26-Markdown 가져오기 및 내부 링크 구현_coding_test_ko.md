# Shiori 코딩테스트

- 개발일: 2026-07-26
- 주제: Markdown Link / Resolver / DOM
- 난이도: 초급부터 중급
- 분류: 추가 복습용 구현 과제

---

## Problem 01. Markdown 링크 분석

### 난이도

Level 1 — TypeScript / 문자열

### 문제

Markdown 상대 링크를 전달받아 파일명과 anchor를 분리하는 함수를 구현한다.

### 요구사항

- 상대 경로에서 파일명을 추출한다.
- `#` 이후의 문자열을 anchor로 추출한다.
- anchor가 존재하지 않으면 null을 반환한다.
- 현재 문서 내부 링크도 처리한다.
- URL 인코딩된 문자열을 처리한다.
- 잘못된 인코딩으로 인해 예외가 발생하지 않도록 한다.

### 시작 코드

```typescript
type ParsedLink = {
  filename: string;
  anchor: string | null;
};

function parseMarkdownLink(href: string): ParsedLink {
  // TODO

  return {
    filename: "",
    anchor: null,
  };
}
```

### 예상 결과

```typescript
parseMarkdownLink("./JLPT.md#grammar");

// {
//   filename: "JLPT.md",
//   anchor: "grammar"
// }

parseMarkdownLink("../docs/GENERAL.md");

// {
//   filename: "GENERAL.md",
//   anchor: null
// }

parseMarkdownLink("#section-1");

// {
//   filename: "",
//   anchor: "section-1"
// }
```

<details>
<summary>모범 답안</summary>

```typescript
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseMarkdownLink(href: string): ParsedLink {
  const hashIndex = href.indexOf("#");

  const path = hashIndex === -1 ? href : href.slice(0, hashIndex);

  const rawAnchor = hashIndex === -1 ? "" : href.slice(hashIndex + 1);

  const normalizedPath = path.replace(/\\/g, "/");

  const filename = safeDecode(normalizedPath.split("/").pop() ?? "");

  return {
    filename,
    anchor: rawAnchor ? safeDecode(rawAnchor) : null,
  };
}
```

### 해설

indexOf()를 사용해 첫 번째 `#`의 위치를 찾는다.

slice()를 이용해 파일 경로와 anchor를 분리한다.

split()과 pop()을 사용해 경로의 마지막 파일명을 추출한다.

decodeURIComponent()에서 오류가 발생할 경우를 대비해 try-catch를 사용한다.

이 함수는 로컬 Markdown 링크 분석을 연습하기 위한 예제이다.

외부 URL과 쿼리 문자열은 별도의 처리 과정에서 분류해야 한다.

</details>

---

## Problem 02. 첨부파일 우선 Resolver 구현

### 난이도

Level 2 — TypeScript / 배열 / 비동기

### 문제

현재 로그의 첨부파일을 먼저 검색하고, 대상이 존재하지 않을 때만 다른 로그를 검색하는 함수를 구현한다.

### 요구사항

- attachments를 우선 검색한다.
- 파일명이 일치하는 첨부파일을 찾는다.
- 첨부파일이 존재하면 DB 검색을 실행하지 않는다.
- 첨부파일이 존재하지 않을 때 다른 로그를 검색한다.
- 두 검색 모두 실패하면 not-found를 반환한다.

### 시작 코드

```typescript
type Attachment = {
  id: string;
  name: string;
};

type Log = {
  id: string;
  source_filename: string;
};

type ResolveResult =
  | { type: "attachment"; id: string }
  | { type: "log"; id: string }
  | { type: "not-found" };

async function resolveMarkdownTarget(
  filename: string,
  attachments: Attachment[],
  findLog: (filename: string) => Promise<Log | null>,
): Promise<ResolveResult> {
  // TODO

  return { type: "not-found" };
}
```

<details>
<summary>모범 답안</summary>

```typescript
async function resolveMarkdownTarget(
  filename: string,
  attachments: Attachment[],
  findLog: (filename: string) => Promise<Log | null>,
): Promise<ResolveResult> {
  if (!filename.trim()) {
    return { type: "not-found" };
  }

  const attachment = attachments.find((item) => item.name === filename);

  if (attachment) {
    return {
      type: "attachment",
      id: attachment.id,
    };
  }

  const log = await findLog(filename);

  if (log) {
    return {
      type: "log",
      id: log.id,
    };
  }

  return { type: "not-found" };
}
```

### 해설

find()를 사용해 현재 로그의 첨부파일을 검색한다.

대상이 존재하면 조기 return을 실행한다.

이를 통해 불필요한 DB 검색을 방지할 수 있다.

findLog를 인자로 전달받는 구조를 사용하면 실제 데이터베이스에 연결하지 않고도 테스트할 수 있다.

### 테스트 예제

```typescript
async function testResolver() {
  let lookupCount = 0;

  const attachments = [
    {
      id: "attachment-1",
      name: "GENERAL.md",
    },
  ];

  const findLog = async (filename: string): Promise<Log | null> => {
    lookupCount++;

    return filename === "JLPT.md"
      ? {
          id: "log-1",
          source_filename: filename,
        }
      : null;
  };

  const first = await resolveMarkdownTarget("GENERAL.md", attachments, findLog);

  console.assert(first.type === "attachment");
  console.assert(lookupCount === 0);

  const second = await resolveMarkdownTarget("JLPT.md", attachments, findLog);

  console.assert(second.type === "log");
  console.assert(lookupCount === 1);

  const third = await resolveMarkdownTarget("UNKNOWN.md", attachments, findLog);

  console.assert(third.type === "not-found");
  console.assert(lookupCount === 2);
}

testResolver();
```

### 주의 사항

이 예제에서는 파일명이 완전히 일치하는 경우를 기준으로 검색한다.

동일한 이름의 파일이 여러 개 존재할 때의 처리는 추가 과제로 남긴다.

DB 통신 오류와 실제로 검색 대상이 존재하지 않는 경우는 구분해야 한다.

</details>

---

## Problem 03. Markdown anchor 이동 구현

### 난이도

Level 3 — DOM / React

### 문제

anchor를 전달받아 해당 제목으로 스크롤하는 함수를 구현한다.

### 요구사항

- 비어 있는 anchor를 처리한다.
- 대상 DOM 요소를 검색한다.
- 대상 요소가 존재하는 경우에만 스크롤한다.
- 대상 요소가 존재하지 않으면 false를 반환한다.

### 시작 코드

```typescript
function scrollToAnchor(anchor: string | null): boolean {
  // TODO
  return false;
}
```

<details>
<summary>모범 답안</summary>

```typescript
function scrollToAnchor(anchor: string | null): boolean {
  if (!anchor) {
    return false;
  }

  const id = anchor.startsWith("#") ? anchor.slice(1) : anchor;

  if (!id) {
    return false;
  }

  const target = document.getElementById(id);

  if (!target) {
    return false;
  }

  target.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });

  return true;
}
```

### React 활용 예제

```tsx
import { useEffect } from "react";

type Props = {
  content: string;
  anchor: string | null;
  isLoading: boolean;
};

function useMarkdownAnchor({ content, anchor, isLoading }: Props) {
  useEffect(() => {
    if (isLoading || !anchor) {
      return;
    }

    scrollToAnchor(anchor);
  }, [content, anchor, isLoading]);
}
```

### 해설

getElementById()를 사용해 대상 제목을 검색한다.

대상 요소가 존재할 때만 scrollIntoView()를 실행한다.

React에서는 대상 Markdown의 렌더링이 완료된 후 실행해야 한다.

이 예제는 content와 로딩 상태가 실제 렌더링된 문서에 대응한다는 것을 전제로 한다.

비동기 렌더링을 사용하는 경우 렌더링 완료를 확인하는 추가 처리가 필요할 수 있다.

</details>

---

## 자기 평가

- [ ] 상대 링크에서 파일명을 추출할 수 있다.
- [ ] 파일명과 anchor를 분리할 수 있다.
- [ ] find()를 사용해 배열을 검색할 수 있다.
- [ ] async / await를 사용할 수 있다.
- [ ] 조기 return의 목적을 설명할 수 있다.
- [ ] Fallback 로직을 구현할 수 있다.
- [ ] DOM ID를 이용해 요소를 검색할 수 있다.
- [ ] useEffect의 의존성 배열을 설명할 수 있다.
- [ ] 데이터 구조에 따라 Resolver의 책임을 분리할 수 있다.

---

## 주의 사항

이 문제들은 당시 개발 내용을 바탕으로 새롭게 작성한 복습용 과제이다.

실제 Shiori에 구현한 소스코드는 아니다.

테스트 예제는 예상 동작을 설명하기 위한 것이며 실행 완료된 테스트 결과가 아니다.
