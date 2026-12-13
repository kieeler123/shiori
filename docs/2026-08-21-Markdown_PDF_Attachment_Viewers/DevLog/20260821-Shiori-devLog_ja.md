# 2026-08-21 Shiori — 開発日誌

### 3. エッセイ形式

今日はShioriの添付ファイル機能を中心に、MarkdownとPDFをアプリ内部で閲覧する仕組みを整備した。当初の目的は比較的単純で、添付したMarkdownファイルをブラウザ環境に依存せず安定して読めるようにすることだった。しかし実際に実装を進めると、Markdownの表示だけでなく、ルーティング、添付ファイルデータ、Supabase Storage、画像パス、テーマ、詳細画面のレンダリング、さらにPDF Viewerまで複数の仕組みが関連していることが分かった。

最初の大きな変更は、Markdownをブラウザに直接開かせる方式から、Shiori専用の `MarkdownViewerPage` で表示する方式への移行だった。これにより、デスクトップとモバイルでMarkdownの表示方法が異なる問題を避けられるようになった。`react-markdown`、`remark-gfm`、`rehype-raw` を利用することでMarkdownと一部のHTML表現をアプリ内部で処理し、さらに既存のShioriテーマ変数を利用したCSSを適用することで、現在のテーマに合わせた文書表示も可能になった。

次に問題となったのがMarkdown内の画像だった。元のMarkdownには `../image.png` のようなローカル相対パスが含まれていたが、Webアプリからユーザーのローカルファイルを直接参照することはできない。そのため、Markdownと一緒に選択された画像をSupabase Storageへアップロードし、ログの添付ファイルとして管理する方式へ変更した。ViewerではMarkdown内の画像パスからファイル名を取得し、対応する `AttachmentItem` を検索してSigned URLへ変換することで画像を表示できるようにした。

詳細画面についても改善を行った。以前は本文が単純なテキストとして表示されていたため、見出しや太字などのMarkdown記法がそのまま文字列として見えていた。`LogContentRenderer` のテキスト部分にもMarkdownレンダリングを導入することで、詳細画面とMarkdown Viewerの表示方式を近づけることができた。また、MarkdownやPDFをどのViewerで開くかという判定を各コンポーネントに重複して書かないよう、`getAttachmentViewerPath()` に処理をまとめる方向へ整理した。

PDFについてもShiori内部で表示するため、`react-pdf` を利用した専用Viewerを整備した。PDFページ自体は画面幅に合わせて拡大できるようになったが、PDF内部の文章や画像の配置はファイル作成時に固定されているため、Markdownのようなレスポンシブな再配置はできないことも確認した。この点についてはPDFという形式の性質として受け入れ、既存PDFは原本レイアウトを維持して閲覧する用途にすることにした。

結果として、当初予定していたMarkdown閲覧機能より広い範囲を変更することになった。しかし、Markdown Viewer、画像解決、テーマ対応、PDF Viewer、添付ファイルのルーティングという今後必要になる基盤をまとめて整理できた。現時点では機能をさらに増やすより、一度ここまでを安定した区切りとして残すのがよい。今後必要になった段階で、PDFの拡大・縮小、ブラウザで開く機能、ダウンロード、画像Viewerなどを追加していけば、添付ファイル機能を段階的に発展させることができる。

> **ポイント**
> 今回の作業で重要だったのは、MarkdownとPDFを無理に同じ方式で処理するのではなく、ファイル形式ごとの特性を維持しながらShiori内部の共通UIと添付ファイル管理に統合したことである。

## Markdown / PDF 添付ファイルを開くとメイン画面へ戻る・画像が表示されない問題

### 問題

- Markdown添付ファイルを開くと `/api/attachments/view?...` に移動した後、Shioriのメイン画面 `/` に戻る問題が発生した。
- Markdown Viewerを作成した後も、Markdown内のローカル画像が壊れた画像として表示された。
- 詳細画面と編集画面で添付ファイルを開く処理が異なり、同じMarkdownやPDFでも動作が一致しなかった。
- PDFはShiori内部で開けるようになったが、PDFページの表示幅が小さく、Viewer内の余白が大きく見える問題も発生した。
- TypeScriptの明確なランタイムエラーではなく、ルーティング・Storage・レンダリング処理が組み合わさった動作上の問題だった。

> **ポイント**
> エラーメッセージが出ない問題では、画面に表示された結果だけを見るのではなく「どのURLへ移動したか」「どのデータを取得したか」「どのRendererを通ったか」を分けて確認する必要がある。

### 状況

- Shioriに `.md`, `.pdf`, `.png` などのファイルを添付し、アプリ内部で閲覧できる機能を実装していた。
- Markdownはデスクトップではブラウザである程度表示できたが、モバイルでは同じデザインが適用されなかった。
- Markdown内には次のようなローカル相対パスが含まれていた。

```html
<img src="../20260820_225156.png" alt="scene1" width="49%">
```

- 期待していた動作は、MarkdownとPDFをShiori内部の専用Viewerで開き、Markdown内の画像も同じログに添付された画像ファイルから取得して表示することだった。
- また、編集画面と詳細画面のどちらから開いても同じViewerを利用することを期待していた。

> **ポイント**
> ローカルMarkdownの `../image.png` とWebアプリ上の `../image.png` は同じ文字列でも意味が異なる。Web側では現在のURLを基準に相対パスとして解釈される。

### 調査

#### 確認① — Markdownを開いた時のURLを確認

```ts
window.open(
  `/api/attachments/view?url=${encodeURIComponent(item.publicUrl)}`,
  "_blank",
);
```

- Markdownを開くと一度 `/api/attachments/view?...` に移動した後、最終的に `/` に戻っていた。
- `App.tsx` には未定義ルートを `/` に戻す処理が存在していた。

```tsx
<Route path="*" element={<Navigate to="/" replace />} />
```

- Viteの開発環境では `/api/attachments/view` が期待したServerless APIとして処理されず、SPA側に渡っている可能性が高いと判断した。

> **ポイント**
> URLが一度目的のパスへ移動してから `/` に戻る場合、処理関数より先にRouterのfallback設定を確認すると原因を絞り込みやすい。

#### 確認② — Markdown内部の画像パスを確認

```html
<img src="../20260820_225156.png" alt="scene1">
```

- `ReactMarkdown` と `rehype-raw` によって `<img>` タグ自体はレンダリングされていた。
- しかし画像には壊れた画像アイコンと `alt` テキストだけが表示された。
- これはHTMLレンダリングの問題ではなく、`src` に指定された相対パスがWeb上で存在しないURLへ解決されていることを意味していた。

> **ポイント**
> 壊れた画像アイコンと `alt` テキストが表示される場合、HTMLタグ自体は正常に作られている可能性が高く、次に確認すべきは `src` のHTTPレスポンスである。

#### 確認③ — 添付ファイルの保存構造を確認

```ts
.insert({
  user_id: user.id,
  title: v.title,
  content: v.content,
  tags: v.tags,
  table_data: input.table_data ?? null,
  attachments: input.attachments ?? [],
  links: input.links ?? [],
})
```

- 添付ファイルは別の `attachments` テーブルではなく、ログRowの `attachments` JSON配列として保存されていた。
- そのためViewerでは `attachmentId` だけではなく、`logId` からログを取得して `attachments` 内を検索する必要があることが分かった。

```ts
const attachment =
  log.attachments?.find(
    (item) => item.id === attachmentId,
  ) ?? null;
```

> **ポイント**
> Viewer URLの設計はDB構造に合わせる必要がある。添付ファイルがログ内部のJSONとして保存される場合、`logId + attachmentId` の組み合わせが自然である。

#### 確認④ — 詳細画面と編集画面の処理差を確認

```ts
const isMarkdown = ...
const isPdf = ...
```

- `LogContentRenderer` と `AttachmentEditor` の両方でファイル形式の判定とViewerの開き方を個別に実装していた。
- そのため詳細画面では新Viewerへ移動する一方、編集画面では古い `/api/attachments/view` を利用する状態が残っていた。
- 同じ添付ファイルでも画面によって動作が異なる原因になっていた。

> **ポイント**
> ファイル形式判定やViewerルートの生成はUIコンポーネントごとに持たせず、共通関数へ集約した方が不整合を防ぎやすい。

### 原因

```text
問題1:
Markdownを /api/attachments/view で開く
↓
ローカルVite環境でAPIとして処理されない
↓
SPA Routerへ渡る
↓
未定義ルート
↓
* Route
↓
/
```

```text
問題2:
Markdown内
../image.png
↓
Webブラウザが現在URL基準で解決
↓
対象ファイルがWebルートに存在しない
↓
画像404 / broken image
```

```text
問題3:
AttachmentEditorとLogContentRendererが
それぞれ別のファイルOpen処理を持つ
↓
編集画面と詳細画面で挙動が異なる
```

- 主な原因は単一のコードミスではなく、APIルート、React Router、Storage上の添付ファイル、Markdownのローカルパス、複数のOpen処理が分散していたことだった。

> **ポイント**
> 複数の原因が重なったエラーでは、最初からすべてを修正しようとせず「ルーティング」「データ」「レンダリング」のように層を分けて確認すると理解しやすい。

### 修正

#### Markdown Viewerを追加

```tsx
<Route
  path="/logs/:logId/attachments/:attachmentId/markdown"
  element={<MarkdownViewerPage />}
/>
```

- Markdownをブラウザへ直接渡すのではなく、Shiori内部の専用Viewerで表示するように変更した。

#### PDF Viewerも同じルート構造へ統一

```tsx
<Route
  path="/logs/:logId/attachments/:attachmentId/pdf"
  element={<PdfViewerPage />}
/>
```

- PDFも `logId + attachmentId` を利用して対象ファイルを取得する方式へ変更した。

#### Viewerルート判定を共通化

```ts
export function getAttachmentViewerPath(
  item: AttachmentItem,
  logId?: string,
) {
  if (!logId) return null;

  const fileName = item.name.toLowerCase();

  const isMarkdown =
    fileName.endsWith(".md") ||
    fileName.endsWith(".markdown") ||
    item.mimeType.startsWith("text/markdown");

  const isPdf =
    fileName.endsWith(".pdf") ||
    item.mimeType === "application/pdf";

  if (isMarkdown) {
    return `/logs/${logId}/attachments/${item.id}/markdown`;
  }

  if (isPdf) {
    return `/logs/${logId}/attachments/${item.id}/pdf`;
  }

  return null;
}
```

- 詳細画面と編集画面で同じViewer判定を利用できるようにした。

#### Markdown画像を添付ファイルへ解決

```ts
const attachment =
  findAttachmentBySourcePath(
    sourcePath,
    log.attachments ?? [],
  );

const signedUrl =
  await createAttachmentUrl(attachment);

resolvedMarkdown =
  resolvedMarkdown
    .split(sourcePath)
    .join(signedUrl);
```

- Markdown内の `../image.png` からファイル名を取得し、同じログの添付画像を検索してSigned URLへ変換した。

#### PDF表示幅を改善

```ts
const availableWidth =
  el.clientWidth - PAGE_SIDE_GAP;

setPageWidth(
  Math.max(320, availableWidth),
);
```

- `ResizeObserver` でViewerの横幅を測定し、`react-pdf` のページ幅を画面サイズへ合わせるようにした。
- PDF内部のレイアウト自体は固定されているため、Viewerではページ全体の拡大・縮小のみを担当する方針にした。

> **ポイント**
> 修正後は「MarkdownはMarkdownViewer」「PDFはPdfViewer」「Viewerルート判定は共通関数」という責任分担が明確になった。

### 学んだこと

- ブラウザで扱う相対パスとローカルファイルシステムの相対パスは同じではない。
- React RouterのfallbackはAPIルートの失敗をメイン画面への遷移として見せる場合がある。
- エラーメッセージがない場合でもURL、Network、DBデータ、Rendererを順番に確認すると原因を特定できる。
- 添付ファイルの表示方法は画面ごとに実装せず、Viewerルート判定を共通化した方が安全である。
- MarkdownはHTML/CSSとして再配置できるが、既存PDF内部のレイアウトはViewerから変更できない。
- Viewerの役割とファイルの内容を生成する処理の役割は分けて考える必要がある。

> **ポイント**
> 今回のデバッグでは「そのコードが正しいか」だけでなく、「そのコードまで本当に処理が到達しているか」を確認することが特に重要だった。

### 一行まとめ

- Markdown/PDF添付を開くとルーティング・画像パス・Viewer処理が不一致だった → 専用Viewerと添付ファイル解決処理が分散していた → `logId + attachmentId` ベースのViewerと共通ルート判定へ統一して解決した。

---

## `Updated row not found in view`：正常な長文が一覧から消える問題

### 問題

- 日本語の文章分析を Markdown で保存・更新すると、データ自体は `shiori_items` に存在するのにメイン画面へ表示されないことがあった。
- 更新時には `Updated row not found in view` というエラーメッセージが発生した。
- 当初は、5文以上の分析や長い Markdown に対する最大文字数制限が原因だと考えていた。

### 状況

- 複数の日本語文をまとめて分析した長い Markdown を Shiori に保存していた時に発生した。
- 短い内容を先に保存すると成功することがあり、その後、編集画面で長い本文へ書き換える運用をしていた。
- 期待していた動作は、十分な文脈を含む長文でも保存され、メイン一覧と詳細画面の両方に正常に表示されることだった。

### 調査

#### 確認①：DB View の文字数条件

```sql
and char_length(trim(title)) >= 2
and char_length(trim(content)) >= 30
```

- `shiori_items_v` にはタイトル2文字以上、本文30文字以上という最小文字数条件はあったが、最大文字数条件は存在しなかった。
- そのため、5文以上や数千文字という「長さ」そのものが View から除外される原因ではないと判断した。

#### 確認②：更新後の再取得処理

```ts
const row = await dbGet(id);

if (!row) throw new Error("Updated row not found in view");
```

- `dbUpdate()` は `shiori_items` の更新後、`dbGet()` で `shiori_items_v` を再取得していた。
- つまり UPDATE 自体が成功していても、View の条件に合わなければ `row` が `null` となり、このエラーが発生する構造だった。

#### 確認③：View の `test / 테스트` フィルター

```sql
and title !~~* '%test%'::text
and content !~~* '%test%'::text
and title !~~* '%테스트%'::text
and content !~~* '%테스트%'::text
```

- テスト用のゴミデータを隠す目的で、タイトルまたは本文に `test` / `테스트` が含まれる記事を View から除外していた。
- しかし文章分析では「テスト」「test」が通常の語彙として登場するため、正常な本文まで View から消えていた。
- この条件を削除すると、対象データは `shiori_items_v` に表示されるようになった。

#### 確認④：フロントエンドの一覧フィルター

```ts
if (tags.some((tag) => tag.toLowerCase() === "test")) return true;

if (titleLower.includes("test")) return true;
if (contentLower.includes("test")) return true;
if (title.includes("테스트")) return true;
if (content.includes("테스트")) return true;
```

- DB View を修正した後もメイン画面に表示されなかったため、`shouldHideFromList()` を確認した。
- フロントエンドにも同じ `test / 테스트` 文字列フィルターが残っており、DB と View に存在する正常な記事を一覧表示直前に再び除外していた。
- これが「DB にはあるのにメイン画面にはない」状態の直接原因だった。

### 原因

```ts
if (contentLower.includes("test")) return true;
if (content.includes("테스트")) return true;
```

- 原因は最大文字数制限ではなく、本文中の特定文字列を使ってテストデータかどうかを推測していたことだった。
- 長文ほど `test` や `테스트` のような一般語が含まれる可能性が高くなるため、体感上は「長い文章ほど失敗する」ように見えていた。
- さらに同じポリシーが DB View とフロントエンドの両方に重複していたため、片方だけ直しても問題が残った。

### 修正

```ts
export function shouldHideFromList(log: {
  title?: string;
  content?: string;
  tags?: string[];
}) {
  const title = (log.title ?? "").trim();
  const content = (log.content ?? "").trim();
  const tags = log.tags ?? [];

  if (title.length < 2) return true;
  if (content.length < 30) return true;

  // 明示的に test タグが付いた記事だけを隠す
  if (tags.some((tag) => tag.toLowerCase() === "test")) return true;

  // 同じ文字が20回以上連続する、明らかに壊れたデータだけを隠す
  const brokenRepeated = /(.)\1{19,}/;
  if (brokenRepeated.test(title) || brokenRepeated.test(content)) return true;

  return false;
}
```

- DB View から本文・タイトルの `test / 테스트` 部分一致条件を削除した。
- フロントエンドの `shouldHideFromList()` からも `includes("test")` と `includes("테스트")` を削除した。
- テスト用記事は本文の内容ではなく、明示的な `test` タグで判定する方針に変更した。
- 長文に対する最大文字数制限は追加せず、文脈を必要とする文章分析をそのまま扱えるようにした。

### 学んだこと

- DB にデータが存在することと、View やフロントエンドの一覧に表示されることは別問題なので、保存 → View → Repository → Filter → UI の順に追跡する必要がある。
- テストデータを本文の単語で推測すると正常な文章を誤検出する。`test` タグや `is_test` のような明示的なメタデータで管理する方が安全である。
- 同じフィルタールールを DB とフロントエンドに重複させると、一方だけ修正して問題が残るため、各層の責務を明確にする必要がある。

### 一行まとめ

- 長文が一覧から消える → 最大文字数ではなく `test / 테스트` の部分一致フィルターが正常な本文を除外 → DB View とフロントの文字列フィルターを削除し、明示的な `test` タグで管理

---

## TypeScript TS5103: Invalid value for `--ignoreDeprecations`

### 問題

- Vercel でプロジェクトをビルドした際、TypeScript の設定ファイルに関するエラーが発生した。
- `tsconfig.app.json` と `tsconfig.node.json` の `ignoreDeprecations` 設定で `TS5103` エラーが表示された。

```text
tsconfig.app.json(7,27): error TS5103: Invalid value for '--ignoreDeprecations'.
tsconfig.node.json(13,27): error TS5103: Invalid value for '--ignoreDeprecations'.
Error: Command "npm run build" exited with 1
```

### 状況

- Vite + React + TypeScript プロジェクトを GitHub に push し、Vercel でデプロイしていた。
- ローカルでは設定ファイルを修正していたが、Vercel のビルド環境では TypeScript 設定エラーが発生した。
- 期待していた動作は `npm run build` が正常終了し、Vercel のデプロイが成功することだった。

### 調査

#### 確認①

`tsconfig.app.json` と `tsconfig.node.json` の TypeScript 設定を確認した。

```json
{
  "compilerOptions": {
    "ignoreDeprecations": "6.0"
  }
}
```

- `ignoreDeprecations` に `"6.0"` が設定されていることを確認した。
- 現在使用している TypeScript のバージョンや設定との互換性によって、この値が無効になる可能性があると判断した。

#### 確認②

不要になった `tsconfig.app.json` と `tsconfig.node.json` を削除し、ローカルで再度ビルドを実行した。

```bash
npm run build
```

- ファイル削除直後は VS Code 上に赤いエラー表示が残っていた。
- しかし `npm run build` を実行するとビルドが正常終了し、エラー表示も消えた。
- TypeScript Server やエディタ側に以前の設定情報が一時的に残っていた可能性がある。

### 原因

```json
"ignoreDeprecations": "6.0"
```

- `ignoreDeprecations` は TypeScript の deprecated 設定に関する警告を一時的に抑制するための設定である。
- TypeScript のバージョンと指定値が一致しない場合、`TS5103` が発生する可能性がある。
- また、ローカルで変更した内容と GitHub に実際に push された内容が一致していない場合、Vercel が以前の設定を使ってビルドするように見えることがある。

### 修正

不要になった TypeScript 設定ファイルを削除し、プロジェクトを再ビルドした。

```bash
npm run build
```

必要に応じて、今後 `TS5103` が再発した場合は以下の設定を削除する。

```json
"ignoreDeprecations": "6.0"
```

- 現時点ではビルドが正常に通るため、設定を無理に変更しない。
- TypeScript のバージョン変更後に同じエラーが発生した場合は `ignoreDeprecations` を最初に確認する。
- Vercel のエラー発生時には GitHub に最新の commit が push されているかも確認する。

### 学んだこと

- `ignoreDeprecations` は恒久的な解決策ではなく、deprecated 設定の移行期間で使用する一時的な設定として考える必要がある。
- VS Code のエラー表示と実際の `npm run build` の結果が一致しない場合があるため、最終的には実際のビルド結果を確認する。
- Vercel のビルドエラーでは、ローカル環境だけでなく GitHub に push された実際のコードと設定を確認することが重要である。

### 一行まとめ

- TypeScript の `ignoreDeprecations` 設定で TS5103 発生 → TypeScript 設定と GitHub の反映状態を確認 → 不要な設定ファイルを整理して再ビルドし解決
