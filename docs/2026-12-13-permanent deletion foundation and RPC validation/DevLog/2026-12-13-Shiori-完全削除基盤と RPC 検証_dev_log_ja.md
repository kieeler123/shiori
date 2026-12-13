# 開発日誌 — 完全削除基盤と RPC 検証

2026-12-13

目標：安全な完全削除基盤を構築し失敗時の挙動を検証する。本番適用前の開発記録。

## 1. 完全削除の基盤

既存のごみ箱経路は新しいジョブ処理を迂回する。新 Core は添付なしのみを処理し、UI には未接続。

## 2. API エラー

ApiError に status と code を保持し、404 と DELETION_JOB_NOT_FOUND が一致する場合のみジョブなしと扱う。

## 3. 冪等性

完了済みジョブは再削除しない。応答消失後は状態を再取得する。

## 4. ロック順序

Prepare は投稿を先にロックする。改善 Finalize も投稿→ジョブの順にロックし状態を再検査する。実際の並行性検証は未完了。

## 5. 原子性

トリガーで完了 UPDATE を失敗させ、投稿削除もロールバックされることを確認した。

## 6. 添付ファイル検証

元 ID と完了 ID の一致、重複、件数、DELETED/PRESERVED を検査する。物理ファイル削除の証明ではない。

## 7. 権限境界

authenticated が RPC を直接実行できるため Fastify の検査だけでは虚偽報告を防げない。権限変更は未実施。

## 8. ローカルストレージ

誤ったルートでもファイルなしと判定され得る。ルート識別と共有参照の競合対策が必要。

## 9. PGlite

Docker なしでメモリ上の PostgreSQL を構築。最小スキーマと模擬 auth.uid() を使うため本番 RLS 検証とは異なる。

## 10. ロールバック SQL

pg_get_functiondef の結果が JSON 配列で保存され 42601 が発生。rollback_sql を抽出し戻り型を public で修飾した。

## 11. 型安全性

AuthPanel の既存 any 2 箇所を unknown とプロパティ検査に変更し、未使用 useNavigate を削除した。

## 12. 実行環境

PowerShell ラッパーで npx が Executable を要求し E404 が発生。詳細な束縛原因は未確定で、直接実行に切り替えた。

## 13. ビルドと Git

Vite 1201 モジュール、JS 1826.17 kB/gzip 539.05 kB。500 kB 警告は残る。API 型検査は通過、API ビルドとコミットは未確認。

## Files (23)

- `package.json`
- `package-lock.json`
- `tsconfig.json`
- `scripts/tsconfig.json`
- `src/lib/apiError.ts`
- `src/lib/apiClient.ts`
- `src/features/shiori/repo/deletionStatusError.ts`
- `src/features/shiori/repo/logDeletionRepo.ts`
- `src/features/shiori/services/permanentDeleteCore.ts`
- `src/features/shiori/services/permanentDeleteService.ts`
- `src/features/auth/AuthPanel.tsx`
- `apps/api/src/modules/shiori/repository.ts`
- `scripts/test-permanent-delete.ts`
- `scripts/test-deletion-api-errors.ts`
- `scripts/database-tests/schema.sql`
- `scripts/database-tests/fixtures.sql`
- `scripts/database-tests/test-pglite.ts`
- `scripts/database-tests/test-finalize-rpc.ts`
- `scripts/database-tests/test-finalize-rpc-failures.ts`
- `scripts/database-tests/test-finalize-rpc-attachments.ts`
- `scripts/sql/20261213-finalize-log-deletion-lock-order.sql`
- `scripts/sql/20261213-finalize-log-deletion-rollback.sql`
- `scripts/sql/20261213-finalize-log-deletion-rollback.original.json`

## Tests

| Suite | Total | Pass | Fail |
|---|---:|---:|---:|
| Permanent Delete Core | 10 | 10 | 0 |
| Deletion API Errors | 15 | 15 | 0 |
| PGlite Engine | 6 | 6 | 0 |
| Finalize RPC | 9 | 9 | 0 |
| Finalize RPC Failures | 11 | 11 | 0 |
| Attachments and Rollback | 10 | 10 | 0 |
| Total | 61 | 61 | 0 |


未完了：RPC 権限強化、実ファイル削除、復元競合、複数セッション、API 統合、UI、本番適用、API ビルド、Git コミット。
