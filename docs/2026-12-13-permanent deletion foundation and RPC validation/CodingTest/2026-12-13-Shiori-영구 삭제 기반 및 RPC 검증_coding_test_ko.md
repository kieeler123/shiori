# 코딩 테스트 — 영구 삭제 기반 및 RPC 검증

2026-12-13

학습용 실습 (실제 프로젝트 코드 아님). 정확한 404 판별과 첨부파일 완료 기록 검증 함수를 작성하라. 힌트: AND 조건, Set, filter, every.

```ts
function isMissingJob(status: number, code: unknown): boolean {
  // TODO
  return false;
}
function canFinalize(ids: string[], done: {id: string; result: string}[]): boolean {
  // TODO
  return false;
}
```

| Input | Expected |
|---|---|
| 404, DELETION_JOB_NOT_FOUND | true |
| 404, LOG_NOT_FOUND | false |
| 500, DELETION_JOB_NOT_FOUND | false |
| [], [] | true |
| [a], [{id:a,result:DELETED}] | true |
| [a,a], two records | false |
| [a], [{id:a,result:FAILED}] | false |
| [a], [] | false |

<details><summary>Solution / 解答 / 정답</summary>

```ts
function isMissingJob(status: number, code: unknown): boolean {
  return status === 404 && code === "DELETION_JOB_NOT_FOUND";
}
function canFinalize(ids: string[], done: {id: string; result: string}[]): boolean {
  return new Set(ids).size === ids.length && ids.every(id => id.length > 0)
    && done.length === ids.length
    && ids.every(id => done.filter(d => d.id === id &&
      ["DELETED", "PRESERVED"].includes(d.result)).length === 1);
}
```

ApiError에 status와 code를 보존하고 404와 DELETION_JOB_NOT_FOUND가 동시에 일치할 때만 작업 없음으로 처리한다. 원본 ID와 완료 ID의 일치, 중복, 개수, DELETED/PRESERVED를 검사한다. 물리 파일 삭제 증명은 아니다.

</details>

예상 결과이며 이 연습 코드는 실행하지 않았다.
