FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY . .
RUN npm run build
USER node
EXPOSE 4173
CMD ["sh","-c","npm run migrate && exec node --import tsx scripts/serve.ts"]
