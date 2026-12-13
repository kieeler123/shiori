# Development journal — permanent deletion foundation and RPC validation

2026-12-13

Goal: establish a safe permanent deletion foundation and verify failure behavior. This is a pre-production checkpoint.

## 1. Permanent deletion foundation

The legacy trash path bypasses the new job workflow. The new core supports only attachment-free logs and is not wired into the UI.

## 2. API errors

Preserve status and code in ApiError; treat only 404 plus DELETION_JOB_NOT_FOUND as an absent job.

## 3. Idempotency

Do not delete a completed job again; query status after a lost response.

## 4. Lock ordering

Prepare locks the log first. Proposed Finalize follows log → job order and rechecks state. Real concurrency testing remains pending.

## 5. Atomicity

A trigger forces completion UPDATE failure; the test verifies that log deletion rolls back too.

## 6. Attachment validation

Validate original/completed IDs, duplicates, counts and DELETED/PRESERVED. This does not prove physical deletion.

## 7. Trust boundary

Authenticated users can invoke RPCs directly; Fastify checks alone cannot prevent false completion reports. Grants remain unchanged.

## 8. Local storage

A wrong root can produce a false missing-file result. Root identity and shared-reference races need resolution.

## 9. PGlite

An in-memory PostgreSQL environment avoids Docker. Minimal schema and simulated auth.uid() do not validate production RLS.

## 10. Rollback SQL

A JSON array saved from pg_get_functiondef caused 42601. Extract rollback_sql and qualify the return type with public.

## 11. Type safety

Replace two existing any catches in AuthPanel with unknown and property checks; remove unused useNavigate.

## 12. Execution environment

The PowerShell wrapper caused npx to request Executable (E404). Exact binding cause remains unconfirmed; direct commands worked.

## 13. Build and Git

Vite produced 1201 modules, JS 1826.17 kB/gzip 539.05 kB. The 500 kB warning remains. API typecheck passed; API build and commits are unconfirmed.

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


Pending: RPC grants, physical local/cloud deletion, restore conflicts, multi-session tests, API integration, UI, production rollout, API build and Git commits.
