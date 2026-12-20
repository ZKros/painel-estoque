# Segurança

Encontrou uma vulnerabilidade? Não abra uma issue pública: use a aba **Security → Report a vulnerability** deste repositório.

## O que o projeto faz para se proteger

- **Autenticação:** senhas com bcrypt, JWT com algoritmo fixo (HS256) e segredo de no mínimo 32 caracteres; o segredo de exemplo é recusado em produção.
- **Força bruta:** no máximo 10 tentativas de login por minuto por IP, além de um limite geral por IP; o login responde no mesmo tempo para e-mail existente ou não.
- **Entrada:** todo corpo e parâmetro de busca é validado com Zod, com tamanho máximo; valores que estourariam o banco são recusados.
- **Banco:** consultas pelo Prisma (parametrizadas), transação com controle otimista nas mudanças de estoque e `CHECK (stock >= 0)` no próprio banco.
- **HTTP:** cabeçalhos de segurança com Helmet, CORS restrito às origens configuradas e documentação (Swagger) desligada em produção.
- **Relatórios:** textos que começam com `=`, `+`, `-` ou `@` são neutralizados no CSV, para não virarem fórmulas no Excel.
- **Dependências:** `npm audit` no CI, e o Dependabot abre PR automaticamente quando alguma dependência tem vulnerabilidade conhecida.

O token fica no `localStorage` do navegador, o que é comum em SPAs, mas exige que o frontend não tenha falhas de XSS (o React escapa todo conteúdo e o projeto não usa `dangerouslySetInnerHTML`). Num sistema com dados sensíveis, um cookie `HttpOnly` é a opção mais segura.
