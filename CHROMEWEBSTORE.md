# Chrome Web Store Listing — Chatworkaround

> Last Updated: 2026-12-17

## Store Listing

**Extension Name**
Chatworkaround

**Short Description** (`src/manifest.json` `"description"` — 74 / 132 chars)
```
Chatworkを和モダンな配色に整える拡張機能。ダークモードやカスタムテーマ、社外チャットの誤送信防止、読みやすい日本語フォント調整に対応しています。
```

**Detailed Description** (Plain Text — copy-paste directly into Chrome Web Store)
```
毎日のChatworkを、目が疲れにくく集中しやすい「和モダン」デザインに整える非公式カスタマイズ拡張機能です。配色テーマや文字表示の最適化、社外チャットでの誤送信防止、キーボード操作の強化により、日々の業務コミュニケーションを快適にします。

【主な機能】
・ダークモードと6種類の和モダンテーマ
  日本の伝統色をモチーフにした目に優しい6種類の配色テーマを搭載し、OS設定に合わせたライト／ダークの自動切替に対応しています。文字色や背景色など4色を選んで、自分好みの配色を作ることもできます。

・社外チャットの誤送信防止
  組織外ユーザーが参加しているチャットでは入力欄に警告バッジと枠線を表示し、宛先間違いによる誤送信を防ぎます。全体宛ての連絡や自分宛てのメンション、期限切れのタスクもひと目で判別しやすくなります。

・画面のノイズ軽減
  使わないビデオ通話ボタンの非表示や、アニメーション絵文字を落ち着いた静止表示へ切り替える設定に対応し、業務に集中しやすい画面を保てます。和紙テクスチャの有無や強さも好みに合わせて調整できます。

・読みやすい文字表示の調整
  長文でも目が疲れにくい複数の日本語書体へ切り替えられるほか、文字サイズ・行間・メッセージの表示幅をスライダーで細かく調整できます。

・レイアウト調整とショートカット
  チャット一覧の左右反転やパネル幅・余白の調整に対応しています。キーボードショートカットでの素早いチャット移動（Ctrl+K）や集中モード（Ctrl+\）、コードブロックのワンクリックコピーも備えています。

【使い方】
1. 拡張機能を追加後、Chatwork（chatwork.com）を開きます。
2. ブラウザ右上のツールバーから「Chatworkaround」アイコンをクリックします。
3. テーマ、表示モード、フォント、各種設定を好みに合わせて調整すると即座に反映されます。

【プライバシーについて】
・Chatwork上のメッセージ内容、アカウント情報、ファイル等を外部サーバーへ収集・送信することは一切ありません。
・設定内容はブラウザの同期ストレージに保存され、同じGoogleアカウントの端末間で引き継ぐことができます。
・外部Webフォントを選択した場合のみ、フォントデータの取得のために配信サーバーへ通信を行います。

【サポート・ご注意】
・本拡張機能はChatwork公式の製品ではありません。
・不具合のご報告や機能のご要望は、GitHubリポジトリのIssuesよりお知らせください。
https://github.com/whalderman/chatworkaround
```

**Category**
Productivity（仕事効率化）

**Single Purpose**
Chatwork Webアプリの見た目（テーマ・ダークモード・日本語フォント・レイアウト余白）と操作性（誤送信警告・ショートカット・集中モード）をユーザーが好みに合わせてカスタマイズする。

**Primary Language**
Japanese（日本語）

---

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | [icon-128.png](assets/icons/icon-128.png) |
| Screenshot 1 [REQUIRED] | 1280×800 JPEG | ✅ Ready | [screenshot-1-hero.jpg](store-assets/screenshot-1-hero.jpg) |
| Screenshot 2 | 1280×800 JPEG | ✅ Ready | [screenshot-2-safety.jpg](store-assets/screenshot-2-safety.jpg) |
| Screenshot 3 | 1280×800 JPEG | ✅ Ready | [screenshot-3-themes.jpg](store-assets/screenshot-3-themes.jpg) |
| Screenshot 4 | 1280×800 JPEG | ✅ Ready | [screenshot-4-fonts.jpg](store-assets/screenshot-4-fonts.jpg) |
| Screenshot 5 | 1280×800 JPEG | ✅ Ready | [screenshot-5-shortcuts.jpg](store-assets/screenshot-5-shortcuts.jpg) |
| Small Promo Tile | 440×280 JPEG | ✅ Ready | [promo-small-440x280.jpg](store-assets/promo-small-440x280.jpg) |
| Marquee Promo Tile | 1400×560 JPEG | ✅ Ready | [promo-marquee-1400x560.jpg](store-assets/promo-marquee-1400x560.jpg) |

---

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | `permissions` | ユーザーが選択したテーマ、表示モード、日本語フォント、文字サイズ、レイアウト設定を保存し、複数端末間で同期するために使用します。 |
| `https://fonts.googleapis.com/*` | `host_permissions` | 日本語Webフォント設定のスタイル定義を取得するために使用します。 |
| `https://fonts.gstatic.com/*` | `host_permissions` | 上記Webフォントのフォントファイル本体を安全に取得・キャッシュしてChatwork画面へ適用するために使用します。 |
| `https://www.chatwork.com/*`, `https://kc.chatwork.com/*` | `content_scripts` | ChatworkのWebアプリ画面に対してのみ、ユーザー設定に基づくUIテーマ・フォント・補助ショートカットを適用するために使用します。 |

---

## Privacy & Data Use

### Data Collection
**Does the extension collect user data?** No

- Chatworkのメッセージ本文、宛先、アカウント情報、閲覧履歴などを外部サーバーへ収集・送信・販売することはありません。
- ユーザー設定のみをブラウザのストレージ（`chrome.storage.sync`）に保存します。

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

---

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-17 | Initial Chrome Web Store listing & Hero #1 asset | Rejected (Yellow Argon) |
| 1.0.1 | 2026-12-17 | Updated `manifest.json` short description, removed font/brand keyword list and repetitive bullets, and updated Screenshot #4 | Ready to resubmit |

---

## Rejection History

| Date | Reference | Reason | Fix Applied |
|------|-----------|--------|-------------|
| 2026-12-17 | Yellow Argon | Keyword Spam in Japanese description (`"BIZ UDPゴシック、Zen Kaku Gothic New、IBM Plex Sans JP、LINE Seed JP、明朝体、Google Fonts"`) | Replaced third-party font/brand list with natural Japanese prose, removed redundant bullet section, and updated `screenshot-4-fonts.jpg` copy. |
