FROM node:24-bookworm-slim AS build
RUN npm install --global pnpm@11.3.0
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/camera/package.json apps/camera/
COPY packages/photos/package.json packages/photos/
RUN pnpm install --frozen-lockfile --filter web...
COPY packages/photos packages/photos
COPY apps/web apps/web
# Git does not keep an empty public folder, and the copy below needs one.
RUN mkdir -p apps/web/public && cd apps/web && NEXT_TELEMETRY_DISABLED=1 pnpm exec next build

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static apps/web/.next/static
COPY --from=build /repo/apps/web/public apps/web/public
USER node
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --start-interval=1s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/web/server.js"]
