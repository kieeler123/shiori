import { supabase } from "@/lib/supabaseClient";
import { logError } from "@/shared/error/logError";
import type { AttachmentItem, TrashListRow } from "../type";
import { deleteAttachment } from "@/features/attachments/lib/deleteAttachment";
import { apiDelete, apiGet, apiPost, apiPostNoContent } from "@/lib/apiClient";

const LOGS_TABLE = "shiori_items";
const LOGS_TRASH_VIEW = "shiori_trash_v";

type LogRowForDelete = {
  id: string;
  user_id: string;
  is_deleted: boolean;
  attachments?: AttachmentItem[] | null;
};

type PreparePermanentDeleteResult = {
  status: "READY";
  attachments: AttachmentItem[];
};

async function deleteAttachments(attachments: AttachmentItem[]): Promise<void> {
  for (const attachment of attachments) {
    await deleteAttachment(attachment);
  }
}

async function requireUserId() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;

  const user = data.user;
  if (!user) throw new Error("Not signed in");

  return user.id;
}

/** ✅ (Logs) 휴지통으로 이동 = soft delete */

/** (Logs) 휴지통으로 이동 = soft delete */
export async function dbLogsTrashMove(id: string): Promise<void> {
  const useLocalApi =
    import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_API === "true";

  // 로컬 개발 환경에서는 Fastify API 사용
  if (useLocalApi) {
    try {
      await apiDelete(`/api/logs/${encodeURIComponent(id)}`);
      return;
    } catch (error) {
      await logError({
        category: "db",
        action: "trash-move-log",
        page:
          typeof window !== "undefined" ? window.location.pathname : undefined,
        error,
        meta: {
          id,
          source: "fastify",
        },
      });

      throw error;
    }
  }

  // 운영 환경에서는 기존 Supabase 직접 처리 유지
  const uid = await requireUserId();

  const { error } = await supabase
    .from(LOGS_TABLE)
    .update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: uid,
    })
    .eq("id", id)
    .eq("user_id", uid);

  if (error) {
    await logError({
      category: "db",
      action: "trash-move-log",
      page:
        typeof window !== "undefined" ? window.location.pathname : undefined,
      error,
      meta: {
        id,
        userId: uid,
      },
    });

    throw error;
  }
}

/** ✅ (Logs) 내 휴지통 목록 */

/** (Logs) 내 휴지통 목록 */
export async function dbLogsTrashListMine(): Promise<TrashListRow[]> {
  const useLocalApi =
    import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_API === "true";

  if (useLocalApi) {
    try {
      return await apiGet<TrashListRow[]>("/api/logs/trash");
    } catch (error) {
      await logError({
        category: "db",
        action: "trash-list-logs",
        page:
          typeof window !== "undefined" ? window.location.pathname : undefined,
        error,
        meta: {
          source: "fastify",
        },
      });

      throw error;
    }
  }

  // 운영 환경에서는 기존 Supabase 직접 조회 유지
  const uid = await requireUserId();

  const { data, error } = await supabase
    .from(LOGS_TRASH_VIEW)
    .select("id,title,content,deleted_at,deleted_by")
    .eq("user_id", uid)
    .order("deleted_at", { ascending: false });

  if (error) {
    await logError({
      category: "db",
      action: "trash-list-logs",
      page:
        typeof window !== "undefined" ? window.location.pathname : undefined,
      error,
      meta: {
        userId: uid,
      },
    });

    throw error;
  }

  return (data ?? []) as TrashListRow[];
}

/** ✅ (Logs) 휴지통에서 복구 */

/** (Logs) 휴지통에서 복구 */
export async function dbLogsTrashRestore(id: string): Promise<void> {
  const useLocalApi =
    import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_API === "true";

  if (useLocalApi) {
    try {
      await apiPostNoContent(`/api/logs/${encodeURIComponent(id)}/restore`);
      return;
    } catch (error) {
      await logError({
        category: "db",
        action: "trash-restore-log",
        page:
          typeof window !== "undefined" ? window.location.pathname : undefined,
        error,
        meta: {
          id,
          source: "fastify",
        },
      });

      throw error;
    }
  }

  // 운영 환경에서는 기존 Supabase 직접 복구 유지
  const uid = await requireUserId();

  const { data, error } = await supabase
    .from(LOGS_TABLE)
    .update({
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
    })
    .eq("id", id)
    .eq("user_id", uid)
    .eq("is_deleted", true)
    .select("id");

  if (error) {
    await logError({
      category: "db",
      action: "trash-restore-log",
      page:
        typeof window !== "undefined" ? window.location.pathname : undefined,
      error,
      meta: {
        id,
        userId: uid,
      },
    });

    throw error;
  }

  if (!data?.length) {
    const err = new Error("No rows restored (조건 불일치 or RLS)");

    await logError({
      category: "db",
      action: "trash-restore-log-empty",
      page:
        typeof window !== "undefined" ? window.location.pathname : undefined,
      error: err,
      meta: {
        id,
        userId: uid,
      },
    });

    throw err;
  }
}

/** ✅ (Logs) 완전 삭제 + 첨부파일 삭제 */

/** (Logs) 완전 삭제 + 첨부파일 삭제 */
export async function dbLogsTrashHardDelete(id: string): Promise<void> {
  const useLocalApi =
    import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_API === "true";

  // ========================================
  // 1. 로컬 개발 환경: Fastify에서 삭제 대상 조회
  // ========================================

  if (useLocalApi) {
    let attachments: AttachmentItem[];

    try {
      const prepared = await apiPost<
        PreparePermanentDeleteResult,
        Record<string, never>
      >(`/api/logs/${encodeURIComponent(id)}/permanent/prepare`, {});

      if (prepared.status !== "READY") {
        throw new Error("Permanent delete preparation failed");
      }

      attachments = prepared.attachments;
    } catch (error) {
      await logError({
        category: "db",
        action: "trash-hard-delete-prepare-log",
        page:
          typeof window !== "undefined" ? window.location.pathname : undefined,
        error,
        meta: {
          id,
          source: "fastify",
        },
      });

      throw error;
    }

    // 첨부파일이 없는 글은 Fastify에서 영구 삭제
    if (attachments.length === 0) {
      await apiDelete(`/api/logs/${encodeURIComponent(id)}/permanent`);

      return;
    }

    // 첨부파일이 있는 글은 기존 방식대로 파일부터 삭제
    try {
      await deleteAttachments(attachments);
    } catch (error) {
      await logError({
        category: "storage",
        action: "trash-hard-delete-log-attachments",
        page:
          typeof window !== "undefined" ? window.location.pathname : undefined,
        error,
        meta: {
          id,
          attachmentCount: attachments.length,
          source: "fastify",
        },
      });

      throw error;
    }

    // 기존 Supabase DB 삭제 방식 유지
    const uid = await requireUserId();

    const { data: deletedRows, error: deleteError } = await supabase
      .from(LOGS_TABLE)
      .delete()
      .eq("id", id)
      .eq("user_id", uid)
      .eq("is_deleted", true)
      .select("id");

    if (deleteError) {
      await logError({
        category: "db",
        action: "trash-hard-delete-log",
        page:
          typeof window !== "undefined" ? window.location.pathname : undefined,
        error: deleteError,
        meta: {
          id,
          userId: uid,
          attachmentCount: attachments.length,
          source: "supabase",
        },
      });

      throw deleteError;
    }

    if (!deletedRows?.length) {
      throw new Error("No rows deleted (조건 불일치 or RLS)");
    }

    return;
  }

  // ========================================
  // 2. 운영 환경: 기존 Supabase 방식 유지
  // ========================================

  const uid = await requireUserId();

  const { data: row, error: getError } = await supabase
    .from(LOGS_TABLE)
    .select("id, user_id, is_deleted, attachments")
    .eq("id", id)
    .eq("user_id", uid)
    .maybeSingle<LogRowForDelete>();

  if (getError) {
    await logError({
      category: "db",
      action: "trash-hard-delete-read-log",
      page:
        typeof window !== "undefined" ? window.location.pathname : undefined,
      error: getError,
      meta: {
        id,
        userId: uid,
      },
    });

    throw getError;
  }

  if (!row) {
    throw new Error("Log not found for hard delete");
  }

  if (!row.is_deleted) {
    throw new Error("Cannot hard delete a non-trashed log");
  }

  const attachments = (row.attachments ?? []) as AttachmentItem[];

  if (attachments.length > 0) {
    try {
      await deleteAttachments(attachments);
    } catch (error) {
      await logError({
        category: "storage",
        action: "trash-hard-delete-log-attachments",
        page:
          typeof window !== "undefined" ? window.location.pathname : undefined,
        error,
        meta: {
          id,
          userId: uid,
          attachmentCount: attachments.length,
        },
      });

      throw error;
    }
  }

  const { data: deletedRows, error: deleteError } = await supabase
    .from(LOGS_TABLE)
    .delete()
    .eq("id", id)
    .eq("user_id", uid)
    .eq("is_deleted", true)
    .select("id");

  if (deleteError) {
    await logError({
      category: "db",
      action: "trash-hard-delete-log",
      page:
        typeof window !== "undefined" ? window.location.pathname : undefined,
      error: deleteError,
      meta: {
        id,
        userId: uid,
        attachmentCount: attachments.length,
      },
    });

    throw deleteError;
  }

  if (!deletedRows?.length) {
    throw new Error("No rows deleted (조건 불일치 or RLS)");
  }
}

/** (Logs) 내 글 전체 soft delete */
export async function dbLogsSoftDeleteAllMine(): Promise<void> {
  const useLocalApi =
    import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_API === "true";

  // 로컬 개발 환경에서는 Fastify API 사용
  if (useLocalApi) {
    try {
      await apiPostNoContent("/api/logs/trash-all");
      return;
    } catch (error) {
      await logError({
        category: "db",
        action: "soft-delete-all-logs",
        page:
          typeof window !== "undefined" ? window.location.pathname : undefined,
        error,
        meta: {
          source: "fastify",
        },
      });

      throw error;
    }
  }

  // 운영 환경에서는 기존 Supabase 직접 처리 유지
  const uid = await requireUserId();

  const { error } = await supabase
    .from(LOGS_TABLE)
    .update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: uid,
    })
    .eq("user_id", uid)
    .eq("is_deleted", false);

  if (error) {
    await logError({
      category: "db",
      action: "soft-delete-all-logs",
      page:
        typeof window !== "undefined" ? window.location.pathname : undefined,
      error,
      meta: {
        userId: uid,
      },
    });

    throw error;
  }
}
