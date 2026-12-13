# Shiori 開発日誌

- 開発日：2026-07-26
- プロジェクト：Shiori
- テーマ：Markdown インポート・内部リンク・Resolver の責任分離
- 作業分類：Feature / Bug Fix / Refactoring / Architecture

---

## 1. 開発背景

Shiori では学習資料や開発記録を Markdown 形式で管理している。

しかし、Markdown を単純な文章として表示するだけでは、元の文書が持っていたリンク関係や文書構造を十分に維持できない。

特に日本語学習資料では、GENERAL.md、JLPT.md、JLPT-ANSWER.md のように複数の文書が互いに関連している。

これらの文書を Shiori に取り込んだ後も、元の Markdown と同じように移動できる環境を構築する必要があった。

---

## 2. 開発目的

今回の目的は、Markdown の表示機能を改善するだけでなく、複数の Markdown 文書を関連付けて閲覧できる構造を作ることである。

具体的には以下の機能を対象とした。

- Markdown 本文のインポート
- 関連画像のアップロード
- GFM 形式の表の表示
- 別ログへの Markdown リンク
- 同一ログの添付 Markdown 間の移動
- 文書内の anchor 移動
- 別文書の特定見出しへの移動

---

## 3. Markdown インポート処理の確認

最初に MarkdownImportButton のインポート処理を確認した。

Markdown ファイルと関連画像を同時に選択し、importMarkdownAssets で画像をアップロードする流れを整理した。

インポートされた Markdown は LogEditor の content に反映される。

### 処理構造

```text
MarkdownImportButton
  ↓
Markdown と関連画像の選択
  ↓
importMarkdownAssets
  ↓
関連画像のアップロード
  ↓
LogEditor
  ↓
content への反映
```

この構造によって、Markdown をログ本文として保存することができる。

---

## 4. source_filename の追加

Markdown をログ本文として保存すると、元のファイル名とログ ID の関係を管理する必要がある。

例えば、Markdown 内に次のリンクが存在する場合を考える。

```markdown
[問題を開く](./JLPT.md)
```

ブラウザは JLPT.md を相対 URL として解釈する。

しかし、Shiori では文書がログとして保存されているため、元のファイル名から対応するログ ID を取得する必要がある。

そこで source_filename を追加した。

### 変更対象

- dbCreate
- dbUpdate
- SELECT_DETAIL
- shiori_items_v
- dbFindBySourceFilename()

これによって、元ファイル名から別ログを検索する構造を整えた。

---

## 5. 最初に発生したリンク問題

Markdown の相対リンクをクリックすると、存在しない React Router のルートへ移動する問題が発生した。

catch-all ルートによってメインページへ戻される場合もあった。

### 問題の構造

```text
Markdown の相対リンク
  ↓
ブラウザによる通常の URL 解釈
  ↓
存在しないアプリケーションルート
  ↓
catch-all
  ↓
メインページ
```

Markdown の相対パスをそのまま使用するのではなく、実際のアプリケーションルートへ変換する必要があると分かった。

---

## 6. Markdown target not found の調査

source_filename を利用した検索処理を追加した後も、詳細ページで Markdown target not found が発生する場合があった。

一方、Markdown Viewer 内では同じリンクが正常に動作していた。

この違いを調査した結果、Markdown の保存方式が二種類存在することが重要だと分かった。

### 保存方式 A

Markdown ファイルをログ本文として保存する。

```text
GENERAL.md → Log A
JLPT.md → Log B
JLPT-ANSWER.md → Log C
```

この場合は source_filename によって別ログを検索できる。

### 保存方式 B

複数の Markdown ファイルを一つのログに添付する。

```text
Log A
  ├─ GENERAL.md
  ├─ JLPT.md
  └─ JLPT-ANSWER.md
```

この場合、各 Markdown ファイルは別ログではない。

そのため source_filename ではなく attachment.name を利用する必要がある。

---

## 7. 根本原因

詳細ページの LogContentRenderer は `.md` リンクを別ログへのリンクとして処理していた。

しかし、実際の対象は現在のログに属する添付ファイルだった。

つまり、リンク自体が間違っていたのではなく、検索対象のデータ構造を正しく区別できていなかった。

今回の問題は単純なルーティングエラーではなく、リンク解決処理の責任に関する設計上の問題でもあった。

---

## 8. Resolver の責任分離

詳細ページでは次の順序でリンクを解決するように変更した。

1. 現在のログの attachments を検索する。
2. 対象が存在すれば attachment.id を取得する。
3. Markdown Viewer のルートへ移動する。
4. 対象が存在しない場合のみ別ログを検索する。

### 概念的な修正前の構造

```text
.md リンク
  ↓
source_filename 検索
  ↓
別ログが存在しない
  ↓
Markdown target not found
```

### 修正後の構造

```text
.md リンク
  ↓
attachments 検索
  ├─ 見つかった場合
  │    ↓
  │  Markdown Viewer
  │
  └─ 見つからない場合
       ↓
     source_filename 検索
```

既存の source_filename 検索を削除するのではなく、Fallback として維持した。

これによって二種類の Markdown 管理方式を共存させることができた。

---

## 9. MarkdownViewerPage の改善

MarkdownViewerPage では、現在のログの attachments を保持するようにした。

相対リンクからファイル名を抽出し、attachment.name と比較して対象の添付ファイルを検索する。

取得した attachment.id を利用して次のルートへ移動する。

```text
/logs/:logId/attachments/:attachmentId/markdown
```

これによって GENERAL.md から JLPT.md、さらに JLPT-ANSWER.md へ移動できるようになった。

---

## 10. Anchor 移動の実装

Markdown ファイル間の移動に加えて、特定の見出しへ移動する機能にも対応した。

### 対象となるリンク形式

```markdown
[文法解説](./JLPT.md#grammar)

[現在の文書内の説明](#explanation)
```

### 処理の流れ

```text
href
  ↓
ファイル名と anchor の分離
  ↓
対象 Markdown の読み込み
  ↓
Markdown のレンダリング
  ↓
rehype-slug による見出し ID の生成
  ↓
document.getElementById()
  ↓
scrollIntoView()
```

対象の DOM 要素が生成された後にスクロールすることが重要である。

---

## 11. Markdown レンダリング

今回の Markdown 表示では以下のライブラリを使用した。

| ライブラリ     | 役割                           |
| -------------- | ------------------------------ |
| react-markdown | Markdown の React レンダリング |
| remark-gfm     | 表などの GFM 記法              |
| rehype-raw     | Markdown 内の HTML 解析        |
| rehype-slug    | 見出し ID の生成               |

それぞれのライブラリには異なる責任がある。

今後は Markdown の表示機能を追加する際に、どの処理段階を変更する必要があるのかを意識したい。

---

## 12. 画像処理

Markdown のローカル画像パスを、現在のログの添付ファイルと関連付ける既存の処理を維持した。

### 処理構造

```text
Markdown の画像パス
  ↓
対応する添付ファイルの検索
  ↓
Supabase Storage
  ↓
Signed URL の生成
  ↓
画像パスの置き換え
  ↓
Markdown のレンダリング
```

これによって元の Markdown がローカル相対パスを使用していても、Shiori 上でアップロード済みの画像を表示できる。

---

## 13. 作業状態

| 作業項目                      | 状態         |
| ----------------------------- | ------------ |
| Markdown インポート処理の確認 | 完了         |
| source_filename の追加        | 完了         |
| 別ログ検索処理                | 完了         |
| GFM の表表示                  | 完了         |
| 相対リンク処理の改善          | 完了         |
| 添付ファイル優先検索          | 完了         |
| 別ログ検索への Fallback       | 完了         |
| 添付 Markdown 間の移動        | 完了         |
| Anchor 移動                   | 完了         |
| 既存画像処理の維持            | 完了         |
| 同名ファイルへの対応          | 追加検討     |
| HTML サニタイズ               | 追加検討     |
| 自動テスト                    | 実行記録なし |

完了状態は当日の開発記録に基づく。

現在の環境で再検証した結果ではない。

---

## 14. 技術的な学び

### データ構造の理解

同じ Markdown ファイルであっても、ログ本文として保存されている場合と添付ファイルとして保存されている場合では、検索方法が異なる。

画面上の見た目だけではなく、データがどのような構造で保存されているかを理解する必要がある。

### 責任分離

一つの Resolver にすべての処理を任せるのではなく、検索対象に応じて責任を明確にすることが重要である。

### Fallback の活用

既存の機能を削除せず、検索順序を変更することで複数の利用方法を共存させることができる。

### レンダリングと実行タイミング

対象の DOM 要素が存在する前に anchor 移動を実行しても、正常にスクロールできない。

非同期処理とレンダリングの完了状態を考慮する必要がある。

---

## 15. 今後の課題

- ファイル名の正規化処理を整理する。
- 同名ファイルが存在する場合の検索方法を検討する。
- 存在しないリンク先と通信エラーを区別する。
- Signed URL の有効期限切れへの対応を確認する。
- HTML サニタイズについて学習する。
- Resolver の単体テストを作成する。
- Markdown の読み込みと anchor 移動のタイミングを検証する。

これらは追加学習および今後の開発候補である。

---

## 16. 今日の振り返り

今日の開発では、Shiori に取り込んだ Markdown を単なる文章ではなく、互いに関連する文書として扱うための構造を改善した。

最初は Markdown の表や画像、リンクを正常に表示することが目的だった。

しかし、実装を進める中で、同じ Markdown リンクであっても別ログを指す場合と添付ファイルを指す場合があることを理解した。

source_filename を利用した検索だけでは、同一ログに属する添付 Markdown を解決できなかった。

そこで、詳細ページと Markdown Viewer の役割を整理し、添付ファイルを優先する検索構造を採用した。

今回重要だったのは、単にリンクのエラーを修正したことではなく、データ構造に応じて Resolver の責任を分離したことである。

今後も新しい機能を追加する際には、既存機能との関係やデータの所属を確認し、拡張しやすい構造を意識したい。

---

## 17. コミットメッセージ案

### 日本語

```text
feat: Markdown インポートと内部リンク解決を改善
```

### 記録上の注意

このメッセージは記録用の提案であり、実際の Git コミット履歴ではない。

本開発日誌は当日のリスト、質問・回答、エッセイを基に再構成したものである。
