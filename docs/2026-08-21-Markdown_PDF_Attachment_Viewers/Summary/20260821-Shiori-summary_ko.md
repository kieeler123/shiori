# 2026-08-21 Shiori — 총정리

### 1. 리스트 형식

- Markdown 파일을 첨부파일로 업로드하고 Shiori 내부에서 볼 수 있도록 기능을 구성했다.
- Markdown 파일을 브라우저에서 직접 여는 방식은 데스크톱과 모바일에서 표시 결과가 달라질 수 있다는 문제를 확인했다.
- 브라우저의 Markdown 처리 방식에 의존하지 않도록 전용 `MarkdownViewerPage`를 추가했다.
- `/logs/:logId/attachments/:attachmentId/markdown` 라우트를 추가하여 Markdown 첨부파일을 Shiori 내부에서 열도록 변경했다.
- `dbGet()`에서 Viewer에 필요한 `attachments`와 `links` 정보를 가져올 수 있도록 상세 조회 SELECT 항목을 확인하고 수정했다.
- Markdown 렌더링에 `react-markdown`, `remark-gfm`, `rehype-raw`를 사용하여 일반 Markdown과 지원되는 HTML 표현을 처리하도록 했다.
- Markdown 전용 CSS를 기존 Shiori 테마 시스템과 연결하여 현재 선택된 테마에 따라 글자색, 배경색, 링크색 등이 변경되도록 했다.
- Markdown 내부의 로컬 이미지 경로를 브라우저가 직접 읽을 수 없어 이미지가 깨지는 문제를 확인했다.
- Markdown 파일과 관련 이미지를 함께 가져와 이미지를 Supabase Storage의 첨부파일로 저장하는 Import 처리를 추가했다.
- Markdown 내부 이미지 참조와 업로드된 `AttachmentItem`을 연결하고 Signed URL로 변환하여 이미지를 표시하도록 구현했다.
- `../image.png`와 같은 상대경로도 파일명을 기준으로 업로드된 첨부파일과 연결할 수 있도록 처리했다.
- Markdown 안에서 사용하는 HTML `<img>` 태그도 찾아서 이미지 경로를 처리할 수 있도록 했다.
- 이미지 크기는 고정 픽셀보다 화면 크기에 따라 변하는 반응형 표시 방식을 기본 방향으로 정했다.
- 데스크톱에서는 한 줄에 이미지 약 두 개를 배치하고 좁은 화면에서는 자연스럽게 한 열로 변경할 수 있는 구조를 검토했다.
- `LogContentRenderer`의 일반 텍스트 부분도 Markdown으로 렌더링하도록 바꾸어 상세화면에서 Markdown 문법이 그대로 노출되는 문제를 개선했다.
- 여러 컴포넌트에서 Markdown/PDF Viewer 경로를 각각 판단하지 않도록 `getAttachmentViewerPath()`를 만들어 Viewer 경로 결정을 공통화했다.
- PDF 역시 브라우저 기본 Viewer에만 의존하지 않고 Shiori 내부의 `PdfViewerPage`에서 볼 수 있도록 전용 경로를 추가했다.
- Supabase Storage의 PDF 첨부파일에 Signed URL을 생성하고 `react-pdf`의 `Document`, `Page`를 사용해 표시하도록 구성했다.
- PDF Viewer에 Shiori 배경, 테두리, 툴바, 뒤로가기 버튼, 전체 페이지 수 표시 등 기존 UI 요소를 적용했다.
- `ResizeObserver`로 PDF 표시 영역의 실제 너비를 측정하여 화면 크기에 따라 PDF 페이지 크기가 변하도록 구성했다.
- PDF 페이지의 바깥 영역은 Shiori Viewer의 사용 가능한 폭을 더 많이 활용하도록 조정했다.
- 하지만 기존 PDF 내부의 글과 이미지 위치는 PDF 생성 시 이미 고정되어 있어 Markdown처럼 화면 너비에 맞춰 재배치할 수 없다는 점을 확인했다.
- 기존 PDF는 원본 레이아웃을 유지하는 Viewer로 사용하고 확대·축소, 브라우저에서 열기, 다운로드 등의 기능은 추후 추가하기로 했다.
- 이번 작업에서는 Markdown을 Shiori 내부에서 안정적으로 읽는 것을 우선 목표로 하고 Markdown/PDF Viewer의 기본 구조가 완성된 시점에서 작업을 정리하기로 했다.

> **팁**
> 이번 작업은 단순한 Markdown 표시를 넘어 첨부파일, Storage, 라우팅, 테마, 이미지 경로 해결, PDF Viewer의 기반까지 연결했다. 앞으로는 파일 형식별 판별 로직을 여러 컴포넌트에 반복해서 작성하기보다 공통 첨부파일 처리 계층으로 모으는 편이 유지보수에 유리하다.

## Markdown / PDF 첨부파일을 열면 메인화면으로 돌아가거나 이미지가 깨지는 문제


### 한 줄 요약

- Markdown/PDF 첨부파일의 라우팅과 이미지 경로, Viewer 동작이 서로 달랐다 → API fallback과 로컬 상대경로, 중복 Open 로직이 원인이었다 → `logId + attachmentId` 기반 전용 Viewer와 공통 Viewer 경로 처리로 통일해 해결했다.

## `Updated row not found in view`: 정상적인 긴 분석 글이 목록에서 사라지는 문제


### 한 줄 요약

- 긴 분석 글이 목록에서 사라짐 → 최대 길이가 아니라 `test / 테스트` 부분 일치 필터가 정상 본문을 제거 → DB View와 프론트의 문자열 필터를 제거하고 명시적인 `test` 태그 방식으로 변경

## TypeScript TS5103: Invalid value for `--ignoreDeprecations`


### 한 줄 요약

- TypeScript `ignoreDeprecations` 설정으로 TS5103 발생 → TypeScript 설정과 GitHub 반영 상태 확인 → 불필요한 설정 파일을 정리하고 다시 빌드하여 해결
