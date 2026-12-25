# ---------- Build ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json index.ts http.ts ./
COPY common/ common/
COPY operations/ operations/
COPY tools/ tools/
RUN npm run build && npm prune --omit=dev

# ---------- Production ----------
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production MCP_HOST=0.0.0.0 MCP_PORT=3000
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules/ node_modules/
COPY --from=build /app/dist/ dist/
USER node
EXPOSE 3000
CMD ["node", "dist/index.js", "--http"]
