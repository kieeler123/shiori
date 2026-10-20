import type { FastifyInstance } from "fastify";

import { requireAuth } from "../../middleware/requireAuth.js";

import {
  getLogController,
  createLogController,
  updateLogController,
  deleteLogController,
  restoreTrashLogController,
  listTrashLogsController,
  permanentlyDeleteLogController,
  preparePermanentDeleteController,
  getPermanentDeleteStatusController,
  reportLogAttachmentResultController,
  finalizeLogDeletionController,
  findLogBySourceFilenameController,
  isAttachmentReferencedController,
  softDeleteAllLogsMineController,
  listRecentLogsController,
  listRelatedLogsController,
  incrementLogViewController,
  listLogsController,
  isLocalAttachmentReferencedByOtherLogController,
} from "./controller.js";

export async function shioriRoutes(fastify: FastifyInstance) {
  // ========================================
  // 1. 공개 조회 API
  // ========================================

  // 게시글 목록
  fastify.get("/logs", listLogsController);

  // 게시글 상세
  fastify.get<{
    Params: { id: string };
  }>("/logs/:id", getLogController);

  // 최신 게시글
  fastify.get("/logs/recent", listRecentLogsController);

  // 관련 게시글
  fastify.get("/logs/related", listRelatedLogsController);

  // 조회수 증가
  fastify.post(
    "/logs/:id/view",
    {
      config: {
        rateLimit: {
          max: 30,
          timeWindow: "1 minute",
        },
      },
    },
    incrementLogViewController,
  );

  // ========================================
  // 2. 인증이 필요한 조회 API
  // ========================================

  // 휴지통 목록
  fastify.get(
    "/logs/trash",
    {
      preHandler: requireAuth,
    },
    listTrashLogsController,
  );

  // 원본 파일명으로 내 글 검색
  fastify.get(
    "/logs/by-source-filename",
    {
      preHandler: requireAuth,
    },
    findLogBySourceFilenameController,
  );

  // 영구 삭제 작업 상태 조회
  fastify.get(
    "/logs/:id/permanent/status",
    {
      preHandler: requireAuth,
    },
    getPermanentDeleteStatusController,
  );

  // ========================================
  // 3. 게시글 작성 및 수정 API
  // ========================================

  // 글 작성
  fastify.post(
    "/logs",
    {
      preHandler: requireAuth,
    },
    createLogController,
  );

  // 글 수정
  fastify.patch(
    "/logs/:id",
    {
      preHandler: requireAuth,
    },
    updateLogController,
  );

  // ========================================
  // 4. 휴지통 API
  // ========================================

  // 휴지통 이동
  fastify.delete(
    "/logs/:id",
    {
      preHandler: requireAuth,
    },
    deleteLogController,
  );

  // 휴지통 복구
  fastify.post(
    "/logs/:id/restore",
    {
      preHandler: requireAuth,
    },
    restoreTrashLogController,
  );

  // 모든 글 휴지통 이동
  fastify.post(
    "/logs/trash-all",
    {
      preHandler: requireAuth,
    },
    softDeleteAllLogsMineController,
  );

  // ========================================
  // 5. 첨부파일 참조 확인
  // ========================================

  fastify.post(
    "/logs/attachment-reference-check",
    {
      preHandler: requireAuth,
    },
    isAttachmentReferencedController,
  );

  // 영구 삭제 대상 글을 제외한 로컬 첨부파일 참조 확인
  fastify.post(
    "/logs/:id/attachments/reference-check",
    {
      preHandler: requireAuth,
    },
    isLocalAttachmentReferencedByOtherLogController,
  );

  // ========================================
  // 6. 새 영구 삭제 작업 API
  // ========================================

  // 6-1. 삭제 준비
  fastify.post(
    "/logs/:id/permanent/prepare",
    {
      preHandler: requireAuth,
    },
    preparePermanentDeleteController,
  );

  // 6-2. 첨부파일 처리 결과 보고
  fastify.post(
    "/log-deletion-jobs/:jobId/attachments/result",
    {
      preHandler: requireAuth,
    },
    reportLogAttachmentResultController,
  );

  // 6-3. 최종 영구 삭제
  fastify.post(
    "/log-deletion-jobs/:jobId/finalize",
    {
      preHandler: requireAuth,
    },
    finalizeLogDeletionController,
  );

  // ========================================
  // 7. 기존 직접 영구 삭제 API 차단
  // ========================================

  // Controller에서 410 GONE 반환
  fastify.delete(
    "/logs/:id/permanent",
    {
      preHandler: requireAuth,
    },
    permanentlyDeleteLogController,
  );
}
