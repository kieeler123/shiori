import {
  prepareLogDeletion,
  getLogDeletionStatus,
  finalizeLogDeletion,
} from "../repo/logDeletionRepo";

import {
  executePermanentDeleteCore,
  type PermanentDeleteDependencies,
  type PermanentDeleteResult,
} from "./permanentDeleteCore";

// 기존 타입을 외부에서도 사용할 수 있도록 유지
export type {
  PermanentDeleteDependencies,
  PermanentDeleteResult,
} from "./permanentDeleteCore";

// ========================================
// 1. 실제 API 의존성
// ========================================

const defaultDependencies: PermanentDeleteDependencies = {
  getStatus: getLogDeletionStatus,
  prepare: prepareLogDeletion,
  finalize: finalizeLogDeletion,
};

// ========================================
// 2. 실제 영구 삭제 Service
// ========================================

export async function executePermanentDelete(
  logId: string,
  dependencies: PermanentDeleteDependencies = defaultDependencies,
): Promise<PermanentDeleteResult> {
  return executePermanentDeleteCore(logId, dependencies);
}
