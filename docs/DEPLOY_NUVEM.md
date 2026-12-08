# Guia Rápido de Deploy na Nuvem — CIVO

Este guia coloca o **CIVO** no ar com **PostgreSQL gerenciado** usando o `Dockerfile` já pronto na raiz do projeto.

---

## Opção Recomendada: Railway (Deploy via GitHub + PostgreSQL)

1. Acesse [railway.app](https://railway.app) e faça login com sua conta do GitHub (`JoaoPauloowner`).
2. Clique em **New Project → Deploy from GitHub repo** e selecione **`JoaoPauloowner/civo`**.
3. No mesmo projeto, clique em **+ New → Database → Add PostgreSQL**.
4. No serviço da aplicação (**civo**), vá em **Variables** e adicione:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `NODE_ENV` = `production`
   - `PORT` = `3000`
   - `OPENAI_API_KEY` *(opcional — se não informar, o módulo de IA opera em modo local sem custo)*
5. Em **Settings → Networking**, clique em **Generate Domain** para obter seu link público HTTPS (`https://civo-production.up.railway.app` ou similar).
6. Aguarde o build automático do `Dockerfile` finalizar.

---

## Validação Pós-Deploy (2 minutos)

1. Abra `https://<seu-dominio>/api/health` e confirme que retorna `"status": "ok"` e `"database": { "status": "connected" }`.
2. Abra `https://<seu-dominio>/login` e crie o primeiro usuário **Administrador**.
3. Acesse **`/modulos/estabelecimento`** e salve os dados do estabelecimento (isso ativa o `slug` público).
4. Acesse **`/modulos/cardapio`** e clique em **Importar Modelo Pronto** (Pizzaria ou Lanchonete).
5. Abra **`https://<seu-dominio>/loja`** para testar a loja digital pública como cliente.

---

## Fluxo Comercial para Cada Novo Cliente

1. Cadastre o estabelecimento e o usuário do cliente.
2. Importe o modelo pronto de cardápio e ajuste os preços em minutos.
3. Entregue ao cliente:
   - **Painel Administrativo:** `https://<seu-dominio>/login`
   - **Loja Digital Pública:** `https://<seu-dominio>/loja/<slug>`
