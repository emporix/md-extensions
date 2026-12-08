# Companies

Last scanned: d8edeb2 (2026-11-09)
Sources: `companies/README.md`, `companies/package.json`, `companies/vite.config.ts`, `companies/src/RemoteComponent.tsx`, `companies/src/Companies.module.tsx`, `companies/src/constants/paths.ts`, `companies/src/models/LegalEntity.model.ts`, `companies/src/models/Customer.model.ts`, `companies/src/hooks/api/customerManagement.ts`, `companies/src/hooks/api/customers.ts`, `companies/src/hooks/useCompaniesColumns.tsx`, `companies/src/pages/*.page.tsx`, `companies/src/components/companies/`, `companies/src/components/contacts/`, `companies/src/helpers/{locationForm,locationMixins,companyFormat,owningSite}.helpers.ts`, `companies/src/components/shared/TableExtensions.tsx`, `companies/src/translations/`, `companies/src/**/*.test.ts(x)`, `docs/MIGRATED_MODULES.md`

Management Dashboard (MD) Customer Management → Companies as a Vite federated remote, extracted in COP-7186 (`docs/MIGRATED_MODULES.md`). A company is a **legal entity** of the Customer Management Service, with subsidiaries, locations, an approval group and contact assignments. Federation name `companies`, exposes `./RemoteComponent` (named and default), local port `5183` with `strictPort` (`companies/vite.config.ts`). Tier 1 providers and session code come from `status-codes` (tenant-switch guards); column visibility, mixins and restriction parsing from `orders` (the audit log too, since reworked to cursor paging in a date window, see the audit log tab below); `useCountries`, `useCurrencies`, `useForm` and `NavigationConfirmProvider` from `products`. Needs component library ≥ 2.20.0 (`Chips`, `SplitButton`); pinned to `2.31.1` (`companies/package.json`).

## Records

`companies/src/models/LegalEntity.model.ts` (MD shapes):

- **Legal entity**: `type` `COMPANY` or `SUBSIDIARY`, optional `parentId`, `legalInfo` (legal name, registration date, tax registration number, agency, country, registration id), `accountLimit` (value + currency), `customerGroups` (read-only), `entitiesAddresses` (its locations), `approvalGroup` (contact-assignment ids), `restrictions` (string list, the UI edits one value), `contacts` (assignments loaded with the entity), `mixins`, `metadata`.
- **Location**: `name`, `type` `HEADQUARTER` (default), `WAREHOUSE` or `OFFICE`, `contactDetails` (address lines, city, state, numeric postcode, country code, `tags`), `mixins`.
- **Contact assignment**: links a customer record to a legal entity with `type` (`PRIMARY`, `BILLING`, `LOGISTICS`, `CONTACT`), `primary` and `metadata.version`. A *contact* is a customer with `type: 'CONTACT'`; an assigned existing customer has `type` `CUSTOMER` or none.

## API

`useCustomerManagementApi` (`companies/src/hooks/api/customerManagement.ts`) binds the api-calls legal-entity, location and contact-assignment calls (`fetchLegalEntitiesCall`, `fetchLegalEntityCall`, `create/update/deleteLegalEntityCall`, `fetchLocationCall`, `create/update/deleteLocationCall`, `fetchContactsForEntityCall`, `fetchContactAssignmentCall`, `createContactFlow`, `updateContactFlow`, `deleteContactAssignmentCall`) to the host tenant; `addApprovalGroupContact` / `removeApprovalGroupContact` rewrite `approvalGroup` to `{ id }` entries and PUT the legal entity. `useCustomerApi` (`hooks/api/customers.ts`) wraps the customer calls (`getCustomers` needs Customers Viewer). Restriction values come from configuration key `restrictions` (`hooks/api/configuration.ts` `getRestrictions`).

- `getLegalEntities` with `withContacts` loads each row's assignments (`contact-assignments?legalEntity.id=`, page size 100).
- `createLocationCall` POSTs the location, then re-reads the legal entity and PUTs it with the new location prepended to `entitiesAddresses`.
- `updateContactFlow` sends the PUT only when assignment id, legal entity id, customer id, type and `metadata.version` are present; otherwise it does nothing.

## Routes

Hash routes (`companies/src/constants/paths.ts`, `companies/src/RemoteComponent.tsx`), mirroring MD's former pathnames; ids are URL-encoded:

| Path | Page |
|---|---|
| `/` | `pages/CompaniesList.page.tsx` |
| `/add`, `/:companyId` | `pages/CompanyAddEdit.page.tsx` (`?parentCompany=`, `?customerId=`, `?tab=`) |
| `/:companyId/locations[/:locationId]` | `pages/LocationAddEdit.page.tsx` (`?mixin=`, `?backTo=`) |
| `/:companyId/assignments/contact[/:id]` | `pages/ContactAddEdit.page.tsx` (`?primary=true`, `?approval=true`, `?backTo=`) |
| `/:companyId/assignments/customer[/:id]` | `pages/CustomerAssignmentAddEdit.page.tsx` (`?primary=true`, `?approval=true`, `?backTo=`) |

Other paths redirect to `/`. The location, contact and customer-assignment pages are wrapped in `components/shared/RemountOnParams.tsx`, so a change of route params (edit → add, another company or record) remounts the page with fresh state; the company page keys itself by `companyId`. `ReferenceOptionsProvider` is mounted (as in `orders` / `products`) so custom-entity mixin references get their selector. Customer pages (`/apps/management/customers/:id`, which the host redirects into the `customers` remote since COP-7185) and customer groups (`/administration/customer-groups#/groups/:id`) are host routes, left with `window.location.assign` (`HOST_CUSTOMER_PATH`, `HOST_CUSTOMER_GROUP_PATH`). A host tenant switch sends every page back to the list; loads go through `createRequestTracker` / `loadLatest` so a late response for an earlier tenant or id cannot overwrite the current one. The shared providers (`ConfigurationProvider`, `FeatureTogglesProvider`, `SitesProvider`, `ReferenceOptionsProvider`, guarded as in `coupons`) and the hooks `useCountries`, `useCurrencies`, `useMixinColumns` clear their tenant-scoped data on a switch and ignore responses for the previous tenant (`context/tenantSwitch.test.tsx`, `hooks/tenantSwitch.hooks.test.tsx`).

## Permissions

Companies Viewer views; Companies Manager is needed to create, edit, delete and to use the add/assign actions (they render disabled otherwise, as in MD). Contacts also need Customers Manager to add or edit (Customers Viewer to assign an existing customer); the audit log tab needs Audit Log Viewer. Company restrictions come from token scopes (`helpers/restrictions.ts`) over the remote `PermissionsProvider`.

## List

`CompaniesTable` (`components/companies/CompaniesTable.tsx`, columns in `hooks/useCompaniesColumns.tsx`): lazy table with server paging, sorting and filters — id (contains), name (sortable), type (`CompanyTypeFilter`, Company / Subsidiary with a `pi pi-filter-slash` clear), country of registration, primary contact (the `primary` assignment, else the first, else `-`); hidden by default: groups (filter on `customerGroups.name.<contentLanguage>`), legal name, registration date, created, modified (date range filters). Column visibility and company mixin columns persist under `ext_companies` (`TableExtensions` `defaultHiddenColumns` keeps the MD defaults hidden until the user saves). Row click opens `/:id`; row delete and batch delete (`deleteLegalEntity` per row) ask for confirmation, toast, clear the selection and reload.

## Company editor

`CompanyAddEdit.page.tsx`. Tabs: company details, subsidiaries, locations, policies, customers, customer groups, then company mixin tabs, then audit log (`entity="company"`; `components/auditLog/EntityChangelogTab.tsx`: a Period range picker prefilled with the last 3 full local days and capped at 7 days with a hint, the changes in that period newest first with Previous/Next and a rows-per-page choice, no totals; times in the browser's local time; empty, loading and error states with Try again). Tabs other than details are disabled until the company exists. Save is enabled when the form is dirty and the user is a manager; there is no field validation gate. Create POSTs and opens the new id; update PUTs the whole entity; a mixin save PUTs the whole form too. A company that cannot be loaded shows an error toast and returns to the list.

- Details: id (editable on create only), name, legal name, tax registration number, country of registration (active countries), registration agency and date, registration id, restriction (configuration `restrictions` filtered to the user's company restrictions; a single allowed value is pre-selected on create). Primary contacts block: "Add" opens `…/assignments/contact?primary=true`.
- Subsidiary: `?parentCompany=<id>` sets `parentId` and type `SUBSIDIARY`. Back goes to the host customer (`?customerId=`), else to the parent company, else the list. The header breadcrumb walks the `parentId` chain.
- Subsidiaries tab (`components/companies/Subsidiaries.tsx`): first 100 children with client-side filters; "Add new" opens `/add?parentCompany=<id>`.
- Locations tab (`Locations.tsx`, `LocationRow.tsx`): cards from `entitiesAddresses` with formatted address, tags (CL `Chip`) and location mixin badges (`LocationMixinsRow`, `helpers/locationMixins.helpers.ts`) that open the location on that mixin tab; delete asks for confirmation twice (row action, then the locations confirm box), as in MD.
- Policies tab: account limit (value + currency) and the approval group (`components/companies/ApprovalGroup*.tsx`): add existing contacts from a dialog, add a new contact (`…/assignments/contact?approval=true`), remove.
- Customers tab (`components/contacts/ContactAssignmentList.tsx`): the company's assignments (name, surname, primary, contact type, user type, email); "Assign customer" and "Add new contact" (`AddNewContactButton`, a CL `SplitButton`, a plain button without Customers Manager). Row delete of a `CONTACT`-type assignment also deletes the customer; other rows and batch delete only unassign.
- Customer groups tab: read-only list; the row action opens the customer group in the host.

## Locations, contacts, assignments

- Location (`LocationAddEdit.page.tsx`, `components/companies/LocationDetails.tsx`, `helpers/locationForm.helpers.ts`): country is required; an empty id is omitted so the service generates one; an empty or non-numeric postcode is dropped, a numeric one sent as a number. Tags use CL `Chips` (Enter or blur adds; `", "` splits pasted text). Mixin tabs show only when mixins exist; `?mixin=` selects one. Create opens the new location; delete returns to the company.
- Contact (`ContactAddEdit.page.tsx`): a create that fails with the Customer Service's 409 `Duplicate account '…'` (`isDuplicateAccountError` in `helpers/api.ts`) shows the `contacts.toast.save.error.title` title with the detail "Duplicate account {email}" / "Doppeltes Benutzerkonto {email}" using the form's contact email; every other error keeps the service message (`helpers/api.test.ts`, `translations/translations.test.ts`, `pages/ContactAddEdit.page.test.tsx`). Required first name, last name, email, address country, type (CONTACT default, LOGISTICS, BILLING). Create: `createCustomer` (type CONTACT, B2B, the company's first restriction) → `createCustomerAddress` → `createContactWithAssignment` → `addApprovalGroupContact` with `?approval=true`; no rollback when a later step fails. Edit: `updateContactWithAssignment` → re-read customer → `editCustomer` → `editCustomerAddress`. Owning site (`siteCode`, `helpers/owningSite.helpers.ts`, same rule as the `customers` remote; the UI label is "Assigned site" / "Zugeordnete Site"): shown only when the `customerAccountScope` configuration is exactly `SITE`; on create a required dropdown (sites from `SitesProvider`, limited to the user's `customer.customer_*` restrictions only when `enableSyncBetweenRestrictionsAndSiteCodes` is on) whose value goes on the created customer; on edit a read-only text input, and the edit PUT re-sends the stored value unchanged. `TENANT`, a missing or unreadable key, or any other value hides it and the create sends no `siteCode`. "Change type to customer" patches the customer type to `CUSTOMER` and opens the host customer page. Save and Discard need a field that differs from the loaded contact (react-hook-form `dirtyFields`, not `isDirty`) and a valid form; Save also needs both managers and waits until the `customerAccountScope` key has loaded or failed, so a create cannot skip a required owning site. The loaded customer and address often lack fields the form registers (an address without city, for example); those sit in the form values as `undefined` keys, and the whole-form `isDirty` stayed true after Discard (COP-7405, `pages/ContactAddEdit.page.test.tsx`).
- Customer assignment (`CustomerAssignmentAddEdit.page.tsx`): pick one customer from a paged list (10 rows; columns id, first name, last name, email, and owning site `siteCode` only in `SITE` scope (`hooks/useCustomerAccountScope.ts`), each filterable); customers already assigned to the company are marked and cannot be picked. With `?approval=true` the new assignment joins the approval group and the page returns to `?tab=policies`. Its Delete unassigns without asking (the confirm box is never opened, as in MD).

## Translations

`companies/src/translations/{en,de}/` keep MD's `companies.*` and `contacts.*` keys, plus the borrowed `customers.*` subset, `priceLists.settings.form.currency.label` and `confirmBox.*`. Added keys: `companies.approvalGroup.add.dialogTitle` (MD hard-coded the string), `contacts.toast.delete.customer.*`, `global.close` / `global.clear` (side panel and type-filter controls, English literals in MD), and the DE values MD lacked. The company type filter uses `companies.subsidiary` / `companies.singular`; the primary dot is CL `DotIndicator` labelled `global.true` / `global.false`. EN and DE key parity is pinned by `companies/src/translations/translations.test.ts`.

## Host wiring

| Fact | Value |
|---|---|
| Kind | playbook-aligned |
| Federation `name` | `companies` (`companies/vite.config.ts`) |
| Host route `key` → path | `companies` → `/apps/management/companies/*`; MD `CompaniesPathRedirect` on `apps/management/companies/:companyId/*` moves former pathname links and their query into the hash (`management-dashboard` `src/router/module-routes.tsx`). The MD keys `companiesAdd`, `companiesEdit`, `locationAdd`, `locationEdit`, `contactAdd`, `contactEdit`, `customerAssignmentAdd`, `customerAssignmentEdit` were removed in COP-7186 |
| Host env var | `VITE_COMPANIES_URL` (`management-dashboard` `.env.*`) |
| Local port | `5183`, `strictPort` |
| Hosting | Shared Firebase Hosting site per environment (COP-7348, moved under COP-7448), no site or `firebase.json` target of its own: `https://frontend-extensions-develop.web.app/companies/remoteEntry.js`, `frontend-extensions-stage`, `frontend-extensions` (prod). Deployed by `.github/actions/deploy-remote` from `.github/workflows/companies-firebase-*.yaml` (`companies/README.md`). The host `VITE_COMPANIES_URL` still names the former `emporix-companies*` sites until it is switched |
| Local deviations | none |

## Not yet scanned

- Tier 1 copies shared with `orders` and `status-codes` (providers, mixins subsystem, shared UI) — see `ai-project-knowledge/modules/orders.md` and `status-codes.md`. The audit log started as the `orders` copy; all eight audit-log remotes now render the shared `audit-log/` package (`ai-project-knowledge/modules/audit-log.md`).
