# Shiori 개발일지

- 개발일: 2026-07-26
- 프로젝트: Shiori(시오리)
- 주제: Markdown 가져오기, 내부 링크 및 Resolver 책임 분리
- 작업 분류: Feature / Bug Fix / Refactoring / Architecture

---

## 1. 개발 배경

Shiori에서는 학습 자료와 개발 기록을 Markdown 형식으로 관리하고 있다.

그러나 Markdown을 단순히 읽을 수 있는 텍스트로 표시하는 것만으로는 원본 문서의 구조와 문서 간 연결 관계를 충분히 유지할 수 없다.

특히 일본어 학습 자료는 GENERAL.md, JLPT.md, JLPT-ANSWER.md와 같이 여러 문서가 서로 연결되어 있다.

이러한 문서들을 Shiori에 가져온 이후에도 원래 Markdown과 동일하게 이동할 수 있는 환경을 구성할 필요가 있었다.

---

## 2. 개발 목적

이번 개발의 목적은 Markdown 표시 기능을 개선하는 것뿐만 아니라 서로 관련된 Markdown 문서를 연결하여 열람할 수 있는 구조를 만드는 것이다.

구체적으로 다음 기능을 대상으로 했다.

- Markdown 본문 가져오기
- 관련 이미지 업로드
- GFM 표 렌더링
- 다른 로그로 연결되는 Markdown 링크
- 동일 로그의 첨부 Markdown 간 이동
- 문서 내부 anchor 이동
- 다른 문서의 특정 제목으로 이동

---

## 3. Markdown 가져오기 처리 확인

먼저 MarkdownImportButton의 가져오기 처리를 확인했다.

Markdown 파일과 관련 이미지를 함께 선택하고 importMarkdownAssets에서 이미지를 업로드하는 흐름을 정리했다.

가져온 Markdown은 LogEditor의 content에 반영된다.

### 처리 구조

```text
MarkdownImportButton
  ↓
Markdown 및 관련 이미지 선택
  ↓
importMarkdownAssets
  ↓
관련 이미지 업로드
  ↓
LogEditor
  ↓
content 반영
```

이러한 구조를 통해 Markdown을 로그 본문으로 저장할 수 있다.

---

## 4. source_filename 추가

Markdown을 로그 본문으로 저장하면 원본 파일명과 로그 ID의 관계를 관리할 필요가 있다.

예를 들어 Markdown 내부에 다음 링크가 존재한다고 가정한다.

```markdown
[문제 열기](./JLPT.md)
```

브라우저는 JLPT.md를 상대 URL로 해석한다.

그러나 Shiori에서는 해당 문서가 로그로 저장되어 있으므로 원본 파일명에서 대응하는 로그 ID를 찾아야 한다.

이를 위해 source_filename을 추가했다.

### 변경 대상

- dbCreate
- dbUpdate
- SELECT_DETAIL
- shiori_items_v
- dbFindBySourceFilename()

이를 통해 원본 파일명을 이용해 다른 로그를 검색할 수 있는 구조를 정리했다.

---

## 5. 처음 발생한 링크 문제

Markdown 상대 링크를 클릭하면 React Router에 존재하지 않는 경로로 이동하는 문제가 발생했다.

Catch-all 라우트에 의해 메인페이지로 돌아가는 경우도 있었다.

### 문제 발생 구조

```text
Markdown 상대 링크
  ↓
브라우저의 일반 URL 해석
  ↓
존재하지 않는 애플리케이션 경로
  ↓
catch-all
  ↓
메인페이지
```

Markdown의 상대 경로를 그대로 사용하는 것이 아니라 애플리케이션에서 유효한 경로로 변환해야 한다는 것을 확인했다.

---

## 6. Markdown target not found 조사

source_filename을 이용한 검색을 추가한 이후에도 상세페이지에서 Markdown target not found가 발생하는 경우가 있었다.

반면 Markdown Viewer 내부에서는 같은 링크가 정상적으로 작동했다.

이러한 차이를 조사한 결과 Markdown의 저장 방식이 두 가지라는 점이 중요하다는 것을 확인했다.

### 저장 방식 A

Markdown 파일을 각각의 로그 본문으로 저장한다.

```text
GENERAL.md → Log A
JLPT.md → Log B
JLPT-ANSWER.md → Log C
```

이 경우 source_filename을 이용해 다른 로그를 검색할 수 있다.

### 저장 방식 B

여러 Markdown 파일을 하나의 로그에 첨부한다.

```text
Log A
  ├─ GENERAL.md
  ├─ JLPT.md
  └─ JLPT-ANSWER.md
```

이 경우 각각의 Markdown 파일은 별도의 로그가 아니다.

따라서 source_filename이 아니라 attachment.name을 사용해야 한다.

---

## 7. 근본 원인

상세페이지의 LogContentRenderer는 `.md` 링크를 다른 로그로 연결되는 링크로 처리하고 있었다.

그러나 실제 대상은 현재 로그에 속한 첨부파일이었다.

즉, 링크 자체가 잘못된 것이 아니라 검색 대상의 데이터 구조를 올바르게 구분하지 못한 것이 원인이었다.

이번 문제는 단순한 라우팅 오류가 아니라 링크 해석 처리의 책임과 관련된 설계상의 문제이기도 했다.

---

## 8. Resolver 책임 분리

상세페이지에서는 다음 순서로 링크를 해석하도록 변경했다.

1. 현재 로그의 attachments를 검색한다.
2. 대상이 존재하면 attachment.id를 얻는다.
3. Markdown Viewer 경로로 이동한다.
4. 대상이 존재하지 않는 경우에만 다른 로그를 검색한다.

### 개념적인 수정 전 구조

```text
.md 링크
  ↓
source_filename 검색
  ↓
일치하는 다른 로그가 없음
  ↓
Markdown target not found
```

### 수정 후 구조

```text
.md 링크
  ↓
attachments 검색
  ├─ 찾은 경우
  │    ↓
  │  Markdown Viewer
  │
  └─ 찾지 못한 경우
       ↓
     source_filename 검색
```

기존 source_filename 검색 기능을 제거하지 않고 Fallback으로 유지했다.

이를 통해 두 가지 Markdown 관리 방식을 동시에 지원할 수 있게 되었다.

---

## 9. MarkdownViewerPage 개선

MarkdownViewerPage에서는 현재 로그의 attachments를 유지하도록 구성했다.

상대 링크에서 파일명을 추출한 뒤 attachment.name과 비교해 대상 첨부파일을 검색한다.

대상 attachment.id를 얻은 후 다음 경로로 이동한다.

```text
/logs/:logId/attachments/:attachmentId/markdown
```

이를 통해 GENERAL.md에서 JLPT.md로 이동하고 다시 JLPT-ANSWER.md로 이동할 수 있게 되었다.

---

## 10. Anchor 이동 구현

Markdown 파일 간 이동뿐만 아니라 특정 제목으로 이동하는 기능에도 대응했다.

### 지원하는 링크 형식

```markdown
[문법 해설](./JLPT.md#grammar)

[현재 문서 내부 설명](#explanation)
```

### 처리 흐름

```text
href
  ↓
파일명과 anchor 분리
  ↓
대상 Markdown 로딩
  ↓
Markdown 렌더링
  ↓
rehype-slug로 제목 ID 생성
  ↓
document.getElementById()
  ↓
scrollIntoView()
```

대상 DOM 요소가 생성된 이후 스크롤을 실행하는 것이 중요하다.

---

## 11. Markdown 렌더링

이번 Markdown 표시에는 다음 라이브러리를 사용했다.

| 라이브러리     | 역할                    |
| -------------- | ----------------------- |
| react-markdown | Markdown의 React 렌더링 |
| remark-gfm     | 표 등의 GFM 문법 지원   |
| rehype-raw     | Markdown 내부 HTML 분석 |
| rehype-slug    | 제목 ID 생성            |

각 라이브러리는 서로 다른 책임을 가지고 있다.

향후 Markdown 표시 기능을 개선할 때 어느 처리 단계의 변경이 필요한지 구분할 수 있도록 학습할 필요가 있다.

---

## 12. 이미지 처리

Markdown의 로컬 이미지 경로를 현재 로그의 첨부파일과 연결하는 기존 처리를 유지했다.

### 처리 구조

```text
Markdown 이미지 경로
  ↓
대응하는 첨부파일 검색
  ↓
Supabase Storage
  ↓
Signed URL 생성
  ↓
이미지 경로 교체
  ↓
Markdown 렌더링
```

이를 통해 원본 Markdown이 로컬 상대 경로를 사용하더라도 Shiori에서 업로드된 이미지를 표시할 수 있다.

---

## 13. 작업 상태

| 작업 항목                   | 상태           |
| --------------------------- | -------------- |
| Markdown 가져오기 처리 확인 | 완료           |
| source_filename 추가        | 완료           |
| 다른 로그 검색 처리         | 완료           |
| GFM 표 렌더링               | 완료           |
| 상대 링크 처리 개선         | 완료           |
| 첨부파일 우선 검색          | 완료           |
| 다른 로그 검색 Fallback     | 완료           |
| 첨부 Markdown 간 이동       | 완료           |
| Anchor 이동                 | 완료           |
| 기존 이미지 처리 유지       | 완료           |
| 동일 파일명 처리            | 추가 검토      |
| HTML 정제 및 보안           | 추가 검토      |
| 자동화 테스트               | 실행 기록 없음 |

완료 상태는 당시 작성한 개발 기록을 기준으로 한다.

현재 환경에서 다시 검증한 결과는 아니다.

---

## 14. 기술적으로 배운 점

### 데이터 구조의 이해

같은 Markdown 파일이라도 로그 본문으로 저장된 경우와 첨부파일로 저장된 경우에는 검색 방식이 다르다.

화면에 어떻게 표시되는지만 보는 것이 아니라 데이터가 어떤 구조로 저장되어 있는지 이해해야 한다.

### 책임 분리

하나의 Resolver에 모든 처리를 맡기기보다 검색 대상에 따라 처리 책임을 명확하게 분리하는 것이 중요하다.

### Fallback 활용

기존 기능을 삭제하지 않고 검색 순서를 변경하는 것만으로 여러 사용 방식을 동시에 지원할 수 있다.

### 렌더링과 실행 시점

대상 DOM 요소가 존재하기 전에 anchor 이동을 실행하면 정상적으로 스크롤할 수 없다.

비동기 로딩과 렌더링 완료 시점을 고려해야 한다.

---

## 15. 향후 개발 과제

- 파일명 정규화 처리를 공통화한다.
- 동일한 이름의 파일이 존재하는 경우의 검색 방식을 검토한다.
- 링크 대상이 없는 경우와 통신 오류를 구분한다.
- Signed URL의 유효기간 만료 처리를 확인한다.
- HTML 정제 및 보안 처리에 대해 학습한다.
- Resolver 로직의 단위 테스트를 작성한다.
- Markdown 로딩과 anchor 이동의 실행 시점을 검증한다.

이 항목들은 추가 학습 및 향후 개발 후보이다.

---

## 16. 오늘의 회고

오늘은 Shiori에 가져온 Markdown을 단순한 텍스트가 아니라 서로 연결된 문서로 사용할 수 있도록 구조를 개선했다.

처음에는 Markdown의 표와 이미지, 링크를 정상적으로 표시하는 것이 목적이었다.

그러나 구현을 진행하면서 같은 Markdown 링크라도 다른 로그를 가리키는 경우와 현재 로그의 첨부파일을 가리키는 경우가 있다는 것을 이해했다.

source_filename을 이용한 검색만으로는 동일 로그에 속한 첨부 Markdown을 찾을 수 없었다.

이를 해결하기 위해 상세페이지와 Markdown Viewer의 역할을 정리하고 첨부파일을 우선 검색하는 구조를 적용했다.

이번 개발에서 가장 중요한 것은 단순히 링크 오류를 해결한 것이 아니라 데이터 구조에 따라 Resolver의 책임을 분리한 점이다.

앞으로도 새로운 기능을 추가할 때 기존 기능과의 관계, 데이터의 소속, 확장 가능성을 고려하여 개발하고 싶다.

---

## 17. 커밋 메시지 제안

```text
feat: Markdown 가져오기 및 내부 링크 해석 개선
```

이 메시지는 기록용 제안이며 실제 Git 커밋 내역을 확인한 것은 아니다.

본 개발일지는 당시 작성한 리스트, 질문·답변, 에세이를 기반으로 재구성했다.
