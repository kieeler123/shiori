# Shiori 開発記録

- 開発日：2026-07-26
- プロジェクト：Shiori（シオリ）
- テーマ：Markdown インポート・内部リンク・添付ファイル間の移動
- 分類：React / TypeScript / Supabase / Markdown / Routing

---

## 1. リスト形式

### 目的

- Markdown ファイルをシオリへ取り込み、本文・表・リンク・画像を正しく表示できるようにする。
- 同一ログに添付された複数の Markdown ファイル間で、相対リンクによる移動を可能にする。
- Markdown を本文として取り込んだ場合と、添付 Markdown として閲覧する場合の両方に対応する。
- Markdown の元の文書構造とリンク関係を維持する。
- 詳細ページと Markdown Viewer の責任を明確に分離する。

### 今日行った作業

- `MarkdownImportButton` の Markdown インポート処理を確認した。
- Markdown ファイルと関連画像を同時に選択し、`importMarkdownAssets` で画像をアップロードする流れを整理した。
- `LogEditor` で Markdown のインポート結果を `content` に反映する構造を確認した。
- 元の Markdown ファイル名を保存するため、`source_filename` を追加した。
- `dbCreate` / `dbUpdate` に `source_filename` の保存処理を追加した。
- `SELECT_DETAIL` に `source_filename` を追加した。
- `shiori_items_v` に `source_filename` を含める方向で DB View を調整した。
- `dbFindBySourceFilename()` を追加し、ファイル名から別のログを検索できるようにした。
- `LogContentRenderer` の Markdown 表示に `react-markdown`、`remark-gfm`、`rehype-raw`、`rehype-slug` を利用した。
- Markdown の表を GFM（GitHub Flavored Markdown）形式で表示できるようにした。
- Markdown 本文内の `.md` リンクを、通常のブラウザの相対 URL として処理しないようにした。
- 詳細ページでは、リンク先のファイルをまず現在のログの `attachments` から検索するように整理した。
- 添付ファイル内に対象が存在しない場合は、`source_filename` による別ログの検索へフォールバックする設計にした。
- `MarkdownViewerPage` では同一ログの `attachments` を保持し、ファイル名からリンク先の Markdown ファイルを検索するようにした。
- リンク先のファイル名と `attachment.name` を比較し、対象の `attachment.id` を取得する処理を整理した。
- `GENERAL.md → JLPT.md → JLPT-ANSWER.md` のような添付 Markdown ファイル間の移動を実現した。
- `.md#anchor` の形式を解析し、別の Markdown ファイルを開いた後に対象の見出しまでスクロールできるようにした。
- 現在表示している Markdown ファイル内を移動する `#anchor` リンクにも対応した。
- `rehype-slug` を利用して Markdown の見出しに ID を付与した。
- ローカル画像のパスについては、対応する添付ファイルを検索し、Supabase の署名付き URL（Signed URL）に置き換える既存の処理を維持した。
- 外部の HTTP/HTTPS リンクは、新しいタブで開くように処理を分離した。
- リンクをクリックした際に `Markdown target not found` が発生する原因を調査した。
- 詳細ページと Markdown Viewer におけるリンクの解決方法の違いが原因であることを確認した。
- 最終的に、詳細ページと添付 Markdown Viewer の両方で正常にリンク先へ移動できるよう、それぞれの役割と処理を分離した。

---

## 2. 発生した問題

### 問題 01. Markdown の相対リンクが正常に動作しない

Markdown 内の相対リンクがブラウザの通常の相対 URL として処理されていた。

React Router に存在しないルートへ移動した結果、catch-all ルートによってメインページへ戻される現象が発生した。

### 問題 02. Markdown target not found

詳細ページでは `.md` リンクの対象を `source_filename` から検索していた。

しかし、実際のリンク先は別のログではなく、現在のログに属する添付ファイルだった。

### 問題 03. 詳細ページと Viewer の動作が一致しない

詳細ページと Markdown Viewer では、リンク先を検索するためのデータと処理方法が異なっていた。

そのため、同じリンクであっても表示場所によって異なる結果が発生していた。

---

## 3. 二種類の Markdown 管理方式

| 項目       | 本文インポート  | 添付 Markdown          |
| ---------- | --------------- | ---------------------- |
| 保存単位   | ログ            | 添付ファイル           |
| 本文       | content         | 添付ファイルの内容     |
| ファイル名 | source_filename | attachment.name        |
| 識別子     | log.id          | attachment.id          |
| 検索対象   | 別のログ        | 同一ログの添付ファイル |
| 表示場所   | LogDetailPage   | MarkdownViewerPage     |

両者は同じ Markdown 形式を使用しているが、データ構造と識別方法が異なる。

---

## 4. 最終的な処理構造

```text
LogDetailPage
  ↓
LogContentRenderer
  ↓ .md リンク
現在のログの attachments を検索
  ├─ 見つかった場合
  │    ↓
  │  MarkdownViewerPage
  │
  └─ 見つからない場合
       ↓
     dbFindBySourceFilename()
       ↓
     別のログの詳細ページ
```

```text
MarkdownViewerPage
  ↓
相対リンクを解析
  ↓
ファイル名と anchor を分離
  ↓
attachment.name を検索
  ↓
attachment.id を取得
  ↓
React Router の Viewer ルートへ移動
  ↓
Markdown の読み込みとレンダリング
  ↓
anchor があれば対象見出しへ移動
```

---

## 5. 核心技術

### react-markdown

Markdown を解析し、React コンポーネントとして表示するためのライブラリである。

### remark-gfm

GitHub Flavored Markdown に対応するためのプラグインである。

表、取り消し線、タスクリストなどの記法を扱うことができる。

### rehype-raw

Markdown に含まれる HTML を解析するためのプラグインである。

信頼できない HTML を扱う場合には、別途サニタイズなどの安全対策が必要となる。

### rehype-slug

Markdown の見出しに ID を生成するプラグインである。

生成された ID を利用することで、anchor リンクから対象の見出しへ移動できる。

### React Router

アプリケーション内のページ遷移を管理する。

Markdown の相対パスを、そのままブラウザに渡すのではなく、アプリケーション内の有効なルートへ変換する必要がある。

### Resolver

リンクや識別子を解析し、実際の移動先やデータを特定する処理である。

### Fallback

最初の検索方法で対象が見つからない場合に、別の検索方法を使用する仕組みである。

### Signed URL

Supabase Storage 内のファイルへ一定期間アクセスするための署名付き URL である。

---

## 6. 主なコンポーネントと関数

| 名前                   | 役割                           |
| ---------------------- | ------------------------------ |
| MarkdownImportButton   | Markdown のインポート          |
| importMarkdownAssets   | 関連画像のアップロード         |
| LogEditor              | インポート結果の本文への反映   |
| dbCreate               | ログの作成                     |
| dbUpdate               | ログの更新                     |
| SELECT_DETAIL          | 詳細取得用のカラム指定         |
| shiori_items_v         | ログ取得用の DB View           |
| dbFindBySourceFilename | 元ファイル名によるログ検索     |
| LogContentRenderer     | 本文のレンダリングとリンク解決 |
| MarkdownViewerPage     | 添付 Markdown の表示と移動     |

---

## 7. 作業結果

- Markdown の本文、表、画像、リンクを扱える構造を整理した。
- 本文としてインポートされた Markdown 間のリンク解決を実現した。
- 同一ログの添付 Markdown 間の移動を実現した。
- 詳細ページの Markdown target not found 問題を解決した。
- ファイル間リンクと文書内 anchor リンクに対応した。
- 既存の画像解決処理を維持した。
- 二種類の Markdown 管理方式を共存させた。
- リンク解決処理の責任を明確に分離した。

---

## 8. 今後の課題

以下は今回の開発内容を基にした追加検討事項である。

- 同名の Markdown ファイルが複数存在する場合の処理を検討する。
- ファイル名の正規化処理を共通化する。
- URL エンコードされたファイル名への対応を確認する。
- 存在しない anchor に対するエラー処理を検討する。
- Signed URL の有効期限切れへの対応を確認する。
- rehype-raw を使用する際の HTML サニタイズを検討する。
- リンク解決処理の単体テストを作成する。

---

## 9. 記録上の注意

本記録は当日のリスト、質問・回答、エッセイを基に再構成したものである。

完全なソースコード、Git の差分、自動テストの実行結果は元の記録に含まれていない。

追加検討事項は実装済みの機能として扱わない。
