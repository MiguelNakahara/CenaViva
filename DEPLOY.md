# Deploy gratuito do CenaViva

Arquitetura: **Vercel** (frontend React) + **Render** (API Laravel via Docker) + **Neon** (Postgres).
Domínios gratuitos resultantes: `cenaviva.vercel.app` e `cenaviva-api.onrender.com` (nomes sujeitos à disponibilidade).

## 1. Banco — Neon
1. Criar conta em neon.tech (login com GitHub serve) e um projeto chamado `cenaviva`, região mais perto do Brasil disponível (ex.: AWS us-east-1).
2. Copiar a **connection string** (começa com `postgresql://`). Ela vai virar a variável `DB_URL` no Render. Não commitar essa string em lugar nenhum.

## 2. API — Render
1. Criar conta em render.com com o GitHub e autorizar o acesso ao repositório `CenaViva`.
2. **New → Blueprint**, selecionar o repo: o `render.yaml` da raiz já define o serviço `cenaviva-api` (Docker, plano free, health check em `/up`).
3. Preencher as variáveis pedidas:
   - `APP_KEY`: gerar localmente com `php artisan key:generate --show` e colar o valor.
   - `APP_URL`: `https://cenaviva-api.onrender.com` (ajustar se o nome mudar).
   - `DB_URL`: connection string do Neon.
   - `CORS_ALLOWED_ORIGINS`: `https://cenaviva.vercel.app` (ajustar depois do passo 3, se o domínio mudar).
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: os mesmos do `.env` local.
4. Deploy. Na primeira subida o container roda `migrate --seed` sozinho (seeders idempotentes).
5. Testar: abrir `https://cenaviva-api.onrender.com/up` — deve responder que está no ar. A primeira visita após ~15 min parado demora ~1 min (plano free dorme).

## 3. Frontend — Vercel
1. Criar conta em vercel.com com o GitHub e importar o repositório `CenaViva`.
2. **Root Directory:** `src/frontend` (framework Vite é detectado sozinho; o `vercel.json` já cuida das rotas da SPA).
3. Variáveis de ambiente:
   - `VITE_API_URL`: `https://cenaviva-api.onrender.com/api`
   - `VITE_GOOGLE_CLIENT_ID`: o mesmo client ID do login Google.
4. Deploy e conferir o domínio gerado. Se não for `cenaviva.vercel.app`, atualizar `CORS_ALLOWED_ORIGINS` no Render com o domínio real e redeployar a API.

## 4. Login com Google
No Google Cloud Console → APIs e serviços → Credenciais → cliente OAuth do CenaViva, adicionar em **Origens JavaScript autorizadas**:
- `https://cenaviva.vercel.app` (ou o domínio real da Vercel)

Sem isso o botão de login falha em produção.

## Limites conhecidos do gratuito
- Render free: API dorme após 15 min sem uso; disco temporário — uploads de imagem somem a cada redeploy/restart. Para a vitrine, ok; para uso real, migrar uploads para storage externo (ex.: Cloudinary/S3) depois.
- Neon free: 1 GB de banco, acorda sozinho na primeira consulta.
- Vercel Hobby: uso pessoal/não comercial.
