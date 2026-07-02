# Build from the monorepo root: docker build -f services/graph-api-bridge/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable pnpm
WORKDIR /app

FROM base AS build
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY tsconfig.base.json ./
COPY packages/graph-types ./packages/graph-types
COPY services/graph-api-bridge ./services/graph-api-bridge
RUN pnpm install --filter @kg-cms/graph-api-bridge... --frozen-lockfile || pnpm install --filter @kg-cms/graph-api-bridge...
RUN pnpm --filter @kg-cms/graph-types build && pnpm --filter @kg-cms/graph-api-bridge build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app ./
USER node
EXPOSE 3000
CMD ["node", "services/graph-api-bridge/dist/index.js"]
