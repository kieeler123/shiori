import assert from "node:assert/strict";
import process from "node:process";

import { ApiError, createApiError } from "../src/lib/apiError";

import { isDeletionJobNotFound } from "../src/features/shiori/repo/deletionStatusError";

// ========================================
// 1. 테스트 실행 및 결과 집계
// ========================================

let passed = 0;
let failed = 0;

function test(name: string, callback: () => void): void {
  try {
    callback();

    passed++;
    console.log(`[PASS] ${name}`);
  } catch (error) {
    failed++;
    console.error(`[FAIL] ${name}`);
    console.error(error);
  }
}

// ========================================
// 2. 삭제 작업 없음 판별 테스트
// ========================================

test("404 + DELETION_JOB_NOT_FOUND", () => {
  const error = createApiError(404, {
    error: "DELETION_JOB_NOT_FOUND",
  });

  assert.equal(error.status, 404);
  assert.equal(error.code, "DELETION_JOB_NOT_FOUND");

  assert.equal(isDeletionJobNotFound(error), true);
});

test("404 + LOG_NOT_FOUND", () => {
  const error = createApiError(404, {
    error: "LOG_NOT_FOUND",
  });

  assert.equal(isDeletionJobNotFound(error), false);
});

test("404 + 잘못된 API 경로", () => {
  const error = createApiError(404, {
    error: "NOT_FOUND",
  });

  assert.equal(isDeletionJobNotFound(error), false);
});

test("404 + 오류 코드 없음", () => {
  const error = createApiError(404, null);

  assert.equal(error.code, null);

  assert.equal(isDeletionJobNotFound(error), false);
});

test("401 + 인증 실패", () => {
  const error = createApiError(401, {
    error: "UNAUTHORIZED",
  });

  assert.equal(isDeletionJobNotFound(error), false);
});

test("403 + 소유권 불일치", () => {
  const error = createApiError(403, {
    error: "DELETION_JOB_OWNER_MISMATCH",
  });

  assert.equal(isDeletionJobNotFound(error), false);
});

test("500 + 서버 오류", () => {
  const error = createApiError(500, {
    error: "GET_PERMANENT_DELETE_STATUS_FAILED",
  });

  assert.equal(isDeletionJobNotFound(error), false);
});

test("네트워크 오류", () => {
  const error = new TypeError("Failed to fetch");

  assert.equal(isDeletionJobNotFound(error), false);
});

test("500 + DELETION_JOB_NOT_FOUND", () => {
  const error = createApiError(500, {
    error: "DELETION_JOB_NOT_FOUND",
  });

  assert.equal(isDeletionJobNotFound(error), false);
});

// ========================================
// 3. ApiError 클래스 테스트
// ========================================

test("기존 생성자 하위 호환성", () => {
  const error = new ApiError(404, "Not Found");

  assert.equal(error.status, 404);
  assert.equal(error.message, "Not Found");
  assert.equal(error.code, null);

  assert.ok(error instanceof ApiError);
  assert.ok(error instanceof Error);
});

test("서버 오류 메시지 보존", () => {
  const error = createApiError(500, {
    error: "SERVER_ERROR",
    message: "서버 오류가 발생했습니다.",
  });

  assert.equal(error.message, "서버 오류가 발생했습니다.");

  assert.equal(error.code, "SERVER_ERROR");
});

test("잘못된 오류 응답 타입 처리", () => {
  const error = createApiError(404, {
    error: 123,
    message: false,
  });

  assert.equal(error.code, null);

  assert.equal(error.message, "API 요청 실패 (404)");

  assert.equal(isDeletionJobNotFound(error), false);
});

test("문자열 오류 응답 처리", () => {
  const error = createApiError(500, "Internal Server Error");

  assert.equal(error.code, null);

  assert.equal(error.message, "API 요청 실패 (500)");
});

test("사용자 지정 기본 메시지 처리", () => {
  const error = createApiError(500, null, "삭제 API 요청 실패");

  assert.equal(error.message, "삭제 API 요청 실패");
});

test("일반 객체의 ApiError 위장 차단", () => {
  const error = {
    name: "ApiError",
    status: 404,
    code: "DELETION_JOB_NOT_FOUND",
  };

  assert.equal(isDeletionJobNotFound(error), false);
});

// ========================================
// 4. 최종 결과
// ========================================

console.log("");
console.log("============================");
console.log(`TOTAL  : ${passed + failed}`);
console.log(`PASSED : ${passed}`);
console.log(`FAILED : ${failed}`);
console.log("============================");

if (failed > 0) {
  process.exitCode = 1;
}
