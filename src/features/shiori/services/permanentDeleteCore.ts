import type {
  DeletionJobStatusResponse,
  PreparePermanentDeleteResponse,
  FinalizeLogDeletionResponse,
} from "../repo/logDeletionRepo";

// ========================================
// 1. 영구 삭제 실행 결과
// ========================================

export type PermanentDeleteResult = {
  logId: string;
  jobId: string;
  status: "COMPLETED";
  completedAt: string;
  alreadyCompleted: boolean;
};

// ========================================
// 2. Service에서 사용하는 API 의존성
// ========================================

export type PermanentDeleteDependencies = {
  getStatus: (logId: string) => Promise<DeletionJobStatusResponse | null>;

  prepare: (logId: string) => Promise<PreparePermanentDeleteResponse>;

  finalize: (jobId: string) => Promise<FinalizeLogDeletionResponse>;
};

// ========================================
// 3. 영구 삭제 실행 Service
// ========================================

export async function executePermanentDeleteCore(
  logId: string,
  dependencies: PermanentDeleteDependencies,
): Promise<PermanentDeleteResult> {
  // 1. 입력값 검증
  if (typeof logId !== "string" || !logId.trim()) {
    throw new Error("INVALID_LOG_ID");
  }

  // 2. 기존 삭제 작업 조회
  const existingJob = await dependencies.getStatus(logId);

  // 3. 이미 완료된 작업이라면 중복 삭제하지 않는다.
  if (existingJob?.status === "COMPLETED") {
    if (
      typeof existingJob.completedAt !== "string" ||
      !existingJob.completedAt.trim()
    ) {
      throw new Error("INVALID_COMPLETED_JOB");
    }

    return {
      logId,
      jobId: existingJob.jobId,
      status: "COMPLETED",
      completedAt: existingJob.completedAt,
      alreadyCompleted: true,
    };
  }

  // 4. 실패 상태의 작업은 자동 진행하지 않는다.
  if (existingJob?.status === "FAILED") {
    throw new Error("DELETION_JOB_FAILED");
  }

  // 5. 기존 작업에 첨부파일이 있다면 중단한다.
  if (existingJob && existingJob.attachments.length > 0) {
    throw new Error("ATTACHMENT_DELETION_NOT_SUPPORTED_YET");
  }

  // 6. 삭제 작업 준비
  const prepared = await dependencies.prepare(logId);

  // 7. 기존 작업과 다른 작업이 반환되면 중단한다.
  if (existingJob && existingJob.jobId !== prepared.jobId) {
    throw new Error("DELETION_JOB_MISMATCH");
  }

  // 8. 현재 버전은 첨부파일 없는 게시글만 지원한다.
  if (prepared.attachments.length > 0) {
    throw new Error("ATTACHMENT_DELETION_NOT_SUPPORTED_YET");
  }

  // 9. 첨부파일이 없으므로 완료 기록도 없어야 한다.
  if (prepared.completedAttachments.length !== 0) {
    throw new Error("INVALID_COMPLETED_ATTACHMENTS");
  }

  // 10. 최종 삭제 가능한 상태인지 확인한다.
  if (prepared.jobStatus !== "ATTACHMENTS_DONE") {
    throw new Error("DELETION_JOB_NOT_READY");
  }

  // 11. 서버에 최종 삭제 요청
  const finalized = await dependencies.finalize(prepared.jobId);

  // 12. 삭제 작업 ID 및 게시글 ID 검증
  if (finalized.jobId !== prepared.jobId || finalized.logId !== logId) {
    throw new Error("DELETION_RESULT_MISMATCH");
  }

  // 13. 최종 응답 검증
  if (
    finalized.status !== "COMPLETED" ||
    finalized.completedAttachments.length !== 0 ||
    typeof finalized.completedAt !== "string" ||
    !finalized.completedAt.trim()
  ) {
    throw new Error("INVALID_DELETION_RESULT");
  }

  // 14. 최종 결과 반환
  return {
    logId,
    jobId: finalized.jobId,
    status: "COMPLETED",
    completedAt: finalized.completedAt,
    alreadyCompleted: false,
  };
}
