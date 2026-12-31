import { describe, expect, it } from 'vitest'
import {
  buildChatInvokePatchOperations,
  getChatInvokeGates,
  isCustomerOnlyRequiredScopes,
  isMissingApiTrigger,
  canEditAgentInChat,
  canSeeAgentInChat,
  canAddChatTag,
  hasChatTag,
  routableAgents,
  withChatTag,
  initialAgentIdFromQuery,
  hasAgentManageScope,
  AI_ASSISTANT_AGENT_ID,
  defaultAgentId,
  nextAgentId,
  nextAgentIdFromQuery,
  isTranscriptNearBottom,
  nextChatCardHeight,
  nextSessionId,
  shouldRestoreComposerDraft,
  nextThinkingText,
  chatErrorLogsPath,
  chatEditAgentHash,
  chatTestHash,
  nextToolActivityText,
  shouldShowAssistantActivity,
  shouldShowRecommendationEmpty,
  withApiEndpointTrigger,
  withEmployeeRequiredScope,
} from './agentChatHelpers'

describe('shouldRestoreComposerDraft', () => {
  it('puts the prompt back when upload fails or the user stops', () => {
    expect(shouldRestoreComposerDraft('error')).toBe(true)
    expect(shouldRestoreComposerDraft('aborted')).toBe(true)
  })

  it('leaves the composer empty after a finished send', () => {
    expect(shouldRestoreComposerDraft('ok')).toBe(false)
    expect(shouldRestoreComposerDraft('ignored')).toBe(false)
  })
})

describe('nextSessionId', () => {
  it('keeps the stored session across sends', () => {
    expect(nextSessionId(false, 'sess-1')).toBe('sess-1')
  })

  it('omits a session when none is stored', () => {
    expect(nextSessionId(false, null)).toBeNull()
  })

  it('clears the session when the conversation resets', () => {
    expect(nextSessionId(true, 'sess-1')).toBeNull()
  })
})

describe('nextChatCardHeight', () => {
  it('grows the card with the drag and stays inside the limits', () => {
    expect(nextChatCardHeight(640, 120, 480, 900)).toBe(760)
    expect(nextChatCardHeight(640, -400, 480, 900)).toBe(480)
    expect(nextChatCardHeight(640, 800, 480, 900)).toBe(900)
  })
})

describe('isTranscriptNearBottom', () => {
  it('follows while the reader is at the bottom', () => {
    expect(isTranscriptNearBottom(520, 1000, 400)).toBe(true)
  })

  it('stops following once the reader scrolls up', () => {
    expect(isTranscriptNearBottom(100, 1000, 400)).toBe(false)
  })
})

describe('nextThinkingText', () => {
  it('appends each thinking chunk and clears on the next token', () => {
    const first = nextThinkingText(null, 'I will ')
    const second = nextThinkingText(first, 'look up quotes.')

    expect(second).toBe('I will look up quotes.')
    expect(nextThinkingText(second, null)).toBeNull()
  })
})

describe('chatErrorLogsPath', () => {
  it('opens the session log when the chat already has one', () => {
    expect(chatErrorLogsPath('sess 1', 'agent-1')).toBe(
      '/logs/sessions/sess%201'
    )
  })

  it('opens that agent request log when the session is still unknown', () => {
    expect(chatErrorLogsPath(null, 'agent 1')).toBe(
      '/logs/requests?agentId=agent%201'
    )
    expect(chatErrorLogsPath(null, null)).toBe('/logs/requests')
  })
})

describe('chat links keep the agents list state', () => {
  const detailSearch =
    '?view=table&f.status=inactive&p.tag=chat&p.status=inactive&tpl.sort=name%3ADESC&tab=general'
  const listKeys =
    'view=table&f.status=inactive&p.tag=chat&p.status=inactive&tpl.sort=name%3ADESC'

  it('Test opens the chat for the agent with the list keys and nothing else', () => {
    expect(chatTestHash('agent 1', detailSearch)).toBe(
      `#/assistants?agent=agent%201&${listKeys}`
    )
  })

  it('Test opens the chat for the agent alone when the detail page has no list keys', () => {
    expect(chatTestHash('agent-1', '')).toBe('#/assistants?agent=agent-1')
    expect(chatTestHash('agent-1', '?tab=general')).toBe(
      '#/assistants?agent=agent-1'
    )
  })

  it('edit agent opens the detail page with the list keys the chat carries', () => {
    expect(chatEditAgentHash('agent 2', `agent=agent-1&${listKeys}`)).toBe(
      `#/agents/agent%202/edit?${listKeys}`
    )
    expect(chatEditAgentHash('agent-1', 'agent=agent-1')).toBe(
      '#/agents/agent-1/edit'
    )
  })

  it('a Test, then edit agent round trip ends with the list keys it started with', () => {
    const chatHash = chatTestHash('agent-1', detailSearch)
    const chatSearch = chatHash.slice(chatHash.indexOf('?'))
    expect(chatEditAgentHash('agent-1', chatSearch)).toBe(
      `#/agents/agent-1/edit?${listKeys}`
    )
  })
})

describe('nextToolActivityText', () => {
  it('clears the tool line when the stream ends the tool', () => {
    expect(nextToolActivityText(null)).toBeNull()
    expect(nextToolActivityText('   ')).toBeNull()
  })

  it('keeps a named tool', () => {
    expect(nextToolActivityText('search_orders')).toBe('search_orders')
  })
})

describe('shouldShowAssistantActivity', () => {
  it('keeps the activity line after the assistant already has text', () => {
    expect(shouldShowAssistantActivity(true, true, true, true, false)).toBe(
      true
    )
  })

  it('hides the activity line once text is showing and the tool has ended', () => {
    expect(shouldShowAssistantActivity(true, true, true, false, false)).toBe(
      false
    )
  })

  it('shows a status while the assistant bubble is still empty', () => {
    expect(shouldShowAssistantActivity(true, true, false, false, false)).toBe(
      true
    )
  })

  it('hides thinking while an image placeholder is visible', () => {
    expect(shouldShowAssistantActivity(true, true, false, true, true)).toBe(
      false
    )
  })
})

describe('shouldShowRecommendationEmpty', () => {
  it('waits until an agent is selected', () => {
    expect(shouldShowRecommendationEmpty(true, false, false, 0)).toBe(false)
    expect(shouldShowRecommendationEmpty(true, true, false, 0)).toBe(true)
  })
})

describe('canSeeAgentInChat', () => {
  it('shows every agent to a caller who can manage agents', () => {
    expect(hasAgentManageScope(['ai.agent_read', 'ai.agent_manage'])).toBe(true)
    expect(canSeeAgentInChat(['internal'], true)).toBe(true)
    expect(canSeeAgentInChat(undefined, true)).toBe(true)
  })

  it('shows only chat-tagged agents without agent manage', () => {
    expect(hasAgentManageScope(['ai.agent_read'])).toBe(false)
    expect(canSeeAgentInChat(['chat'], false)).toBe(true)
    expect(canSeeAgentInChat([' Chat '], false)).toBe(true)
    expect(canSeeAgentInChat(['internal'], false)).toBe(false)
    expect(canSeeAgentInChat(undefined, false)).toBe(false)
  })
})

describe('canEditAgentInChat', () => {
  it('allows edit only when an agent is selected and the caller can manage agents', () => {
    expect(canEditAgentInChat('quote-agent', true)).toBe(true)
  })

  it('blocks edit without agent manage or without a selection', () => {
    expect(canEditAgentInChat('quote-agent', false)).toBe(false)
    expect(canEditAgentInChat(null, true)).toBe(false)
    expect(canEditAgentInChat('', true)).toBe(false)
  })
})

describe('nextAgentId', () => {
  it('keeps the current agent while it stays enabled', () => {
    expect(nextAgentId('a', ['a', 'b'], true)).toBe('a')
  })

  it('does not retarget a conversation when the selected agent drops out', () => {
    expect(nextAgentId('a', ['b'], true)).toBe('a')
  })

  it('picks the first enabled agent when the transcript has no user message', () => {
    expect(nextAgentId(null, ['b'], false)).toBe('b')
    expect(nextAgentId('a', ['b'], false)).toBe('b')
  })
})

describe('defaultAgentId', () => {
  it('prefers the AI Assistant when it is among the enabled agents', () => {
    expect(defaultAgentId(['a', AI_ASSISTANT_AGENT_ID, 'b'])).toBe(
      AI_ASSISTANT_AGENT_ID
    )
  })

  it('falls back to the first enabled agent without the AI Assistant', () => {
    expect(defaultAgentId(['a', 'b'])).toBe('a')
    expect(defaultAgentId([])).toBeNull()
  })

  it('preselects the AI Assistant on a fresh chat but keeps a manual choice', () => {
    expect(nextAgentId(null, ['a', AI_ASSISTANT_AGENT_ID], false)).toBe(
      AI_ASSISTANT_AGENT_ID
    )
    expect(nextAgentId('a', ['a', AI_ASSISTANT_AGENT_ID], false)).toBe('a')
  })

  it('lets an explicit agent query win over the AI Assistant', () => {
    expect(
      nextAgentIdFromQuery(null, 'a', ['a', AI_ASSISTANT_AGENT_ID], false)
    ).toBe('a')
    expect(
      nextAgentIdFromQuery(null, 'gone', ['a', AI_ASSISTANT_AGENT_ID], false)
    ).toBe(AI_ASSISTANT_AGENT_ID)
  })
})

describe('nextAgentIdFromQuery', () => {
  it('provides the requested agent for initial state without waiting for effects', () => {
    expect(initialAgentIdFromQuery(' quote-agent ')).toBe('quote-agent')
    expect(initialAgentIdFromQuery(null)).toBeNull()
    expect(initialAgentIdFromQuery('   ')).toBeNull()
  })

  it('selects the requested agent before the first enabled agent', () => {
    expect(
      nextAgentIdFromQuery(null, 'quote-agent', ['a', 'quote-agent'], false)
    ).toBe('quote-agent')
  })

  it('keeps a later manual selection', () => {
    expect(
      nextAgentIdFromQuery('a', 'quote-agent', ['a', 'quote-agent'], false)
    ).toBe('a')
  })

  it('falls back when the requested agent is not enabled', () => {
    expect(nextAgentIdFromQuery(null, 'disabled-agent', ['a'], false)).toBe('a')
  })
})

describe('isCustomerOnlyRequiredScopes', () => {
  it('returns false when scopes are empty or missing', () => {
    expect(isCustomerOnlyRequiredScopes(undefined)).toBe(false)
    expect(isCustomerOnlyRequiredScopes([])).toBe(false)
  })

  it('returns true only for a single customer scope', () => {
    expect(isCustomerOnlyRequiredScopes(['customer'])).toBe(true)
    expect(isCustomerOnlyRequiredScopes(['CUSTOMER'])).toBe(true)
  })

  it('returns false when employee or other scopes allow MD invoke', () => {
    expect(isCustomerOnlyRequiredScopes(['employee'])).toBe(false)
    expect(isCustomerOnlyRequiredScopes(['anonymous'])).toBe(false)
    expect(isCustomerOnlyRequiredScopes(['integration'])).toBe(false)
    expect(isCustomerOnlyRequiredScopes(['customer', 'employee'])).toBe(false)
  })
})

describe('isMissingApiTrigger', () => {
  it('returns true when triggers are missing or empty', () => {
    expect(isMissingApiTrigger(undefined)).toBe(true)
    expect(isMissingApiTrigger([])).toBe(true)
  })

  it('returns true when endpoint trigger is absent', () => {
    expect(isMissingApiTrigger([{ type: 'slack' }])).toBe(true)
    expect(isMissingApiTrigger([{ type: 'commerce_events' }])).toBe(true)
  })

  it('returns false when endpoint trigger exists', () => {
    expect(isMissingApiTrigger([{ type: 'endpoint' }])).toBe(false)
    expect(isMissingApiTrigger([{ type: 'ENDPOINT' }])).toBe(false)
  })
})

describe('getChatInvokeGates', () => {
  it('orders employee scope before api trigger', () => {
    expect(
      getChatInvokeGates({
        requiredScopes: ['customer'],
        triggers: [{ type: 'slack' }],
      })
    ).toEqual(['employee_scope', 'api_trigger'])
  })
})

describe('withEmployeeRequiredScope', () => {
  it('appends employee without duplicating', () => {
    expect(withEmployeeRequiredScope(['customer'])).toEqual([
      'customer',
      'employee',
    ])
    expect(withEmployeeRequiredScope(['employee'])).toEqual(['employee'])
  })
})

describe('withApiEndpointTrigger', () => {
  it('preserves existing triggers and adds endpoint', () => {
    const commerce = {
      type: 'commerce_events',
      config: { events: ['OrderCreated'] },
    }
    expect(withApiEndpointTrigger([commerce])).toEqual([
      commerce,
      { type: 'endpoint', config: null },
    ])
  })
})

describe('buildChatInvokePatchOperations', () => {
  it('builds replace patches for accepted gates', () => {
    const agent = {
      requiredScopes: ['customer'],
      triggers: [{ type: 'slack', config: null }],
    }
    expect(
      buildChatInvokePatchOperations(agent, ['employee_scope', 'api_trigger'])
    ).toEqual([
      {
        op: 'REPLACE',
        path: '/requiredScopes',
        value: ['customer', 'employee'],
      },
      {
        op: 'REPLACE',
        path: '/triggers',
        value: [
          { type: 'slack', config: null },
          { type: 'endpoint', config: null },
        ],
      },
    ])
  })
})

describe('hasChatTag', () => {
  it('matches the chat tag trimmed and in any case', () => {
    expect(hasChatTag(['chat'])).toBe(true)
    expect(hasChatTag(['internal', ' CHAT '])).toBe(true)
  })

  it('is false without the chat tag', () => {
    expect(hasChatTag(['chatbot'])).toBe(false)
    expect(hasChatTag([])).toBe(false)
    expect(hasChatTag(undefined)).toBe(false)
  })
})

describe('canAddChatTag', () => {
  const agent = {
    agentId: 'orders',
    tags: ['internal'],
    triggerTypes: ['endpoint'],
  }

  it('is true for an agent with the API trigger and without the chat tag', () => {
    expect(canAddChatTag(agent)).toBe(true)
    expect(
      canAddChatTag({ ...agent, triggerTypes: ['commerce_events', 'ENDPOINT'] })
    ).toBe(true)
  })

  it('is false when the agent already has the chat tag', () => {
    expect(canAddChatTag({ ...agent, tags: [' Chat '] })).toBe(false)
  })

  it('is false without the API trigger', () => {
    expect(canAddChatTag({ ...agent, triggerTypes: ['commerce_events'] })).toBe(
      false
    )
    expect(canAddChatTag({ ...agent, triggerTypes: [] })).toBe(false)
  })

  it('is false for the AI Assistant itself', () => {
    expect(canAddChatTag({ ...agent, agentId: AI_ASSISTANT_AGENT_ID })).toBe(
      false
    )
  })
})

describe('withChatTag', () => {
  it('appends the chat tag and keeps the other tags', () => {
    expect(withChatTag(['internal'])).toEqual(['internal', 'chat'])
    expect(withChatTag([])).toEqual(['chat'])
  })

  it('does not add a second chat tag', () => {
    expect(withChatTag(['Chat'])).toEqual(['Chat'])
  })
})

describe('routableAgents', () => {
  const routable = {
    id: 'orders',
    enabled: true,
    tags: ['chat'],
    triggers: [{ type: 'endpoint' }],
  }

  it('keeps enabled agents with the API trigger and the chat tag, sorted by id', () => {
    const second = { ...routable, id: 'billing' }
    expect(routableAgents([routable, second]).map((agent) => agent.id)).toEqual(
      ['billing', 'orders']
    )
  })

  it('drops disabled agents, agents without the API trigger or the chat tag, and the AI Assistant', () => {
    expect(
      routableAgents([
        { ...routable, id: 'disabled', enabled: false },
        {
          ...routable,
          id: 'no-trigger',
          triggers: [{ type: 'commerce_events' }],
        },
        { ...routable, id: 'no-tag', tags: ['internal'] },
        { ...routable, id: AI_ASSISTANT_AGENT_ID },
      ])
    ).toEqual([])
  })
})
