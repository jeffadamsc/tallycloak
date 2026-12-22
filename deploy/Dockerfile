FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json LICENSE.md THIRD_PARTY_NOTICES.txt ./
COPY apps/ apps/
COPY packages/ packages/
COPY assets/ assets/
COPY tools/build.mjs tools/
RUN npm ci --no-audit --no-fund && npm run build && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules/
COPY --from=build /app/apps/api apps/api/
COPY --from=build /app/packages packages/
COPY --from=build /app/dist dist/
RUN install -d -m 700 -o node -g node /app/.data
USER node
CMD ["node", "apps/api/server.ts"]
