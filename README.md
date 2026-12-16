# Chatworkaround

A modern Manifest V3 Chrome extension (`minimum_chrome_version: 159`) that transforms the Chatwork web app with a Japanese minimalist Bento UI, 6 curated color themes, CSP-proof dynamic Japanese typography, CSS mask & View Transition polish, and keyboard-first UX enhancements.

## Features

- **Modern CSS Architecture ([src/styles/modern.css](src/styles/modern.css))**: Built with CSS Cascade Layers (`@layer`), `@property` typed custom properties, `@starting-style`, CSS Anchor Positioning, Scroll-Driven Animations & `scroll-state()` container queries, `ic`-unit reading measure (`36ic–64ic` + full width), `word-break: auto-phrase`, `content-visibility: auto`, and View Transitions (`document.startViewTransition`).
- **6 Curated Light/Dark Themes**:
  - **墨と和紙** (`sumi`): Charcoal obsidian & warm washi with shu-iro vermilion accent
  - **藍染インディゴ** (`aizome`): Deep indigo night & cool porcelain
  - **檜と苔** (`hinoki`): Cypress slate & matcha moss (with Cobalt Blue task-completion contrast)
  - **モノクローム墨** (`monochrome`): Pure carbon & gallery paper
  - **狐琥珀** (`kitsune`): Warm amber & cream
  - **浅葱青磁** (`asagi`): Celadon cyan & mineral slate (with Kintsugi Gold task-completion contrast)
- **CSP-Proof Typography & Ergonomics ([src/background/sw.js](src/background/sw.js), [src/content/font-loader.js](src/content/font-loader.js), [src/content/settings.js](src/content/settings.js))**:
  - Bundles lightweight variable `Inter` and `JetBrains Mono` locally ([assets/fonts/](assets/fonts/)) and dynamically loads CJK presets (`BIZ UDPGothic`, `Zen Kaku Gothic New`, `IBM Plex Sans JP`, `LINE Seed JP`, variable `Noto Serif JP` Mincho) plus arbitrary Google Fonts / local custom fonts via a Service Worker Cache Storage `FontFace` loader (`unicode-range` subsetted, zero page-CSP exposure).
  - Configurable reading font size (`13px–17px`), line height (`1.45–1.9`), message measure (`36ic–64ic` / full width), density (`cozy` / `compact`), and Zen reading mode.
- **Lightweight UX Upgrades ([src/content/ux.js](src/content/ux.js))**:
  - Right-justified & mirrored chrome for messages sent by the current user (keeping message body text left-aligned)
  - `Ctrl+K` / `Cmd+K` native `<dialog>` quick room switcher (also accessible from the sidebar quick-jump bar)
  - `Ctrl+\` / `Cmd+\` Zen mode toggle
  - `/` focus header search bar, `i` focus message composer
  - Floating code block copy pill and timeline jump-to-latest pill
  - `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast: more`, and `forced-colors: active` accessibility guards.

## Build & Packaging

Requires `pnpm` (`node`, `esbuild`) and `7z` (`p7zip` / `7zip`):

```bash
pnpm install
pnpm build
```

This minifies extension source from [src/](src/) and copies assets from [assets/](assets/) into `dist/`, and writes a maximum-compression Deflate archive `chatworkaround-v<version>.zip` beside `dist/`.

## Installation (Unpacked)

1. Run `pnpm install && pnpm build`.
2. Open `chrome://extensions` in Chrome 159 or newer.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the generated `dist/` directory.
5. Open [Chatwork](https://www.chatwork.com/) and click the **Chatworkaround** toolbar icon to customize themes, fonts, and reading ergonomics.

## License

[MIT](LICENSE)
