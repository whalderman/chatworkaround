# Chatworkaround

A modern Manifest V3 Chrome extension (`minimum_chrome_version: 159`) that transforms the Chatwork web app with a Japanese minimalist Bento UI, 6 curated color themes, bundled Japanese typography presets, CSS mask & View Transition polish, and keyboard-first UX enhancements.

## Features

- **Modern CSS Architecture ([styles/modern.css](styles/modern.css))**: Built with CSS Cascade Layers (`@layer`), `@property` typed custom properties, `@starting-style`, CSS Anchor Positioning, Scroll-Driven Animations & `scroll-state()` container queries, `ic`-unit reading measure (`36ic–64ic` + full width), `word-break: auto-phrase`, `content-visibility: auto`, and View Transitions (`document.startViewTransition`).
- **6 Curated Light/Dark Themes**:
  - **墨と和紙** (`sumi`): Charcoal obsidian & warm washi with shu-iro vermilion accent
  - **藍染インディゴ** (`aizome`): Deep indigo night & cool porcelain
  - **檜と苔** (`hinoki`): Cypress slate & matcha moss (with Cobalt Blue task-completion contrast)
  - **モノクローム墨** (`monochrome`): Pure carbon & gallery paper
  - **狐琥珀** (`kitsune`): Warm amber & cream
  - **浅葱青磁** (`asagi`): Celadon cyan & mineral slate (with Kintsugi Gold task-completion contrast)
- **Bundled Typography & Ergonomics ([content/settings.js](content/settings.js), [fonts/](fonts/))**:
  - Bundled `woff2` presets (`BIZ UDPGothic`, `Zen Kaku Gothic New`, `IBM Plex Sans JP`, `LINE Seed JP`, `Inter Variable`, `JetBrains Mono`) plus Mincho editorial and custom local font support.
  - Configurable reading font size (`13px–17px`), line height (`1.45–1.9`), message measure (`36ic–64ic` / full width), density (`cozy` / `compact`), and Zen reading mode.
- **Lightweight UX Upgrades ([content/ux.js](content/ux.js))**:
  - `Ctrl+K` / `Cmd+K` native `<dialog>` quick room switcher (also accessible from the sidebar quick-jump bar)
  - `Ctrl+\` / `Cmd+\` Zen mode toggle
  - `/` focus header search bar, `i` focus message composer
  - Floating code block copy pill and timeline jump-to-latest pill
  - `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast: more`, and `forced-colors: active` accessibility guards.

## Installation (Unpacked)

1. Open `chrome://extensions` in Chrome 159 or newer.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository directory.
4. Open [Chatwork](https://www.chatwork.com/) and click the **Chatworkaround** toolbar icon to customize themes, fonts, and reading ergonomics.

## License

[MIT](LICENSE)
