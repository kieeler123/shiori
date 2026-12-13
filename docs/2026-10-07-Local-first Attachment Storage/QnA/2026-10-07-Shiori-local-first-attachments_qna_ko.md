# 2026-10-07 Shiori — 문제답변

## Q01. 왜 Local-first로 전환했는가?

<details>
<summary>정답 및 해설 보기</summary>

첨부파일 증가에 따른 Supabase Storage 사용량 부담을
줄이기 위해서다.

인증과 DB까지 로컬로 이전하는 것이 아니라,
기존 백엔드를 유지하면서 파일 저장 위치를 분리했다.

</details>

## Q02. 브라우저에서 임의의 로컬 경로에 저장할 수 있는가?

<details>
<summary>정답 및 해설 보기</summary>

불가능하다.

File System Access API를 통해 사용자가 직접 선택하고
접근 권한을 허용한 폴더를 조작해야 한다.

이는 브라우저의 보안 제약 때문이다.

</details>

## Q03. 왜 Directory Handle을 IndexedDB에 저장하는가?

<details>
<summary>정답 및 해설 보기</summary>

새로고침 이후에도 선택한 폴더를 기억하기 위해서다.

하지만 Handle이 존재한다고 해서
현재 접근 권한까지 보장되는 것은 아니다.

권한은 별도로 확인해야 한다.

</details>

## Q04. 기존 Supabase 첨부파일은 어떻게 처리하는가?

<details>
<summary>정답 및 해설 보기</summary>

기존 파일을 그대로 유지한다.

attachment.storageType ?? "supabase"

이와 같은 기본값 처리를 통해 하위 호환성을 유지한다.

</details>

## Q05. Local 파일은 어떻게 화면에 표시하는가?

<details>
<summary>정답 및 해설 보기</summary>

File System Access API로 File을 읽는다.

URL.createObjectURL()을 사용해 Blob URL을 생성한다.

UI는 생성된 URL을 통해 파일을 표시한다.

</details>

## Q06. 일반 삭제 시 첨부파일도 삭제되는가?

<details>
<summary>정답 및 해설 보기</summary>

아니다.

휴지통의 로그는 다시 복원할 수 있으므로
첨부파일도 유지해야 한다.

물리 삭제는 영구삭제 과정에서 처리한다.

</details>

## Q07. 편집을 취소하면 어떻게 되는가?

<details>
<summary>정답 및 해설 보기</summary>

현재 편집 세션에서 새롭게 생성한 파일만 Rollback한다.

편집 이전부터 존재했던 첨부파일은 유지한다.

</details>

## Q08. 왜 Pending Journal이 필요한가?

<details>
<summary>정답 및 해설 보기</summary>

React state와 useRef는 메모리에 존재한다.

F5 또는 브라우저 강제종료 시 추적 정보는 사라지지만,
로컬 디스크에 생성한 파일은 남을 수 있다.

IndexedDB에 Pending Record를 저장하면
다음 실행에서도 미처리 파일을 추적할 수 있다.

</details>

## Q09. Pending이면 무조건 고아파일인가?

<details>
<summary>정답 및 해설 보기</summary>

아니다.

DB 저장 성공 직후 브라우저가 종료되어
Pending Record만 남았을 수도 있다.

Pending은 삭제 대상이 아니라 상태 확인 대상이다.

</details>

## Q10. Recovery는 어떻게 고아파일을 판단하는가?

<details>
<summary>정답 및 해설 보기</summary>

shiori_items.attachments를 확인한다.

- 참조 있음: 파일 유지.
- 참조 없음 확인: 파일 삭제.
- 확인 실패: 파일 유지 후 재시도.

</details>

## Q11. DB 조회에 실패하면 어떻게 해야 하는가?

<details>
<summary>정답 및 해설 보기</summary>

파일을 삭제하지 않는다.

확인할 수 없음과 참조가 없음은
완전히 다른 상태다.

이것이 Fail-safe 설계의 기본 원칙이다.

</details>

## Q12. 왜 휴지통 로그도 참조 검사에 포함하는가?

<details>
<summary>정답 및 해설 보기</summary>

휴지통의 로그는 복원할 수 있기 때문이다.

is_deleted = true인 경우에도
첨부파일을 정상적으로 참조하고 있다.

</details>

## Q13. 왜 NotFoundError를 성공으로 처리하는가?

<details>
<summary>정답 및 해설 보기</summary>

삭제의 최종 목표는 대상 파일이 존재하지 않는 상태다.

올바른 삭제 대상이 이미 존재하지 않는다면
목표 상태가 달성된 것이다.

이를 통해 삭제 작업의 멱등성을 확보할 수 있다.

</details>

## Q14. 왜 Grace Period가 필요한가?

<details>
<summary>정답 및 해설 보기</summary>

최근 생성한 Pending 파일은
아직 편집 중일 수 있기 때문이다.

일정 시간 동안 Recovery 대상에서 제외하여
너무 이른 삭제를 방지한다.

단, Grace Period만으로 모든 경쟁 조건을 막을 수는 없다.

</details>

## Q15. 왜 App.tsx에서 Recovery를 바로 실행하지 않는가?

<details>
<summary>정답 및 해설 보기</summary>

인증 상태가 확정되기 전에 DB 참조 검사를 실행하면
올바른 사용자 정보를 이용하지 못할 수 있다.

따라서 RequireAuthOutlet 내부에서
인증 완료 후 실행하는 것이 안전하다.

</details>

## Q16. 왜 Blob URL을 해제해야 하는가?

<details>
<summary>정답 및 해설 보기</summary>

Blob URL은 브라우저 내부 리소스를 참조한다.

사용이 끝난 URL은 URL.revokeObjectURL()로 해제하여
불필요한 리소스 점유를 방지해야 한다.

아직 화면에서 사용하는 URL을 너무 일찍 해제하면 안 된다.

</details>

## Q17. IndexedDB Migration에서 기존 store를 유지하는 이유는?

<details>
<summary>정답 및 해설 보기</summary>

신규 기능을 추가하면서 기존 Directory Handle을
잃어버리지 않기 위해서다.

Version 2에서는 handles store를 유지하고
pending-attachments store를 추가한다.

</details>

## Q18. 편집 Transaction이란 무엇인가?

<details>
<summary>정답 및 해설 보기</summary>

저장, 취소, 실패 결과에 따라 신규 파일을
올바르게 유지하거나 정리하는 구조다.

DB와 로컬 파일시스템은 하나의 원자적 Transaction을
공유하지 않는다.

따라서 Pending Journal과 보상적 Rollback이 필요하다.

</details>

## Q19. Promise Dedupe란 무엇인가?

<details>
<summary>정답 및 해설 보기</summary>

이미 Recovery가 실행 중이라면
새로운 작업을 시작하지 않고 기존 Promise를 공유하는 방식이다.

동일한 Service 인스턴스 내부의 중복 실행을 줄일 수 있다.

다만 서로 다른 브라우저 탭의 동시 실행까지
방지하는 방식은 아니다.

이번 원본에서는 설계 방향으로 기록되어 있다.

</details>

## Q20. 왜 절대경로 대신 상대경로를 저장하는가?

<details>
<summary>정답 및 해설 보기</summary>

특정 드라이브와 운영체제 경로에 대한
의존성을 줄이기 위해서다.

선택한 Root Directory를 기준으로
상대경로에 해당하는 파일을 찾는다.

다만 안전한 파일 조작을 위해서는
올바른 Root Directory인지 확인하는 것도 중요하다.

</details>

## 결론

Recovery의 가장 중요한 원칙은
판단할 수 없다면 삭제하지 않고 보존한 뒤
나중에 다시 확인하는 것이다.
