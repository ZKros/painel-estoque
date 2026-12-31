import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { BusinessRuleError } from '@painel/shared';
import type { Response } from 'express';

/** Regras de negócio violadas (ex.: estoque insuficiente) viram 422 com a mensagem para o usuário. */
@Catch(BusinessRuleError)
export class BusinessErrorFilter implements ExceptionFilter {
  catch(error: BusinessRuleError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    res.status(HttpStatus.UNPROCESSABLE_ENTITY).json({
      statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      error: 'Unprocessable Entity',
      message: error.message,
    });
  }
}
