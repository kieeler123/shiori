# Shiori 영구 삭제 개발 기록 — Q&A

### Q1. 개발 목표?

<details><summary>정답</summary>

휴지통 게시글을 안전하게 영구 삭제하고 다른 게시글이 공유하는 로컬 첨부파일은 보존한다.

</details>

### Q2. 인증 및 조회?

<details><summary>정답</summary>

Supabase Access Token을 브라우저 로그인 세션에서 가져와 PowerShell의 INVALID_TOKEN 오류를 해결했다.

</details>

### Q3. 검증 결과?

<details><summary>정답</summary>

삭제 작업 상태 WAITING_ATTACHMENTS, 로컬 첨부파일 4개(마크다운 3개, PNG 1개), 참조 확인 API 4회 성공, 모두 referenced: false, 완료 0개, 오류 없음.

</details>

### Q4. 남은 과제?

<details><summary>정답</summary>

공유 파일에 대한 referenced: true 검증, RLS 및 휴지통 게시글 조회 확인, TOCTOU 경쟁 상태 검토, 브라우저 파일 삭제·결과 보고·최종 삭제·오류 복구·통합 테스트.

</details>

### Q5. 삭제가 완료됐는가?

<details><summary>정답</summary>

실제 파일이나 게시글은 삭제하지 않았다.

</details>

## IDs

- Post ID: `0ef6ee09-9309-4ce8-bb8f-153141d5159b`
- Job ID: `c6632a29-af2a-45c9-a55c-78744ab1a2ce`

## 추가 학습 문제

아래 학습 보충은 제안이며 당시 구현이나 실행한 테스트가 아니다.

### Q06. false의 의미는?

<details><summary>정답 및 해설</summary>

해당 검사에서 참조를 찾지 못했다는 뜻이지 삭제 안전성을 보장하지 않는다.

</details>

### Q07. true 검증이 필요한 이유는?

<details><summary>정답 및 해설</summary>

공유 테스트 데이터로 참조 있음 분기가 파일을 보존하는지 확인해야 한다.

</details>

### Q08. RLS란?

<details><summary>정답 및 해설</summary>

행 수준 보안이다. 참조 행이 보이지 않으면 거짓 음성이 발생할 수 있다.

</details>

### Q09. 휴지통 글도 검사하는 이유는?

<details><summary>정답 및 해설</summary>

복구될 수 있으며 첨부파일이 여전히 필요하기 때문이다.

</details>

### Q10. TOCTOU란?

<details><summary>정답 및 해설</summary>

검사와 삭제 사이에 새 참조가 생기는 경쟁 상태다. 예약이나 잠금의 협조 설계가 필요하다.

</details>

### Q11. 사용자 Access Token을 쓰는 이유는?

<details><summary>정답 및 해설</summary>

인증된 사용자를 나타낸다. 토큰을 공개하거나 서비스 역할 비밀키로 대체하지 않는다.

</details>

### Q12. HTTP 성공은 파일 삭제의 증거인가?

<details><summary>정답 및 해설</summary>

아니다. 참조 확인, 물리 삭제, 결과 보고는 별개다.

</details>

### Q13. 브라우저 권한이 거부되면?

<details><summary>정답 및 해설</summary>

미완료 상태를 유지하고 오류를 알린다. 삭제 성공으로 보고하지 않는다.

</details>

### Q14. 재시도를 멱등하게 만드는 이유는?

<details><summary>정답 및 해설</summary>

반복 요청으로 완료 기록이 중복되거나 다른 파일이 손상되지 않도록 하기 위해서다.

</details>

### Q15. 최종 삭제 허용 조건은?

<details><summary>정답 및 해설</summary>

모든 첨부의 신뢰할 수 있는 처리 결과와 최신 상태 확인이 필요하다. 당시에는 미검증이다.

</details>
