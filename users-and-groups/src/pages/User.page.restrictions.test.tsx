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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../translations/i18n'
import UserPage from './User.page'

const state = vi.hoisted(() => ({
  toggles: [] as string[],
  canManage: true,
  accessControls: [] as Array<{ id: string; scopes: string[] }>,
  api: {
    getAllGroups: vi.fn(),
    getUser: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
  },
  types: vi.fn(),
  templates: [] as Array<{ id: string; accessControls: string[] }>,
  entraIdSync: false,
}))

vi.mock('../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: () => state.canManage,
    tenantAccessControls: state.accessControls,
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
vi.mock('../context/UIBlcoker', () => ({
  useUIBlocker: () => ({ blockPanel: vi.fn() }),
}))
vi.mock('../hooks/useCustomNavigate', () => ({
  default: () => ({ navigate: vi.fn() }),
}))
vi.mock('../hooks/useEntraIdGroupsSync', () => ({
  useEntraIdGroupsSync: () => ({
    areManualMutationsRestricted: state.entraIdSync,
    isEntraIdGroupsSyncEnabled: state.entraIdSync,
  }),
}))
vi.mock('../hooks/useLocalizedValue', () => ({
  useLocalizedValue: () => {
    const value = (localized?: { en?: string }) => localized?.en ?? '--'
    return { getContentLangValue: value, getUiLangValue: value }
  },
}))
vi.mock('../components/auditLog/EntityChangelogTab', () => ({
  default: () => null,
}))
// Only one field of the details tab, to change something that is not a group
vi.mock('../components/user/UserDetailsForm', async () => {
  const { Controller, useFormContext } = await import('react-hook-form')
  const Details = () => {
    const { control } = useFormContext()
    return (
      <Controller
        name="firstName"
        control={control}
        render={({ field }) => (
          <input aria-label="First name" {...field} value={field.value ?? ''} />
        )}
      />
    )
  }
  return { default: Details }
})

const group = (id: string, name: string, ac: string, restricted = false) => ({
  id,
  name: { en: name },
  accessControls: [ac],
  templates: [],
  ...(restricted
    ? { customInstanceRestrictions: [{ type: 'CONTRACT', anyOf: [] }] }
    : {}),
})

const GROUPS = [
  group('buyers', 'Buyers', 'full', true),
  group('ce', 'CE User', 'view'),
  group('other', 'Sellers', 'none'),
  group('manager', 'CE Manager', 'full'),
  group('clerks', 'Clerks', 'edit', true),
  group('editors', 'Editors', 'edit'),
  { ...group('template', 'Template viewers', 'none'), templates: ['t1'] },
  { ...group('unknown', 'Unrelated', 'none'), templates: ['gone'] },
]

const renderPage = (tab = 'access') => {
  window.location.hash = `#/users/u1?tab=${tab}`
  return render(
    <HashRouter>
      <Routes>
        <Route path="/users/:userId" element={<UserPage />} />
      </Routes>
    </HashRouter>
  )
}

const storedUser = (groupIds: string[]) =>
  state.api.getUser.mockResolvedValue({
    id: 'u1',
    firstName: 'Anna',
    lastName: 'Berg',
    groupIds,
  })

const save = () =>
  screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement

const addGroup = async (name: string) => {
  fireEvent.click(await screen.findByRole('combobox'))
  fireEvent.mouseDown(await screen.findByRole('option', { name }))
}

const clickSave = async () => {
  await waitFor(() => expect(save().disabled).toBe(false))
  fireEvent.click(save())
}

const rename = (value: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Details' }))
  fireEvent.change(screen.getByLabelText('First name'), { target: { value } })
}

// the open group list is a dialog too
const DIALOG = { name: /restrictions will not apply/i }

const SENTENCE =
  'The restriction of Buyers on Contract won’t limit viewing, because CE User gives access without a restriction.'
const UNCHECKED = /could not check/i

/** One sentence, about Contract. */
const wont = (
  restricted: string,
  action: string,
  groups: string,
  gives = 'gives'
) =>
  `The restriction of ${restricted} on Contract won’t limit ${action}, because ${groups} ${gives} access without a restriction.`

const noted = (text: string) =>
  waitFor(() => expect(document.body.textContent).toContain(text))

const lines = () =>
  screen.queryAllByRole('listitem').map((item) => item.textContent)

describe('Restriction warning on the user page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.toggles = ['CUSTOM_INSTANCE_RESTRICTIONS']
    state.canManage = true
    state.entraIdSync = false
    state.templates = [{ id: 't1', accessControls: ['view'] }]
    state.accessControls = [
      {
        id: 'full',
        scopes: ['custom.contract_read', 'custom.contract_manage'],
      },
      { id: 'view', scopes: ['custom.contract_read'] },
      { id: 'none', scopes: [] },
      { id: 'edit', scopes: ['custom.contract_manage'] },
    ]
    state.api.getAllGroups.mockResolvedValue({ values: GROUPS })
    state.api.updateUser.mockResolvedValue(undefined)
    state.types.mockResolvedValue([
      { id: 'CONTRACT', name: { en: 'Contract' } },
    ])
    storedUser(['buyers'])
  })

  afterEach(() => {
    cleanup()
    window.location.hash = ''
  })

  it('asks before saving a selection that makes a restriction ineffective', async () => {
    renderPage()
    await addGroup('CE User')
    await clickSave()

    const popup = await screen.findByRole('dialog', DIALOG)
    await waitFor(() => expect(popup.textContent).toContain(SENTENCE))
    fireEvent.click(within(popup).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog', DIALOG)).toBeNull())
    expect(state.api.updateUser).not.toHaveBeenCalled()

    await clickSave()
    fireEvent.click(
      within(await screen.findByRole('dialog', DIALOG)).getByRole('button', {
        name: 'Save anyway',
      })
    )
    await waitFor(() => expect(state.api.updateUser).toHaveBeenCalledTimes(1))
    expect(state.api.updateUser.mock.calls[0][1].groupIds).toEqual([
      'buyers',
      'ce',
    ])

    // the next save compares with what was saved
    await waitFor(() => expect(save().disabled).toBe(true))
    rename('Anne')
    await clickSave()
    // a popup would hold this save back
    await waitFor(() => expect(state.api.updateUser).toHaveBeenCalledTimes(2))
  })

  it('notes an existing conflict without asking again, also read-only', async () => {
    storedUser(['buyers', 'ce'])
    const page = renderPage()
    await waitFor(() => expect(document.body.textContent).toContain(SENTENCE))

    rename('Anne')
    await clickSave()
    await waitFor(() => expect(state.api.updateUser).toHaveBeenCalled())
    expect(screen.queryByRole('dialog', DIALOG)).toBeNull()

    page.unmount()
    state.canManage = false
    renderPage()
    await waitFor(() => expect(document.body.textContent).toContain(SENTENCE))
  })

  it('says when the check cannot run, and still saves', async () => {
    state.accessControls = []
    renderPage()
    const note = await screen.findByTestId('userAccess-restrictionMessage')
    expect(note.textContent).toMatch(UNCHECKED)
    expect(screen.getByTestId('user-saveButton')).toBe(save())

    await addGroup('CE User')
    await clickSave()
    await waitFor(() => expect(state.api.updateUser).toHaveBeenCalled())
    expect(screen.queryByRole('dialog', DIALOG)).toBeNull()
  })

  it.each([
    [
      'viewing and editing in one sentence',
      ['buyers', 'manager'],
      [wont('Buyers', 'viewing or editing', 'CE Manager')],
    ],
    [
      'a sentence each when other groups override them',
      ['buyers', 'ce', 'manager'],
      [
        `${wont('Buyers', 'viewing', 'CE User, CE Manager', 'give')} ${wont('Buyers', 'editing', 'CE Manager')}`,
      ],
    ],
    [
      'editing alone',
      ['clerks', 'editors'],
      [wont('Clerks', 'editing', 'Editors')],
    ],
    [
      'the rights a template gives',
      ['buyers', 'template'],
      [wont('Buyers', 'viewing', 'Template viewers')],
    ],
  ])('names %s', async (_, groupIds, expected) => {
    storedUser(groupIds)
    renderPage()

    await waitFor(() => expect(lines()).toEqual(expected))
  })

  it('notes a conflict of the selection before it is saved', async () => {
    renderPage()
    await addGroup('CE User')

    await noted(SENTENCE)
    expect(state.api.updateUser).not.toHaveBeenCalled()
  })

  it('notes a conflict when Entra ID manages the groups', async () => {
    state.entraIdSync = true
    storedUser(['buyers', 'ce'])
    renderPage()

    await noted(SENTENCE)
  })

  it('judges only the groups of the selection', async () => {
    renderPage()
    await addGroup('CE User')
    await noted(SENTENCE)
    expect(screen.queryByText(UNCHECKED)).toBeNull()
    await clickSave()

    expect(await screen.findByRole('dialog', DIALOG)).toBeTruthy()
  })

  it('says when a template of a selected group is unknown, and still saves', async () => {
    storedUser(['buyers', 'unknown'])
    renderPage()
    expect(await screen.findByText(UNCHECKED)).toBeTruthy()

    await addGroup('CE User')
    await clickSave()
    await waitFor(() => expect(state.api.updateUser).toHaveBeenCalled())
    expect(screen.queryByRole('dialog', DIALOG)).toBeNull()
  })

  it('does not ask again when only a group with an unknown template is removed', async () => {
    storedUser(['buyers', 'ce', 'unknown'])
    renderPage()
    await addGroup('Unrelated')
    await noted(SENTENCE)
    await clickSave()

    await waitFor(() => expect(state.api.updateUser).toHaveBeenCalled())
    expect(state.api.updateUser.mock.calls[0][1].groupIds).toEqual([
      'buyers',
      'ce',
    ])
    expect(screen.queryByRole('dialog', DIALOG)).toBeNull()
  })

  it('says nothing for unrestricted groups, even without access controls', async () => {
    state.accessControls = []
    storedUser(['ce'])
    renderPage()

    await noted('CE User')
    expect(screen.queryByText(UNCHECKED)).toBeNull()
  })

  it('loads the groups again when the Access tab is opened after a failure', async () => {
    state.api.getAllGroups.mockRejectedValueOnce(new Error('no'))
    storedUser(['buyers', 'ce'])
    renderPage('details')
    await waitFor(() => expect(state.api.getAllGroups).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByRole('button', { name: 'Access' }))

    await noted(SENTENCE)
    expect(state.api.getAllGroups).toHaveBeenCalledTimes(2)
  })

  it('keeps the groups when an older request fails later', async () => {
    let failFirst: (e: Error) => void = () => undefined
    state.api.getAllGroups.mockImplementationOnce(
      () => new Promise((_, reject) => (failFirst = reject))
    )
    storedUser(['buyers', 'ce'])
    renderPage('details')
    fireEvent.click(await screen.findByRole('button', { name: 'Access' }))
    await noted(SENTENCE)

    await act(async () => failFirst(new Error('no')))
    await noted(SENTENCE)
    expect(screen.queryByText(UNCHECKED)).toBeNull()
  })

  it('cannot save before the groups are loaded', async () => {
    let loaded: (response: { values: typeof GROUPS }) => void = vi.fn()
    state.api.getAllGroups.mockReturnValue(
      new Promise((resolve) => (loaded = resolve))
    )
    renderPage('details')
    await waitFor(() =>
      expect(screen.getByLabelText('First name')).toHaveProperty(
        'value',
        'Anna'
      )
    )
    rename('Anne')
    // only the missing groups hold the save back
    const discard = screen.getByRole('button', { name: 'Discard' })
    await waitFor(() => expect(discard).toHaveProperty('disabled', false))
    expect(save().disabled).toBe(true)

    await act(async () => loaded({ values: GROUPS }))
    await clickSave()
    await waitFor(() => expect(state.api.updateUser).toHaveBeenCalledTimes(1))
  })

  it('says when the groups cannot be loaded, and still saves', async () => {
    state.api.getAllGroups.mockRejectedValue(new Error('no'))
    renderPage()
    expect(await screen.findByText(UNCHECKED)).toBeTruthy()

    rename('Anne')
    await clickSave()
    await waitFor(() => expect(state.api.updateUser).toHaveBeenCalled())
  })

  it('shows and asks nothing without the feature toggle', async () => {
    state.toggles = []
    renderPage()
    await addGroup('CE User')
    await clickSave()

    await waitFor(() => expect(state.api.updateUser).toHaveBeenCalled())
    expect(screen.queryByRole('dialog', DIALOG)).toBeNull()
    expect(document.body.textContent).not.toMatch(/restriction/i)
    expect(state.types).not.toHaveBeenCalled()
  })

  it('loads the groups without the toggle only for the Access tab', async () => {
    state.toggles = []
    renderPage('details')
    await screen.findByLabelText('First name')

    expect(state.api.getAllGroups).not.toHaveBeenCalled()
  })
})
