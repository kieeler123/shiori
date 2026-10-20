# Shiori 영구 삭제 기능 — 다음 개발 세션 인수인계

> 기록 기준: 2026-10-21  
> 프로젝트: `H:\shiori`  
> 기술 스택: React / Vite / TypeScript, Fastify, Supabase

## 1. 개발 목표

휴지통 게시글을 안전하게 영구 삭제하되, 다른 게시글이 참조하는 브라우저 로컬 첨부파일은 보존한다. 파일 처리와 게시글 최종 삭제를 분리하고, 실패·재시도 상황을 관리한다.

## 2. 현재까지 확인된 결과

| 항목 | 확인 결과 |
| --- | --- |
| Supabase 사용자 Access Token 인증 | 성공 |
| `GET /api/logs/:id/permanent/status` | 성공 |
| 삭제 작업 상태 | `WAITING_ATTACHMENTS` |
| 로컬 첨부파일 | 4개 (Markdown 3개, PNG 1개) |
| `POST /api/logs/:id/attachments/reference-check` | 4건 모두 성공 |
| 참조 확인 결과 | 4건 모두 `referenced: false` |
| 처리 완료 첨부파일 | 0개 |
| 마지막 오류 | `null` |
| 실제 파일 삭제 / 최종 삭제 | 실행하지 않음 |

**해석:** 조회 가능한 다른 게시글에서 같은 로컬 파일 경로를 발견하지 못했다는 뜻이다. 공유 파일이 실제 존재할 때 보존되는지는 **미검증**이다.

### 테스트 대상 식별자

```text
logId: 0ef6ee09-9309-4ce8-bb8f-153141d5159b
jobId: c6632a29-af2a-45c9-a55c-78744ab1a2ce
status: WAITING_ATTACHMENTS (마지막 조회 당시)
```

첨부파일:

| attachmentId | path |
| --- | --- |
| `9c539df7-f82d-4e38-9da4-524bdee1e878` | `attachments/2026/10/07/9c539df7-f82d-4e38-9da4-524bdee1e878.md` |
| `5efa4c65-ad11-4f05-8b44-db11b1381f46` | `attachments/2026/10/07/5efa4c65-ad11-4f05-8b44-db11b1381f46.md` |
| `72481fa7-837c-4a7d-94f1-0c8ab0d04140` | `attachments/2026/10/07/72481fa7-837c-4a7d-94f1-0c8ab0d04140.md` |
| `cf60d069-cee1-4902-8890-a9c6ccafff45` | `attachments/2026/10/07/cf60d069-cee1-4902-8890-a9c6ccafff45.png` |

## 3. 관련 백엔드 코드

`apps/api/src/modules/shiori/`의 다음 파일을 중심으로 작업했다.

- `routes.ts`: API 라우팅과 `requireAuth` 적용
- `controller.ts`: 요청 검증 및 응답 처리
- `service.ts`: 삭제 작업 소유권·상태·첨부파일 스냅샷 검증
- `repository.ts`: Supabase RPC 및 다른 게시글의 로컬 파일 경로 참조 조회

관련 엔드포인트:

```text
POST /api/logs/:id/permanent/prepare
GET  /api/logs/:id/permanent/status
POST /api/logs/:id/attachments/reference-check
POST /api/log-deletion-jobs/:jobId/attachments/result
POST /api/log-deletion-jobs/:jobId/finalize
```

기존 직접 영구 삭제 엔드포인트는 비활성화(410)하도록 구성했다.

**주의:** 전체 TypeScript 빌드 성공 여부와 프런트엔드 완전 연동 여부는 최근 결과로 확인되지 않았다.

## 4. 다음 세션 최우선 과제

### A. 공유 파일 보존 검증

- [ ] 실제 사용자 파일과 분리된 테스트 게시글 2개 생성
- [ ] 두 게시글이 같은 `local` 파일 경로를 참조하도록 테스트 데이터 준비
- [ ] 한 게시글만 휴지통/삭제 작업 대상으로 설정
- [ ] 참조 확인 API가 `referenced: true`를 반환하는지 검증
- [ ] 다른 게시글이 휴지통에 있는 경우에도 참조를 찾는지 검증
- [ ] **파일을 삭제하지 않고** 결과 기록

### B. RLS 및 조회 누락 검증

- [ ] `shiori_items` RLS 정책 확인
- [ ] Repository의 인증된 사용자 조회가 활성·휴지통 게시글을 모두 포함하는지 확인
- [ ] 숨겨진 게시글 때문에 `false`가 반환되는 위험 제거
- [ ] 소유자 분리, 경로 비교, 저장 유형 조건 확인

### C. 후속 통합 검증

- [ ] 참조 확인과 파일 삭제 사이의 TOCTOU 경쟁 상태 대응 설계
- [ ] 브라우저 File System Access API의 권한 거부·파일 없음 처리
- [ ] `DELETED` / `PRESERVED` 결과 보고 검증
- [ ] 최종 삭제 및 중복 호출/재시도 검증
- [ ] 프런트엔드 통합 및 TypeScript 빌드 테스트

## 5. PowerShell 재개 명령어

먼저 Shiori 백엔드가 실행 중인지 확인한다. `$baseUrl`의 포트는 **실제 서버 설정에 맞게** 입력한다.

```powershell
cd H:\shiori
$baseUrl = "http://localhost:3000/api"  # 예시: 실제 포트 확인
$logId = "0ef6ee09-9309-4ce8-bb8f-153141d5159b"
$accessToken = (Read-Host "Supabase user access_token").Trim()
$headers = @{
  Authorization = "Bearer $accessToken"
  "Content-Type" = "application/json"
}

# 읽기 전용: 현재 작업 상태 재확인
$status = Invoke-RestMethod -Method Get `
  -Uri "$baseUrl/logs/$logId/permanent/status" `
  -Headers $headers
$status | ConvertTo-Json -Depth 10
```

**토큰 주의:** `access_token`만 사용한다. `anon key`, `service_role key`, `refresh_token`은 사용하지 않으며 토큰 문자열을 채팅·Git·로그에 공유하지 않는다.

첨부파일 참조 확인(실제 파일 삭제 없음):

```powershell
foreach ($attachment in $status.attachments) {
  $body = @{
    attachmentId = $attachment.id
    path = $attachment.path
  } | ConvertTo-Json

  try {
    $result = Invoke-RestMethod -Method Post `
      -Uri "$baseUrl/logs/$logId/attachments/reference-check" `
      -Headers $headers -Body $body

    [PSCustomObject]@{
      File = $attachment.name
      Referenced = $result.referenced
      Result = "SUCCESS"
    }
  } catch {
    [PSCustomObject]@{
      File = $attachment.name
      Referenced = $null
      Result = "ERROR: $($_.Exception.Message)"
    }
  }
}
```

## 6. 금지·주의 사항

- 검증이 끝나기 전 실제 로컬 파일 삭제 금지
- 실제 사용자 파일로 공유 테스트 금지
- 검증 전 `attachments/result` 및 `finalize` 호출 보류
- `referenced: false`를 파일 삭제의 충분조건으로 간주하지 말 것
- 참조 검사 후 새 참조가 생성되는 경쟁 상태(TOCTOU) 검토 필요
- 이전 `WAITING_ATTACHMENTS` 상태를 현재 상태로 가정하지 말고 재조회할 것

## 7. 다음 대화 시작 문구

> Shiori 영구 삭제 기능 개발을 이어가겠습니다. Supabase 인증과 삭제 작업 상태 조회가 성공했고, 로컬 첨부파일 4개의 reference-check가 모두 성공하여 `referenced: false`를 반환했습니다. 실제 삭제는 아직 하지 않았습니다. 다음은 **별도 테스트 게시글 2개가 동일한 로컬 파일을 참조할 때 `referenced: true`가 나오는지** 검증하려고 합니다. 실제 파일 삭제 없이, 한 단계씩 PowerShell 명령어와 검증 기준을 안내해 주세요.

---

**팁:** 이 문서를 프로젝트의 `docs/` 폴더에 저장하면 다음 세션의 작업 인수인계와 테스트 기록으로 활용하기 좋습니다.
