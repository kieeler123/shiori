# Shiori完全削除の開発記録 — Q&A

### Q1. 開発目標?

<details><summary>回答</summary>

ゴミ箱内の投稿を安全に完全削除し、他の投稿が共有するローカル添付ファイルは保護する。

</details>

### Q2. 認証と状態取得?

<details><summary>回答</summary>

ブラウザのログインセッションからSupabase Access Tokenを取得し、PowerShellのINVALID_TOKENエラーを解決した。

</details>

### Q3. 検証結果?

<details><summary>回答</summary>

ジョブ状態はWAITING_ATTACHMENTS。ローカル添付ファイル4件（Markdown 3件、PNG 1件）の参照確認APIがすべて成功し、結果はreferenced: false。処理済み0件、エラーなし。

</details>

### Q4. 今後の課題?

<details><summary>回答</summary>

共有ファイルでのreferenced: true確認、RLSとゴミ箱内投稿の可視性、TOCTOU競合状態、ブラウザでのファイル処理、結果報告、最終削除、復旧と統合テスト。

</details>

### Q5. 削除は完了したか？

<details><summary>回答</summary>

実際のファイル削除や投稿の最終削除は実施していない。

</details>

## IDs

- Post ID: `0ef6ee09-9309-4ce8-bb8f-153141d5159b`
- Job ID: `c6632a29-af2a-45c9-a55c-78744ab1a2ce`

## 追加学習問題

以下の学習補足は提案であり、当日の実装や実行済みテストではない。

### Q06. false は何を意味するか？

<details><summary>回答</summary>

その検査で参照が見つからなかっただけで、安全な削除を保証しない。

</details>

### Q07. true の検証が必要な理由は？

<details><summary>回答</summary>

共有テストデータで参照ありの分岐がファイルを保護することを確認する。

</details>

### Q08. RLS とは？

<details><summary>回答</summary>

行レベルセキュリティ。参照行が見えなければ偽陰性が起こり得る。

</details>

### Q09. ゴミ箱内の投稿も調べる理由は？

<details><summary>回答</summary>

復元される可能性があり、添付ファイルが必要だから。

</details>

### Q10. TOCTOU とは？

<details><summary>回答</summary>

確認と削除の間に新しい参照が生じる競合。予約やロックの協調設計が必要。

</details>

### Q11. ユーザーの Access Token を使う理由は？

<details><summary>回答</summary>

認証済みユーザーを表す。トークンを公開せず、サービスロールの秘密鍵で代用しない。

</details>

### Q12. HTTP 成功はファイル削除の証明か？

<details><summary>回答</summary>

いいえ。参照確認、物理削除、結果報告は別の操作である。

</details>

### Q13. ブラウザーの権限が拒否されたら？

<details><summary>回答</summary>

未完了のままエラーを通知し、削除成功を報告しない。

</details>

### Q14. 再試行を冪等にする理由は？

<details><summary>回答</summary>

再送で完了記録を重複させたり別のファイルを壊したりしないため。

</details>

### Q15. 最終削除を許可する条件は？

<details><summary>回答</summary>

全添付の信頼できる処理結果と最新状態の確認が必要。当日は未検証。

</details>
