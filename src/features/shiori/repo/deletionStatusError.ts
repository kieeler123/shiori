import { ApiError } from "../../../lib/apiError";

// ========================================
// 삭제 작업이 존재하지 않는 오류인지 확인
// ========================================

export function isDeletionJobNotFound(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 404 &&
    error.code === "DELETION_JOB_NOT_FOUND"
  );
}
