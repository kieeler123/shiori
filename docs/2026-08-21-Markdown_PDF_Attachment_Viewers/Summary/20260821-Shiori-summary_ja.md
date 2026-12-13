# 2026-08-21 Shiori — 総まとめ

### 1. リスト形式

- Markdownファイルを添付ファイルとしてアップロードし、Shiori内部で表示できるようにした。
- Markdownファイルをブラウザで直接開く方式では、デスクトップとモバイルで表示結果が異なる問題があった。
- この問題を解決するため、Markdown専用の `MarkdownViewerPage` を追加した。
- React Routerに `/logs/:logId/attachments/:attachmentId/markdown` ルートを追加し、MarkdownファイルをShiori内部で開く構造に変更した。
- `dbGet()` がログの `attachments` と `links` を取得できるように、詳細取得用のSELECT項目を確認・修正した。
- Markdown表示には `react-markdown`、`remark-gfm`、`rehype-raw` を利用し、一般的なMarkdownだけでなくHTMLタグを含む文書にも対応した。
- Markdown専用CSSをShioriのテーマ構造に組み込み、現在選択されているテーマに合わせて文字色、背景色、リンク色などが変化するようにした。
- Markdown内のローカル画像パスを、そのままブラウザから参照する方式では画像が表示できない問題を確認した。
- Markdownファイルと画像ファイルを同時にインポートし、画像をSupabase Storageの添付ファイルとして保存する処理を追加した。
- Markdown内の画像パスとアップロード済みの `AttachmentItem` を対応させ、Signed URLへ変換して表示する処理を実装した。
- `../image.png` のような相対パスでもファイル名を利用して添付画像を検索できるようにした。
- Markdown内の `<img>` タグも処理できるようにし、複数画像を文書内で表示できるようにした。
- 画像サイズは固定ピクセルではなく、画面サイズに合わせて変化するレスポンシブ表示を基本方針とした。
- デスクトップでは画像を1行に2枚程度配置でき、狭い画面では自然に1列表示へ移行できる構造を検討した。
- `LogContentRenderer` の通常テキスト部分もMarkdownとしてレンダリングするように変更し、詳細画面でMarkdown記法がそのまま文字列として表示される問題を改善した。
- MarkdownとPDFを開く処理が複数コンポーネントに分散しないよう、`getAttachmentViewerPath()` を作成してビューアールート判定を共通化した。
- PDFについてもブラウザ標準ビューアーではなく、Shiori内部の `PdfViewerPage` から表示できるルートを追加した。
- PDFファイルはSupabase StorageからSigned URLを生成し、`react-pdf` の `Document` と `Page` を利用して表示する構造にした。
- PDF ViewerにはShioriの背景色、境界線、ツールバー、戻るボタン、総ページ数表示などを適用した。
- `ResizeObserver` を利用してPDF表示領域の横幅を取得し、画面サイズに応じてPDFページの表示サイズが変わるようにした。
- PDFページの外側についてはShioriの画面幅に合わせて広げることができた。
- 一方、PDF内部の文章や画像の配置はPDF作成時に固定されているため、Markdownのように画面幅に合わせて再配置できないことを確認した。
- 既存PDFについては原本レイアウトを維持するビューアーとして扱い、将来的に拡大・縮小、ブラウザで開く、ダウンロードなどの機能を追加する方針とした。
- 今回はMarkdownをShiori内部で安定して閲覧できることを主目的として、Markdown/PDF Viewerの基本構造が完成した段階で作業を区切ることにした。

> **ポイント**
> 今回の作業では単にMarkdownを表示するだけでなく、添付ファイル、Storage、ルーティング、テーマ、画像解決、PDF Viewerまで関連する仕組みを整理した。今後はファイル形式ごとの処理を各画面に直接書くのではなく、共通の添付ファイル処理へ集約していくと保守しやすい。

## Markdown / PDF 添付ファイルを開くとメイン画面へ戻る・画像が表示されない問題


### 一行まとめ

- Markdown/PDF添付を開くとルーティング・画像パス・Viewer処理が不一致だった → 専用Viewerと添付ファイル解決処理が分散していた → `logId + attachmentId` ベースのViewerと共通ルート判定へ統一して解決した。

## `Updated row not found in view`：正常な長文が一覧から消える問題


### 一行まとめ

- 長文が一覧から消える → 最大文字数ではなく `test / 테스트` の部分一致フィルターが正常な本文を除外 → DB View とフロントの文字列フィルターを削除し、明示的な `test` タグで管理

## TypeScript TS5103: Invalid value for `--ignoreDeprecations`


### 一行まとめ

- TypeScript の `ignoreDeprecations` 設定で TS5103 発生 → TypeScript 設定と GitHub の反映状態を確認 → 不要な設定ファイルを整理して再ビルドし解決
