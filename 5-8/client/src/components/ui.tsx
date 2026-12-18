import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { STATUS_LABEL } from '../lib/status';
import type { Status } from '../lib/types';

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}

const buttonBase =
  'inline-flex cursor-pointer items-center justify-center rounded-lg px-5 text-[15px] font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60';

export function buttonClass(variant: 'primary' | 'outline' = 'primary', className = '') {
  const look =
    variant === 'primary'
      ? 'h-[46px] bg-primary text-white hover:bg-primary-dark'
      : 'h-[50px] border-2 border-primary bg-white text-primary hover:bg-primary-light';
  return `${buttonBase} ${look} ${className}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline';
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}

export const inputClass =
  'h-[46px] w-full rounded-lg border border-field bg-white px-3 text-[15px] text-ink placeholder:text-gray-500 transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';

const labelClass = 'mb-1.5 block text-sm font-semibold';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Элемент справа от подписи, например ссылка */
  labelAside?: ReactNode;
  error?: string | null;
}

export function TextField({ label, labelAside, error, className = '', ...props }: TextFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {labelAside}
      </div>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${inputClass} ${error ? 'border-red-600' : ''}`}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: { value: string; label: string }[];
}

export function SelectField({ label, options, className = '', ...props }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <select id={id} className={`${inputClass} cursor-pointer appearance-none pr-10`} {...props}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="expand_more" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[20px] text-gray-500" />
      </div>
    </div>
  );
}

export function Card({ as: Tag = 'section', className = '', children }: { as?: 'section' | 'aside' | 'article' | 'div'; className?: string; children: ReactNode }) {
  return <Tag className={`rounded-xl bg-white p-6 sm:p-8 ${className}`}>{children}</Tag>;
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-[28px] font-bold leading-tight">{children}</h1>;
}

const statusLook: Record<Status, string> = {
  new: 'bg-gray-200 text-gray-800',
  queued: 'bg-blue-100 text-blue-900',
  printing: 'bg-amber-100 text-amber-900',
  done: 'bg-emerald-100 text-emerald-900',
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex h-[26px] items-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium ${statusLook[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Notice({ tone = 'success', children }: { tone?: 'success' | 'error'; children: ReactNode }) {
  const look = tone === 'success' ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900';
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm font-medium ${look}`}>
      <Icon name={tone === 'success' ? 'check_circle' : 'error'} className="text-[20px]" />
      <span>{children}</span>
    </p>
  );
}

export function Loading({ label = 'Загрузка…' }: { label?: string }) {
  return (
    <p role="status" className="py-10 text-center text-[15px] text-gray-600">
      {label}
    </p>
  );
}
