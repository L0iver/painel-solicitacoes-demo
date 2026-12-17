# Painel de Solicitações — Demo

Demonstração pública e **100% fictícia** de um painel interno com **React + TypeScript** no
front-end, **Node.js/Express** na API, persistência em JSON e **atualização em tempo real via
SSE (Server-Sent Events)** entre abas/navegadores.

> Projeto de portfólio. Não contém código, dados, credenciais ou regras de empregador/cliente.

## O que o projeto demonstra

- **Front-end React + TypeScript** (Vite) com:
  - cards de resumo (total, pendentes, em análise, concluídas);
  - filtros por texto, status e regime;
  - criação, alteração de status e exclusão de solicitações;
  - reconexão automática do `EventSource` e atualização da tela sem F5.
- **API REST em Node.js/Express** com:
  - validação de payload (campos obrigatórios, enums, data real, tamanho máximo, campos extras);
  - respostas 400/404/413/422 padronizadas;
  - limite de tamanho do JSON e tratamento de erro de parse;
  - persistência em arquivo JSON (troca fácil por banco relacional).
- **SSE** (`GET /api/eventos`) com heartbeat e notificação de criação/alteração/remoção.
- **Testes de API** com o runner nativo do Node (`node --test`), sem dependências extras.
- **Build de produção** com o Express servindo o `dist/` gerado pelo Vite.
- **Docker multi-stage** e **GitHub Actions** de CI.

## Arquitetura

```mermaid
flowchart LR
    UI[React + TypeScript<br/>Vite] -->|fetch /api| API[Express<br/>server/app.js]
    API --> REPO[Repositório<br/>JSON]
    API --> HUB[Hub SSE]
    HUB -->|event: atualizacao| UI
    REPO --> ARQ[(server/data/solicitacoes.json)]
```

## Como rodar localmente

Requisitos: Node.js 20+ e npm.

```bash
npm install
```

Em dois terminais:

```bash
# terminal 1 — API em http://localhost:3001
npm run dev:api

# terminal 2 — front-end em http://localhost:5173 (proxy /api -> 3001)
npm run dev:web
```

Abra `http://localhost:5173`. Para ver o tempo real, abra a mesma página em outra aba e crie ou
altere uma solicitação: as duas abas atualizam juntas.

Build de produção:

```bash
npm run build
npm start
# tudo em http://localhost:3001
```

## Testes

```bash
npm test
```

Cobrem health, resumo, listagem/filtros/busca, criação válida e inválida, atualização parcial,
exclusão, JSON inválido e o fluxo SSE (evento inicial + notificação).

## API

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | Verificação de saúde |
| GET | `/api/resumo` | Totais por status |
| GET | `/api/solicitacoes?status=&regime=&busca=` | Lista filtrada (mais recentes primeiro) |
| POST | `/api/solicitacoes` | Cria solicitação |
| PATCH | `/api/solicitacoes/{id}` | Atualiza campos permitidos |
| DELETE | `/api/solicitacoes/{id}` | Remove solicitação |
| GET | `/api/eventos` | Stream SSE (`event: atualizacao`) |

Campos de uma solicitação: `empresa`, `responsavel` (obrigatórios), `regime` (`Puro`, `Híbrido`,
`A definir`), `status` (`Pendente`, `Em análise`, `Concluído`), `prazo` (`AAAA-MM-DD`) e
`observacao`.

## Docker

```bash
docker build -t painel-solicitacoes-demo .
docker run --rm -p 3001:3001 painel-solicitacoes-demo
```

Acesse `http://localhost:3001`.

## Estrutura

```text
src/
  App.tsx             # tela, filtros, tabela e EventSource
  FormSolicitacao.tsx # formulário de criação
  api.ts              # cliente HTTP tipado
  types.ts            # tipos e enums compartilhados
  styles.css          # layout responsivo
server/
  index.js            # bootstrap do servidor
  app.js              # rotas, validação e tratamento de erros (factory para testes)
  repository.js       # persistência JSON e dados fictícios de seed
  sse.js              # hub SSE com heartbeat
  app.test.js         # testes de API/SSE
```

## Decisões e limites desta demo

- Armazenamento em JSON para rodar sem banco local e sem dependência nativa; o repositório é
  isolado e pode ser substituído por SQLite/PostgreSQL.
- Sem autenticação nesta demo — o foco é o fluxo REST + React + SSE. Em produção haveria login,
  sessão e controle de papéis.
- Todos os nomes de empresas, responsáveis e valores são fictícios.

## Licença

MIT.
