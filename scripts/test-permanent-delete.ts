import assert from "node:assert/strict";
import process from "node:process";

import {
  executePermanentDeleteCore,
  type PermanentDeleteDependencies,
} from "../src/features/shiori/services/permanentDeleteCore";

import type { AttachmentItem } from "../src/features/shiori/type";

import type {
  PreparePermanentDeleteResponse,
  FinalizeLogDeletionResponse,
  DeletionJobStatusResponse,
} from "../src/features/shiori/repo/logDeletionRepo";

// ========================================
// 1. 테스트용 가상 데이터
// ========================================

const LOG_ID = "test-log-id";
const JOB_ID = "test-job-id";
const COMPLETED_AT = "2026-12-13T12:00:00Z";

const prepared: PreparePermanentDeleteResponse = {
  status: "READY",
  jobId: JOB_ID,
  jobStatus: "ATTACHMENTS_DONE",
  attachments: [],
  completedAttachments: [],
};

const finalized: FinalizeLogDeletionResponse = {
  jobId: JOB_ID,
  logId: LOG_ID,
  status: "COMPLETED",
  completedAttachments: [],
  completedAt: COMPLETED_AT,
};

const completedJob: DeletionJobStatusResponse = {
  jobId: JOB_ID,
  status: "COMPLETED",
  attachments: [],
  completedAttachments: [],
  lastError: null,
  completedAt: COMPLETED_AT,
};

// 첨부파일 존재 여부를 검사하기 위한 테스트 전용 객체
const localAttachment = {
  id: "local-attachment-id",
  storageType: "local",
} as AttachmentItem;

const cloudAttachment = {
  id: "cloud-attachment-id",
  storageType: "supabase",
} as AttachmentItem;

// ========================================
// 2. Mock API 생성 함수
// ========================================

function createMockDependencies(
  overrides: Partial<PermanentDeleteDependencies> = {},
) {
  const calls = {
    getStatus: 0,
    prepare: 0,
    finalize: 0,
  };

  const dependencies: PermanentDeleteDependencies = {
    async getStatus(logId) {
      calls.getStatus++;

      assert.equal(logId, LOG_ID);

      return overrides.getStatus ? overrides.getStatus(logId) : null;
    },

    async prepare(logId) {
      calls.prepare++;

      assert.equal(logId, LOG_ID);

      return overrides.prepare ? overrides.prepare(logId) : prepared;
    },

    async finalize(jobId) {
      calls.finalize++;

      assert.equal(jobId, JOB_ID);

      return overrides.finalize ? overrides.finalize(jobId) : finalized;
    },
  };

  return {
    dependencies,
    calls,
  };
}

// ========================================
// 3. 테스트 실행 도우미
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

// ========================================
// 4. 정상 삭제 테스트
// ========================================

async function main() {
  await test("첨부파일 없는 게시글 정상 삭제", async () => {
    const { dependencies, calls } = createMockDependencies();

    const result = await executePermanentDeleteCore(LOG_ID, dependencies);

    assert.equal(result.status, "COMPLETED");
    assert.equal(result.alreadyCompleted, false);

    assert.deepEqual(calls, {
      getStatus: 1,
      prepare: 1,
      finalize: 1,
    });
  });

  // ======================================
  // 5. 이미 완료된 작업
  // ======================================

  await test("이미 완료된 작업 중복 삭제 방지", async () => {
    const { dependencies, calls } = createMockDependencies({
      getStatus: async () => completedJob,
    });

    const result = await executePermanentDeleteCore(LOG_ID, dependencies);

    assert.equal(result.alreadyCompleted, true);

    assert.equal(calls.prepare, 0);
    assert.equal(calls.finalize, 0);
  });

  // ======================================
  // 6. 로컬 첨부파일 삭제 차단
  // ======================================

  await test("로컬 첨부파일 포함 게시글 삭제 차단", async () => {
    const { dependencies, calls } = createMockDependencies({
      prepare: async () => ({
        ...prepared,
        jobStatus: "WAITING_ATTACHMENTS",
        attachments: [localAttachment],
      }),
    });

    await assert.rejects(
      () => executePermanentDeleteCore(LOG_ID, dependencies),
      /ATTACHMENT_DELETION_NOT_SUPPORTED_YET/,
    );

    assert.equal(calls.finalize, 0);
  });

  // ======================================
  // 7. Supabase 첨부파일 삭제 차단
  // ======================================

  await test("Supabase 첨부파일 포함 게시글 삭제 차단", async () => {
    const { dependencies, calls } = createMockDependencies({
      prepare: async () => ({
        ...prepared,
        jobStatus: "WAITING_ATTACHMENTS",
        attachments: [cloudAttachment],
      }),
    });

    await assert.rejects(
      () => executePermanentDeleteCore(LOG_ID, dependencies),
      /ATTACHMENT_DELETION_NOT_SUPPORTED_YET/,
    );

    assert.equal(calls.finalize, 0);
  });

  // ======================================
  // 8. 잘못된 게시글 ID
  // ======================================

  await test("빈 게시글 ID 차단", async () => {
    const { dependencies, calls } = createMockDependencies();

    await assert.rejects(
      () => executePermanentDeleteCore("", dependencies),
      /INVALID_LOG_ID/,
    );

    assert.equal(calls.getStatus, 0);
    assert.equal(calls.prepare, 0);
    assert.equal(calls.finalize, 0);
  });

  // ======================================
  // 9. 삭제 작업 ID 불일치
  // ======================================

  await test("삭제 작업 ID 불일치 차단", async () => {
    const { dependencies, calls } = createMockDependencies({
      getStatus: async () => ({
        ...completedJob,
        status: "ATTACHMENTS_DONE",
        completedAt: null,
      }),

      prepare: async () => ({
        ...prepared,
        jobId: "different-job-id",
      }),
    });

    await assert.rejects(
      () => executePermanentDeleteCore(LOG_ID, dependencies),
      /DELETION_JOB_MISMATCH/,
    );

    assert.equal(calls.finalize, 0);
  });

  // ======================================
  // 10. 최종 삭제 응답 불일치
  // ======================================

  await test("Finalize 응답 게시글 ID 불일치", async () => {
    const { dependencies, calls } = createMockDependencies({
      finalize: async () => ({
        ...finalized,
        logId: "different-log-id",
      }),
    });

    await assert.rejects(
      () => executePermanentDeleteCore(LOG_ID, dependencies),
      /DELETION_RESULT_MISMATCH/,
    );

    assert.equal(calls.finalize, 1);
  });

  // ======================================
  // 11. Prepare API 실패
  // ======================================

  await test("Prepare 실패 시 Finalize 호출 방지", async () => {
    const { dependencies, calls } = createMockDependencies({
      prepare: async () => {
        throw new Error("NETWORK_ERROR");
      },
    });

    await assert.rejects(
      () => executePermanentDeleteCore(LOG_ID, dependencies),
      /NETWORK_ERROR/,
    );

    assert.equal(calls.finalize, 0);
  });

  // ======================================
  // 12. Finalize 네트워크 실패
  // ======================================

  await test("Finalize 네트워크 오류 전달", async () => {
    const { dependencies } = createMockDependencies({
      finalize: async () => {
        throw new Error("NETWORK_ERROR");
      },
    });

    await assert.rejects(
      () => executePermanentDeleteCore(LOG_ID, dependencies),
      /NETWORK_ERROR/,
    );
  });

  // ======================================
  // 13. 응답 유실 이후 재시도
  // ======================================

  await test("Finalize 응답 유실 이후 완료 상태 확인", async () => {
    let serverCompleted = false;

    const { dependencies, calls } = createMockDependencies({
      getStatus: async () => (serverCompleted ? completedJob : null),

      finalize: async () => {
        serverCompleted = true;

        throw new Error("RESPONSE_LOST");
      },
    });

    await assert.rejects(
      () => executePermanentDeleteCore(LOG_ID, dependencies),
      /RESPONSE_LOST/,
    );

    const result = await executePermanentDeleteCore(LOG_ID, dependencies);

    assert.equal(result.alreadyCompleted, true);
    assert.equal(calls.finalize, 1);
  });

  // ======================================
  // 14. 최종 테스트 결과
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
  console.error(error);
  process.exitCode = 1;
});
