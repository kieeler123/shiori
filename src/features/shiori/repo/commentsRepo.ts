import { supabase } from "@/lib/supabaseClient";
import { apiDelete, apiGetPublic, apiPost } from "@/lib/apiClient";

import type { DbCommentRow } from "../type";

const T = "shiori_comments";

function useLocalApi(): boolean {
  return import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_API === "true";
}

/** 게시글별 댓글 목록 */
export async function dbCommentsList(itemId: string): Promise<DbCommentRow[]> {
  console.log("[Comments] 조회 시작:", {
    itemId,
    useLocalApi: useLocalApi(),
  });

  if (useLocalApi()) {
    const rows = await apiGetPublic<DbCommentRow[]>(
      `/api/comments?itemId=${encodeURIComponent(itemId)}`,
    );

    console.log("[Comments] Fastify 조회 결과:", rows);

    return rows;
  }

  const { data, error } = await supabase
    .from(T)
    .select("id,item_id,user_id,body,created_at")
    .eq("item_id", itemId)
    .order("created_at", { ascending: true });

  if (error) throw error;

  const comments = (data ?? []) as DbCommentRow[];

  if (comments.length === 0) return [];

  const userIds = [...new Set(comments.map((c) => c.user_id))];

  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id,nickname,avatar_url")
    .in("id", userIds);

  if (profileError) {
    console.error("[Comments] 프로필 조회 실패:", profileError);
  }

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return comments.map((comment) => {
    const profile = profileMap.get(comment.user_id);

    return {
      ...comment,
      author: profile
        ? {
            nickname: profile.nickname,
            avatar_url: profile.avatar_url,
          }
        : null,
    };
  });
}

/** 댓글 작성 */
export async function dbCommentCreate(input: {
  item_id: string;
  body: string;
}): Promise<DbCommentRow> {
  if (useLocalApi()) {
    return apiPost<DbCommentRow, typeof input>("/api/comments", input);
  }

  const { data, error } = await supabase
    .from(T)
    .insert({
      item_id: input.item_id,
      body: input.body,
    })
    .select("id,item_id,user_id,body,created_at")
    .single();

  if (error) throw error;

  return data as DbCommentRow;
}

/** 댓글 삭제 */
export async function dbCommentDelete(id: string): Promise<void> {
  if (useLocalApi()) {
    await apiDelete(`/api/comments/${encodeURIComponent(id)}`);

    return;
  }

  const { error } = await supabase.from(T).delete().eq("id", id);

  if (error) throw error;
}
