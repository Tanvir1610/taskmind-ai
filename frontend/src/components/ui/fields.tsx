import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, type ReactNode, useId, useState } from "react";

const CONTROL =
  "w-full rounded-lg border bg-surface px-3 text-[0.9375rem] text-ink placeholder:text-muted disabled:opacity-60";
const border = (error?: string) => (error ? "border-danger" : "border-control");

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  /** Shown at the right of the label, such as an AI button. */
  action?: ReactNode;
}

/** Connects a label, hint and error message to an input, including for screen readers. */
function Field({
  label,
  error,
  hint,
  action,
  children,
}: FieldProps & { children: (a11y: ComponentProps<"input">) => ReactNode }) {
  const id = useId();
  const message = error ?? hint;
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex min-h-6 items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {action}
      </div>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": message ? `${id}-message` : undefined,
      })}
      {message && (
        <p id={`${id}-message`} className={`mt-1.5 text-sm ${error ? "text-danger" : "text-muted"}`}>
          {message}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, error, hint, action, ...props }: FieldProps & ComponentProps<"input">) {
  return (
    <Field label={label} error={error} hint={hint} action={action}>
      {(a11y) => <input className={`${CONTROL} ${border(error)} h-11`} {...a11y} {...props} />}
    </Field>
  );
}

export function PasswordField({ label, error, hint, ...props }: FieldProps & ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => (
        <div className="relative">
          <input
            className={`${CONTROL} ${border(error)} h-11 pr-11`}
            {...a11y}
            {...props}
            type={visible ? "text" : "password"}
          />
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-lg text-muted hover:text-ink"
          >
            <Icon size={18} aria-hidden />
          </button>
        </div>
      )}
    </Field>
  );
}

export function TextArea({ label, error, hint, action, ...props }: FieldProps & ComponentProps<"textarea">) {
  return (
    <Field label={label} error={error} hint={hint} action={action}>
      {({ id, "aria-invalid": invalid, "aria-describedby": describedBy }) => (
        <textarea
          id={id}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={`${CONTROL} ${border(error)} block resize-y py-2.5 leading-relaxed`}
          {...props}
        />
      )}
    </Field>
  );
}

export function SelectField({
  label,
  error,
  hint,
  action,
  children,
  ...props
}: FieldProps & ComponentProps<"select">) {
  return (
    <Field label={label} error={error} hint={hint} action={action}>
      {({ id, "aria-invalid": invalid, "aria-describedby": describedBy }) => (
        <select
          id={id}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={`${CONTROL} ${border(error)} h-11`}
          {...props}
        >
          {children}
        </select>
      )}
    </Field>
  );
}

/** A compact select without a visible label, for filter bars and table rows. */
export function InlineSelect({ label, className = "", ...props }: ComponentProps<"select"> & { label: string }) {
  return (
    <select
      aria-label={label}
      title={label}
      className={`h-10 min-w-0 rounded-lg border border-control bg-surface px-2.5 text-sm text-ink disabled:opacity-60 ${className}`}
      {...props}
    />
  );
}

export function options<K extends string>(labels: Record<K, string>) {
  return (Object.entries(labels) as [K, string][]).map(([value, text]) => (
    <option key={value} value={value}>
      {text}
    </option>
  ));
}
