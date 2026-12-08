---
paths:
  - "**/RemoteComponent.tsx"
  - "**/vite.config.ts"
  - "**/AppState.model.ts"
  - "**/src/**"
---


# MD Extension Migration (remote)

Playbook: `docs/MODULE_MIGRATION_PLAYBOOK.md` (§11–§12 for derived remotes).  
**Registry (update every migration):** `docs/MIGRATED_MODULES.md`.  
Copy inventory: `docs/REUSABLE_FROM_USERS_AND_GROUPS.md` (Tier 1 from all playbook-aligned remotes).  
**PrimeReact → CL lookup:** `docs/CL_WIDGET_STATUS.md`.  
**Skill (canonical):** `.claude/skills/md-module-extraction/` (also `.cursor/skills/` / `.github/skills/`).  
**Host wiring:** `management-dashboard/.claude/rules/federated-module-wiring.md` (not this file).

**Folder scaffold (required):** clone [md-module-template](https://github.com/emporix/md-module-template/tree/md-module-migration) branch **`md-module-migration`**:

```bash
git clone -b md-module-migration --single-branch \
  https://github.com/emporix/md-module-template.git {kebab}
rm -rf {kebab}/.git
```

Do **not** `cp -R` / rsync `users-and-groups`, `brands`, `returns`, or template `master`. After cloning, strip the template's AI-rule sync (see **Agent rules**).

**Tier 1 copy:** playbook-aligned remotes in `MIGRATED_MODULES.md` — not U&G alone, not template `master`. U&G is a reference implementation, not the scaffold source.

## Federation

- Vite `name` ≡ MD route `key` ≡ `ExternalModule.moduleName` (camelCase).
- Expose `./RemoteComponent` only. Never name the remote `extension`.
- Keep `cssCodeSplit: false`. Share `react`, `react-dom`, `react-router`, `react-i18next`.
- Pin unique `server.port` + `preview.port` with `strictPort: true` (avoid colliding with U&G `5173`).
- `"dev": "vite --mode dev"` so `.env.dev` loads.

## AppState

Required: `tenant`, `language`, `token`, `onError`, `contentLanguage`, `currency`.  
Optional: `user` (host Ory — do not fetch Ory in remote).  
**Never** put `permissions` on AppState — port `PermissionsProvider`.

## Router

- `HashRouter` inside remote; host uses `BrowserRouter`.
- Hash-relative paths (`/`, `/users/:id`) via `src/constants/paths.ts` — **not** host `/administration/...`.
- Sync `i18n.changeLanguage(appState.language)` on host language changes.
- Trim `entityLinkConfig` to entities this remote can actually open.

## Provider order

```
ToastProvider → DashboardProvider → PermissionsProvider → ConfigurationProvider
→ SitesProvider → UIBlockerProvider → HashRouter → RefreshValuesProvider → pages
```

## UI policy

- Primitives: `@emporix/component-library` only (CL ≥ 2.0.0 bundles Pattern B Prime CSS). Look up each MD `primereact` import in `docs/CL_WIDGET_STATUS.md` — never add `primereact` to the remote.
- Copy layout composites from prior playbook-aligned remotes `components/shared/` (HeaderSection, SectionBox, FormGrid, lean InputField, …).
- Prefer CL ≥ 2.2.0 for `ConfirmBox`, `BackButton`, `DateValue`, `ProgressSpinner` — **import directly**; delete local duplicates. Thin wrappers only when app deps are required (i18n / languages / config), same as `LocalizedInput`.
- Before copying a shared UI piece already present in a prior remote, **ask the user** whether to migrate it to CL (`migrate-to-component-library` skill) instead of another local copy.
- The entity history (audit log) tab is not copied: render `EntityChangelog` from the shared `audit-log/` package (`@emporix/md-audit-log`) in a thin `components/auditLog/EntityChangelogTab.tsx` (labels from i18n, tenant, `hooks/api/changelog.ts`, `configs/entityLinkConfig.ts`, router `Link`), wired like `companies` (`vite.config.ts` alias + `resolve.dedupe`, tsconfig `paths`), and add `audit-log/**` to the remote's preview and dev/stage workflow `paths`.
- **SCSS Modules** for feature UI — avoid global / unscoped styles that MD global CSS can override (or that leak into the host). Minimal `index.css` shell only; no inline styles.
- **Never** copy MD `InputField` (ProductDataProvider). Prefer CL built-in `label` / `error` props; use `FieldLabel` only when the child has no label API. Copy lean `InputField` from a prior remote only if still needed.
- No `primereact` / `primeicons` deps or CSS in the remote — only `@emporix/component-library/styles` at entry.

## API

- `VITE_API_URL` (not `VITE_API_BASE_URL`).
- `src/api/bootstrap.ts` creates the remote's own `@emporix/api-calls` client and exports `useApiCredentials(tenant, token)`; `RemoteComponent` calls it with the host `appState`. A new remote builds the client with `createApiCredentials` and `createApiClient` from `@emporix/api-calls/next` (≥ 1.6), as `quotes/src/api/bootstrap.ts` does; older remotes keep `createApiClient` with `getAccessToken` and `getTenant` until they move. Keep `@emporix/api-calls` out of the federation `shared` list.
- Calls go through `src/hooks/api/<domain>.ts` hooks that wrap `@emporix/api-calls` functions, with tenant and language from `useDashboardContext()`. No requests in components and no `src/services/` layer.
- A call you add comes from `@emporix/api-calls/next` (one request per call, `…Call` suffix) or `@emporix/api-calls/platform` (operations that combine several requests), never from the package root. The root is the deprecated 1.x API that 2.0 removes; each root export's `@deprecated` note names its replacement ([name map](https://github.com/emporix/api-calls/blob/master/migration/README.md)). In the hook, pass the host tenant as `options.tenant`, build list params with `fromDataTableState` from `@emporix/api-calls/primereact` (types only, no PrimeReact), and return the shape the ported screen expects (`quotes/src/hooks/api/`).
- Remotes move to `./next` one at a time, each in its own PR. Root imports a remote already has stay until it moves. A hook that several remotes share as copies of one file (sites, feature toggles, IAM, configuration, mixins, schema, segments, …) is moved once: later remotes copy the `./next` version from a remote that has it (`rg -l "api-calls/next" */src/hooks/api/<file> */src/api/<file>`), together with its test, instead of writing their own. Until a remote moves, copy the version that other unmoved remotes have.
- A moved remote has no imports from the package root left, and `eslint.config.js` bans them with `no-restricted-imports` (see `taxes`), so it bumps to api-calls 2.0 without code changes.
- Endpoint missing from `@emporix/api-calls`: add it to the library first (`emporix-frontend-standards` → `references/library/workflow.md`). A local call in `src/api/` is the exception and says why in a comment (`labels/src/api/labels.ts`).
- Legacy remotes (`agentic-ai`, `dashboard`, `statistics`, `algolia-synonyms`) keep their own clients; see the Remotes table in the root `AGENTS.md`.

## i18n

Match the keys the remote already uses, which come from the ported MD screens (for example `usersAndGroups.titles.main`). Do not rename them into a new key hierarchy.

## Standalone shell

`main.tsx` → `App.tsx` → `RemoteComponent`. In dev, `App.tsx` opens a tenant / token / language dialog when `shouldOpenDevSettingsDialog()` is true and keeps the values in `localStorage` (`src/helpers/settings.helpers.ts`). Never commit tenant or token values.

## Agent rules

Generic frontend rules come from the `emporix-frontend-standards` skill (see the root `AGENTS.md`). Project rules live only at the repository root (`.claude/rules/`, `.cursor/rules/`, `.github/instructions/`). A remote carries no rule copies: after cloning `md-module-template`, remove its `frontend-ai-rules` devDependency, the `postinstall` and `sync:ai-rules` scripts, `scripts/customize-ai-rules-index.mjs`, and the remote's `.claude/`, `.cursor/`, `.github/`, and `.cursorrules`.

## Derived remotes

When reducing U&G to a subtype: strip leaf screens only; keep models/hooks member tables need; **re-diff MD** for subtype-specific fields (e.g. customer `Company` / `b2b.legalEntityId`). See playbook §12.

## Deploy

- A Management Dashboard module, whether migrated from MD or new, deploys into `/{module}/` of the shared Firebase Hosting site of each environment (`frontend-extensions-develop`, `frontend-extensions-stage`, `frontend-extensions`) through `.github/actions/deploy-remote`. Do not ask. Copy the three `classifications-firebase-*.yaml` workflows; steps, secrets and URLs are in `docs/MODULE_MIGRATION_PLAYBOOK.md` §9.
- Any other new remote: ask the user once whether it deploys to the shared site or to Hosting sites of its own, and follow the answer. An existing remote keeps its model unless the task is to move it.
- For a shared-site remote, never create a Hosting site, add a `firebase.json` / `.firebaserc` target, or add a `FirebaseExtended/action-hosting-deploy` step.
- Never set `base` / `build.assetsDir` in `vite.config.ts` or `--base` in `package.json`: the deploy action sets the base in CI, and local builds keep serving `/assets/remoteEntry.js`.

## Host wiring

Do Phase 3 in **management-dashboard** per `federated-module-wiring` (Mode A / Mode B + env matrix + i18n re-home). Remote-only ≠ done.

## Pilots

See `docs/MIGRATED_MODULES.md`.
