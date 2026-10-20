import {
  deleteLogRepository,
  findLogById,
  findLogsPage,
  findTrashLogsMine,
  restoreTrashLog,
  updateLogRepository,
  findLogBySourceFilenameRepository,
  isAttachmentReferencedRepository,
  softDeleteAllLogsMineRepository,
  findRecentLogsRepository,
  findRelatedLogsRepository,
  incrementLogViewRepository,
  prepareLogDeletionRepository,
  getLogDeletionStatusRepository,
  reportLogAttachmentResultRepository,
  finalizeLogDeletionRepository,
  insertLog,
  type ListLogsQuery,
  type LogDeletionJob,
  type AttachmentProcessingResult,
  isLocalAttachmentReferencedByOtherLogRepository,
} from "./repository.js";

import { validateCreate, validateContentBlocks } from "@shiori/domain";

import type { CreateLogInput } from "./createSchema.js";

// ========================================
// 공통 함수
// ========================================

function assertDeletionJobOwner(job: LogDeletionJob, userId: string): void {
  if (job.user_id !== userId) {
    throw new Error("DELETION_JOB_OWNER_MISMATCH");
  }
}

function normalizeSourceFilename(filename: string): string {
  let value = filename;

  try {
    value = decodeURIComponent(value);
  } catch {
    // 잘못 인코딩된 문자열은 원본을 유지한다.
  }

  return value.normalize("NFC").trim();
}

// ========================================
// 1. 글 목록 조회
// ========================================

export async function listLogs(
  accessToken: string | undefined,
  query: ListLogsQuery,
) {
  return findLogsPage(accessToken, query);
}

// ========================================
// 2. 글 상세 조회
// ========================================

export async function getLogById(accessToken: string | undefined, id: string) {
  return findLogById(accessToken, id);
}

// ========================================
// 3. 글 생성
// ========================================

export async function createLog(
  accessToken: string,
  userId: string,
  input: CreateLogInput,
) {
  const normalized = validateCreate({
    title: input.title,
    content: input.content,
    tags: input.tags,
  });

  validateContentBlocks({
    content: normalized.content,
    attachments: input.attachments,
    links: input.links,
  });

  const normalizedInput: CreateLogInput = {
    ...input,
    title: normalized.title,
    content: normalized.content,
    tags: normalized.tags,
  };

  const result = await insertLog(accessToken, userId, normalizedInput);

  if (result.kind === "duplicate") {
    return {
      kind: "duplicate" as const,
    };
  }

  const row = await getLogById(accessToken, result.id);

  if (!row) {
    return {
      kind: "hidden" as const,
      createdId: result.id,
    };
  }

  return {
    kind: "created" as const,
    row,
  };
}

// ========================================
// 4. 글 수정
// ========================================

type UpdateLogInput = CreateLogInput;

export async function updateLogService(args: {
  id: string;
  userId: string;
  accessToken: string;
  input: UpdateLogInput;
}) {
  const normalized = validateCreate({
    title: args.input.title,
    content: args.input.content,
    tags: args.input.tags,
  });

  validateContentBlocks({
    content: normalized.content,
    attachments: args.input.attachments,
    links: args.input.links ?? [],
  });

  const normalizedInput = {
    title: normalized.title,
    content: normalized.content,
    tags: normalized.tags,
    table_data: args.input.table_data ?? null,
    attachments: args.input.attachments,
    links: args.input.links ?? [],
    source_filename:
      args.input.source_filename?.normalize("NFC").trim() || null,
    import_source: args.input.import_source ?? null,
  };

  const updated = await updateLogRepository({
    id: args.id,
    userId: args.userId,
    accessToken: args.accessToken,
    input: normalizedInput,
  });

  if (!updated) {
    return {
      status: "NOT_FOUND" as const,
    };
  }

  const row = await getLogById(args.accessToken, args.id);

  if (!row) {
    return {
      status: "HIDDEN_BY_VIEW" as const,
    };
  }

  return {
    status: "OK" as const,
    row,
  };
}

// ========================================
// 5. 글 휴지통 이동
// ========================================

export async function deleteLogService(args: {
  id: string;
  userId: string;
  accessToken: string;
}) {
  const deleted = await deleteLogRepository(args);

  if (!deleted) {
    return {
      status: "NOT_FOUND" as const,
    };
  }

  return {
    status: "DELETED" as const,
  };
}

// ========================================
// 6. 휴지통 목록
// ========================================

export async function listTrashLogsService(
  accessToken: string,
  userId: string,
) {
  return findTrashLogsMine(accessToken, userId);
}

// ========================================
// 7. 휴지통 복구
// ========================================

export async function restoreTrashLogService(args: {
  id: string;
  userId: string;
  accessToken: string;
}) {
  const restored = await restoreTrashLog(args);

  if (!restored) {
    return {
      status: "NOT_FOUND" as const,
    };
  }

  return {
    status: "RESTORED" as const,
  };
}

// ========================================
// 8. 기존 직접 영구 삭제 차단
// ========================================

/**
 * 기존 직접 영구 삭제 Service.
 *
 * 다른 코드에서 아직 import하고 있을 수 있으므로
 * 함수 이름은 유지하지만 DB 삭제는 수행하지 않는다.
 *
 * 새 삭제 작업 RPC를 사용하는 흐름으로 전환한 뒤
 * 참조가 없어지면 제거할 수 있다.
 */
export async function permanentlyDeleteLogService(_args: {
  id: string;
  userId: string;
  accessToken: string;
}) {
  return {
    status: "LEGACY_DELETE_DISABLED" as const,
  };
}

// ========================================
// 9. 영구 삭제 준비
// ========================================

export async function preparePermanentDeleteService(args: {
  id: string;
  userId: string;
  accessToken: string;
}) {
  const job = await prepareLogDeletionRepository({
    id: args.id,
    accessToken: args.accessToken,
  });

  assertDeletionJobOwner(job, args.userId);

  return {
    status: "READY" as const,
    jobId: job.id,
    jobStatus: job.status,
    attachments: job.attachments,
    completedAttachments: job.completed_attachments,
  };
}

// ========================================
// 10. 영구 삭제 상태 조회
// ========================================

export async function getPermanentDeleteStatusService(args: {
  id: string;
  userId: string;
  accessToken: string;
}) {
  const job = await getLogDeletionStatusRepository({
    id: args.id,
    accessToken: args.accessToken,
  });

  if (!job) {
    return null;
  }

  assertDeletionJobOwner(job, args.userId);

  return {
    jobId: job.id,
    status: job.status,
    attachments: job.attachments,
    completedAttachments: job.completed_attachments,
    lastError: job.last_error,
    completedAt: job.completed_at,
  };
}

// ========================================
// 11. 첨부파일 처리 결과 보고
// ========================================

export async function reportLogAttachmentResultService(args: {
  jobId: string;
  attachmentId: string;
  result: AttachmentProcessingResult;
  errorMessage?: string | null;
  userId: string;
  accessToken: string;
}) {
  const job = await reportLogAttachmentResultRepository({
    jobId: args.jobId,
    attachmentId: args.attachmentId,
    result: args.result,
    errorMessage: args.errorMessage,
    accessToken: args.accessToken,
  });

  assertDeletionJobOwner(job, args.userId);

  return {
    jobId: job.id,
    logId: job.log_id,
    status: job.status,
    attachments: job.attachments,
    completedAttachments: job.completed_attachments,
    lastError: job.last_error,
    completedAt: job.completed_at,
  };
}

// ========================================
// 12. 최종 영구 삭제
// ========================================

export async function finalizeLogDeletionService(args: {
  jobId: string;
  userId: string;
  accessToken: string;
}) {
  const job = await finalizeLogDeletionRepository({
    jobId: args.jobId,
    accessToken: args.accessToken,
  });

  assertDeletionJobOwner(job, args.userId);

  return {
    jobId: job.id,
    logId: job.log_id,
    status: job.status,
    completedAttachments: job.completed_attachments,
    completedAt: job.completed_at,
  };
}

// ========================================
// 13. 원본 파일명으로 글 검색
// ========================================

export async function findLogBySourceFilenameService(args: {
  accessToken: string;
  userId: string;
  filename: string;
}): Promise<{ id: string } | null> {
  const normalizedFilename = normalizeSourceFilename(args.filename);

  if (!normalizedFilename) {
    return null;
  }

  return findLogBySourceFilenameRepository({
    accessToken: args.accessToken,
    userId: args.userId,
    filename: normalizedFilename,
  });
}

// ========================================
// 14. 첨부파일 참조 여부 확인
// ========================================

export async function isAttachmentReferencedService(args: {
  accessToken: string;
  userId: string;
  attachment: {
    id: string;
    path: string;
    storageType?: string | null;
  };
}): Promise<boolean> {
  return isAttachmentReferencedRepository(args);
}

// ========================================
// 15. 모든 글 휴지통 이동
// ========================================

export async function softDeleteAllLogsMineService(args: {
  accessToken: string;
  userId: string;
}): Promise<void> {
  await softDeleteAllLogsMineRepository(args);
}

// ========================================
// 16. 최근 글 목록
// ========================================

/** 비로그인 조회 허용 */
export async function listRecentLogsService(args: {
  accessToken: string | undefined;
  excludeId?: string;
  limit: number;
}) {
  return findRecentLogsRepository(args);
}

// ========================================
// 17. 관련 글 목록
// ========================================

/** 비로그인 조회 허용 */
export async function listRelatedLogsService(args: {
  accessToken: string | undefined;
  userId: string;
  excludeId?: string;
  limit: number;
  offset: number;
  sort: "recent" | "views";
}) {
  return findRelatedLogsRepository(args);
}

// ========================================
// 18. 조회수 증가
// ========================================

export async function incrementLogViewService(itemId: string): Promise<void> {
  await incrementLogViewRepository(itemId);
}

export async function isLocalAttachmentReferencedByOtherLogService(args: {
  accessToken: string;
  userId: string;
  excludeLogId: string;
  attachmentId: string;
  path: string;
}): Promise<boolean> {
  // 1. 삭제 작업 조회
  const job = await getLogDeletionStatusRepository({
    id: args.excludeLogId,
    accessToken: args.accessToken,
  });

  if (!job) {
    throw new Error("DELETION_JOB_NOT_FOUND");
  }

  // 2. 삭제 작업 소유권 확인
  assertDeletionJobOwner(job, args.userId);

  // 3. 삭제 대상 게시글 일치 확인
  if (job.log_id !== args.excludeLogId) {
    throw new Error("DELETION_JOB_LOG_MISMATCH");
  }

  // 4. 진행 중인 삭제 작업만 허용
  if (job.status !== "WAITING_ATTACHMENTS") {
    throw new Error("INVALID_JOB_STATUS");
  }

  // 5. 삭제 작업 스냅샷에서 첨부파일 확인
  const matchingAttachments = job.attachments.filter((item: unknown) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return false;
    }

    const attachment = item as {
      id?: unknown;
      path?: unknown;
      storageType?: unknown;
    };

    return (
      attachment.id === args.attachmentId &&
      attachment.path === args.path &&
      attachment.storageType === "local"
    );
  });

  if (matchingAttachments.length !== 1) {
    throw new Error("ATTACHMENT_NOT_IN_DELETION_JOB");
  }

  // 6. 이미 처리 결과가 보고된 첨부파일인지 확인
  const alreadyProcessed = job.completed_attachments.some((item: unknown) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return false;
    }

    const completed = item as {
      attachment_id?: unknown;
    };

    return completed.attachment_id === args.attachmentId;
  });

  if (alreadyProcessed) {
    throw new Error("ATTACHMENT_ALREADY_PROCESSED");
  }

  // 7. 다른 게시글의 공유 참조 여부 확인
  return isLocalAttachmentReferencedByOtherLogRepository({
    accessToken: args.accessToken,
    userId: args.userId,
    excludeLogId: args.excludeLogId,
    path: args.path,
  });
}
