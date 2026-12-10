import { expect, test } from '../fixtures';
import { fillRichTextField } from '../utils/richtext-field';

const ADAPTER_URL = 'http://localhost:3010';

// FolderBrowser's column 0 is a locale-picker (no dropdown menu) whenever 2+ locales
// exist; drilling into a locale reveals a NEW content column to its right (index 1) that
// carries the real "Add Folder/Add Page" dropdown, identified by data-testid
// `column-menu-<idx>` (FolderBrowser.tsx). Always target column 1's menu explicitly
// rather than "the first column with a button", since that's locale-picker-fragile.
async function openAddPageDialog(page: import('@playwright/test').Page) {
  await page.getByTestId('column-menu-1').click();
  await page.getByTestId('column-menu-1-item-add-page').click();
}

// ComponentAuthoringDialog's fields are addressed by input `name` (a dot-path, e.g.
// "general.title"), not <label>/htmlFor — see 02-locales-and-fragments.spec.ts's note.
//
// Pages do NOT use drag-and-drop to add body content — PageBuilder.tsx has no
// palette/ZoneBuilder at all. Content is added via a "+ Add Component" button rendered
// INSIDE the live iframe (luma-preview.tsx's notifyAddComponent), which fires an
// `add-component` postMessage that opens ComponentSelectionDialog in the parent CMS
// window. This mirrors the real authoring flow exactly.
async function addComponentToPageViaIframe(page: import('@playwright/test').Page, componentTestId: string) {
  const frame = page.frameLocator('iframe[src*="mode=edit"]');
  const instanceWrappers = frame.locator('[data-instance-index]');
  const countBefore = await instanceWrappers.count();
  await expect(async () => {
    if ((await instanceWrappers.count().catch(() => countBefore)) > countBefore) return;
    await frame.getByRole('button', { name: '+ Add Component' }).first().click();
    const picker = page.getByTestId('component-picker-dialog');
    await expect(page.getByTestId('component-picker-dialog-title')).toBeVisible({ timeout: 10_000 });
    await picker.getByTestId(componentTestId).click();
    await expect(page.getByTestId('component-picker-dialog-title')).not.toBeVisible({ timeout: 10_000 });
    await expect(instanceWrappers).toHaveCount(countBefore + 1, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
}

// Same shape as addComponentToPageViaIframe, but selects the picker's Fragments tab
// instead of Components — this is how a fragment (e.g. banner-react) gets placed in a
// page's own body zone.
async function addFragmentToPageViaIframe(page: import('@playwright/test').Page, groupKey: string) {
  const frame = page.frameLocator('iframe[src*="mode=edit"]');
  const instanceWrappers = frame.locator('[data-instance-index]');
  const countBefore = await instanceWrappers.count();
  await expect(async () => {
    if ((await instanceWrappers.count().catch(() => countBefore)) > countBefore) return;
    await frame.getByRole('button', { name: '+ Add Component' }).first().click();
    const picker = page.getByTestId('component-picker-dialog');
    await expect(page.getByTestId('component-picker-dialog-title')).toBeVisible({ timeout: 10_000 });
    await picker.getByTestId('tab-fragments').click();
    await picker.getByTestId(`fragment-picker-item-${groupKey}`).click();
    await expect(page.getByTestId('component-picker-dialog-title')).not.toBeVisible({ timeout: 10_000 });
    await expect(instanceWrappers).toHaveCount(countBefore + 1, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
}

// Each instance's EditableWrapper renders a `[data-instance-index]` wrapper whose
// Edit/Delete/Up/Down toolbar buttons only mount into the DOM on hover — hover first,
// then click the button by its visible text. `index` is the 0-based add order within the
// zone (also the wrapper's own `data-instance-index`, since PageRenderer passes the same
// zone-relative `i` through as both `index` and this attribute).
function instanceWrapperInIframe(page: import('@playwright/test').Page, index: number) {
  const frame = page.frameLocator('iframe[src*="mode=edit"]');
  return frame.locator(`[data-instance-index="${index}"]`);
}

async function clickInstanceToolbarButton(
  page: import('@playwright/test').Page,
  index: number,
  buttonName: 'Edit' | 'Delete' | 'Move Up' | 'Move Down',
) {
  const wrapper = instanceWrapperInIframe(page, index);
  await wrapper.hover();
  await wrapper.getByRole('button', { name: buttonName, exact: true }).click();
}

async function editInstanceInIframe(page: import('@playwright/test').Page, index: number) {
  await clickInstanceToolbarButton(page, index, 'Edit');
  return page.getByTestId('component-authoring-dialog');
}

async function saveDraft(page: import('@playwright/test').Page) {
  await page.getByTestId('pageactions').click();
  const [saveResponse] = await Promise.all([
    page.waitForResponse((res) => res.request().method() === 'POST' && res.url() === page.url(), {
      timeout: 15_000,
    }),
    page.getByTestId('pageactions-item-save-draft').click(),
  ]);
  expect(saveResponse.ok()).toBeTruthy();
}

test.describe.serial('wknd-react: add, edit, reorder, save, publish via the CMS iframe', () => {
  test('creates the "Home" page under the en locale root', async ({ page }) => {
    await page.goto('/pages');
    await page.getByTestId('locale-picker-en').click();
    await openAddPageDialog(page);

    const dialog = page.getByTestId('create-page-dialog');
    await dialog.getByTestId('page-name-input').fill('Home');
    await dialog.getByTestId('page-template-select').selectOption({ label: 'Main Layout' });
    await dialog.getByTestId('create-page-submit-btn').click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByTestId('folderlevel-Home')).toBeVisible();
  });

  test('adds Card and the banner-react fragment to the body zone, authors Card content', async ({ page }) => {
    await page.goto('/pages/edit/en/home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('body')).toBeVisible({ timeout: 15_000 });

    // Add order: Card first (index 0), banner-react fragment second (index 1) — the
    // reorder test below swaps these two.
    await addComponentToPageViaIframe(page, 'component-picker-item-card');
    await addFragmentToPageViaIframe(page, 'banner-react');

    const dialog = await editInstanceInIframe(page, 0);
    await dialog.locator('[name="general.title"]').fill('WKND Adventures');
    await dialog.locator('[name="general.description"]').fill('Explore the outdoors with us.');
    await dialog.getByTestId('component-authoring-submit-btn').click();
    await expect(dialog).not.toBeVisible();

    await saveDraft(page);
  });

  test('the first instance has its Up button disabled, the last has its Down button disabled', async ({ page }) => {
    await page.goto('/pages/edit/en/home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    const first = instanceWrapperInIframe(page, 0);
    await first.hover();
    await expect(first.getByRole('button', { name: 'Move Up', exact: true })).toBeDisabled();
    await expect(first.getByRole('button', { name: 'Move Down', exact: true })).toBeEnabled();

    const last = instanceWrapperInIframe(page, 1);
    await last.hover();
    await expect(last.getByRole('button', { name: 'Move Up', exact: true })).toBeEnabled();
    await expect(last.getByRole('button', { name: 'Move Down', exact: true })).toBeDisabled();
  });

  test('reorders: banner-react fragment moves before Card via the Up button', async ({ page }) => {
    await page.goto('/pages/edit/en/home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    // Instance 1 (banner-react, currently second) moved up one slot — after this,
    // banner-react should render before Card.
    await clickInstanceToolbarButton(page, 1, 'Move Up');

    // PageBuilder.tsx's INSTANCE_MOVE_UP handler commits the new order to React state and
    // re-broadcasts to the iframe via a `setTimeout(..., 0)` — a real macrotask boundary,
    // not synchronous with the click. Poll Save Draft (rather than a single click) so this
    // retries past that pending update instead of racing it — "Save Draft" persists
    // whatever pageState currently holds, so a save that lands before the move settles
    // would silently persist the OLD order.
    await expect(async () => {
      await saveDraft(page);
      const res = await page.request.get('/api/pages/draft/en/home.model.json');
      const model = await res.json();
      const bodyComponents = model.components
        .filter((c: { zoneId: string }) => c.zoneId === 'zone-body')
        .sort((a: { order: number }, b: { order: number }) => a.order - b.order);
      expect(bodyComponents[0].type).toContain('/banner');
      expect(bodyComponents[1].type).toContain('/card');
    }).toPass({ timeout: 15_000 });
  });

  test('reorders back: Card first, banner-react second (restores add order for later tests)', async ({ page }) => {
    await page.goto('/pages/edit/en/home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    // Instance 0 (banner-react, currently first) moved down one slot, restoring
    // Card-first order. Same poll-past-the-macrotask approach as the previous test.
    await clickInstanceToolbarButton(page, 0, 'Move Down');

    await expect(async () => {
      await saveDraft(page);
      const res = await page.request.get('/api/pages/draft/en/home.model.json');
      const model = await res.json();
      const bodyComponents = model.components
        .filter((c: { zoneId: string }) => c.zoneId === 'zone-body')
        .sort((a: { order: number }, b: { order: number }) => a.order - b.order);
      expect(bodyComponents[0].type).toContain('/card');
      expect(bodyComponents[1].type).toContain('/banner');
    }).toPass({ timeout: 15_000 });
  });

  test('deletes a throwaway instance; it stays absent from the draft model.json', async ({ page }) => {
    // The page must stay unpublished here — the next test ("draft and published .model.json
    // routes diverge") depends on Home still being in Draft status at this point, so this
    // test only proves the delete persists through Save Draft, not a full publish cycle.
    // "publishes; published .model.json now matches authored content" (below) publishes
    // this same draft afterwards, implicitly covering that the deleted instance stays gone
    // once published too.
    await page.goto('/pages/edit/en/home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    await addComponentToPageViaIframe(page, 'component-picker-item-card');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(3, { timeout: 15_000 });

    // The throwaway instance was appended last (index 2).
    await clickInstanceToolbarButton(page, 2, 'Delete');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    await expect(async () => {
      await saveDraft(page);
      const res = await page.request.get('/api/pages/draft/en/home.model.json');
      const model = await res.json();
      const bodyComponents = model.components.filter((c: { zoneId: string }) => c.zoneId === 'zone-body');
      expect(bodyComponents).toHaveLength(2);
    }).toPass({ timeout: 15_000 });
  });

  test('draft and published .model.json routes diverge', async ({ page, request }) => {
    await page.goto('/pages/edit/en/home');
    await expect(page.getByTestId('page-status')).toHaveText('Status: Draft');

    const draftRes = await request.get('/api/pages/draft/en/home.model.json');
    expect(draftRes.ok()).toBeTruthy();
    const draftJson = await draftRes.json();
    const draftCard = draftJson.components.find((c: { type: string }) => c.type.endsWith('/card'));
    expect(draftCard.config.title).toBe('WKND Adventures');

    const publishedRes = await request.get('/api/pages/en/home.model.json');
    if (publishedRes.ok()) {
      const publishedJson = await publishedRes.json();
      const publishedCard = publishedJson.components?.find((c: { type: string }) => c.type.endsWith('/card'));
      expect(publishedCard?.title).not.toBe('WKND Adventures');
    } else {
      expect(publishedRes.status()).toBe(404);
    }
  });

  test('publishes; published .model.json now matches authored content', async ({ page, request }) => {
    await page.goto('/pages/edit/en/home');
    await page.getByTestId('pageactions').click();
    await page.getByTestId('pageactions-item-publish-page').click();
    await expect(page.getByTestId('page-status')).toHaveText('Status: Published');

    const publishedRes = await request.get('/api/pages/en/home.model.json');
    expect(publishedRes.ok()).toBeTruthy();
    const publishedJson = await publishedRes.json();
    const card = publishedJson.components.find((c: { type: string }) => c.type.endsWith('/card'));
    expect(card.title).toBe('WKND Adventures');

    // Confirms the earlier deleted throwaway Card instance stays gone through a full
    // publish, not just the draft — exactly one card and one banner remain in the body zone.
    const publishedCards = publishedJson.components.filter((c: { type: string }) => c.type.endsWith('/card'));
    const publishedBanners = publishedJson.components.filter((c: { type: string }) => c.type.endsWith('/banner'));
    expect(publishedCards).toHaveLength(1);
    expect(publishedBanners).toHaveLength(1);
  });

  test('editing an already-published TABLE (banner-react price table) reflects live in the preview iframe, then in the published render', async ({
    page,
    request,
  }) => {
    // Clicking a fragment-backed instance from a page's own iframe opens
    // FragmentReferenceDialog, a read-only notice ("Editing it here isn't possible — open
    // it in Fragments") — NOT the same ComponentAuthoringDialog page instances use. The
    // shared content is only ever mutated from /fragments (FragmentEditor), same place
    // 02-locales-and-fragments.spec.ts originally authored it. Fragments have no
    // draft/publish lifecycle of their own — FragmentEditor.onSave writes directly, and the
    // live-edit iframe re-resolves it immediately — but a page's PUBLISHED .model.json is a
    // static snapshot (writePageModelJSON) only regenerated when that page itself is
    // (re-)published, so a page referencing this fragment must still be re-published below
    // for its own static file to pick up the edit.
    await page.goto('/fragments');
    // FragmentTree's locale accordions (<details>/<summary>) are collapsed by default —
    // open "en" before its group content is reachable (same pattern as
    // 02-locales-and-fragments.spec.ts's openLocaleAccordion).
    const localeDetails = page.getByTestId('locale-block-en');
    const isLocaleOpen = await localeDetails.evaluate((el) => (el as HTMLDetailsElement).open);
    if (!isLocaleOpen) await page.getByTestId('locale-row-en').click();
    await page.getByTestId('fragment-group-en-banner-react').getByTestId('fragment-edit-btn').click();
    const dialog = page.getByTestId('component-authoring-dialog');
    const tableRows = dialog.getByTestId('table-field-pricetable-table').locator('tbody tr');
    await tableRows.nth(0).locator('input').nth(0).fill('Basic (updated)');
    await dialog.getByTestId('table-field-pricetable-add-row').click();
    await tableRows.nth(2).locator('input').nth(0).fill('Enterprise');
    await tableRows.nth(2).locator('input').nth(1).fill('$99/mo');
    await dialog.getByTestId('component-authoring-submit-btn').click();
    await expect(dialog).not.toBeVisible();

    // Home is already published (previous test) and references banner-react — its
    // live-edit iframe re-resolves the fragment's current content on load, independent of
    // any page-level save/publish. Assert against the iframe's actual rendered <table>
    // here, not just the eventual model.json. This table is rendered by the wknd-react
    // adapter (out of scope to testid-ify), so it stays addressed via a plain CSS locator.
    await page.goto('/pages/edit/en/home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    const iframeRows = frame.locator('.banner table tbody tr');
    await expect(iframeRows).toHaveCount(3, { timeout: 15_000 });
    await expect(iframeRows.nth(0).locator('td').first()).toHaveText('Basic (updated)');
    await expect(iframeRows.nth(2).locator('td').first()).toHaveText('Enterprise');

    // Re-publish Home so its static .model.json snapshot picks up the fragment edit.
    await page.getByTestId('pageactions').click();
    await page.getByTestId('pageactions-item-publish-page').click();
    await expect(page.getByTestId('page-status')).toHaveText('Status: Published');

    // Final check: the published .model.json (what every remote adapter actually
    // consumes) carries the exact same edited/added rows. Fragment content is shared —
    // this mutation is visible to EVERY page referencing banner-react, not just this one,
    // once each such page is itself (re-)published.
    const publishedRes = await request.get('/api/pages/en/home.model.json');
    expect(publishedRes.ok()).toBeTruthy();
    const publishedJson = await publishedRes.json();
    const banner = publishedJson.components.find((c: { type: string }) => c.type.endsWith('/banner'));
    const priceTable = banner.pricetable;
    expect(priceTable.rows).toHaveLength(3);
    const firstHeaderId = priceTable.headers[0].id;
    expect(priceTable.rows[0][firstHeaderId]).toBe('Basic (updated)');
    expect(priceTable.rows[2][firstHeaderId]).toBe('Enterprise');
  });

  test('wknd-react renders the published page with the en-locale header/footer fragments and banner-react content', async ({
    page,
  }) => {
    // Real preview-mode fetch path (not edit-mode postMessage) — proves the full
    // authoring -> persistence -> static-render pipeline, not just the CMS's own state.
    // This page is entirely wknd-react ADAPTER content (out of scope per this repo's
    // CLAUDE.md) — every assertion below stays on getByText/CSS locators, not testids.
    await page.goto(`${ADAPTER_URL}/en/home`);
    await expect(page.getByText('WKND EN', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Home', { exact: true })).toBeVisible();
    await expect(page.getByText('WKND Adventures', { exact: true })).toBeVisible();
    await expect(page.getByText('© 2026 WKND', { exact: true })).toBeVisible();

    // Same TABLE edits verified moments ago via the live-preview iframe's postMessage
    // path must also be correct here, on a plain page load that only ever talks to
    // /api/pages/en/home.model.json — no CMS, no postMessage involved.
    const renderedRows = page.locator('.banner table tbody tr');
    await expect(renderedRows).toHaveCount(3);
    await expect(renderedRows.nth(0).locator('td').first()).toHaveText('Basic (updated)');
    await expect(page.getByText('View full pricing', { exact: true })).toBeVisible();
  });

  test('a second page under the de locale resolves a different fragment header (WKND DE)', async ({ page }) => {
    await page.goto('/pages');
    await page.getByTestId('locale-picker-de').click();
    await openAddPageDialog(page);
    const dialog = page.getByTestId('create-page-dialog');
    await dialog.getByTestId('page-name-input').fill('Home');
    await dialog.getByTestId('page-template-select').selectOption({ label: 'Main Layout' });
    await dialog.getByTestId('create-page-submit-btn').click();
    await expect(dialog).not.toBeVisible();

    await page.goto('/pages/edit/de/home');
    await page.getByTestId('pageactions').click();
    await page.getByTestId('pageactions-item-publish-page').click();
    await expect(page.getByTestId('page-status')).toHaveText('Status: Published');

    // wknd-react ADAPTER content — stays on getByText per this repo's CLAUDE.md.
    await page.goto(`${ADAPTER_URL}/de/home`);
    await expect(page.getByText('WKND DE', { exact: true })).toBeVisible({ timeout: 15_000 });
  });

  test('unpublishing de/home deletes its model.json; the adapter 404s and re-publishing restores it', async ({
    page,
    request,
  }) => {
    const modelUrl = '/api/pages/de/home.model.json';
    await expect.poll(async () => (await request.get(modelUrl)).status()).toBe(200);

    await page.goto('/pages/edit/de/home');
    await page.getByTestId('pageactions').click();
    await page.getByTestId('pageactions-item-unpublish-page').click();
    await expect(page.getByTestId('page-status')).toHaveText('Status: Unpublished');

    const unpublishedRes = await request.get(modelUrl);
    expect(unpublishedRes.status()).toBe(404);

    // wknd-react has no dedicated 404 route — a missing model.json surfaces as this
    // client-rendered error div (luma-preview.tsx Page()), not a "404" page. Out of scope
    // per CLAUDE.md (adapter code) to change; asserting on its current real behavior.
    await page.goto(`${ADAPTER_URL}/de/home`);
    await expect(page.getByText('Error: Failed to fetch page', { exact: false })).toBeVisible({ timeout: 15_000 });

    await page.goto('/pages/edit/de/home');
    await page.getByTestId('pageactions').click();
    await page.getByTestId('pageactions-item-publish-page').click();
    await expect(page.getByTestId('page-status')).toHaveText('Status: Published');

    const republishedRes = await request.get(modelUrl);
    expect(republishedRes.ok()).toBeTruthy();
    await page.goto(`${ADAPTER_URL}/de/home`);
    await expect(page.getByText('WKND DE', { exact: true })).toBeVisible({ timeout: 15_000 });
  });
});
