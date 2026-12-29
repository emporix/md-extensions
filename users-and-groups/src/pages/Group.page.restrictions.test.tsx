/** @vitest-environment jsdom */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { HashRouter, Route, Routes } from 'react-router'
import { useSyncExternalStore } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../translations/i18n'
import { DCP_TEMPLATES } from '../configs/accessControlsTemplates'
import { GroupUserTypes, type Group } from '../models/Groups.model'
import type { CustomInstanceRestriction } from '../models/CustomInstanceRestriction.model'
import GroupPage from './Group.page'

const state = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  return {
    group: undefined as unknown,
    reloaded: undefined as unknown,
    listeners,
    setGroup(group: unknown) {
      state.group = group
      listeners.forEach((listener) => listener())
    },
    canManage: true,
    toggles: [] as string[],
    api: {
      updateGroup: vi.fn(),
      createGroup: vi.fn(),
      getAllGroups: vi.fn(),
      getGroupUsers: vi.fn(),
      getAllUsers: vi.fn(),
      getUser: vi.fn(),
    },
    types: vi.fn(),
    schemas: vi.fn(),
    instances: vi.fn(),
    accessControls: [] as Array<{
      id: string
      scopes: string[]
      restrictionAware?: boolean
    }>,
    templates: [] as Array<{ id: string; accessControls: string[] }>,
    showError: vi.fn(),
  }
})

vi.mock('../context/Group.provider', () => ({
  useGroupData: () => {
    const group = useSyncExternalStore(
      (listener: () => void) => {
        state.listeners.add(listener)
        return () => state.listeners.delete(listener)
      },
      () => state.group
    )
    return {
      group,
      groupType: 'EMPLOYEE',
      isPredefinedGroup: false,
      syncGroup: async () => state.setGroup(state.reloaded ?? state.group),
    }
  },
}))
vi.mock('../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: () => state.canManage,
    tenantAccessControls: state.accessControls,
    accessControlsForOe: [],
    accessControlsForVendor: [],
    accessControlsForEmployee: [],
    accessControlsForCustomer: [],
    templates: state.templates,
    syncUserAccessControls: vi.fn(),
  }),
}))
vi.mock('../context/FeatureTogglesProvider', () => ({
  useFeatureToggles: () => ({
    isToggleValid: (code: string) => state.toggles.includes(code),
  }),
}))
vi.mock('../hooks/api/iam', () => ({ useIamApi: () => state.api }))
vi.mock('../hooks/api/customEntities', () => ({
  useCustomEntitiesApi: () => ({ getAllCustomEntities: state.types }),
}))
vi.mock('../hooks/api/schema', () => ({
  useSchemaApi: () => ({ getSchemasOfType: state.schemas }),
}))
vi.mock('../hooks/api/customInstances', () => ({
  useCustomInstancesApi: () => ({ getExampleInstances: state.instances }),
}))
vi.mock('../context/UIBlcoker', () => ({
  useUIBlocker: () => ({ blockPanel: vi.fn() }),
}))
vi.mock('../hooks/useCustomNavigate', () => ({
  default: () => ({ navigate: vi.fn() }),
}))
vi.mock('../hooks/useEntraIdGroupsSync', () => ({
  useEntraIdGroupsSync: () => ({
    areManualMutationsRestricted: false,
    isEntraIdGroupsSyncEnabled: false,
  }),
}))
vi.mock('../hooks/useLocalizedValue', () => ({
  useLocalizedValue: () => {
    const value = (localized?: { en?: string }) => localized?.en ?? '--'
    return { getContentLangValue: value, getUiLangValue: value }
  },
}))
vi.mock('../components/group/GroupMembers', () => ({ default: () => null }))
vi.mock('../components/group/GroupAddMembersDialog', () => ({
  default: () => null,
}))
vi.mock('../components/auditLog/EntityChangelogTab', () => ({
  default: () => null,
}))
// Only the required name of the details tab and buttons for role and site
// changes: it seeds nothing, the page does.
vi.mock('../components/group/GroupDetails', async () => {
  const { Controller, useFormContext } = await import('react-hook-form')
  const Details = () => {
    const { control, setValue } = useFormContext()
    const change = (values: Record<string, unknown>) =>
      Object.entries(values).forEach(([name, value]) =>
        setValue(name, value, { shouldDirty: true })
      )
    return (
      <>
        <Controller
          name="name"
          control={control}
          render={({ field }) => (
            <input
              aria-label="Group name"
              value={field.value?.en ?? ''}
              onChange={(e) => field.onChange({ en: e.target.value })}
            />
          )}
        />
        <button
          type="button"
          onClick={() => change({ accessControls: [], dcpTemplates: [] })}
        >
          Leave the template role
        </button>
        <button
          type="button"
          onClick={() => change({ dcpTemplates: [{ id: 'any' }] })}
        >
          Pick a template
        </button>
        <button type="button" onClick={() => change({ restrictions: ['DE'] })}>
          Limit to a site
        </button>
      </>
    )
  }
  return { default: Details }
})
vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return {
    ...actual,
    useToast: () => ({ showSuccess: vi.fn(), showError: state.showError }),
  }
})

const poRestriction: CustomInstanceRestriction = {
  type: 'PO_INVOICE',
  anyOf: [
    { allOf: [{ field: 'mixins.po.companyCode', in: ['0101', '0102'] }] },
  ],
}

const group = (extra: Partial<Group> = {}): Group =>
  ({
    id: 'g1',
    code: 'g1',
    name: { en: 'AP team North' },
    description: {},
    accessControls: ['ac1'],
    templates: [],
    metadata: { version: 1 },
    userType: GroupUserTypes.EMPLOYEE,
    ...extra,
  }) as Group

const restricted = () => group({ customInstanceRestrictions: [poRestriction] })

const routes = () => (
  <HashRouter>
    <Routes>
      <Route path="/groups/:groupId" element={<GroupPage />} />
    </Routes>
  </HashRouter>
)

const renderTab = (stored: Group, tab = 'custom-instance-restrictions') => {
  state.group = stored
  window.location.hash = `#/groups/g1?tab=${tab}`
  return render(routes())
}

const button = (name: string | RegExp) =>
  screen.getByRole('button', { name }) as HTMLButtonElement
const save = () => button('Save')
const card = (name = 'PO invoice') => screen.findByRole('region', { name })

const fieldControl = (type: string) =>
  document.getElementById(`restriction-${type}-0-0-field`) as HTMLElement

const addValue = (text: string, input = screen.getByLabelText('Values')) => {
  fireEvent.change(input, { target: { value: text } })
  fireEvent.keyDown(input, { key: 'Enter' })
}

const sent = async () => {
  await waitFor(() => expect(state.api.updateGroup).toHaveBeenCalled())
  return state.api.updateGroup.mock.calls[0][0] as Partial<Group>
}

/** Changes the form on the Details tab and comes back. */
const changeDetails = async (change: string) => {
  await card()
  fireEvent.click(button('Details'))
  fireEvent.click(button(change))
  fireEvent.click(button('Custom instance restrictions'))
}

const templateGroup = () =>
  group({
    accessControls: [...DCP_TEMPLATES[0].accessControls],
    templates: ['t1'],
    customInstanceRestrictions: [poRestriction],
  })

const httpError = (status: number, data: object = {}) => ({
  response: { status, data },
})

describe('Custom instance restrictions tab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.reloaded = undefined
    state.canManage = true
    state.templates = []
    state.toggles = ['CUSTOM_INSTANCE_RESTRICTIONS']
    state.accessControls = [
      {
        id: 'ac1',
        scopes: ['custom.po_invoice_read', 'custom.po_invoice_manage'],
      },
    ]
    state.types.mockResolvedValue([
      { id: 'PO_INVOICE', name: { en: 'PO invoice' } },
      { id: 'MACHINE', name: { en: 'Machine' } },
      { id: 'MADE_UP_42', name: { en: 'Made up' } },
    ])
    state.schemas.mockResolvedValue([
      {
        id: 'po',
        name: { en: 'PO header' },
        attributes: [
          {
            key: 'companyCode',
            name: { en: 'Company code' },
            type: 'TEXT',
            metadata: {},
          },
          {
            key: 'approver',
            name: { en: 'Approver' },
            type: 'TEXT',
            metadata: {},
          },
        ],
      },
    ])
    state.api.updateGroup.mockResolvedValue(undefined)
    state.api.getAllGroups.mockResolvedValue({ values: [] })
    state.api.getGroupUsers.mockResolvedValue([{ userId: 'u1' }])
    state.api.getUser.mockImplementation(async (id: string) =>
      id === 'u1'
        ? { id, firstName: 'Anna', lastName: 'Berg' }
        : { id, firstName: 'Name', lastName: id }
    )
    state.instances.mockResolvedValue([])
  })

  afterEach(() => {
    cleanup()
    window.location.hash = ''
  })

  it('sits between Members and Audit log and shows the stored group when opened by link', async () => {
    renderTab(restricted())
    const po = await card()

    expect(button('Details').parentElement?.textContent).toBe(
      'DetailsMembersCustom instance restrictionsAudit Log'
    )
    expect(within(po).getByTitle('0101')).toBeTruthy()
    expect(within(po).getByText('PO_INVOICE')).toBeTruthy()
    expect(within(po).getByText(/read and edit/i)).toBeTruthy()
    await waitFor(() =>
      expect(po.textContent).toContain(
        'Members see PO invoice entries where Company code is 0101 or 0102.'
      )
    )
    expect(save().disabled).toBe(true)

    addValue('0200')
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())

    const payload = await sent()
    expect(payload.name).toEqual({ en: 'AP team North' })
    expect(payload.accessControls).toEqual(['ac1'])
    expect(payload.metadata).toEqual({ version: 1 })
    expect(payload.customInstanceRestrictions?.[0].anyOf[0].allOf[0]).toEqual({
      field: 'mixins.po.companyCode',
      in: ['0101', '0102', '0200'],
    })
  })

  it('counts the rights a template gives', async () => {
    state.templates = [{ id: 't1', accessControls: ['ac1'] }]
    renderTab(templateGroup())

    expect(within(await card()).getByText(/read and edit/i)).toBeTruthy()
  })

  it('drops the template rights once the form leaves the template role', async () => {
    state.templates = [{ id: 't1', accessControls: ['ac1'] }]
    renderTab(templateGroup())
    await changeDetails('Leave the template role')

    expect((await card()).textContent).toContain('This group gives no access')
  })

  it('counts the template rights the form will save', async () => {
    state.templates = [{ id: 't1', accessControls: ['ac1'] }]
    renderTab(
      group({
        accessControls: [],
        customInstanceRestrictions: [poRestriction],
      })
    )
    await changeDetails('Pick a template')

    expect(within(await card()).getByText(/read and edit/i)).toBeTruthy()
  })

  it('takes the site restrictions from the form', async () => {
    state.accessControls = [
      { ...state.accessControls[0], restrictionAware: true },
    ]
    renderTab(restricted())
    await changeDetails('Limit to a site')

    expect((await card()).textContent).toContain('This group gives no access')
  })

  it('says how a restriction works together with other groups', async () => {
    renderTab(restricted())

    expect((await card()).textContent).toContain(
      'A restriction counts only if every group that gives a member the same access is restricted.'
    )
  })

  it('says what a group without a restriction gives', async () => {
    renderTab(group())

    expect(
      await screen.findByText(/members get the access of this group in full/)
    ).toBeTruthy()
  })

  it('is not there without the feature toggle, also when opened by link', async () => {
    state.toggles = ['SOME_OTHER_TOGGLE']
    renderTab(restricted())

    expect(await screen.findByLabelText('Group name')).toBeTruthy()
    expect(button('Details').parentElement?.textContent).toBe(
      'DetailsMembersAudit Log'
    )
    expect(document.body.textContent).not.toMatch(/restriction/i)
    expect(state.types).not.toHaveBeenCalled()
    expect(state.schemas).not.toHaveBeenCalled()
  })

  it('opens from a link once the toggles are loaded', async () => {
    state.toggles = []
    const page = renderTab(restricted())
    expect(await screen.findByLabelText('Group name')).toBeTruthy()

    state.toggles = ['CUSTOM_INSTANCE_RESTRICTIONS']
    page.rerender(routes())
    expect(within(await card()).getByTitle('0101')).toBeTruthy()
  })

  it('leaves stored restrictions alone while the feature toggle is off', async () => {
    state.toggles = []
    // Incomplete, so Save would be off on the visible tab
    const incomplete = {
      type: 'MACHINE',
      anyOf: [{ allOf: [{ field: 'mixins.po.companyCode', in: [] }] }],
    }
    renderTab(
      group({
        customInstanceRestrictions: [poRestriction, incomplete],
      }),
      'details'
    )
    fireEvent.change(await screen.findByLabelText('Group name'), {
      target: { value: 'Renamed' },
    })
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())

    const payload = await sent()
    expect(payload.name).toEqual({ en: 'Renamed' })
    expect(payload).not.toHaveProperty('customInstanceRestrictions')
  })

  it('shows what the server stored after saving', async () => {
    state.reloaded = group({
      metadata: { version: 2 } as Group['metadata'],
      customInstanceRestrictions: [
        {
          type: 'PO_INVOICE',
          anyOf: [
            { allOf: [{ field: 'mixins.po.companyCode', in: ['9999'] }] },
          ],
        },
      ],
    })
    renderTab(restricted())
    await card()

    addValue('0200')
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())

    await screen.findByTitle('9999')
    expect(screen.queryByTitle('0200')).toBeNull()
    await waitFor(() => expect(save().disabled).toBe(true))
  })

  it('adds several pasted values once each', async () => {
    renderTab(restricted())
    await card()

    fireEvent.paste(screen.getByLabelText('Values'), {
      clipboardData: { getData: () => '0200\n0300\r\n 0101\t0300' },
    })

    await screen.findByTitle('0300')
    fireEvent.click(save())
    const payload = await sent()
    expect(payload.customInstanceRestrictions?.[0].anyOf[0].allOf[0]).toEqual({
      field: 'mixins.po.companyCode',
      in: ['0101', '0102', '0200', '0300'],
    })
  })

  it('keeps the commas of pasted text, while a typed comma ends a value', async () => {
    renderTab(restricted())
    await card()
    const input = screen.getByLabelText('Values')

    fireEvent.change(input, { target: { value: 'Smith' } })
    fireEvent.keyDown(input, { key: ',' })
    expect(await screen.findByTitle('Smith')).toBeTruthy()
    fireEvent.paste(input, {
      clipboardData: { getData: () => 'A,B\nC' },
    })
    // without a line break the browser inserts the text itself
    expect(
      fireEvent.paste(input, { clipboardData: { getData: () => 'D, E' } })
    ).toBe(true)
    addValue('D, E')

    fireEvent.click(save())
    const payload = await sent()
    expect(payload.customInstanceRestrictions?.[0].anyOf[0].allOf[0]).toEqual({
      field: 'mixins.po.companyCode',
      in: ['0101', '0102', 'Smith', 'A,B', 'C', 'D, E'],
    })
  })

  it('offers every type of the API that is not restricted yet, searchable', async () => {
    renderTab(restricted())
    await card()

    fireEvent.click(button('+ Add restriction'))
    let picker = await screen.findByRole('region', {
      name: 'Choose a custom instance type',
    })
    expect(await within(picker).findByText('Made up')).toBeTruthy()
    expect(within(picker).queryByText('PO_INVOICE')).toBeNull()

    fireEvent.click(within(picker).getByRole('button', { name: 'Cancel' }))
    expect(document.activeElement).toBe(button('+ Add restriction'))
    fireEvent.click(button('+ Add restriction'))
    picker = screen.getByRole('region', {
      name: 'Choose a custom instance type',
    })

    fireEvent.change(within(picker).getByLabelText('Search by name or ID'), {
      target: { value: 'up_4' },
    })
    expect(within(picker).queryByText('Machine')).toBeNull()

    fireEvent.click(within(picker).getByRole('button', { name: /Made up/ }))

    const added = await card('Made up')
    expect(added.textContent).toContain('This group gives no access')
    expect(added.textContent).toContain('this restriction has no effect')
    // an empty condition cannot be saved, also from the other tab
    expect(added.textContent).toContain('Choose a field.')
    expect(save().disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Details' }))
    fireEvent.change(await screen.findByLabelText('Group name'), {
      target: { value: 'Renamed' },
    })
    expect(save().disabled).toBe(true)
    fireEvent.click(button('Discard'))
    fireEvent.click(button('Custom instance restrictions'))
    await card()
    expect(screen.queryByRole('region', { name: 'Made up' })).toBeNull()
    expect(save().disabled).toBe(true)
  })

  it('saves a restriction built for a newly added type', async () => {
    renderTab(restricted())
    await card()
    fireEvent.click(button('+ Add restriction'))
    fireEvent.click(await screen.findByRole('button', { name: /Made up/ }))
    const added = await card('Made up')
    expect(document.activeElement).toBe(added)
    await waitFor(() =>
      expect(state.schemas).toHaveBeenCalledWith('MADE_UP_42')
    )

    const choose = async (control: string, option: string | RegExp) => {
      fireEvent.click(
        document.getElementById(
          `restriction-MADE_UP_42-0-0-${control}`
        ) as HTMLElement
      )
      fireEvent.mouseDown(await screen.findByRole('option', { name: option }))
    }
    await choose('field', /^Approver/)
    expect(fieldControl('MADE_UP_42').textContent).toBe('Approverin PO header')
    expect(added.textContent).toContain('Add at least one value.')
    await choose('operator', 'is the current user')

    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())
    expect((await sent()).customInstanceRestrictions).toEqual([
      {
        type: 'MADE_UP_42',
        anyOf: [
          { allOf: [{ field: 'mixins.po.approver', is: 'CURRENT_USER' }] },
        ],
      },
      poRestriction,
    ])
  })

  it('shows where each field sits, and offers no heading as a field', async () => {
    renderTab(restricted())
    await card()
    const control = fieldControl('PO_INVOICE')
    await waitFor(() =>
      expect(control.textContent).toBe('Company codein PO header')
    )
    fireEvent.click(control)
    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'PO header',
      'Company codepo.companyCode',
      'Approverpo.approver',
    ])

    fireEvent.mouseDown(options[0])
    expect(control.textContent).toBe('Company codein PO header')
    expect(save().disabled).toBe(true)

    fireEvent.change(screen.getByLabelText('Filter options'), {
      target: { value: 'po.appr' },
    })
    expect(
      screen.getAllByRole('option').map((option) => option.textContent)
    ).toEqual(['PO header', 'Approverpo.approver'])
  })

  it('keeps Save blocked without a group name entered on the other tab', async () => {
    renderTab(restricted(), 'details')
    fireEvent.change(await screen.findByLabelText('Group name'), {
      target: { value: '' },
    })
    fireEvent.click(button('Custom instance restrictions'))
    await card()
    addValue('0200')
    await screen.findByTitle('0200')
    expect(save().disabled).toBe(true)
  })

  it('discards the edits of both tabs', async () => {
    renderTab(restricted())
    const po = await card()
    await waitFor(() => expect(po.textContent).toContain('Company code'))
    const values = within(po).getByLabelText('Values')
    fireEvent.change(values, { target: { value: '9999' } })
    fireEvent.keyDown(values, { key: 'Enter' })

    fireEvent.click(button('Details'))
    const name = screen.getByLabelText('Group name') as HTMLInputElement
    const stored = name.value
    fireEvent.change(name, { target: { value: 'Renamed' } })
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: /discard/i }))

    await waitFor(() =>
      expect(
        (screen.getByLabelText('Group name') as HTMLInputElement).value
      ).toBe(stored)
    )
    fireEvent.click(button('Custom instance restrictions'))
    await card()
    expect(screen.queryByTitle('9999')).toBeNull()
  })

  it('asks for a value at the row that has none', async () => {
    renderTab(restricted())
    const po = await card()

    const removeValue = (value: string) =>
      fireEvent.click(
        within(within(po).getByTitle(value)).getByRole('button', {
          name: 'Remove',
        })
      )
    removeValue('0101')
    removeValue('0102')

    expect(po.textContent).toContain('Add at least one value.')
    expect(save().disabled).toBe(true)
  })

  it('adds an "and" row and an "or" block and moves the focus there', async () => {
    renderTab(restricted())
    const po = await card()

    fireEvent.click(
      within(po).getByRole('button', { name: '+ And another condition' })
    )
    const row = within(po).getByRole('group', { name: 'Condition 2' })
    expect(document.activeElement).toBe(row)
    fireEvent.click(
      within(row).getByRole('button', { name: 'Remove condition' })
    )
    expect(within(po).queryByRole('group', { name: 'Condition 2' })).toBeNull()
    expect(document.activeElement?.textContent).toBe('+ And another condition')

    fireEvent.click(
      within(po).getByRole('button', { name: '+ Or match something else' })
    )
    expect(
      within(po).getByRole('group', { name: 'Alternative 2' })
    ).toBeTruthy()
    expect(save().disabled).toBe(true)
  })

  it('removes a restriction with Undo, and sends [] for the last one', async () => {
    renderTab(restricted())
    const po = await card()

    fireEvent.click(
      within(po).getByRole('button', {
        name: 'Remove the restriction on PO invoice',
      })
    )
    expect(screen.getByText('No restrictions yet')).toBeTruthy()
    expect(document.activeElement).toBe(button('Undo'))
    fireEvent.click(button('Undo'))
    await card()
    await waitFor(() => expect(save().disabled).toBe(true))

    fireEvent.click(button('Remove the restriction on PO invoice'))
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())
    expect((await sent()).customInstanceRestrictions).toEqual([])
  })

  it('puts restrictions back in their stored order, whatever the order of Undo', async () => {
    renderTab(
      group({
        customInstanceRestrictions: [
          poRestriction,
          { ...poRestriction, type: 'MACHINE' },
          { ...poRestriction, type: 'MADE_UP_42' },
        ],
      })
    )
    await card()

    fireEvent.click(button('Remove the restriction on PO invoice'))
    fireEvent.click(button('Remove the restriction on Machine'))
    const undo = () => screen.getAllByRole('button', { name: 'Undo' })
    fireEvent.click(undo()[1])
    fireEvent.click(undo()[0])

    expect(
      screen
        .getAllByRole('button', { name: /^Remove the restriction on/ })
        .map((b) => b.getAttribute('aria-label'))
    ).toEqual([
      'Remove the restriction on PO invoice',
      'Remove the restriction on Machine',
      'Remove the restriction on Made up',
    ])
    await waitFor(() => expect(save().disabled).toBe(true))
  })

  it('does not send the field for a group that never had one', async () => {
    renderTab(group(), 'details')
    fireEvent.change(await screen.findByLabelText('Group name'), {
      target: { value: 'Renamed' },
    })
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())
    expect(await sent()).not.toHaveProperty('customInstanceRestrictions')
  })

  it('keeps a stored field the schemas no longer have', async () => {
    state.schemas.mockResolvedValue([])
    renderTab(restricted())
    const po = await card()
    await waitFor(() =>
      expect(po.textContent).toContain('mixins.po.companyCode')
    )
    addValue('0200')
    await waitFor(() => expect(save().disabled).toBe(false))
  })

  it('keeps a tree it does not understand, read-only', async () => {
    const unknown = { type: 'MACHINE', noneOf: [{ field: 'x' }] }
    renderTab(
      group({
        customInstanceRestrictions: [
          poRestriction,
          unknown as unknown as CustomInstanceRestriction,
        ],
      })
    )
    const machine = await card('Machine')
    expect(machine.textContent).toContain('noneOf')
    expect(within(machine).queryByRole('button')).toBeNull()

    await card()
    addValue('0200')
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())
    expect((await sent()).customInstanceRestrictions?.[1]).toEqual(unknown)
  })

  it('copies the conditions of another group as they are', async () => {
    state.api.getAllGroups.mockResolvedValue({
      values: [
        group({
          id: 'g2',
          name: { en: 'AP team South' },
          customInstanceRestrictions: [
            {
              type: 'PO_INVOICE',
              anyOf: [
                {
                  allOf: [{ field: 'mixins.po.approver', is: 'THIS_GROUP' }],
                },
              ],
            },
          ],
        }),
      ],
    })
    renderTab(restricted())
    const po = await card()

    await waitFor(() =>
      expect(po.textContent).toContain('Copy from another group')
    )
    fireEvent.click(
      document.getElementById('restriction-PO_INVOICE-copy') as HTMLElement
    )
    fireEvent.mouseDown(
      await screen.findByRole('option', { name: 'AP team South' })
    )

    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())
    expect(
      (await sent()).customInstanceRestrictions?.[0].anyOf[0].allOf[0]
    ).toEqual({ field: 'mixins.po.approver', is: 'THIS_GROUP' })
  })

  it('checks real examples for a member on demand', async () => {
    state.instances.mockResolvedValue([
      { id: 'PO-1', mixins: { po: { companyCode: '0101' } } },
      { id: 'PO-2', mixins: { po: {} } },
    ])
    renderTab(restricted())
    const po = await card()
    expect(state.instances).not.toHaveBeenCalled()

    fireEvent.click(
      within(po).getByRole('button', { name: 'Check with examples' })
    )

    expect(await within(po).findByText('1 of 2 examples visible')).toBeTruthy()
    expect(state.instances).toHaveBeenCalledWith('PO_INVOICE')
    const rows = within(po).getAllByRole('row')
    expect(rows[1].textContent).toContain('PO-1')
    expect(rows[1].textContent).toContain('Yes')
    expect(rows[2].textContent).toBe('PO-2No valueNo')
    expect(await within(po).findByText('Anna Berg')).toBeTruthy()
  })

  it('checks examples with the member ID when no name can be loaded', async () => {
    state.instances.mockResolvedValue([
      { id: 'PO-1', mixins: { po: { companyCode: '0101' } } },
    ])
    state.api.getUser.mockRejectedValue(httpError(403))
    renderTab(restricted())
    const po = await card()
    fireEvent.click(
      within(po).getByRole('button', { name: 'Check with examples' })
    )
    expect(await within(po).findByText('1 of 1 example visible')).toBeTruthy()
    expect(within(po).getByText('u1')).toBeTruthy()
  })

  it('names only the first members of a large group, and the one selected', async () => {
    state.instances.mockResolvedValue([
      { id: 'PO-1', mixins: { po: { companyCode: '0101' } } },
    ])
    state.api.getGroupUsers.mockResolvedValue(
      Array.from({ length: 30 }, (_, i) => ({ userId: `u${i + 1}` }))
    )
    renderTab(restricted())
    const po = await card()
    fireEvent.click(
      within(po).getByRole('button', { name: 'Check with examples' })
    )
    await within(po).findByText('Anna Berg')
    expect(state.api.getAllUsers).not.toHaveBeenCalled()
    expect(state.api.getUser).toHaveBeenCalledTimes(20)

    fireEvent.click(within(po).getByText('Anna Berg'))
    fireEvent.mouseDown(await screen.findByText('u30'))

    expect(await within(po).findByText('Name u30')).toBeTruthy()
    expect(state.api.getUser).toHaveBeenCalledTimes(21)
  })

  it('says when examples cannot be loaded', async () => {
    state.instances.mockRejectedValue(httpError(403))
    renderTab(restricted())
    const po = await card()
    fireEvent.click(
      within(po).getByRole('button', { name: 'Check with examples' })
    )
    expect(
      await within(po).findByText('The examples could not be loaded.')
    ).toBeTruthy()
  })

  it('shows a load error with a retry, and an empty list of types', async () => {
    state.types.mockRejectedValueOnce(httpError(500))
    state.types.mockResolvedValue([])
    renderTab(group())

    expect(
      await screen.findByText('Custom instance types could not be loaded.')
    ).toBeTruthy()
    expect(button('+ Add restriction').disabled).toBe(true)
    fireEvent.click(button('Try again'))
    await waitFor(() =>
      expect(button('+ Add restriction').disabled).toBe(false)
    )
    fireEvent.click(button('+ Add restriction'))
    expect(screen.getByText('No custom instance types exist yet.')).toBeTruthy()
  })

  it('shows raw ids read-only without the right to read types', async () => {
    state.types.mockRejectedValue(httpError(403))
    state.schemas.mockRejectedValue(httpError(403))
    renderTab(restricted())

    expect(
      await screen.findByText(/your account cannot read custom instance types/i)
    ).toBeTruthy()
    const po = await card('PO_INVOICE')
    expect(po.textContent).toContain('mixins.po.companyCode')
    expect(within(po).queryByRole('button', { name: /Remove/ })).toBeNull()
    expect(
      screen.queryByRole('button', { name: '+ Add restriction' })
    ).toBeNull()
  })

  it.each([
    [
      'no right to manage groups',
      () => {
        state.canManage = false
        return restricted()
      },
      /cannot change groups/,
    ],
    [
      'a predefined group',
      () => ({ ...restricted(), code: 'BO_ADMIN' }),
      /predefined group/,
    ],
    [
      'a group of a legal entity',
      () => ({ ...restricted(), b2b: { legalEntityId: 'le1' } }),
      /legal entity/,
    ],
  ])('is read-only for %s and says why', async (_name, setUp, reason) => {
    renderTab(setUp())
    const po = await card()
    expect(screen.getByText(reason)).toBeTruthy()
    expect(within(po).queryByRole('button', { name: /Remove|\+/ })).toBeNull()
    expect((screen.getByLabelText('Values') as HTMLInputElement).disabled).toBe(
      true
    )
    expect(
      screen.queryByRole('button', { name: '+ Add restriction' })
    ).toBeNull()
  })

  it('offers a reload when someone else saved the group', async () => {
    state.api.updateGroup.mockRejectedValue(httpError(409))
    state.reloaded = group({
      metadata: { version: 2 } as Group['metadata'],
      customInstanceRestrictions: [
        {
          type: 'PO_INVOICE',
          anyOf: [
            { allOf: [{ field: 'mixins.po.companyCode', in: ['7000'] }] },
          ],
        },
      ],
    })
    renderTab(restricted())
    await card()
    addValue('0200')
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())

    expect(
      await screen.findByText(/Someone else saved this group/)
    ).toBeTruthy()
    fireEvent.click(button('Reload'))
    expect(await screen.findByTitle('7000')).toBeTruthy()
    expect(screen.queryByTitle('0200')).toBeNull()
  })

  it('can be closed after a conflict, saying that only a reload lets you save', async () => {
    state.api.updateGroup.mockRejectedValue(httpError(409))
    renderTab(restricted())
    await card()
    addValue('0200')
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())

    expect(
      await screen.findByText(/saving works again only after reloading/)
    ).toBeTruthy()
    fireEvent.click(screen.getByText('Close', { selector: 'button, button *' }))
    await waitFor(() =>
      expect(screen.queryByText(/Someone else saved this group/)).toBeNull()
    )
    expect(screen.getByTitle('0200')).toBeTruthy()

    // the old version would only fail again, so Save offers the reload instead,
    // also after a look at who changed the group
    fireEvent.click(button('Audit Log'))
    await waitFor(() => expect(screen.queryByText('Save')).toBeNull())
    fireEvent.click(button('Custom instance restrictions'))
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText(/Someone else saved this group/)
    ).toBeTruthy()
    expect(state.api.updateGroup).toHaveBeenCalledTimes(1)

    state.reloaded = { ...restricted(), metadata: { version: 9 } }
    state.api.updateGroup.mockResolvedValue(undefined)
    fireEvent.click(
      screen.getByText('Reload', { selector: 'button, button *' })
    )
    await waitFor(() => expect(screen.queryByTitle('0200')).toBeNull())
    addValue('0300')
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())
    await waitFor(() => expect(state.api.updateGroup).toHaveBeenCalledTimes(2))
  })

  it('gives every control of the tab its own test id', async () => {
    state.api.getAllGroups.mockResolvedValue({
      values: [
        group({ id: 'g2', customInstanceRestrictions: [poRestriction] }),
      ],
    })
    renderTab(restricted())
    const tab = await card()
    fireEvent.click(button(/Add restriction/))
    await screen.findByText('Machine')
    fireEvent.click(within(tab).getByText(/xamples/))

    const controls = Array.from(
      document.querySelectorAll('button, input, [role="combobox"]')
    ).filter((control) => control.closest('section'))
    expect(controls.length).toBeGreaterThan(8)
    expect(
      controls.filter(
        // not the tabs around them, which have a test id too
        (control) => !control.closest('[data-testid^="groupRestrictions-"]')
      )
    ).toEqual([])
    for (const name of ['Field', 'Comparison', 'Copy from another group']) {
      expect(within(tab).getByRole('combobox', { name })).toBeTruthy()
    }
    const ids = Array.from(document.querySelectorAll('[data-testid]'), (e) =>
      e.getAttribute('data-testid')
    )
    expect(ids).toHaveLength(new Set(ids).size)
    expect(
      screen.getByTestId('group-tabs-tab-custom-instance-restrictions')
        .textContent
    ).toBe('Custom instance restrictions')
  })

  it('does not scroll back to the tabs when the page updates', async () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    try {
      renderTab(restricted())
      await card()
      scroll.mockClear()

      // paging of the members changes the query too
      act(() => {
        window.location.hash =
          '#/groups/g1?tab=custom-instance-restrictions&page=2'
      })
      addValue('0200')
      await waitFor(() => expect(save().disabled).toBe(false))
      expect(scroll).not.toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    }
  })

  it('cannot save while the group of the link is still loading', async () => {
    renderTab(undefined as unknown as Group, 'details')
    fireEvent.change(screen.getByLabelText('Group name'), {
      target: { value: 'typed early' },
    })
    await waitFor(() => expect(button('Discard').disabled).toBe(false))
    expect(save().disabled).toBe(true)

    act(() => state.setGroup(restricted()))
    await waitFor(() =>
      expect(
        (screen.getByLabelText('Group name') as HTMLInputElement).value
      ).toBe('AP team North')
    )
  })

  it("shows IAM's detail when it refuses the restriction", async () => {
    state.api.updateGroup.mockRejectedValue(
      httpError(400, { details: ['PO_INVOICE: field is not valid'] })
    )
    renderTab(restricted())
    await card()
    addValue('0200')
    await waitFor(() => expect(save().disabled).toBe(false))
    fireEvent.click(save())

    await waitFor(() =>
      expect(state.showError).toHaveBeenCalledWith(
        'Error while editing group',
        'PO_INVOICE: field is not valid'
      )
    )
    expect(screen.getByTitle('0200')).toBeTruthy()
  })
})
