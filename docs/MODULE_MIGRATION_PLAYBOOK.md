# MD Module Migration Playbook

Living guide for extracting Management Dashboard modules into `md-extensions` federated remotes.

**Migrated modules registry (update after every migration):** [MIGRATED_MODULES.md](./MIGRATED_MODULES.md)  
**Agent copy inventory:** [REUSABLE_FROM_USERS_AND_GROUPS.md](./REUSABLE_FROM_USERS_AND_GROUPS.md) — Tier 1 from **all** playbook-aligned remotes (not U&G alone).  
**PrimeReact → CL lookup:** [CL_WIDGET_STATUS.md](./CL_WIDGET_STATUS.md) — grep MD for `primereact`, look up each import (`in-cl` / `partial` / `missing`).  
**First pilot:** `users-and-groups` (COP-5598). **Second:** `customer-groups` (COP-6096) — see registry.

## 1. Prerequisites

- `@emporix/component-library` **≥ 2.0.0** (Pattern B widgets bundle `primereact` / theme / primeicons; remotes must not depend on or import `primereact` directly).
- **Widget coverage:** [CL_WIDGET_STATUS.md](./CL_WIDGET_STATUS.md) is the lookup SoT. Inventory MD `primereact` imports, then import `in-cl`, use listed stand-ins for `partial`, and **promote** `missing` widgets to CL before adding `primereact` to a remote.
- Prefer **CL ≥ 2.2.0** shells when exported: `ConfirmBox`, `BackButton`, `DateValue` (delete local U&G copies once pinned). Later floors: `SectionBox` 2.3.0, `Editor`/`FileUpload`/`ProgressBar` 2.4.0, `InputSwitch`/`StatusBadge`/`Tabs` `disabled`+`keepMounted` 2.5.0, `Calendar` 2.7.0.
- **CL replacement policy:** import CL components **directly** in feature code. Add a local thin wrapper **only** when the app must inject dependencies the library deliberately omits (i18n, tenant languages, config) — same pattern as `LocalizedInput`. Do not wrap CL widgets "for consistency" when props can be passed at the call site.
- Ticket interview checklist:
  - Scope: which routes move vs stay in MD?
  - Toggle name: `{kebab-module}-external-module` (Mode B only — prefer Mode A when there is no built-in fallback)
  - Cross-module consumers that **import** the module folder (Companies, Price Lists, Segments i18n, …) — cleanup must retain those files / re-home keys
  - Unique local Vite port (avoid colliding with U&G `5173`) + matching `VITE_{MODULE}_URL` in MD `.env.local-*`
  - Deploy: the shared Hosting site of each environment ([§9](#9-shared-hosting-site-deploy-all-remotes)); no Hosting site or Firebase target to create
  - Default tenant for dev standalone shell
  - Published CL semver for `package.json` (never commit `file:../../component-library` lock entries)
  - Scaffold source: clone **[md-module-template](https://github.com/emporix/md-module-template)** branch **`md-module-migration`** into `md-extensions/{kebab-module}/`, then absorb (remove nested `.git`). Align Tier 1 with **playbook-aligned remotes** in [MIGRATED_MODULES.md](./MIGRATED_MODULES.md) (not template `master`)

### Scaffold starter (required)

```bash
cd md-extensions
git clone -b md-module-migration --single-branch \
  https://github.com/emporix/md-module-template.git {kebab-module}
rm -rf {kebab-module}/.git   # absorb into the md-extensions monorepo
```

Then rename federation `name`, scrub leftovers, pin a unique port (see [MIGRATED_MODULES.md](./MIGRATED_MODULES.md) "Next free local port"), and continue Phase 0/1 against playbook-aligned remotes (see skill). Do **not** leave a nested git repo; do **not** start from template `master` (Product List / `extension` name).

## 2. Federation contract

| Item | Rule |
|------|------|
| Vite `name` | Must equal MD route `key` and `ExternalModule.moduleName` (camelCase) |
| Expose | `./RemoteComponent` → `src/RemoteComponent.tsx` |
| Router | `HashRouter` inside remote; host uses `BrowserRouter` |
| Env var | `VITE_{MODULE_SCREAMING_SNAKE}_URL` → `.../assets/remoteEntry.js` |
| Shared deps | `react`, `react-dom`, `react-router`, `react-i18next` — versions must match host. **Do not add `chart.js` / `quill`**: they were template-era entries, the aligned remotes do not share them, and CL now bundles what needs them. Sharing a dep the remote does not import is dead weight. |

**Never** use generic federation names like `extension`.

## 3. AppState matrix

| Field | Include? | Rationale |
|-------|----------|-----------|
| `tenant`, `language`, `token` | **Required** | API bootstrap, i18n sync |
| `onError` | **Required** | 401 re-auth, federation load errors |
| `contentLanguage`, `currency` | **Required** | Host header selectors; seed/sync `ConfigurationProvider` |
| `user` | **Optional** | Ory session identity for contract compatibility; do **not** fetch Ory inside remote |
| `permissions` | **Skip** | Port `PermissionsProvider` in remote (token-backed IAM) |

Host passes AppState via `ExternalModule` → `DynamicComponent`.

## 4. Provider stack template

Order (outer → inner). **All seven are the default — copy them all.** Omit one only when you can show the module needs none of its data, and say so in the PR:

```
ToastProvider (CL)
→ DashboardProvider          appState from the host
→ PermissionsProvider        fetches IAM access controls itself (never via AppState)
→ FeatureTogglesProvider
→ ConfigurationProvider      languages / currencies / contentLanguage (+ table config)
→ SitesProvider
→ UIBlockerProvider
→ HashRouter + routes
→ RefreshValuesProvider      (module shell / Outlet)
```

`RemoteComponent` must also import `@emporix/component-library/styles` once, call `useApiCredentials(tenant, token)`, sync `i18n.changeLanguage(appState.language)`, and export `RemoteComponent` **named + default**.

> This list previously omitted `FeatureTogglesProvider` and hedged `ConfigurationProvider`/`UIBlockerProvider` as conditional. A from-the-docs re-run duly shipped five providers, losing feature toggles and site scoping — with typecheck, lint and build all green, because nothing fails until a screen reads that context. Treat trimming as a decision that needs evidence.

Reference: `md-extensions/brands/src/RemoteComponent.tsx` (all seven), `md-extensions/users-and-groups/src/RemoteComponent.tsx`.

## 5. Hybrid composite policy

**Full inventory (Tier 1/2/3 tables):** [REUSABLE_FROM_USERS_AND_GROUPS.md](./REUSABLE_FROM_USERS_AND_GROUPS.md).  
**Tier 1 sources:** [MIGRATED_MODULES.md](./MIGRATED_MODULES.md) — use newest playbook-aligned remote.

Key rules (detail in REUSABLE):

- Copy layout shells from `src/components/shared/` of the best playbook-aligned remote.
- **CL ≥ 2.2.0** → import `ConfirmBox`, `BackButton`, `DateValue`, `ProgressSpinner` directly; no pass-through wrappers unless app deps are required (`LocalizedInput` pattern).
- **Promote-to-CL gate:** before third-copying a shared shell already in a prior remote, ask the user whether to migrate it to CL first.
- **SCSS Modules** for feature UI — no global / unscoped styles, no inline styles.
- **CL primitives** only — look up each MD `primereact` import in [CL_WIDGET_STATUS.md](./CL_WIDGET_STATUS.md). Never add `primereact` / `primeicons` deps or CSS.
- **Labels:** prefer each CL control's built-in `label` / `error` / `required` / `tooltip` props (`InputText`, `Dropdown`, `Calendar`, `LocalizedInput`, …). Do **not** wrap those controls in lean `InputField` or standalone `FieldLabel`. Use `FieldLabel` only when the child has no label API (e.g. `InputSwitch`, plain text, custom content). Skip copying lean `InputField` when every form field can use built-in labels.
- **Lean `InputField`** from a prior remote only if you still need a label wrapper — never MD `InputField` (ProductDataProvider).

## 6. MD wiring recipe (hard gate)

Remote-only is **not** done. Phase 3 greps must pass before calling the migration complete.

**Host SoT:** `management-dashboard/.cursor/rules/federated-module-wiring.mdc` (Mode A `url:`, Mode B `GateComponent` + toggle, env matrix, cleanup retention).

**Mode A** (permanent remote, like `statistics`): set `url: process.env.VITE_{MODULE}_URL` on the route — `parseRoute` mounts `ExternalModule`.

**Mode B** (parallel rollout):

1. Create `src/modules/{module}/config/{module}.config.ts` with `{MODULE}_EXTERNAL_MODULE_FEATURE_TOGGLE`.
2. Update `src/router/module-routes.tsx`: GateComponent children → `ExternalModule`, `fallback` → built-in.
3. After cleanup: `ExternalModule` only (employee-only built-in removed; retain sibling shared UI).

Always:

1. Add `VITE_{MODULE}_URL` to **all** `.env.*` files (`…/assets/remoteEntry.js`).
2. Create backend feature toggle when using Mode B; enable on dev tenant first.
3. Validate: Vite `name` ≡ route `key` ≡ `moduleName`.

## 7. Per-module audit template

Before porting, run:

```bash
# External imports from other MD modules
rg "from ['\"].*modules/(?!usersAndGroups)" src/modules/{module}/

# PrimeReact inventory (target: CL rewrite) — look up each path in docs/CL_WIDGET_STATUS.md
rg "from 'primereact" src/modules/{module}/

# Stray build artifacts
find src/modules/{module} -path '*/dist/*'

# Cross-module type blockers
rg "AccessControlDomainGroup|InputField" src/modules/{module}/
```

## 8. QA matrix template

| # | Scenario | Toggle ON | Toggle OFF (pre-cleanup) |
|---|----------|-----------|--------------------------|
| 1 | Module route loads | Federated remote | Built-in module |
| 2 | List CRUD | pagination, sort, filter | same |
| 3 | Create/edit flows | validation, toasts | same |
| 4 | Excluded routes | still built-in MD | unchanged |
| 5 | Locale smoke | DE keys resolve | same |

Automated gates (both repos): `typecheck`, `lint`, `test:run` / `test`, `build`.

## 9. Shared Hosting site deploy (all remotes)

Every Management Dashboard module, whether migrated from MD or new, is published into its own folder of **one shared Firebase Hosting site per environment** (COP-7348): the default site of each project. It needs no Hosting site, no Firebase target and no Firebase setup, and the extraction does not ask. Any other new remote: ask the user whether it goes to the shared site or to Hosting sites of its own. `{module}` below is the remote's folder name in md-extensions, lower case with dashes (`classifications`, `customer-groups`).

| Env | Site (`site:`) | Secret (`service-account:`) | `mode:` | Remote entry URL | Trigger |
|-----|----------------|-----------------------------|---------|------------------|---------|
| PR preview | `frontend-extensions-develop` | `MD_EXTS_FIREBASE_SA_DEV` | `dev` | channel `pr-<n>-{module}`, up for 5 days after its last deploy; the workflow comments its URL on the PR | PR to `master` touching `{module}/**` |
| dev | `frontend-extensions-develop` | `MD_EXTS_FIREBASE_SA_DEV` | `dev` | `https://frontend-extensions-develop.web.app/{module}/remoteEntry.js` | push `master` + `paths: '{module}/**'` |
| stage | `frontend-extensions-stage` | `MD_EXTS_FIREBASE_SA_STAGE` | `stage` | `https://frontend-extensions-stage.web.app/{module}/remoteEntry.js` | same workflow, after dev |
| prod | `frontend-extensions` | `MD_EXTS_FIREBASE_SA` | `prod` | `https://frontend-extensions.web.app/{module}/remoteEntry.js` | `{module}-*` tag, or `workflow_dispatch` with a tag |

Tooling (on `master`): `.github/actions/deploy-remote/action.yml` builds the remote flat with base `/{module}/` (`.github/scripts/hosting/build-remote.mjs`) and publishes only that folder through the Hosting REST API (`deploy-remote.mjs`, `hosting-api.mjs`, `manifest.mjs`, `auth.mjs`); the other remotes on the site are carried over unchanged. `hosting-scripts-test.yaml` runs the scripts' tests.

### Forbidden

- Creating a Firebase Hosting site for a remote.
- Adding a target to the root `firebase.json` or `.firebaserc`.
- A `FirebaseExtended/action-hosting-deploy` step in a remote's workflows.
- `base` or `build.assetsDir` in the remote's `vite.config.ts`, or `--base` in its `package.json` scripts. The base is set only in CI by the deploy action. A build with base `/{module}/` breaks when served from a site root, and local `npm run build:*` / `npm run preview` must keep serving `http://localhost:<port>/assets/remoteEntry.js` for the host's `.env.local-*`.

### Workflows

Copy the three `classifications-firebase-*.yaml` workflows under `.github/workflows/` to `{module}-firebase-*.yaml` and replace `classifications` with `{module}` everywhere (name, `paths`, `working-directory`, `cache-dependency-path`, `remote:`, `channel:`, the PR comment, the prod tag pattern). The templates do not ship workflows: GitHub runs them only from the md-extensions root. Do not copy the workflows of a remote that keeps its own site (the legacy `agentic-ai`, `algolia-synonyms`, `dashboard`, `statistics`).

Dev and stage, `{module}-firebase-deploy-dev-stage.yaml`, after `npm ci`:

```yaml
      # Type-check and CORS check; the deploy action builds again for the shared site.
      - run: npm run build:dev

      - name: Deploy {module} to the shared Hosting site (dev)
        uses: ./.github/actions/deploy-remote
        with:
          service-account: ${{ secrets.MD_EXTS_FIREBASE_SA_DEV }}
          site: frontend-extensions-develop
          remote: {module}
          mode: dev

      - name: Deploy {module} to the shared Hosting site (stage)
        uses: ./.github/actions/deploy-remote
        with:
          service-account: ${{ secrets.MD_EXTS_FIREBASE_SA_STAGE }}
          site: frontend-extensions-stage
          remote: {module}
          mode: stage
```

Preview, `{module}-firebase-preview.yaml`. The job needs `permissions:` for the PR comment:

```yaml
jobs:
  build_and_deploy_preview:
    runs-on: ubuntu-26.04
    permissions:
      contents: read
      pull-requests: write
    # ... checkout, setup-node, npm ci ...
      - run: npm run build:dev

      - name: Deploy {module} preview to the shared Hosting site
        id: shared-preview
        uses: ./.github/actions/deploy-remote
        with:
          service-account: ${{ secrets.MD_EXTS_FIREBASE_SA_DEV }}
          site: frontend-extensions-develop
          remote: {module}
          mode: dev
          channel: pr-${{ github.event.number }}-{module}

      - name: Comment the preview URL
        run: |
          gh pr comment "$PR_NUMBER" --body "{module} preview: $PREVIEW_URL"
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          PR_NUMBER: ${{ github.event.number }}
          PREVIEW_URL: ${{ steps.shared-preview.outputs.url }}
```

Prod, `{module}-firebase-deploy-prod.yaml`. The tooling comes from the workflow's own ref, so a manual run with an older tag still works:

```yaml
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.inputs.tag || github.ref }}

      - name: Checkout deploy tooling
        uses: actions/checkout@v4
        with:
          path: .deploy-tooling
          sparse-checkout: .github

      # ... setup-node, npm ci ...
      - run: npm run build:prod

      - name: Deploy {module} to the shared Hosting site
        uses: ./.deploy-tooling/.github/actions/deploy-remote
        with:
          service-account: ${{ secrets.MD_EXTS_FIREBASE_SA }}
          site: frontend-extensions
          remote: {module}
          mode: prod
```

The remote's `package.json` needs `build:dev`, `build:stage` and `build:prod` (the template's prod script is `build`; add `build:prod` with the same command).

### Host wiring (management-dashboard)

```bash
# .env.dev and .env.dev-test
VITE_{MODULE}_URL=https://frontend-extensions-develop.web.app/{module}/remoteEntry.js
# .env.stage
VITE_{MODULE}_URL=https://frontend-extensions-stage.web.app/{module}/remoteEntry.js
# .env.prod
VITE_{MODULE}_URL=https://frontend-extensions.web.app/{module}/remoteEntry.js
# .env.local-* stay on the local preview, with the assets segment
VITE_{MODULE}_URL=http://localhost:<port>/assets/remoteEntry.js
```

A route test that pins the env values (as `src/router/classificationsRoute.test.tsx`) matches the deployed environments with:

```ts
/^https:\/\/frontend-extensions(-develop|-stage)?\.web\.app\/{module}\/remoteEntry\.js$/
```

The host wiring rule is `management-dashboard/.claude/rules/federated-module-wiring.md`.

### Check the build locally before pushing

In the remote's folder:

```bash
REMOTE={module} MODE=dev node --input-type=module - < ../.github/scripts/hosting/build-remote.mjs
```

Expected: `dist/remoteEntry.js` and `dist/index.html` exist, there is no `dist/assets/`, and `dist/index.html` references `/{module}/…`. Then run `npm run build:dev` again to get the regular local build back.

### After merge

`curl -s -o /dev/null -w '%{http_code}\n' https://frontend-extensions-develop.web.app/{module}/remoteEntry.js` must return `200` before the host PR merges (skill Phase 8). A PR preview needs no manual Firebase setup: the first PR's preview is the first deploy.

### npm / lockfile rules for CI

- Depend on a **published** `@emporix/component-library` version (`"2.0.0"`, not `file:../../…`).
- After changing the version, regenerate the lockfile with a clean install so `node_modules/@emporix/component-library` resolves to the registry tarball (`"link": true` to a sibling path breaks `npm ci` on GitHub Actions).
- Ignore local Vite cache: add `.vite` to the module `.gitignore` (see U&G).

## 10. Pilot artifacts

See [MIGRATED_MODULES.md](./MIGRATED_MODULES.md) for the full registry of extracted remotes (federation names, tickets, modes, ports, CL versions, and reusable deltas).

## 11. Derived remotes (pattern)

When a new remote is mostly a **scoped copy** of U&G (or another pilot) rather than a green-field MD port:

| Step | Do |
|------|----|
| 1 | Copy U&G → `md-extensions/{kebab}/`; rename package / vite `name` / README |
| 2 | Delete **leaf** out-of-scope screens only; keep shared models/hooks the remaining UI needs |
| 3 | Diff MD source for the target subtype (customer vs employee, vendor, …) and restore missing fields/APIs |
| 4 | Drop dead `entityLinkConfig` / path helpers / i18n keys for removed routes |
| 5 | Pin a free local port; set `dev` to `vite --mode dev` |
| 6 | Prefer Mode A when MD already has no useful built-in fallback |
| 7 | Run playbook §7 greps + Phase 4 QA + decisions-log rows |

Do **not** claim "identical to U&G" after a reduce — `diff -rq` will (and should) show intentional drift.

---

## Decisions log

| Date | Decision | Alternatives rejected | Applies to |
|------|----------|----------------------|------------|
| 2026-06-25 | Federation name `usersAndGroups` (not `extension`) | Generic template name | All modules |
| 2026-06-25 | Permissions in remote `PermissionsProvider`, not AppState | Host passes permissions | All modules |
| 2026-06-25 | Hybrid composites + CL primitives | Full MD copy; full CL rewrite | All modules |
| 2026-06-25 | ~~Customer Groups remain in MD~~ **Superseded 2026-07-27** by COP-6096 (`customerGroups` remote) | Port with employee U&G | users-and-groups → customer-groups |
| 2026-06-25 | `contentLanguage` + `currency` in AppState | Remote fetches config only | All modules |
| 2026-06-25 | Post-cleanup: `ExternalModule` only (no built-in fallback) | Keep dead fallback routes | users-and-groups |
| 2026-06-25 | Hash-relative paths in remote (`/users/:id`) not host absolute paths | Full `/administration/...` paths in HashRouter | users-and-groups |
| 2026-07-16 | CL ≥ 2.0.0 bundles Pattern B Prime + saga-blue/primeicons CSS; remotes drop `primereact` deps/CSS | Peer + host theme CSS per remote | All new remotes |
| 2026-07-16 | Lockfile must resolve CL from npm registry (no `file:` links) | Local `file:../../component-library` for CI | All remotes |
| 2026-07-16 | Provision Firebase Hosting sites before first preview/live deploy **Superseded 2026-11-25 by §9 (shared Hosting site, COP-7348 / COP-7516).** | Relying on `.firebaserc` alone | All new remotes |
| 2026-07-16 | Lean U&G `InputField` is SoT (not MD InputField, not CL FormField) | FormField wording in older rules | All remotes |
| 2026-07-16 | Phase 3 MD env+route wiring is a hard gate; remote-only ≠ done | Treat playbook as done when remote builds | All modules |
| 2026-07-16 | Cleanup retains MD files still imported by sibling routes (Customer Groups) | Delete whole MD module folder | users-and-groups + similar |
| 2026-07-16 | After U&G scaffold: `diff -rq` before domain work; greps exclude `*.md` | File-count parity claims; grepping notes | All remotes |
| 2026-07-16 | Scrub scaffold leftovers (`.env.example` / README product wording); keep U&G `.gitignore` env rules | Blind rsync without rename/scrub | All remotes |
| 2026-07-16 | Same-module pilot-copy dry-runs: stop after one clean `diff -rq`; next cycle re-port from MD or pick another module | Endless U&G rsync cycles | Tooling validation |
| 2026-07-16 | Split ownership: remote rules/skill/hooks in md-extensions; host wiring in MD `federated-module-wiring` | Duplicate `md-host-wiring` in both repos | All modules |
| 2026-07-27 | Customer Groups extracted to its own `customerGroups` remote, reversing the 2026-06-25 "remain in MD" decision | Keep in MD; second exposed entry on the U&G remoteEntry; shared group-domain npm package | customer-groups |
| 2026-07-27 | Group domain copied from U&G rather than shared; duplication accepted so each remote deploys independently | Shared package (extra release coupling); one remote serving both route keys (MD `DynamicComponent` hardcodes `./RemoteComponent`) | customer-groups |
| 2026-07-27 | Strip only leaf users-domain files; keep `useUsersTableColumns`, `User.model`, `hooks/api/iam.ts` (group member tables need them) | Delete everything named `*User*` | Derived remotes |
| 2026-07-27 | Pin remote dev/preview ports (`5174`, `strictPort`) to match MD `.env.local-*` | Vite defaults — collide with U&G on 5173/4173 and break local host wiring | All remotes |
| 2026-07-27 | Drop `employee` from `entityLinkConfig` when the remote has no user route | Keep mapping and emit links that dead-end at `Navigate to="/"` | Derived remotes |
| 2026-07-27 | Before deleting an MD module folder, grep its i18n namespace across `src/` and re-home keys used by staying routes (Segments used `usersAndGroups.groups.tables.members.actions.removeMember`) | Rely on typecheck/build — missing i18n keys only surface at runtime | All modules |
| 2026-07-27 | MD cleanup applied directly to `master` as a targeted change | Merging the local `customer-groups` branch, which bundles unrelated COP-5598 work (`GroupsSelector`/`CompaniesSelector` removal, `PriceListsSettings` rework, api-calls bump) | customer-groups |
| 2026-07-28 | After reducing U&G to a customer-only remote, re-diff MD `GroupUserTypes.CUSTOMER` form fields (Company / `b2b.legalEntityId`) — employee pilot omits them | Assume U&G group form is a complete customer-group form | Derived remotes |
| 2026-07-28 | Prefer published CL `ConfirmBox` when the library exports it; delete the local shared copy | Keep duplicated remote `ConfirmBox` forever | Remotes on CL ≥ 2.2.0 |
| 2026-07-29 | Prefer CL `BackButton` / `DateValue` / `ProgressSpinner` the same way; cascade CL shell adoption to sibling remotes when bumping | Leave each remote on divergent local copies | Remotes on CL ≥ 2.2.0 |
| 2026-07-29 | Remote `dev` script: `vite --mode dev` so `.env.dev` loads | Plain `vite` (often skips mode-specific env) | All remotes |
| 2026-07-29 | Keep a living [MIGRATED_MODULES.md](./MIGRATED_MODULES.md) registry; Tier 1 comes from **all** playbook-aligned remotes, not U&G alone — update after every migration | Single-pilot dependency on `REUSABLE_FROM_USERS_AND_GROUPS` / U&G only | All remotes |
| 2026-07-29 | Prefer SCSS Modules for remote UI; avoid global / unscoped styles that MD global CSS can override (or that leak into the host) | Global class names in `index.css` / unscoped SCSS for feature UI | All remotes |
| 2026-07-29 | When implementing a shared UI piece already present in a prior remote (`users-and-groups`, `customer-groups`, …), **ask the user** whether to migrate it to CL before copying again | Silently third-copy local shells forever | All remotes |
| 2026-07-29 | Members pagination: omit `usePagination` prefix when MD used shared `page`/`rows` on the group detail URL | Blindly keep U&G `'members'` prefix on every derived remote | customer-groups |
| 2026-07-29 | Document derived-remote pattern (§11) after COP-6096 | Treat every extraction as green-field MD copy only | All modules |
| 2026-07-29 | Consolidate overlapping migration docs: playbook is policy SoT, REUSABLE is inventory SoT, MIGRATED_MODULES is registry SoT, skill is workflow SoT, reference.md is FAQ/greps SoT | Duplicating checklists and lessons across all files | All docs |
| 2026-08-03 | Group details: stabilize tab content + skip `reset()` while `formState.isDirty` so accessControls-only `setValue({ shouldDirty })` enables Save; register `accessControls` and subscribe Save via `useFormState` | Relying on remount-safe tab JSX + templates-gated reset (wipes dirty on parent re-render) | customer-groups + users-and-groups |
| 2026-08-03 | Post-migration verify (COP-6096): federation triangle + MD Mode A envs pass; develop/stage/prod Firebase hosting sites exist (`emporix-customer-groups*`) — prod may still need first deploy for remoteEntry **Superseded 2026-11-25 by §9 (shared Hosting site, COP-7348 / COP-7516).** | Treat site list empty as “site missing”; treat empty site (no deploy) as separate deploy step | customer-groups |
| 2026-08-03 | Access controls assignment: drive updates through `useController`/`field.onChange` (not bare `setValue`); seed form with `mode: 'onChange'` + `trigger()` after reset; Save uses `dirtyFields.accessControls` | Assuming `setValue(..., { shouldDirty: true })` alone flips Save for array fields | customer-groups + users-and-groups |
| 2026-08-05 | Promote missing widgets to CL (Pattern B) rather than adding `primereact` to a remote — Brands needed rich text + media upload, so CL 2.4.0 added `Editor` / `FileUpload` / `ProgressBar` | Add `primereact` to the remote, or descope the screens | All remotes |
| 2026-08-05 | Pin `quill@^1.3.7` wherever PrimeReact 8's `Editor` is used: it calls `clipboard.convert(htmlString)` (Quill 1 API), so Quill 2 silently loads no existing content. MD still ships the broken pairing | Assume newest `quill` works; trust that the editor renders = it works | CL + any Editor consumer |
| 2026-08-05 | Substitute CL `Dialog` + `Checkbox` where CL lacks `Sidebar` / `InputSwitch` (Brands `TableExtensions`); function and persisted shape preserved, presentation differs. **Superseded 2026-08-18:** use local `SidePanel` + CL `InputSwitch` (2.5.0+) | Block the migration on another CL release, or silently drop the feature | Remotes needing column visibility |
| 2026-08-18 | Brands `TableExtensions` backfilled to MD/returns presentation: local `SidePanel` (right drawer) + CL `InputSwitch`. Copy `SidePanel` with `TableExtensions`; do not ship Dialog+Checkbox for column visibility | Keep the migrate-time Dialog substitute after InputSwitch exists in CL | brands + any TableExtensions consumer |
| 2026-08-05 | Where a ported screen links to a host-owned route with no remote equivalent (Brands media tiles → `/media-assets/:id`), use `window.location.assign` and comment it as the escape hatch | Silently drop the link, or add `permissions`/navigation to AppState | All remotes |
| 2026-08-05 | Audit MD screens for `TableExtensions` before Phase 5 — column visibility is invisible in a literal component diff and its loss is a user-facing regression | Assume the aligned remotes' feature set is complete parity | All modules |
| 2026-08-05 | Verify a scaffold's own CI gates run non-interactively (template `ensure-cors-origin.mjs` prompts on a TTY and exits 1 headless) before trusting the deploy workflow | Copy workflow YAMLs and assume the build steps behave in CI | Remotes from md-module-template |
| 2026-08-07 | Remotes must expose **named + default** `RemoteComponent` (`export { RemoteComponent }; export default RemoteComponent`) so Vite federation returns `{ default: Component }` and MD `loadRemoteModule` can keep `return module.default`. Default-only exposes unwrap to a bare function → host NotFound/404. U&G worked by accident (`jsxRuntimeExports as j` in the expose chunk). | Host dual-shape unwrap (`module?.default ?? module`); relying on accidental jsx-runtime named leaks | All remotes (fixed first on customer-groups) |
| 2026-08-07 | Group details `isDirty` remount guard: skip `reset()` only when `initializedGroupKeyRef` is still `null` (tab remount with FormProvider surviving). Always reset when the group id changes so dirty edits cannot leak across routes | Broad `if (isDirty) return` that also skipped reset on A→B navigation | customer-groups + users-and-groups |
| 2026-08-07 | Audit changelog paginator: custom control + CL `Dropdown` (no `primereact/paginator`); restore lean U&G `InputField` in customer-groups shared/ | Leaving PrimeReact in derived remotes; MD ProductDataProvider InputField | customer-groups (+ U&G sync) |
| 2026-08-07 | Re-run a finished migration from the docs alone (fresh agent, no session context) and diff against the real result — divergences are documentation defects, not agent error. The Brands re-run produced 84 files vs 100 and silently dropped two providers | Assume the docs are sufficient because the migration succeeded once | All modules |
| 2026-08-07 | Name the form library explicitly: `react-hook-form`, never MD's `useForm` (NavigationConfirmProvider-coupled). Absent that, a re-run hand-reconstructed the MD hook from call sites | Leave the form approach implicit in the aligned remotes | All remotes |
| 2026-08-07 | Spell out the full seven-provider stack and require justification to omit any — a re-run shipped five, losing feature toggles and site scoping with everything still green | "See playbook §4 for the template" | All remotes |
| 2026-08-07 | Treat Tier 1 as copy-then-fix, not verbatim: `EmptyTable` imports a local `SectionBox`, the media shells carry MD CSS vars, `global.ts` lacks keys the shells use, and ported shells reference another module's i18n namespace | "Copy entire src/components/shared/" | All remotes |
| 2026-08-07 | Keep CL's documented CSS-variable list a pointer to `src/styles/index.scss`, never a copy — the stale copy listed 11 of 56 tokens and a wrong `--color-primary`, so a re-run hardcoded a hex for a token that existed | Inline the token table in the rule | component-library |
| 2026-08-07 | Stop the doc-verification loop at "no material divergence", not "identical output". Three from-scratch re-runs of Brands converged on providers, exports, form library and naming, but never on file count (81/85 vs 100) because skipping unused Tier 1 shells and choosing `components/media/` over `components/shared/` are legitimate judgment | Iterate until byte-identical | All modules |
| 2026-08-07 | A re-run beating the reference is a signal to fix the reference: run 2 used `pi pi-download` where `brands` still had `BsDownload`, so the reference was corrected | Treat the shipped implementation as ground truth | All modules |
| 2026-08-12 | Promote MD `p-button-secondary-small` + `p-button-icon-only` as CL `SecondaryButton` `size="small"` + `iconOnly` (2.6.0); remotes must not keep a local `.openButton` override | Local SCSS overrides of CL SecondaryButton for toolbar icon controls | brands + returns (+ any TableExtensions consumer) |
| 2026-08-07 | Guidance buried in a reference table gets skipped mid-port. Icon-glyph parity sat in a CL-deltas table and still regressed on run 3, so it moved into Phase 2 as an explicit grep step plus an after-edit hook check | Assume a documented delta will be recalled at the right moment | All remotes |
| 2026-08-10 | Promote to CL rather than substitute when the widget is generic: Returns needed a boolean toggle, currency display and a status pill, so CL 2.5.0 added `InputSwitch` / `MoneyValue` / `StatusBadge` and extended `Tabs` with `disabled` + `keepMounted`. Substitute only where the widget is niche (see next row) | Local copies in the remote; adding `primereact`; descoping the screens | All remotes |
| 2026-08-10 | Where CL has no equivalent and the widget is niche, use native input types through CL `InputText` (which forwards `type`): `number` for `InputNumber`, ~~`date`/`datetime-local` for `Calendar`~~ **superseded 2026-08-17** by CL `Calendar` (2.7.0). `time` still substitutes for `InputMask "99:99"`. Stored value shape is unchanged | Blocking the migration on another CL release; adding `primereact` for three field types | All remotes |
| 2026-08-17 | Promote PrimeReact `Calendar` to CL as Pattern B (`Calendar` + `CalendarChangeEvent`, 2.7.0). Overlay styles travel via `panelClassName` so the same control works in form fields and table column filters (body-appended popup). `returns` `DateFilterTemplate` and mixin date/datetime fields consume it; keep a thin remote wrapper only for the `[fromISO, toISO]` filter contract | Native `<input type="date">`; adding `primereact` to the remote; a local datepicker copy | All remotes |
| 2026-08-17 | PrimeReact → CL coverage lives in [CL_WIDGET_STATUS.md](./CL_WIDGET_STATUS.md) (lookup SoT). Skill / playbook / registry **link** it; do not copy gap lists. MD `primereact@8.7.0` vs CL 2.7.0. Highest remaining gaps: `InputNumber`, `Skeleton`, `Chips`, `Tree`/`TreeTable`, `InputMask`, `Sidebar`. | Embedding stale “no InputSwitch” lists in the skill and MIGRATED_MODULES deltas | All remotes |
| 2026-08-10 | Port the mixins subsystem from the `returns` remote for the lean subset; for site-aware / classification / reference mixins take from `products` (COP-6993, CL-only). `@emporix/api-calls` already exports the schema and mixin calls, so no local axios client is needed | Building a local axios client for schema fetches; adding `primereact` to the remote | Remotes with mixin-backed entities |
| 2026-08-10 | Mixin **table columns** are a separate feature from mixin **form tabs** — `TableExtensions` needs `schemaType` + `MixinColumns` and `ConfigurationProvider` needs `getTableMixinColumns`. A literal component diff misses it, exactly like column visibility (2026-08-05) | Porting `useMixinsForm` only and assuming the list table is at parity | Remotes with mixin-backed entities |
| 2026-08-10 | Re-home i18n keys the ported shells reference into the remote's own namespace: `products.mixins.*` → `global.mixins.*`, and add an `errors` namespace for `errors.shared.cantBeBlank`. MD's `t('email')` had no key at all and rendered the raw key — fixed to `global.email` here | Keeping another module's namespace prefix; porting a missing-key bug forward | All remotes |
| 2026-08-10 | Tier 1 must be taken from a branch that is actually merged. `brands` is playbook-aligned but unmerged, so `git checkout master` deleted its source; extract it with `git archive <branch> -- <dir>` before copying, and branch the new remote off `master` so it stays independent | Branching the new remote off the unmerged source branch; assuming files on disk are on your base branch | All remotes |
| 2026-08-24 | Prefer CL built-in `label` / `error` props over lean `InputField` or standalone `FieldLabel`. Use `FieldLabel` only for controls/content without a label API (`InputSwitch`, plain text). `returns` dropped lean `InputField` after migrating forms this way | Wrapping every CL input in `InputField`/`FieldLabel`; keeping a dead lean `InputField` copy | All remotes |
| 2026-08-25 | CL `DataTable` lazy empty-state must use `value.length === 0`, not `totalRecords === 0` — otherwise controlled `selection` is cleared while rows are still loading/present (broke Returns customer radio pick). Radio selection needs Pattern B CL radio styles (checkbox-like selected look) | Treating `totalRecords` as the empty signal; leaving radio unstyled vs MD | CL + remotes using lazy DataTable selection |
| 2026-08-25 | Expansion-row form fields must bind to the selected-entries store (not the static row `data`) so edits survive re-renders/selection changes; stopPropagation on controls inside expandable rows | Reading/writing only the expansion `data` prop while updates go elsewhere | Remotes with expandable selection tables |
| 2026-08-25 | Do not sync empty product selection on expansion mount into the create form — it leaves `{ id, items: [] }` entries that fail `items.min(1)` and keep Save/`isValid` false even when other orders have products. Delete empty map keys; skip empty lists when building form `orders` | Calling `onSelect(orderId, [])` on every expand; keeping empty orders in `form.orders` | Remotes with expandable multi-select line items |
| 2026-10-16 | Promote `InputNumber` (Pattern B), `Skeleton` and `Chip` (Pattern A) to CL 2.11.0 for Orders — steppers + currency prefix exceed `InputText type="number"`, and both are high-traffic gaps | Native `type="number"` (loses steppers/prefix); local copies in the remote | orders (+ any remote with quantities / loaders) |
| 2026-10-28 | Prefer CL `QuantityStepper` (≥ 2.12.0) for entry-quantity ± controls; drop local stepper SCSS overrides of `InputNumber` `showButtons` (native circular buttons avoid MD `.p-button` chrome). Orders pins CL 2.13.2 | Local `QuantityStepper.module.scss` overrides; keeping `InputNumber` steppers for compact quantity cells | orders (+ any remote with entry quantities) |
| 2026-11-02 | Pick products with CL `ProductsBrowser` (≥ 2.14.0): list + category tree views, data from loaders the remote injects. Keep MD's tree behaviour: no tree request without `CATEGORIES_VIEWER` and the `name(lang)` label fallback on the remote side; the published dot comes from `published` on the nodes (built into CL 2.15.0). Orders pinned CL 2.15.0 then (2.17.0 since the cascade-layer row below) | Porting MD `ProductsBrowser` / `CategoryTreeBase` into the remote; adding `primereact/tree` | orders (+ any remote with product pickers) |
| 2026-11-02 | Bump every remote to CL ≥ 2.17.0. The library CSS (saga-blue, `primereact.css`, primeicons, base `html` / `body` rules) sits in the `cl-base` cascade layer, so inside MD the host's unlayered lara theme, primeicons 5 glyphs and text colour win, also after the remote closes; a standalone shell still gets saga-blue. Any remote below 2.17.0 still restyles MD pages until reload. Orders pins CL 2.17.0 | Scoping or unloading each remote's CSS; a theme imported only by the standalone shell (`cssCodeSplit: false` ships it into MD as well) | All remotes |
| 2026-11-03 | Take the ProductsBrowser glue from the packages, not a local copy: `withCategoryScope` from api-calls (≥ 1.5.1) narrows the products query to the `categoryIds` the browser passes, and `toProductsBrowserCategoryNodes` from CL (≥ 2.18.0) maps `getCategoryTreesCall` trees to its nodes. The query helper lives with the API, the mapper with the component whose node contract it follows | One copy per remote; both helpers in api-calls (it would mirror a CL contract) | Any remote with `ProductsBrowser` |
| 2026-10-16 | Port only the order slice of MD `RestrictionsProvider` as a hook (`useOrderRestrictions`) over `PermissionsProvider.userScopes`; no eighth provider | Copy the whole provider into the stack; pass restrictions through AppState | orders |
| 2026-10-16 | A host route `key` that is an alias of the extracted module (`order` → `/apps/management/order/*`) becomes a host-side `<Navigate>` to the remote root with the id as hash route — not a second `ExternalModule` mount (the triangle requires key ≡ federation name) | Second mount with `moduleName="orders"` under key `order`; deleting the alias (breaks saved links) | orders |
| 2026-10-16 | Cross-remote deep links count in the Phase 3 sweep: `returns` linked to `/apps/management/orders/:id`, which lands on the list once orders is a remote | Sweep only `management-dashboard/src` | All modules |
| 2026-10-22 | Promote PrimeReact `Tree` to CL as Pattern B (2.12.0) for Products (category view + dynamic-variant hierarchy). Host themes style nodes with 0,4,0 chains, so overrides anchor on a doubled hashed root plus the Prime chain; verified with the leak demo (24/24 properties) | Local Tree copy; adding `primereact` to the remote | products (+ categories, modules trees) |
| 2026-10-22 | Products ports the **full** MD mixins subsystem (site-aware, classifications, references) instead of the returns/orders subset — product mixins are the only MD screen using `siteAware: true` + `classificationsTab`. `useMixinsForm` returns CL `TabItem`s | Reuse the returns subset (visible regression); reference fields as plain text | products, future modules with site-aware/classification mixins |
| 2026-10-22 | When an extraction reuses a legacy remote folder (`products` held `emporix-product-module`), delete it and re-scaffold from `md-module-migration`; keep the existing Firebase sites/workflows. A scaffold from template `master` (name `extension`, CL 1.x, nested `.git`) must be redone **Superseded 2026-11-25 by §9 (shared Hosting site, COP-7348 / COP-7516).** | Keeping legacy sources; scaffolding from template `master` | Any module whose folder already exists |
| 2026-10-22 | `useUpdateEffect` must compare previous dependency values, not a first-run ref: under StrictMode the ref-based version fired on mount and navigated the edit page back to the list | Disabling StrictMode in the dev shell | All remotes |
| 2026-10-28 | Wrap `NavigationConfirmProvider` **inside** `HashRouter` (it calls `useBlocker` / router hooks). Products omitted it initially and dirty-form navigation confirms never appeared | Putting it outside the router; relying on host-only confirm | Remotes with dirty-form leave guards |
| 2026-10-28 | Host `AppState.currency` is a Configuration Entry (`{ id, label, default, required }`), not a bare code string — seed EUR defaults in `getStoredSettings` / standalone shell and treat `.id` as the currency code everywhere prices read it | Typing currency as `string`; reading `currency` as the ISO code | products (+ any remote reading host currency) |
| 2026-11-06 | Hash routes that carry a user-entered key (coupon codes such as `SALE#1`) URL-encode it into one path segment (`/${encodeURIComponent(code)}`), both in the remote and in the host deep link (`/apps/management/coupons#/SALE%231`) | Raw codes in the hash (a `#`, `/` or `?` breaks the route) | coupons; any remote keyed by a free-text id |
| 2026-11-09 | When a module owns several MD route keys (Companies: nine), collapse them into one `ExternalModule` route on `module/*` and add a host `{Module}PathRedirect` on `module/:id/*` that moves the rest of the path and the query string into the hash, so bookmarks and links from other remotes keep working (COP-7186) | Keep pathname routes as host stubs; patch every caller only | Multi-route modules |
| 2026-11-09 | Promote PrimeReact `Chips` and `SplitButton` to CL as Pattern A (2.20.0); `Chips` renders its tokens with CL `Chip`, `SplitButton` opens CL `Menu` (COP-7186) | Local copies in the remote; Prime wrappers | Any remote with tag inputs or split buttons |
| 2026-11-07 | MD editable Prime `Dropdown` (pick or type a free value) → CL `AutoComplete` with `dropdown`, suggestions filtered from the option list | CL `Dropdown editable` — it only displays a value that is in `options`, so a typed new value renders empty | units |
| 2026-11-12 | MD Prime `Password` (`toggleMask`, `feedback={false}`) → CL `InputText` `type="password"`, which shows a show/hide eye by default since 2.26.0 (`toggleMask`, `toggleMaskLabels`) | Plain `type="password"` without reveal; a local password component; a separate CL `Password` export | customers; any remote with a password field |
| 2026-11-12 | MD read-only `Chips` whose items link to host screens (segments, companies, customer groups) → CL `Chip` tokens wrapping a real `href` that leaves the remote via `assignHostLocation` on a plain click | CL `Chips` (an input: no read-only link items) | customers |
| 2026-11-16 | When a module shares a domain component with an already migrated remote (Classifications and the category tree), copy the stripped copy from that remote and fix what MD passed as a prop: `classifications/src/components/categoriesTree` is the `categories` tree with `type` fixed to `CategoryType.CLASSIFICATION`, a required set-once code and a published default (COP-7182) | Port MD's shared tree a second time; bring the mixins engine, media and `ReferenceOptionsProvider` along with it | Modules over a domain another remote already covers |
| 2026-11-16 | CL `TabItem.label` is a string, so an MD tab header with a badge (the orange `!` on the Classification tab for an outdated schema) becomes a ` (!)` suffix on the label (`useClassificationTabHeader`); the tile keeps its `vN` badge | A local `Tabs` copy with node headers; dropping the alert | classifications; any remote with a badged tab header |
| 2026-11-16 | Fix an MD defect that the port makes visible instead of carrying it over, and name it in the code: the schema attribute table reads "nullable" from the JSON-schema `"null"` type (`isNullableType`), where MD compared the entries with the value `null` and never matched | Keep MD's comparison for parity | classifications |
| 2026-11-16 | Rebuild the flat MD module as `src/modules/<name>` + its routes file and test it A–Z in MD first (no MD PR), then port that module 1:1 and delete it from MD in the host PR (COP-7116, as COP-6922 did for coupons) | Porting straight from the flat MD layout | quotes; large MD modules spread over `components/` and `modules/` |
| 2026-11-16 | When MD relies on a Prime prop CL lacks (`Calendar` `hideOnDateTimeSelect`), add it to CL first and pin the release in the remote (CL 2.29.0) | Dropping the behaviour; a local Prime import | quotes; classifications, delivery times, vendors |
| 2026-11-16 | `SitesProvider` reads MD's persisted `tenant` / `sites` / `currentSite` (only for the host tenant) so the first request carries `siteCode`, and never writes back | No site on the first request (list loads without `siteCode`); writing into the host's storage | quotes; any remote whose first request is site-scoped |
| 2026-11-16 | A new remote moves the calls of its own domain to `@emporix/api-calls` ≥ 1.6 `./next` inside its `use*Api` hooks (same results as MD, `options.tenant` from the host context, `fromDataTableState` for list params) and creates its client with `createApiCredentials`; the shared Tier 1 hooks stay on the root until the remotes move together | Shipping a new remote on the deprecated root only; moving Tier 1 in one remote, which would no longer match the other remotes | quotes (COP-7116); new remotes |
| 2026-11-20 | CL `InputText` and `Dropdown` keep `min-width: 200px`, so MD's fixed `col-6` / `col-4` rows spill out of a narrow form: make such rows container queries (`stackRow` + `col6Stack` / `col4Stack` in `FormColumns.module.scss`) that keep MD's widths while the controls fit and stack one field per line below that; wide tables get `scrollX` | Viewport media queries (the host's side menu makes the window width meaningless); fixed columns as in MD | classifications (COP-7182); any remote with `col6` / `col4` rows of CL inputs |
| 2026-11-20 | MD Prime `DataTable` with a `<Column expander />` and `rowExpansionTemplate` → CL `DataTable` with an `expander: true` entry in `columns`, `expandedRows` as a `Record<key, boolean>` and `rowExpansionTemplate`; a lazy server-paged parent works with it as long as `dataKey` is a plain field of the row (add `countryCode` to the row instead of `location.countryCode`) | A local Prime table; a custom expander button column | taxes (COP-7191); any remote with expandable rows |
| 2026-11-20 | A remote that moves several MD calls into one `use*Api` hook keeps the multi-step rule in that hook, not in the page: Taxes `addTaxClass` looks the record up with `getTaxCall` (404 → create, found → update, duplicate class code → `DuplicateTaxClassError`) and `removeTaxClass` re-reads the record before it updates or deletes, so no screen needs a record scan or a stale `metadata.version` | Page-level scans (MD read the first 1000 records); trusting the row's version after an earlier edit | taxes (COP-7191) |
| 2026-11-23 | A remote that changes data the host shell itself caches gets an optional callback on `AppState` that the host fills from the owning provider: `onSitesChanged` → MD `SitesProvider.refreshSites`, called by Sites Settings after a successful create, update, mixin save or delete (never after a failure). Optional so an older host or another remote is unaffected; the provider keeps the selected site (taking its fresh data only when it changed) and drops a superseded load | A window `CustomEvent` (untyped side channel); the host refetching when leaving the route (the switcher stays stale while the remote is open) | sites-settings (COP-7195); any remote whose entity the host shell caches |
| 2026-11-24 | MD inline row editing (`MdDataTable` `editMode="row"` + `<Column rowEditor body=…>`) → CL `DataTable` `editMode="row"` and `onRowEditComplete`, plus a `columns` entry `{ rowEditor: true, body }` whose body draws CL `IconButton`s from `options.rowEditor` (`onInitClick` / `onSaveClick` / `onCancelClick`); editors go in the column's `editor`. Leave `editingRows` unset: CL passes no `onRowEditChange`, so Prime keeps the editing state per row. | A row dialog (a visible UX change) or a CL row-editor component for one screen | system-preferences (COP-7194) |
| 2026-11-25 | Every Management Dashboard module (migrated or new) deploys into `/{module}/` of the shared Hosting site of each environment through `.github/actions/deploy-remote`, without asking: copy the `classifications-firebase-*.yaml` workflows; no Hosting site, Firebase target, `action-hosting-deploy` step, or `base` / `assetsDir` in the remote (§9). Any other new remote deploys where the user chooses (shared site or its own sites) | One Hosting site per remote and environment (Firebase caps a project at 36 sites) | All new MD modules; existing ones as COP-7516 retires their sites |
