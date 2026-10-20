import { createClient } from "@supabase/supabase-js";
import { env } from "../../config/env.js";

const TABLE = "shiori_comments";

// 토큰이 있으면 로그인 사용자 권한,
// 없으면 Supabase anon 권한으로 접근
function getSupabase(accessToken?: string) {
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    ...(accessToken
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

// 댓글 목록 조회: 비로그인 사용자 허용
// 댓글 목록 조회: 비로그인 사용자 허용
export async function findComments(
  accessToken: string | undefined,
  itemId: string,
) {
  const supabase = getSupabase(accessToken);

  // 1. 댓글 조회
  const { data: comments, error: commentsError } = await supabase
    .from(TABLE)
    .select("id,item_id,user_id,body,created_at")
    .eq("item_id", itemId)
    .order("created_at", { ascending: true });

  if (commentsError) throw commentsError;

  if (!comments?.length) {
    return [];
  }

  // 2. 댓글 작성자 ID 중복 제거
  const userIds = [...new Set(comments.map((c) => c.user_id))];

  // 3. 프로필 일괄 조회
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id,nickname,avatar_url")
    .in("id", userIds);

  if (profilesError) {
    console.error("[Comments] 프로필 조회 실패:", profilesError);
  }

  // 4. 프로필 매핑
  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  // 5. 댓글과 작성자 정보 결합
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

// 댓글 작성: 로그인 필수
export async function insertComment(
  accessToken: string,
  input: {
    item_id: string;
    body: string;
  },
) {
  const supabase = getSupabase(accessToken);

  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      item_id: input.item_id,
      body: input.body,
    })
    .select("id,item_id,user_id,body,created_at")
    .single();

  if (error) throw error;

  return data;
}

// 댓글 삭제: 로그인 필수
export async function deleteComment(
  accessToken: string,
  id: string,
): Promise<void> {
  const supabase = getSupabase(accessToken);

  const { error } = await supabase.from(TABLE).delete().eq("id", id);

  if (error) throw error;
}
