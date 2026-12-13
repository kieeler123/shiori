# 問題と解答 — 完全削除基盤と RPC 検証

2026-12-13

## Q1. 完全削除の基盤の要点と検証範囲は？

<details><summary>解答と解説</summary>

既存のごみ箱経路は新しいジョブ処理を迂回する。新 Core は添付なしのみを処理し、UI には未接続。

</details>

## Q2. API エラーの要点と検証範囲は？

<details><summary>解答と解説</summary>

ApiError に status と code を保持し、404 と DELETION_JOB_NOT_FOUND が一致する場合のみジョブなしと扱う。

</details>

## Q3. 冪等性の要点と検証範囲は？

<details><summary>解答と解説</summary>

完了済みジョブは再削除しない。応答消失後は状態を再取得する。

</details>

## Q4. ロック順序の要点と検証範囲は？

<details><summary>解答と解説</summary>

Prepare は投稿を先にロックする。改善 Finalize も投稿→ジョブの順にロックし状態を再検査する。実際の並行性検証は未完了。

</details>

## Q5. 原子性の要点と検証範囲は？

<details><summary>解答と解説</summary>

トリガーで完了 UPDATE を失敗させ、投稿削除もロールバックされることを確認した。

</details>

## Q6. 添付ファイル検証の要点と検証範囲は？

<details><summary>解答と解説</summary>

元 ID と完了 ID の一致、重複、件数、DELETED/PRESERVED を検査する。物理ファイル削除の証明ではない。

</details>

## Q7. 権限境界の要点と検証範囲は？

<details><summary>解答と解説</summary>

authenticated が RPC を直接実行できるため Fastify の検査だけでは虚偽報告を防げない。権限変更は未実施。

</details>

## Q8. ローカルストレージの要点と検証範囲は？

<details><summary>解答と解説</summary>

誤ったルートでもファイルなしと判定され得る。ルート識別と共有参照の競合対策が必要。

</details>

## Q9. PGliteの要点と検証範囲は？

<details><summary>解答と解説</summary>

Docker なしでメモリ上の PostgreSQL を構築。最小スキーマと模擬 auth.uid() を使うため本番 RLS 検証とは異なる。

</details>

## Q10. ロールバック SQLの要点と検証範囲は？

<details><summary>解答と解説</summary>

pg_get_functiondef の結果が JSON 配列で保存され 42601 が発生。rollback_sql を抽出し戻り型を public で修飾した。

</details>

## Q11. 型安全性の要点と検証範囲は？

<details><summary>解答と解説</summary>

AuthPanel の既存 any 2 箇所を unknown とプロパティ検査に変更し、未使用 useNavigate を削除した。

</details>

## Q12. 実行環境の要点と検証範囲は？

<details><summary>解答と解説</summary>

PowerShell ラッパーで npx が Executable を要求し E404 が発生。詳細な束縛原因は未確定で、直接実行に切り替えた。

</details>

## Q13. ビルドと Gitの要点と検証範囲は？

<details><summary>解答と解説</summary>

Vite 1201 モジュール、JS 1826.17 kB/gzip 539.05 kB。500 kB 警告は残る。API 型検査は通過、API ビルドとコミットは未確認。

</details>
