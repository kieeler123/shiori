# 문제·정답 — 영구 삭제 기반 및 RPC 검증

2026-12-13

## Q1. 영구 삭제 기반에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

기존 휴지통 경로는 새 작업 흐름을 우회한다. 새 Core는 첨부파일이 없는 경우만 처리하며 UI에는 아직 연결하지 않았다.

</details>

## Q2. API 오류에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

ApiError에 status와 code를 보존하고 404와 DELETION_JOB_NOT_FOUND가 동시에 일치할 때만 작업 없음으로 처리한다.

</details>

## Q3. 멱등성에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

완료된 작업은 재삭제하지 않는다. 응답 유실 후 상태를 다시 조회하여 완료 여부를 확인한다.

</details>

## Q4. 잠금 순서에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

Prepare는 게시글부터 잠근다. 개선 Finalize도 게시글→작업 순서로 잠그고 작업 상태를 다시 검사한다. 실제 동시성 검증은 미완료다.

</details>

## Q5. 원자성에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

완료 상태 UPDATE 실패를 트리거로 유도하고 게시글 삭제까지 롤백되는지 확인했다.

</details>

## Q6. 첨부파일 검증에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

원본 ID와 완료 ID의 일치, 중복, 개수, DELETED/PRESERVED를 검사한다. 물리 파일 삭제 증명은 아니다.

</details>

## Q7. 권한 경계에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

authenticated 사용자가 RPC를 직접 실행할 수 있으므로 Fastify 검사만으로 허위 완료 보고를 방지할 수 없다. 권한 변경은 아직 하지 않았다.

</details>

## Q8. 로컬 저장소에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

잘못된 루트 폴더에서 파일 없음이 반환될 수 있다. 루트 식별과 공유 참조 경쟁 조건 해결이 필요하다.

</details>

## Q9. PGlite에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

Docker 없이 메모리 PostgreSQL 환경을 구성했다. 최소 스키마와 가상 auth.uid()를 사용하므로 운영 RLS 검증과는 다르다.

</details>

## Q10. Rollback SQL에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

pg_get_functiondef 결과가 JSON 배열로 저장되어 42601 오류가 발생했다. rollback_sql 문자열을 추출하고 반환 타입을 public으로 한정했다.

</details>

## Q11. 타입 안전성에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

AuthPanel의 기존 any 두 곳을 unknown과 속성 검사로 변경하고 미사용 useNavigate를 제거했다.

</details>

## Q12. 실행 환경에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

PowerShell 래퍼에서 npx가 Executable 패키지를 요청해 E404가 발생했다. 정확한 바인딩 원인은 미확정이며 직접 실행으로 우회했다.

</details>

## Q13. 빌드 및 Git에서 핵심 원리와 검증 범위는?

<details><summary>정답 및 해설</summary>

Vite 1201 모듈, JS 1826.17 kB/gzip 539.05 kB 생성. 500 kB 경고는 남아 있다. 서버 타입 검사는 통과했으나 서버 빌드와 커밋은 미확인이다.

</details>
