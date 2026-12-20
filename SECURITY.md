# Segurança

Encontrou uma vulnerabilidade? Não abra uma issue pública: use a aba **Security → Report a vulnerability** deste repositório.

## Checklist antes de publicar

Os itens seguem o [checklist comum aos meus projetos](https://github.com/ZKros/.github/blob/main/CHECKLIST-SEGURANCA.md). A cada push, o workflow `Segurança` confere se esta tabela responde a todos eles, procura segredos no histórico do git (gitleaks) e roda o `npm audit`.

Cada item abaixo foi conferido no código. Os marcados com 🧪 têm teste automatizado que falha se a proteção quebrar (bloco `segurança` de `apps/api/test/api.e2e-spec.ts`).

| # | Item | Como está atendido |
| --- | --- | --- |
| 1 | Autenticação de verdade | JWT com algoritmo fixo (HS256): token adulterado, sem assinatura ou de outro segredo é recusado. 🧪 |
| 2 | Chaves de API escondidas | Nenhuma chave no código nem no front. Segredos só em variáveis de ambiente; o `.env` não é versionado, só o `.env.example`. |
| 3 | Banco protegido | No `docker-compose`, o PostgreSQL só escuta em `127.0.0.1`. |
| 4 | HTTPS obrigatório | Helmet envia HSTS. Em produção, a API fica atrás de um proxy com TLS (`TRUST_PROXY`). A demo no GitHub Pages já é HTTPS. |
| 5 | Senhas com hash | bcrypt. O login leva o mesmo tempo com e-mail existente ou não, para não revelar quem tem conta. |
| 6 | Formulários validados no servidor | Todo corpo e parâmetro de busca passa por Zod, com os mesmos schemas do front e tamanho máximo. Valores que estourariam o banco são recusados. 🧪 |
| 7 | Proteção contra XSS | O React escapa todo conteúdo e o projeto não usa `dangerouslySetInnerHTML`. CSP na API (Helmet) e no front (`script-src 'self'`). 🧪 |
| 8 | Monitoramento de atividade suspeita | Log `seguranca` com IP e rota para login recusado, token inválido e excesso de requisições, sem e-mail, senha nem token. 🧪 |
| 9 | Rotas de admin travadas | Todas as rotas exigem login, exceto `login` e `health`, que são marcadas como públicas uma a uma. 🧪 |
| 10 | Consultas parametrizadas | Só Prisma, sem SQL montado com texto. Uma busca com `'; DROP TABLE` é tratada como texto comum. 🧪 |
| 11 | Variáveis de ambiente conferidas | A API não sobe sem `DATABASE_URL` nem com `JWT_SECRET` curto; em produção, recusa o segredo de exemplo e exige `SEED_ADMIN_PASSWORD`. |
| 12 | Rate limiting | Login limitado a 10 tentativas por minuto por IP, mais um limite geral de 300 requisições por minuto. 🧪 |
| 13 | CORS restrito | Só as origens de `CORS_ORIGIN`. |
| 14 | Cabeçalhos de segurança | Helmet: CSP, `nosniff`, `X-Frame-Options`, HSTS e sem `X-Powered-By`. 🧪 |
| 15 | Cookies de sessão protegidos | Não se aplica: não há cookie nem sessão. O token vai no cabeçalho `Authorization`. |
| 16 | Proteção CSRF | Não se aplica pelo mesmo motivo. Sem cookie, um site de terceiros não consegue agir em nome do usuário. |
| 17 | Link de redefinição de senha que expira | Não há redefinição de senha. |
| 18 | Uploads com tipo e tamanho limitados | Não há upload. |
| 19 | Preços conferidos no servidor | O pedido recebe só produto e quantidade: o preço vem do banco e fica gravado no item. Desconto e total são recalculados no servidor, e o estoque nunca fica negativo, nem com confirmações simultâneas. 🧪 |
| 20 | Debug desligado em produção | Erros sem stack trace. Swagger desligado com `NODE_ENV=production` (a não ser com `SWAGGER=true`). 🧪 |
| 21 | Dependências vulneráveis atualizadas | `npm audit` no CI. Dependabot com alertas e PRs automáticos de correção. |
| 22 | Pacotes sem uso removidos | Conferido: todas as dependências são usadas (jspdf e write-excel-file são carregados só na hora de exportar). |
| 23 | Busca por arquivos expostos | `.gitignore` cobre `.env`, `dist/` e `node_modules`. Nenhum arquivo sensível no repositório. |
| 24 | Histórico do git sem segredos vazados | Histórico varrido por chaves privadas, tokens (GitHub, AWS, Stripe, Slack, Google, OpenAI) e JWTs: nada encontrado. Secret scanning com push protection ativo no GitHub. |
| 25 | Chaves comprometidas revogadas | Nenhuma chave real foi exposta. Os valores do `.env.example` e do `docker-compose.yml` são de exemplo. |
| 26 | Revisão de segurança | CodeQL em todo push, mais esta revisão manual. |
| 27 | Testes das proteções | Os testes marcados com 🧪 rodam no CI contra um PostgreSQL de verdade. |

Os relatórios em CSV também neutralizam textos que começam com `=`, `+`, `-` ou `@`, para não virarem fórmulas ao abrir no Excel.

## Limites conhecidos

- O token fica no `localStorage`, o que é comum em SPAs, mas depende de o front não ter XSS (daí a CSP). Num sistema com dados sensíveis, um cookie `HttpOnly` seria mais seguro.
- Não há gestão de usuários: um usuário apagado direto no banco continua com acesso até o token vencer (8 horas por padrão).
- O rate limit fica em memória: vale para uma instância. Com várias, o contador iria para o Redis.
