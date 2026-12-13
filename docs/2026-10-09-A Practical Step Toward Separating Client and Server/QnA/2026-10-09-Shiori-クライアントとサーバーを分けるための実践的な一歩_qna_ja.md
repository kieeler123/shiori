# 質問と回答 — 2026-10-09

### Q01. 今日の目的は？

<details>
<summary>解答を見る</summary>

**A.** React・Supabase に依存していた記事 CRUD を Fastify API
へ段階的に移し、既存 UI で動作を確かめること。

**ヒント：** 移行中は既存の画面とデータの互換性を優先する。

</details>

### Q02. CRUD はどこまで確認できた？

<details>
<summary>解答を見る</summary>

**A.** 作成 `POST /api/logs`（201）、一覧 `GET /api/logs`（200）、更新
`PATCH /api/logs/:id`（200）、ゴミ箱への移動
`DELETE /api/logs/:id`（204）を確認した。詳細取得 API も実装した。

**ヒント：** HTTP ステータスだけでなく、画面表示と DB の状態も照合する。

</details>

### Q03. ゴミ箱はどう動く？

<details>
<summary>解答を見る</summary>

**A.** 通常の削除は soft delete。ゴミ箱一覧 `GET /api/logs/trash` は
200、添付ファイルのない記事の完全削除 API は 204 を確認した。

**ヒント：** ゴミ箱への移動と完全削除は別の操作として扱う。

</details>

### Q04. ローカル添付ファイルはいつ消える？

<details>
<summary>解答を見る</summary>

**A.**
実際のテストでは、ゴミ箱へ移した時点では残り、ゴミ箱から完全削除した際に
Windows フォルダーから消えた。

**ヒント：** 復元可能な間は添付ファイルを保持する。

</details>

### Q05. ローカルファイルはどこにある？

<details>
<summary>解答を見る</summary>

**A.** File System Access API
でユーザーが接続したフォルダーに保存する。相対パスは
`attachments/YYYY/MM/DD/UUID.ext`。削除には `removeEntry()` を使う。

**ヒント：** ブラウザーと Fastify
が同じフォルダーへアクセスできるとは限らない。

</details>

### Q06. エクスプローラーからの直接削除を防げる？

<details>
<summary>解答を見る</summary>

**A.**
現行構造では完全な防止は難しい。ファイルの存在確認、再接続、履歴付きバックアップが現実的。専用サーバー保存領域と権限分離は将来の課題。

**ヒント：** 削除の防止と削除後の復元を別々に考える。

</details>

### Q07. 型エラーの原因は？

<details>
<summary>解答を見る</summary>

**A.** `validateContentBlocks()` が `ReferenceItem[]`
を要求する一方、更新入力の一部が `unknown[]` だった。Zod で参照項目の
`id` を検証し、型を揃える方針を検討した。

**ヒント：** 型アサーションより入力境界での検証を優先する。

</details>

### Q08. クライアントとサーバーは完全に分離された？

<details>
<summary>解答を見る</summary>

**A.** まだ。フロントエンドには Supabase の直接呼び出しが残り、Fastify
の DB も現状は Supabase PostgreSQL である。

**ヒント：** 最終的にはクライアントが API 契約だけを知る構成を目指す。

</details>

### Q09. Windows のローカル DB がメインになった？

<details>
<summary>解答を見る</summary>

**A.** まだ。ローカル添付ファイルの仕組みはあるが、PostgreSQL
のメイン保存先は移していない。

**ヒント：** データ移行前にバックアップと権限、整合性を確認する。

</details>

### Q10. 次に何をする？

<details>
<summary>解答を見る</summary>

**A.** Git で現状を保存し、残りの DB
直接アクセスを整理する。その後、添付ファイル削除の安全性とバックアップを改善し、ローカル
PostgreSQL 移行へ進む。

**ヒント：** API ごとに移行、検証、確定を繰り返す。

</details>

### Q11. 201と204の違いは？

<details>
<summary>解答を見る</summary>

201は作成成功、204は本文なしの成功。204でJSONを解析しない。

</details>

### Q12. 保存後に一覧にない理由は？

<details>
<summary>解答を見る</summary>

ビューの表示条件で除外される可能性がある。保存結果と表示条件を別々に確認する。

</details>

### Q13. 部分失敗とは？

<details>
<summary>解答を見る</summary>

ファイル削除後にDB削除が失敗する場合など。再試行可能な状態管理が必要。

</details>

### Q14. 共有ファイルの注意点は？

<details>
<summary>解答を見る</summary>

他の記事の参照を確認し、確認失敗時は削除しない。競合対策も必要。

</details>

### Q15. 本番移行の残課題は？

<details>
<summary>解答を見る</summary>

Fastify配置、API設定、dbCreate()の非ローカル分岐の復元またはAPI移行。

</details>

