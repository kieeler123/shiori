# 개발일지 — 영구 삭제 기반 및 RPC 검증

2026-12-13

목표: 안전한 영구 삭제 기반을 구축하고 실패 상황을 검증한다. 운영 적용 전 개발 체크포인트 기록이다.

## 1. 영구 삭제 기반

기존 휴지통 경로는 새 작업 흐름을 우회한다. 새 Core는 첨부파일이 없는 경우만 처리하며 UI에는 아직 연결하지 않았다.

## 2. API 오류

ApiError에 status와 code를 보존하고 404와 DELETION_JOB_NOT_FOUND가 동시에 일치할 때만 작업 없음으로 처리한다.

## 3. 멱등성

완료된 작업은 재삭제하지 않는다. 응답 유실 후 상태를 다시 조회하여 완료 여부를 확인한다.

## 4. 잠금 순서

Prepare는 게시글부터 잠근다. 개선 Finalize도 게시글→작업 순서로 잠그고 작업 상태를 다시 검사한다. 실제 동시성 검증은 미완료다.

## 5. 원자성

완료 상태 UPDATE 실패를 트리거로 유도하고 게시글 삭제까지 롤백되는지 확인했다.

## 6. 첨부파일 검증

원본 ID와 완료 ID의 일치, 중복, 개수, DELETED/PRESERVED를 검사한다. 물리 파일 삭제 증명은 아니다.

## 7. 권한 경계

authenticated 사용자가 RPC를 직접 실행할 수 있으므로 Fastify 검사만으로 허위 완료 보고를 방지할 수 없다. 권한 변경은 아직 하지 않았다.

## 8. 로컬 저장소

잘못된 루트 폴더에서 파일 없음이 반환될 수 있다. 루트 식별과 공유 참조 경쟁 조건 해결이 필요하다.

## 9. PGlite

Docker 없이 메모리 PostgreSQL 환경을 구성했다. 최소 스키마와 가상 auth.uid()를 사용하므로 운영 RLS 검증과는 다르다.

## 10. Rollback SQL

pg_get_functiondef 결과가 JSON 배열로 저장되어 42601 오류가 발생했다. rollback_sql 문자열을 추출하고 반환 타입을 public으로 한정했다.

## 11. 타입 안전성

AuthPanel의 기존 any 두 곳을 unknown과 속성 검사로 변경하고 미사용 useNavigate를 제거했다.

## 12. 실행 환경

PowerShell 래퍼에서 npx가 Executable 패키지를 요청해 E404가 발생했다. 정확한 바인딩 원인은 미확정이며 직접 실행으로 우회했다.

## 13. 빌드 및 Git

Vite 1201 모듈, JS 1826.17 kB/gzip 539.05 kB 생성. 500 kB 경고는 남아 있다. 서버 타입 검사는 통과했으나 서버 빌드와 커밋은 미확인이다.

## Files (23)

- `package.json`
- `package-lock.json`
- `tsconfig.json`
- `scripts/tsconfig.json`
- `src/lib/apiError.ts`
- `src/lib/apiClient.ts`
- `src/features/shiori/repo/deletionStatusError.ts`
- `src/features/shiori/repo/logDeletionRepo.ts`
- `src/features/shiori/services/permanentDeleteCore.ts`
- `src/features/shiori/services/permanentDeleteService.ts`
- `src/features/auth/AuthPanel.tsx`
- `apps/api/src/modules/shiori/repository.ts`
- `scripts/test-permanent-delete.ts`
- `scripts/test-deletion-api-errors.ts`
- `scripts/database-tests/schema.sql`
- `scripts/database-tests/fixtures.sql`
- `scripts/database-tests/test-pglite.ts`
- `scripts/database-tests/test-finalize-rpc.ts`
- `scripts/database-tests/test-finalize-rpc-failures.ts`
- `scripts/database-tests/test-finalize-rpc-attachments.ts`
- `scripts/sql/20261213-finalize-log-deletion-lock-order.sql`
- `scripts/sql/20261213-finalize-log-deletion-rollback.sql`
- `scripts/sql/20261213-finalize-log-deletion-rollback.original.json`

## Tests

| Suite | Total | Pass | Fail |
|---|---:|---:|---:|
| Permanent Delete Core | 10 | 10 | 0 |
| Deletion API Errors | 15 | 15 | 0 |
| PGlite Engine | 6 | 6 | 0 |
| Finalize RPC | 9 | 9 | 0 |
| Finalize RPC Failures | 11 | 11 | 0 |
| Attachments and Rollback | 10 | 10 | 0 |
| Total | 61 | 61 | 0 |


미완료: RPC 권한 강화, 실제 로컬·클라우드 파일 삭제, 복구 충돌, 다중 세션, API 통합, UI, 운영 적용, 서버 빌드 및 Git 커밋.
