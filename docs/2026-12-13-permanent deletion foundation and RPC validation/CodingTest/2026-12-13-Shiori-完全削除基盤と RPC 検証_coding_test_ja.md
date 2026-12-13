# コーディングテスト — 完全削除基盤と RPC 検証

2026-12-13

学習用演習（実プロジェクトコードではない）。正確な 404 判定と添付完了記録の検証関数を実装せよ。ヒント：AND、Set、filter、every。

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

ApiError に status と code を保持し、404 と DELETION_JOB_NOT_FOUND が一致する場合のみジョブなしと扱う。 元 ID と完了 ID の一致、重複、件数、DELETED/PRESERVED を検査する。物理ファイル削除の証明ではない。

</details>

期待値であり演習コードは未実行。
