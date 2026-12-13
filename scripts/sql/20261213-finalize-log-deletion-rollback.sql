CREATE OR REPLACE FUNCTION public.finalize_log_deletion(p_job_id uuid)
 RETURNS public.log_deletion_jobs
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_job public.log_deletion_jobs%ROWTYPE;
  v_log public.shiori_items%ROWTYPE;
  v_total_count integer;
  v_completed_count integer;
  v_valid_count integer;
  v_deleted_id uuid;
BEGIN
  -- 1. 인증 확인
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  -- 2. 본인 삭제 작업 잠금
  SELECT *
  INTO v_job
  FROM public.log_deletion_jobs
  WHERE id = p_job_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'DELETION_JOB_NOT_FOUND';
  END IF;

  -- 3. 이미 완료된 작업은 그대로 반환 (멱등성)
  IF v_job.status = 'COMPLETED' THEN
    RETURN v_job;
  END IF;

  -- 4. 첨부파일 처리 완료 상태만 허용
  IF v_job.status <> 'ATTACHMENTS_DONE' THEN
    RAISE EXCEPTION 'ATTACHMENTS_NOT_DONE';
  END IF;

  -- 5. 첨부파일 목록 유효성 검사
  IF jsonb_typeof(v_job.attachments) <> 'array'
     OR jsonb_typeof(v_job.completed_attachments) <> 'array'
  THEN
    RAISE EXCEPTION 'INVALID_ATTACHMENTS';
  END IF;

  v_total_count :=
    jsonb_array_length(v_job.attachments);

  v_completed_count :=
    jsonb_array_length(v_job.completed_attachments);

  IF v_total_count <> v_completed_count THEN
    RAISE EXCEPTION 'ATTACHMENT_COUNT_MISMATCH';
  END IF;

  -- 6. 모든 원본 첨부파일이 정확히 한 번 처리되었는지 확인
  SELECT count(*)
  INTO v_valid_count
  FROM jsonb_array_elements(v_job.attachments) AS a(item)
  WHERE jsonb_typeof(a.item) = 'object'
    AND NULLIF(a.item ->> 'id', '') IS NOT NULL
    AND (
      SELECT count(*)
      FROM jsonb_array_elements(
        v_job.completed_attachments
      ) AS c(item)
      WHERE c.item ->> 'attachment_id' =
            a.item ->> 'id'
        AND c.item ->> 'result'
            IN ('DELETED', 'PRESERVED')
    ) = 1;

  IF v_valid_count <> v_total_count THEN
    RAISE EXCEPTION 'ATTACHMENT_RESULTS_INVALID';
  END IF;

  -- 7. 원본 첨부파일 ID 중복 방지
  IF (
    SELECT count(DISTINCT a.item ->> 'id')
    FROM jsonb_array_elements(v_job.attachments) AS a(item)
  ) <> v_total_count THEN
    RAISE EXCEPTION 'DUPLICATE_ATTACHMENT_ID';
  END IF;

  -- 8. 원본 게시글 잠금 및 소유권 확인
  SELECT *
  INTO v_log
  FROM public.shiori_items
  WHERE id = v_job.log_id
    AND user_id = v_user_id
    AND is_deleted IS TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'TRASHED_LOG_NOT_FOUND';
  END IF;

  -- 9. 삭제 준비 당시 첨부파일과 현재 값 비교
  IF COALESCE(v_log.attachments, '[]'::jsonb)
     IS DISTINCT FROM v_job.attachments
  THEN
    RAISE EXCEPTION 'ATTACHMENTS_CHANGED';
  END IF;

  -- 10. 실제 게시글 영구 삭제
  DELETE FROM public.shiori_items
  WHERE id = v_job.log_id
    AND user_id = v_user_id
    AND is_deleted IS TRUE
  RETURNING id INTO v_deleted_id;

  IF v_deleted_id IS NULL THEN
    RAISE EXCEPTION 'LOG_DELETE_FAILED';
  END IF;

  -- 11. 삭제 작업 완료 기록
  UPDATE public.log_deletion_jobs
  SET
    status = 'COMPLETED',
    last_error = NULL,
    completed_at = now(),
    updated_at = now()
  WHERE id = p_job_id
    AND user_id = v_user_id
  RETURNING * INTO v_job;

  RETURN v_job;
END;
$function$;
