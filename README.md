# Painel de Pedidos e Estoque

Painel administrativo para pequenas e médias empresas controlarem **pedidos, estoque, clientes e relatórios**, com dashboard de vendas e exportação em **Excel, CSV e PDF**.

**[▶ Abrir a demonstração online](https://zkros.github.io/painel-estoque/)**. O login já vem preenchido, e os dados são fictícios e ficam salvos só no seu navegador.

![Dashboard](docs/dashboard.png)

## Funcionalidades

- **Dashboard:** faturamento do mês comparado com o mesmo período do mês anterior, pedidos, ticket médio, gráfico de faturamento diário, pedidos por status, produtos mais vendidos e alerta de estoque baixo.
- **Pedidos:** criação com vários itens e desconto, busca, filtros por status e período, e fluxo de status *pendente → confirmado → enviado → entregue* (ou cancelado).
- **Controle de estoque:** confirmar um pedido baixa o estoque e cancelar devolve. A API impede que o estoque fique negativo, inclusive com confirmações simultâneas.
- **Produtos e clientes:** cadastro completo com validação, busca, paginação, margem de lucro e alerta de reposição.
- **Relatórios:** vendas por período, vendas por produto, posição de estoque e estoque baixo, exportáveis em **.xlsx** (números e datas como valores, formato de moeda), **.csv** (pronto para o Excel em português) e **.pdf**.
- **Login com JWT** e rotas protegidas.
- **Responsivo**, com menu lateral que vira gaveta no celular.

| Pedido | Relatórios | Celular |
| --- | --- | --- |
| ![Pedido](docs/pedido.png) | ![Relatórios](docs/relatorios.png) | ![Celular](docs/mobile.png) |

## Stack

| Camada | Tecnologias |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, React Hook Form, Recharts, write-excel-file, jsPDF |
| Backend | NestJS, Prisma ORM, PostgreSQL, JWT, Helmet, rate limiting, Swagger (OpenAPI) |
| Compartilhado | Zod (validação), regras de negócio e tipos em um pacote usado pelos dois lados |
| Qualidade | Vitest, Supertest, testes de ponta a ponta com PostgreSQL real, GitHub Actions |

## Arquitetura

Monorepo com npm workspaces:

```
front/      React: telas, gráficos e exportação de relatórios
back/       NestJS: API REST, Prisma, autenticação e transações
comum/      tipos, schemas Zod, regras de pedido/estoque, cálculo do dashboard e dos relatórios
docs/       imagens do README
compose.yaml   PostgreSQL para desenvolvimento
```

Algumas decisões:

- **Uma fonte de verdade para as regras.** Validação (Zod), transições de status, cálculo de total, efeito no estoque, dashboard e relatórios ficam em `comum`. A API e o frontend usam o mesmo código, então uma regra não fica diferente entre a tela e o servidor.
- **Estoque seguro sob concorrência.** A mudança de status roda em uma transação. A baixa de estoque é condicional (`stock >= quantidade`), o pedido só muda se ainda estiver no status lido (controle otimista), e o banco tem um `CHECK (stock >= 0)` como última garantia. Há um teste que confirma três pedidos ao mesmo tempo para o mesmo produto e verifica que só o que cabe no estoque é aceito.
- **Dinheiro em centavos inteiros**, sem erros de arredondamento de ponto flutuante.
- **Preço congelado no pedido.** Mudar o preço de um produto não altera pedidos antigos.
- **Duas fontes de dados no frontend.** As telas falam com uma interface `ApiClient`. Em produção ela usa a API NestJS, e na demonstração usa uma implementação em `localStorage` com as mesmas regras. Por isso a demo roda no GitHub Pages sem servidor.

## Segurança

Senhas com bcrypt, JWT com algoritmo fixo, limite de tentativas de login, validação e limite de tamanho em toda entrada, cabeçalhos de segurança (Helmet), proteção contra injeção de fórmulas nos relatórios CSV e dependências verificadas no CI. Os detalhes e as decisões estão em [SECURITY.md](SECURITY.md), e cada proteção da API tem um teste automatizado.

## Como rodar localmente

Requisitos: Node.js 22+ e PostgreSQL (o `compose.yaml` sobe um).

```bash
npm install

# Banco de dados
docker compose up -d
cp back/.env.example back/.env
npm run db:deploy -w @painel/api     # cria as tabelas
npm run db:seed -w @painel/api       # dados de exemplo + usuário admin@demo.com / demo123

# API: http://localhost:3000/api (documentação em /api/docs)
npm run dev:api

# Frontend usando a API: http://localhost:5173
cp front/.env.example front/.env
npm run dev:web
```

Para rodar só o frontend no modo demonstração, sem banco nem API: `npm run build:demo` e sirva a pasta `front/dist`, ou rode `npm run dev:web` sem o arquivo `front/.env`.

## Testes

```bash
npm test          # regras de negócio (pacote compartilhado)
npm run test:e2e  # API de ponta a ponta; precisa do banco com migrations e seed
```

O CI (GitHub Actions) roda os tipos, os testes, o build e os testes da API contra um PostgreSQL. A cada push na `main`, a demonstração é publicada no GitHub Pages.

## Endpoints principais

| Método | Rota | Descrição |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Login, devolve o token JWT |
| `GET` | `/api/dashboard` | Indicadores e gráficos |
| `GET/POST/PUT/DELETE` | `/api/products` | Produtos (filtros: `search`, `category`, `lowStock`) |
| `GET/POST/PUT/DELETE` | `/api/customers` | Clientes |
| `GET/POST` | `/api/orders` | Pedidos (filtros: `search`, `status`, `from`, `to`) |
| `PATCH` | `/api/orders/:id/status` | Muda o status e ajusta o estoque |
| `GET` | `/api/reports?type=` | `sales`, `salesByProduct`, `inventory`, `lowStock` |

A documentação interativa completa fica em `/api/docs` (Swagger).

---

Desenvolvido por **Daniel Pereira**: [zkros.github.io](https://zkros.github.io) · [LinkedIn](https://www.linkedin.com/in/daniel-pereira-live)
