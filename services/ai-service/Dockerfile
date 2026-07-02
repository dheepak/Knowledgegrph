# Build from the monorepo root: docker build -f services/ai-service/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable pnpm
WORKDIR /app

FROM base AS build
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY tsconfig.base.json ./
COPY packages/graph-types ./packages/graph-types
COPY services/ai-service ./services/ai-service
RUN pnpm install --filter @kg-cms/ai-service... --frozen-lockfile || pnpm install --filter @kg-cms/ai-service...
RUN pnpm --filter @kg-cms/graph-types build && pnpm --filter @kg-cms/ai-service build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app ./
USER node
EXPOSE 3001
CMD ["node", "services/ai-service/dist/index.js"]
