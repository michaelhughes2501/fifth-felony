# syntax=docker/dockerfile:1
# Behind antivirus or a proxy that intercepts TLS, pass its CA:
#   docker build --secret id=ca,src=/path/to/ca.crt .
FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY scripts/patch-postcss.mjs ./scripts/patch-postcss.mjs
RUN --mount=type=secret,id=ca,required=false \
    NODE_EXTRA_CA_CERTS=$([ -f /run/secrets/ca ] && echo /run/secrets/ca) npm ci --no-audit --no-fund

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3002 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/neon ./neon
# Migration and seed scripts run outside the Next bundle and need the driver.
COPY --from=builder /app/node_modules/@neondatabase/serverless ./node_modules/@neondatabase/serverless
USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3002/api/health || exit 1
EXPOSE 3002
CMD ["node", "server.js"]
