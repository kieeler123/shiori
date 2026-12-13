# Shiori Coding Test

- Development Date: 2026-07-26
- Topic: Markdown Link / Resolver / DOM
- Difficulty: Beginner to Intermediate
- Category: Additional Practice Exercises

---

## Problem 01. Parse Markdown Links

### Difficulty

Level 1 — TypeScript / String

### Problem

Implement a function that separates a Markdown relative link into a filename and an anchor.

### Requirements

- Extract the filename from a relative path.
- Extract the anchor after `#`.
- Return null when no anchor exists.
- Support links within the current document.
- Handle URL-encoded strings.
- Prevent malformed encoding from causing an exception.

### Starter Code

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

### Expected Results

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
<summary>Sample Solution</summary>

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

### Explanation

indexOf() locates the first `#` character.

slice() separates the file path from the anchor.

split() and pop() extract the final filename from the path.

try-catch prevents malformed URL encoding from causing an unhandled exception.

This function is intended for local Markdown link parsing practice.

External URLs and query strings require separate classification.

</details>

---

## Problem 02. Implement an Attachment-First Resolver

### Difficulty

Level 2 — TypeScript / Array / Async

### Problem

Implement a function that searches the current log's attachments first and searches another log only when no attachment matches.

### Requirements

- Search attachments first.
- Find an attachment with a matching filename.
- Do not query the database when an attachment matches.
- Search another log when no attachment matches.
- Return not-found when neither search finds a target.

### Starter Code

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
<summary>Sample Solution</summary>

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

### Explanation

find() searches attachments belonging to the current log.

An early return prevents unnecessary database queries when an attachment matches.

Passing findLog as a dependency allows the resolver to be tested without connecting to an actual database.

### Test Example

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

### Notes

This example uses exact filename matching.

Resolving ambiguity between duplicate filenames is an additional exercise.

Database communication failures should be distinguished from a genuine not-found result.

</details>

---

## Problem 03. Navigate to a Markdown Anchor

### Difficulty

Level 3 — DOM / React

### Problem

Implement a function that receives an anchor and scrolls to its corresponding heading.

### Requirements

- Handle empty anchors.
- Search for the target DOM element.
- Scroll only when the target exists.
- Return false when the target does not exist.

### Starter Code

```typescript
function scrollToAnchor(anchor: string | null): boolean {
  // TODO
  return false;
}
```

<details>
<summary>Sample Solution</summary>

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

### React Usage Example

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

### Explanation

getElementById() retrieves the target heading.

scrollIntoView() is called only when the element exists.

In React, anchor navigation must occur after the destination Markdown has been rendered.

This example assumes that content and loading state correspond to the actual rendered document.

Asynchronous rendering may require an additional rendering-completion mechanism.

</details>

---

## Self-Assessment

- [ ] I can extract filenames from relative links.
- [ ] I can separate filenames and anchors.
- [ ] I can search arrays using find().
- [ ] I can use async / await.
- [ ] I can explain early returns.
- [ ] I can implement fallback logic.
- [ ] I can retrieve DOM elements by ID.
- [ ] I can explain useEffect dependencies.
- [ ] I can separate resolver responsibilities according to data structures.

---

## Notes

These exercises were created for additional practice based on the original development session.

They are not the actual Shiori source code.

The test examples describe expected behavior and are not verified execution results.
