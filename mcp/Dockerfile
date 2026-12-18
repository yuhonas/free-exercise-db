# MCP server over Streamable HTTP. Build from the repository root, since it bundles
# dist/exercises.json and schema.json:
#   docker build -f mcp/Dockerfile -t free-exercise-db-mcp .
#   docker run -p 3000:3000 -e ALLOWED_HOSTS=your.domain free-exercise-db-mcp
# ALLOWED_HOSTS is required: the public Host name(s) the server accepts.

FROM node:24-alpine AS build
WORKDIR /app/mcp
COPY mcp/package.json mcp/package-lock.json ./
RUN npm ci
COPY mcp/tsconfig.json mcp/tsconfig.build.json ./
COPY mcp/src ./src
# npm run build copies these from ../dist and ../ into data/
COPY dist/exercises.json /app/dist/exercises.json
COPY schema.json /app/schema.json
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
# :: listens on IPv4 and IPv6: in Alpine, localhost resolves to ::1 first, so a probe of
# http://localhost:3000 (Coolify's default) is refused when only 0.0.0.0 is bound
ENV NODE_ENV=production HOST=:: PORT=3000
WORKDIR /app
COPY --from=build /app/mcp/package.json ./
COPY --from=build /app/mcp/node_modules ./node_modules
COPY --from=build /app/mcp/dist ./dist
COPY --from=build /app/mcp/data ./data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "dist/index.js", "--http"]
