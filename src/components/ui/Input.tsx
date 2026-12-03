import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Input({
  label,
  hint,
  error,
  id,
  className = "",
  ...props
}: InputProps) {
  const inputId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-ink"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={inputId && (error || hint) ? `${inputId}-help` : undefined}
        className={`min-h-11 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-muted/75 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 sm:text-sm ${
          error ? "border-[var(--status-danger)]" : "border-[var(--border-hairline)]"
        } ${className}`}
        {...props}
      />
      {hint && !error && (
        <p id={inputId ? `${inputId}-help` : undefined} className="text-xs text-muted">{hint}</p>
      )}
      {error && <p id={inputId ? `${inputId}-help` : undefined} className="text-xs text-danger">{error}</p>}
    </div>
  );
}
