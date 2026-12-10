# wknd-next-app — Luma adapter (Next.js App Router)

Remote adapter that renders Luma `.model.json` content. Port **3011**.

## How it works

- **Preview mode** (default): `app/page.tsx` and `app/[...slug]/page.tsx` are async Server
  Components. Each request fetches the page's `.model.json` on the server
  (`fetch` `cache: 'no-store'` — SSR every request, always fresh) and renders it via
  `PagePreview`, a Server Component that maps each resolved component to its
  `MapTo()` registration. `next/link` gives client-side transitions between pages
  (the model JSON for the target is fetched on click).
- **Edit mode** (`?mode=edit`, in the CMS iframe): the route renders `PageEditor`, a
  client component that waits for the CMS `luma:pageModel` postMessage and drives
  the zone-aware drag-and-drop editing UI. No SSR fetch runs.

## Layout

- `lib/luma-core.ts` — isomorphic: types, data helpers, `fetchPageBySlug`, CSS constants. No browser APIs.
- `lib/luma-browser.ts` — client-only: `MODE`, the postMessage bridge, drag state.
- `lib/registry.ts` — isomorphic `MapTo` / `getRegistryEntry`.
- `lib/import-components.ts` — `MapTo()` calls; the `siteName` prefix must match the CMS `project_name` setting.
- `components/` — a **verbatim duplicate** of `apps/wknd-react/src/components/`. Duplicated on purpose so a component change can be verified in both this app and `wknd-next-page` quickly. Keep the three copies (wknd-react + both next apps) in sync.
- `lib/PagePreview.tsx` — Server Component, SSR flat render.
- `lib/luma-preview.tsx` — `'use client'`: `LumaProvider`, `PageEditor`, edit-mode wrappers.
- `lib/RouteView.tsx` — shared route body; picks editor vs preview.

## Env (`.env.local`)

- `NEXT_PUBLIC_CMS_BASE_URL` — CMS proxy origin, used browser-side.
- `CMS_INTERNAL_URL` — API origin, used server-side (no CORS; hits `/content/static/<slug>.model.json`).
- `LUMA_HOME_SLUG` — slug served at `/` (default `en/home`).

## Commands

```bash
pnpm --filter wknd-next-app dev
pnpm --filter wknd-next-app build
```
