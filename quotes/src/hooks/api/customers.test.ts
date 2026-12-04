/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { FilterMatchMode } from '@emporix/component-library'
import { useCustomerApi } from './customers'
import { stubApiClient, type StubbedRequest } from '../../test/apiClientStub'

const dashboard = vi.hoisted(() => ({ tenant: 'mytenant' as string | null }))
const permissions = vi.hoisted(() => ({ canViewCustomers: true }))
vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))
vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: () => permissions.canViewCustomers,
  }),
}))

const customers = [
  { id: 'C1', firstName: 'Elle', siteCode: 'main' },
  { id: 'C2', firstName: 'Tom' },
]

const syncSiteCustomers = () =>
  renderHook(() => useCustomerApi()).result.current.syncSiteCustomers

describe('useCustomerApi.syncSiteCustomers', () => {
  let requests: StubbedRequest[]

  beforeEach(() => {
    dashboard.tenant = 'mytenant'
    permissions.canViewCustomers = true
    requests = stubApiClient(() => ({
      data: customers,
      headers: { 'hybris-count': '12' },
    }))
  })

  it('lists the customers owned by the site or with no owning site', async () => {
    const result = await syncSiteCustomers()(
      { currentPage: 2, rows: 10, sortField: 'lastName', sortOrder: 1 },
      'main'
    )

    expect(requests[0]).toMatchObject({
      method: 'GET',
      url: '/customer/mytenant/customers',
    })
    expect(requests[0].params).toMatchObject({
      pageNumber: 2,
      pageSize: 10,
      sort: 'lastName:ASC',
      q: 'type:("CUSTOMER" OR missing) siteCode:("main" OR missing)',
      expand: 'mixin:*',
    })
    expect(requests[0].headers['X-Version']).toBe('v2')
    expect(result).toEqual({ values: customers, totalRecords: 12 })
  })

  it('keeps the column filters next to the site clause', async () => {
    await syncSiteCustomers()(
      {
        currentPage: 1,
        rows: 10,
        filters: {
          firstName: { value: 'El', matchMode: FilterMatchMode.CONTAINS },
        },
      },
      'main'
    )

    const q = String(requests[0].params.q)
    expect(q).toContain('siteCode:("main" OR missing)')
    expect(q).toContain('type:("CUSTOMER" OR missing)')
    expect(q).toMatch(/firstName:~\(/)
  })

  it('sends nothing without Customers Viewer', async () => {
    permissions.canViewCustomers = false

    await expect(syncSiteCustomers()({}, 'main')).rejects.toBe('no permissions')
    expect(requests).toHaveLength(0)
  })

  it('sends nothing without a tenant', async () => {
    dashboard.tenant = null

    await expect(syncSiteCustomers()({}, 'main')).rejects.toBe('no tenant')
    expect(requests).toHaveLength(0)
  })
})
