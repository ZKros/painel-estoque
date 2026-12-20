import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { ZodError } from 'zod';

/** Leva os erros de validação do schema compartilhado para os campos do formulário. */
export function applyZodErrors<T extends FieldValues>(error: ZodError, setError: UseFormSetError<T>) {
  for (const issue of error.issues) {
    const field = issue.path.join('.');
    if (field) setError(field as Path<T>, { message: issue.message });
  }
}

/** Formata centavos para o campo de texto do formulário (ex.: 1990 → "19,90"). */
export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');
