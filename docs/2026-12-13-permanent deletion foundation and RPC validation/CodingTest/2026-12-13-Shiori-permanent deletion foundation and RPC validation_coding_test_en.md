# Coding test — permanent deletion foundation and RPC validation

2026-12-13

Practice only, not project source. Implement exact 404 classification and attachment completion validation. Hints: AND, Set, filter, every.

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

Preserve status and code in ApiError; treat only 404 plus DELETION_JOB_NOT_FOUND as an absent job. Validate original/completed IDs, duplicates, counts and DELETED/PRESERVED. This does not prove physical deletion.

</details>

Expected results only; exercise code was not executed.
