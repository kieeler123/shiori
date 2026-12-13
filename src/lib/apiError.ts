// ========================================
// 1. HTTP API 오류 클래스
// ========================================

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, message: string, code: string | null = null) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// ========================================
// 2. HTTP 오류 응답 변환
// ========================================

export function createApiError(
  status: number,
  responseBody: unknown,
  fallbackMessage = `API 요청 실패 (${status})`,
): ApiError {
  // 응답이 정상적인 객체인지 확인
  const body =
    typeof responseBody === "object" &&
    responseBody !== null &&
    !Array.isArray(responseBody)
      ? (responseBody as Record<string, unknown>)
      : null;

  // 서버 오류 코드 추출
  const code = typeof body?.error === "string" ? body.error : null;

  // 사용자에게 전달할 메시지 추출
  const message =
    typeof body?.message === "string" ? body.message : fallbackMessage;

  return new ApiError(status, message, code);
}
