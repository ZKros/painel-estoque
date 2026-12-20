import { BadRequestException } from '@nestjs/common';

/** Lê paginação da query string com limites seguros. */
export function parsePagination(query: Record<string, string | undefined>) {
  const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.pageSize ?? '10', 10) || 10));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Converte "AAAA-MM-DD" em intervalo de datas [início do dia, fim do dia]. */
export function parseDayRange(from?: string, to?: string) {
  for (const d of [from, to]) {
    if (d && !DAY.test(d)) throw new BadRequestException(`Data inválida: ${d}. Use AAAA-MM-DD.`);
  }
  return {
    gte: from ? new Date(`${from}T00:00:00`) : undefined,
    lte: to ? new Date(`${to}T23:59:59.999`) : undefined,
  };
}
