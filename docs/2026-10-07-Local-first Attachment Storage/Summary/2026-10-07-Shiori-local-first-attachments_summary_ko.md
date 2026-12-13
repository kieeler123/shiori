# 2026-10-07 Shiori — 총정리

## 1. 개발 주제

Local-first Attachment Storage

Supabase Storage 의존도를 줄이면서
첨부파일의 전체 생명주기를 안전하게 관리한다.

## 2. 오늘 진행한 작업

### 01. Local-first 전환

- 신규 첨부파일을 로컬 디스크에 저장하도록 변경했다.
- Supabase는 인증, DB, 메타데이터 관리에 계속 사용한다.
- 기존 Supabase 첨부파일과의 호환성을 유지했다.

### 02. File System Access API

- 사용자가 직접 저장 폴더를 선택하도록 구현했다.
- FileSystemDirectoryHandle을 IndexedDB에 저장했다.
- Handle의 존재와 현재 접근 권한을 별도로 관리한다.

### 03. 상대경로 기반 관리

DB에는 절대경로 대신 다음 형식의 상대경로를 저장한다.

attachments/YYYY/MM/DD/<UUID>.<extension>

특정 드라이브나 운영체제 경로에 대한 의존성을 줄인다.

### 04. Storage Abstraction

- storageType: "local" | "supabase"를 도입했다.
- storageType이 없는 기존 데이터는 Supabase로 처리한다.
- 기존 클라우드 파일을 일괄 이전하지 않는다.

### 05. Attachment Resolver

- Supabase 파일은 Signed URL로 표시한다.
- Local 파일은 Blob URL로 표시한다.
- UI가 실제 저장 위치를 직접 판단하지 않도록 분리했다.

### 06. Blob URL 생명주기

- URL.createObjectURL()로 Blob URL을 생성한다.
- URL.revokeObjectURL()로 사용이 끝난 URL을 해제한다.
- 불필요한 브라우저 리소스 점유를 방지한다.

### 07. 휴지통과 물리 삭제

- 일반 삭제 시 첨부파일을 유지한다.
- 휴지통 복원 시 기존 파일을 사용할 수 있도록 한다.
- 게시글 영구삭제 시 물리 파일을 삭제하는 정책을 적용한다.

### 08. 삭제의 멱등성

- NotFoundError를 이미 삭제된 상태로 처리한다.
- 파일이 존재하지 않는다는 최종 상태를 기준으로 판단한다.
- 삭제 작업을 안전하게 재시도할 수 있도록 개선했다.

### 09. 편집 Transaction

- 현재 편집 세션에서 생성한 신규 파일을 추적한다.
- 저장 성공 시 사용 중인 파일을 유지한다.
- 저장 전에 제거한 신규 파일은 정리한다.
- 취소 시 해당 편집에서 생성한 파일만 Rollback한다.
- 기존 첨부파일은 유지한다.

### 10. IndexedDB Migration

- shiori-local-storage를 version 1에서 2로 변경했다.
- 기존 handles store를 유지했다.
- pending-attachments store를 추가했다.

### 11. Persistent Pending Journal

- Local 파일 생성 직후 Pending Record를 저장한다.
- 정상 저장, Rollback, 삭제 성공 후 Record를 제거한다.
- 미확정 파일을 영속적으로 추적한다.

### 12. F5 및 브라우저 강제종료 대응

- React state와 useRef에만 의존하지 않는다.
- 브라우저 종료 후에도 IndexedDB에서 미처리 정보를 읽는다.
- 다음 실행에서 Recovery할 수 있는 구조를 마련했다.

### 13. Crash Recovery

Pending Record를 shiori_items.attachments와 비교한다.

- DB 참조 있음: 파일 유지 및 Pending 해제.
- DB 참조 없음 확인: 파일 삭제 및 Pending 해제.
- DB 조회 실패: 파일과 Pending 유지.

### 14. 휴지통 참조 검사

- is_deleted = true인 로그도 참조 검사에 포함한다.
- 복원 가능한 첨부파일을 고아파일로 판단하지 않는다.

### 15. Grace Period

- 최근 생성된 Pending Record는 즉시 정리하지 않는다.
- 아직 편집 중인 파일이 잘못 삭제되는 것을 방지한다.

### 16. Permission Management

- Directory Handle이 남아 있어도 권한은 prompt일 수 있다.
- queryPermission()과 requestPermission()의 역할을 분리한다.

### 17. Fail-safe Recovery

다음 상황에서는 파일과 Pending Record를 보존한다.

- DB 참조 확인 실패
- 로컬 폴더 접근 권한 부족
- 실제 파일 삭제 실패

판단할 수 없는 상태를 삭제 가능한 상태로 취급하지 않는다.

### 18. 자동 Recovery

- App.tsx에서 무조건 실행하지 않는다.
- 인증 완료 후 RequireAuthOutlet 내부에서 실행한다.
- LocalAttachmentRecoveryRunner를 사용한다.
- 백그라운드 작업으로 실행한다.
- Recovery 실패로 앱 화면 진입을 막지 않는다.

### 19. 중복 실행 방지 설계

- useRef에만 의존하지 않는 방향을 검토했다.
- Service 계층에서 실행 중인 Promise를 공유한다.
- Promise Dedupe를 통한 중복 실행 방지를 설계했다.
- 구현 완료가 아닌 향후 설계 방향으로 기록한다.

## 3. 핵심 기술

| 기술                   | 역할                          |
| ---------------------- | ----------------------------- |
| File System Access API | 로컬 파일 조작                |
| IndexedDB              | Handle 및 Pending 영속화      |
| Supabase               | 인증, DB, 기존 Storage        |
| Signed URL             | 클라우드 파일 접근            |
| Blob URL               | 로컬 파일 표시                |
| Transaction            | 저장과 Rollback               |
| Recovery               | 미처리 파일 복구              |
| Idempotency            | 안전한 재시도                 |
| Grace Period           | 조기 삭제 방지                |
| Fail-safe              | 불확실한 상태에서 데이터 보호 |

## 4. 이번 작업의 성과

- Local과 Supabase가 공존하는 구조를 구축했다.
- 첨부파일 표시와 실제 저장 위치를 분리했다.
- 편집 과정의 첨부파일 생명주기를 정리했다.
- Pending Journal을 통한 영속적 추적을 도입했다.
- 새로고침과 강제종료에 대응하는 Recovery를 마련했다.
- DB 확인 실패 시 데이터를 보존하는 정책을 확립했다.

## 5. 향후 확인 및 개선 사항

다음 항목은 추가 검증 및 개선 후보이며,
이번 작업에서 완료했다고 판단하지 않는다.

- 여러 브라우저 탭 사이의 Recovery 충돌.
- Service 계층의 Promise Dedupe.
- 파일 생성과 Pending 기록 사이의 장애.
- 저장 폴더 변경 시 파일 삭제 안전성.
- DB 참조 검사와 물리 삭제 사이의 경쟁 조건.
- 실제 권한 상태에 따른 Recovery 동작.

## 6. 한 줄 요약

Local-first는 단순히 저장 위치를 변경하는 것이 아니라
파일이 생성되는 순간부터 최종적으로 삭제될 때까지
안전하게 관리하는 아키텍처다.
