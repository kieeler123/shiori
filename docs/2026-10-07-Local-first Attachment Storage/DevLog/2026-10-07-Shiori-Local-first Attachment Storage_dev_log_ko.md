# 2026-10-07 Shiori — 개발일지

## 1. 기본 정보

- Date: 2026-10-07
- Project: Shiori
- Topic: Local-first Attachment Storage
- Category: Architecture / Storage / Recovery
- Status: 기본 구조 구현 및 추가 설계

## 2. 개발 배경

기존 Shiori는 첨부파일 저장소로
Supabase Storage를 사용하고 있었다.

하지만 학습 기록, 이미지, PDF 등의 파일이
지속적으로 증가하면 클라우드 저장공간 사용량도 증가한다.

따라서 신규 첨부파일은 로컬 디스크에 저장하고,
Supabase는 인증, DB, 메타데이터 관리에 활용하는
Local-first 구조로 변경하기로 했다.

## 3. 브라우저의 파일 접근 제약

브라우저는 사용자의 로컬 디스크를
임의로 조작할 수 없다.

따라서 File System Access API를 이용해
사용자가 직접 저장 폴더를 선택하는 방식을 도입했다.

선택된 FileSystemDirectoryHandle은 IndexedDB에 저장한다.

다만 Handle을 복원할 수 있다는 것과
현재 파일 접근 권한이 있다는 것은 별개의 문제다.

queryPermission()과 requestPermission()의 역할을
분리해야 한다는 점을 확인했다.

## 4. 상대경로 기반 저장 구조

DB에 절대경로를 저장하면
특정 드라이브와 저장 환경에 의존하게 된다.

따라서 다음과 같은 상대경로 형식을 사용했다.

attachments/YYYY/MM/DD/<UUID>.<extension>

사용자가 선택한 Root Directory를 기준으로
실제 파일을 찾는 구조를 구성했다.

## 5. 기존 데이터와의 호환성

이미 Supabase Storage에 저장된 파일을
모두 이전할 필요는 없다고 판단했다.

storageType을 추가하여 Local과 Supabase가
공존할 수 있도록 했다.

기존 데이터에 storageType이 없다면
Supabase 첨부파일로 해석한다.

이를 통해 기존 학습 기록을 유지하면서
신규 파일의 저장 방식만 변경할 수 있다.

## 6. Attachment Resolver

UI에서 저장소 종류를 직접 판단하면
여러 화면에서 동일한 처리가 반복될 수 있다.

따라서 공통 Attachment Resolver를 구축했다.

- Supabase: Signed URL
- Local: Blob URL

Local 파일은 URL.createObjectURL()로 표시한다.

사용이 끝난 URL은 URL.revokeObjectURL()로 해제한다.

이를 통해 화면 표시 로직과
실제 파일 저장소의 책임을 분리하고자 했다.

## 7. 휴지통과 물리 삭제

일반 삭제 시 첨부파일까지 삭제하면
휴지통에서 로그를 복원하더라도 파일은 복원할 수 없다.

따라서 일반 삭제에서는 첨부파일을 유지하고,
휴지통에서 영구삭제할 때 물리 삭제하도록 했다.

테스트 과정에서 이미 삭제된 파일에 대해
NotFoundError가 발생하는 상황도 확인했다.

올바른 대상 파일이 이미 존재하지 않는다면
삭제의 최종 목표는 달성된 상태다.

따라서 해당 오류를 성공으로 처리하여
삭제 작업의 멱등성을 확보했다.

## 8. 편집 Transaction

편집 과정에서는 기존 첨부파일과
현재 편집에서 새로 생성한 파일을 구분해야 한다.

저장 성공 시 실제 사용 중인 파일을 유지한다.

저장 전에 제거한 신규 파일은 정리한다.

편집을 취소하면 현재 편집 세션에서
생성한 파일만 Rollback한다.

기존 첨부파일이 잘못 삭제되지 않도록 하는 것이 중요하다.

## 9. React 메모리 상태의 한계

createdAttachmentsRef와 같은 메모리 정보는
F5나 브라우저 강제종료 시 사라진다.

하지만 로컬 디스크에 생성한 파일은 남는다.

이 경우 어떤 파일이 정상적으로 저장되었고,
어떤 파일이 미처리 상태인지 판단하기 어려워진다.

React의 state와 useRef만으로는
브라우저 종료 이후의 파일 생명주기를 관리할 수 없었다.

## 10. IndexedDB Version 2 Migration

기존 shiori-local-storage를 version 1에서 2로 변경했다.

기존 handles store는 유지했다.

새롭게 pending-attachments store를 추가했다.

Local 파일이 생성되면 Pending Record를 저장한다.

정상 저장, Rollback, 삭제 성공 후
해당 Pending Record를 제거한다.

Persistent Pending Journal을 통해
다음 실행에서도 미처리 파일을 추적할 수 있도록 했다.

## 11. Crash Recovery

Pending Record가 존재한다고 해서
해당 파일을 무조건 삭제하면 안 된다.

DB 저장이 성공한 직후 브라우저가 종료되어
Pending Record만 남아 있을 수 있기 때문이다.

따라서 Recovery는 shiori_items.attachments를 확인한다.

DB에서 참조 중이라면 파일을 유지하고
Pending Record만 제거한다.

참조가 없다고 확인된 경우에만
Local 파일을 삭제한다.

실제 파일 삭제가 성공한 후 Pending을 해제한다.

## 12. Fail-safe 설계

DB 조회 실패를 참조 없음으로 처리하면
정상적으로 사용 중인 파일까지 삭제할 수 있다.

따라서 다음 상황에서는 안전한 방향을 선택한다.

- DB 참조 확인 실패
- 로컬 폴더 접근 권한 부족
- 파일 삭제 실패

파일과 Pending Record를 유지하여
나중에 다시 시도할 수 있도록 한다.

## 13. 휴지통 참조 및 Grace Period

휴지통에 있는 로그도 정상적인 참조로 판단한다.

is_deleted = true인 로그도 복원할 수 있으므로
첨부파일을 고아파일로 판단하면 안 된다.

또한 최근 생성한 Pending 파일은
아직 편집 중일 가능성이 있다.

Grace Period를 적용하여
너무 이른 Recovery가 실행되는 것을 방지한다.

## 14. 자동 Recovery 실행 위치

App.tsx에서 무조건 Recovery를 실행하면
인증 상태가 확정되기 전에 DB 확인이 실행될 수 있다.

따라서 RequireAuthOutlet 내부에서
인증 완료 후 Recovery를 실행하도록 구성했다.

LocalAttachmentRecoveryRunner를 사용하여
백그라운드 작업으로 실행한다.

Recovery 실패로 인해 앱 화면 진입이
차단되지 않도록 하는 것도 중요한 설계 결정이었다.

## 15. 중복 실행 방지 설계

React useRef에만 의존하지 않고,
Service 계층에서 실행 중인 Promise를 공유하는
Dedupe 구조를 검토했다.

동일한 Service에서 중복 Recovery 실행을
줄일 수 있는 방향이다.

이번 작업에서는 설계 방향으로 기록하며,
구현 완료 상태로 판단하지 않는다.

## 16. 오늘 배운 내용

- 실제 파일 저장과 메타데이터 관리는 분리할 수 있다.
- Directory Handle과 접근 권한은 서로 다르다.
- React 메모리 상태에는 영속성이 없다.
- Pending은 삭제 대상이 아니라 확인 대상이다.
- DB와 로컬 파일시스템은 단일 Transaction이 아니다.
- 멱등성은 Recovery와 재시도에 중요하다.
- Fail-safe는 불확실한 상태에서 데이터를 보존한다.

## 17. 향후 검증 및 개선 사항

다음 항목은 추가 검증 후보로 기록한다.

- 여러 브라우저 탭 사이의 Recovery 경쟁 조건.
- Service 계층의 Promise Dedupe 구현.
- 파일 생성과 Pending 기록 사이의 장애 대응.
- Root Directory 변경 시 파일 조작 안전성.
- DB 참조 검사와 실제 파일 삭제 사이의 경쟁 조건.
- 접근 권한 실패 이후 재시도.

## 18. 개발 회고

처음에는 첨부파일 저장 위치를
Supabase Storage에서 로컬 디스크로 변경하면
되는 작업이라고 생각했다.

하지만 실제 구현 과정에서는 파일 생성부터
표시, 편집, 취소, 휴지통, 영구삭제, F5,
브라우저 강제종료, 복구까지 고려해야 했다.

특히 Pending Record가 존재한다고 해서
무조건 파일을 삭제하면 안 된다는 점이 중요했다.

DB 저장과 로컬 파일 조작은 서로 다른 시스템에서
실행되므로 중간에 실패할 가능성이 존재한다.

이러한 상황에서 데이터를 보존하고
다시 상태를 확인할 수 있는 구조가 필요하다.

Local-first는 단순한 로컬 저장 기능이 아니다.

파일이 생성되는 순간부터 최종적으로 삭제될 때까지
전체 생명주기에 책임을 지는 아키텍처다.

## 19. 커밋 메시지 제안

feat: introduce local-first attachment storage and crash recovery

한국어:

Local-first 첨부파일 저장 및 Crash Recovery 기반 구축

※ 커밋 메시지 제안이며 실제 Git 커밋 여부는 확인하지 않았다.
