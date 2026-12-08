# Customers

Last scanned: written with COP-7185 (2026-11-12)
Sources: `customers/README.md`, `customers/package.json`, `customers/vite.config.ts`, `customers/src/RemoteComponent.tsx`, `customers/src/constants/paths.ts`, `customers/src/models/Customer.model.ts`, `customers/src/hooks/api/{customers,coupons,iam,segments,configuration}.ts`, `customers/src/helpers/customerForm.helpers.ts`, `customers/src/components/customers/`, `customers/src/pages/*.page.tsx`, `customers/src/pages/CustomerAddEdit.module.scss`, `customers/src/test/styleRules.ts`, `customers/src/translations/`, `customers/src/**/*.test.ts(x)`, `docs/MIGRATED_MODULES.md`

Management Dashboard (MD) Customer Management → Customers as a Vite federated remote, extracted in COP-7185 (`docs/MIGRATED_MODULES.md`). A customer is a record of the Customer Service (`caas-customer`), with addresses, mixins and B2B legal-entity assignments. Federation name `customers`, exposes `./RemoteComponent` (named and default), local port `5184` with `strictPort` (`customers/vite.config.ts`). Tier 1 providers, session code, column visibility, mixins, audit log, restriction parsing and `useCustomerApi` come from `companies`. Needs component library ≥ 2.26.0 (password `InputText` eye toggle); pinned to `2.31.1` (COP-7450).

## Records

`customers/src/models/Customer.model.ts` (MD shapes): id, customer number (read-only), title (`MRS`, `MS`, `MR`), first and last name, contact email and phone, preferred site and currency, owning site (`siteCode`, set on create when `customerAccountScope` is `SITE`, fixed afterwards), `onHold`, `active`, `restriction` (one value or `null`), `businessModel` (`B2B` default, not editable), `b2b.legalEntities` (read-only), `password` (create only), `addresses`, `mixins` and `metadata.mixins`, `metadataCreatedAt`, `lastLogin`. An address has an id (editable before it is saved), contact name, company name, street, appendix, number, city, zip code, country, tags, contact phone, `isDefault`, mixins.

## API

`useCustomerApi` (`customers/src/hooks/api/customers.ts`) binds the api-calls customer calls to the host tenant; the list call rejects without Customers Viewer (the list stays empty, as in MD). Create sends `sendPasswordResetNotifications` from api-calls (`true` unless the type is `CONTACT`). Edit uses `updateCustomer` (PATCH); mixins use `patchCustomerCall`. Addresses are saved one at a time: `addCustomerAddress`, `updateCustomerAddress`, `patchCustomerAddress` (address mixins), `removeCustomerAddress`. Other calls: `fetchCoupons` with `issuedTo:<id> referralCoupon:true` (`hooks/api/coupons.ts`), `getAllGroupsForUserCall` (IAM groups of the customer), `getSegmentsCall` with `customerId` (all pages), configurations `restrictions`, `enableSyncBetweenRestrictionsAndSiteCodes` and `customerAccountScope`, and `getAssistedBuyingLoginCall`.

## Routes

Hash routes (`customers/src/constants/paths.ts`, `customers/src/RemoteComponent.tsx`), mirroring MD's former pathnames; ids are URL-encoded:

| Path | Page |
|---|---|
| `/` | `pages/CustomersList.page.tsx` |
| `/add`, `/:customerId` | `pages/CustomerAddEdit.page.tsx` (`?tab=`) |

Other paths redirect to `/`. Segment (`/customer-management/segments/:id?backTo=`), company (`/apps/management/companies#/<id>?customerId=<customer>`, so the company page returns here) and customer-group (`/administration/customer-groups#/groups/:id`) links are host routes, opened with `window.location.assign`. A host tenant switch sends the edit page back to the list and drops the list rows of the previous tenant. Back follows a `backTo` query parameter of the hash route first (`customers/src/components/shared/HeaderSection.tsx`, `customers/src/helpers/backTo.ts`): a path of this origin with a hash route (another module's screen, for example the returns wizard `/apps/management/returns#/add`) is opened with `window.location.assign`; a route without a hash stays in this remote; anything that resolves to another origin (`//…`, a scheme, a backslash or a control character, which browsers read as part of a host) is ignored and Back goes to the list.

## Permissions

Customers Viewer views; Customers Manager is needed to create, edit, delete, save, discard and change addresses and mixins (controls render disabled or read-only otherwise, as in MD). The audit log tab needs Audit Log Viewer. Restrictions come from the `customer.customer_manage` / `customer.customer_read` scopes (`--site1#site2` suffix, `helpers/restrictions.ts`); `null` means full access. Assisted buying needs the `customer.assistedBuying_manage` scope and the `DCP_ASSISTED_BUYING` feature toggle.

## List

`components/customers/CustomersTable.tsx`: lazy table, 10 rows, sorted by `metadataCreatedAt` descending; id, first name, last name, contact email, and the preferred site in `TENANT` scope or the owning site (`siteCode`) in `SITE` scope (`getTextColumns`, scope from `hooks/useCustomerAccountScope.ts`; tenant scope until the key has loaded or when it cannot be read), each with a row filter (a substring match, `siteCode:~(value)`) and sorting sent to the service (`pages/CustomersList.page.test.tsx`). Column visibility and customer mixin columns persist under `ext_customers`. Row click and the edit action open `/:id`; row delete and batch delete (`Promise.all`) confirm, toast, clear the selection and reload the list 500 ms later (MD's workaround for a stale read after delete).

## Editor

`pages/CustomerAddEdit.page.tsx`, a react-hook-form form. Tabs: details, addresses (disabled until the customer exists), customer mixin tabs, audit log (`entity="customer"`; `components/auditLog/EntityChangelogTab.tsx`: a Period range picker prefilled with the last 3 full local days and capped at 7 days with a hint, the changes in that period newest first with Previous/Next and a rows-per-page choice, no totals; times in the browser's local time; empty, loading and error states with Try again). Save is enabled when at least one field differs from the loaded customer, the form is valid and the user is a manager; Discard needs a changed field and a manager. "Differs" is react-hook-form `dirtyFields`, not `isDirty`: registered fields the customer has no value for (`restriction`, for example) sit in the form values as `undefined` keys, and the whole-form `isDirty` stayed true after Discard (COP-7405, `pages/CustomerAddEdit.page.test.tsx`).

- Required: contact email and preferred currency (defaults to the host currency); the preferred site (the owning site in `SITE` scope) when restrictions are synced to site codes and the user is restricted. A typed password must have at least 6 characters; "Autogenerate" fills and locks a random 12-character one. The password is masked with a show/hide eye (CL `InputText` `type="password"`).
- Restriction: the configured values, filtered to the user's restrictions; clearable only with full access; locked when the user is restricted and sync is on. With sync on, picking a site sets the restriction to that site code.
- Owning site (`siteCode`, `getOwningSiteMode` in `helpers/customerForm.helpers.ts`; the UI label is "Assigned site" / "Zugeordnete Site", also the list column): shown only when the `customerAccountScope` configuration is exactly `SITE`; `TENANT`, a missing or unreadable key, or any other value hides it. Until the key has loaded or failed, the page shows its loader instead of the form, so the tenant-scope layout never flashes and a create cannot be saved without the owning site. On create it is a required dropdown with the same options as the preferred site (limited to the user's sites only when restrictions are synced), and with synced restrictions the chosen site sets the restriction; on edit it is a read-only text input with the stored code. While the owning site shows, the preferred site is neither shown nor sent (the Customer Service keeps it equal to the owning site and rejects another value); in tenant scope the preferred site is shown and editable. Pinned by `helpers/customerForm.helpers.test.ts` and the owning-site tests in `pages/CustomerAddEdit.page.test.tsx`.
- Duplicate account (COP-7256): when a create fails with the Customer Service's 409 `Duplicate account '…' for tenant '…'.` (`isDuplicateAccountError` in `helpers/api.ts`; other 409s such as a duplicate customer number do not match), the toast keeps the `errorSave` title and its detail is "Duplicate account {email}" / "Doppeltes Benutzerkonto {email}" (`customers.toasts.duplicateAccount`) with the form's contact email, not the service text (which carries `<site>#<email>` in `SITE` scope). An edit never gets this 409: the update PATCH writes the customer, not the account. Every other error keeps the service message. Pinned by `helpers/api.test.ts`, `translations/translations.test.ts` and the duplicate-account tests in `pages/CustomerAddEdit.page.test.tsx`.
- On save, an empty restriction is sent as `null` and an empty password is left out. `siteCode` is sent only on a create in `SITE` scope, and `preferredSite` never in `SITE` scope (`toCustomerPayload`); the update PATCH never carries `siteCode` (the Customer Service rejects it in `TENANT` scope and rejects a changed or cleared value on update). Create opens the new id; update reloads the customer. Other errors show the service message.
- Read-only: customer number, creation date, last login, assigned segments, companies and groups (link chips), marketing information (bonus points, referral coupon, newsletter sign-on/off, last delivery and order dates from the `marketing`, `customerNewsletter` and `generalAttributes` mixins).
- Assisted buying (`components/customers/AssistedBuying.tsx`): one menu entry per site with `assistedBuying.storefrontUrl`; picking one logs in as the customer and opens the storefront in a new tab with `customerToken`, `customerTokenExpiresIn`, `refreshToken`, `refreshTokenExpiresIn` and `saasToken`.
- Addresses (`components/customers/Address.tsx`): each card saves (contact name and country required) or deletes on its own; a new, unsaved card is just dropped. Address mixin tabs show once the address has a contact name and save with a patch of the address.
- Mixin save sends `mixins` with the new value and `metadata.mixins` with the schema URL for that key (MD spread the mixin URLs into `metadata` itself).
- Delete (header) confirms with a real message and returns to the list.
- Layout: the details form and each address card are 12-column grids (`pages/CustomerAddEdit.module.scss`, `components/customers/Address.module.scss`) with MD's rows. Details: 3+4+3+2 (id, customer number, creation date, last login), 3+3+4+2 (title, first name, last name, restriction), 4+4+4 (segments, companies, groups), 4+2 on create (password, autogenerate), 6+6 (site, currency), or 6+6 (owning site, currency) in `SITE` scope, 6+6 (email, phone), 2+2 on edit (on hold, active). Address: 4+4+4, 8+2+2 (street, appendix, number), 4+4+4, 4+4+4. In the details grid a field that starts a row keeps its width: its spans set only `grid-column-end` and `.rowStart` pins the start (with the `grid-column` shorthand the field collapses to one column, COP-7363). The address card has no row-start field and keeps the `grid-column: span N` shorthand; a row-start field added there needs the same span form. Cells may shrink below the 200 px minimum width of the library inputs. Toggles without a label prop (title, on hold, active, autogenerate, is default) sit in a `.control` box under their `FieldLabel`. Below 768 px every field takes the full width. Pinned by `pages/CustomerAddEdit.styles.test.ts` and `components/customers/Address.styles.test.ts` (compiled rules, read with `test/styleRules.ts`) and the label tests in `pages/CustomerAddEdit.page.test.tsx`.

## Translations

`customers/src/translations/{en,de}/customers.ts` keep the MD `customers.*` keys the screens use. Added: `actions.deleteMessage` (MD showed the raw key), `address.general` (MD hard-coded "General"), `details.passwordToggle.*`, and the DE values MD lacked; DE `details.title` is "Anrede" (MD had "Kunde bearbeiten"). Yes/No options use `global.yes` / `global.no` (English literals in MD). EN and DE key parity is pinned by `customers/src/translations/translations.test.ts`.

## Host wiring

| Fact | Value |
|---|---|
| Kind | playbook-aligned |
| Federation `name` | `customers` (`customers/vite.config.ts`) |
| Host route `key` → path | `customers` → `/apps/management/customers/*`; MD `CustomersPathRedirect` on `apps/management/customers/:customerId/*` moves former pathname links (`/<id>`, `/add`) and their query into the hash. The MD keys `customersAdd` and `customersEdit` were removed in COP-7185 |
| Host env var | `VITE_CUSTOMERS_URL` (`management-dashboard` `.env.*`) |
| Local port | `5184`, `strictPort` |
| Hosting | Shared Firebase Hosting site per environment (COP-7348, moved under COP-7450): `https://frontend-extensions-develop.web.app/customers/remoteEntry.js`, `frontend-extensions-stage`, `frontend-extensions` (prod), deployed by `.github/actions/deploy-remote` from `.github/workflows/customers-firebase-*.yaml`. The old `emporix-customers*` sites, targets and deploy steps were retired in COP-7516; the Management Dashboard loads customers from the shared site in every environment (`customers/README.md`) |
| Local deviations | none |

## Not yet scanned

- Mixin form widgets (shared copies from `companies`); the audit-log tab is the shared `audit-log/` package (`ai-project-knowledge/modules/audit-log.md`).
