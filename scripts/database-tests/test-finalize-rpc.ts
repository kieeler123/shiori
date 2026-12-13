import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import process from "node:process";
import { readFile } from "node:fs/promises";

// ========================================
// 1. 테스트용 고정 ID
// ========================================

const USER_ID = "00000000-0000-4000-8000-000000000001";

const OTHER_USER_ID = "00000000-0000-4000-8000-000000000002";

const LOG_ID = "10000000-0000-4000-8000-000000000001";

const JOB_ID = "20000000-0000-4000-8000-000000000001";

// ========================================
// 2. RPC 반환 타입
// ========================================

type FinalizeResult = {
  id: string;
  log_id: string;
  user_id: string;
  status: string;
  completed_at: string | Date | null;
};

// ========================================
// 3. SQL 파일 읽기
// ========================================

async function readSql(relativePath: string) {
  return readFile(new URL(relativePath, import.meta.url), "utf8");
}

// ========================================
// 4. 테스트용 인증 사용자 설정
// ========================================

async function setTestUser(db: PGlite, userId: string) {
  await db.query(
    `
      SELECT set_config(
        'request.jwt.claim.sub',
        $1,
        false
      )
    `,
    [userId],
  );
}

// ========================================
// 5. 실제 Finalize RPC 호출
// ========================================

async function finalize(db: PGlite, jobId: string) {
  const result = await db.query<FinalizeResult>(
    `
      SELECT *
      FROM public.finalize_log_deletion(
        $1::uuid
      )
    `,
    [jobId],
  );

  assert.equal(result.rows.length, 1);

  return result.rows[0];
}

// ========================================
// 6. 테스트 실행
// ========================================

async function main() {
  const db = new PGlite();

  let passed = 0;

  try {
    await db.waitReady;

    // 테스트 스키마 등록
    await db.exec(await readSql("./schema.sql"));

    passed++;
    console.log("[PASS] 테스트 스키마 등록");

    // 가상 데이터 등록
    await db.exec(await readSql("./fixtures.sql"));

    passed++;
    console.log("[PASS] 테스트 데이터 등록");

    // 실제 개선 RPC SQL 파일 등록
    await db.exec(
      await readSql("../sql/20261213-finalize-log-deletion-lock-order.sql"),
    );

    passed++;
    console.log("[PASS] 개선 Finalize RPC 등록");

    // ------------------------------------
    // 인증되지 않은 요청 차단
    // ------------------------------------

    await setTestUser(db, "");

    await assert.rejects(() => finalize(db, JOB_ID), /UNAUTHORIZED/);

    passed++;
    console.log("[PASS] 미인증 요청 차단");

    // ------------------------------------
    // 다른 사용자 삭제 작업 접근 차단
    // ------------------------------------

    await setTestUser(db, OTHER_USER_ID);

    await assert.rejects(() => finalize(db, JOB_ID), /DELETION_JOB_NOT_FOUND/);

    passed++;
    console.log("[PASS] 다른 사용자 접근 차단");

    // ------------------------------------
    // 정상 사용자 인증
    // ------------------------------------

    await setTestUser(db, USER_ID);

    // ------------------------------------
    // 정상 영구 삭제
    // ------------------------------------

    const result = await finalize(db, JOB_ID);

    assert.equal(result.id, JOB_ID);
    assert.equal(result.log_id, LOG_ID);
    assert.equal(result.user_id, USER_ID);
    assert.equal(result.status, "COMPLETED");
    assert.ok(result.completed_at);

    passed++;
    console.log("[PASS] 정상 영구 삭제");

    // ------------------------------------
    // 실제 게시글 삭제 여부
    // ------------------------------------

    const remainingLog = await db.query(
      `
        SELECT id
        FROM public.shiori_items
        WHERE id = $1::uuid
      `,
      [LOG_ID],
    );

    assert.equal(remainingLog.rows.length, 0);

    passed++;
    console.log("[PASS] 원본 게시글 삭제 확인");

    // ------------------------------------
    // 삭제 작업 기록 유지 여부
    // ------------------------------------

    const remainingJob = await db.query<{
      status: string;
    }>(
      `
        SELECT status
        FROM public.log_deletion_jobs
        WHERE id = $1::uuid
      `,
      [JOB_ID],
    );

    assert.equal(remainingJob.rows.length, 1);

    assert.equal(remainingJob.rows[0]?.status, "COMPLETED");

    passed++;
    console.log("[PASS] 삭제 작업 기록 유지");

    // ------------------------------------
    // 동일 작업 재호출 및 멱등성
    // ------------------------------------

    const repeatedResult = await finalize(db, JOB_ID);

    assert.equal(repeatedResult.status, "COMPLETED");

    assert.equal(repeatedResult.id, result.id);

    assert.deepEqual(repeatedResult.completed_at, result.completed_at);

    passed++;
    console.log("[PASS] 완료 작업 재호출 및 멱등성");

    // ------------------------------------
    // 결과 출력
    // ------------------------------------

    console.log("\n============================");
    console.log("TOTAL  : 9");
    console.log(`PASSED : ${passed}`);
    console.log(`FAILED : ${9 - passed}`);
    console.log("============================");
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("[FAIL]", error);
  process.exitCode = 1;
});
