# DSH Hub — DeepSeek Harness Plugin Registry & AI Encyclopedia

[![Deploy GitHub Pages](https://github.com/chocotan/dsh-hub/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/chocotan/dsh-hub/actions/workflows/deploy-pages.yml)

Open, zero-backend static plugin store & AI-authored technical encyclopedia for **DeepSeek Harness (DSH)** (`dsh.bundle`) plugins — indexing **15,488+ community plugins** from npm and GitHub.

- **Live Storefront (EN)**: https://chocotan.github.io/dsh-hub/
- **中文插件商店 (ZH)**: https://chocotan.github.io/dsh-hub/zh/
- **DSH 0.2.1+ Official Format-1 Index Source**: `https://chocotan.github.io/dsh-hub/index.json`
- **LLM / AI Crawler Guide**: https://chocotan.github.io/dsh-hub/llms.txt

## Features

- **15,488+ Auto-Indexed Plugins** across 23 official DSH categories with GitHub Stars & npm weekly downloads.
- **5-Section Bilingual AI Editorial Overviews**: DeepSeek-authored structured technical guides (problem solved, core capabilities, how it integrates with DSH, target audience, setup notes) plus bilingual README rendering.
- **Instant Client-Side Search & Sorting**: Zero-database search, category filter, npm-only filter, and multi-metric sorting backed by compact compressed JSON catalogs.
- **100% Free Static Architecture**: Built in < 3 seconds by `@dsh/ssg`, hosted on GitHub Pages, with rolling SQLite snapshot persistence on GitHub Release `data-snapshot` (keeping `main` clean and < 2 MB).
- **Automated GitHub Actions Pipelines**:
  - `daily-crawl-enrich.yml`: Daily incremental discovery across npm & GitHub + native README probing + rate-limited (1 TPM) DeepSeek AI overview & README translation.
  - `translate-and-enrich.yml`: On-demand translation via `workflow_dispatch` or `translate-request` GitHub Issues.
  - `submit-plugin.yml`: Automated `dsh.bundle` verification & ingestion via `plugin-submission` GitHub Issues.
  - `deploy-pages.yml`: Fast static site build + Pages artifact visibility guard + deployment.

## Local Development

```bash
pnpm install
pnpm run snapshot:unpack -- --in dist-data/dsh-catalog.sqlite.gz --out data/catalog.sqlite
pnpm run build:static -- --db data/catalog.sqlite --out dist
pnpm run preview:static
```

## License

MIT
