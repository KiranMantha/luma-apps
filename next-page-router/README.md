# wknd-next-page — Luma adapter (Next.js Pages Router)

Remote adapter that renders Luma `.model.json` content. Port **3012**.

## How it works

- **Preview mode** (default): `pages/[[...slug]].tsx` uses `getServerSideProps` —
  every request fetches the page's `.model.json` on the server (`fetch`
  `cache: 'no-store'`, always fresh) and passes `components` to the page, which
  renders them via `PagePreview` (maps each resolved component to its `MapTo()`
  registration). `next/link` gives client-side transitions; per the Next docs,
  `getServerSideProps` data is fetched on click (not prefetched on viewport).
- **Edit mode** (`?mode=edit`, in the CMS iframe): `getServerSideProps` returns
  `{ editMode: true }` and the page renders `PageEditor`, a client component that
  waits for the CMS `luma:pageModel` postMessage and drives the drag-and-drop
  editing UI. No SSR fetch runs.

## Layout

Mirrors `apps/wknd-next-app/lib/` (the two adapters may diverge):

- `lib/luma-core.ts` — types, data helpers, `fetchPageBySlug`, CSS constants.
- `lib/luma-browser.ts` — `MODE`, the postMessage bridge, drag state.
- `lib/registry.ts` — `MapTo` / `getRegistryEntry`.
- `lib/import-components.ts` — `MapTo()` calls; the `siteName` prefix must match the CMS `project_name` setting.
- `lib/PagePreview.tsx` — SSR flat render.
- `lib/luma-preview.tsx` — `LumaProvider`, `PageEditor`, edit-mode wrappers.
- `components/` — a **verbatim duplicate** of `apps/wknd-react/src/components/` (the `Card.css`/`Header.css` imports moved into `pages/_app.tsx` since Pages Router forbids global CSS imports elsewhere). Duplicated on purpose to verify component changes in both next apps fast; keep the three copies in sync.

Global CSS (`globals.css`, `components/*.css`) is imported from `pages/_app.tsx` —
Pages Router forbids global CSS imports elsewhere.

## Env (`.env.local`)

- `NEXT_PUBLIC_CMS_BASE_URL` — CMS proxy origin, browser-side.
- `CMS_INTERNAL_URL` — API origin, server-side (`/content/static/<slug>.model.json`, no CORS).
- `LUMA_HOME_SLUG` — slug served at `/` (default `en/home`).

## Commands

```bash
pnpm --filter wknd-next-page dev
pnpm --filter wknd-next-page build
```
