import type { SelectHTMLAttributes } from 'react';

interface BrandedSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export function BrandedSelect({ label, className = '', id, children, ...rest }: BrandedSelectProps) {
  return (
    <div className="inline-flex items-center gap-2.5">
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-semibold tracking-wider text-white/65 uppercase"
        >
          {label}
        </label>
      )}
      <select id={id} className={`branded-select ${className}`} {...rest}>
        {children}
      </select>
    </div>
  );
}
