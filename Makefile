.DEFAULT_GOAL := help
.PHONY: help install dev dev-server build preview test test-watch typecheck lint check clean

help: ## Muestra esta ayuda
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

install: ## Instala dependencias (pnpm)
	pnpm install

dev: ## Levanta el dev server de Vite (:5173)
	pnpm dev

dev-server: ## Levanta el servidor de sincronización (:8787), en otra terminal
	pnpm dev:server

build: ## Build de producción (type-check + Vite)
	pnpm build

preview: ## Sirve el build de producción localmente
	pnpm preview

test: ## Corre los tests (Vitest)
	pnpm test

test-watch: ## Corre los tests en modo watch
	pnpm test:watch

typecheck: ## Type-check con tsc
	pnpm typecheck

lint: ## Lint con ESLint
	pnpm lint

check: typecheck lint test ## Verificación completa: typecheck + lint + tests
	@echo "✓ todo verde"

clean: ## Borra artefactos de build y caché de Vite
	rm -rf dist dist-server node_modules/.vite
