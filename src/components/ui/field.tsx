import type { ReactNode } from "react";

const controlBase =
  "w-full rounded-xl border bg-night/70 px-4 py-3 text-base text-cream placeholder:text-sage/45 transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400";

function controlState(hasError: boolean) {
  return hasError
    ? "border-berry-400/80 focus:border-berry-400"
    : "border-sage/20 hover:border-sage/35 focus:border-gold-500/70";
}

interface FieldShellProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  counter?: { length: number; max: number };
  children: ReactNode;
}

/** Label, dica, contador e mensagem de erro acessíveis em volta de um controle. */
function FieldShell({ id, label, hint, error, optional, counter, children }: FieldShellProps) {
  const over = counter ? counter.length > counter.max : false;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-cream">
          {label}
          {optional ? <span className="ml-1.5 font-normal text-sage/70">(opcional)</span> : null}
        </label>
        {counter ? (
          <span
            id={`${id}-counter`}
            className={`text-xs tabular-nums ${over ? "font-semibold text-berry-400" : "text-sage/70"}`}
          >
            {counter.length}/{counter.max}
          </span>
        ) : null}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-xs leading-relaxed text-sage/80">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-berry-400" role="alert">
          <span aria-hidden="true">•</span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string, counter?: boolean) {
  return [hint ? `${id}-hint` : "", error ? `${id}-error` : "", counter ? `${id}-counter` : ""]
    .filter(Boolean)
    .join(" ") || undefined;
}

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  optional?: boolean;
  placeholder?: string;
  type?: "text" | "date";
  autoComplete?: string;
  maxLength?: number;
  max?: string;
  showCounter?: boolean;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  optional,
  placeholder,
  type = "text",
  autoComplete,
  maxLength,
  max,
  showCounter = false,
}: TextFieldProps) {
  const counter = showCounter && maxLength ? { length: value.length, max: maxLength } : undefined;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} counter={counter}>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        // Permitimos digitar um pouco além do limite para a validação explicar o problema.
        maxLength={maxLength ? maxLength + 20 : undefined}
        max={max}
        required={!optional}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error, Boolean(counter))}
        className={`${controlBase} ${controlState(Boolean(error))} min-h-12 [color-scheme:dark]`}
      />
    </FieldShell>
  );
}

interface TextAreaProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  error?: string;
  hint?: string;
  optional?: boolean;
  placeholder?: string;
  rows?: number;
  className?: string;
}

export function TextArea({
  id,
  label,
  value,
  onChange,
  maxLength,
  error,
  hint,
  optional,
  placeholder,
  rows = 3,
  className = "",
}: TextAreaProps) {
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      optional={optional}
      counter={{ length: value.length, max: maxLength }}
    >
      <textarea
        id={id}
        name={id}
        value={value}
        rows={rows}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength + 50}
        required={!optional}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error, true)}
        className={`${controlBase} ${controlState(Boolean(error))} resize-y leading-relaxed ${className}`}
      />
    </FieldShell>
  );
}
