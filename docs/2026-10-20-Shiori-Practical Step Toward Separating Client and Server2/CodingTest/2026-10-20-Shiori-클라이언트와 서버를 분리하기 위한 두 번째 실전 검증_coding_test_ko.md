# 영구 삭제: 첨부파일 참조 검사 검증 — 코딩테스트

아래 학습 보충은 제안이며 당시 구현이나 실행한 테스트가 아니다.

모의 데이터만 사용한다. 실제 파일이나 API에 접근하지 않는다. false는 삭제 허가가 아니다.

## 01. 참조 응답 검증

예시를 만족하는 함수를 완성하고 잘못되거나 불명확한 입력은 보수적으로 처리한다.

```ts
function parseReference(value: unknown): boolean {
  // TODO
  throw new Error("TODO");
}
```

```ts
parseReference({referenced:false}) === false; // malformed input throws
```

<details><summary>정답 및 해설</summary>

```ts
function parseReference(value: unknown): boolean {
  if (typeof value !== "object" || value === null || !("referenced" in value) || typeof value.referenced !== "boolean") throw new Error("Invalid response");
  return value.referenced;
}
```

해당 검사에서 참조를 찾지 못했다는 뜻이지 삭제 안전성을 보장하지 않는다.

</details>

## 02. 삭제 없이 분류

예시를 만족하는 함수를 완성하고 잘못되거나 불명확한 입력은 보수적으로 처리한다.

```ts
function classify(ref: boolean | null) { /* TODO */ }
```

```ts
classify(false) === "REVIEW"; classify(null) === "BLOCK";
```

<details><summary>정답 및 해설</summary>

```ts
function classify(ref: boolean | null) {
  return ref === true ? "PRESERVE" : ref === false ? "REVIEW" : "BLOCK";
}
```

해당 검사에서 참조를 찾지 못했다는 뜻이지 삭제 안전성을 보장하지 않는다.

</details>

## 03. 테스트 데이터 공유 경로 검색

예시를 만족하는 함수를 완성하고 잘못되거나 불명확한 입력은 보수적으로 처리한다.

```ts
type Post = { id: string; paths: string[] };
function shared(posts: Post[], target: string, path: string): boolean { /* TODO */ return false; }
```

```ts
shared([{id:"a",paths:["x"]},{id:"b",paths:["x"]}],"a","x") === true;
```

<details><summary>정답 및 해설</summary>

```ts
type Post = { id: string; paths: string[] };
function shared(posts: Post[], target: string, path: string): boolean {
  return posts.some(p => p.id !== target && p.paths.includes(path));
}
```

공유 테스트 데이터로 참조 있음 분기가 파일을 보존하는지 확인해야 한다.

</details>

## 04. 완료 ID 대조

예시를 만족하는 함수를 완성하고 잘못되거나 불명확한 입력은 보수적으로 처리한다.

```ts
function complete(expected: string[], done: string[]): boolean { /* TODO */ return false; }
```

```ts
complete(["a","b"],["a","a"]) === false;
```

<details><summary>정답 및 해설</summary>

```ts
function complete(expected: string[], done: string[]): boolean {
  const e = new Set(expected), d = new Set(done);
  return e.size === expected.length && d.size === done.length && e.size === d.size && [...e].every(id => d.has(id));
}
```

모든 첨부의 신뢰할 수 있는 처리 결과와 최신 상태 확인이 필요하다. 당시에는 미검증이다.

</details>

## 05. 참조 검사 결과 집계

예시를 만족하는 함수를 완성하고 잘못되거나 불명확한 입력은 보수적으로 처리한다.

```ts
function summarize(values: (boolean|null)[]) { /* TODO */ }
```

```ts
summarize([false,false,false,false]); // {shared:0,unreferenced:4,errors:0}
```

<details><summary>정답 및 해설</summary>

```ts
function summarize(values: (boolean|null)[]) {
  return { shared: values.filter(v=>v===true).length, unreferenced: values.filter(v=>v===false).length, errors: values.filter(v=>v===null).length };
}
```

아니다. 참조 확인, 물리 삭제, 결과 보고는 별개다.

</details>
