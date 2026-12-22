import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { STORAGE_KEY } from '../storage/storage';
import { memoryStorage, renderApp } from '../test/renderApp';

const card = (name: string) => screen.getByRole('article', { name });

async function replaceText(user: UserEvent, element: HTMLElement, text: string) {
  await user.clear(element);
  await user.type(element, text);
}

describe('Dashboard', () => {
  it('shows an empty state with ways to start', () => {
    renderApp();
    expect(screen.getByRole('heading', { name: 'Start with your ETFs' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add your first ETF' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load example' })).toBeInTheDocument();
  });

  it('loads the example portfolio with calculated values', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Load example' }));

    expect(screen.getByText('2,000,000 HUF')).toBeInTheDocument();
    const nesg = card('NESG');
    expect(within(nesg).getByText('850,000 HUF')).toBeInTheDocument();
    expect(within(nesg).getByText('42.50%')).toBeInTheDocument();
    expect(within(nesg).getByText('+2.50%')).toBeInTheDocument();
    expect(screen.getByLabelText('Amount to invest')).toHaveValue('200000');
  });

  it('adds an ETF, focuses its ticker and updates values as you type', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Add your first ETF' }));

    const ticker = screen.getByLabelText('Ticker');
    expect(ticker).toHaveFocus();
    await user.type(ticker, 'vuaa');
    expect(ticker).toHaveValue('VUAA');

    const etf = card('VUAA');
    await replaceText(user, within(etf).getByLabelText('Shares owned'), '2,5');
    await replaceText(user, within(etf).getByLabelText('Price per share'), '100');
    await replaceText(user, within(etf).getByLabelText('Target'), '100');

    expect(within(etf).getByText('250 HUF')).toBeInTheDocument();
    expect(within(etf).getByText('100.00%')).toBeInTheDocument();
  });

  it('shows a field error after leaving an invalid field', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Add your first ETF' }));
    const price = screen.getByLabelText('Price per share');

    expect(screen.queryByText(/price per share must be greater than zero/)).not.toBeInTheDocument();
    await user.click(price);
    await user.tab();
    expect(price).toHaveAccessibleDescription('ETF 1: price per share must be greater than zero.');
  });

  it('warns when targets do not add up to 100%', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Load example' }));
    await replaceText(user, within(card('IDTP')).getByLabelText('Target'), '10');
    expect(
      screen.getByText('Targets add up to 90.00%. They must add up to 100%.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Must add up to 100%')).toBeInTheDocument();
  });

  it('asks for an exchange rate when an ETF trades in another currency', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Load example' }));
    expect(screen.queryByRole('heading', { name: 'Exchange rates' })).not.toBeInTheDocument();

    await user.selectOptions(within(card('VUAA')).getByLabelText('Currency'), 'EUR');
    const rate = screen.getByLabelText('1 EUR =');
    expect(screen.getByText('Some exchange rates are missing')).toBeInTheDocument();

    await user.type(rate, '400');
    expect(rate).toHaveAccessibleDescription('1 HUF = 0.0025 EUR');
    // 20 shares × 39,000 EUR × 400 = 312,000,000 HUF
    expect(within(card('VUAA')).getByText('312,000,000 HUF')).toBeInTheDocument();
  });

  it('removes an ETF', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Load example' }));
    await user.click(screen.getByRole('button', { name: 'Remove IDTP' }));
    expect(screen.queryByRole('article', { name: 'IDTP' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('resets only after confirmation', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Load example' }));

    await user.click(screen.getByRole('button', { name: 'Reset portfolio' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getAllByRole('article')).toHaveLength(3);

    await user.click(screen.getByRole('button', { name: 'Reset portfolio' }));
    await user.click(screen.getByRole('button', { name: 'Yes, reset' }));
    expect(screen.getByRole('heading', { name: 'Start with your ETFs' })).toBeInTheDocument();
  });

  it('restores saved data and warns when saved data was unreadable', async () => {
    const storage = memoryStorage();
    const first = renderApp(storage);
    await first.user.click(screen.getByRole('button', { name: 'Load example' }));
    first.unmount();

    renderApp(storage);
    expect(screen.getAllByRole('article')).toHaveLength(3);

    first.unmount();
    renderApp(memoryStorage({ [STORAGE_KEY]: '{broken' }));
    expect(screen.getByText(/could not be read/)).toBeInTheDocument();
  });
});
