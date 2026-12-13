CREATE OR REPLACE FUNCTION public.finalize_log_deletion(
  p_job_id uuid
)
RETURNS public.log_deletion_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$

DECLARE
  v_user_id uuid;
  v_log_id uuid;

  v_job public.log_deletion_jobs%ROWTYPE;
  v_log public.shiori_items%ROWTYPE;

  v_log_found boolean;

  v_total_count integer;
  v_completed_count integer;
  v_valid_count integer;

  v_deleted_id uuid;

BEGIN

  -- ========================================
  -- 1. 사용자 인증 확인
  -- ========================================

  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;


  -- ========================================
  -- 2. 삭제 작업 일반 조회
  -- 아직 잠금을 획득하지 않는다.
  -- ========================================

  SELECT *
  INTO v_job
  FROM public.log_deletion_jobs
  WHERE id = p_job_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'DELETION_JOB_NOT_FOUND';
  END IF;


  -- ========================================
  -- 3. 이미 완료된 작업 반환
  -- 멱등성 유지
  -- ========================================

  IF v_job.status = 'COMPLETED' THEN
    RETURN v_job;
  END IF;

  v_log_id := v_job.log_id;


  -- ========================================
  -- 4. 원본 게시글 먼저 잠금
  -- Prepare와 동일한 잠금 순서
  -- ========================================

  SELECT *
  INTO v_log
  FROM public.shiori_items
  WHERE id = v_log_id
    AND user_id = v_user_id
    AND is_deleted IS TRUE
  FOR UPDATE;

  -- 다음 SELECT가 FOUND를 변경하기 전에 저장
  v_log_found := FOUND;


  -- ========================================
  -- 5. 삭제 작업 잠금 및 최신 상태 조회
  -- ========================================

  SELECT *
  INTO v_job
  FROM public.log_deletion_jobs
  WHERE id = p_job_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'DELETION_JOB_NOT_FOUND';
  END IF;


  -- ========================================
  -- 6. 삭제 작업과 게시글 관계 재검증
  -- ========================================

  IF v_job.log_id IS DISTINCT FROM v_log_id THEN
    RAISE EXCEPTION 'DELETION_JOB_LOG_MISMATCH';
  END IF;


  -- ========================================
  -- 7. 동시 요청으로 완료되었는지 재확인
  -- ========================================

  IF v_job.status = 'COMPLETED' THEN
    RETURN v_job;
  END IF;


  -- ========================================
  -- 8. 첨부파일 처리 완료 상태 검사
  -- ========================================

  IF v_job.status IS DISTINCT FROM 'ATTACHMENTS_DONE' THEN
    RAISE EXCEPTION 'ATTACHMENTS_NOT_DONE';
  END IF;


  -- ========================================
  -- 9. 원본 게시글 존재 여부 검사
  -- ========================================

  IF NOT v_log_found THEN
    RAISE EXCEPTION 'TRASHED_LOG_NOT_FOUND';
  END IF;


  -- ========================================
  -- 10. 첨부파일 배열 유효성 검사
  -- ========================================

  IF jsonb_typeof(v_job.attachments)
       IS DISTINCT FROM 'array'
     OR jsonb_typeof(v_job.completed_attachments)
       IS DISTINCT FROM 'array'
  THEN
    RAISE EXCEPTION 'INVALID_ATTACHMENTS';
  END IF;


  -- ========================================
  -- 11. 첨부파일 개수 검증
  -- ========================================

  v_total_count :=
    jsonb_array_length(v_job.attachments);

  v_completed_count :=
    jsonb_array_length(v_job.completed_attachments);

  IF v_total_count <> v_completed_count THEN
    RAISE EXCEPTION 'ATTACHMENT_COUNT_MISMATCH';
  END IF;


  -- ========================================
  -- 12. 첨부파일 완료 기록 검증
  -- ========================================

  SELECT count(*)
  INTO v_valid_count
  FROM jsonb_array_elements(
    v_job.attachments
  ) AS a(item)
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


  -- ========================================
  -- 13. 원본 첨부파일 ID 중복 검사
  -- ========================================

  IF (
    SELECT count(DISTINCT a.item ->> 'id')
    FROM jsonb_array_elements(
      v_job.attachments
    ) AS a(item)
  ) <> v_total_count THEN
    RAISE EXCEPTION 'DUPLICATE_ATTACHMENT_ID';
  END IF;


  -- ========================================
  -- 14. 삭제 준비 당시 스냅샷 비교
  -- ========================================

  IF COALESCE(v_log.attachments, '[]'::jsonb)
     IS DISTINCT FROM v_job.attachments
  THEN
    RAISE EXCEPTION 'ATTACHMENTS_CHANGED';
  END IF;


  -- ========================================
  -- 15. 실제 게시글 영구 삭제
  -- ========================================

  DELETE FROM public.shiori_items
  WHERE id = v_log_id
    AND user_id = v_user_id
    AND is_deleted IS TRUE
  RETURNING id INTO v_deleted_id;

  IF v_deleted_id IS NULL THEN
    RAISE EXCEPTION 'LOG_DELETE_FAILED';
  END IF;


  -- ========================================
  -- 16. 삭제 작업 완료 기록
  -- ========================================

  UPDATE public.log_deletion_jobs
  SET
    status = 'COMPLETED',
    last_error = NULL,
    completed_at = now(),
    updated_at = now()
  WHERE id = p_job_id
    AND user_id = v_user_id
  RETURNING * INTO v_job;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'DELETION_JOB_UPDATE_FAILED';
  END IF;


  -- ========================================
  -- 17. 완료된 작업 반환
  -- ========================================

  RETURN v_job;

END;

$function$;