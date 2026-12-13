
-- ========================================
-- SHIORI DATABASE TEST FIXTURES
-- 실제 사용자가 아닌 가상 데이터
-- ========================================

-- 1. 가상 사용자 두 명

INSERT INTO auth.users (id)
VALUES
    ('00000000-0000-4000-8000-000000000001'),
    ('00000000-0000-4000-8000-000000000002');


-- 2. 첨부파일 없는 휴지통 게시글

INSERT INTO public.shiori_items (
    id,
    user_id,
    title,
    content,
    is_deleted,
    attachments
)
VALUES (
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    'Test log without attachments',
    'Permanent deletion test',
    true,
    '[]'::jsonb
);


-- 3. 첨부파일 처리 완료 상태의 삭제 작업

INSERT INTO public.log_deletion_jobs (
    id,
    log_id,
    user_id,
    status,
    attachments,
    completed_attachments
)
VALUES (
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    'ATTACHMENTS_DONE',
    '[]'::jsonb,
    '[]'::jsonb
);
