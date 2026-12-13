# 2026-10-07 Shiori — 開発日誌

## 1. 基本情報

- Date: 2026-10-07
- Project: Shiori
- Topic: Local-first Attachment Storage
- Category: Architecture / Storage / Recovery
- Status: 基本構造の実装と追加設計

## 2. 開発背景

Shioriでは添付ファイルの保存先として
Supabase Storageを利用していた。

しかし、長期的に学習記録や画像、PDFなどが増えると、
クラウドストレージの使用量も増加する。

そこで、新規添付ファイルをローカルディスクへ保存し、
Supabaseは認証とDB、メタデータ管理に利用する
Local-first構造へ変更することにした。

## 3. ブラウザのファイルアクセス制約

ブラウザはユーザーのローカルディスクを
自由に操作できない。

そのためFile System Access APIを利用し、
ユーザーが保存先フォルダを選択する方式を採用した。

選択したFileSystemDirectoryHandleはIndexedDBへ保存する。

ただし、Handleを復元できることと、
ファイル操作の権限があることは別問題である。

queryPermission()とrequestPermission()の
役割を分離する必要があると確認した。

## 4. 相対パスの採用

DBに絶対パスを保存すると、
特定のドライブや保存環境に依存してしまう。

そのため以下の形式を採用した。

attachments/YYYY/MM/DD/<UUID>.<extension>

選択されたRoot Directoryを基準として
ファイルを解決する構造にした。

## 5. 既存データとの互換性

すでにSupabase Storageに保存されているファイルを
一括移行する必要はないと判断した。

storageTypeを追加し、LocalとSupabaseを共存させた。

旧データについてはstorageTypeが存在しない場合、
Supabaseとして解釈する。

この方式により既存の学習記録を維持しながら、
新規ファイルの保存方式だけを変更できる。

## 6. Attachment Resolver

保存先ごとにUIの処理を分けると、
複数画面で同じ判定が必要になる。

そこで共通Resolverを構築した。

- Supabase: Signed URL
- Local: Blob URL

Localファイルの表示にはURL.createObjectURL()を使用し、
不要になったURLはURL.revokeObjectURL()で解放する。

UIと物理ストレージを分離することで、
表示処理の保守性を高めることを目指した。

## 7. ゴミ箱と物理削除

通常削除時に添付ファイルまで削除すると、
ログを復元してもファイルを復元できない。

そのため通常削除ではファイルを保持し、
完全削除時に物理削除する方針とした。

また、すでに削除済みのファイルに対して
NotFoundErrorが発生する場合を確認した。

正しい対象が存在しない状態は削除の目的を
達成しているため、成功として扱うようにした。

## 8. 編集Transaction

編集時には、既存添付ファイルと
新しく作成した添付ファイルを区別する必要がある。

保存成功時は使用中のファイルを保持する。

保存前に外した新規ファイルは整理する。

キャンセル時は現在の編集セッションで
作成したファイルのみRollbackする。

既存ファイルを誤って削除しないことが重要である。

## 9. メモリ状態の限界

createdAttachmentsRefなどのメモリ情報は、
F5やブラウザ強制終了によって失われる。

一方、ローカルディスクに作成したファイルは残る。

その結果、どのファイルが正常保存されたのか、
どのファイルが未処理なのか判断できなくなる。

Reactの状態管理だけでは、
ブラウザ終了後のファイル管理を解決できないと分かった。

## 10. IndexedDB Version 2

既存のshiori-local-storageをVersion 2へ更新した。

handles storeを維持しながら、
pending-attachments storeを追加した。

Localファイル作成直後にPending Recordを保存し、
正常保存やRollbackが完了した後に解除する。

Persistent Pending Journalによって、
次回起動時にも未処理ファイルを追跡できる。

## 11. Crash Recovery

Pending Recordが存在するからといって、
ファイルを直ちに削除してはいけない。

DB保存成功直後にブラウザが終了し、
Pending解除だけが失敗した可能性がある。

そこでshiori_items.attachmentsを確認する。

参照されている場合はファイルを保持し、
Pending Recordのみ解除する。

参照されていないことを確認できた場合のみ、
Localファイルを削除する。

削除成功後にPending Recordを解除する。

## 12. Fail-safe設計

DB確認失敗を参照なしとして扱うと、
正常なファイルを削除する危険がある。

そのため以下の場合は安全側に残す。

- DB参照確認失敗
- Localフォルダ権限不足
- ファイル削除失敗

ファイルとPending Recordを保持し、
後で再試行できる状態にする。

## 13. ゴミ箱とGrace Period

ゴミ箱のログも正常な参照として扱う。

is_deleted = trueであっても、
復元可能なログの添付ファイルは保持する。

また、作成直後のPendingファイルは
まだ編集中である可能性がある。

Grace Periodを設けて、
早すぎるRecoveryを防止する。

## 14. 自動Recoveryの実行位置

App.tsxから無条件に実行すると、
認証状態が確定する前にDB確認が行われる可能性がある。

そのためRequireAuthOutlet内で、
認証完了後にRecoveryを実行する構造にした。

LocalAttachmentRecoveryRunnerを利用し、
Background処理として実行する。

Recovery失敗によってアプリの画面表示を
妨げないことも重要な設計判断であった。

## 15. 重複実行対策

ReactのuseRefだけに依存するのではなく、
Service層で実行中のPromiseを共有する
Dedupe構造を検討した。

これは今回の設計方針であり、
実装完了としては扱わない。

## 16. 今日学んだこと

- ファイル保存とメタデータ管理は分離できる。
- Directory HandleとPermissionは異なる。
- Reactのメモリ状態には永続性がない。
- Pendingは削除対象ではなく確認対象である。
- DBとローカルファイル操作は単一Transactionではない。
- 冪等性はRecoveryと再試行に重要である。
- Fail-safe設計では不確実な状態を安全側に残す。

## 17. 今後の課題

以下は追加検証の候補である。

- 複数タブ間のRecovery競合。
- ServiceレベルのPromise Dedupe。
- ファイル作成とPending記録の間の障害。
- Root Directory変更時の安全性。
- DB参照確認と物理削除の間の競合。
- 権限不足からの再試行。

## 18. 振り返り

最初は添付ファイルの保存場所を
Supabaseからローカルへ変更する作業だと考えていた。

しかし実際には、保存、表示、編集、キャンセル、
ゴミ箱、完全削除、F5、強制終了、復旧までを
一つのライフサイクルとして設計する必要があった。

Local-firstとは単にローカルへ保存することではない。

ファイルが生成されてから最終的に削除されるまで、
その状態に責任を持つアーキテクチャである。

## 19. コミットメッセージ案

feat: introduce local-first attachment storage and crash recovery

日本語:

Local-first添付ファイル保存とCrash Recoveryの基盤を構築

※ コミットメッセージ案であり、
実際のGitコミットを確認したものではない。
