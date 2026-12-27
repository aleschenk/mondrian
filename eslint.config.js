import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'dist-server']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    // Wiring/cohesive modules that intentionally export more than components:
    // shadcn-style ui primitives (re-export Radix as constants), the router
    // setup (must export `router`), and the persistence context (provider +
    // its hooks). None benefit from react-refresh's single-export rule.
    files: [
      'src/components/ui/**/*.{ts,tsx}',
      'src/app/router.tsx',
      'src/app/persistence/PersistenceContext.tsx',
    ],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
])
