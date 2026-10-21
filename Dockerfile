FROM node:24-bookworm-slim AS builder
WORKDIR /app
RUN npm install --global pnpm@12.14.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json ./frontend/package.json
COPY cloud/package.json ./cloud/package.json
RUN pnpm install --frozen-lockfile
COPY frontend ./frontend
COPY backend ./backend
COPY shared ./shared
RUN pnpm build

FROM node:24-bookworm-slim AS release
WORKDIR /app
RUN npm install --global pnpm@12.14.0 && \
    apt-get update && apt-get install --yes --no-install-recommends gosu && \
    rm -rf /var/lib/apt/lists/* && mkdir -p /app/data && chown node:node /app/data
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json ./frontend/package.json
COPY cloud/package.json ./cloud/package.json
RUN pnpm install --prod --frozen-lockfile --filter drum-tabs && chown -R node:node /app
COPY .env.schema .env.development ./
COPY backend ./backend
COPY shared ./shared
COPY extra ./extra
COPY --from=builder /app/dist ./dist
RUN chmod +x /app/extra/docker-entrypoint.sh
EXPOSE 47777
ENTRYPOINT ["/app/extra/docker-entrypoint.sh"]
CMD ["pnpm", "start"]
