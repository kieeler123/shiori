import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import process from "node:process";
import { readFile } from "node:fs/promises";

// ========================================
// 1. 테스트용 ID 및 SQL 경로
// ========================================

const USER_ID = "00000000-0000-4000-8000-000000000001";

const LOG_ID = "10000000-0000-4000-8000-000000000001";

const JOB_ID = "20000000-0000-4000-8000-000000000001";

const IMPROVED_SQL = "../sql/20261213-finalize-log-deletion-lock-order.sql";

const ROLLBACK_SQL = "../sql/20261213-finalize-log-deletion-rollback.sql";

// ========================================
// 2. 타입 정의
// ========================================

type Attachment = {
  id: string;
  name: string;
  path: string;
  storageType: "local" | "supabase";
};

type CompletedAttachment = {
  attachment_id: string;
  result: "DELETED" | "PRESERVED";
};

type FinalizeResult = {
  id: string;
  log_id: string;
  user_id: string;
  status: string;
  attachments: Attachment[];
  completed_attachments: CompletedAttachment[];
  completed_at: string | Date | null;
};

// ========================================
// 3. 테스트용 첨부파일
// ========================================

const ATTACHMENT_1: Attachment = {
  id: "attachment-1",
  name: "test-image.png",
  path: "attachments/test-image.png",
  storageType: "local",
};

const ATTACHMENT_2: Attachment = {
  id: "attachment-2",
  name: "test-document.md",
  path: "logs/test-document.md",
  storageType: "supabase",
};

const ATTACHMENT_3: Attachment = {
  id: "attachment-3",
  name: "test-note.txt",
  path: "attachments/test-note.txt",
  storageType: "local",
};

// ========================================
// 4. SQL 파일 읽기
// ========================================

async function readSql(relativePath: string) {
  return readFile(new URL(relativePath, import.meta.url), "utf8");
}

// ========================================
// 5. 독립적인 테스트 DB 생성
// ========================================

async function createTestDatabase(sqlPath = IMPROVED_SQL) {
  const db = new PGlite();

  try {
    await db.waitReady;

    await db.exec(await readSql("./schema.sql"));

    await db.exec(await readSql("./fixtures.sql"));

    await db.exec(await readSql(sqlPath));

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
// 6. 첨부파일 테스트 데이터 설정
// ========================================

async function setAttachments(
  db: PGlite,
  attachments: Attachment[],
  completed: CompletedAttachment[],
) {
  // 게시글과 삭제 작업의 첨부파일
  // 스냅샷을 동일하게 설정한다.

  await db.transaction(async (tx) => {
    await tx.query(
      `
        UPDATE public.shiori_items
        SET attachments = $1::jsonb
        WHERE id = $2::uuid
      `,
      [JSON.stringify(attachments), LOG_ID],
    );

    await tx.query(
      `
        UPDATE public.log_deletion_jobs
        SET
          attachments = $1::jsonb,
          completed_attachments = $2::jsonb,
          status = 'ATTACHMENTS_DONE'
        WHERE id = $3::uuid
      `,
      [JSON.stringify(attachments), JSON.stringify(completed), JOB_ID],
    );
  });
}

// ========================================
// 7. Finalize RPC 호출
// ========================================

async function finalize(db: PGlite) {
  const response = await db.query<FinalizeResult>(
    `
        SELECT *
        FROM public.finalize_log_deletion(
          $1::uuid
        )
      `,
    [JOB_ID],
  );

  assert.equal(response.rows.length, 1);

  const result = response.rows[0];

  assert.ok(result);

  return result;
}

// ========================================
// 8. 정상 삭제 결과 검증
// ========================================

async function expectSuccess(
  db: PGlite,
  attachments: Attachment[],
  completed: CompletedAttachment[],
) {
  await setAttachments(db, attachments, completed);

  const result = await finalize(db);

  assert.equal(result.id, JOB_ID);
  assert.equal(result.log_id, LOG_ID);
  assert.equal(result.user_id, USER_ID);
  assert.equal(result.status, "COMPLETED");

  assert.ok(result.completed_at);

  assert.deepEqual(result.attachments, attachments);

  assert.deepEqual(result.completed_attachments, completed);

  // 원본 게시글 삭제 확인

  const logs = await db.query(
    `
      SELECT id
      FROM public.shiori_items
      WHERE id = $1::uuid
    `,
    [LOG_ID],
  );

  assert.equal(logs.rows.length, 0);

  // 삭제 작업 기록 유지 확인

  const jobs = await db.query<FinalizeResult>(
    `
        SELECT *
        FROM public.log_deletion_jobs
        WHERE id = $1::uuid
      `,
    [JOB_ID],
  );

  assert.equal(jobs.rows.length, 1);

  assert.equal(jobs.rows[0]?.status, "COMPLETED");

  assert.deepEqual(jobs.rows[0]?.completed_attachments, completed);

  return result;
}

// ========================================
// 9. 현재 RPC 정의 조회
// ========================================

async function getFunctionDefinition(db: PGlite) {
  const result = await db.query<{
    definition: string;
  }>(`
    SELECT pg_get_functiondef(
      'public.finalize_log_deletion(uuid)'
      ::regprocedure
    ) AS definition
  `);

  const definition = result.rows[0]?.definition;

  assert.ok(definition);

  return definition;
}

// ========================================
// 10. 테스트 실행 도우미
// ========================================

let passed = 0;
let failed = 0;

async function test(name: string, run: () => Promise<void>) {
  try {
    await run();

    passed++;

    console.log(`[PASS] ${name}`);
  } catch (error) {
    failed++;

    console.error(`[FAIL] ${name}`);
    console.error(error);
  }
}

async function withDatabase(
  run: (db: PGlite) => Promise<void>,
  sqlPath = IMPROVED_SQL,
) {
  const db = await createTestDatabase(sqlPath);

  try {
    await run(db);
  } finally {
    await db.close();
  }
}

// ========================================
// 11. 테스트 실행
// ========================================

async function main() {
  // TEST 01
  await test("첨부파일 1개 DELETED", async () => {
    await withDatabase(async (db) => {
      await expectSuccess(
        db,
        [ATTACHMENT_1],
        [
          {
            attachment_id: ATTACHMENT_1.id,
            result: "DELETED",
          },
        ],
      );
    });
  });

  // TEST 02
  await test("첨부파일 1개 PRESERVED", async () => {
    await withDatabase(async (db) => {
      await expectSuccess(
        db,
        [ATTACHMENT_2],
        [
          {
            attachment_id: ATTACHMENT_2.id,
            result: "PRESERVED",
          },
        ],
      );
    });
  });

  // TEST 03
  await test("첨부파일 여러 개 DELETED", async () => {
    await withDatabase(async (db) => {
      const attachments = [ATTACHMENT_1, ATTACHMENT_2, ATTACHMENT_3];

      await expectSuccess(
        db,
        attachments,
        attachments.map((attachment) => ({
          attachment_id: attachment.id,
          result: "DELETED",
        })),
      );
    });
  });

  // TEST 04
  await test("DELETED와 PRESERVED 혼합 처리", async () => {
    await withDatabase(async (db) => {
      await expectSuccess(
        db,
        [ATTACHMENT_1, ATTACHMENT_2],
        [
          {
            attachment_id: ATTACHMENT_1.id,
            result: "DELETED",
          },
          {
            attachment_id: ATTACHMENT_2.id,
            result: "PRESERVED",
          },
        ],
      );
    });
  });

  // TEST 05
  await test("완료 기록의 배열 순서가 달라도 정상 처리", async () => {
    await withDatabase(async (db) => {
      await expectSuccess(
        db,
        [ATTACHMENT_1, ATTACHMENT_2],
        [
          {
            attachment_id: ATTACHMENT_2.id,
            result: "PRESERVED",
          },
          {
            attachment_id: ATTACHMENT_1.id,
            result: "DELETED",
          },
        ],
      );
    });
  });

  // TEST 06
  await test("첨부파일 있는 작업의 멱등성", async () => {
    await withDatabase(async (db) => {
      const first = await expectSuccess(
        db,
        [ATTACHMENT_1],
        [
          {
            attachment_id: ATTACHMENT_1.id,
            result: "DELETED",
          },
        ],
      );

      const second = await finalize(db);

      assert.deepEqual(second, first);
    });
  });

  // TEST 07
  await test("기존 RPC SQL 등록", async () => {
    await withDatabase(async (db) => {
      const definition = await getFunctionDefinition(db);

      assert.match(definition, /finalize_log_deletion/i);
    }, ROLLBACK_SQL);
  });

  // TEST 08
  await test("기존 RPC를 개선 RPC로 교체", async () => {
    await withDatabase(async (db) => {
      const before = await getFunctionDefinition(db);

      await db.exec(await readSql(IMPROVED_SQL));

      const after = await getFunctionDefinition(db);

      assert.notEqual(after, before);
    }, ROLLBACK_SQL);
  });

  // TEST 09
  await test("Rollback SQL로 기존 RPC 정의 복원", async () => {
    await withDatabase(async (db) => {
      const original = await getFunctionDefinition(db);

      await db.exec(await readSql(IMPROVED_SQL));

      const improved = await getFunctionDefinition(db);

      assert.notEqual(improved, original);

      await db.exec(await readSql(ROLLBACK_SQL));

      const restored = await getFunctionDefinition(db);

      assert.equal(restored, original);
    }, ROLLBACK_SQL);
  });

  // TEST 10
  await test("복원된 기존 RPC 정상 실행", async () => {
    await withDatabase(async (db) => {
      // 개선 RPC에서 기존 RPC로 복원

      await db.exec(await readSql(ROLLBACK_SQL));

      await expectSuccess(
        db,
        [ATTACHMENT_1, ATTACHMENT_2],
        [
          {
            attachment_id: ATTACHMENT_1.id,
            result: "DELETED",
          },
          {
            attachment_id: ATTACHMENT_2.id,
            result: "PRESERVED",
          },
        ],
      );
    });
  });

  // ======================================
  // 12. 최종 결과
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
