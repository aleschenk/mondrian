# El resultado es JavaScript y archivos estáticos: se compila en la arquitectura del host.
FROM --platform=$BUILDPLATFORM node:26-alpine AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
# La versión de pnpm sale de "packageManager" (Node 26 ya no trae corepack).
RUN npm install -g "$(node -p 'require("./package.json").packageManager')" \
  && pnpm install --frozen-lockfile
COPY . .
# Sin type-check: ya lo hace el CI, y así compila más liviano en la Raspberry Pi.
RUN pnpm exec vite build && pnpm exec vite build --config vite.server.config.ts

# Servidor de sincronización: guarda las páginas en /data.
FROM node:26-alpine AS sync
COPY --from=build /app/dist-server /app
RUN mkdir /data && chown node:node /data
VOLUME /data
USER node
ENV HOST=0.0.0.0 PORT=8787 MONDRIAN_DATA=/data NODE_ENV=production
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8787/ || exit 1
CMD ["node", "/app/main.js"]

FROM nginx:alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
