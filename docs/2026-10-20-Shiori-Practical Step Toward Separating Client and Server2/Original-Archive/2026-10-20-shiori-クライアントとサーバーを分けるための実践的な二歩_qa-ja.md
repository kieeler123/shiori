# Shiori完全削除の開発記録 — Q&A

### Q1. 開発目標?
ゴミ箱内の投稿を安全に完全削除し、他の投稿が共有するローカル添付ファイルは保護する。

### Q2. 認証と状態取得?
ブラウザのログインセッションからSupabase Access Tokenを取得し、PowerShellのINVALID_TOKENエラーを解決した。

### Q3. 検証結果?
ジョブ状態はWAITING_ATTACHMENTS。ローカル添付ファイル4件（Markdown 3件、PNG 1件）の参照確認APIがすべて成功し、結果はreferenced: false。処理済み0件、エラーなし。

### Q4. 今後の課題?
共有ファイルでのreferenced: true確認、RLSとゴミ箱内投稿の可視性、TOCTOU競合状態、ブラウザでのファイル処理、結果報告、最終削除、復旧と統合テスト。

### Q5. Was deletion completed?
実際のファイル削除や投稿の最終削除は実施していない。

## IDs

- Post ID: `0ef6ee09-9309-4ce8-bb8f-153141d5159b`
- Job ID: `c6632a29-af2a-45c9-a55c-78744ab1a2ce`
