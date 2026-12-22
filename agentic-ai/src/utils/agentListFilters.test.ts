import { describe, expect, it } from 'vitest'
import { AGENTS_LIST_CONFIG } from './aiListConfigs'
import {
  NO_AGENT_LIST_FILTERS,
  clearAgentSearchAndFilters,
  collectAgentTags,
  hasActiveAgentListFilters,
  matchesAgentListFilters,
  parseAgentListFilters,
  toggleFilterValue,
  writeAgentListFilters,
  type AgentListFilters,
} from './agentListFilters'

const filters = (patch: Partial<AgentListFilters>): AgentListFilters => ({
  ...NO_AGENT_LIST_FILTERS,
  ...patch,
})

const support = { enabled: true, tags: ['Support', 'chat'] }
const fraud = { enabled: false, tags: ['risk'] }
const untagged = { enabled: true }

describe('agent list filters in the URL', () => {
  it('reads tags, statuses and the template switch', () => {
    expect(
      parseAgentListFilters(
        '?view=table&p.tag=chat&p.tag=Risk&p.tag=CHAT&p.status=inactive&p.status=bogus&p.templates=hidden'
      )
    ).toEqual({
      tags: ['chat', 'Risk'],
      statuses: ['inactive'],
      showTemplates: false,
    })
  })

  it('shows everything, templates included, without panel keys', () => {
    expect(parseAgentListFilters('?q=bot')).toEqual(NO_AGENT_LIST_FILTERS)
    expect(hasActiveAgentListFilters(NO_AGENT_LIST_FILTERS)).toBe(false)
  })

  it('writes the panel, keeps other keys and goes back to the first page', () => {
    expect(
      writeAgentListFilters(
        '?view=table&p.tag=old&page=3&q=bot',
        filters({
          tags: ['chat', 'audit'],
          statuses: ['inactive', 'active'],
          showTemplates: false,
        })
      )
    ).toBe(
      '?view=table&q=bot&p.tag=chat&p.tag=audit&p.status=active&p.status=inactive&p.templates=hidden'
    )
  })

  it('leaves the defaults out of the URL', () => {
    expect(writeAgentListFilters('?p.tag=chat', NO_AGENT_LIST_FILTERS)).toBe('')
  })

  it('clears the quick search and the panel together, keeping the view', () => {
    expect(
      clearAgentSearchAndFilters(
        '?view=table&q=bot&p.tag=chat&p.status=active&p.templates=hidden&f.name=x',
        AGENTS_LIST_CONFIG
      )
    ).toBe('?view=table&f.name=x')
  })

  it('round-trips', () => {
    const value = filters({ tags: ['chat'], statuses: ['active'] })
    expect(parseAgentListFilters(writeAgentListFilters('', value))).toEqual(
      value
    )
  })
})

describe('matchesAgentListFilters', () => {
  it('lets everything through without a selection', () => {
    expect(
      [support, fraud, untagged].every((agent) =>
        matchesAgentListFilters(agent, NO_AGENT_LIST_FILTERS)
      )
    ).toBe(true)
  })

  it('matches any selected tag, case-insensitive', () => {
    const value = filters({ tags: ['support', 'risk'] })
    expect(matchesAgentListFilters(support, value)).toBe(true)
    expect(matchesAgentListFilters(fraud, value)).toBe(true)
    expect(matchesAgentListFilters(untagged, value)).toBe(false)
  })

  it('matches any selected status', () => {
    expect(
      matchesAgentListFilters(fraud, filters({ statuses: ['inactive'] }))
    ).toBe(true)
    expect(
      matchesAgentListFilters(support, filters({ statuses: ['inactive'] }))
    ).toBe(false)
    expect(
      matchesAgentListFilters(
        support,
        filters({ statuses: ['active', 'inactive'] })
      )
    ).toBe(true)
  })

  it('needs every group with a selection to match', () => {
    const value = filters({ tags: ['risk'], statuses: ['active'] })
    expect(matchesAgentListFilters(fraud, value)).toBe(false)
    expect(
      matchesAgentListFilters({ enabled: true, tags: ['risk'] }, value)
    ).toBe(true)
  })

  it('counts a hidden template section as an active filter', () => {
    expect(hasActiveAgentListFilters(filters({ showTemplates: false }))).toBe(
      true
    )
  })
})

describe('toggleFilterValue', () => {
  it('adds a checked value once and removes an unchecked one, case-insensitive', () => {
    expect(toggleFilterValue(['chat'], 'risk', true)).toEqual(['chat', 'risk'])
    expect(toggleFilterValue(['Chat'], 'chat', true)).toEqual(['chat'])
    expect(toggleFilterValue(['Chat', 'risk'], 'chat', false)).toEqual(['risk'])
  })
})

describe('collectAgentTags', () => {
  it('lists every tag once, A→Z', () => {
    expect(
      collectAgentTags([
        support,
        fraud,
        untagged,
        { tags: ['Chat', ' ', 'audit'] },
      ])
    ).toEqual(['audit', 'chat', 'risk', 'Support'])
  })
})
