import { Catch, ForbiddenException, Logger, UnauthorizedException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request } from 'express';

const logger = new Logger('seguranca');

/**
 * Registra recusas que podem indicar ataque (senha errada, token forjado ou vencido, excesso de
 * requisições) e deixa a resposta a cargo do filtro padrão do Nest. O log leva só o tipo, o IP e
 * a rota, nunca e-mail, senha, token ou parâmetros de busca.
 */
@Catch(UnauthorizedException, ForbiddenException, ThrottlerException)
export class SecurityLogFilter extends BaseExceptionFilter {
  catch(error: UnauthorizedException | ForbiddenException | ThrottlerException, host: ArgumentsHost) {
    const req = host.switchToHttp().getRequest<Request>();
    const type = eventType(error, req);
    if (type) logger.warn(`${type} ip=${req.ip} ${req.method} ${req.path}`);
    super.catch(error, host);
  }
}

function eventType(error: Error, req: Request): string | undefined {
  if (error instanceof ThrottlerException) return 'limite-de-requisicoes';
  if (error instanceof ForbiddenException) return 'acesso-negado';
  if (req.path.endsWith('/auth/login')) return 'credenciais-invalidas';
  // Sem cabeçalho é só alguém deslogado; com cabeçalho, o token era inválido ou estava vencido.
  return req.headers.authorization ? 'token-invalido' : undefined;
}
