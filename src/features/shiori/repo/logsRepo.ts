import { supabase } from "@/lib/supabaseClient";
import { apiGetPublic } from "@/lib/apiClient";

import type { LogListItem, LogSort } from "../type";

function useLocalApi(): boolean {
  return import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_API === "true";
}

/** 최신 게시글 목록 */
export async function dbListRecentLogs(params: {
  excludeId?: string;
  limit?: number;
}): Promise<LogListItem[]> {
  const { excludeId, limit = 5 } = params;

  // 개발 환경: Fastify
  // dbListRecentLogs() 내부
  if (useLocalApi()) {
    const query = new URLSearchParams({
      limit: String(limit),
    });

    if (excludeId) {
      query.set("excludeId", excludeId);
    }

    return apiGetPublic<LogListItem[]>(`/api/logs/recent?${query.toString()}`);
  }

  // 운영 환경: 기존 Supabase
  let query = supabase
    .from("shiori_items_v")
    .select("id, title, created_at, view_count, user_id")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data, error } = await query;

  if (error) throw error;

  return (data ?? []) as LogListItem[];
}

/** 같은 작성자의 관련 게시글 목록 */
export async function dbListRelatedLogs(params: {
  excludeId?: string;
  userId?: string | null;
  limit?: number;
  offset?: number;
  sort?: LogSort;
}): Promise<LogListItem[]> {
  const { excludeId, userId, limit = 5, offset = 0, sort = "recent" } = params;

  // 기존 동작 유지: 작성자 ID가 없으면 조회하지 않음
  if (!userId) return [];

  // 개발 환경: Fastify
  // dbListRelatedLogs() 내부
  if (useLocalApi()) {
    const query = new URLSearchParams({
      userId,
      limit: String(limit),
      offset: String(offset),
      sort,
    });

    if (excludeId) {
      query.set("excludeId", excludeId);
    }

    return apiGetPublic<LogListItem[]>(`/api/logs/related?${query.toString()}`);
  }

  // 운영 환경: 기존 Supabase
  let query = supabase
    .from("shiori_items_v")
    .select(
      "id, title, content, tags, created_at, display_date, view_count, user_id",
    )
    .eq("user_id", userId);

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  query =
    sort === "views"
      ? query
          .order("view_count", {
            ascending: false,
            nullsFirst: false,
          })
          .order("display_date", { ascending: false })
      : query.order("display_date", { ascending: false });

  query = query.range(offset, offset + limit - 1);

  const { data, error } = await query;

  if (error) throw error;

  return (data ?? []) as LogListItem[];
}
