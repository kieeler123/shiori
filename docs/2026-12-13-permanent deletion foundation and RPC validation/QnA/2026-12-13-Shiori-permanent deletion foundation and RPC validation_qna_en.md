# Questions and answers — permanent deletion foundation and RPC validation

2026-12-13

## Q1. What is the key principle and verification scope of Permanent deletion foundation?

<details><summary>Answer and explanation</summary>

The legacy trash path bypasses the new job workflow. The new core supports only attachment-free logs and is not wired into the UI.

</details>

## Q2. What is the key principle and verification scope of API errors?

<details><summary>Answer and explanation</summary>

Preserve status and code in ApiError; treat only 404 plus DELETION_JOB_NOT_FOUND as an absent job.

</details>

## Q3. What is the key principle and verification scope of Idempotency?

<details><summary>Answer and explanation</summary>

Do not delete a completed job again; query status after a lost response.

</details>

## Q4. What is the key principle and verification scope of Lock ordering?

<details><summary>Answer and explanation</summary>

Prepare locks the log first. Proposed Finalize follows log → job order and rechecks state. Real concurrency testing remains pending.

</details>

## Q5. What is the key principle and verification scope of Atomicity?

<details><summary>Answer and explanation</summary>

A trigger forces completion UPDATE failure; the test verifies that log deletion rolls back too.

</details>

## Q6. What is the key principle and verification scope of Attachment validation?

<details><summary>Answer and explanation</summary>

Validate original/completed IDs, duplicates, counts and DELETED/PRESERVED. This does not prove physical deletion.

</details>

## Q7. What is the key principle and verification scope of Trust boundary?

<details><summary>Answer and explanation</summary>

Authenticated users can invoke RPCs directly; Fastify checks alone cannot prevent false completion reports. Grants remain unchanged.

</details>

## Q8. What is the key principle and verification scope of Local storage?

<details><summary>Answer and explanation</summary>

A wrong root can produce a false missing-file result. Root identity and shared-reference races need resolution.

</details>

## Q9. What is the key principle and verification scope of PGlite?

<details><summary>Answer and explanation</summary>

An in-memory PostgreSQL environment avoids Docker. Minimal schema and simulated auth.uid() do not validate production RLS.

</details>

## Q10. What is the key principle and verification scope of Rollback SQL?

<details><summary>Answer and explanation</summary>

A JSON array saved from pg_get_functiondef caused 42601. Extract rollback_sql and qualify the return type with public.

</details>

## Q11. What is the key principle and verification scope of Type safety?

<details><summary>Answer and explanation</summary>

Replace two existing any catches in AuthPanel with unknown and property checks; remove unused useNavigate.

</details>

## Q12. What is the key principle and verification scope of Execution environment?

<details><summary>Answer and explanation</summary>

The PowerShell wrapper caused npx to request Executable (E404). Exact binding cause remains unconfirmed; direct commands worked.

</details>

## Q13. What is the key principle and verification scope of Build and Git?

<details><summary>Answer and explanation</summary>

Vite produced 1201 modules, JS 1826.17 kB/gzip 539.05 kB. The 500 kB warning remains. API typecheck passed; API build and commits are unconfirmed.

</details>
