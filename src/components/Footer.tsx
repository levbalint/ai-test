import { useState } from 'react';
import { Button } from './ui';

interface Props {
  canReset: boolean;
  onReset: () => void;
}

export function Footer({ canReset, onReset }: Props) {
  const [confirming, setConfirming] = useState(false);
  return (
    <footer className="mx-auto max-w-6xl px-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
        <p className="max-w-xl text-xs text-slate-500">
          This is a calculator, not financial advice. Prices and exchange rates are what you enter.
          Your data is stored only in this browser.
        </p>
        {canReset &&
          (confirming ? (
            <div
              role="group"
              aria-label="Confirm reset"
              className="flex flex-wrap items-center gap-2"
            >
              <span className="text-sm text-slate-700">Delete all ETFs and settings?</span>
              <Button
                variant="danger"
                onClick={() => {
                  onReset();
                  setConfirming(false);
                }}
              >
                Yes, reset
              </Button>
              <Button onClick={() => setConfirming(false)} autoFocus>
                Cancel
              </Button>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setConfirming(true)}>
              Reset portfolio
            </Button>
          ))}
      </div>
    </footer>
  );
}
