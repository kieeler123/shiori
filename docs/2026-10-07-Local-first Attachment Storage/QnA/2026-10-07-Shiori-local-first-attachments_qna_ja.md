# 2026-10-07 Shiori — 質問と回答

## Q01. なぜLocal-firstへ変更したのか？

<details>
<summary>回答を見る</summary>

添付ファイルの増加によるSupabase Storageの使用量を
抑えるためである。

ただし、認証やDBまでローカルへ移行する必要はない。
Supabaseの既存機能を維持しながら、
ファイルの保存場所を分離した。

</details>

## Q02. ブラウザから任意のローカルパスへ保存できるか？

<details>
<summary>回答を見る</summary>

できない。

File System Access APIを利用し、
ユーザーが明示的に選択して許可したフォルダを操作する。

これはブラウザのセキュリティ制約によるものである。

</details>

## Q03. なぜDirectory HandleをIndexedDBへ保存するのか？

<details>
<summary>回答を見る</summary>

再読み込み後も選択したフォルダを復元するためである。

ただし、Handleが存在することと、
現在アクセス権限があることは別問題である。

queryPermission()などによる権限確認が必要になる。

</details>

## Q04. 既存のSupabase添付ファイルはどう扱うのか？

<details>
<summary>回答を見る</summary>

既存ファイルはそのまま維持する。

storageTypeが存在しない場合は、

attachment.storageType ?? "supabase"

として扱う。

これにより既存データとの後方互換性を維持できる。

</details>

## Q05. Localファイルはどのように表示するのか？

<details>
<summary>回答を見る</summary>

File System Access APIでFileを取得し、
URL.createObjectURL()でBlob URLを生成する。

UIは生成されたURLを利用してファイルを表示する。

</details>

## Q06. ログを通常削除すると添付ファイルも消えるのか？

<details>
<summary>回答を見る</summary>

消えない。

通常削除はゴミ箱への移動であり、
ログを復元する可能性があるためである。

物理削除は完全削除時に行う方針とした。

</details>

## Q07. 編集をキャンセルした場合はどうなるか？

<details>
<summary>回答を見る</summary>

現在の編集セッションで新しく作成したファイルだけを
Rollbackする。

編集前から存在する添付ファイルは削除しない。

</details>

## Q08. なぜPending Journalが必要なのか？

<details>
<summary>回答を見る</summary>

React stateやuseRefはメモリ上の情報である。

F5やブラウザ強制終了によって失われるため、
ディスク上に残ったファイルを追跡できなくなる。

IndexedDBにPending Recordを保存することで、
次回起動時にも状態確認が可能になる。

</details>

## Q09. Pending Recordは必ず孤立ファイルを意味するか？

<details>
<summary>回答を見る</summary>

いいえ。

DB保存が成功した直後にブラウザが終了し、
Pending解除だけが完了していない可能性がある。

Pendingとは削除対象ではなく、状態確認対象である。

</details>

## Q10. Recoveryは削除対象をどう判定するのか？

<details>
<summary>回答を見る</summary>

shiori_items.attachmentsを確認する。

- DB参照あり：保持する。
- DB参照なしと確認できた場合：削除する。
- DB確認失敗：保持して再試行する。

</details>

## Q11. DB確認に失敗した場合は？

<details>
<summary>回答を見る</summary>

ファイルを削除しない。

確認できない状態と参照が存在しない状態を
明確に区別する必要がある。

これがFail-safe設計の基本である。

</details>

## Q12. なぜゴミ箱のログも参照確認に含めるのか？

<details>
<summary>回答を見る</summary>

ゴミ箱のログは復元可能である。

is_deleted = trueであっても、
添付ファイルを正常に参照しているためである。

</details>

## Q13. なぜNotFoundErrorを成功として扱うのか？

<details>
<summary>回答を見る</summary>

削除の目的は対象ファイルが存在しない状態にすることである。

正しい削除対象がすでに存在しない場合、
目的は達成されている。

これにより削除処理を冪等にできる。

</details>

## Q14. Grace Periodはなぜ必要なのか？

<details>
<summary>回答を見る</summary>

作成直後のPendingファイルは、
まだ編集中である可能性がある。

一定時間Recovery対象から除外することで、
早すぎる削除を防止する。

ただし、Grace Periodだけではすべての競合を防げない。

</details>

## Q15. なぜApp.tsxでRecoveryを直接実行しないのか？

<details>
<summary>回答を見る</summary>

認証状態が確定する前にDB参照確認を実行すると、
適切なユーザー情報を利用できない可能性がある。

RequireAuthOutlet内で認証完了後に実行する方が安全である。

</details>

## Q16. なぜBlob URLを解放する必要があるのか？

<details>
<summary>回答を見る</summary>

Blob URLはブラウザ内のリソースを参照している。

不要になったURLをURL.revokeObjectURL()で解放し、
リソースが不必要に保持されることを防ぐ。

ただし、表示中のURLを早すぎる段階で解放してはいけない。

</details>

## Q17. IndexedDB Migrationで既存storeを保持する理由は？

<details>
<summary>回答を見る</summary>

新しい機能を追加する際に、
既存のDirectory Handleを失わないためである。

Version 2ではhandlesを維持し、
pending-attachmentsを追加する。

</details>

## Q18. 編集Transactionとは何か？

<details>
<summary>回答を見る</summary>

保存、キャンセル、失敗に応じて、
新規作成ファイルを適切に保持または整理する仕組みである。

DBとローカルファイルシステムは
単一の原子的Transactionではない。

そのためPending JournalやRollbackが必要になる。

</details>

## Q19. Promise Dedupeとは何か？

<details>
<summary>回答を見る</summary>

同じRecovery処理が実行中であれば、
新しい処理を開始せず既存のPromiseを共有する方式である。

同一Service内の重複実行を減らせる。

ただし、別タブ間の排他制御とは異なる。

今回の記録では設計方針として扱う。

</details>

## Q20. なぜ絶対パスではなく相対パスを保存するのか？

<details>
<summary>回答を見る</summary>

特定のドライブやOSへの依存を減らすためである。

選択したRoot Directoryを基準として、
相対パスから対象ファイルを解決する。

ただし、正しいRoot Directoryであることの確認も重要である。

</details>

## 結論

Recoveryの最重要原則は、
判断できない場合に削除せず、保持して再試行することである。
