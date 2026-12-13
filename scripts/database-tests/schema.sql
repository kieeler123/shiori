
-- ========================================
-- SHIORI DATABASE TEST SCHEMA
-- PGlite 전용 테스트 환경
-- 운영 Supabase에서 실행하지 않는다.
-- ========================================

-- 1. Supabase 인증 스키마 모방

CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE auth.users (
    id uuid PRIMARY KEY
);

-- 2. 현재 인증 사용자 확인 함수
-- 실제 JWT 인증이 아닌 테스트용 구현

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
    SELECT NULLIF(
        current_setting(
            'request.jwt.claim.sub',
            true
        ),
        ''
    )::uuid;
$$;


-- 3. 게시글 테이블
-- Finalize RPC 검증에 필요한 최소 컬럼

CREATE TABLE public.shiori_items (
    id uuid PRIMARY KEY,

    user_id uuid NOT NULL
        REFERENCES auth.users(id),

    title text NOT NULL,

    content text NOT NULL DEFAULT '',

    is_deleted boolean NOT NULL DEFAULT false,

    attachments jsonb DEFAULT '[]'::jsonb,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now()
);


-- 4. 영구 삭제 작업 테이블

CREATE TABLE public.log_deletion_jobs (
    id uuid PRIMARY KEY,

    log_id uuid NOT NULL,

    user_id uuid NOT NULL
        REFERENCES auth.users(id),

    status text NOT NULL,

    attachments jsonb NOT NULL DEFAULT '[]'::jsonb,

    completed_attachments jsonb NOT NULL
        DEFAULT '[]'::jsonb,

    last_error text,

    completed_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT log_deletion_jobs_status_check
        CHECK (
            status IN (
                'PREPARING',
                'WAITING_ATTACHMENTS',
                'ATTACHMENTS_DONE',
                'FAILED',
                'COMPLETED'
            )
        )
);


-- 5. 미완료 삭제 작업 중복 방지

CREATE UNIQUE INDEX log_deletion_jobs_active_log_unique
ON public.log_deletion_jobs (log_id)
WHERE status <> 'COMPLETED';


-- 6. 조회용 인덱스

CREATE INDEX log_deletion_jobs_log_id_idx
ON public.log_deletion_jobs (log_id);

CREATE INDEX log_deletion_jobs_status_idx
ON public.log_deletion_jobs (status);

CREATE INDEX log_deletion_jobs_user_id_idx
ON public.log_deletion_jobs (user_id);
