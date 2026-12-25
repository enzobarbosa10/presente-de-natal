# Árvore de Memórias

Site para montar presentes de Natal digitais e enviá-los por link:

- **Árvore de Memórias** (`/criar`): árvore interativa com fotos, presentes simbólicos e uma carta. Exige login. O presente publicado abre em `/presente/ID`, sem login.
- **Buquê de Palavras** (`/buque`): buquê animado desenhado com letras. Só publicar o link exige login; ele abre em `/buque/ID`.

Quem criou acompanha tudo em `/meus-presentes`. As páginas dos presentes não são indexadas por buscadores, mas abrem para qualquer pessoa que tenha o link.

## Tecnologias

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Clerk (login), Neon (Postgres via HTTP) e Vercel Blob (fotos).

> Esta versão do Next.js tem mudanças incompatíveis com as anteriores. Consulte `node_modules/next/dist/docs/` antes de mexer no código (ver `AGENTS.md`).

## Requisitos

- Node.js 22.18 ou mais novo (os testes importam TypeScript direto, sem compilar)
- Uma aplicação no Clerk, um banco Postgres no Neon e um store **público** no Vercel Blob

## Variáveis de ambiente

Ficam em `.env.local`, que não vai para o Git. O modelo é o `.env.example`.

| Nome | Uso |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk no navegador; exigida também no build |
| `CLERK_SECRET_KEY` | Clerk no servidor |
| `DATABASE_URL` | Banco usado pelo site |
| `DATABASE_URL_UNPOOLED` | Opcional: conexão direta para as migrações |
| `BLOB_READ_WRITE_TOKEN` | Envio e remoção de fotos |
| `BLOB_STORE_ID` | Opcional: identifica o store quando não há `BLOB_READ_WRITE_TOKEN` |
| `VERCEL_PROJECT_PRODUCTION_URL` | Definida pela Vercel; base dos endereços absolutos |

## Como rodar

```bash
npm ci
cp .env.example .env.local   # e preencha; ou: vercel env pull .env.local
npm run dev
```

Abra <http://localhost:3000>. Em um banco novo, aplique as migrações antes (próxima seção).

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` e `npm start` | Build e servidor de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | Gera os tipos das rotas e roda o TypeScript |
| `npm test` | Testes |
| `npm run check` | Lint, tipos e testes, em sequência |
| `npm run db:migrate` | Aplica as migrações pendentes |
| `npm run blob:orphans` | Lista fotos do Blob sem registro no banco |

## Migrações do banco

Os arquivos de `db/migrations/` são aplicados em ordem alfabética, uma vez cada, e registrados na tabela `schema_migrations`.

> **Atenção:** `npm run db:migrate` altera o banco apontado pelo `.env.local`: `DATABASE_URL_UNPOOLED` ou, se ela não existir, `DATABASE_URL`. Se essas variáveis vieram da Vercel, podem ser as **de produção**. O comando não pede confirmação nem tem como desfazer: confira o endereço e, na dúvida, teste antes em um branch do Neon.

O build não aplica migrações. Para mudar o esquema, crie um novo arquivo numerado em vez de editar um que já foi aplicado.

## Fotos sem uso no Blob

`npm run blob:orphans` lista arquivos com mais de 24 horas que não têm registro no banco (envios interrompidos). Por padrão, só lista.

> **Atenção:** `npm run blob:orphans -- --delete` apaga esses arquivos de vez, no Blob apontado pelo `.env.local`. Rode antes sem a opção e confira se o banco e o Blob exibidos são do mesmo ambiente.

## Testes

`npm test` usa o executor de testes do próprio Node, com os arquivos `tests/*.test.mjs`. O `tests/setup.mjs`, carregado antes deles, troca banco, Blob e Clerk por versões simuladas e bloqueia a rede.

O GitHub Actions (`.github/workflows/ci.yml`) roda lint, tipos, testes e build a cada push na `main` e em pull requests. Não usa segredos: a chave do Clerk ali é fictícia e serve só para o build.

## Estrutura

```
db/migrations/    esquema do banco (SQL)
scripts/          tarefas de linha de comando
src/app/          páginas e rotas da API
src/components/   interface: landing, editor, experiência, árvore, conta, ui
src/features/     regras de cada presente (memories, word-bouquet, experiences)
src/lib/          utilitários do navegador: API, imagens, compartilhamento
src/server/       acesso a banco, fotos e publicação (só no servidor)
src/proxy.ts      integração do Clerk com as requisições
tests/            testes automatizados
```

## Deploy

O projeto é feito para a Vercel, que cuida do build do Next.js sem configuração extra.

1. Cadastre as variáveis acima no projeto da Vercel. Em produção, use as chaves de produção do Clerk.
2. Se houver migração nova, aplique-a no banco de produção na ordem que o código exigir.
3. Publique com `vercel --prod` ou pela integração da Vercel com o Git, se estiver ligada.
