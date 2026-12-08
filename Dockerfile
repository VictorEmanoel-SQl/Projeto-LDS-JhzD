FROM node:20-alpine

WORKDIR /app

# Instala dependências primeiro (aproveita cache do Docker)
COPY package*.json ./
RUN npm ci --omit=dev

# Copia o código da aplicação
COPY web/ ./web/

# Cria diretório de uploads (monte um volume nele em produção)
RUN mkdir -p /app/web/uploads && chown -R node:node /app/web

USER node

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["npm", "start"]
