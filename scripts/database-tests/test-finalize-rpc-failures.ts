import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import process from "node:process";
import { readFile } from "node:fs/promises";

// ========================================
// 1. 테스트용 고정 ID
// ========================================

const USER_ID = "00000000-0000-4000-8000-000000000001";

const LOG_ID = "10000000-0000-4000-8000-000000000001";

const JOB_ID = "20000000-0000-4000-8000-000000000001";

const UNKNOWN_JOB_ID = "20000000-0000-4000-8000-000000000999";

// ========================================
// 2. SQL 파일 읽기
// ========================================

async function readSql(relativePath: string) {
  return readFile(new URL(relativePath, import.meta.url), "utf8");
}

// ========================================
// 3. 테스트 환경 초기화
// ========================================

async function createTestDatabase() {
  const db = new PGlite();

  try {
    await db.waitReady;

    await db.exec(await readSql("./schema.sql"));

    await db.exec(await readSql("./fixtures.sql"));

    await db.exec(
      await readSql("../sql/20261213-finalize-log-deletion-lock-order.sql"),
    );

    await db.query(
      `
        SELECT set_config(
          'request.jwt.claim.sub',
          $1,
          false
        )
      `,
      [USER_ID],
    );

    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

// ========================================
// 4. Finalize RPC 호출
// ========================================

async function finalize(db: PGlite, jobId: string = JOB_ID) {
  return db.query(
    `
      SELECT *
      FROM public.finalize_log_deletion(
        $1::uuid
      )
    `,
    [jobId],
  );
}

// ========================================
// 5. 현재 데이터 스냅샷 조회
// ========================================

async function getSnapshot(db: PGlite) {
  const logs = await db.query(
    `
      SELECT *
      FROM public.shiori_items
      ORDER BY id
    `,
  );

  const jobs = await db.query(
    `
      SELECT *
      FROM public.log_deletion_jobs
      ORDER BY id
    `,
  );

  return {
    logs: logs.rows,
    jobs: jobs.rows,
  };
}

// ========================================
// 6. 오류 및 데이터 보존 검사
// ========================================

async function expectFailure(
  db: PGlite,
  expectedError: RegExp,
  jobId: string = JOB_ID,
) {
  // 실패 요청 이전의 데이터
  const before = await getSnapshot(db);

  // 예상한 오류가 발생해야 한다.
  await assert.rejects(() => finalize(db, jobId), expectedError);

  // 실패 요청 이후의 데이터
  const after = await getSnapshot(db);

  // 게시글과 삭제 작업 모두 보존되어야 한다.
  assert.deepEqual(after.logs, before.logs, "게시글 데이터가 변경되었습니다.");

  assert.deepEqual(
    after.jobs,
    before.jobs,
    "삭제 작업 데이터가 변경되었습니다.",
  );
}

// ========================================
// 7. 테스트 실행 도우미
// ========================================

let passed = 0;
let failed = 0;

async function test(name: string, run: (db: PGlite) => Promise<void>) {
  let db: PGlite | undefined;

  try {
    // 테스트마다 새로운 DB 사용
    db = await createTestDatabase();

    await run(db);

    passed++;

    console.log(`[PASS] ${name}`);
  } catch (error) {
    failed++;

    console.error(`[FAIL] ${name}`);
    console.error(error);
  } finally {
    if (db) {
      await db.close();
    }
  }
}

// ========================================
// 8. 비정상 상황 테스트
// ========================================

async function main() {
  // ------------------------------------
  // TEST 01. 존재하지 않는 삭제 작업
  // ------------------------------------

  await test("존재하지 않는 삭제 작업 차단", async (db) => {
    await expectFailure(db, /DELETION_JOB_NOT_FOUND/, UNKNOWN_JOB_ID);
  });

  // ------------------------------------
  // TEST 02. 첨부파일 처리 대기
  // ------------------------------------

  await test("첨부파일 처리 미완료 차단", async (db) => {
    await db.exec(`
        UPDATE public.log_deletion_jobs
        SET status = 'WAITING_ATTACHMENTS';
      `);

    await expectFailure(db, /ATTACHMENTS_NOT_DONE/);
  });

  // ------------------------------------
  // TEST 03. 실패 상태
  // ------------------------------------

  await test("실패 상태의 삭제 작업 차단", async (db) => {
    await db.exec(`
        UPDATE public.log_deletion_jobs
        SET status = 'FAILED';
      `);

    await expectFailure(db, /ATTACHMENTS_NOT_DONE/);
  });

  // ------------------------------------
  // TEST 04. 잘못된 JSON 배열
  // ------------------------------------

  await test("첨부파일 배열 형식 오류 차단", async (db) => {
    await db.exec(`
        UPDATE public.log_deletion_jobs
        SET attachments = '{}'::jsonb;
      `);

    await expectFailure(db, /INVALID_ATTACHMENTS/);
  });

  // ------------------------------------
  // TEST 05. 완료 기록 개수 불일치
  // ------------------------------------

  await test("첨부파일 완료 기록 개수 불일치 차단", async (db) => {
    await db.exec(`
        UPDATE public.log_deletion_jobs
        SET
          attachments =
            '[{"id":"attachment-1"}]'::jsonb,
          completed_attachments =
            '[]'::jsonb;
      `);

    await expectFailure(db, /ATTACHMENT_COUNT_MISMATCH/);
  });

  // ------------------------------------
  // TEST 06. 첨부파일 ID 불일치
  // ------------------------------------

  await test("잘못된 첨부파일 ID 차단", async (db) => {
    await db.exec(`
        UPDATE public.log_deletion_jobs
        SET
          attachments =
            '[{"id":"attachment-1"}]'::jsonb,

          completed_attachments =
            '[
              {
                "attachment_id":"attachment-2",
                "result":"DELETED"
              }
            ]'::jsonb;
      `);

    await expectFailure(db, /ATTACHMENT_RESULTS_INVALID/);
  });

  // ------------------------------------
  // TEST 07. 잘못된 처리 결과
  // ------------------------------------

  await test("실패한 첨부파일을 완료로 처리하지 않음", async (db) => {
    await db.exec(`
        UPDATE public.log_deletion_jobs
        SET
          attachments =
            '[{"id":"attachment-1"}]'::jsonb,

          completed_attachments =
            '[
              {
                "attachment_id":"attachment-1",
                "result":"FAILED"
              }
            ]'::jsonb;
      `);

    await expectFailure(db, /ATTACHMENT_RESULTS_INVALID/);
  });

  // ------------------------------------
  // TEST 08. 원본 첨부파일 ID 중복
  // ------------------------------------

  await test("중복 첨부파일 ID 차단", async (db) => {
    await db.exec(`
        UPDATE public.log_deletion_jobs
        SET
          attachments =
            '[
              {"id":"attachment-1"},
              {"id":"attachment-1"}
            ]'::jsonb,

          completed_attachments =
            '[
              {
                "attachment_id":"attachment-1",
                "result":"DELETED"
              },
              {
                "attachment_id":"attachment-2",
                "result":"PRESERVED"
              }
            ]'::jsonb;
      `);

    await expectFailure(db, /DUPLICATE_ATTACHMENT_ID/);
  });

  // ------------------------------------
  // TEST 09. 첨부파일 스냅샷 변경
  // ------------------------------------

  await test("삭제 준비 이후 첨부파일 변경 차단", async (db) => {
    await db.exec(`
        UPDATE public.shiori_items
        SET attachments =
          '[{"id":"new-attachment"}]'::jsonb;
      `);

    await expectFailure(db, /ATTACHMENTS_CHANGED/);
  });

  // ------------------------------------
  // TEST 10. 복구된 게시글
  // ------------------------------------

  await test("휴지통에서 복구된 게시글 삭제 차단", async (db) => {
    await db.query(
      `
          UPDATE public.shiori_items
          SET is_deleted = false
          WHERE id = $1::uuid
        `,
      [LOG_ID],
    );

    await expectFailure(db, /TRASHED_LOG_NOT_FOUND/);
  });

  // ------------------------------------
  // TEST 11. UPDATE 실패 및 원자성
  // ------------------------------------

  await test("완료 기록 실패 시 게시글 삭제 롤백", async (db) => {
    // 삭제 작업이 COMPLETED로 변경되는 순간
    // 의도적으로 오류를 발생시키는 테스트 함수

    await db.exec(`
        CREATE FUNCTION public.test_fail_completion()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
          IF NEW.status = 'COMPLETED' THEN
            RAISE EXCEPTION
              'TEST_FORCED_COMPLETION_FAILURE';
          END IF;

          RETURN NEW;
        END;
        $$;

        CREATE TRIGGER test_fail_completion_trigger
        BEFORE UPDATE
        ON public.log_deletion_jobs
        FOR EACH ROW
        EXECUTE FUNCTION
          public.test_fail_completion();
      `);

    await expectFailure(db, /TEST_FORCED_COMPLETION_FAILURE/);
  });

  // ======================================
  // 9. 최종 결과
  // ======================================

  console.log("\n============================");
  console.log(`TOTAL  : ${passed + failed}`);
  console.log(`PASSED : ${passed}`);
  console.log(`FAILED : ${failed}`);
  console.log("============================");

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("[FATAL]", error);
  process.exitCode = 1;
});
