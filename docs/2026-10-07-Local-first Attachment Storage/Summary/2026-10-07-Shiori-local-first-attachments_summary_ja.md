# 2026-10-07 Shiori — 総まとめ

## 1. 開発テーマ

Local-first Attachment Storage

Supabase Storageへの依存を減らしながら、
添付ファイルのライフサイクル全体を安全に管理する。

## 2. 今日行った作業

### 01. Local-firstへの移行

- 新規添付ファイルをローカルディスクへ保存する構造に変更した。
- Supabaseは認証、DB、メタデータ管理に継続利用する。
- 既存のSupabase添付ファイルとの互換性を維持した。

### 02. File System Access API

- ユーザー自身が保存先フォルダを選択する方式を導入した。
- FileSystemDirectoryHandleをIndexedDBへ保存した。
- Handleの存在とアクセス権限を別々に管理する。

### 03. 相対パスによる管理

DBには絶対パスではなく、以下の形式を保存する。

attachments/YYYY/MM/DD/<UUID>.<extension>

特定のドライブやOSの絶対パスへの依存を避ける。

### 04. Storage Abstraction

- storageType: "local" | "supabase" を導入した。
- storageTypeが存在しない旧データはSupabaseとして扱う。
- 既存ファイルの一括移行は行わない。

### 05. Attachment Resolver

- SupabaseファイルはSigned URLで表示する。
- LocalファイルはBlob URLで表示する。
- UIが物理的な保存場所を意識しない構造にした。

### 06. Blob URLの管理

- URL.createObjectURL()でBlob URLを生成する。
- URL.revokeObjectURL()で不要なURLを解放する。
- 不要なリソースの保持を防止する。

### 07. ゴミ箱と物理削除

- 通常削除では添付ファイルを保持する。
- ゴミ箱から復元できる状態を維持する。
- 完全削除時に物理ファイルを削除する方針とした。

### 08. 削除処理の冪等性

- NotFoundErrorを削除済みとして扱う。
- ファイルが存在しないという最終状態を重視する。
- 削除処理を安全に再試行できるようにした。

### 09. 編集Transaction

- 編集中に作成した新規添付ファイルを追跡する。
- 保存成功時は使用中のファイルを保持する。
- 保存前に外した新規ファイルを整理する。
- キャンセル時は新規作成ファイルのみRollbackする。
- 既存添付ファイルは保持する。

### 10. IndexedDB Migration

- shiori-local-storageをVersion 1から2へ更新した。
- 既存のhandles storeを維持した。
- pending-attachments storeを追加した。

### 11. Persistent Pending Journal

- Localファイル作成直後にPending Recordを保存する。
- 正常保存、Rollback、削除成功後にRecordを解除する。
- 未確定ファイルを永続的に追跡する。

### 12. F5・ブラウザ強制終了対策

- React stateやuseRefだけに依存しない。
- ブラウザ終了後もIndexedDBから未処理情報を取得できる。
- 次回起動時にRecoveryを実行できる構造にした。

### 13. Crash Recovery

shiori_items.attachmentsとPending Recordを照合する。

- DB参照あり：ファイル保持、Pending解除。
- DB参照なし：Localファイル削除、Pending解除。
- DB確認失敗：ファイルとPendingを保持。

### 14. ゴミ箱データの参照確認

- is_deleted = trueのログも参照確認に含める。
- 復元可能なログを孤立ファイルと判断しない。

### 15. Grace Period

- 最近作成されたPending Recordは即時削除しない。
- 編集中のファイルを誤って削除することを防ぐ。

### 16. Permission Management

- Directory Handleが残っていても権限がpromptになる場合がある。
- queryPermission()とrequestPermission()の役割を分離する。

### 17. Fail-safe Recovery

以下の場合はファイルとPending Recordを保持する。

- DB参照確認失敗
- Localフォルダへのアクセス権限不足
- ファイル削除失敗

判断できない状態を削除可能な状態として扱わない。

### 18. 自動Recovery

- App.tsxから無条件に実行しない。
- 認証完了後のRequireAuthOutlet内で実行する。
- LocalAttachmentRecoveryRunnerを利用する。
- Background処理として実行する。
- Recovery失敗によって画面表示を妨げない。

### 19. 重複実行対策の設計

- useRefだけに依存しない方向を検討した。
- Service層で実行中のPromiseを共有する。
- Promise Dedupeによる重複実行防止を設計した。
- 実装完了ではなく、今後の設計方針として記録する。

## 3. 重要な技術

| 技術                   | 役割                       |
| ---------------------- | -------------------------- |
| File System Access API | Localファイル操作          |
| IndexedDB              | HandleとPendingの永続化    |
| Supabase               | 認証・DB・既存Storage      |
| Signed URL             | Cloudファイルへのアクセス  |
| Blob URL               | Localファイルの表示        |
| Transaction            | 保存とRollback             |
| Recovery               | 未処理ファイルの復旧       |
| Idempotency            | 安全な再試行               |
| Grace Period           | 誤削除防止                 |
| Fail-safe              | 不確実な状態でのデータ保護 |

## 4. 今回の成果

- LocalとSupabaseを共存させる構造を構築した。
- 添付ファイルの保存と表示を分離した。
- 編集時のファイル管理を整理した。
- Pending Journalによる永続的な追跡を導入した。
- F5や強制終了後のRecoveryを設計・実装した。
- DB確認失敗時にデータを保護する方針を確立した。

## 5. 今後の確認事項

以下は追加検証・改善の候補である。

- 複数タブ間のRecovery競合。
- ServiceレベルのPromise Dedupe。
- ファイル作成とPending記録の間の障害。
- 保存先フォルダ変更時の安全性。
- DB参照確認と物理削除の間の競合。
- 実際の権限状態に応じたRecovery。

## 6. 一行まとめ

Local-firstとは保存場所の変更ではなく、
ファイルの生成から最終削除までを安全に管理する
アーキテクチャである。
