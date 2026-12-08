# Como hospedar o Portal IFCE Eventos na web

O projeto é uma aplicação **Node/Express + MySQL**. O Express serve o frontend
(`web/Frontend/`) e a API (`web/backend/`) no mesmo processo, na porta definida
por `PORT`.

---

## Antes de começar (obrigatório)

### 1. Banco de dados
Você precisa de um **MySQL acessível pela internet**. Não dá para usar o
`localhost` da sua máquina em produção.

Opções:
- **Railway** (MySQL no mesmo painel do app — mais simples)
- **Render** + MySQL externo (ex.: Aiven)
- **VPS** (Hetzner/Contabo) com MySQL instalado
- **Clever Cloud / Fly.io / DigitalOcean**

Depois de criar o banco, execute o script **`web/backend/schema.sql`** nele
(ou `migrate.sql`, se estiver atualizando um banco existente).

### 2. Variáveis de ambiente
Use o arquivo `.env.example` como modelo. No provedor, configure:

```
DB_HOST=...
DB_USER=...
DB_PASS=...
DB_NAME=LDS
PORT=3000
SESSION_SECRET=uma_chave_longa_e_aleatoria
NODE_ENV=production
UPLOAD_MAX_MB=2
```

> **Nunca** commite o `.env` (já está no `.gitignore`).

### 3. SESSION_SECRET
Troque o valor padrão por uma chave longa e aleatória. Exemplo:

```cmd
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## Opção A — Railway (recomendado para começar)

1. Crie conta em https://railway.app
2. **New Project → Provision MySQL**
3. **New → GitHub Repo** e selecione este repositório
4. Em **Variables**, adicione as variáveis acima (a maioria é preenchida
   automaticamente pelo serviço MySQL do Railway)
5. Em **Settings → Deploy**, confirme:
   - Build Command: `npm install`
   - Start Command: `npm start`
6. Railway detecta a porta por `PORT` e gera uma URL pública com HTTPS
7. Execute `schema.sql` no banco (via Railway → MySQL → Connect / Query)

Pronto: a URL gerada é o seu site.

---

## Opção B — Render

1. https://render.com → **New Web Service** → conecte o GitHub
2. Runtime: **Node**
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Adicione as variáveis de ambiente
6. Crie um MySQL separado (ex.: Aiven) e aponte `DB_HOST`/`DB_USER`/`DB_PASS`
7. Execute `schema.sql` no banco

> Render "dorme" planos gratuitos após inatividade; o primeiro acesso demora.

---

## Opção C — VPS com Docker (mais controle, bom para uploads)

Em um servidor com Docker instalado:

```bash
git clone <seu-repo>
cd Projeto-LDS
cp .env.example .env
# edite o .env com os dados do MySQL
docker build -t portal-ifce .
docker run -d \
  --name portal-ifce \
  --restart unless-stopped \
  -p 3000:3000 \
  --env-file .env \
  -v $(pwd)/web/uploads:/app/web/uploads \
  portal-ifce
```

Com Nginx na frente (HTTPS + domínio):

```nginx
server {
    listen 80;
    server_name seudominio.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

Depois.use Certbot para HTTPS. Com `NODE_ENV=production`, o app já confia no proxy
e define cookies `Secure` corretamente.

---

## Pontos de atenção antes de ir para produção

### 1. Uploads de imagem (Cloudinary)
As imagens agora podem ir direto para o **Cloudinary**. Configure no provedor:

```
CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME
```

Ou, separadamente:

```
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

Sem essas variáveis, o sistema continua funcionando com upload local em
`web/uploads/` (bom para desenvolvimento). Em produção, configure sempre o
Cloudinary — assim você não depende de disco persistente e as URLs das imagens
funcionam em qualquer instância.

Os arquivos ficam nas pastas `portal-ifce/eventos` e `portal-ifce/perfis`.

### 2. Sessões (já resolvido)
As sessões agora ficam na tabela `sessoes` do MySQL (`web/backend/sessoes.js`),
substituindo o MemoryStore. Isso significa que:

- ✅ Usuários **não são deslogados** ao reiniciar o servidor
- ✅ Funciona com múltiplas instâncias apontando para o mesmo banco
- ✅ A tabela é criada automaticamente na primeira execução (e também está
  em `schema.sql` / `migrate.sql`)

Sessões expiradas são limpas automaticamente a cada 15 minutos.

### 3. Firewall / acesso ao banco
O MySQL precisa aceitar conexões do IP do seu servidor. Em provedores gerenciados,
isso é feito automaticamente. Em VPS, configure `bind-address` e libere a porta
3306 apenas para o IP da aplicação.

### 4. Domínio e HTTPS
Sempre use HTTPS em produção. O cookie de sessão já é `Secure` quando
`NODE_ENV=production`, então sem HTTPS o login não funciona.

---

## Checklist rápido

- [ ] MySQL criado e `schema.sql` executado
- [ ] Variáveis de ambiente configuradas (incluindo `SESSION_SECRET`)
- [ ] `NODE_ENV=production`
- [ ] Build: `npm install` / Start: `npm start`
- [ ] Porta exposta (3000 ou a definida por `PORT`)
- [ ] HTTPS ativo
- [ ] Estratégia de uploads definida (volume ou nuvem)
- [ ] Estratégia de sessão definida (memória em 1 instância ou store persistente)
