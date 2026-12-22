import type { AppState } from './appState';

/**
 * The example from the requirements (§4): 780,000 / 850,000 / 370,000 HUF with targets
 * 40/40/20 and 200,000 HUF to invest. Share prices are illustrative, not market data.
 */
export function createExampleState(): AppState {
  return {
    investment: 200_000,
    portfolio: {
      baseCurrency: 'HUF',
      rates: {},
      holdings: [
        {
          id: 'example-vuaa',
          ticker: 'VUAA',
          name: '',
          shares: 20,
          price: 39_000,
          currency: 'HUF',
          targetPercent: 40,
          fractional: true,
          fractionalDecimals: 3,
        },
        {
          id: 'example-nesg',
          ticker: 'NESG',
          name: '',
          shares: 100,
          price: 8_500,
          currency: 'HUF',
          targetPercent: 40,
          fractional: false,
          fractionalDecimals: 3,
        },
        {
          id: 'example-idtp',
          ticker: 'IDTP',
          name: '',
          shares: 100,
          price: 3_700,
          currency: 'HUF',
          targetPercent: 20,
          fractional: true,
          fractionalDecimals: 3,
        },
      ],
    },
  };
}
