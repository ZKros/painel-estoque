import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthResponse, LoginInput, User } from '@painel/shared';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from './auth.decorators.js';

// Hash de uma senha qualquer, usado quando o e-mail não existe: assim o login leva o mesmo tempo
// nos dois casos e não dá para descobrir quais e-mails estão cadastrados medindo a resposta.
const DUMMY_HASH = bcrypt.hashSync('senha-que-nao-existe', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login({ email, password }: LoginInput): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    // Mesma mensagem para e-mail inexistente e senha errada, para não revelar quais e-mails existem.
    const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) throw new UnauthorizedException('E-mail ou senha incorretos');

    const payload: JwtPayload = { sub: user.id, email: user.email, name: user.name };
    return {
      token: await this.jwt.signAsync(payload),
      user: { id: user.id, name: user.name, email: user.email },
    };
  }

  async me(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
    if (!user) throw new UnauthorizedException('Usuário não encontrado');
    return user;
  }
}
