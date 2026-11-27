# ---- build the SPA ----
FROM node:22-alpine AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# ---- API + static SPA ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=4000 \
    CLIENT_DIST_DIR=/app/client/dist

WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/ ./
COPY --from=client-build /app/client/dist /app/client/dist

# Uploads must live on a persistent volume; the directory is created here so a
# fresh container does not crash before a volume is mounted.
RUN mkdir -p /app/server/uploads/audio /app/server/uploads/covers \
      /app/server/uploads/avatars /app/server/uploads/lyrics \
      /app/server/uploads/logo /app/server/uploads/verification \
    && addgroup -S app && adduser -S app -G app \
    && chown -R app:app /app

USER app
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]
