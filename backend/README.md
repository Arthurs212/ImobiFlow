# ImobFlow Backend

API REST em JavaScript ES Modules para gestão multi-tenant de imobiliárias, imóveis, clientes, contratos e pagamentos.

## Tecnologias e requisitos

- Node.js 20 ou superior
- MySQL 8+ ou MariaDB compatível
- Express 5, Prisma ORM 7, adapter MariaDB, JWT e bcrypt

## Instalação e configuração

1. Entre na pasta `backend` e instale dependências: `npm install`.
2. Copie `.env.example` para `.env` e configure os dados do banco e um `JWT_SECRET` aleatório com pelo menos 32 caracteres.
3. Crie o banco MySQL configurado em `DATABASE_NAME`.
4. Valide e gere o client: `npm run prisma:validate` e `npm run prisma:generate`.
5. Em ambiente compartilhado/produção, aplique migrations existentes com `npm run prisma:migrate` (`prisma migrate deploy`).
6. Inicie com `npm run dev` ou `npm start`.

O runtime usa `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD` e `DATABASE_NAME`. O CLI do Prisma usa `DATABASE_URL`. Ambos devem apontar para a mesma base. `CORS_ORIGINS` recebe origens separadas por vírgula; em produção, informe explicitamente as origens permitidas. O `.env` não deve ser versionado.

## Estrutura

`src/config` contém a inicialização Prisma 7/MariaDB; `src/middlewares` contém autenticação, limite de tentativas e controle de tenant; `src/utils` contém validação e erros comuns; `src/modules` contém os módulos de domínio. O schema e migrations ficam em `prisma/`.

## Autenticação e multi-tenancy

Crie uma imobiliária por `POST /imobiliarias` e autentique por `POST /auth/login`. Envie o token administrativo como `Authorization: Bearer <token>`. As rotas administrativas determinam `imobiliariaId` pelo token. IDs de outros tenants retornam não encontrado. Tokens administrativos e de cliente têm tipos e claims distintos.

Imóveis, proprietários, clientes e contratos usam exclusão lógica. Imóveis antigos continuam válidos; novos atributos são opcionais ou têm defaults. Cidades e bairros são referências globais compartilhadas; o serviço valida que o bairro pertence à cidade indicada. Os dois campos de publicação começam desligados.

## Rotas

### Públicas

| Método e caminho | Uso |
| --- | --- |
| `GET /` | Identificação da API |
| `GET /health` | Liveness |
| `GET /ready` | Verifica conexão com banco |
| `POST /imobiliarias` | Cadastro de imobiliária |
| `POST /auth/login` | Login administrativo |
| `GET /portal/geral/imoveis` | Busca do portal geral |
| `GET /portal/geral/imoveis/:id` | Detalhe público do portal geral |
| `GET /portal/geral/filtros` | Filtros disponíveis no portal geral |
| `GET /portal/imobiliaria/:slug/imoveis` | Busca do portal de uma imobiliária |
| `GET /portal/imobiliaria/:slug/imoveis/:id` | Detalhe público do portal da imobiliária |
| `GET /portal/imobiliaria/:slug/filtros` | Filtros disponíveis nesse portal |
| `POST /cliente-auth/login` | Login do cliente (`imobiliariaSlug`, `email`, `senha`) |

### Administrativas (Bearer administrativo)

- `/imobiliarias/slug`: `PATCH` define o slug público da conta autenticada.
- `/imoveis`: `GET`, `POST`; `/:id`: `GET`, `PUT`/`PATCH`, `DELETE` (soft delete).
- `/proprietarios`, `/clientes`, `/contratos`: CRUD; listagens aceitam `page`, `limit` e busca/filtros disponíveis no recurso.
- `/cidades` e `/bairros`: CRUD de referências globais; exclusão retorna conflito se houver imóveis relacionados.
- `/parcelas`: `GET` paginado por imobiliária, com filtros opcionais `contratoId` e `status`; `/:id` consulta uma parcela dentro do tenant.
- `/contratos`: criação gera todas as parcelas em uma transação; alterações comuns não regeneram parcelas.
- `/pagamentos`: `POST` registra pagamento, `GET` consulta histórico paginado, `POST /:id/estornar` registra estorno sem apagar histórico.
- `/cliente-auth/ativar`: ativa acesso de um cliente existente com `clienteId` e senha, sob a imobiliária do token administrativo.

No imóvel, `publicarPortalProprio` e `publicarPortalGeral` habilitam canais independentes. O portal só retorna imóveis disponíveis, não excluídos e explicitamente publicados. A resposta pública omite documentos, proprietário, endereço exato e dados privados.

### Área do cliente (Bearer de cliente)

- `GET /cliente-auth/me/contratos`: contratos, parcelas e pagamentos confirmados do próprio cliente.

O cliente não registra pagamentos. A ativação é feita por um administrador autenticado. Recuperação de senha e verificação de e-mail não estão habilitadas: o projeto não possui serviço de envio de e-mail ou fluxo de tokens de recuperação configurado.

## Exemplos para Insomnia

Cadastro: `POST http://localhost:3000/imobiliarias`, JSON com `nome`, `cnpj`, `email`, `senha` (mínimo 10 caracteres) e opcionalmente `telefone`/`slug`.

Login: `POST http://localhost:3000/auth/login`, JSON `{ "email": "...", "senha": "..." }`. Copie `token` e use o header Bearer nas rotas administrativas.

Criar contrato: `POST /contratos` com `clienteId`, `imovelId`, `tipo` (`ALUGUEL`/`VENDA`), `dataInicio`, `valorTotal`, `quantidadeParcelas` e `diaVencimento` (1–31). Cada parcela distribui centavos restantes e limita o vencimento ao último dia do mês.

Login do cliente: `POST /cliente-auth/login`, JSON `{ "imobiliariaSlug": "slug", "email": "...", "senha": "..." }`. Use o token retornado apenas nas rotas da área do cliente.

## Respostas e validação

Listagens retornam recurso(s) e `pagination` (`page`, `limit`, `total`, `pages`). Limite máximo de página: 100 registros. Erros usam JSON `{ "mensagem": "..." }`; códigos usuais: 200, 201, 204, 400, 401, 404, 409, 429 e 500. Stack traces não são enviados em produção. Login e cadastro possuem limite básico de tentativas por processo.

## Migrations e desenvolvimento

As migrations são incrementais e não removem tabelas existentes. `20261201090000_backend_profissional` adiciona campos/tabelas com defaults ou nulabilidade; `20261201100000_fix_location_constraints` completa as chaves e índices das referências geográficas. Ambas foram aplicadas na base configurada e o diff entre schema e base ficou vazio. Não use `prisma migrate reset` nem `db push` para este projeto.

Comandos úteis: `npm test`, `npm run prisma:validate`, `npm run prisma:generate`, `npx prisma migrate status`.

## Limitações conhecidas

- Os testes automatizados atualmente cobrem arredondamento e datas das parcelas; os testes de integração de isolamento/CRUD ainda precisam de uma base de teste dedicada.
- Recuperação e verificação de e-mail precisam de um provedor de envio e armazenamento de tokens configurados.
- O rate limit atual é em memória e por instância; use store compartilhado ao escalar horizontalmente.
- A documentação de rotas está neste README; OpenAPI/Swagger não foi configurado.
