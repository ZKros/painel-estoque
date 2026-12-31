import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export const IS_PUBLIC = 'isPublic';

/** Marca uma rota como pública. Todas as outras exigem token JWT. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
}

export type AuthedRequest = Request & { user?: JwtPayload };

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthedRequest>().user);
