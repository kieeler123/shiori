# 完全削除：参照確認の検証 — コーディングテスト

以下の学習補足は提案であり、当日の実装や実行済みテストではない。

モックデータのみ使用する。実ファイルや API にアクセスしない。false は削除許可ではない。

## 01. 参照応答の検証

例を満たす関数を完成させ、不正・不明な入力は保守的に扱う。

```ts
function parseReference(value: unknown): boolean {
  // TODO
  throw new Error("TODO");
}
```

```ts
parseReference({referenced:false}) === false; // malformed input throws
```

<details><summary>解答</summary>

```ts
function parseReference(value: unknown): boolean {
  if (typeof value !== "object" || value === null || !("referenced" in value) || typeof value.referenced !== "boolean") throw new Error("Invalid response");
  return value.referenced;
}
```

その検査で参照が見つからなかっただけで、安全な削除を保証しない。

</details>

## 02. 削除せずに分類

例を満たす関数を完成させ、不正・不明な入力は保守的に扱う。

```ts
function classify(ref: boolean | null) { /* TODO */ }
```

```ts
classify(false) === "REVIEW"; classify(null) === "BLOCK";
```

<details><summary>解答</summary>

```ts
function classify(ref: boolean | null) {
  return ref === true ? "PRESERVE" : ref === false ? "REVIEW" : "BLOCK";
}
```

その検査で参照が見つからなかっただけで、安全な削除を保証しない。

</details>

## 03. テストデータの共有パス検索

例を満たす関数を完成させ、不正・不明な入力は保守的に扱う。

```ts
type Post = { id: string; paths: string[] };
function shared(posts: Post[], target: string, path: string): boolean { /* TODO */ return false; }
```

```ts
shared([{id:"a",paths:["x"]},{id:"b",paths:["x"]}],"a","x") === true;
```

<details><summary>解答</summary>

```ts
type Post = { id: string; paths: string[] };
function shared(posts: Post[], target: string, path: string): boolean {
  return posts.some(p => p.id !== target && p.paths.includes(path));
}
```

共有テストデータで参照ありの分岐がファイルを保護することを確認する。

</details>

## 04. 完了 ID の照合

例を満たす関数を完成させ、不正・不明な入力は保守的に扱う。

```ts
function complete(expected: string[], done: string[]): boolean { /* TODO */ return false; }
```

```ts
complete(["a","b"],["a","a"]) === false;
```

<details><summary>解答</summary>

```ts
function complete(expected: string[], done: string[]): boolean {
  const e = new Set(expected), d = new Set(done);
  return e.size === expected.length && d.size === done.length && e.size === d.size && [...e].every(id => d.has(id));
}
```

全添付の信頼できる処理結果と最新状態の確認が必要。当日は未検証。

</details>

## 05. 参照確認結果の集計

例を満たす関数を完成させ、不正・不明な入力は保守的に扱う。

```ts
function summarize(values: (boolean|null)[]) { /* TODO */ }
```

```ts
summarize([false,false,false,false]); // {shared:0,unreferenced:4,errors:0}
```

<details><summary>解答</summary>

```ts
function summarize(values: (boolean|null)[]) {
  return { shared: values.filter(v=>v===true).length, unreferenced: values.filter(v=>v===false).length, errors: values.filter(v=>v===null).length };
}
```

いいえ。参照確認、物理削除、結果報告は別の操作である。

</details>
