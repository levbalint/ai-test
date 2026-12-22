import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * The card of one ETF, found by its ticker (or "ETF n" before a ticker is entered). Cards being
 * filled in are found by position instead, because typing the ticker renames them.
 */
const etf = (page: Page, name: string) => page.getByRole('article', { name });
const results = (page: Page) => page.getByRole('region', { name: 'Recommended purchases' });
const purchaseRow = (page: Page, ticker: string) =>
  results(page).getByRole('row', { name: new RegExp(`^${ticker}\\b`) });

interface EtfInput {
  ticker: string;
  shares: string;
  price: string;
  target: string;
  fractional: boolean;
}

async function fillEtf(card: Locator, input: EtfInput) {
  await card.getByLabel('Ticker').fill(input.ticker);
  await card.getByLabel('Shares owned').fill(input.shares);
  await card.getByLabel('Price per share').fill(input.price);
  await card.getByLabel('Target').fill(input.target);
  await card.getByLabel('Fractional shares').setChecked(input.fractional);
}

/** Builds the requirements example (§4) by hand, the way a user would. */
async function createExamplePortfolio(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add your first ETF' }).click();
  await fillEtf(page.getByRole('article').nth(0), {
    ticker: 'VUAA',
    shares: '20',
    price: '39000',
    target: '40',
    fractional: true,
  });
  await page.getByRole('button', { name: 'Add ETF' }).click();
  await fillEtf(page.getByRole('article').nth(1), {
    ticker: 'NESG',
    shares: '100',
    price: '8500',
    target: '40',
    fractional: false,
  });
  await page.getByRole('button', { name: 'Add ETF' }).click();
  await fillEtf(page.getByRole('article').nth(2), {
    ticker: 'IDTP',
    shares: '100',
    price: '3700',
    target: '20',
    fractional: true,
  });
}

test('creates a portfolio, sets targets and gets recommended purchases', async ({ page }) => {
  await createExamplePortfolio(page);

  const overview = page.getByLabel('Portfolio overview');
  await expect(overview).toContainText('2,000,000 HUF');
  await expect(overview).toContainText('100.00% ✓');
  await expect(etf(page, 'NESG')).toContainText('42.50%');

  await page.getByLabel('Amount to invest').fill('200000');

  await expect(purchaseRow(page, 'NESG')).toContainText('4 shares');
  await expect(purchaseRow(page, 'VUAA')).toContainText('2.512 shares');
  await expect(purchaseRow(page, 'IDTP')).toContainText('18.387 shares');
  await expect(results(page).getByLabel('Purchase summary')).toContainText('0 HUF');
  await expect(results(page).getByText('Allocation per ETF')).toBeVisible();
});

test('editing and removing ETFs updates the recommendation', async ({ page }) => {
  await createExamplePortfolio(page);
  await page.getByLabel('Amount to invest').fill('200000');
  await expect(purchaseRow(page, 'NESG')).toContainText('4 shares');

  // Targets that do not add up block the calculation with a clear message.
  await etf(page, 'IDTP').getByLabel('Target').fill('10');
  await expect(results(page)).toContainText('Targets add up to 90.00%. They must add up to 100%.');
  await expect(results(page).getByRole('table')).toHaveCount(0);

  // Fixing it brings the recommendation back.
  await etf(page, 'IDTP').getByLabel('Target').fill('20');
  await expect(purchaseRow(page, 'NESG')).toContainText('4 shares');

  // Editing a price changes what to buy: at 20,000 HUF a share NESG is far above its target,
  // so it gets nothing and the app says why.
  await etf(page, 'NESG').getByLabel('Price per share').fill('20000');
  await expect(purchaseRow(page, 'NESG')).toContainText('Nothing');
  await expect(results(page)).toContainText(
    'NESG is already above its target, so no new money goes to it.',
  );

  // Removing an ETF removes it from the results too.
  await page.getByRole('button', { name: 'Remove IDTP' }).click();
  await expect(etf(page, 'IDTP')).toHaveCount(0);
  await expect(results(page)).toContainText('Targets add up to 80.00%');
});

test('handles ETFs traded in another currency', async ({ page }) => {
  await createExamplePortfolio(page);
  await page.getByLabel('Amount to invest').fill('200000');

  // VUAA trades in EUR: 20 × 97.50 EUR × 400 = 780,000 HUF, the same value as before.
  const vuaa = etf(page, 'VUAA');
  await vuaa.getByLabel('Currency').selectOption('EUR');
  await vuaa.getByLabel('Price per share').fill('97.5');
  await expect(results(page)).toContainText('Enter a positive exchange rate: 1 EUR = ? HUF.');

  await page.getByLabel('1 EUR =').fill('400');
  await expect(vuaa).toContainText('780,000 HUF');
  await expect(purchaseRow(page, 'VUAA')).toContainText('2.512 shares');
  // Foreign costs are shown in both currencies.
  await expect(purchaseRow(page, 'VUAA')).toContainText('EUR');
});

test('restores the saved portfolio after a reload', async ({ page }) => {
  await createExamplePortfolio(page);
  await page.getByLabel('Amount to invest').fill('200000');
  await expect(purchaseRow(page, 'NESG')).toContainText('4 shares');

  await page.reload();

  await expect(etf(page, 'VUAA').getByLabel('Shares owned')).toHaveValue('20');
  await expect(etf(page, 'NESG').getByLabel('Fractional shares')).not.toBeChecked();
  await expect(page.getByLabel('Amount to invest')).toHaveValue('200000');
  await expect(purchaseRow(page, 'NESG')).toContainText('4 shares');
});

test('resets the portfolio only after confirmation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Load example' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);

  await page.getByRole('button', { name: 'Reset portfolio' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);

  await page.getByRole('button', { name: 'Reset portfolio' }).click();
  await page.getByRole('button', { name: 'Yes, reset' }).click();
  await expect(page.getByRole('heading', { name: 'Start with your ETFs' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Start with your ETFs' })).toBeVisible();
});

test('works with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Keyboard navigation is a desktop concern');
  await page.goto('/');

  // Tab from the top of the page to "Add your first ETF" and press Enter.
  const add = page.getByRole('button', { name: 'Add your first ETF' });
  for (let i = 0; i < 10 && !(await add.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(add).toBeFocused();
  await page.keyboard.press('Enter');

  // Focus moves into the new ETF's ticker field; type the whole ETF with Tab between fields.
  await expect(etf(page, 'ETF 1').getByLabel('Ticker')).toBeFocused();
  await page.keyboard.type('ABC');
  await page.keyboard.press('Tab'); // name
  await page.keyboard.press('Tab'); // shares
  await page.keyboard.type('10');
  await page.keyboard.press('Tab'); // price
  await page.keyboard.type('50');
  await page.keyboard.press('Tab'); // currency
  await page.keyboard.press('Tab'); // target
  await page.keyboard.type('100');
  await page.keyboard.press('Tab'); // fractional
  await page.keyboard.press('Space');
  await expect(etf(page, 'ABC').getByLabel('Fractional shares')).toBeChecked();

  await page.getByLabel('Amount to invest').focus();
  await page.keyboard.type('100');
  await expect(purchaseRow(page, 'ABC')).toContainText('2 shares');
});
