# Shiori 技術問題・解答

- 開発日：2026-07-26
- テーマ：Markdown Import / Internal Link / Resolver
- 目的：技術理解・復習・面接対策

---

## Q1. Markdown をインポートしたのに、なぜリンク先を開けなかったのか？

<details>
<summary>解答・解説</summary>

Markdown の相対リンクがブラウザの通常の相対 URL として処理されていたためである。

React Router に存在しないルートへ移動した結果、catch-all ルートによってメインページへ戻されていた。

Markdown のファイルパスとアプリケーションのルートは異なるため、リンク先を解決する処理が必要だった。

</details>

---

## Q2. source_filename はなぜ追加したのか？

<details>
<summary>解答・解説</summary>

インポート元の Markdown ファイル名をデータベースに保存するためである。

元のファイル名を保持することで、Markdown 内の `.md` リンクから対応する別のログを検索できる。

</details>

---

## Q3. source_filename だけでは不十分だった理由は何か？

<details>
<summary>解答・解説</summary>

一つのログに複数の Markdown ファイルが添付されている場合、それらは別々のログではないためである。

例えば、GENERAL.md、JLPT.md、JLPT-ANSWER.md が同一ログに添付されている場合は、attachment.name を利用して対象を検索する必要がある。

</details>

---

## Q4. Markdown target not found が発生した原因は何か？

<details>
<summary>解答・解説</summary>

LogContentRenderer が `.md` リンクの対象を dbFindBySourceFilename() で検索していたためである。

実際の対象は現在のログの添付ファイルだったため、別ログの検索では見つからなかった。

検索対象とデータ構造が一致していなかったことが原因である。

</details>

---

## Q5. 詳細ページのリンク問題をどのように解決したのか？

<details>
<summary>解答・解説</summary>

現在のログの attachments を最初に検索するように変更した。

対象が存在する場合は、次の Viewer ルートへ移動する。

```text
/logs/:logId/attachments/:attachmentId/markdown
```

対象が存在しない場合のみ、source_filename による別ログ検索を実行する。

</details>

---

## Q6. MarkdownViewerPage の役割は何か？

<details>
<summary>解答・解説</summary>

添付 Markdown の表示と、同一ログ内の Markdown 添付ファイル間の移動を担当する。

相対リンクからファイル名を抽出し、attachment.name と比較して対象の attachment.id を取得する。

取得した ID を利用して React Router の Viewer ルートへ移動する。

</details>

---

## Q7. .md#anchor リンクはどのように処理するのか？

<details>
<summary>解答・解説</summary>

リンクをファイル名と anchor に分離する。

対象 Markdown を開き、レンダリングが完了した後に document.getElementById() で対象の見出しを取得する。

対象が存在する場合は scrollIntoView() を実行する。

</details>

---

## Q8. rehype-slug はなぜ必要なのか？

<details>
<summary>解答・解説</summary>

Markdown の見出しに ID を生成するためである。

anchor リンクは DOM 要素の ID を参照するため、見出しに対応する ID が必要となる。

</details>

---

## Q9. Markdown の相対画像パスはどのように処理したのか？

<details>
<summary>解答・解説</summary>

Markdown や HTML に含まれるローカル画像パスを検出し、現在のログの添付ファイルから対応する画像を検索した。

対象の画像に対して Supabase Storage の Signed URL を生成し、レンダリング前に画像パスを置き換える既存の方式を維持した。

</details>

---

## Q10. 最終的なリンク解決の優先順位は何か？

<details>
<summary>解答・解説</summary>

詳細ページでは次の順序で検索する。

1. 現在のログの attachments
2. source_filename による別ログ検索

Markdown Viewer では、現在のログに属する Markdown 添付ファイルの検索を基本とする。

</details>

---

## Q11. source_filename と attachment.name の違いは何か？

<details>
<summary>解答・解説</summary>

source_filename は本文としてインポートされた Markdown の元ファイル名を表す。

attachment.name はログに添付された個別ファイルの名前を表す。

両者は同じファイル名を持つ場合があるが、所属するデータ構造と検索対象が異なる。

</details>

---

## Q12. remark-gfm と rehype-raw の違いは何か？

<details>
<summary>解答・解説</summary>

remark-gfm は Markdown の表、取り消し線、タスクリストなどの GFM 記法に対応する。

rehype-raw は Markdown 内に含まれる HTML を解析する。

Markdown 記法の拡張と HTML の解析は異なる処理である。

</details>

---

## Q13. Resolver の責任を分離する利点は何か？

<details>
<summary>解答・解説</summary>

検索対象と処理の目的が明確になる。

別ログの検索と添付ファイルの検索を区別することで、誤った検索処理を実行する可能性を減らせる。

また、新しいリンク形式を追加する際にも既存機能への影響を抑えやすくなる。

</details>

---

## Q14. リンク解決の問題をどのようにデバッグするか？

<details>
<summary>解答・解説</summary>

次の情報を段階的に確認する。

1. 元の href
2. 解析されたファイル名
3. anchor
4. 現在のログの attachments
5. 検索された attachment.id
6. source_filename の検索結果
7. 最終的な navigate() のパス
8. レンダリング後の DOM 要素

どの処理段階で対象が失われたのかを確認することが重要である。

</details>

---

## Q15. rehype-raw を使用する際に注意すべきことは何か？

<details>
<summary>解答・解説</summary>

信頼できない Markdown に含まれる HTML をそのまま処理すると、安全でない要素や属性が表示される可能性がある。

HTML のサニタイズや URL の検証などを検討する必要がある。

rehype-sanitize などを利用する方法もある。

これは追加学習事項であり、当日に安全対策の実装が完了したことを示すものではない。

</details>

---

## 面接用回答

Shiori で Markdown のインポート機能と内部リンク機能を改善しました。

当初は Markdown の相対リンクが通常の URL として処理され、存在しないルートへ移動する問題が発生していました。

さらに、Markdown をログ本文として保存する場合と、添付ファイルとして保存する場合では、リンク先の検索方法が異なることが分かりました。

そこで、詳細ページでは現在のログの添付ファイルを優先して検索し、対象が存在しない場合のみ source_filename を利用して別ログを検索する構造に変更しました。

Markdown Viewer では同一ログの添付ファイル間の移動を担当させました。

また、rehype-slug を利用した見出し ID の生成と anchor 移動にも対応しました。

この経験を通して、データ構造に応じて処理の責任を分離することの重要性を学びました。
