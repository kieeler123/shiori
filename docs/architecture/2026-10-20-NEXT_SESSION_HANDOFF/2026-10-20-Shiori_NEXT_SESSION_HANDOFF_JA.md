# Shiori 完全削除機能 — 次回開発セッション引き継ぎ

> 記録基準日：2026-10-21  
> プロジェクト：`H:\shiori`  
> 技術スタック：React / Vite / TypeScript、Fastify、Supabase

## 1. 開発目標

ゴミ箱内の投稿を安全に完全削除しつつ、他の投稿が参照しているブラウザローカルの添付ファイルは保護する。ファイル処理と投稿の最終削除を分離し、失敗時や再試行時の状態を管理する。

## 2. 現在までに確認できた結果

| 項目 | 確認結果 |
| --- | --- |
| SupabaseユーザーAccess Token認証 | 成功 |
| `GET /api/logs/:id/permanent/status` | 成功 |
| 削除ジョブの状態 | `WAITING_ATTACHMENTS` |
| ローカル添付ファイル | 4件（Markdown 3件、PNG 1件） |
| `POST /api/logs/:id/attachments/reference-check` | 4件すべて成功 |
| 参照確認結果 | 4件すべて`referenced: false` |
| 処理済み添付ファイル | 0件 |
| 最終エラー | `null` |
| 実ファイル削除／最終削除 | 未実施 |

**解釈：** 現在のクエリで参照可能な他の投稿からは、同じローカルファイルパスが見つからなかった。実際に共有されているファイルを保護できるかは**未検証**。

### テスト対象ID

```text
logId: 0ef6ee09-9309-4ce8-bb8f-153141d5159b
jobId: c6632a29-af2a-45c9-a55c-78744ab1a2ce
status: WAITING_ATTACHMENTS (最終確認時点)
```

添付ファイル：

| attachmentId | path |
| --- | --- |
| `9c539df7-f82d-4e38-9da4-524bdee1e878` | `attachments/2026/10/07/9c539df7-f82d-4e38-9da4-524bdee1e878.md` |
| `5efa4c65-ad11-4f05-8b44-db11b1381f46` | `attachments/2026/10/07/5efa4c65-ad11-4f05-8b44-db11b1381f46.md` |
| `72481fa7-837c-4a7d-94f1-0c8ab0d04140` | `attachments/2026/10/07/72481fa7-837c-4a7d-94f1-0c8ab0d04140.md` |
| `cf60d069-cee1-4902-8890-a9c6ccafff45` | `attachments/2026/10/07/cf60d069-cee1-4902-8890-a9c6ccafff45.png` |

## 3. 関連バックエンドコード

主に`apps/api/src/modules/shiori/`以下のファイルを対象に作業した。

- `routes.ts`：APIルーティングと`requireAuth`の適用
- `controller.ts`：リクエスト検証とレスポンス処理
- `service.ts`：ジョブの所有者・状態・添付ファイルスナップショットの検証
- `repository.ts`：Supabase RPCと他の投稿におけるローカルファイルパスの参照検索

関連エンドポイント：

```text
POST /api/logs/:id/permanent/prepare
GET  /api/logs/:id/permanent/status
POST /api/logs/:id/attachments/reference-check
POST /api/log-deletion-jobs/:jobId/attachments/result
POST /api/log-deletion-jobs/:jobId/finalize
```

従来の直接完全削除エンドポイントは無効化（HTTP 410）する構成。

**注意：** TypeScript全体のビルド成功とフロントエンドの完全な連携については、直近の結果では確認できていない。

## 4. 次回セッションの最優先タスク

### A. 共有ファイルの保護テスト

- [ ] 実ユーザーファイルとは分離したテスト投稿を2件作成する
- [ ] 両方の投稿が同じ`local`ファイルパスを参照するテストデータを準備する
- [ ] 一方の投稿だけをゴミ箱／削除ジョブの対象にする
- [ ] 参照確認APIが`referenced: true`を返すことを検証する
- [ ] もう一方の投稿がゴミ箱にある場合も参照を検出できるか確認する
- [ ] **ファイルを削除せずに**結果を記録する

### B. RLSと参照漏れの検証

- [ ] `shiori_items`のRLSポリシーを確認する
- [ ] Repositoryの認証済みユーザークエリが通常投稿・ゴミ箱内の投稿の両方を含むか確認する
- [ ] 非表示の投稿によって誤って`false`が返る危険を取り除く
- [ ] 所有者の分離、パス比較、保存種別の条件を確認する

### C. 後続の統合検証

- [ ] 参照確認からファイル削除までのTOCTOU競合状態への対策を設計する
- [ ] ブラウザのFile System Access APIにおける権限拒否・ファイル不在の処理を確認する
- [ ] `DELETED`／`PRESERVED`の結果報告を検証する
- [ ] 最終削除と重複呼び出し／再試行を検証する
- [ ] フロントエンド統合とTypeScriptビルドをテストする

## 5. PowerShellでの再開コマンド

最初にShioriバックエンドの起動を確認する。`$baseUrl`のポートは**実際のサーバー設定に合わせること**。

```powershell
cd H:\shiori
$baseUrl = "http://localhost:3000/api"  # 例：実際のポートを確認
$logId = "0ef6ee09-9309-4ce8-bb8f-153141d5159b"
$accessToken = (Read-Host "Supabase user access_token").Trim()
$headers = @{
  Authorization = "Bearer $accessToken"
  "Content-Type" = "application/json"
}

# 読み取りのみ：ジョブの最新状態を確認
$status = Invoke-RestMethod -Method Get `
  -Uri "$baseUrl/logs/$logId/permanent/status" `
  -Headers $headers
$status | ConvertTo-Json -Depth 10
```

**トークンの注意点：** 使用するのはユーザーの`access_token`のみ。`anon key`、`service_role key`、`refresh_token`は代用しない。トークン文字列をチャット・Git・ログに公開しない。

添付ファイルの参照確認（実ファイルの削除なし）：

```powershell
foreach ($attachment in $status.attachments) {
  $body = @{
    attachmentId = $attachment.id
    path = $attachment.path
  } | ConvertTo-Json

  try {
    $result = Invoke-RestMethod -Method Post `
      -Uri "$baseUrl/logs/$logId/attachments/reference-check" `
      -Headers $headers -Body $body

    [PSCustomObject]@{
      File = $attachment.name
      Referenced = $result.referenced
      Result = "SUCCESS"
    }
  } catch {
    [PSCustomObject]@{
      File = $attachment.name
      Referenced = $null
      Result = "ERROR: $($_.Exception.Message)"
    }
  }
}
```

## 6. 禁止事項・注意事項

- 検証完了前に実際のローカルファイルを削除しない
- 実ユーザーファイルを共有テストに使用しない
- 検証前は`attachments/result`と`finalize`の呼び出しを保留する
- `referenced: false`だけでファイル削除が安全だと判断しない
- 参照確認後に新たな参照が作られるTOCTOU競合状態を検討する
- 以前の`WAITING_ATTACHMENTS`を現在の状態と決めつけず、再取得する

## 7. 次回の会話開始文

> Shioriの完全削除機能の開発を再開します。Supabase認証と削除ジョブの状態取得は成功しました。4件のローカル添付ファイルに対するreference-checkもすべて成功し、`referenced: false`が返りました。実際の削除はまだ行っていません。次は**別々のテスト投稿2件が同じローカルファイルを参照している場合に`referenced: true`が返るか**検証したいです。ファイルは実際に削除せず、PowerShellコマンドと判定基準を一段階ずつ案内してください。

---

**ヒント：** この文書をプロジェクトの`docs/`フォルダーに保存すると、次回の引き継ぎとテスト履歴に活用できます。
