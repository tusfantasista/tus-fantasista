# FESTA60 内部集計
Node 24 で `node --test test.mjs`。テストは合成データのみ。既存のPagesや本番DBのスキーマを変更しない。

## 境界
- collector は毎日22:40 UTC（翌日07:40 JST）のCronのみ。HTTP入口なし。D1バインドは技術的には書込もできるため、固定SELECTとコードレビューで制御する。FESTA専用Stripeアカウントで制限キーの Charges、Invoices、Invoice Payments、Balance Transactions、Payouts の読取に必要な権限だけを付ける。一般秘密鍵は拒否。請求書と追加決済を決済IDで照合。出力は schema.mjs の数値だけ。口座全体の振込・別建て手数料はFESTA限定の金額と区別。
- APIは専用KVの最新集計だけを読む。D1・Stripeのバインドなし。KVバインド自体は書込も可能。両環境でKVを共有しない。署名対象は GET、ホスト、/v1/summary、Unix秒の改行結合。64文字のランダムな小文字16進文字列をUTF-8鍵としてHMAC-SHA256。時刻差45秒以内のみ。署名が漏れた場合、この短い期間は同じGETを再送可能。HTTPS限定。API鍵を失効するには鍵を変更するか公開を停止する。集計は2時間で期限切れ。リクエスト・秘密・明細をアプリログに残さない。運用ログの閲覧権限も制限する。
- 失敗時は古い集計を更新しない。StripeとD1の取得は同時トランザクションではない。時刻境界の差、未分類、手動入金、重複は要照合。自動消込や返金は行わない。

## 外部公開しない結合試験
今回のテストには通常API設定を使わず、staging/config.mjs で独立構成を作る。両Workerで workers.dev とプレビューURLを無効にし、Service Binding だけで接続する。専用D1 festa-metrics-fixtures-staging に staging/fixture.sql の架空データだけを投入。既存の本番・ステージングDBには適用しない。両Workerに同じ一時署名鍵を使う。実Stripeキーは渡さない。staging/stripe-fixture.mjs は請求書経由を含む模擬決済。テストは node --test test.mjs staging/test.mjs で実行。

node staging/config.mjs 新規D1のUUID 専用KVのID 1時間以内の失効Unix秒 で *.staging.local.jsonc を作成。署名鍵はファイルに保存せずCLIの暗号化Secrets経由で注入する。API、collectorの順にデプロイする。時刻限定のCronで実行し、KVの verification に合格時の集計値・応答コードのみを24時間保持。結果確認後は試験トリガーを解除する。既存の自動更新へ模擬データを渡さない。

## 本番用の参考設定（別途承認が必要）
専用KVと本番D1を指定する configure.mjs production は外部向けAPIを生成するため、今回のテストでは使用禁止。collectorにSTRIPE_READ_KEY、APIにSUMMARY_KEYを個別に設定する。
本番APIのホスト名（例 festa-metrics-api.example.workers.dev）のみを、台帳正本の scripts/metrics.host に改行1行で設定。Macのキーチェーンに `/usr/bin/security add-generic-password -s FESTA60-Metrics-Read -a 実際のホスト名 -w` でAPI鍵のみ対話入力。API鍵ではD1やStripeへ接続できない。キーチェーンのアクセス許可を全アプリに付けない。正本で `node scripts/client.mjs` を朝の有効期間に検証。設定撤回時はAPIとCronを停止し、専用Secrets・キーチェーン項目を失効させる。

## 30日間の日別集計

archive.mjs は外部URLなし、既存の集計用KVだけをバインドする。毎日08:01、08:16、08:46、09:16（日本時間）に実行する。UTCの指定は 1,16,46 23 * * * と 16 0 * * * 。07:40以降の当日分だけを有効時間内に検査する。日付ごとの初回保存から30日で消去し、再試行で延長しない。公開集計の障害時は検証済みの内部集計を保護して次回に再試行する。D1への直接接続や追加の決済キーは不要。

api.mjs の GET /v1/archive/YYYY-MM-DD は既存の認証と失効時刻を継承し、署名には日付を含める。通常の /v1/summary の2時間制限を維持する。既存のMacキーチェーンからのみ署名する archive-client.mjs をMacの日次処理に配置する。利用開始日が記録されるまで履歴取得は無効。検証日と復帰後の取込日を区別し、過去値を今日の実績に使わない。

テストは node --test test.mjs staging/test.mjs archive.test.mjs 。クラウド試験では staging/archive-check.mjs を独立した非公開の一時スケジュールで実行し、テスト専用KVと合成データだけを使う。試験データは1時間以内で失効する。停止時は新設した保存ジョブのトリガーだけを外し、APIを変更前のバージョンに戻す。既存の集計と公開サイトの設定は維持する。
