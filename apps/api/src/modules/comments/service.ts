import { findComments, insertComment, deleteComment } from "./repository.js";

// 댓글 조회: 비로그인 허용
export async function listCommentsService(
  accessToken: string | undefined,
  itemId: string,
) {
  return findComments(accessToken, itemId);
}

// 댓글 작성: 로그인 필수
export async function createCommentService(
  accessToken: string,
  input: {
    item_id: string;
    body: string;
  },
) {
  return insertComment(accessToken, input);
}

// 댓글 삭제: 로그인 필수
export async function deleteCommentService(
  accessToken: string,
  id: string,
): Promise<void> {
  await deleteComment(accessToken, id);
}
