import { expect, test } from '@playwright/test';

test('app loads and shows its title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('ETF Portfolio Calculator');
  await expect(
    page.getByRole('heading', { level: 1, name: 'ETF Portfolio Calculator' }),
  ).toBeVisible();
});
