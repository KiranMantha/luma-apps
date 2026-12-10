import { expect, test } from '../fixtures';
import { STORAGE_STATE_PATH } from '../auth-storage-path';

const ADAPTER_URL = 'http://localhost:3014';

// Mirrors 04-wknd-react-adapter-iframe.spec.ts's structure exactly, pointed at
// wknd-svelte (Vite SPA, :3014) instead — same fixture, same 5 CMS components, own page +
// own fragment so this file's mutation of the global Remote Preview URL/Project Name
// settings doesn't collide with 04's wknd-react-targeted page. First automated CMS Page
// Builder iframe coverage for this adapter (previously only manually verified — see
// .claude/TASKS.md backlog #6).
//
// Unlike wknd-next-app/wknd-next-page (which deliberately mirror wknd-react's component
// registry under the same "wkndreact" namespace), wknd-svelte registers its components
// under its own "wkndsvelte" namespace (import-components.ts) — the delivered component
// `type` is built from the CMS's global Project Name setting, not derived from the
// Remote Preview URL, so both settings must be switched together or the live-edit
// iframe renders "No component registered for ..." for every zone.

async function setPreviewSettings(page: import('@playwright/test').Page, projectName: string, previewUrl: string) {
  await page.goto('/settings');
  await page.getByTestId('project-name-input').fill('');
  await page.getByTestId('project-name-input').fill(projectName);
  await page.getByTestId('remote-preview-url-input').fill('');
  await page.getByTestId('remote-preview-url-input').fill(previewUrl);
  await Promise.all([
    page.waitForResponse((res) => res.request().method() === 'POST' && res.url() === page.url()),
    page.getByTestId('save-settings-btn').click(),
  ]);
  await expect(page.getByTestId('save-settings-btn')).toBeEnabled();
}

async function openAddPageDialog(page: import('@playwright/test').Page) {
  await page.getByTestId('column-menu-1').click();
  await page.getByTestId('column-menu-1-item-add-page').click();
}

async function addComponentToPageViaIframe(page: import('@playwright/test').Page, componentTestId: string) {
  const frame = page.frameLocator('iframe[src*="mode=edit"]');
  const instanceOverlays = frame.locator('[data-instance-index]');
  const countBefore = await instanceOverlays.count();
  await expect(async () => {
    if ((await instanceOverlays.count().catch(() => countBefore)) > countBefore) return;
    await frame.getByRole('button', { name: '+ Add Component' }).first().click();
    const picker = page.getByTestId('component-picker-dialog');
    await expect(page.getByTestId('component-picker-dialog-title')).toBeVisible({ timeout: 10_000 });
    await picker.getByTestId(componentTestId).click();
    await expect(page.getByTestId('component-picker-dialog-title')).not.toBeVisible({ timeout: 10_000 });
    await expect(instanceOverlays).toHaveCount(countBefore + 1, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
}

async function addFragmentToPageViaIframe(page: import('@playwright/test').Page, groupKey: string) {
  const frame = page.frameLocator('iframe[src*="mode=edit"]');
  const instanceOverlays = frame.locator('[data-instance-index]');
  const countBefore = await instanceOverlays.count();
  await expect(async () => {
    if ((await instanceOverlays.count().catch(() => countBefore)) > countBefore) return;
    await frame.getByRole('button', { name: '+ Add Component' }).first().click();
    const picker = page.getByTestId('component-picker-dialog');
    await expect(page.getByTestId('component-picker-dialog-title')).toBeVisible({ timeout: 10_000 });
    await picker.getByTestId('tab-fragments').click();
    await picker.getByTestId(`fragment-picker-item-${groupKey}`).click();
    await expect(page.getByTestId('component-picker-dialog-title')).not.toBeVisible({ timeout: 10_000 });
    await expect(instanceOverlays).toHaveCount(countBefore + 1, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
}

async function editInstanceInIframe(page: import('@playwright/test').Page, index: number) {
  const frame = page.frameLocator('iframe[src*="mode=edit"]');
  const wrapper = frame.locator(`[data-instance-index="${index}"]`);
  await wrapper.hover();
  await wrapper.getByRole('button', { name: 'Edit', exact: true }).click();
  return page.getByTestId('component-authoring-dialog');
}

async function clickInstanceToolbarButton(
  page: import('@playwright/test').Page,
  index: number,
  buttonName: 'Edit' | 'Delete' | 'Move Up' | 'Move Down',
) {
  const frame = page.frameLocator('iframe[src*="mode=edit"]');
  const wrapper = frame.locator(`[data-instance-index="${index}"]`);
  await wrapper.hover();
  await wrapper.getByRole('button', { name: buttonName, exact: true }).click();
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

test.describe.serial('wknd-svelte: add, edit, reorder, save, publish via the CMS iframe', () => {
  // Restores the Remote Preview URL back to wknd-react at the very end, so this file's
  // mutation of the global setting doesn't leak into a later spec file or a re-run of
  // this one — same convention the 17-wknd-next-app/-next-page adapter files use.
  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext({ storageState: STORAGE_STATE_PATH });
    const page = await context.newPage();
    await setPreviewSettings(page, 'wkndreact', 'http://localhost:3010');
    await context.close();
  });

  test('points the Page Builder at wknd-svelte', async ({ page }) => {
    await setPreviewSettings(page, 'wkndsvelte', ADAPTER_URL);
  });

  test('creates the "Svelte Home" page under the en locale root', async ({ page }) => {
    await page.goto('/pages');
    await page.getByTestId('locale-picker-en').click();
    await openAddPageDialog(page);

    const dialog = page.getByTestId('create-page-dialog');
    await dialog.getByTestId('page-name-input').fill('Svelte Home');
    await dialog.getByTestId('page-template-select').selectOption({ label: 'Main Layout' });
    await dialog.getByTestId('create-page-submit-btn').click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByTestId('folderlevel-Svelte Home')).toBeVisible();
  });

  test('adds Card and the banner-svelte fragment to the body zone, authors Card content', async ({ page }) => {
    await page.goto('/pages/edit/en/svelte-home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('body')).toBeVisible({ timeout: 15_000 });

    await addComponentToPageViaIframe(page, 'component-picker-item-card');
    await addFragmentToPageViaIframe(page, 'banner-svelte');

    const dialog = await editInstanceInIframe(page, 0);
    await dialog.locator('[name="general.title"]').fill('WKND Svelte Adventures');
    await dialog.locator('[name="general.description"]').fill('Explore the outdoors with us.');
    await dialog.getByTestId('component-authoring-submit-btn').click();
    await expect(dialog).not.toBeVisible();

    await saveDraft(page);
  });

  test('the first instance has its Up button disabled, the last has its Down button disabled', async ({ page }) => {
    await page.goto('/pages/edit/en/svelte-home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    const first = frame.locator('[data-instance-index="0"]');
    await first.hover();
    await expect(first.getByRole('button', { name: 'Move Up', exact: true })).toBeDisabled();
    await expect(first.getByRole('button', { name: 'Move Down', exact: true })).toBeEnabled();

    const last = frame.locator('[data-instance-index="1"]');
    await last.hover();
    await expect(last.getByRole('button', { name: 'Move Up', exact: true })).toBeEnabled();
    await expect(last.getByRole('button', { name: 'Move Down', exact: true })).toBeDisabled();
  });

  test('reorders: banner-svelte fragment moves before Card via the Up button', async ({ page }) => {
    await page.goto('/pages/edit/en/svelte-home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    await clickInstanceToolbarButton(page, 1, 'Move Up');
    await expect(async () => {
      await saveDraft(page);
      const res = await page.request.get('/api/pages/draft/en/svelte-home.model.json');
      const model = await res.json();
      const bodyComponents = model.components
        .filter((c: { zoneId: string }) => c.zoneId === 'zone-body')
        .sort((a: { order: number }, b: { order: number }) => a.order - b.order);
      expect(bodyComponents[0].type).toContain('/banner');
      expect(bodyComponents[1].type).toContain('/card');
    }).toPass({ timeout: 15_000 });
  });

  test('reorders back: Card first, banner-svelte second (restores add order)', async ({ page }) => {
    await page.goto('/pages/edit/en/svelte-home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    await clickInstanceToolbarButton(page, 0, 'Move Down');
    await expect(async () => {
      await saveDraft(page);
      const res = await page.request.get('/api/pages/draft/en/svelte-home.model.json');
      const model = await res.json();
      const bodyComponents = model.components
        .filter((c: { zoneId: string }) => c.zoneId === 'zone-body')
        .sort((a: { order: number }, b: { order: number }) => a.order - b.order);
      expect(bodyComponents[0].type).toContain('/card');
      expect(bodyComponents[1].type).toContain('/banner');
    }).toPass({ timeout: 15_000 });
  });

  test('deletes a throwaway instance; it stays absent from the draft model.json', async ({ page }) => {
    await page.goto('/pages/edit/en/svelte-home');
    const frame = page.frameLocator('iframe[src*="mode=edit"]');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    await addComponentToPageViaIframe(page, 'component-picker-item-card');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(3, { timeout: 15_000 });

    await clickInstanceToolbarButton(page, 2, 'Delete');
    await expect(frame.locator('[data-instance-index]')).toHaveCount(2, { timeout: 15_000 });

    await expect(async () => {
      await saveDraft(page);
      const res = await page.request.get('/api/pages/draft/en/svelte-home.model.json');
      const model = await res.json();
      const bodyComponents = model.components.filter((c: { zoneId: string }) => c.zoneId === 'zone-body');
      expect(bodyComponents).toHaveLength(2);
    }).toPass({ timeout: 15_000 });
  });

  test('publishes; wknd-svelte renders the header/footer fragments and authored content', async ({ page, request }) => {
    await page.goto('/pages/edit/en/svelte-home');
    await page.getByTestId('pageactions').click();
    await page.getByTestId('pageactions-item-publish-page').click();
    await expect(page.getByTestId('page-status')).toHaveText('Status: Published');

    // Confirms the earlier deleted throwaway Card instance stays gone through a full
    // publish, not just the draft — exactly one card and one banner remain in the body zone.
    const publishedRes = await request.get(`/api/pages/en/svelte-home.model.json`);
    expect(publishedRes.ok()).toBeTruthy();
    const publishedJson = await publishedRes.json();
    const publishedCards = publishedJson.components.filter((c: { type: string }) => c.type.endsWith('/card'));
    const publishedBanners = publishedJson.components.filter((c: { type: string }) => c.type.endsWith('/banner'));
    expect(publishedCards).toHaveLength(1);
    expect(publishedBanners).toHaveLength(1);

    // wknd-svelte ADAPTER content — out of scope per this repo's CLAUDE.md — stays on
    // getByText/CSS locators, not testids.
    await page.goto(`${ADAPTER_URL}/en/svelte-home`);
    await expect(page.getByText('WKND EN', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('WKND Svelte Adventures', { exact: true })).toBeVisible();
    await expect(page.getByText('© 2026 WKND', { exact: true })).toBeVisible();
    await expect(page.getByText('View full pricing', { exact: true })).toBeVisible();
  });
});
