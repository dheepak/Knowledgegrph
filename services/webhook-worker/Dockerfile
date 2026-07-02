# Build from the monorepo root: docker build -f services/webhook-worker/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable pnpm
WORKDIR /app

FROM base AS build
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY tsconfig.base.json ./
COPY packages/graph-types ./packages/graph-types
COPY services/webhook-worker ./services/webhook-worker
RUN pnpm install --filter @kg-cms/webhook-worker... --frozen-lockfile || pnpm install --filter @kg-cms/webhook-worker...
RUN pnpm --filter @kg-cms/graph-types build && pnpm --filter @kg-cms/webhook-worker build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app ./
USER node
CMD ["node", "services/webhook-worker/dist/index.js"]
