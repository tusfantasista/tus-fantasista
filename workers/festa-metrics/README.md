# FESTA60 内部集計
Node 24 で `node --test test.mjs`。テストは合成データのみ。既存のPagesや本番DBのスキーマを変更しない。

## 境界
- collector は毎日22:40 UTC（翌日07:40 JST）のCronのみ。HTTP入口なし。D1バインドは技術的には書込もできるため、固定SELECTとコードレビューで制御する。FESTA専用Stripeアカウントで制限キーの Charges、Invoices、Invoice Payments、Balance Transactions、Payouts の読取に必要な権限だけを付ける。一般秘密鍵は拒否。請求書と追加決済を決済IDで照合。出力は schema.mjs の数値だけ。口座全体の振込・別建て手数料はFESTA限定の金額と区別。
- APIは専用KVの最新集計だけを読む。D1・Stripeのバインドなし。KVバインド自体は書込も可能。両環境でKVを共有しない。署名対象は GET、ホスト、/v1/summary、Unix秒の改行結合。64文字のランダムな小文字16進文字列をUTF-8鍵としてHMAC-SHA256。時刻差45秒以内のみ。署名が漏れた場合、この短い期間は同じGETを再送可能。HTTPS限定。API鍵を失効するには鍵を変更するか公開を停止する。集計は2時間で期限切れ。リクエスト・秘密・明細をアプリログに残さない。運用ログの閲覧権限も制限する。
- 失敗時は古い集計を更新しない。StripeとD1の取得は同時トランザクションではない。時刻境界の差、未分類、手動入金、重複は要照合。自動消込や返金は行わない。

## 環境ごとの設定
1. ステージングは合成データのD1（application_plan_upgradesを含む）とStripeテスト専用。環境別に空の専用KVを用意する。既存DBのコピーや本番キーをステージングへ持ち込まない。
2. このディレクトリで `node configure.mjs staging KVのID D1のUUID 鍵の失効Unix秒`。発行する2つの *.local.toml をレビューする。テスト後、承認を得た本番用には production を指定する。テンプレートそのものは未設定で動かない。
3. Cloudflareの暗号化Secretsにcollector専用 STRIPE_READ_KEY とAPI専用 SUMMARY_KEY を別々に登録する。例として `wrangler secret put SUMMARY_KEY --config api.staging.local.toml` を対話入力で使う。先に各サービスの初期作成が必要なら設定済みtomlでデプロイし、秘密が未設定のまま応答を拒否することを確認する。秘密をチャットやファイルに置かない。
4. 各設定で `wrangler deploy --config collector.staging.local.toml` と `wrangler deploy --config api.staging.local.toml`。APIだけにworkers.devを有効化。Cronの成功後、未署名401、署名済み200、明細なし、期限切れ503を確認。APIからcollectorを起動する機能はない。テスト後に本番の明示承認を得る。本番ではファイル名も production に替える。
5. 本番APIのホスト名（例 festa-metrics-api.example.workers.dev）のみを、台帳正本の scripts/metrics.host に改行1行で設定。Macのキーチェーンに `/usr/bin/security add-generic-password -s FESTA60-Metrics-Read -a 実際のホスト名 -w` でAPI鍵のみ対話入力。API鍵ではD1やStripeへ接続できない。キーチェーンのアクセス許可を全アプリに付けない。正本で `node scripts/client.mjs` を朝の有効期間に検証。設定撤回時はAPIとCronを停止し、専用Secrets・キーチェーン項目を失効させる。
