import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import {
  createLog,
  listLogs,
  getLogById,
  updateLogService,
  deleteLogService,
  restoreTrashLogService,
  listTrashLogsService,
  preparePermanentDeleteService,
  getPermanentDeleteStatusService,
  reportLogAttachmentResultService,
  finalizeLogDeletionService,
  findLogBySourceFilenameService,
  isAttachmentReferencedService,
  softDeleteAllLogsMineService,
  listRecentLogsService,
  listRelatedLogsService,
  incrementLogViewService,
  isLocalAttachmentReferencedByOtherLogService,
} from "./service.js";

import { createLogSchema } from "./createSchema.js";
import { runWithViewCooldown } from "./viewCooldown.js";

// ========================================
// 공통 스키마
// ========================================

const logIdSchema = z.string().uuid();

const updateParamsSchema = z.object({
  id: logIdSchema,
});

const deletionJobParamsSchema = z.object({
  jobId: z.string().uuid(),
});

const listLogsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
  orderBy: z
    .enum(["display_date", "view_count", "comment_count", "created_at"])
    .default("display_date"),
  ascending: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  userId: z.string().uuid().optional(),
});

const updateBodySchema = createLogSchema;

const attachmentResultBodySchema = z
  .object({
    attachmentId: z.string().uuid(),
    result: z.enum(["DELETED", "PRESERVED", "FAILED"]),
    errorMessage: z.string().max(1000).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.result !== "FAILED" && value.errorMessage != null) {
      ctx.addIssue({
        code: "custom",
        path: ["errorMessage"],
        message: "errorMessage is only allowed when result is FAILED",
      });
    }
  });

const sourceFilenameQuerySchema = z.object({
  filename: z.string().min(1).max(1024),
});

const attachmentReferenceSchema = z.object({
  attachment: z.object({
    id: z.string().min(1),
    path: z.string().min(1),
    storageType: z.string().nullish(),
  }),
});

const recentLogsQuerySchema = z.object({
  excludeId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(5),
});

const relatedLogsQuerySchema = z.object({
  excludeId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(5),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(["recent", "views"]).default("recent"),
});

// ========================================
// 요청 스키마 추가
// ========================================

const localAttachmentReferenceCheckSchema = z
  .object({
    attachmentId: z.string().uuid(),
    path: z.string().min(1).max(2048),
  })
  .strict();

// ========================================
// 공통 오류 처리
// ========================================

function getErrorMessage(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return null;
}

function getErrorCode(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }

  return null;
}

function getDeletionRpcErrorCode(error: unknown): string | null {
  const message = getErrorMessage(error);

  if (!message) {
    return null;
  }

  const knownCodes = [
    "UNAUTHORIZED",
    "INVALID_ATTACHMENT_ID",
    "INVALID_RESULT",
    "DELETION_JOB_NOT_FOUND",
    "INVALID_JOB_STATUS",
    "ATTACHMENT_NOT_UNIQUE_OR_NOT_FOUND",
    "ATTACHMENT_RESULT_CONFLICT",
    "JOB_ALREADY_READY",
    "COMPLETED_COUNT_EXCEEDED",
    "DELETION_JOB_OWNER_MISMATCH",
    "LOG_NOT_FOUND",
    "ATTACHMENTS_CHANGED",
  ];

  return knownCodes.find((code) => message === code) ?? null;
}

function getDeletionRpcHttpStatus(code: string): number {
  switch (code) {
    case "UNAUTHORIZED":
      return 401;

    case "INVALID_ATTACHMENT_ID":
    case "INVALID_RESULT":
      return 400;

    case "DELETION_JOB_NOT_FOUND":
    case "LOG_NOT_FOUND":
      return 404;

    case "DELETION_JOB_OWNER_MISMATCH":
      return 403;

    default:
      return 409;
  }
}

function isLogValidationError(error: unknown): boolean {
  const message = getErrorMessage(error);

  if (!message) {
    return false;
  }

  return (
    [
      "제목을 입력해주세요.",
      "내용을 입력해주세요.",
      "내용이 너무 짧습니다.",
    ].includes(message) ||
    message.startsWith("INVALID_ATTACHMENT_REFERENCE:") ||
    message.startsWith("INVALID_LINK_REFERENCE:")
  );
}

// ========================================
// 1. 글 목록 조회
// ========================================

export async function listLogsController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const parsed = listLogsSchema.safeParse(request.query);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "INVALID_QUERY",
      details: parsed.error.flatten(),
    });
  }

  try {
    const logs = await listLogs(request.accessToken, parsed.data);

    return reply.send(logs);
  } catch (error) {
    request.log.error({ err: error }, "Failed to list logs");

    return reply.code(500).send({
      error: "LIST_LOGS_FAILED",
    });
  }
}

// ========================================
// 2. 글 상세 조회
// ========================================

export async function getLogController(
  request: FastifyRequest<{
    Params: { id: string };
  }>,
  reply: FastifyReply,
) {
  const parsed = logIdSchema.safeParse(request.params.id);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "INVALID_LOG_ID",
      message: "올바른 글 ID가 아닙니다.",
    });
  }

  try {
    const log = await getLogById(request.accessToken, parsed.data);

    if (!log) {
      return reply.code(404).send({
        error: "LOG_NOT_FOUND",
        message: "글을 찾을 수 없습니다.",
      });
    }

    return reply.send(log);
  } catch (error) {
    request.log.error({ err: error }, "Failed to get log");

    return reply.code(500).send({
      error: "GET_LOG_FAILED",
    });
  }
}

// ========================================
// 3. 글 생성
// ========================================

export async function createLogController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  // 1. 인증 정보 확인
  if (!request.accessToken || !request.userId) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
      message: "Authentication is required",
    });
  }

  // 2. 요청 데이터 검증
  const parsed = createLogSchema.safeParse(request.body);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "INVALID_LOG_INPUT",
      details: parsed.error.flatten(),
    });
  }

  try {
    // 3. 게시글 생성
    const result = await createLog(
      request.accessToken,
      request.userId,
      parsed.data,
    );

    // 4. 중복 게시글
    if (result.kind === "duplicate") {
      return reply.code(409).send({
        error: "DUPLICATE_LOG",
      });
    }

    // 5. 생성되었지만 View에서 조회되지 않는 경우
    if (result.kind === "hidden") {
      return reply.code(201).send({
        ok: false,
        reason: "HIDDEN_BY_VIEW",
        createdId: result.createdId,
      });
    }

    // 6. 정상 생성
    return reply.code(201).send({
      ok: true,
      row: result.row,
    });
  } catch (error) {
    if (isLogValidationError(error)) {
      return reply.code(400).send({
        error: "INVALID_LOG_INPUT",
        message: getErrorMessage(error),
      });
    }

    request.log.error({ err: error }, "Failed to create log");

    return reply.code(500).send({
      error: "CREATE_LOG_FAILED",
    });
  }
}

// ========================================
// 4. 글 수정
// ========================================

export async function updateLogController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const params = updateParamsSchema.safeParse(request.params);

  if (!params.success) {
    return reply.code(400).send({
      error: "INVALID_LOG_ID",
      message: "올바른 글 ID가 아닙니다.",
    });
  }

  const body = updateBodySchema.safeParse(request.body);

  if (!body.success) {
    return reply.code(400).send({
      error: "INVALID_UPDATE_INPUT",
      issues: body.error.issues,
    });
  }

  try {
    const result = await updateLogService({
      id: params.data.id,
      userId: request.userId,
      accessToken: request.accessToken,
      input: body.data,
    });

    if (result.status === "NOT_FOUND") {
      return reply.code(404).send({
        error: "NOT_FOUND",
        message: "수정할 글을 찾을 수 없거나 수정 권한이 없습니다.",
      });
    }

    if (result.status === "HIDDEN_BY_VIEW") {
      return reply.code(409).send({
        error: "HIDDEN_BY_VIEW",
        message: "글은 수정되었지만 목록 표시 조건을 충족하지 못했습니다.",
      });
    }

    return reply.code(200).send(result.row);
  } catch (error) {
    if (isLogValidationError(error)) {
      return reply.code(400).send({
        error: "INVALID_UPDATE_INPUT",
        message: getErrorMessage(error),
      });
    }

    request.log.error({ err: error }, "Failed to update log");

    return reply.code(500).send({
      error: "UPDATE_LOG_FAILED",
      message: "글 수정 중 서버 오류가 발생했습니다.",
    });
  }
}

// ========================================
// 5. 글 휴지통 이동
// ========================================

export async function deleteLogController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const params = updateParamsSchema.safeParse(request.params);

  if (!params.success) {
    return reply.code(400).send({
      error: "INVALID_LOG_ID",
      message: "올바른 글 ID가 아닙니다.",
    });
  }

  try {
    const result = await deleteLogService({
      id: params.data.id,
      userId: request.userId,
      accessToken: request.accessToken,
    });

    if (result.status === "NOT_FOUND") {
      return reply.code(404).send({
        error: "NOT_FOUND",
        message: "삭제할 글을 찾을 수 없거나 삭제 권한이 없습니다.",
      });
    }

    return reply.code(204).send();
  } catch (error) {
    request.log.error({ err: error }, "Failed to move log to trash");

    return reply.code(500).send({
      error: "DELETE_LOG_FAILED",
      message: "휴지통 이동 중 서버 오류가 발생했습니다.",
    });
  }
}

// ========================================
// 6. 휴지통 목록
// ========================================

export async function listTrashLogsController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  try {
    const rows = await listTrashLogsService(
      request.accessToken,
      request.userId,
    );

    return reply.code(200).send(rows);
  } catch (error) {
    request.log.error({ err: error }, "Failed to list trash logs");

    return reply.code(500).send({
      error: "LIST_TRASH_LOGS_FAILED",
    });
  }
}

// ========================================
// 7. 휴지통 복구
// ========================================

export async function restoreTrashLogController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const params = updateParamsSchema.safeParse(request.params);

  if (!params.success) {
    return reply.code(400).send({
      error: "INVALID_LOG_ID",
      message: "올바른 글 ID가 아닙니다.",
    });
  }

  try {
    const result = await restoreTrashLogService({
      id: params.data.id,
      userId: request.userId,
      accessToken: request.accessToken,
    });

    if (result.status === "NOT_FOUND") {
      return reply.code(404).send({
        error: "NOT_FOUND",
        message: "복구할 글을 찾을 수 없거나 복구 권한이 없습니다.",
      });
    }

    return reply.code(204).send();
  } catch (error) {
    request.log.error({ err: error }, "Failed to restore trash log");

    return reply.code(500).send({
      error: "RESTORE_TRASH_LOG_FAILED",
    });
  }
}

// ========================================
// 8. 기존 직접 영구 삭제 API 차단
// ========================================

/**
 * 기존 DELETE /api/logs/:id/permanent
 *
 * 새 삭제 작업 절차를 우회하지 못하도록
 * 직접 삭제 기능을 임시 차단한다.
 *
 * routes.ts에서 기존 이름을 참조할 수 있으므로
 * Controller export는 유지한다.
 */
export async function permanentlyDeleteLogController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const params = updateParamsSchema.safeParse(request.params);

  if (!params.success) {
    return reply.code(400).send({
      error: "INVALID_LOG_ID",
    });
  }

  return reply.code(410).send({
    error: "LEGACY_PERMANENT_DELETE_DISABLED",
    message:
      "기존 직접 영구 삭제 API는 중단되었습니다. 삭제 작업 API를 사용해 주세요.",
  });
}

// ========================================
// 9. 영구 삭제 준비
// ========================================

export async function preparePermanentDeleteController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const params = updateParamsSchema.safeParse(request.params);

  if (!params.success) {
    return reply.code(400).send({
      error: "INVALID_LOG_ID",
    });
  }

  try {
    const result = await preparePermanentDeleteService({
      id: params.data.id,
      userId: request.userId,
      accessToken: request.accessToken,
    });

    return reply.code(200).send(result);
  } catch (error) {
    const code = getErrorCode(error);
    const message = getErrorMessage(error);

    if (code === "P0001" && message === "LOG_NOT_FOUND") {
      return reply.code(404).send({
        error: "LOG_NOT_FOUND",
        message: "휴지통에 있는 본인 소유 게시글을 찾을 수 없습니다.",
      });
    }

    if (code === "P0001" && message === "ATTACHMENTS_CHANGED") {
      return reply.code(409).send({
        error: "ATTACHMENTS_CHANGED",
        message: "첨부파일 정보가 변경되어 삭제 준비를 진행할 수 없습니다.",
      });
    }

    request.log.error({ err: error }, "Failed to prepare permanent delete");

    return reply.code(500).send({
      error: "PREPARE_PERMANENT_DELETE_FAILED",
      message: "삭제 작업 준비 중 오류가 발생했습니다.",
    });
  }
}

// ========================================
// 10. 영구 삭제 작업 상태 조회
// ========================================

export async function getPermanentDeleteStatusController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const params = updateParamsSchema.safeParse(request.params);

  if (!params.success) {
    return reply.code(400).send({
      error: "INVALID_LOG_ID",
    });
  }

  try {
    const result = await getPermanentDeleteStatusService({
      id: params.data.id,
      userId: request.userId,
      accessToken: request.accessToken,
    });

    if (!result) {
      return reply.code(404).send({
        error: "DELETION_JOB_NOT_FOUND",
      });
    }

    return reply.code(200).send(result);
  } catch (error) {
    request.log.error({ err: error }, "Failed to get permanent delete status");

    return reply.code(500).send({
      error: "GET_PERMANENT_DELETE_STATUS_FAILED",
      message: "삭제 작업 상태 조회 중 오류가 발생했습니다.",
    });
  }
}

// ========================================
// 11. 첨부파일 처리 결과 보고
// ========================================

export async function reportLogAttachmentResultController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
      message: "Authentication is required",
    });
  }

  const params = deletionJobParamsSchema.safeParse(request.params);

  if (!params.success) {
    return reply.code(400).send({
      error: "INVALID_JOB_ID",
      message: "A valid deletion job ID is required",
    });
  }

  const body = attachmentResultBodySchema.safeParse(request.body);

  if (!body.success) {
    return reply.code(400).send({
      error: "INVALID_ATTACHMENT_RESULT",
      message: "Invalid attachment processing result",
      details: body.error.flatten(),
    });
  }

  try {
    const result = await reportLogAttachmentResultService({
      jobId: params.data.jobId,
      attachmentId: body.data.attachmentId,
      result: body.data.result,
      errorMessage: body.data.errorMessage,
      userId: request.userId,
      accessToken: request.accessToken,
    });

    return reply.code(200).send(result);
  } catch (error) {
    const errorCode = getDeletionRpcErrorCode(error);

    if (errorCode) {
      return reply.code(getDeletionRpcHttpStatus(errorCode)).send({
        error: errorCode,
        message: "Attachment result could not be recorded",
      });
    }

    request.log.error(
      { err: error },
      "Failed to report attachment deletion result",
    );

    return reply.code(500).send({
      error: "ATTACHMENT_RESULT_REPORT_FAILED",
      message: "Failed to report attachment processing result",
    });
  }
}

// ========================================
// 12. 최종 영구 삭제
// ========================================

export async function finalizeLogDeletionController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
      message: "Authentication is required",
    });
  }

  const params = deletionJobParamsSchema.safeParse(request.params);

  if (!params.success) {
    return reply.code(400).send({
      error: "INVALID_JOB_ID",
      message: "A valid deletion job ID is required",
    });
  }

  try {
    const result = await finalizeLogDeletionService({
      jobId: params.data.jobId,
      userId: request.userId,
      accessToken: request.accessToken,
    });

    return reply.code(200).send(result);
  } catch (error) {
    const errorCode = getDeletionRpcErrorCode(error);

    if (errorCode) {
      return reply.code(getDeletionRpcHttpStatus(errorCode)).send({
        error: errorCode,
        message: "Deletion job could not be finalized",
      });
    }

    request.log.error({ err: error }, "Failed to finalize log deletion");

    return reply.code(500).send({
      error: "LOG_DELETION_FINALIZE_FAILED",
      message: "Failed to finalize log deletion",
    });
  }
}

// ========================================
// 13. 원본 파일명으로 글 검색
// ========================================

export async function findLogBySourceFilenameController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const parsed = sourceFilenameQuerySchema.safeParse(request.query);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "INVALID_FILENAME",
      details: parsed.error.flatten(),
    });
  }

  try {
    const result = await findLogBySourceFilenameService({
      accessToken: request.accessToken,
      userId: request.userId,
      filename: parsed.data.filename,
    });

    return reply.code(200).send(result);
  } catch (error) {
    request.log.error({ err: error }, "Failed to find log by source filename");

    return reply.code(500).send({
      error: "FIND_LOG_BY_SOURCE_FILENAME_FAILED",
    });
  }
}

// ========================================
// 14. 첨부파일 참조 여부 확인
// ========================================

export async function isAttachmentReferencedController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const parsed = attachmentReferenceSchema.safeParse(request.body);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "INVALID_ATTACHMENT_REFERENCE",
      details: parsed.error.flatten(),
    });
  }

  try {
    const referenced = await isAttachmentReferencedService({
      accessToken: request.accessToken,
      userId: request.userId,
      attachment: parsed.data.attachment,
    });

    return reply.code(200).send({
      referenced,
    });
  } catch (error) {
    request.log.error({ err: error }, "Failed to check attachment reference");

    return reply.code(500).send({
      error: "ATTACHMENT_REFERENCE_CHECK_FAILED",
    });
  }
}

// ========================================
// 15. 모든 글 휴지통 이동
// ========================================

export async function softDeleteAllLogsMineController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  try {
    await softDeleteAllLogsMineService({
      accessToken: request.accessToken,
      userId: request.userId,
    });

    return reply.code(204).send();
  } catch (error) {
    request.log.error({ err: error }, "Failed to move all logs to trash");

    return reply.code(500).send({
      error: "SOFT_DELETE_ALL_LOGS_FAILED",
    });
  }
}

// ========================================
// 16. 최근 글 목록
// ========================================

/** GET /api/logs/recent - 비로그인 허용 */
export async function listRecentLogsController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const parsed = recentLogsQuerySchema.safeParse(request.query);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "INVALID_QUERY",
      details: parsed.error.flatten(),
    });
  }

  try {
    const logs = await listRecentLogsService({
      accessToken: request.accessToken,
      ...parsed.data,
    });

    return reply.code(200).send(logs);
  } catch (error) {
    request.log.error({ err: error }, "Failed to list recent logs");

    return reply.code(500).send({
      error: "LIST_RECENT_LOGS_FAILED",
    });
  }
}

// ========================================
// 17. 관련 글 목록
// ========================================

export async function listRelatedLogsController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const parsed = relatedLogsQuerySchema.safeParse(request.query);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "Invalid query",
      details: parsed.error.flatten(),
    });
  }

  if (!parsed.data.userId) {
    return reply.send([]);
  }

  try {
    const logs = await listRelatedLogsService({
      accessToken: request.accessToken,
      userId: parsed.data.userId,
      excludeId: parsed.data.excludeId,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
      sort: parsed.data.sort,
    });

    return reply.send(logs);
  } catch (error) {
    request.log.error({ err: error }, "Failed to list related logs");

    return reply.code(500).send({
      error: "Failed to list related logs",
    });
  }
}

// ========================================
// 18. 조회수 증가
// ========================================

export async function incrementLogViewController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const parsed = updateParamsSchema.safeParse(request.params);

  if (!parsed.success) {
    return reply.code(400).send({
      error: "Invalid log id",
    });
  }

  try {
    const incremented = await runWithViewCooldown(
      request.ip,
      parsed.data.id,
      () => incrementLogViewService(parsed.data.id),
    );

    return reply.code(200).send({
      incremented,
    });
  } catch (error) {
    request.log.error({ err: error }, "Failed to increment log view");

    return reply.code(500).send({
      error: "Failed to increment log view",
    });
  }
}

export async function isLocalAttachmentReferencedByOtherLogController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.userId || !request.accessToken) {
    return reply.code(401).send({
      error: "UNAUTHORIZED",
    });
  }

  const params = updateParamsSchema.safeParse(request.params);

  if (!params.success) {
    return reply.code(400).send({
      error: "INVALID_LOG_ID",
    });
  }

  const body = localAttachmentReferenceCheckSchema.safeParse(request.body);

  if (!body.success) {
    return reply.code(400).send({
      error: "INVALID_ATTACHMENT_REFERENCE",
      details: body.error.flatten(),
    });
  }

  try {
    const referenced = await isLocalAttachmentReferencedByOtherLogService({
      accessToken: request.accessToken,
      userId: request.userId,
      excludeLogId: params.data.id,
      attachmentId: body.data.attachmentId,
      path: body.data.path,
    });

    return reply.code(200).send({
      referenced,
    });
  } catch (error) {
    const message = getErrorMessage(error);

    if (message === "DELETION_JOB_NOT_FOUND") {
      return reply.code(404).send({
        error: "DELETION_JOB_NOT_FOUND",
      });
    }

    if (message === "DELETION_JOB_OWNER_MISMATCH") {
      return reply.code(403).send({
        error: "DELETION_JOB_OWNER_MISMATCH",
      });
    }

    if (
      message === "DELETION_JOB_LOG_MISMATCH" ||
      message === "INVALID_JOB_STATUS" ||
      message === "ATTACHMENT_NOT_IN_DELETION_JOB" ||
      message === "ATTACHMENT_ALREADY_PROCESSED"
    ) {
      return reply.code(409).send({
        error: message,
      });
    }

    request.log.error(
      { err: error },
      "Failed to check local attachment references",
    );

    return reply.code(500).send({
      error: "LOCAL_ATTACHMENT_REFERENCE_CHECK_FAILED",
    });
  }
}
