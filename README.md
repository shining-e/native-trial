# Native Trial

iPhone のネイティブ機能を Capacitor から試すための、小さな実験用アプリ。

- アラーム（AlarmKit。iOS 26 以上）。秒まで指定する予約は自作のプラグイン（`plugins/exact-alarm`）
- ローカル通知（アラームと比べる用）
- 触覚フィードバック

GitHub Actions（`.github/workflows/build-ios.yml`）が未署名の `.ipa` を作る。端末に入れるには、自分で署名する必要がある。

```bash
npm ci
npm run build
npm run cap:sync
```
