import { supabase } from "@/lib/supabaseClient";
import {
  ApiError,
  apiGet,
  apiPatch,
  apiPost,
  apiGetPublic,
} from "@/lib/apiClient";
import { logError } from "@/shared/error/logError";

import type {
  AttachmentItem,
  DbLogRow,
  LinkPreviewItem,
  LogListQuery,
  TableData,
} from "../type";

import { validateCreate } from "../domain/validators/LogValidator";
import { validateContentBlocks } from "../domain/validators/contentBlocksValidator";

// ========================================
// 타입 및 상수
// ========================================

type CreateResult =
  | { ok: true; row: DbLogRow }
  | { ok: false; reason: "HIDDEN_BY_VIEW"; createdId: string };

const TABLE_VIEW = "shiori_items_v";
export const TABLE_BASE = "shiori_items";

const SELECT_LIST =
  "id, user_id, title, content, tags, created_at, updated_at, view_count, comment_count, source_date, display_date, source_filename, import_source, profile:profiles!shiori_items_user_id_fkey ( nickname, is_deleted ), attachments, links";

const SELECT_DETAIL = `
  id,
  user_id,
  title,
  content,
  tags,
  table_data,
  attachments,
  links,
  source_filename,
  import_source,
  created_at,
  updated_at,
  view_count,
  comment_count
`;

function useLocalApi(): boolean {
  return import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_API === "true";
}

function normalizeSourceFilename(filename: string): string {
  let value = filename;

  try {
    value = decodeURIComponent(value);
  } catch {
    // 디코딩할 수 없으면 원본을 유지
  }

  return value.normalize("NFC").trim();
}

// ========================================
// 1. 게시글 목록 조회
// ========================================

export async function dbListPage(opts: LogListQuery = {}): Promise<DbLogRow[]> {
  const {
    limit = 10,
    offset = 0,
    orderBy = "display_date",
    ascending = false,
    userId = null,
  } = opts;

  if (useLocalApi()) {
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String(offset),
      orderBy,
      ascending: String(ascending),
    });

    if (userId != null && userId !== "") {
      params.set("userId", userId);
    }

    return apiGetPublic<DbLogRow[]>(`/api/logs?${params.toString()}`);
  }

  // Fastify가 배포되지 않은 환경에서는 Supabase 조회 유지
  let q = supabase
    .from(TABLE_VIEW)
    .select(SELECT_LIST)
    .range(offset, offset + limit - 1);

  if (userId != null && userId !== "") {
    q = q.eq("user_id", userId);
  }

  if (orderBy === "display_date") {
    q = q
      .order("display_date", {
        ascending,
        nullsFirst: false,
      })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  } else if (orderBy === "view_count") {
    q = q
      .order("view_count", { ascending })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  } else if (orderBy === "comment_count") {
    q = q
      .order("comment_count", { ascending })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  } else {
    q = q.order("created_at", { ascending }).order("id", { ascending: false });
  }

  const { data, error } = await q;

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as DbLogRow[];
}

// ========================================
// 2. 게시글 상세 조회
// ========================================

export async function dbGet(id: string): Promise<DbLogRow | null> {
  if (useLocalApi()) {
    try {
      return await apiGetPublic<DbLogRow>(
        `/api/logs/${encodeURIComponent(id)}`,
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return null;
      }

      throw error;
    }
  }

  const { data, error } = await supabase
    .from(TABLE_VIEW)
    .select(SELECT_DETAIL)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return (data ?? null) as DbLogRow | null;
}

// ========================================
// 3. 게시글 작성
// ========================================

export async function dbCreate(input: {
  title: string;
  content: string;
  tags: string[];
  table_data?: TableData | null;
  attachments?: AttachmentItem[];
  links?: LinkPreviewItem[] | null;
  source_filename?: string | null;
  import_source?: "markdown" | null;
}): Promise<CreateResult> {
  const validated = validateCreate(input);

  validateContentBlocks({
    content: input.content,
    attachments: input.attachments ?? [],
    links: input.links ?? [],
  });

  const body = {
    title: validated.title,
    content: validated.content,
    tags: validated.tags,
    table_data: input.table_data ?? null,
    attachments: input.attachments ?? [],
    links: input.links ?? [],
    source_filename: input.source_filename?.normalize("NFC").trim() || null,
    import_source: input.import_source ?? null,
  };

  if (useLocalApi()) {
    return apiPost<CreateResult, typeof body>("/api/logs", body);
  }

  // 기존 코드의 미구현 상태 유지
  // 운영 환경의 작성 기능은 별도 작업 필요
  throw new Error("Supabase 직접 저장 로직이 아직 복원되지 않았습니다.");
}

// ========================================
// 4. 게시글 수정
// ========================================

export async function dbUpdate(
  id: string,
  input: {
    title: string;
    content: string;
    tags: string[];
    table_data?: TableData | null;
    attachments?: AttachmentItem[];
    links?: LinkPreviewItem[] | null;
    source_filename?: string | null;
    import_source?: "markdown" | null;
  },
): Promise<DbLogRow> {
  validateContentBlocks({
    content: input.content,
    attachments: input.attachments ?? [],
    links: input.links ?? [],
  });

  const updateData = {
    title: input.title.trim(),
    content: input.content,
    tags: input.tags,
    table_data: input.table_data ?? null,
    attachments: input.attachments ?? [],
    links: input.links ?? [],
    source_filename: input.source_filename?.normalize("NFC").trim() || null,
    import_source: input.import_source ?? null,
  };

  try {
    if (useLocalApi()) {
      const row = await apiPatch<DbLogRow, typeof updateData>(
        `/api/logs/${encodeURIComponent(id)}`,
        updateData,
      );

      console.log("[dbUpdate] Fastify PATCH 성공:", row.id);

      return row;
    }

    // 운영 환경에서는 기존 Supabase 수정 유지
    const { error } = await supabase
      .from(TABLE_BASE)
      .update({
        ...updateData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      throw error;
    }

    const row = await dbGet(id);

    if (!row) {
      throw new Error("Updated row not found in view");
    }

    return row;
  } catch (error) {
    await logError({
      category: "db",
      action: "update-log",
      page: window.location.pathname,
      error,
      meta: {
        id,
        titleLength: input.title.length,
      },
    });

    throw error;
  }
}

// ========================================
// 5. 원본 파일명으로 게시글 검색
// ========================================

export async function dbFindBySourceFilename(
  filename: string,
): Promise<Pick<DbLogRow, "id"> | null> {
  const normalizedFilename = normalizeSourceFilename(filename);

  if (!normalizedFilename) {
    return null;
  }

  if (useLocalApi()) {
    const params = new URLSearchParams({
      filename: normalizedFilename,
    });

    return apiGet<Pick<DbLogRow, "id"> | null>(
      `/api/logs/by-source-filename?${params.toString()}`,
    );
  }

  // 운영 환경에서는 기존 Supabase 조회 유지
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) {
    return null;
  }

  const { data, error } = await supabase
    .from(TABLE_BASE)
    .select("id, source_filename")
    .eq("user_id", auth.user.id)
    .eq("source_filename", normalizedFilename)
    .eq("is_deleted", false)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data?.id ? { id: data.id } : null;
}

// ========================================
// 6. 로컬 첨부파일 참조 여부 확인
// ========================================

export async function dbIsAttachmentReferenced(
  attachment: AttachmentItem,
): Promise<boolean> {
  if (useLocalApi()) {
    const result = await apiPost<
      { referenced: boolean },
      { attachment: AttachmentItem }
    >("/api/logs/attachment-reference-check", { attachment });

    return result.referenced;
  }

  // 운영 환경에서는 기존 Supabase 조회 유지
  const { data: auth, error: authError } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }

  if (!auth.user) {
    throw new Error("첨부파일 참조 여부를 확인하려면 로그인이 필요합니다.");
  }

  const { data, error } = await supabase
    .from(TABLE_BASE)
    .select("id, attachments")
    .eq("user_id", auth.user.id);

  if (error) {
    throw error;
  }

  for (const row of data ?? []) {
    const attachments = Array.isArray(row.attachments)
      ? (row.attachments as AttachmentItem[])
      : [];

    const referenced = attachments.some(
      (item) =>
        item.id === attachment.id &&
        item.path === attachment.path &&
        (item.storageType ?? "supabase") === "local",
    );

    if (referenced) {
      return true;
    }
  }

  return false;
}
