import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import '../../translations/i18n'
import AgentFilters from './AgentFilters'
import {
  NO_AGENT_LIST_FILTERS,
  type AgentListFilters,
} from '../../utils/agentListFilters'

const render = (
  filters: Partial<AgentListFilters> = {},
  tags: string[] = ['chat', 'risk']
) =>
  renderToStaticMarkup(
    <AgentFilters
      filters={{ ...NO_AGENT_LIST_FILTERS, ...filters }}
      onChange={() => undefined}
      tags={tags}
      shownCount={3}
      totalCount={10}
    />
  )

/** Each group's options as `label` or `label ✓` when checked, in order. */
const groups = (markup: string) =>
  Object.fromEntries(
    [
      ...markup.matchAll(
        /<section[^>]*data-testid="agents-filters-([a-z]+)"[^>]*>.*?<span>([^<]*)<\/span>(.*?)<\/section>/g
      ),
    ].map(([, id, title, body]) => [
      id,
      {
        title,
        options: [...body.matchAll(/<li>(.*?)<\/li>/g)].map(([, item]) => {
          const label = /<label[^>]*>([^<]*)<\/label>/.exec(item)?.[1] ?? ''
          return item.includes('checked=""') ? `${label} ✓` : label
        }),
        bulkActions: body.includes('Select all'),
      },
    ])
  )

describe('AgentFilters', () => {
  it('shows the status, template and tag groups in that order, with Predefined agents checked by default', () => {
    const result = groups(render())
    expect(Object.keys(result)).toEqual(['status', 'template', 'tags'])
    expect(result).toEqual({
      status: {
        title: 'Status',
        options: ['Active', 'Inactive'],
        bulkActions: true,
      },
      tags: { title: 'Tags', options: ['chat', 'risk'], bulkActions: true },
      template: {
        title: 'Template',
        options: ['Predefined Agents ✓'],
        bulkActions: false,
      },
    })
  })

  it('counts the shown agents and offers Reset filter only while a filter is set', () => {
    const idle = render()
    expect(idle).toContain('3 / 10 agents')
    expect(idle).not.toContain('agents-filters-reset')

    expect(render({ statuses: ['inactive'] })).toContain('Reset filter')
    expect(render({ showTemplates: false })).toContain('Reset filter')
  })

  it('checks the selected options and unchecks Predefined agents when templates are hidden', () => {
    const result = groups(
      render({ statuses: ['inactive'], tags: ['RISK'], showTemplates: false })
    )
    expect(result.status.options).toEqual(['Active', 'Inactive ✓'])
    expect(result.tags.options).toEqual(['chat', 'risk ✓'])
    expect(result.template.options).toEqual(['Predefined Agents'])
  })

  it('keeps a selected tag that no agent has, so it can be unchecked', () => {
    expect(groups(render({ tags: ['legacy'] })).tags.options).toEqual([
      'chat',
      'risk',
      'legacy ✓',
    ])
  })

  it('leaves out the tag group when no agent has tags', () => {
    expect(Object.keys(groups(render({}, [])))).toEqual(['status', 'template'])
  })

  it('names the option list each group header controls', () => {
    const markup = render()
    const controlled = [...markup.matchAll(/aria-controls="([^"]+)"/g)].map(
      ([, id]) => id
    )
    expect(controlled).toHaveLength(3)
    controlled.forEach((id) => expect(markup).toContain(`id="${id}"`))
  })

  it('gives every checkbox a label it belongs to', () => {
    const markup = render({}, ['Customer Service'])
    const inputs = [...markup.matchAll(/<input type="checkbox" id="([^"]+)"/g)]
    const labels = [...markup.matchAll(/<label for="([^"]+)"/g)]
    expect(inputs.map(([, id]) => id)).toEqual(labels.map(([, id]) => id))
    expect(inputs.every(([, id]) => !/\s/.test(id))).toBe(true)
  })
})
