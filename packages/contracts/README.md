# contracts

Shared API contract.

- `src/*.ts`: DTO and domain types (type-only). Backend and panel import them as `@pickapp/contracts` through a tsconfig path alias, so always use `import type`.
- `openapi.yaml`: language-neutral route list, the base for generating the Dart client in the Flutter phase. Field-level schemas still live in the TypeScript types and should be moved into the spec when the Dart client is generated.
