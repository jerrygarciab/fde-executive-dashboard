import type { ReactNode } from 'react';

interface SelectProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
}

export function Select<T extends string>({ id, label, value, options, onChange }: SelectProps<T>) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="select-wrap">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </span>
    </div>
  );
}

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  primary?: boolean;
  small?: boolean;
  disabled?: boolean;
  label?: string;
  type?: 'button' | 'submit';
}

export function Button({ children, onClick, primary, small, disabled, label, type = 'button' }: ButtonProps) {
  return (
    <button type={type} className={`btn${primary ? ' primary' : ''}${small ? ' small' : ''}`} onClick={onClick} disabled={disabled} aria-label={label}>
      {children}
    </button>
  );
}

export function BackButton({ onClick, to }: { onClick: () => void; to: string }) {
  return (
    <Button onClick={onClick} label={`Back to ${to}`}>
      ← Back to {to}
    </Button>
  );
}
