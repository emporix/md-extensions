/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createCustomerAddressCall,
  createCustomerCall,
  deleteCustomerAddressCall,
  deleteCustomerCall,
  generateCustomerTokenCall,
  getCustomerCall,
  listCustomersCall,
  patchCustomerAddressCall,
  patchCustomerCall,
} from '@emporix/api-calls/next'
import { useCustomerApi } from './customers'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

const permissions = vi.hoisted(() => ({ granted: true }))

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({ hasPermission: () => permissions.granted }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createCustomerAddressCall: vi.fn(),
  createCustomerCall: vi.fn(),
  deleteCustomerAddressCall: vi.fn(),
  deleteCustomerCall: vi.fn(),
  generateCustomerTokenCall: vi.fn(),
  getCustomerCall: vi.fn(),
  listCustomersCall: vi.fn(),
  patchCustomerAddressCall: vi.fn(),
  patchCustomerCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCustomerApi()).result.current
}

/** The batch the reference selector sends to resolve several ids at once. */
const idBatch = (ids: string[]) => ({
  currentPage: 1,
  rows: Math.min(ids.length, 100),
  filters: { id: { value: ids, matchMode: 'equals' } },
})

const search = (field: string, value: string) => ({
  currentPage: 1,
  rows: 10,
  filters: { [field]: { value, matchMode: 'contains' } },
})

describe('useCustomerApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('searches customers with each filter as a substring, then the customer type', async () => {
    permissions.granted = true
    vi.mocked(listCustomersCall).mockResolvedValue({
      values: [{ id: 'c1' }] as never,
      totalRecords: 5,
    })

    await expect(
      renderApi('tenant-a').syncCustomers(search('firstName', 'Jo'))
    ).resolves.toEqual({ values: [{ id: 'c1' }], totalRecords: 5 })
    expect(listCustomersCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 10,
        q: 'firstName:~(Jo) type:("CUSTOMER" OR missing)',
        expand: 'mixin:*',
      },
      { tenant: 'tenant-a' }
    )
  })

  it('resolves an id batch with an in-list of the ids', async () => {
    permissions.granted = true
    const customers = [{ id: 'c1' }, { id: 'c-2' }] as never[]
    vi.mocked(listCustomersCall)
      .mockResolvedValueOnce({ values: customers, totalRecords: 2 })
      .mockResolvedValueOnce({ values: [], totalRecords: 2 })

    await expect(
      renderApi('tenant-a').getAllCustomers(idBatch(['c1', '', 'c-2']))
    ).resolves.toEqual(customers)
    expect(listCustomersCall).toHaveBeenNthCalledWith(
      1,
      {
        pageNumber: 1,
        pageSize: 3,
        q: 'id:(c1,c-2) type:("CUSTOMER" OR missing)',
        expand: 'mixin:*',
      },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it('sends only the customer type without filters', async () => {
    permissions.granted = true
    vi.mocked(listCustomersCall).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })

    await renderApi('tenant-a').syncCustomers({ currentPage: 1, rows: 10 })

    expect(vi.mocked(listCustomersCall).mock.lastCall?.[0]?.q).toBe(
      'type:("CUSTOMER" OR missing)'
    )
  })

  it('reads a customer with addresses and mixins', async () => {
    vi.mocked(getCustomerCall).mockResolvedValue({ id: 'c1' } as never)

    await renderApi('tenant-a').syncCustomer('c1')

    expect(getCustomerCall).toHaveBeenCalledWith(
      'c1',
      { expand: 'addresses,mixin:*' },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without the customers viewer permission and sends no request', async () => {
    permissions.granted = false

    await expect(
      renderApi('tenant-a').syncCustomers({ currentPage: 1, rows: 10 })
    ).rejects.toBe('no permissions')
    expect(listCustomersCall).not.toHaveBeenCalled()
  })
})

describe('useCustomerApi writes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const options = { tenant: 'tenant-a' }
  const customer = { id: 'c1', firstName: 'Jo', type: 'CONTACT' } as never

  it('creates a contact without the password reset e-mail', async () => {
    vi.mocked(createCustomerCall).mockResolvedValue({ id: 'c1' })

    await expect(
      renderApi('tenant-a').createCustomer(customer)
    ).resolves.toEqual({ id: 'c1' })
    expect(createCustomerCall).toHaveBeenCalledWith(
      customer,
      { sendPasswordResetNotifications: false },
      options
    )
  })

  it('creates other customers with the password reset e-mail', async () => {
    vi.mocked(createCustomerCall).mockResolvedValue({ id: 'c2' })
    const buyer = { firstName: 'Ann', type: 'CUSTOMER' } as never

    await renderApi('tenant-a').createCustomer(buyer)

    expect(vi.mocked(createCustomerCall).mock.lastCall?.[1]).toEqual({
      sendPasswordResetNotifications: true,
    })
  })

  it('patches and deletes a customer by its id', async () => {
    const api = renderApi('tenant-a')

    await api.editCustomer(customer)
    await api.patchCustomer({ id: 'c1', active: false } as never)
    await api.deleteCustomer('c1')

    expect(patchCustomerCall).toHaveBeenNthCalledWith(
      1,
      'c1',
      customer,
      options
    )
    expect(patchCustomerCall).toHaveBeenNthCalledWith(
      2,
      'c1',
      { id: 'c1', active: false },
      options
    )
    expect(deleteCustomerCall).toHaveBeenCalledWith('c1', options)
  })

  it("creates and patches a customer's address", async () => {
    vi.mocked(createCustomerAddressCall).mockResolvedValue({ id: 'a1' })
    const address = { id: 'a1', street: 'Main' } as never
    const api = renderApi('tenant-a')

    await api.createCustomerAddress('c1', address)
    await api.editCustomerAddress('c1', address)

    expect(createCustomerAddressCall).toHaveBeenCalledWith(
      'c1',
      address,
      options
    )
    expect(patchCustomerAddressCall).toHaveBeenCalledWith(
      'c1',
      'a1',
      address,
      options
    )
  })

  it('rejects an address edit without the address id', async () => {
    await expect(
      renderApi('tenant-a').editCustomerAddress('c1', { street: 'x' } as never)
    ).rejects.toBe('no address id')
    expect(patchCustomerAddressCall).not.toHaveBeenCalled()
  })
})

describe('useCustomerApi address and login calls', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const options = { tenant: 'tenant-a' }

  it('patches the given fields of an address, and deletes an address', async () => {
    const fields = { id: 'a1', mixins: { notes: { text: 'x' } } } as never
    const api = renderApi('tenant-a')

    await api.partiallyEditCustomerAddress('c1', fields)
    await api.deleteCustomerAddress('c1', 'a1')

    expect(patchCustomerAddressCall).toHaveBeenCalledWith(
      'c1',
      'a1',
      fields,
      options
    )
    expect(deleteCustomerAddressCall).toHaveBeenCalledWith('c1', 'a1', options)
  })

  it('rejects a partial address edit without the address id', async () => {
    await expect(
      renderApi('tenant-a').partiallyEditCustomerAddress('c1', {
        mixins: {},
      } as never)
    ).rejects.toBe('no address id')
    expect(patchCustomerAddressCall).not.toHaveBeenCalled()
  })

  it('asks for a storefront login for the customer', async () => {
    const login = { accessToken: 'token', saasToken: 'saas' } as never
    vi.mocked(generateCustomerTokenCall).mockResolvedValue(login)

    await expect(
      renderApi('tenant-a').getAssistedBuyingLogin('c1')
    ).resolves.toBe(login)
    expect(generateCustomerTokenCall).toHaveBeenCalledWith('c1', options)
  })

  it('rejects without a tenant and sends no request', async () => {
    const api = renderApi('')

    await expect(api.deleteCustomerAddress('c1', 'a1')).rejects.toBe('no data')
    await expect(api.getAssistedBuyingLogin('c1')).rejects.toBe('no data')
    expect(deleteCustomerAddressCall).not.toHaveBeenCalled()
    expect(generateCustomerTokenCall).not.toHaveBeenCalled()
  })
})
