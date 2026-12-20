import type { Cents } from './types.js';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const int = new Intl.NumberFormat('pt-BR');

export const formatMoney = (cents: Cents): string => brl.format(cents / 100);

export const formatInt = (n: number): string => int.format(n);

export const formatDate = (iso: string): string => new Date(iso).toLocaleDateString('pt-BR');

export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** Converte "1.234,56" ou "1234.56" em centavos. Retorna NaN se não for um número. */
export function parseMoney(input: string): Cents {
  const clean = input.replace(/[^\d,.-]/g, '');
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  const value = Number(normalized);
  return Number.isFinite(value) && normalized !== '' ? Math.round(value * 100) : Number.NaN;
}

/** Variação percentual entre dois valores; null quando não há base de comparação. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}
