# Build from the monorepo root: docker build -f apps/delivery-web/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable pnpm
WORKDIR /app

FROM base AS build
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps/delivery-web ./apps/delivery-web
RUN pnpm install --filter @kg-cms/delivery-web... --frozen-lockfile || pnpm install --filter @kg-cms/delivery-web...
RUN pnpm --filter "@kg-cms/graph-types" --filter "@kg-cms/graph-client" --filter "@kg-cms/ui-tokens" build \
  && pnpm --filter @kg-cms/delivery-web build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/apps/delivery-web/.next/standalone ./
COPY --from=build /app/apps/delivery-web/.next/static ./apps/delivery-web/.next/static
COPY --from=build /app/apps/delivery-web/public ./apps/delivery-web/public
USER node
EXPOSE 3002
ENV PORT=3002
CMD ["node", "apps/delivery-web/server.js"]
