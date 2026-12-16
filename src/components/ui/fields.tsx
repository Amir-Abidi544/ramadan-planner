import { Alert } from './icons';
import type { Dict } from '../../i18n';

export type Errors = Record<string, string>;

/** Translated message for an error key, or undefined. */
export function errorText(d: Dict, errors: Errors, field: string): string | undefined {
  const key = errors[field];
  if (!key) return undefined;
  return (d.errors as Record<string, string>)[key] ?? d.errors.required;
}

export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-danger">
      <Alert />
      {message}
    </p>
  );
}

/** aria-describedby built from the ids that are actually rendered. */
export function describedBy(...ids: Array<string | false | undefined>): string | undefined {
  const list = ids.filter(Boolean).join(' ');
  return list || undefined;
}
