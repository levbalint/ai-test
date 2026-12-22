import { Button } from './ui';

interface Props {
  onAdd: () => void;
  onLoadExample: () => void;
}

export function EmptyState({ onAdd, onLoadExample }: Props) {
  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <h2 className="text-lg font-semibold text-slate-900">Start with your ETFs</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
        Add the ETFs you own, set a target percentage for each and enter how much you want to
        invest. The calculator tells you what to buy to stay on target, without selling.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button variant="primary" onClick={onAdd}>
          Add your first ETF
        </Button>
        <Button onClick={onLoadExample}>Load example</Button>
      </div>
    </section>
  );
}
