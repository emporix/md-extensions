import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '../test-utils/hookHarness'
import { useListQuery } from './useListQuery'
import {
  AGENTS_LIST_CONFIG,
  TEMPLATES_LIST_CONFIG,
} from '../utils/aiListConfigs'

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  const { hooks } = await import('../test-utils/hookHarness')
  return {
    ...actual,
    ...hooks,
    default: { ...actual, ...hooks },
  }
})

const router = vi.hoisted(() => ({
  search: '',
  navigate: vi.fn(),
}))

vi.mock('react-router', () => ({
  useLocation: () => ({ pathname: '/agents', search: router.search }),
  useNavigate: () => router.navigate,
}))

describe('useListQuery with two tables on one page', () => {
  beforeEach(() => {
    router.navigate.mockClear()
  })

  it('does not rewrite the URL when a table reports a state it already has', () => {
    router.search = '?view=table&f.status=inactive&sort=name%3ADESC&rows=25'
    const { result } = renderHook(() => useListQuery(TEMPLATES_LIST_CONFIG), {})

    result.current.updateQuery({ page: 1 })

    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('writes a real change and keeps the other table keys', () => {
    router.search = '?view=table&f.status=inactive'
    const { result } = renderHook(() => useListQuery(TEMPLATES_LIST_CONFIG), {})

    result.current.updateQuery({ page: 2 })

    expect(router.navigate).toHaveBeenCalledWith(
      {
        pathname: '/agents',
        search: '?f.status=inactive&view=table&tpl.page=2',
      },
      { replace: true }
    )
  })

  it('reads each table from its own keys', () => {
    router.search = '?view=table&rows=25&tpl.rows=50'

    expect(
      renderHook(() => useListQuery(AGENTS_LIST_CONFIG), {}).result.current
        .query.rows
    ).toBe(25)
    expect(
      renderHook(() => useListQuery(TEMPLATES_LIST_CONFIG), {}).result.current
        .query.rows
    ).toBe(50)
  })
})
