import { useId, useState, type ReactNode } from 'react';
import { formatForInput, parseNumber } from './parseNumber';

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 ' +
  'shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 ' +
  'aria-[invalid=true]:border-red-500 aria-[invalid=true]:ring-red-100';

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}

/** Label, input and an optional error or hint below it. */
function FieldShell({ id, label, error, hint, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-slate-600">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: ReactNode) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  hint?: ReactNode;
  id?: string;
  placeholder?: string;
}

export function TextField({
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  id,
  placeholder,
}: TextFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell id={fieldId} label={label} error={error} hint={hint}>
      <input
        id={fieldId}
        type="text"
        className={inputClass}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
      />
    </FieldShell>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  /** Called with the parsed number, or NaN when the text is not a number. */
  onChange: (value: number) => void;
  onBlur?: () => void;
  error?: string;
  hint?: ReactNode;
  /** Shown after the input, e.g. a currency code or "%". */
  suffix?: string;
  id?: string;
  placeholder?: string;
}

/**
 * A number input that keeps what the user typed (e.g. "12," while typing "12,5") and reports
 * the parsed value. It accepts both "." and "," as the decimal separator.
 */
export function NumberField({
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  suffix,
  id,
  placeholder,
}: NumberFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const [text, setText] = useState(() => formatForInput(value));
  const [shownValue, setShownValue] = useState(value);

  // The value changed from outside (e.g. "Load example"): show it, unless the text already means it.
  if (!Object.is(value, shownValue)) {
    setShownValue(value);
    if (!Object.is(parseNumber(text), value)) setText(formatForInput(value));
  }

  return (
    <FieldShell id={fieldId} label={label} error={error} hint={hint}>
      <div className="relative">
        <input
          id={fieldId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={`${inputClass} tabular-nums ${suffix ? 'pr-12' : ''}`}
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            const next = e.target.value;
            const parsed = parseNumber(next);
            setText(next);
            setShownValue(parsed);
            onChange(parsed);
          }}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, error, hint)}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500">
            {suffix}
          </span>
        )}
      </div>
    </FieldShell>
  );
}

interface SelectFieldProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  id?: string;
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  id,
}: SelectFieldProps<T>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell id={fieldId} label={label}>
      <select
        id={fieldId}
        className={inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

interface CheckboxFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}

export function CheckboxField({ label, checked, onChange, hint }: CheckboxFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-transparent select-none" aria-hidden="true">
        .
      </span>
      <label htmlFor={id} className="flex min-h-9 items-center gap-2 text-sm text-slate-700">
        <input
          id={id}
          type="checkbox"
          className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
}
