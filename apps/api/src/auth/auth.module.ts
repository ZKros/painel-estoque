import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from './auth.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

/** Valor que está no .env.example; aceito em desenvolvimento, recusado em produção. */
const EXAMPLE_SECRET = 'troque-por-um-segredo-longo-e-aleatorio-de-32+-caracteres';

@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret || secret.length < 32) throw new Error('JWT_SECRET precisa ter pelo menos 32 caracteres');
        if (secret === EXAMPLE_SECRET && process.env.NODE_ENV === 'production') {
          throw new Error('Troque o JWT_SECRET de exemplo antes de rodar em produção');
        }
        return {
          secret,
          // Algoritmo fixo: um token assinado com outro algoritmo é recusado.
          signOptions: { algorithm: 'HS256', expiresIn: (process.env.JWT_EXPIRES_IN ?? '8h') as `${number}h` },
          verifyOptions: { algorithms: ['HS256'] },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AuthModule {}
