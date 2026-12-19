<p align="center">
  <img src="assets/icons/icon-128.png" width="88" height="88" alt="Chatworkaround icon" />
</p>

<h1 align="center">Chatworkaround</h1>

<p align="center">
  <strong>社外チャットの誤送信を防ぎ、毎日のChatworkを目が疲れにくい「和モダン」画面へ。</strong><br />
  無料・オープンソース（MIT）・データ収集ゼロの非公式Chrome拡張機能。
</p>

<p align="center">
  <!-- TODO: Replace <EXTENSION_ID> with your live Chrome Web Store ID and uncomment:
  <a href="https://chromewebstore.google.com/detail/chatworkaround/<EXTENSION_ID>">
    <img src="https://img.shields.io/badge/Chrome_Web_Store-Add_to_Chrome-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Chrome ウェブストアで追加" />
  </a>
  -->
  <img src="https://img.shields.io/badge/Chrome-149%2B-34A853?style=flat-square&logo=googlechrome&logoColor=white" alt="Chrome 149+" />
  <img src="https://img.shields.io/badge/Permissions-storage%20only-2ea88a?style=flat-square" alt="Permissions: storage only" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-555555?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <img src="store-assets/screenshot-1-hero.jpg" alt="Chatworkaround ヒーロー画面（ダークモード・和モダンUI）" />
</p>

---

## こんな悩みをまとめて解決します

| 毎日のストレス | Chatworkaround の解決策 |
| --- | --- |
| **社外チャットにうっかり誤送信しそう** | 組織外ユーザーがいるルームでは、入力欄に警告バッジと枠線を表示して送信前に気づかせます。全体宛て・自分宛てメンション・期限切れタスクもひと目で判別できます。 |
| **白すぎる画面で目が疲れる** | OS連動のライト／ダーク自動切替と、日本の伝統色をベースにした**6つの和モダンテーマ**を搭載。4色選ぶだけで自分専用の配色も自動生成できます。 |
| **長文が読みにくく、画面がごちゃつく** | 高視認性日本語フォントへの切替、文字サイズ・行間・本文幅の微調整、使わないビデオ通話ボタンの非表示、動く絵文字の静止化に対応。 |
| **ルーム移動や画面共有がわずらわしい** | `Ctrl+K` / `⌘K` でルームへ瞬時に移動、`Ctrl+\` / `⌘\` で集中モードへ切替。画面共有時に便利な「会社名・自分の名前を隠す」トグルも備えています。 |

---

## スクリーンショット

### 社外チャットの誤送信防止
![社外チャット誤送信防止の警告表示](store-assets/screenshot-2-safety.jpg)

### 6つの和モダンテーマ＋カスタム4色
![6種類の和モダンカラーテーマとダークモード](store-assets/screenshot-3-themes.jpg)

- **墨と和紙** (`sumi`) — 墨色 × 朱色
- **藍染インディゴ** (`aizome`) — 深藍 × 白磁
- **檜と苔** (`hinoki`) — 深緑 × 抹茶
- **モノクローム墨** (`monochrome`) — 無彩色 × 和紙
- **狐琥珀** (`kitsune`) — 温かみのある灯り
- **浅葱青磁** (`asagi`) — 青磁 × 鉱物グレー
- **カスタム** — 背景・文字・プライマリ・アクセントの4色から自動生成（明暗反転・プリセット取込対応）

### 読みやすい日本語タイポグラフィ
![日本語フォントと読みやすさ調整](store-assets/screenshot-4-fonts.jpg)

システム標準のほか、`BIZ UDPゴシック`・`Zen Kaku Gothic New`・`IBM Plex Sans JP`・`LINE Seed JP`・明朝体、およびローカル／Google Fontsの任意フォント指定に対応。文字サイズ（`13px–17px`）・行間（`1.45–1.9`）・メッセージ幅（`36ic–66ic` / 全幅）・表示密度（ゆったり／コンパクト）をスライダーで即座に調整できます。

### キーボード操作・集中モード
![キーボードショートカットと集中モード](store-assets/screenshot-5-shortcuts.jpg)

| ショートカット | 動作 |
| --- | --- |
| `Ctrl+K` / `⌘K` | クイックルーム切替パレットを開く |
| `Ctrl+\` / `⌘\` | 集中モード（Zenモード）を切替 |
| `Alt+]` | 右パネルの表示／非表示を切替 |
| `/` | ヘッダー検索バーにフォーカス |
| `i` | メッセージ入力欄にフォーカス |

---

## その他の細かな気配り

- **ノイズ削減**：ビデオ通話ボタンの非表示、動く絵文字の静止絵文字への置換
- **プライバシー保護（画面共有向け）**：相手・自分の会社名やヘッダーの名前をワンクリックで非表示
- **レイアウト調整**：チャット一覧の左右反転、カラム幅（スリム／標準／ワイド）、パネル余白・角丸、和紙テクスチャの強さ調整
- **アクセシビリティ**：`prefers-reduced-motion` / `prefers-reduced-transparency` / `prefers-contrast: more` / `forced-colors: active` を尊重

---

## セキュリティ・プライバシー（業務利用でも安心）

会社のChatworkに非公式拡張機能を入れるのが不安な方のために、最小権限と透明性を徹底しています。

- **要求する権限は `storage` のみ**（`host_permissions` は一切なし）
- **対象は `www.chatwork.com` / `kc.chatwork.com` のみ**
- **データ収集・外部送信ゼロ**：メッセージ内容・宛先・アカウント情報・閲覧履歴を外部サーバーへ送ることはありません
- **設定は `chrome.storage.sync` に保存**され、同じGoogleアカウントの端末間で同期されます
- **外部通信は任意フォント利用時のみ**：外部Webフォントを選択した場合に限り、配信サーバーからフォントデータを取得します（認証情報なし）
- **MITライセンスのオープンソース**：すべてのソースコードをこのリポジトリで確認できます

> ※ Chatworkaround は Chatwork の非公式拡張機能です。Chatwork株式会社とは関係ありません。

---

## 使い方

1. Chrome ウェブストアで「**Chatworkaround**」を追加します。
2. [Chatwork](https://www.chatwork.com/) を開きます。
3. ツールバー右上の Chatworkaround アイコンをクリックすると、テーマ・フォント・各種設定がその場で反映されます。

不具合報告や機能要望は [Issues](../../issues) からお気軽にどうぞ。

---

## English Summary

**Chatworkaround** is a free, open-source (MIT) Chrome extension that helps Chatwork users avoid sending messages to external rooms by mistake while replacing the harsh default UI with a calm Japanese-modern dark/light workspace.

- **Mis-send protection**: Visual warning badge and border in rooms with external users, clearer mentions, and overdue task cues.
- **6 curated light/dark themes + custom 4-color generator**: `sumi`, `aizome`, `hinoki`, `monochrome`, `kitsune`, `asagi`, and OS auto-switching.
- **Japanese reading ergonomics**: Local bundled variable `Inter` & `JetBrains Mono`, CSP-proof dynamic CJK font presets (`BIZ UDPGothic`, `Zen Kaku Gothic New`, `IBM Plex Sans JP`, `LINE Seed JP`, Mincho, or custom local/Google Fonts), font size, line height, and `ic`-unit measure sliders.
- **Focus & screen-share helpers**: `Ctrl/Cmd+K` quick room switcher, `Ctrl/Cmd+\` Zen mode, `Alt+]` right-rail toggle, floating code-block copy pill, jump-to-latest pill, hide video-call button, calm animated emoticons, and hide company/own-name toggles.
- **Privacy-first**: Only requests `storage` (no `host_permissions`), zero analytics or message exfiltration.

## Build from Source

Requires `pnpm` (`node`, `esbuild`) and `7z` (`p7zip` / `7zip`). Current `src/manifest.json` declares `minimum_chrome_version: "149"`.

```bash
pnpm install
pnpm build
```

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select the generated `dist/` directory.

## License

[MIT](LICENSE)
