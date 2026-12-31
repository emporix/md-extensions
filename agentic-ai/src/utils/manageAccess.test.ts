import { describe, expect, it } from 'vitest'
import { canManageAi } from './manageAccess'

const manage = { id: 'ai.agent_manage' }
const read = { id: 'ai.agent_read' }

describe('canManageAi', () => {
  it('allows editing with ai.agent_manage once the scopes are loaded', () => {
    expect(
      canManageAi({ scopes: [read, manage], loading: false, failed: false })
    ).toBe(true)
  })

  it('is read-only with ai.agent_read only', () => {
    expect(canManageAi({ scopes: [read], loading: false, failed: false })).toBe(
      false
    )
  })

  it('is read-only while the scopes are loading', () => {
    expect(
      canManageAi({ scopes: [manage], loading: true, failed: false })
    ).toBe(false)
  })

  it('is read-only when the scopes could not be loaded', () => {
    expect(
      canManageAi({ scopes: [manage], loading: false, failed: true })
    ).toBe(false)
  })

  it('is read-only without any scope', () => {
    expect(canManageAi({ scopes: [], loading: false, failed: false })).toBe(
      false
    )
  })
})
