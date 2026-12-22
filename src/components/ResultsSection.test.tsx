import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test/renderApp';

const results = () => screen.getByRole('region', { name: 'Recommended purchases' });
const card = (name: string) => screen.getByRole('article', { name });

async function replaceText(user: UserEvent, element: HTMLElement, text: string) {
  await user.clear(element);
  await user.type(element, text);
}

describe('ResultsSection', () => {
  it('recommends purchases for the example portfolio', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Load example' }));

    const table = await within(results()).findByRole('table', {
      name: 'Recommended purchases per ETF',
    });
    const nesg = within(table).getByRole('row', { name: /NESG/ });
    expect(within(nesg).getByText('4 shares')).toBeInTheDocument();
    expect(within(nesg).getByText('34,000 HUF')).toBeInTheDocument();
    expect(within(table).getByRole('row', { name: /VUAA/ })).toHaveTextContent('2.512 shares');

    expect(within(results()).getByText('Cash left over').nextSibling).toHaveTextContent('0 HUF');
    expect(within(results()).getByText('2,200,000 HUF')).toBeInTheDocument();
  });

  it('lists what to fix instead of showing misleading numbers', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Load example' }));
    await replaceText(user, within(card('IDTP')).getByLabelText('Target'), '10');

    expect(
      await within(results()).findByText('Targets add up to 90.00%. They must add up to 100%.'),
    ).toBeInTheDocument();
    expect(within(results()).queryByRole('table')).not.toBeInTheDocument();
  });

  it('asks for an amount when the investment is zero', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Load example' }));
    await replaceText(user, screen.getByLabelText('Amount to invest'), '0');

    expect(
      await within(results()).findByText('Enter an amount to invest to see recommendations.'),
    ).toBeInTheDocument();
  });

  it('explains when the budget is too small for a whole share', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Load example' }));
    await replaceText(user, screen.getByLabelText('Amount to invest'), '5000');

    expect(
      await within(results()).findByText(
        'The budget is less than one share of NESG (8,500 HUF), so nothing is bought.',
      ),
    ).toBeInTheDocument();
  });
});
