# Module: agents

Last scanned: c043b34 (2026-11-02)
Sources: `src/types/Agent.ts`, `src/constants/agentConstants.ts`, `src/services/agentService.ts`, `src/hooks/useAgents.ts`, `src/hooks/useAddAgentDialog.ts`, `src/hooks/useAgentConfig.ts`, `src/hooks/useDeleteConfirmation.ts`, `src/utils/agentHelpers.ts`, `src/utils/agentTemplateBundles.ts`, `src/utils/agentTriggerValidationHelpers.ts`, `src/utils/agentCollaborationHelpers.ts`, `src/utils/agentFilterDslHelpers.ts`, `src/utils/agentToolsHelpers.ts`, `src/utils/agentVersionHelpers.ts`, `src/utils/constants.ts`, `src/components/agent/AgentsView.tsx`, `src/components/agent/AgentDetailPage.tsx`, `src/components/agent/ImportAgentDialog.tsx`, `src/components/agent/agent-config/TriggersSection.tsx`, `src/components/agent/agent-config/ToolsSection.tsx`, `src/components/agent/agent-versions/AgentVersionsTab.tsx`, `src/hooks/useAgentExport.ts`, `src/utils/listPaging.ts`, `src/utils/listViewHelpers.ts`, `src/utils/listOrdering.ts`, `src/utils/listQuery.helpers.ts`, `src/utils/aiListConfigs.ts`, `src/utils/manageAccess.ts`, `src/utils/enableToggle.ts`, `src/hooks/useListQuery.ts`, `src/hooks/useCanManageAi.ts`, `src/hooks/useDetailEnableToggle.ts`, `src/components/shared/ListSection.tsx`, `src/components/shared/ListTable.tsx`, `src/components/shared/StatusSwitch.tsx`, `src/components/shared/ListStatus.tsx`, `src/components/shared/ReadOnlyForm.tsx` (COP-6241, 2026-12-22)

## Responsibility

Tenant custom agents and the template catalog in the Management Dashboard extension. List, create from a template or blank, edit, enable, delete, import, and roll back a saved version. Chat invoke lives in the chat module; this module only links an enabled saved agent to `#/assistants?agent=`.

## Flows

1. **List.** `useAgents` loads `GET .../agentic/templates` and `GET .../agentic/agents`, each through every page (`integrations.md` § List paging). Custom agents are ordered enabled first (`enabled !== false`), then disabled, each group by localized name (content language, then `en`, then first value) (`orderCustomAgents` in `listOrdering.ts`). Templates keep API order and render after `filterVisibleAgentTemplates`. Toggling a template card updates local state only. Toggling a custom agent `PATCH`es `/enabled`, then reloads, so the card moves to its new group; a failed patch reverts the card. An enabled custom-agent card with a switch is highlighted (`card-enabled`: blue-50 background, `#A1BDDC` border); template cards stay white with the status dot.

   Quick search (`q`, card view only) filters both custom agents and templates: case-insensitive contains on id, name and description in every language, and tags (`agentSearchValues`, `filterByQuickSearch`). In card view a filter panel on the left (`ui.md` § AI lists) narrows both sections by status and tags (`p.status`, `p.tag`) and can hide the predefined templates (`p.templates=hidden`); its groups are Status, Template, Tags. No match shows a no-results state with a clear button. The cards/table switch turns both sections into tables, and the table view has neither the panel nor the quick search: the `p.*` keys and `q` stay in the URL but apply only to cards. Table columns, in this order: ID, name, tags (joined with `, `), status (fixed 14rem), actions; text filters on name, ID and tags, Active/Inactive dropdown on status. My Agents rows: Status shows a green or red dot with Active / Inactive; actions, left to right, the enable switch, Configure, Logs, Export, Remove; a row click opens the agent. Predefined Agents table: ID, name, tags and actions, no status column; the action is an Add Agent button with icon and label (disabled for a disabled template); a row click opens Add Agent; its column filters (name, ID, tags), sort, rows and page use the `tpl.` keys. The state lives in the hash query (`ui.md` § AI lists). Export from a card or a table row posts `{ agentIds: [id] }` and downloads the JSON (`useAgentExport`).

2. **Create from template.** Dialog steps: `form` → `loading` → `success` | `error`. Save calls `copyTemplateWithBundle`. Complaint and anti-fraud also copy missing helpers (`complaint-categorization`, `complaint-audit`; `anti-fraud-scoring`, `anti-fraud-audit`), then `PATCH` each helper `enabled: true`. The primary copy uses the operator id and edited name, description, and user prompt. Name and description keep only languages present in stored languages, keys lowercased. A missing helper template is `BundleHelperTemplateNotFoundError`. Success refreshes the custom list.

3. **Create blank.** `/agents/add` starts from `createEmptyAgent`: type `custom`, trigger `endpoint`, provider `emporix_openai`, recursion `20`, memory on, enabled. Save is a `PUT` with no change note. A valid save navigates to `/agents/{id}/edit`. HTTP 409 shows the id-already-exists message.

4. **Edit and save.** Tabs: general, model, triggers, tools, collaboration. Versions appear only after create. Conversations appear only when `hasConversations` for that agent id is true; a failed check hides the tab. Updates send a change note only when the note is non-blank. Save is disabled until the form is valid and dirty. Once the agent exists, the header shows an enable switch instead of the status dot. Flipping it `PATCH`es `REPLACE /enabled` at once (agents have no force retry), toasts the new state, and on error reverts and shows `detail_status_change_failed`. The form is not re-initialised, so unsaved edits stay; a later Save sends the switch value (`enabledOverride` in `useAgentConfig`). `ApiClientError.disableable` asks to save the same payload with `enabled: false`. The Teams trigger already stored on the agent is kept when this agent is the default inbound owner for its Teams tools and the operator removed `teams` from the form (`useAgentConfig`).

5. **Delete.** An enabled agent cannot be deleted. Delete calls `DELETE` without `force`. `ApiClientError.force` opens a second confirm that retries `?force=true`.

6. **Import.** JSON file only (`application/json` or `.json`). Body is posted to `.../agentic/agents/import`. The summary lists agents, tools, and MCP servers from the result. Export (`POST .../agents/export` with `agentIds`) runs from a custom-agent card or a table row (`useAgentExport`).

7. **Versions.** `GET .../agents/{id}?allVersions=true`. The live row is `metadata.version` and sorts ahead of a historical row with the same number. Rollback `PUT`s the snapshot fields onto the live id, type, and live metadata version/timestamps, and sends that version's `mixins` and `metadata.mixins`. A snapshot without them sends empty maps. It clears unsaved applied generations. It requires a localized name, non-blank user prompt, at least one trigger, and an LLM model plus provider; otherwise the UI shows a missing-config error and does not call the API. A blank rollback note becomes the rollback i18n note. `modifiedBy.type === 'EXTERNAL'` is labeled as external; other authors use first+last name, else id, else the system label when type is `SYSTEM`.

Applied JSON-schema and commerce-filter generations are recorded only when the operator applies them. Save appends that provenance onto `mixins.provenance` and sends it with the agent PUT, together with mixins already stored on the agent. A JSON-schema apply records `aiGeneratedFields` as `outputFormat`. A commerce-filter apply records `triggers.config.filter`. One save appends each applied generation as its own entry. A new entry keeps that array and drops any other property. A failed save, including a provenance append error, keeps the pending list and leaves the form editable. Opening another agent clears generations that were not saved. Chat-only assistants do not record provenance.

8. **Test.** With feature toggle `aiAgentChat`, an existing agent whose header switch is on opens `#/assistants?agent={id}` with the list keys of the detail page, so the chat page's Edit and then Back return to the same list. Creating or a disabled agent cannot.

9. **Read-only.** `useCanManageAi` is true only when the signed-in user's scopes have loaded and include `ai.agent_manage`; while they load or after a failed load the screens are read-only. Read-only list: Add, Import, card and table switches, Remove, and template Add agent are disabled (the template card click does nothing), with the `read_only_manage_scope_required` title; Configure, Logs, Export, search, view switch, filters and sort still work. Read-only detail: every tab except Conversations and Versions sits in a disabled fieldset with a notice; the enable switch, Save, and Versions rollback are disabled.

## Rules

### Identity and copy

- Localized name and description must each have one non-blank value. User prompt and model must be non-blank. A new agent also needs an id.
- At least one trigger. Values from `getTriggerTypes`: `endpoint`, `commerce_events`, `slack`, `teams`. `teams` is hidden unless `toggles.msTeams`.
- `requiredScopes` choices in the trigger form: `anonymous`, `customer`, `employee`, `integration`.
- Output format is omitted when blank. Non-blank text must pass `isValidAgentOutputJsonSchema` (`src/utils/validateJsonSchema.ts`, not opened).
- `additionalParams` must be valid JSON. Empty becomes `null`.
- Default recursion limit `20`. Temperature is omitted from `llmConfig` when the operator disables it; otherwise it is a float, `0` when unparsable. Max tokens `0` when unparsable.

### Provider

- Providers: `anthropic`, `openai`, `google`, `emporix_openai`, `self_hosted_ollama`, `self_hosted_vllm`.
- Create requires a token id unless the provider is Emporix OpenAI or self-hosted. Updates do not require a token. Emporix OpenAI and self-hosted do not send `llmConfig.token`.
- Self-hosted requires a URL. OAuth mode sends `selfHostedParams.oauth` and clears header auth. Header mode sends header name and token id only when set. `baseProvider` is `anthropic` | `google` | `openai`, case-insensitive on load; unknown values become empty and are omitted on save.
- `fileProcessingConfig` is sent only when Responses API is on or `extraModelKey` is non-blank.

### Commerce events

- Selecting or clearing `commerce_events` resets events, filter, and event scopes.
- The trigger is valid only with at least one event. A filter may be absent. A present filter must pass `isCommerceFilterValid`.
- Persisted config is `{ events, filter?, eventScopes? }`. `eventScopes` is omitted when empty. `filter` is omitted when null.
- Leaf operators: `$eq`, `$ne`, `$in`, `$notIn`, `$exists`, `$notExists`, `$isEmpty`, `$notEmpty`. UI names: equals, notEquals, in, notIn, exists, notExists, isEmpty, notEmpty. Exists/empty operators drop `right`. `in` / `notIn` need a non-empty string array. Other value operators need a string, number, or boolean `right`. `left` must be a non-blank path.
- Compound operators: `$and`, `$or`, non-empty `conditions`. One leaf stays a leaf (`composeConditions`). Form editing applies to a leaf or a compound whose children are all leaves. Nested compounds fail `filterSupportsFormEditing`.
- Default new leaf is `{ left: '', op: '$ne', right: '' }`.
- Assistant reply JSON is accepted only when the whole trimmed message is one object, or a JSON string of one object (`extractFilterDslJsonFromAgentMessage`).

### Tools

- Predefined MCP is one entry per domain. Checking a tool creates the entry. Unchecking the last tool removes the entry. Tool ids stay sorted.
- Managed MCP is `custom` or `dynamic` with `mcpServer.id`. A disabled catalog server or native tool cannot be newly checked.
- Dynamic attachment with `tools` omitted or empty means every enabled catalog tool. Selecting the full enabled set stores the server without `tools`. Unchecking the last dynamic tool leaves the attachment (`toggleDynamicMcpTool` returns the previous list).
- `normalizeManagedMcpAttachments` upgrades a custom ref whose catalog type is dynamic, and downgrades a dynamic ref whose catalog type is custom, dropping `tools`.
- Write-access warning (`agentCanWrite` in `agentToolsHelpers.ts`, prefixes `READ_ONLY_TOOL_PREFIXES` in `constants.ts`): the agent can write when a predefined tool name does not start with `get-`, `list-`, `search-`, `check-`, `describe-`, `preview-`, `sample-` or `match-`, when a predefined entry has no tools, or when any `custom` or `dynamic` server is attached. Then the tools tab shows a non-blocking warn message under the `available_tools` heading. It is derived from `mcpServers` on every render and never blocks save or enable. ai-agentic uses the same rule (`utils/tool_output_security_prompt.agent_can_write`) to add its platform security rule to the agent prompt; keep both prefix lists equal.
- Native file tools and id `file_generator` are replaced in the picker by one built-in file tool id `file_generator`.
- Slack or Teams trigger is valid only with exactly one native tool of that type. Each selected Slack or Teams tool must have allowed operations (`areSlackAgentToolsValid`, `areTeamsAgentToolsValid`, and the per-tool helpers in `slackRoutingHelpers` / `teamsRoutingHelpers`, not opened). The tools form refuses to uncheck the last allowed operation.

### Collaboration

- A row is saved only when both agent id and description are non-blank. Description is trimmed.
- A selected agent without a prompt, or a prompt without an agent, blocks save. A fully empty row is allowed.
- Options exclude the current agent and agents already used on other rows. The row being edited stays selectable. The form keeps a trailing empty row once the last row has an agent.

### Versions diff

- Compared fields: name, description, icon, tags, enabled, requiredScopes, templatePrompt, userPrompt, llmConfig, triggers, mcpServers, nativeTools, agentCollaborations, maxRecursionLimit, enableMemory, outputFormat. Equal fields are omitted. Object key order does not count as a change. `null` displays as `null`; a missing field displays as empty. Unchanged context is 3 lines; a run is collapsed only when at least 2 lines would be hidden.
- Rollback defaults when the snapshot omits them: collaborations `[]`, recursion `20`, memory `false`, enabled `false`, tags `[]`, scopes `[]`. New agents default memory and enabled to true. That difference is in `buildRollbackAgent` versus `createEmptyAgent`.

### Fixed template agent ids

Copied from the matching template, then enabled: `agentic-commerce-events-filters-creator-assistant`, `json-schema-assistant`, `log-analysis-assistant`, `mcp-tool-from-function-assistant`, `emporix-chat-recommended-prompts-assistant`. Missing template throws that helper’s not-found key.

## Tests

Titles only. Assertion bodies were not opened.

| File | Pins |
|---|---|
| `src/services/agentService.test.ts` | Stream accumulates tokens; empty stream without an artifact throws; image-only reply is accepted; session header and `done.sessionId`; thinking clears on the next token; abort signal; stream `error` throws. Sync chat reads object or array `message`, keeps returned session, throws when message is empty. |
| `src/utils/agentTemplateBundles.test.ts` | Helper order for complaint and anti-fraud; primary vs helper; helpers hidden from the catalog. |
| `src/utils/agentTriggerValidationHelpers.test.ts` | Slack/Teams trigger requires exactly one matching tool; count ignored without that trigger. |
| `src/utils/agentCollaborationHelpers.test.ts` | Complete rows only; self/used agents excluded; trailing empty row; prompt required when an agent is selected. |
| `src/utils/agentFilterDslHelpers.test.ts` | Operator mapping; empty `in` rejected; events, scopes, and filter extracted separately; empty scopes omitted; compound `$and`; message must be a single JSON object. |
| `src/utils/agentToolsHelpers.test.ts` | Domain and native toggles; dynamic subset vs omit-tools; custom/dynamic normalize; file tool collapsed to one choice; read-only prefixes pinned and the `agentCanWrite` case table (same case names and inputs as ai-agentic `CAN_WRITE_CASES`, plus a TS-only case for a predefined server without a tools list). |
| `src/components/agent/agent-config/ToolsSection.test.tsx` | Write-access warning shown for a predefined write tool, a dynamic server and a custom server; absent for read-only and empty agents; DE copy exists. |
| `src/utils/listOrdering.test.ts` | Enabled first, then alphabetical in the content language; tools, MCP, OAuth (client id, else id) the same; tokens alphabetical by name, else id. |
| `src/utils/listViewHelpers.test.ts` | Quick search over localized values, arrays and plain strings; missing fields; enabled-first comparator; actions column width with and without the enable switch; the room left for missing actions. |
| `src/utils/listQuery.helpers.test.ts` | Parse/write round trip of `view`, `q`, `f.*`, `sort`, `rows`, `page`; defaults omitted; unknown sort, filter value and rows fall back; search, filter, sort and rows reset the page; unrelated params kept. |
| `src/utils/listPaging.test.ts`, `src/services/listServicesPaging.test.ts` | Every list call sends `pageSize=500`, `pageNumber`, `sort=id:ASC`; 75 entries in one request; a full page fetches the next; duplicates dropped; a page adding nothing stops. |
| `src/utils/aiListConfigs.test.ts` | Table rows, filters and sort fields per entity. |
| `src/utils/enableToggle.test.ts`, `src/utils/manageAccess.test.ts` | Detail switch saved / needs force / failed; `canManage` false while loading or failed. |
| `src/components/shared/BaseCard.test.tsx`, `compactCards.test.tsx`, `ListSection.test.tsx`, `DetailReadOnly.test.tsx`, `src/components/agent/AgentCards.test.tsx` | Enabled highlight and en/de status label; compact card on every list and the two-line clamp; search, no results, table (the search hidden and its term ignored, no no-results state), filters, paging, read-only row actions, the enable switch first in the row actions with a spacer on rows with fewer actions; read-only form and switch; template Add agent disabled read-only. `ListStatus.test.tsx` and `StatusSwitch.test.tsx`: the status dot and label, the switch without a label. |
| `src/components/agent/AgentsView.test.tsx`, `AgentFilters.test.tsx`, `agent-config/RoutableAgentsSection.test.tsx` | Card view with the panel (URL panel keys narrow both sections, Predefined Agents hidden) and the quick search on both sections; table view without the panel or the quick search, both sections as tables, panel keys and `q` ignored, `tpl.` keys only for templates, no status column in the templates table, Add Agent with its label, the templates actions width (status + actions of My Agents); the status dot with its label and the enable switch first in the row actions, read-only without the scope; panel group order; a routed agent keeps the list keys. |
| `src/utils/agentVersionHelpers.test.ts` | Live row first; rollback keeps live version number and returns null without model config; author fallback; key order ignored; null vs missing; collapse context. |

## Not yet scanned

`src/components/agent/agent-config/` except `TriggersSection.tsx` and `ToolsSection.tsx` (Filter DSL editor, model, basic info, save-note, JSON schema dialog). `src/components/agent/agent-versions/AgentVersionDiffDialog.tsx`, `AgentVersionDiffField.tsx`. Cards, add-agent steps, `ImportAgentDialog` result rendering past the JSON check, `McpServersSelector`, `NativeToolsSelector`, collaboration manager/form/list. `src/utils/slackRoutingHelpers.ts`, `src/utils/teamsRoutingHelpers.ts`, `src/utils/validateJsonSchema.ts`, `src/utils/llmAdditionalParamsHelpers.ts`. Test assertion bodies. Styles.
