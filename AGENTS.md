# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

## What this repo is

A public-domain exercise **dataset** (887 exercises) plus a small Vue 3 frontend that browses it. The data is the product; the site is a demo deployed to GitHub Pages.

## Data layout and conventions

- `exercises/<id>.json`: one exercise per file, validated against `schema.json`. The filename must equal the `id` field (`^[0-9a-zA-Z_-]+$`).
- `exercises/<id>/0.jpg, 1.jpg, ...`: images. The `images` array stores paths relative to `exercises/` (e.g. `Air_Bike/0.jpg`). An empty `images` array is allowed; the site falls back to a placeholder.
- Every field in the schema is required, and `force`, `level`, `mechanic`, `equipment`, `category` and the muscle lists are closed enums. Adding a new value means editing `schema.json`, and the site/README where relevant.
- `dist/exercises.json` is a **committed, generated** file (all exercises as one array, sorted by filename). After adding or editing any exercise, regenerate it with `make dist/exercises.json`; CI fails if it is stale.
- The other `dist/` files (`exercises.nd.json`, `.csv`, `.sqlite`, `.parquet`) are **not** committed (gitignored). `make formats` builds them from `dist/exercises.json` (CSV/SQLite/Parquet via `scripts/export_formats.py`; CSV and SQLite keep list fields as JSON text, Parquet as native lists). CI runs it, and `release.yaml` attaches all of them to each `v*` release.
- Image licensing: the Unlicense covers the JSON only. The images come from upstream and are not public domain (see README and `TODO.md`).

## Data commands (repo root, need `jq`)

```sh
make install                # pip install check-jsonschema duckdb
make lint                   # validate every exercise against schema.json
make spellcheck             # hunspell over names + instructions; needs hunspell + en_US dict
make check_dupes            # prints duplicate ids (empty output = OK)
make check_missing_images   # lists exercises with an empty images array
make dist/exercises.json    # rebuild the combined file
make formats                # build NDJSON, CSV, SQLite and Parquet into dist/ (Parquet needs duckdb)
```

Words the spellcheck flags but that are valid fitness jargon go into `.hunspell_wordlist` (lowercase, one per line).

## Frontend (`site/`, run commands from that directory)

```sh
npm install
npm run dev            # Vite dev server
npm run build
npm run test:unit      # Vitest (jsdom); one file: npx vitest run src/components/__tests__/SearchBar.spec.js
npm run test:e2e:dev   # Cypress against the dev server (interactive)
npm run test:e2e       # Cypress against `vite preview` (production build); run `npm run build` first
npm run lint           # ESLint with --fix
npm run format         # Prettier on src/
```

How the site uses the data:
- `SearchBar.vue` imports `../../../dist/exercises.json` at build time, so the site shows whatever is in the committed `dist/` file, not the individual exercise files. It does fuzzy search by name with Fuse.js, infinite scroll in pages of 50, and keeps bookmarks in `localStorage`.
- `PhotoGallery.vue` loads images through imagekit.io (`https://ik.imagekit.io/yuhonas/<path>`), whose origin is the GitHub raw `exercises/` folder, not local files. `site/public/exercises` is a symlink to `../../exercises`.
- `vite.config.js` reads `VITE_BASE_DIR` for the base path (CI sets it to the repo name for GitHub Pages).
- The Cypress e2e test depends on the dataset's contents: the first exercise is "3/4 Sit-Up", and searching "bench press chains" returns "Bench Press with Chains" first. Renaming or reordering exercises can break it.

## MCP server (`mcp/`, run commands from that directory)

```sh
npm install
npm run build        # copies ../dist/exercises.json and ../schema.json into mcp/data/ (gitignored), then tsc
npm test             # vitest: catalog unit tests + end-to-end over memory, HTTP and stdio (stdio uses dist/, so build first)
npm run start:http   # Streamable HTTP at http://127.0.0.1:3000/mcp
```

- TypeScript on the MCP SDK v2 (`@modelcontextprotocol/server`, `@modelcontextprotocol/node`; the v1 `@modelcontextprotocol/sdk` package is a different API).
- `src/catalog.ts`: pure search/filter/substitute logic, no MCP. `src/server.ts`: tool registration (zod schemas built from the `schema.json` enums). `src/index.ts`: stdio by default, `--http` for stateless Streamable HTTP with Host/Origin guards.
- `mcp/Dockerfile` builds from the repo root (root `.dockerignore` is an allowlist for it; add new source files there). The image runs `--http` on port 3000, needs `ALLOWED_HOSTS`, and checks `GET /health`. The build uses `tsconfig.build.json` (no tests); `tsconfig.json` also covers the tests for the editor.
- The server bundles a copy of the data: after changing exercises, rebuild `dist/exercises.json` first, then `npm run build` here.

## CI / release (`.github/workflows/`)

- `ci.yaml` (push/PR to main): schema lint, spellcheck, check that `dist/exercises.json` is up to date, `make formats`, MCP server build + tests, Cypress e2e, then deploy the site to GitHub Pages (main only).
- `release.yaml`: pushing a `v*` tag runs CI, then creates a GitHub release with the JSON, NDJSON, CSV, SQLite and Parquet files attached (consumers pin via jsDelivr `@<tag>`).
- `kaggle.yaml`: manual dispatch; publishes to Kaggle using `kaggle/dataset-metadata.json`. Other files in `kaggle/` are gitignored.

`TODO.md` holds the project roadmap (v2: CC0 media, motion data, substitution graph, distribution packages, translations).
