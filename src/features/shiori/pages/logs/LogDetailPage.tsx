import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { useSession } from "@/features/auth/useSession";

import {
  dbFindBySourceFilename,
  dbGet,
} from "@/features/shiori/repo/shioriRepo";
import {
  dbCommentsList,
  dbCommentCreate,
  dbCommentDelete,
} from "@/features/shiori/repo/commentsRepo";

import { supabase } from "@/lib/supabaseClient";

import RouteProblem from "@/features/shiori/components/RouteProblem";
import { isUuid } from "@/features/shiori/utils/isUuid";
import type { DbCommentRow } from "../../type";
import { Button } from "@/shared/ui/primitives/Button";
import { SurfaceCard } from "@/shared/ui/patterns/SurfaceCard";
import { Textarea } from "@/shared/ui/primitives/Textarea";
import { LogMetaInline } from "../../components/LogMetaInline";
import { LoadingText } from "@/shared/ui/feedback/LoadingText";
import { dbLogsTrashMove } from "../../repo/trashRepo";
import { toast } from "@/app/layout/toast";
import { useI18n } from "@/shared/i18n/LocaleProvider";
import LogsSection from "../../components/logs/LogsSection";
import LogContentRenderer from "../../components/logs/LogContentRenderer";
import { toastError } from "@/shared/error/toastError";

import { apiPostPublic } from "@/lib/apiClient";

function chip(t: string) {
  return (
    <span
      key={t}
      className="select-none rounded-full border border-[color:var(--border-soft)] px-2 py-1 text-xs text-[var(--text-5)]"
    >
      #{t}
    </span>
  );
}

export default function LogDetailPage() {
  const nav = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { isAuthed, userId } = useSession();

  const { t } = useI18n();

  // ✅ Guard: uuid 아니면 조회하지 않고 안내
  if (!isUuid(id)) {
    return (
      <RouteProblem
        title={t("route.invalidTitle")}
        message={t("route.invalidLogId")}
        hint={t("route.invalidHint", { id: String(id) })}
      />
    );
  }

  const [item, setItem] = useState<Awaited<ReturnType<typeof dbGet>>>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [comments, setComments] = useState<DbCommentRow[]>([]);
  const [commentText, setCommentText] = useState("");

  useEffect(() => {
    console.log("[LogDetailPage] comments 상태:", comments);
    console.log("[LogDetailPage] 댓글 개수:", comments.length);
  }, [comments]);

  const isMine = useMemo(() => {
    if (!isAuthed || !userId) return false;
    return item?.user_id === userId;
  }, [isAuthed, userId, item?.user_id]);

  useEffect(() => {
    if (loading || !item) {
      return;
    }

    const hash = window.location.hash;

    if (!hash) {
      return;
    }

    const anchor = decodeURIComponent(hash.slice(1));

    requestAnimationFrame(() => {
      document.getElementById(anchor)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, [loading, item]);

  // ✅ 상세 + 댓글 로드
  useEffect(() => {
    // URL에 게시글 ID가 없으면 조회하지 않음
    if (!id) {
      return;
    }

    // TypeScript가 string으로 확정할 수 있도록 지역 변수에 저장
    const logId: string = id;

    let alive = true;

    async function load() {
      setLoading(true);
      setComments([]);

      try {
        console.log("[LogDetailPage] 게시글 조회 시작");

        const row = await dbGet(logId);

        if (!alive) return;

        setItem(row);

        console.log("[LogDetailPage] 게시글 조회 완료");
        console.log("[LogDetailPage] 댓글 조회 시작");

        const cs = await dbCommentsList(logId);

        console.log("[LogDetailPage] 댓글 조회 완료:", cs);

        if (!alive) return;

        setComments(cs);

        console.log("[LogDetailPage] 댓글 상태 저장 요청:", cs.length);
      } catch (error) {
        console.error("[LogDetailPage] 상세/댓글 조회 실패:", error);
      } finally {
        if (alive) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (item) {
      console.log("log item", item);
      console.log("table_data", (item as any).table_data);
    }
  }, [item]);

  // 조회수 +1 (10분 쿨다운)
  useEffect(() => {
    if (!id) return;

    const KEY = `shiori:viewed:${id}`;
    const COOL_MS = 10 * 60 * 1000;

    const last = Number(localStorage.getItem(KEY) ?? "0");
    const now = Date.now();

    if (last && now - last < COOL_MS) return;

    // 기존 동작 유지: 요청 전에 기록해 중복 호출 방지
    localStorage.setItem(KEY, String(now));

    const useLocalApi =
      import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_API === "true";

    (async () => {
      if (useLocalApi) {
        await apiPostPublic(`/api/logs/${id}/view`, {});
      } else {
        const { error } = await supabase.rpc("increment_view_count", {
          item_id: id,
        });

        if (error) throw error;
      }

      // RPC 성공 시에만 화면 조회수 증가
      setItem((cur) =>
        cur
          ? {
              ...cur,
              view_count: ((cur as any).view_count ?? 0) + 1,
            }
          : cur,
      );
    })().catch((error) => {
      console.error("조회수 증가 실패:", error);
    });
  }, [id]);

  async function refreshComments() {
    const cs = await dbCommentsList(id!);
    setComments(cs);
  }

  async function submitComment() {
    if (!isAuthed) return;

    const body = commentText.trim();
    if (!body) return;

    setBusy(true);
    try {
      await dbCommentCreate({ item_id: id!, body });
      setCommentText("");
      await refreshComments();
      toast(t("common.comments.created"), "success");
    } catch (e: any) {
      console.error(e);
      toast(String(e?.message ?? e), "error");
      await toastError({
        category: "db",
        action: "create-comment",
        page: window.location.pathname,
        uiMessage: t("errors.storage.uploadFailed"),
        error: e,
        meta: {
          itemId: id,
        },
      });
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function deleteComment(cid: string) {
    if (!isAuthed) return;

    setBusy(true);
    try {
      await dbCommentDelete(cid);
      await refreshComments();
      toast(t("logs.comments.deleted"), "success");
    } catch (e: any) {
      console.error(e);
      await toastError({
        error: e,
        category: "db",
        action: "delete-comment",
        page: window.location.pathname,
        uiMessage: t("errors.storage.uploadFailed"),
        meta: {
          itemId: id,
          commentId: cid,
        },
      });
    } finally {
      setBusy(false);
    }
  }

  async function removeItem() {
    if (!isAuthed || !isMine) return;
    if (!confirm(t("common.confirmDelete"))) return;

    setBusy(true);
    try {
      await dbLogsTrashMove(id!);
      toast(t("logs.detail.movedToTrash"), "success");
      nav("/logs", { state: { refresh: true } });
    } catch (e: any) {
      console.error(e);
      await toastError({
        error: e,
        category: "db",
        action: "move-log-to-trash",
        page: window.location.pathname,
        uiMessage: t("errors.storage.uploadFailed"),
        meta: {
          itemId: id,
        },
      });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <LoadingText label={t("common.loading")} />;
  }

  if (!item) {
    return (
      <>
        <Button onClick={() => nav(-1)}>{t("common.back")}</Button>
        <div className="mt-6 text-sm t5">{t("logs.detail.notFound")}</div>
      </>
    );
  }

  const createdLabel = new Date(item.created_at).toLocaleString();
  const viewCount = (item as any).view_count ?? 0;

  return (
    <>
      <div className="mx-auto max-w-3xl px-6 py-8">
        {/* Top bar */}
        <div className="mb-6 flex items-center justify-between gap-3">
          <Button
            variant="soft"
            onClick={() => nav("/logs", { state: { refresh: true } })}
          >
            {t("common.list")}
          </Button>

          <LogMetaInline createdLabel={createdLabel} viewCount={viewCount} />
        </div>

        {/* Title + actions */}
        <SurfaceCard className="flex items-start justify-between gap-3">
          <h1 className="min-w-0 flex-1 truncate text-2xl font-semibold tracking-tight t2">
            {item.title || "(제목 없음)"}
          </h1>

          {isMine ? (
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="soft"
                onClick={() => nav(`/logs/${item.id}/edit`)}
              >
                {t("common.edit")}
              </Button>

              <Button
                type="button"
                variant="danger"
                onClick={removeItem}
                disabled={busy}
              >
                {t("common.delete")}
              </Button>
            </div>
          ) : null}
        </SurfaceCard>

        {/* Tags */}
        {Array.isArray(item.tags) && item.tags.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">{item.tags.map(chip)}</div>
        ) : null}

        {/* Content */}
        <SurfaceCard tone="soft" className="mt-5 p-5">
          <LogContentRenderer
            logId={item.id}
            content={item.content ?? ""}
            tableData={item.table_data ?? null}
            attachments={item.attachments ?? []}
            links={item.links ?? []}
            resolveMarkdownFile={dbFindBySourceFilename}
          />
        </SurfaceCard>

        {item ? (
          <SurfaceCard tone="soft" className="mt-5 p-5">
            <LogsSection
              currentLogId={item.id}
              userId={item.user_id}
              limit={5}
            />
          </SurfaceCard>
        ) : null}

        {/* Comments */}
        <section id="comments" className="mt-10 scroll-mt-8">
          {/* 댓글 제목 */}
          <div className="mb-4 flex items-center gap-2">
            <h2 className="text-base font-semibold t2">
              {t("common.comments.title")}
            </h2>

            <span className="rounded-full border border-[color:var(--border-soft)] px-2 py-0.5 text-xs t5">
              {comments.length}
            </span>
          </div>

          {/* 댓글 목록: 로그인하지 않아도 볼 수 있음 */}
          <SurfaceCard className="overflow-hidden">
            {comments.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm t5">{t("common.comments.empty")}</p>
              </div>
            ) : (
              <div className="divide-y divide-[color:var(--border-soft)]">
                {comments.map((c) => {
                  const mine = isAuthed && userId === c.user_id;
                  const nickname = c.author?.nickname?.trim() || "사용자";
                  const avatarUrl = c.author?.avatar_url || null;

                  return (
                    <article key={c.id} className="px-4 py-4 sm:px-5">
                      <div className="flex items-start gap-3">
                        {/* 작성자 아바타 */}
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[color:var(--border-soft)]">
                          {avatarUrl ? (
                            <img
                              src={avatarUrl}
                              alt={`${nickname} 프로필`}
                              className="h-full w-full object-cover"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          ) : (
                            <span className="text-sm font-semibold t5">
                              {nickname.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>

                        {/* 작성자 및 댓글 */}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold t2">
                                {nickname}
                              </span>

                              {mine && (
                                <span className="rounded-full border border-[color:var(--border-soft)] px-1.5 py-0.5 text-[10px] t5">
                                  나
                                </span>
                              )}

                              <time
                                dateTime={c.created_at}
                                className="text-xs t6"
                              >
                                {new Date(c.created_at).toLocaleString()}
                              </time>
                            </div>

                            {/* 본인 댓글만 삭제 가능 */}
                            {mine && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteComment(c.id)}
                                disabled={busy}
                              >
                                {t("common.delete")}
                              </Button>
                            )}
                          </div>

                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 t3">
                            {c.body}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </SurfaceCard>

          {/* 댓글 작성: 목록과 별도로 한 번만 표시 */}
          <div className="mt-4">
            {!isAuthed ? (
              <SurfaceCard tone="soft" className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium t3">
                      댓글을 작성하려면 로그인해 주세요.
                    </p>
                    <p className="mt-1 text-xs t6">
                      로그인하면 댓글을 작성하고 삭제할 수 있습니다.
                    </p>
                  </div>

                  <Button
                    type="button"
                    onClick={() => {
                      const next =
                        window.location.pathname +
                        window.location.search +
                        "#comments";

                      nav(`/auth?next=${encodeURIComponent(next)}`);
                    }}
                  >
                    로그인하기
                  </Button>
                </div>
              </SurfaceCard>
            ) : (
              <SurfaceCard tone="soft" className="p-4">
                <Textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  rows={3}
                  placeholder={t("common.comments.ph")}
                />

                <div className="mt-3 flex justify-end">
                  <Button
                    type="button"
                    onClick={submitComment}
                    disabled={busy || !commentText.trim()}
                  >
                    {busy
                      ? t("common.processing")
                      : t("common.comments.submit")}
                  </Button>
                </div>
              </SurfaceCard>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
