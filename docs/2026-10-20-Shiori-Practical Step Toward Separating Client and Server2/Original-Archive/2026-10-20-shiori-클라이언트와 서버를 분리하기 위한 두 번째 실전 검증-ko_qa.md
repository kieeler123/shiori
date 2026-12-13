# Shiori 영구 삭제 개발 기록 — Q&A

### Q1. 개발 목표?
휴지통 게시글을 안전하게 영구 삭제하고 다른 게시글이 공유하는 로컬 첨부파일은 보존한다.

### Q2. 인증 및 조회?
Supabase Access Token을 브라우저 로그인 세션에서 가져와 PowerShell의 INVALID_TOKEN 오류를 해결했다.

### Q3. 검증 결과?
삭제 작업 상태 WAITING_ATTACHMENTS, 로컬 첨부파일 4개(마크다운 3개, PNG 1개), 참조 확인 API 4회 성공, 모두 referenced: false, 완료 0개, 오류 없음.

### Q4. 남은 과제?
공유 파일에 대한 referenced: true 검증, RLS 및 휴지통 게시글 조회 확인, TOCTOU 경쟁 상태 검토, 브라우저 파일 삭제·결과 보고·최종 삭제·오류 복구·통합 테스트.

### Q5. Was deletion completed?
실제 파일이나 게시글은 삭제하지 않았다.

## IDs

- Post ID: `0ef6ee09-9309-4ce8-bb8f-153141d5159b`
- Job ID: `c6632a29-af2a-45c9-a55c-78744ab1a2ce`
