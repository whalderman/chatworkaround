# Chatworkaround Guidelines

- **Build**: Run `pnpm run build` (`node scripts/build.mjs` via `esbuild` -> `dist/` and `dist.zip`).
- **CSS perf guardrail**: Keep `src/styles/modern.css` at `<= 5` `:has()` selectors (enforced by `scripts/build.mjs`); prefer structural selectors or `data-cw-*` attributes tagged in `src/content/ux.js`.
- **Stylesheet tokens & CJK weights**: Consolidate UI styles in `@layer cw.tokens` inside `src/styles/modern.css` (`--cw-text-*`, `--cw-fw-*`, `--cw-lh-*`, `--cw-tr-*`). Cap small (`2xs`/`xs`) CJK labels/badges/dates at `--cw-fw-medium` (`540`), reserve `--cw-fw-bold` (`680`) for `--cw-text-lg` headings, and use `--cw-fw-semibold` (`600`) at small sizes only for monospace numeric counters.
- **Minimal CWS permissions**: Keep `host_permissions` omitted from `src/manifest.json`; fetch public CORS assets (e.g., Google Fonts in `src/background/sw.js`) with `{ credentials: 'omit' }`.
- **Chatwork DOM quirks**:
  - Chatwork reuses `id="_wrapper"` inside dialogs (e.g., 環境設定); anchor top-level shell rules to `#root > #_wrapper`.
  - Keep `#cw-rim-canvas` mounted inside `#_wrapper` at `z-index: 10` so glow effects stay behind dialogs and menus.
