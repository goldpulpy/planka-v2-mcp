# Repository Guidelines

## Project Structure & Module Organization

This repository implements a TypeScript ESM MCP server for Planka v2.x.

- `index.ts` registers tools and dispatches actions. When adding an action, update the Zod action enum, argument schema, handler, and README tool reference together. Send diagnostics to stderr because the stdio transport uses stdout for MCP messages.
- Keep resource-level HTTP operations in `operations/` and workflows that combine operations in `tools/`. Use `plankaRequest` from `common/utils.ts` for authentication and HTTP requests. Reuse shared types in `common/types.ts` and error handling in `common/errors.ts`.
- Keep Jest tests and fixtures in `tests/`. The server build excludes `tests/` and `scripts/`. Edit the TypeScript sources for generated files in `dist/` and `.seed-dist/`.

## Build, Test, and Development Commands

- `npm ci`: install the lockfile-pinned dependencies. The server supports Node.js 18 and newer. Use Node.js 20 or newer for the Inspector because its `cross-env` dependency requires it.
- `npm run build`: compile TypeScript into `dist/` and make the entry point executable.
- `npm run watch`: recompile continuously during development.
- `npm test`: run unit tests, excluding the live integration suite.
- `npm run test:integration`: exercise a configured Planka v2 instance.
- `npm run inspector`: launch the MCP Inspector against the built server using `.env`.
- `npm run seed -- --help`: list options for the development board seeder. `npm run seed` compiles `scripts/seed.ts` separately and creates a board from `scripts/seed-cards.json` on the configured instance. A failed run can leave a partial board. Inspect the reported board ID before retrying with a different name.
- `npm run qc`: run type checking, linting, build, and unit tests; use this before submitting changes.
- `npm run planka:up`: start the bundled Planka and PostgreSQL development stack.
- `npm run planka:down`: stop the development stack while preserving its data.
- `npm run planka:clear`: stop the development stack and delete its volumes.
- `npm run clear`: delete `dist/`, `.seed-dist/`, and `node_modules/`.

## Coding Style & Naming Conventions

TypeScript is strict and uses NodeNext module resolution. Include `.js` extensions in relative imports, even in `.ts` files. Biome enforces two-space indentation, double quotes, semicolons, trailing commas, LF endings, and a 100-character line width. Run `npm run lint:fix` and `npm run format:fix` for automated cleanup. Use `camelCase` for functions and variables, `PascalCase` for types, and descriptive resource-based filenames consistent with existing modules.

## Testing Guidelines

Tests use Jest with `ts-jest` in ESM mode. Name files `tests/*.test.ts`, reuse `tests/fixtures.ts`, and register mocks with `jest.unstable_mockModule` before dynamically importing the module under test. Add regression tests for behavior changes. Run a focused suite with `npm test -- tests/cards.test.ts` or measure coverage with `npm run test:coverage`.

The integration suite creates and deletes resources on a live Planka instance. Check the target before running it because `jest.setup.js` lets values in `.env` override shell variables. The suite expects `getAdminUserId` to resolve a user ID. It checks `PLANKA_ADMIN_ID`, then `PLANKA_ADMIN_EMAIL`, then the API key owner or agent email.

## Commit & Pull Request Guidelines

Write short, imperative commit subjects. Prefer the established Conventional Commit prefixes, such as `feat:`, `fix:`, `docs:`, `ci:`, `refactor:`, and `chore:`. Keep pull requests focused; include a concise description, a linked issue when applicable, tests added or updated, and the `npm run qc` result. Report integration-test results for changes to Planka API calls, and include screenshots only for documentation or Inspector-visible changes where they clarify behavior.

## Security & Configuration

Copy `.env.example` to `.env` and set `PLANKA_BASE_URL` and credentials for a dedicated agent account. `PLANKA_API_KEY` takes precedence over `PLANKA_AGENT_EMAIL` and `PLANKA_AGENT_PASSWORD`. Never commit credentials. The example sets `PLANKA_IGNORE_SSL=true`. Remove that setting unless the instance uses a trusted local or self-signed certificate.
