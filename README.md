# Native Trial

iPhone のネイティブ機能を Capacitor から試すための、小さな実験用アプリ。

- アラーム（AlarmKit。iOS 26 以上）。秒まで指定する予約は自作のプラグイン（`plugins/exact-alarm`）
- 静かなプッシュ通知でアラームの予約を直す拡張（`ios/App/PushSync`）と、送る道具（`tools/push.mjs`）。有料の Apple Developer Program が要る
- アプリが入れた予約を、別のプログラムから見て消せるかを試すウィジェット（`ios/App/AlarmWidget`）
- 間を空けて続けて鳴るアラームと、ロック画面の「止める」「開く」（`ios/App/App/SeriesAlarm.swift`）・予約の上限・入れ直した後に端末の中の記録が残るか
- ローカル通知（アラームと比べる用）
- 触覚フィードバック

GitHub Actions（`.github/workflows/build-ios.yml`）が未署名の `.ipa` を作る。端末に入れるには、自分で署名する必要がある。

```bash
npm ci
npm run build
npm run cap:sync
```
