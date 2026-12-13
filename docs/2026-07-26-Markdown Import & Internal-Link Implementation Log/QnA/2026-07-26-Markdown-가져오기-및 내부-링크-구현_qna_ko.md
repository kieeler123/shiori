# Shiori 기술 문제 및 답변

- 개발일: 2026-07-26
- 주제: Markdown Import / Internal Link / Resolver
- 목적: 기술 이해, 복습 및 면접 준비

---

## Q1. Markdown을 가져왔는데 링크가 정상적으로 열리지 않았던 이유는 무엇인가?

<details>
<summary>정답 및 해설</summary>

Markdown의 상대 링크를 브라우저가 일반 상대 URL로 해석했기 때문이다.

React Router에 존재하지 않는 경로로 이동하면서 catch-all 라우트에 의해 메인페이지로 돌아가는 현상이 발생했다.

Markdown 파일 경로와 애플리케이션 라우트는 서로 다르므로 별도의 링크 해석 처리가 필요했다.

</details>

---

## Q2. source_filename을 추가한 이유는 무엇인가?

<details>
<summary>정답 및 해설</summary>

가져온 Markdown의 원본 파일명을 데이터베이스에 보존하기 위해서다.

원본 파일명을 유지하면 문서 내부의 `.md` 링크를 통해 해당 파일에서 만들어진 다른 시오리 로그를 찾을 수 있다.

</details>

---

## Q3. source_filename만으로 충분하지 않았던 이유는 무엇인가?

<details>
<summary>정답 및 해설</summary>

하나의 로그에 여러 Markdown 파일이 첨부된 경우 각각의 파일은 별도의 로그가 아니기 때문이다.

GENERAL.md, JLPT.md, JLPT-ANSWER.md가 동일한 로그에 첨부되어 있다면 attachment.name을 이용해 대상을 찾아야 한다.

</details>

---

## Q4. Markdown target not found가 발생한 원인은 무엇인가?

<details>
<summary>정답 및 해설</summary>

LogContentRenderer가 `.md` 링크의 대상을 dbFindBySourceFilename()으로 검색하고 있었기 때문이다.

실제 대상은 현재 로그의 첨부파일이었다.

검색 방식과 실제 대상의 데이터 구조가 일치하지 않았던 것이 원인이다.

</details>

---

## Q5. 상세페이지의 링크 문제는 어떻게 해결했는가?

<details>
<summary>정답 및 해설</summary>

현재 로그의 attachments를 우선 검색하도록 변경했다.

대상 첨부파일이 존재하면 다음 Viewer 경로로 이동한다.

```text
/logs/:logId/attachments/:attachmentId/markdown
```

첨부파일에서 대상을 찾지 못했을 때만 source_filename 기반의 다른 로그 검색을 수행한다.

</details>

---

## Q6. MarkdownViewerPage의 역할은 무엇인가?

<details>
<summary>정답 및 해설</summary>

첨부 Markdown을 표시하고 동일한 로그에 속한 Markdown 첨부파일 간 이동을 담당한다.

상대 링크에서 파일명을 추출한 뒤 attachment.name과 비교하고 대상 attachment.id를 얻는다.

해당 ID를 이용해 React Router의 Viewer 경로로 이동한다.

</details>

---

## Q7. .md#anchor 링크는 어떻게 처리하는가?

<details>
<summary>정답 및 해설</summary>

링크를 파일명과 anchor로 분리한다.

대상 Markdown을 열고 렌더링이 완료된 후 document.getElementById()를 이용해 대상 제목을 찾는다.

대상 요소가 존재하면 scrollIntoView()를 실행한다.

</details>

---

## Q8. rehype-slug는 왜 필요한가?

<details>
<summary>정답 및 해설</summary>

Markdown 제목에 ID를 생성하기 위해 사용한다.

Anchor 링크는 DOM 요소의 ID를 참조하므로 대상 제목에 대응하는 ID가 필요하다.

</details>

---

## Q9. Markdown의 상대 이미지 경로는 어떻게 처리했는가?

<details>
<summary>정답 및 해설</summary>

Markdown과 HTML에 포함된 로컬 이미지 경로를 현재 로그의 첨부파일과 비교했다.

대상 이미지에 대해 Supabase Storage Signed URL을 생성했다.

렌더링 전에 원본 이미지 경로를 교체하는 기존 처리 방식을 유지했다.

</details>

---

## Q10. 최종 링크 검색 우선순위는 무엇인가?

<details>
<summary>정답 및 해설</summary>

상세페이지에서는 다음 순서로 검색한다.

1. 현재 로그의 attachments
2. source_filename을 이용한 다른 로그 검색

Markdown Viewer에서는 현재 로그에 속한 Markdown 첨부파일 검색을 기본으로 한다.

</details>

---

## Q11. source_filename과 attachment.name의 차이는 무엇인가?

<details>
<summary>정답 및 해설</summary>

source_filename은 Markdown을 로그 본문으로 가져올 때 보존하는 원본 파일명이다.

attachment.name은 로그에 첨부된 개별 파일의 이름이다.

두 값이 같은 파일명을 가질 수 있지만 소속된 데이터 구조와 검색 대상은 다르다.

</details>

---

## Q12. remark-gfm과 rehype-raw의 차이는 무엇인가?

<details>
<summary>정답 및 해설</summary>

remark-gfm은 표, 취소선, 체크리스트 등의 GitHub Flavored Markdown 문법을 지원한다.

rehype-raw는 Markdown 내부에 포함된 HTML을 분석한다.

Markdown 문법 확장과 HTML 분석은 서로 다른 역할이다.

</details>

---

## Q13. Resolver의 책임을 분리하면 어떤 장점이 있는가?

<details>
<summary>정답 및 해설</summary>

검색 대상과 처리 목적이 명확해진다.

다른 로그를 검색하는 처리와 첨부파일을 검색하는 처리를 구분하면 잘못된 검색 방식을 실행할 가능성을 줄일 수 있다.

새로운 링크 형식을 추가할 때도 기존 기능에 미치는 영향을 줄이기 쉬워진다.

</details>

---

## Q14. 링크 해석 문제는 어떤 순서로 디버깅해야 하는가?

<details>
<summary>정답 및 해설</summary>

다음 정보를 단계별로 확인한다.

1. 원본 href
2. 분석된 파일명
3. anchor
4. 현재 로그의 attachments
5. 검색된 attachment.id
6. source_filename 검색 결과
7. 최종 navigate() 경로
8. 렌더링된 DOM 요소

어느 처리 단계에서 대상이 사라졌는지 확인하는 것이 중요하다.

</details>

---

## Q15. rehype-raw를 사용할 때 주의해야 할 점은 무엇인가?

<details>
<summary>정답 및 해설</summary>

신뢰할 수 없는 Markdown 내부의 HTML을 처리하면 안전하지 않은 요소나 속성이 표시될 가능성이 있다.

HTML 정제와 URL 검증 등의 보안 처리를 검토해야 한다.

rehype-sanitize 등의 라이브러리를 활용하는 방법도 있다.

이는 추가 학습 사항이며 당일 보안 기능의 구현 완료가 확인된 것은 아니다.

</details>

---

## 면접용 답변

Shiori에서 Markdown 가져오기 기능과 내부 링크 기능을 개선했습니다.

처음에는 Markdown의 상대 링크가 일반 URL로 처리되어 존재하지 않는 라우트로 이동하는 문제가 발생했습니다.

이후 Markdown을 로그 본문으로 저장하는 경우와 첨부파일로 저장하는 경우의 링크 검색 방식이 서로 다르다는 것을 확인했습니다.

이를 해결하기 위해 상세페이지에서는 현재 로그의 첨부파일을 우선 검색하고 대상이 없는 경우에만 source_filename을 이용해 다른 로그를 검색하도록 수정했습니다.

Markdown Viewer에서는 동일한 로그에 속한 첨부파일 간 이동을 담당하도록 역할을 분리했습니다.

또한 rehype-slug를 활용한 제목 ID 생성과 anchor 이동에도 대응했습니다.

이 경험을 통해 데이터 구조에 따라 처리 책임을 분리하는 것이 중요하다는 점을 배웠습니다.
