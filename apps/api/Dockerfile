# syntax=docker/dockerfile:1.7
#
# Spendio API image. Build from the repository root:
#   docker build -f apps/api/Dockerfile -t spendio-api .
#
# The same image runs the server (default CMD) and the migrations:
#   docker run --rm --env-file .env spendio-api node dist/db/migrate.js

ARG NODE_VERSION=22.23.4

FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false

# Manifests only, so the dependency layers stay cached until they change.
# apps/web/package.json is needed for npm to validate the workspace lockfile.
FROM base AS manifests
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/

FROM manifests AS deps
RUN --mount=type=cache,target=/root/.npm \
    npm ci --workspace @spendio/api --workspace @spendio/shared

# Runtime dependencies for api + shared only. `npm ci` always installs the whole
# lockfile tree, web workspace (Next.js) included, so this stage drops the web
# workspace and lets npm resolve the rest; versions the lockfile pins are kept.
# better-auth lists next, react, vitest, drizzle-kit and more as peers, hence
# --omit=peer as well.
FROM manifests AS prod-deps
RUN --mount=type=cache,target=/root/.npm \
    rm -rf apps/web \
 && npm pkg set 'workspaces[0]=apps/api' 'workspaces[1]=packages/shared' \
 && npm install --omit=dev --omit=peer --ignore-scripts --no-audit --no-fund \
 && npm ls --omit=dev --omit=peer --workspace @spendio/api > /dev/null \
 && mkdir -p apps/api/node_modules packages/shared/node_modules

FROM deps AS build
COPY packages/shared/tsconfig.json packages/shared/
COPY packages/shared/src packages/shared/src
COPY apps/api/tsconfig.json apps/api/
COPY apps/api/src apps/api/src
RUN npm run build -w @spendio/api \
 && find apps/api/dist -name '*.test.js' -delete

FROM base AS runtime
ENV NODE_ENV=production \
    PORT=4000
COPY --from=prod-deps --chown=root:root /app/package.json ./
COPY --from=prod-deps --chown=root:root /app/node_modules ./node_modules
COPY --from=prod-deps --chown=root:root /app/packages/shared/node_modules packages/shared/node_modules
COPY --from=prod-deps --chown=root:root /app/apps/api/node_modules apps/api/node_modules
COPY --chown=root:root packages/shared/package.json packages/shared/
COPY --from=build --chown=root:root /app/packages/shared/dist packages/shared/dist
COPY --chown=root:root apps/api/package.json apps/api/
COPY --from=build --chown=root:root /app/apps/api/dist apps/api/dist
COPY --chown=root:root apps/api/drizzle apps/api/drizzle

WORKDIR /app/apps/api
# Files are owned by root and read-only to the app; it runs as the unprivileged node user.
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" > /dev/null || exit 1
CMD ["node", "dist/server.js"]
