import { createClient } from "@supabase/supabase-js";
import { env } from "../../config/env.js";

export type AttachmentProcessingResult = "DELETED" | "PRESERVED" | "FAILED";

export type LogOrderBy =
  | "display_date"
  | "view_count"
  | "comment_count"
  | "created_at";

export type ListLogsQuery = {
  limit: number;
  offset: number;
  orderBy: LogOrderBy;
  ascending: boolean;
  userId?: string;
};

const TABLE_VIEW = "shiori_items_v";

const SELECT_LIST = `
  id,
  user_id,
  title,
  content,
  tags,
  created_at,
  updated_at,
  view_count,
  comment_count,
  source_date,
  display_date,
  source_filename,
  import_source,
  profile:profiles!shiori_items_user_id_fkey (
    nickname,
    is_deleted
  ),
  attachments,
  links
`;

function createReadClient(accessToken?: string) {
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

export async function findLogsPage(
  accessToken: string | undefined,
  query: ListLogsQuery,
) {
  // 이 아래 기존 목록 조회 로직은 그대로 유지
  const supabase = createReadClient(accessToken);

  const { limit, offset, orderBy, ascending, userId } = query;

  let request = supabase
    .from(TABLE_VIEW)
    .select(SELECT_LIST)
    .range(offset, offset + limit - 1);

  if (userId) {
    request = request.eq("user_id", userId);
  }

  if (orderBy === "display_date") {
    request = request
      .order("display_date", {
        ascending,
        nullsFirst: false,
      })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  } else if (orderBy === "view_count") {
    request = request
      .order("view_count", { ascending })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  } else if (orderBy === "comment_count") {
    request = request
      .order("comment_count", { ascending })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  } else {
    request = request
      .order("created_at", { ascending })
      .order("id", { ascending: false });
  }

  const { data, error } = await request;

  if (error) {
    throw error;
  }

  return data ?? [];
}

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
  comment_count,
  display_date
`;

export async function findLogById(accessToken: string | undefined, id: string) {
  const supabase = createReadClient(accessToken);

  const { data, error } = await supabase
    .from("shiori_items_v")
    .select(SELECT_DETAIL)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data ?? null;
}

import type { CreateLogInput } from "./createSchema.js";

export async function insertLog(
  accessToken: string,
  userId: string,
  input: CreateLogInput,
) {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const normalizedFilename =
    input.source_filename?.normalize("NFC").trim() || null;

  const { data: duplicates, error: dupError } = await supabase
    .from("shiori_items")
    .select("id")
    .eq("user_id", userId)
    .eq("title", input.title)
    .eq("content", input.content)
    .eq("is_deleted", false)
    .limit(1);

  if (dupError) {
    throw dupError;
  }

  if ((duplicates?.length ?? 0) > 0) {
    return {
      kind: "duplicate" as const,
    };
  }

  const { data, error } = await supabase
    .from("shiori_items")
    .insert({
      user_id: userId,
      title: input.title,
      content: input.content,
      tags: input.tags,

      is_deleted: false,
      is_hidden: false,

      table_data: input.table_data ?? null,
      attachments: input.attachments,
      links: input.links ?? [],
      source_filename: normalizedFilename,
      import_source: input.import_source ?? null,
    })
    .select("id")
    .single();

  if (error) {
    throw error;
  }

  return {
    kind: "created" as const,
    id: data.id as string,
  };
}

export async function updateLogRepository(args: {
  id: string;
  userId: string;
  accessToken: string;
  input: {
    title: string;
    content: string;
    tags: string[];
    table_data?: unknown | null;
    attachments?: unknown[];
    links?: unknown[] | null;

    source_filename?: string | null;
    import_source?: "markdown" | null;
  };
}) {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${args.accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const updateData = {
    title: args.input.title,
    content: args.input.content,
    tags: args.input.tags,
    table_data: args.input.table_data ?? null,
    attachments: args.input.attachments ?? [],
    links: args.input.links ?? [],
    source_filename: args.input.source_filename ?? null,
    import_source: args.input.import_source ?? null,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("shiori_items")
    .update(updateData)
    .eq("id", args.id)
    .eq("user_id", args.userId)
    .eq("is_deleted", false)
    .select(
      "id,user_id,title,content,tags,table_data,attachments,links,source_filename,import_source,created_at,updated_at",
    )
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function deleteLogRepository(args: {
  id: string;
  userId: string;
  accessToken: string;
}) {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${args.accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase
    .from("shiori_items")
    .update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: args.userId,
    })
    .eq("id", args.id)
    .eq("user_id", args.userId)
    .eq("is_deleted", false)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

/** 내 휴지통 목록 조회 */
export async function findTrashLogsMine(accessToken: string, userId: string) {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase
    .from("shiori_trash_v")
    .select("id,title,content,deleted_at,deleted_by")
    .eq("user_id", userId)
    .order("deleted_at", { ascending: false });

  if (error) throw error;

  return data ?? [];
}

/** 휴지통 글 복구 */
export async function restoreTrashLog(args: {
  id: string;
  userId: string;
  accessToken: string;
}) {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${args.accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase
    .from("shiori_items")
    .update({
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
    })
    .eq("id", args.id)
    .eq("user_id", args.userId)
    .eq("is_deleted", true)
    .select("id")
    .maybeSingle();

  if (error) throw error;

  return data;
}

export async function findLogForPermanentDelete(args: {
  id: string;
  userId: string;
  accessToken: string;
}) {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${args.accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase
    .from("shiori_items")
    .select("id,user_id,is_deleted,attachments")
    .eq("id", args.id)
    .eq("user_id", args.userId)
    .eq("is_deleted", true)
    .maybeSingle();

  if (error) throw error;

  return data;
}

export async function permanentlyDeleteLogRow(args: {
  id: string;
  userId: string;
  accessToken: string;
}) {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${args.accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase
    .from("shiori_items")
    .delete()
    .eq("id", args.id)
    .eq("user_id", args.userId)
    .eq("is_deleted", true)
    .select("id")
    .maybeSingle();

  if (error) throw error;

  return data;
}

export async function findLogBySourceFilenameRepository(args: {
  accessToken: string;
  userId: string;
  filename: string;
}): Promise<{ id: string } | null> {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${args.accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase
    .from("shiori_items")
    .select("id")
    .eq("user_id", args.userId)
    .eq("source_filename", args.filename)
    .eq("is_deleted", false)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data?.id ? { id: data.id } : null;
}

type LocalAttachmentReference = {
  id: string;
  path: string;
  storageType?: string | null;
};

export async function isAttachmentReferencedRepository(args: {
  accessToken: string;
  userId: string;
  attachment: LocalAttachmentReference;
}): Promise<boolean> {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${args.accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const pageSize = 500;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("shiori_items")
      .select("id, attachments")
      .eq("user_id", args.userId)
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw error;
    }

    const rows = data ?? [];

    for (const row of rows) {
      const attachments = Array.isArray(row.attachments) ? row.attachments : [];

      const referenced = attachments.some((item: unknown) => {
        if (typeof item !== "object" || item === null || Array.isArray(item)) {
          return false;
        }

        const candidate = item as LocalAttachmentReference;

        return (
          candidate.id === args.attachment.id &&
          candidate.path === args.attachment.path &&
          (candidate.storageType ?? "supabase") === "local"
        );
      });

      if (referenced) {
        return true;
      }
    }

    if (rows.length < pageSize) {
      return false;
    }

    offset += pageSize;
  }
}

/** 로그인한 사용자의 모든 게시글을 휴지통으로 이동 */
export async function softDeleteAllLogsMineRepository(args: {
  accessToken: string;
  userId: string;
}): Promise<void> {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${args.accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { error } = await supabase
    .from("shiori_items")
    .update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: args.userId,
    })
    .eq("user_id", args.userId)
    .eq("is_deleted", false);

  if (error) {
    throw error;
  }
}

/** 최신 게시글 조회: 비로그인 허용 */
export async function findRecentLogsRepository(args: {
  accessToken: string | undefined;
  excludeId?: string;
  limit: number;
}) {
  const supabase = createReadClient(args.accessToken);

  let query = supabase
    .from("shiori_items_v")
    .select("id,title,created_at,view_count,user_id")
    .order("created_at", { ascending: false })
    .limit(args.limit);

  if (args.excludeId) {
    query = query.neq("id", args.excludeId);
  }

  const { data, error } = await query;

  if (error) throw error;

  return data ?? [];
}

/** 같은 작성자의 관련 게시글 조회: 비로그인 허용 */
export async function findRelatedLogsRepository(args: {
  accessToken: string | undefined;
  userId: string;
  excludeId?: string;
  limit: number;
  offset: number;
  sort: "recent" | "views";
}) {
  const supabase = createReadClient(args.accessToken);

  let query = supabase
    .from("shiori_items_v")
    .select("id,title,content,tags,created_at,display_date,view_count,user_id")
    .eq("user_id", args.userId);

  if (args.excludeId) {
    query = query.neq("id", args.excludeId);
  }

  query =
    args.sort === "views"
      ? query
          .order("view_count", {
            ascending: false,
            nullsFirst: false,
          })
          .order("display_date", { ascending: false })
      : query.order("display_date", { ascending: false });

  query = query.range(args.offset, args.offset + args.limit - 1);

  const { data, error } = await query;

  if (error) throw error;

  return data ?? [];
}

/** 비로그인 방문자도 호출할 수 있는 조회수 증가 RPC */
export async function incrementLogViewRepository(
  itemId: string,
): Promise<void> {
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { error } = await supabase.rpc("increment_view_count", {
    item_id: itemId,
  });

  if (error) {
    throw error;
  }
}

export type LogDeletionJob = {
  id: string;
  log_id: string;
  user_id: string;
  status: "WAITING_ATTACHMENTS" | "ATTACHMENTS_DONE" | "FAILED" | "COMPLETED";
  attachments: unknown[];
  completed_attachments: unknown[];
  last_error: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

function createDeletionRpcClient(accessToken: string) {
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function prepareLogDeletionRepository(args: {
  id: string;
  accessToken: string;
}): Promise<LogDeletionJob> {
  const supabase = createDeletionRpcClient(args.accessToken);

  const { data, error } = await supabase.rpc("prepare_log_deletion", {
    p_log_id: args.id,
  });

  if (error) {
    throw error;
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid prepare deletion RPC response");
  }

  const job = data as Partial<LogDeletionJob>;

  if (
    typeof job.id !== "string" ||
    typeof job.log_id !== "string" ||
    typeof job.user_id !== "string" ||
    !Array.isArray(job.attachments) ||
    !Array.isArray(job.completed_attachments)
  ) {
    throw new Error("Invalid deletion job data");
  }

  return job as LogDeletionJob;
}

export async function getLogDeletionStatusRepository(args: {
  id: string;
  accessToken: string;
}): Promise<LogDeletionJob | null> {
  const supabase = createDeletionRpcClient(args.accessToken);

  const { data, error } = await supabase.rpc("get_log_deletion_status", {
    p_log_id: args.id,
  });

  // RPC 오류를 가장 먼저 처리
  if (error) {
    throw error;
  }

  // 작업이 없으면 null 반환
  if (data === null || data === undefined) {
    return null;
  }

  if (typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid deletion job response");
  }

  const job = data as Partial<LogDeletionJob>;

  // PostgreSQL composite 타입의 빈 레코드 대응
  if (job.id == null && job.user_id == null) {
    return null;
  }

  if (
    typeof job.id !== "string" ||
    typeof job.log_id !== "string" ||
    typeof job.user_id !== "string" ||
    !Array.isArray(job.attachments) ||
    !Array.isArray(job.completed_attachments)
  ) {
    throw new Error("Invalid deletion job data");
  }

  return job as LogDeletionJob;
}

export async function isLocalAttachmentReferencedByOtherLogRepository(args: {
  accessToken: string;
  userId: string;
  excludeLogId: string;
  path: string;
}): Promise<boolean> {
  const supabase = createDeletionRpcClient(args.accessToken);

  const pageSize = 500;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("shiori_items")
      .select("id,attachments")
      .eq("user_id", args.userId)
      .neq("id", args.excludeLogId)
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw error;
    }

    const rows = data ?? [];

    for (const row of rows) {
      const attachments = Array.isArray(row.attachments) ? row.attachments : [];

      const referenced = attachments.some((item: unknown) => {
        if (typeof item !== "object" || item === null || Array.isArray(item)) {
          return false;
        }

        const candidate = item as {
          path?: unknown;
          storageType?: unknown;
        };

        return (
          candidate.path === args.path && candidate.storageType === "local"
        );
      });

      if (referenced) {
        return true;
      }
    }

    if (rows.length < pageSize) {
      return false;
    }

    offset += pageSize;
  }
}

export async function reportLogAttachmentResultRepository(args: {
  jobId: string;
  attachmentId: string;
  result: AttachmentProcessingResult;
  errorMessage?: string | null;
  accessToken: string;
}): Promise<LogDeletionJob> {
  const supabase = createDeletionRpcClient(args.accessToken);

  const { data, error } = await supabase.rpc("report_log_attachment_result", {
    p_job_id: args.jobId,
    p_attachment_id: args.attachmentId,
    p_result: args.result,
    p_error: args.errorMessage ?? null,
  });

  if (error) {
    throw error;
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid attachment result RPC response");
  }

  const job = data as Partial<LogDeletionJob>;

  if (
    typeof job.id !== "string" ||
    typeof job.log_id !== "string" ||
    typeof job.user_id !== "string" ||
    !Array.isArray(job.attachments) ||
    !Array.isArray(job.completed_attachments) ||
    ![
      "WAITING_ATTACHMENTS",
      "ATTACHMENTS_DONE",
      "FAILED",
      "COMPLETED",
    ].includes(job.status ?? "")
  ) {
    throw new Error("Invalid deletion job data");
  }

  return job as LogDeletionJob;

  return data as LogDeletionJob;
}

export async function finalizeLogDeletionRepository(args: {
  jobId: string;
  accessToken: string;
}): Promise<LogDeletionJob> {
  const supabase = createDeletionRpcClient(args.accessToken);

  const { data, error } = await supabase.rpc("finalize_log_deletion", {
    p_job_id: args.jobId,
  });

  if (error) {
    throw error;
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Finalize deletion RPC returned invalid data");
  }

  const job = data as Partial<LogDeletionJob>;

  if (
    typeof job.id !== "string" ||
    typeof job.log_id !== "string" ||
    typeof job.user_id !== "string" ||
    job.status !== "COMPLETED" ||
    !Array.isArray(job.completed_attachments) ||
    typeof job.completed_at !== "string"
  ) {
    throw new Error("Invalid finalized deletion job data");
  }

  return job as LogDeletionJob;
}
