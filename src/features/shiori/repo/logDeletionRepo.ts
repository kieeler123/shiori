import { apiGet, apiPost } from "@/lib/apiClient";

import { isDeletionJobNotFound } from "./deletionStatusError";

import type { AttachmentItem } from "../type";

// ========================================
// 1. 삭제 작업 상태
// ========================================

export type DeletionJobStatus =
  | "WAITING_ATTACHMENTS"
  | "ATTACHMENTS_DONE"
  | "FAILED"
  | "COMPLETED";

// ========================================
// 2. 첨부파일 처리 결과
// ========================================

export type AttachmentProcessingResult = "DELETED" | "PRESERVED" | "FAILED";

// ========================================
// 3. 삭제 준비 API 응답
// ========================================

export type PreparePermanentDeleteResponse = {
  status: "READY";
  jobId: string;
  jobStatus: DeletionJobStatus;
  attachments: AttachmentItem[];
  completedAttachments: CompletedAttachment[];
};

// ========================================
// 4. 삭제 작업 상태 조회 API 응답
// ========================================

export type DeletionJobStatusResponse = {
  jobId: string;
  status: DeletionJobStatus;
  attachments: AttachmentItem[];
  completedAttachments: CompletedAttachment[];
  lastError: string | null;
  completedAt: string | null;
};

// ========================================
// 5. 로컬 첨부파일 참조 검사
// ========================================

type LocalAttachmentReferenceRequest = {
  attachmentId: string;
  path: string;
};

type LocalAttachmentReferenceResponse = {
  referenced: boolean;
};

// ========================================
// 6. 삭제 준비 API
// ========================================

export async function prepareLogDeletion(
  logId: string,
): Promise<PreparePermanentDeleteResponse> {
  const response = await apiPost<
    PreparePermanentDeleteResponse,
    Record<string, never>
  >(`/api/logs/${encodeURIComponent(logId)}/permanent/prepare`, {});

  if (
    !response ||
    response.status !== "READY" ||
    typeof response.jobId !== "string" ||
    !response.jobId.trim() ||
    !isDeletionJobStatus(response.jobStatus) ||
    !Array.isArray(response.attachments) ||
    !isCompletedAttachmentArray(response.completedAttachments) ||
    !hasValidCompletedAttachments(
      response.attachments,
      response.completedAttachments,
    )
  ) {
    throw new Error("INVALID_DELETION_PREPARE_RESPONSE");
  }

  return response;
}

// ========================================
// 7. 삭제 작업 상태 조회 API
// ========================================

export async function getLogDeletionStatus(
  logId: string,
): Promise<DeletionJobStatusResponse | null> {
  try {
    const response = await apiGet<DeletionJobStatusResponse | null>(
      `/api/logs/${encodeURIComponent(logId)}/permanent/status`,
    );

    // 서버가 null을 직접 반환하는 경우
    if (response === null) {
      return null;
    }

    // 기존 런타임 검증 유지
    if (
      !response ||
      typeof response.jobId !== "string" ||
      !response.jobId.trim() ||
      !isDeletionJobStatus(response.status) ||
      !Array.isArray(response.attachments) ||
      !isCompletedAttachmentArray(response.completedAttachments) ||
      !hasValidCompletedAttachments(
        response.attachments,
        response.completedAttachments,
      )
    ) {
      throw new Error("INVALID_DELETION_STATUS_RESPONSE");
    }

    return response;
  } catch (error) {
    // 삭제 작업이 없는 경우만 null 반환
    if (isDeletionJobNotFound(error)) {
      return null;
    }

    // 다른 모든 오류는 그대로 전달
    throw error;
  }
}

// ========================================
// 8. 다른 게시글의 로컬 첨부파일 참조 검사
// ========================================

export async function checkLocalAttachmentReference(
  logId: string,
  attachment: AttachmentItem,
): Promise<boolean> {
  const response = await apiPost<
    LocalAttachmentReferenceResponse,
    LocalAttachmentReferenceRequest
  >(`/api/logs/${encodeURIComponent(logId)}/attachments/reference-check`, {
    attachmentId: attachment.id,
    path: attachment.path,
  });

  // 예상하지 못한 응답을 참조 없음으로 처리하지 않는다.
  if (typeof response?.referenced !== "boolean") {
    throw new Error("INVALID_ATTACHMENT_REFERENCE_RESPONSE");
  }

  return response.referenced;
}

// ========================================
// 9. 첨부파일 처리 결과 보고 요청
// ========================================

export type ReportAttachmentResultRequest = {
  attachmentId: string;
  result: AttachmentProcessingResult;
  errorMessage?: string | null;
};

// ========================================
// 10. 첨부파일 처리 결과 보고 응답
// ========================================

export type ReportAttachmentResultResponse = DeletionJobStatusResponse & {
  logId: string;
};

// ========================================
// 11. 최종 영구 삭제 응답
// ========================================

export type FinalizeLogDeletionResponse = {
  jobId: string;
  logId: string;
  status: "COMPLETED";
  completedAttachments: CompletedAttachment[];
  completedAt: string;
};

// ========================================
// 12. 첨부파일 처리 결과 보고 API
// ========================================

export async function reportLogAttachmentResult(
  jobId: string,
  body: ReportAttachmentResultRequest,
): Promise<ReportAttachmentResultResponse> {
  const response = await apiPost<
    ReportAttachmentResultResponse,
    ReportAttachmentResultRequest
  >(
    `/api/log-deletion-jobs/${encodeURIComponent(jobId)}/attachments/result`,
    body,
  );

  if (
    !response ||
    response.jobId !== jobId ||
    typeof response.logId !== "string" ||
    !isDeletionJobStatus(response.status) ||
    !Array.isArray(response.attachments) ||
    !isCompletedAttachmentArray(response.completedAttachments) ||
    !hasValidCompletedAttachments(
      response.attachments,
      response.completedAttachments,
    )
  ) {
    throw new Error("INVALID_ATTACHMENT_RESULT_RESPONSE");
  }

  return response;
}

// ========================================
// 13. 최종 영구 삭제 API
// ========================================

export async function finalizeLogDeletion(
  jobId: string,
): Promise<FinalizeLogDeletionResponse> {
  const response = await apiPost<
    FinalizeLogDeletionResponse,
    Record<string, never>
  >(`/api/log-deletion-jobs/${encodeURIComponent(jobId)}/finalize`, {});

  if (
    !response ||
    response.jobId !== jobId ||
    typeof response.logId !== "string" ||
    response.status !== "COMPLETED" ||
    !isCompletedAttachmentArray(response.completedAttachments) ||
    typeof response.completedAt !== "string"
  ) {
    throw new Error("INVALID_DELETION_FINALIZE_RESPONSE");
  }

  return response;
}

// ========================================
// 14. 삭제 작업 상태 런타임 검증
// ========================================

function isDeletionJobStatus(value: unknown): value is DeletionJobStatus {
  return (
    value === "WAITING_ATTACHMENTS" ||
    value === "ATTACHMENTS_DONE" ||
    value === "FAILED" ||
    value === "COMPLETED"
  );
}

// 실제 완료 기록에 저장될 수 있는 결과
export type CompletedAttachmentResult = "DELETED" | "PRESERVED";

// Supabase RPC의 completed_attachments 구조
export type CompletedAttachment = {
  attachment_id: string;
  result: CompletedAttachmentResult;
};

// ========================================
// 15. 첨부파일 완료 기록 런타임 검증
// ========================================

export function isCompletedAttachmentArray(
  value: unknown,
): value is CompletedAttachment[] {
  if (!Array.isArray(value)) {
    return false;
  }

  const seenIds = new Set<string>();

  for (const item of value) {
    // 객체 여부 검사
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return false;
    }

    const attachment = item as Record<string, unknown>;

    const attachmentId = attachment.attachment_id;
    const result = attachment.result;

    // 첨부파일 ID 검사
    if (typeof attachmentId !== "string" || !attachmentId.trim()) {
      return false;
    }

    // 완료 결과 검사
    if (result !== "DELETED" && result !== "PRESERVED") {
      return false;
    }

    // 중복 완료 기록 검사
    if (seenIds.has(attachmentId)) {
      return false;
    }

    seenIds.add(attachmentId);
  }

  return true;
}

// ========================================
// 16. 원본 첨부파일과 완료 기록 관계 검증
// ========================================

export function hasValidCompletedAttachments(
  attachments: AttachmentItem[],
  completedAttachments: CompletedAttachment[],
): boolean {
  const attachmentIds = new Set<string>();

  for (const attachment of attachments) {
    if (
      !attachment ||
      typeof attachment.id !== "string" ||
      !attachment.id.trim()
    ) {
      return false;
    }

    // 원본 첨부파일 ID 중복 검사
    if (attachmentIds.has(attachment.id)) {
      return false;
    }

    attachmentIds.add(attachment.id);
  }

  return completedAttachments.every((completed) =>
    attachmentIds.has(completed.attachment_id),
  );
}
