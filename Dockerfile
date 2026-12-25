# El resultado son archivos estáticos: se compilan en la arquitectura del host.
FROM --platform=$BUILDPLATFORM node:26-alpine AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
# La versión de pnpm sale de "packageManager" (Node 26 ya no trae corepack).
RUN npm install -g "$(node -p 'require("./package.json").packageManager')" \
  && pnpm install --frozen-lockfile
COPY . .
# Sin type-check: ya lo hace el CI, y así compila más liviano en la Raspberry Pi.
RUN pnpm exec vite build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
