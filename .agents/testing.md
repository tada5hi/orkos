# Testing

## Framework

Vitest 5 with V8 coverage provider.

## Commands

```bash
npm test              # Run tests (--run flag, no watch)
npm run test:coverage # Run tests, report coverage and check the thresholds
```

## Configuration

Test config is at `test/vitest.config.ts`:

- **Test pattern**: `test/unit/**/*.{test,spec}.{js,ts}`
- **Coverage thresholds** (all 80%): branches, functions, lines, statements; apply to the total and to each file, checked by `npm run test:coverage`

## Test Files

| File | Coverage |
|------|----------|
| `application.spec.ts` | Module registration, dependency resolution, setup/teardown ordering, circular dependency detection |
| `lifecycle.spec.ts` | `onReady` and `onError` hooks |
| `status.spec.ts` | `ModuleStatus` tracking and partial teardown |
| `teardown.spec.ts` | Failed teardowns: status, `onError`, aggregated error, setup rollback |
| `composite.spec.ts` | Sub-modules via `modules`, also from external packages; `internal` dependencies |
| `define.spec.ts` | `defineModule()` factory, defaults merging, disable via `false` |
| `versioning.spec.ts` | Semver dependency constraints and optional dependencies |
| `resolve.spec.ts` | External module resolution, recursive resolution, auto-install, error cases |
| `error.spec.ts` | `ApplicationError` construction, `ebec` integration, error codes, structured issues, `isApplicationError()` |

## Conventions

- Tests live in `test/unit/` mirroring the source structure
- Use `.spec.ts` extension
- Import from the source (`../../src/`) directly, not from built output
