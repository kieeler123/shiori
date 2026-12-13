import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import process from "node:process";

async function main() {
  // 1. 메모리 기반 PostgreSQL 생성
  // 실제 Supabase에는 접속하지 않는다.
  const db = new PGlite();

  try {
    await db.waitReady;

    console.log("[PASS] PostgreSQL 초기화");

    // 2. PostgreSQL 버전 확인
    const version = await db.query<{
      version: string;
    }>("SELECT version()");

    console.log(version.rows[0]?.version);

    // 3. 테스트 테이블 생성
    await db.exec(`
      CREATE TABLE test_logs (
        id integer PRIMARY KEY,
        title text NOT NULL,
        is_deleted boolean DEFAULT false
      );
    `);

    console.log("[PASS] 테스트 테이블 생성");

    // 4. 테스트 데이터 등록
    await db.query(
      `
        INSERT INTO test_logs (id, title)
        VALUES ($1, $2)
      `,
      [1, "Test Log"],
    );

    // 5. 데이터 조회 및 검증
    const result = await db.query<{
      id: number;
      title: string;
      is_deleted: boolean;
    }>("SELECT * FROM test_logs");

    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0]?.title, "Test Log");

    console.log("[PASS] INSERT 및 SELECT");

    // 6. PL/pgSQL 함수 생성
    await db.exec(`
      CREATE FUNCTION test_add(
        a integer,
        b integer
      )
      RETURNS integer
      LANGUAGE plpgsql
      AS $$
      BEGIN
        RETURN a + b;
      END;
      $$;
    `);

    console.log("[PASS] PL/pgSQL 함수 생성");

    // 7. 함수 실행 및 반환값 검증
    const functionResult = await db.query<{
      result: number;
    }>("SELECT test_add(10, 20) AS result");

    assert.equal(functionResult.rows[0]?.result, 30);

    console.log("[PASS] PL/pgSQL 함수 실행");

    // 8. 트랜잭션 롤백 테스트
    await db.exec(`
      BEGIN;

      UPDATE test_logs
      SET is_deleted = true
      WHERE id = 1;

      ROLLBACK;
    `);

    const rollbackResult = await db.query<{
      is_deleted: boolean;
    }>(`
      SELECT is_deleted
      FROM test_logs
      WHERE id = 1
    `);

    assert.equal(rollbackResult.rows[0]?.is_deleted, false);

    console.log("[PASS] 트랜잭션 롤백");

    console.log("\n============================");
    console.log("TOTAL  : 6");
    console.log("PASSED : 6");
    console.log("FAILED : 0");
    console.log("============================");
  } finally {
    // 9. 데이터베이스 종료 및 자원 해제
    await db.close();
  }
}

main().catch((error) => {
  console.error("[FAIL]", error);
  process.exitCode = 1;
});
