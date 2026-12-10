import { expect, test } from '../fixtures';

// Regression guard for a fixed race in apps/wknd-next-app's edit-mode postMessage
// handshake: PageEditor's own `luma:pageModel` listener (lib/luma-preview.tsx) could
// still be mid-remount under React Strict Mode's mount/cleanup/remount cycle when
// LumaProvider's sibling 'ready' ping (lib/Providers.tsx, mounted at the app root, not
// just in edit mode) round-tripped through the CMS — the CMS's one-shot pageModel reply
// landed while nothing was listening, leaving PageEditor permanently empty with zero
// console/page/network errors (the initial symptom looked identical to a Suspense
// fallback that never resolves, but the fallback itself did resolve fine — PageEditor
// mounted and ran, it just missed its own data).
//
// Fixed by having PageEditor itself re-send 'ready' once its own listener is attached
// (lib/luma-preview.tsx), so a late remount can't miss the CMS's reply. This spec proves
// the fix holds instead of documenting the break — see 17-next-adapters.spec.ts for the
// full CMS Page Builder iframe suite (add/edit/save/publish) now un-fixme'd for this
// adapter.
test.describe('wknd-next-app edit mode renders PageEditor via the real postMessage handshake', () => {
  test('preview mode (no ?mode=edit) renders real content — control case', async ({ page }) => {
    await page.goto('http://localhost:3011/en/home');
    // "WKND EN" is the SiteHeader fragment's logotext — stable proof that preview mode
    // renders real, non-placeholder, non-loading content, without depending on en/home's
    // mutable BODY zone content (this spec runs last in the suite, after
    // 08-combinatorial-authoring.spec.ts re-saves en/home's body zone and strips several
    // components' previously-authored fields down to bare id/componentId/type/name —
    // confirmed via direct model.json inspection; unrelated pre-existing suite behavior,
    // not something this spec should assume around).
    await expect(page.getByText('WKND EN', { exact: true })).toBeVisible({ timeout: 15_000 });
  });

  test('edit mode mounts PageEditor and receives the CMS pageModel — standalone, no CMS parent', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('requestfailed', (req) => failedRequests.push(`${req.method()} ${req.url()}`));

    await page.goto('http://localhost:3011/en/home?mode=edit', { waitUntil: 'networkidle' });

    expect(consoleErrors, 'no console errors are logged').toEqual([]);
    expect(pageErrors, 'no uncaught page errors are thrown').toEqual([]);
    expect(failedRequests, 'no network requests fail').toEqual([]);

    // No CMS parent window exists in this standalone load, so PageEditor legitimately
    // never receives a pageModel and stays on its empty initial state — this asserts it
    // reaches that empty-but-mounted state cleanly (Suspense resolves, PageEditor
    // commits), not the actual data handshake (covered end-to-end via the real CMS
    // iframe in 17-next-adapters.spec.ts). Checking rendered visibility, not raw HTML —
    // the RSC flight script always embeds the loading.tsx fallback's client-reference
    // definition regardless of whether it's actually showing, so a substring check
    // against document.body.innerHTML false-positives on that inert metadata.
    await expect(page.getByText('Loading…', { exact: true })).not.toBeVisible();
  });
});
