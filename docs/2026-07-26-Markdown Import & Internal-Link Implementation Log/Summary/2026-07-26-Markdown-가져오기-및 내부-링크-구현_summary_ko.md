# Shiori 개발 기록

- 개발일: 2026-07-26
- 프로젝트: Shiori(시오리)
- 주제: Markdown 가져오기, 내부 링크 및 첨부파일 간 이동
- 분류: React / TypeScript / Supabase / Markdown / Routing

---

## 1. 리스트 형식

### 목적

- Markdown 파일을 시오리에 가져오면서 본문, 표, 링크, 이미지를 정상적으로 표시한다.
- 하나의 로그에 첨부된 여러 Markdown 파일이 상대 링크를 통해 서로 이동할 수 있도록 한다.
- Markdown을 로그 본문으로 가져온 경우와 첨부 Markdown으로 열람하는 경우를 모두 지원한다.
- 원본 Markdown의 문서 구조와 링크 관계를 유지한다.
- 상세페이지와 Markdown Viewer의 역할을 명확하게 분리한다.

### 오늘 진행한 작업

- `MarkdownImportButton`의 Markdown 가져오기 흐름을 확인했다.
- Markdown 파일과 관련 이미지를 함께 선택하고 `importMarkdownAssets`에서 업로드하는 구조를 정리했다.
- `LogEditor`에서 가져온 Markdown을 `content`에 반영하는 구조를 확인했다.
- 원본 Markdown 파일명을 보존하기 위해 `source_filename`을 추가했다.
- `dbCreate`와 `dbUpdate`에 `source_filename` 저장 처리를 추가했다.
- `SELECT_DETAIL`에 `source_filename`을 추가했다.
- `shiori_items_v`에서 `source_filename`을 조회할 수 있도록 View 구조를 조정했다.
- `dbFindBySourceFilename()`을 추가해 원본 파일명으로 다른 로그를 찾을 수 있게 했다.
- `LogContentRenderer`에서 `react-markdown`, `remark-gfm`, `rehype-raw`, `rehype-slug`를 사용했다.
- GFM Markdown 표가 정상적으로 렌더링되도록 했다.
- `.md` 상대 링크가 일반 브라우저 상대 URL로 처리되지 않도록 링크 처리를 분리했다.
- 상세페이지에서는 현재 로그의 `attachments`를 먼저 검색하도록 링크 해석 순서를 변경했다.
- 첨부파일에서 대상을 찾지 못했을 때 `source_filename` 기반의 다른 로그 검색으로 fallback하도록 했다.
- `MarkdownViewerPage`가 현재 로그의 전체 첨부파일 목록을 유지하도록 했다.
- 링크 파일명과 `attachment.name`을 비교하여 대상 Markdown 첨부파일을 찾도록 구현했다.
- 대상 첨부파일의 `attachment.id`를 이용해 Viewer 경로로 이동하도록 했다.
- `GENERAL.md → JLPT.md → JLPT-ANSWER.md`와 같은 Markdown 첨부파일 간 이동을 구현했다.
- `.md#anchor` 링크를 지원하도록 파일명과 anchor를 분리했다.
- 현재 Markdown 문서 안의 `#anchor` 링크도 처리하도록 했다.
- `rehype-slug`를 사용해 Markdown heading에 anchor용 ID를 생성했다.
- Markdown의 로컬 이미지 경로를 첨부파일과 연결하고 Supabase Signed URL로 바꾸는 기존 기능을 유지했다.
- HTTP/HTTPS 외부 링크를 내부 Markdown 링크와 분리했다.
- 외부 링크는 새 탭에서 열도록 처리했다.
- 상세페이지에서 발생하던 `Markdown target not found` 문제를 조사했다.
- 상세페이지와 Viewer의 링크 해석 방식 차이가 문제의 원인임을 확인했다.
- 최종적으로 상세페이지와 Markdown Viewer의 resolver 역할을 분리해 전체 링크 흐름을 정상화했다.

---

## 2. 발생한 문제

### 문제 01. Markdown 상대 링크가 정상적으로 작동하지 않음

Markdown 내부의 상대 링크가 브라우저의 일반 상대 URL로 처리되고 있었다.

React Router에 존재하지 않는 경로로 이동하면서 catch-all 라우트에 의해 메인페이지로 돌아가는 문제가 발생했다.

### 문제 02. Markdown target not found

상세페이지에서는 `.md` 링크의 대상을 `source_filename`으로 검색하고 있었다.

그러나 실제 링크 대상은 별도의 로그가 아니라 현재 로그에 속한 첨부파일이었다.

### 문제 03. 상세페이지와 Viewer의 동작 불일치

상세페이지와 Markdown Viewer가 링크를 해석할 때 사용하는 데이터와 처리 방식이 달랐다.

그 결과 같은 링크라도 어느 화면에서 클릭하느냐에 따라 서로 다른 결과가 발생했다.

---

## 3. 두 가지 Markdown 관리 방식

| 항목      | 본문 가져오기   | 첨부 Markdown        |
| --------- | --------------- | -------------------- |
| 저장 단위 | 로그            | 첨부파일             |
| 본문      | content         | 첨부파일 내용        |
| 파일명    | source_filename | attachment.name      |
| 식별자    | log.id          | attachment.id        |
| 검색 대상 | 다른 로그       | 현재 로그의 첨부파일 |
| 표시 위치 | LogDetailPage   | MarkdownViewerPage   |

두 방식 모두 Markdown을 사용하지만 데이터 구조와 식별 방식은 서로 다르다.

---

## 4. 최종 처리 구조

```text
LogDetailPage
  ↓
LogContentRenderer
  ↓ .md 링크
현재 로그의 attachments 검색
  ├─ 찾은 경우
  │    ↓
  │  MarkdownViewerPage
  │
  └─ 찾지 못한 경우
       ↓
     dbFindBySourceFilename()
       ↓
     다른 로그의 상세페이지
```

```text
MarkdownViewerPage
  ↓
상대 링크 분석
  ↓
파일명과 anchor 분리
  ↓
attachment.name 검색
  ↓
attachment.id 획득
  ↓
React Router Viewer 경로로 이동
  ↓
Markdown 로딩 및 렌더링
  ↓
anchor가 있으면 해당 heading으로 이동
```

---

## 5. 핵심 기술

### react-markdown

Markdown을 분석하고 React 컴포넌트로 렌더링하는 라이브러리이다.

### remark-gfm

GitHub Flavored Markdown을 지원하는 플러그인이다.

표, 취소선, 체크리스트 등의 문법을 처리할 수 있다.

### rehype-raw

Markdown 내부에 포함된 HTML을 분석하는 플러그인이다.

신뢰할 수 없는 HTML을 처리할 때는 별도의 HTML 정제 등 보안 대책이 필요하다.

### rehype-slug

Markdown 제목에 ID를 생성하는 플러그인이다.

생성된 ID를 이용해 anchor 링크가 특정 제목을 가리킬 수 있도록 한다.

### React Router

React 애플리케이션 내부의 페이지 이동을 관리한다.

Markdown 상대 경로를 브라우저에 그대로 전달하는 대신 애플리케이션의 유효한 경로로 변환해야 한다.

### Resolver

링크나 식별자를 분석해 실제 이동 대상 또는 데이터를 찾는 처리 방식이다.

### Fallback

첫 번째 검색 방식으로 대상을 찾지 못했을 때 다른 검색 방식을 사용하는 구조이다.

### Signed URL

Supabase Storage에 저장된 파일에 일정 기간 접근할 수 있도록 생성된 서명付き URL이다.

---

## 6. 주요 컴포넌트 및 함수

| 이름                   | 역할                       |
| ---------------------- | -------------------------- |
| MarkdownImportButton   | Markdown 가져오기          |
| importMarkdownAssets   | 관련 이미지 업로드         |
| LogEditor              | 가져온 Markdown 본문 반영  |
| dbCreate               | 로그 생성                  |
| dbUpdate               | 로그 수정                  |
| SELECT_DETAIL          | 상세 조회 컬럼 지정        |
| shiori_items_v         | 로그 조회용 DB View        |
| dbFindBySourceFilename | 원본 파일명 기반 로그 검색 |
| LogContentRenderer     | 본문 렌더링 및 링크 해석   |
| MarkdownViewerPage     | 첨부 Markdown 표시 및 이동 |

---

## 7. 작업 결과

- Markdown 본문, 표, 이미지, 링크를 처리하는 구조를 정리했다.
- 본문으로 가져온 Markdown 간 링크 해석을 구현했다.
- 동일 로그에 첨부된 Markdown 간 이동을 구현했다.
- 상세페이지의 Markdown target not found 문제를 해결했다.
- 문서 간 링크와 문서 내부 anchor 이동을 지원했다.
- 기존 이미지 경로 해석 기능을 유지했다.
- 두 가지 Markdown 관리 방식을 함께 지원했다.
- 링크 해석 처리의 책임을 명확하게 분리했다.

---

## 8. 향후 과제

다음 항목은 이번 개발 내용을 기반으로 추가한 검토 및 학습 과제이다.

- 동일한 이름의 Markdown 파일이 여러 개 존재할 경우의 처리를 검토한다.
- 파일명 정규화 로직을 공통화한다.
- URL 인코딩된 파일명 처리를 확인한다.
- 존재하지 않는 anchor에 대한 오류 처리를 검토한다.
- Signed URL의 유효기간 만료 처리를 확인한다.
- rehype-raw 사용 시 HTML 정제 및 보안 처리를 검토한다.
- 링크 해석 로직의 단위 테스트를 작성한다.

---

## 9. 기록상 주의 사항

본 기록은 당시 작성한 리스트, 질문·답변, 에세이를 기반으로 재구성했다.

전체 소스코드, Git 변경 내역, 자동화 테스트 실행 결과는 원본 기록에 포함되어 있지 않다.

추가 검토 사항은 구현 완료된 기능으로 기록하지 않는다.
