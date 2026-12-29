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
import { useState } from 'react'
import { HashRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../translations/i18n'
import GroupAddMembersDialog from './GroupAddMembersDialog'

const state = vi.hoisted(() => ({
  toggles: [] as string[],
  accessControls: [] as Array<{ id: string; scopes: string[] }>,
  api: {
    getAllGroups: vi.fn(),
    getAllUsers: vi.fn(),
    getUser: vi.fn(),
    addUserToGroup: vi.fn(),
  },
  types: vi.fn(),
  showToast: vi.fn(),
  groupType: 'EMPLOYEE',
  groupMembers: [] as never[],
}))

vi.mock('../../context/Group.provider', () => ({
  useGroupData: () => ({
    groupType: state.groupType,
    groupMembers: state.groupMembers,
    isLoadingData: false,
    syncMembers: vi.fn(),
  }),
}))

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    tenantAccessControls: state.accessControls,
    templates: [],
  }),
}))
vi.mock('../../context/FeatureTogglesProvider', () => ({
  useFeatureToggles: () => ({
    isToggleValid: (code: string) => state.toggles.includes(code),
  }),
}))
vi.mock('../../hooks/api/iam', () => ({ useIamApi: () => state.api }))
vi.mock('../../hooks/api/customEntities', () => ({
  useCustomEntitiesApi: () => ({ getAllCustomEntities: state.types }),
}))
vi.mock('../../hooks/useLocalizedValue', () => ({
  useLocalizedValue: () => {
    const value = (localized?: { en?: string }) => localized?.en ?? '--'
    return { getContentLangValue: value, getUiLangValue: value }
  },
}))
// The table only has to select rows
vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  type Row = { id: string; firstName: string }
  return {
    ...actual,
    useToast: () => ({
      showSuccess: vi.fn(),
      showError: vi.fn(),
      showToast: state.showToast,
    }),
    DataTable: ({
      value,
      onSelectionChange,
    }: {
      value: Row[]
      onSelectionChange: (rows: Row[]) => void
    }) => (
      <>
        <button type="button" onClick={() => onSelectionChange(value)}>
          Select all {value.length}
        </button>
        <button type="button" onClick={() => onSelectionChange([value[0]])}>
          Select first
        </button>
      </>
    ),
  }
})

const group = (id: string, name: string, restricted = false) => ({
  id,
  name: { en: name },
  accessControls: ['view'],
  templates: [],
  ...(restricted
    ? { customInstanceRestrictions: [{ type: 'CONTRACT', anyOf: [] }] }
    : {}),
})

// The user list does not send reliable groups, so each user is read
const USERS = [
  { id: 'u1', firstName: 'Anna', lastName: 'Berg' },
  { id: 'u2', firstName: 'Ben', lastName: 'Kurz' },
]
const GROUPS_OF: Record<string, string[]> = { u1: ['ce'], u2: [] }

const onHide = vi.fn()

/** Closes the dialog on `onHide`, as the pages do. */
const Page = ({ groupId }: { groupId: string }) => {
  const [visible, setVisible] = useState(true)
  return (
    <HashRouter>
      <GroupAddMembersDialog
        visible={visible}
        groupId={groupId}
        onHide={() => {
          onHide()
          setVisible(false)
        }}
      />
    </HashRouter>
  )
}

const addButton = () =>
  screen.getByRole('button', { name: 'Add Members' }) as HTMLButtonElement

const open = async (select = 'Select all 2', groupId = 'buyers') => {
  const page = render(<Page groupId={groupId} />)
  fireEvent.click(await screen.findByRole('button', { name: select }))
  await waitFor(() => expect(addButton().disabled).toBe(false))
  fireEvent.click(addButton())
  return page
}

/** Holds every user read back until it is answered. */
const holdReads = () => {
  const reads: Array<{ resolve: () => void; reject: () => void }> = []
  state.api.getUser.mockImplementation(
    (id: string) =>
      new Promise((resolve, reject) => {
        reads.push({
          resolve: () =>
            resolve({
              ...USERS.find((user) => user.id === id),
              groupIds: GROUPS_OF[id],
            }),
          reject: () => reject(new Error('no')),
        })
      })
  )
  return async (answer: 'resolve' | 'reject' = 'resolve') => {
    await act(async () => {
      for (let i = 0; i < USERS.length; i++) {
        reads[i]?.[answer]()
        await new Promise((done) => setTimeout(done))
      }
    })
  }
}

const popup = () => screen.findByRole('dialog', { name: /restriction/i })

describe('Restriction warning when adding members', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.toggles = ['CUSTOM_INSTANCE_RESTRICTIONS']
    state.groupType = 'EMPLOYEE'
    GROUPS_OF.u1 = ['ce']
    state.accessControls = [{ id: 'view', scopes: ['custom.contract_read'] }]
    state.api.getAllGroups.mockResolvedValue({
      values: [group('buyers', 'Buyers', true), group('ce', 'CE User')],
    })
    state.api.getAllUsers.mockResolvedValue({ values: USERS })
    state.api.getUser.mockImplementation(async (id: string) => ({
      ...USERS.find((user) => user.id === id),
      groupIds: GROUPS_OF[id],
    }))
    state.api.addUserToGroup.mockResolvedValue(undefined)
    state.types.mockResolvedValue([
      { id: 'CONTRACT', name: { en: 'Contract' } },
    ])
  })

  afterEach(cleanup)

  it('lists the affected users before anything is saved', async () => {
    await open()

    const dialog = await popup()
    await waitFor(() =>
      expect(dialog.textContent).toContain(
        'The restriction of Buyers on Contract won’t limit viewing, because CE User gives access without a restriction.'
      )
    )
    expect(dialog.textContent).toContain('Anna Berg')
    expect(dialog.textContent).not.toContain('Ben Kurz')
    expect(state.api.addUserToGroup).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /restriction/i })).toBeNull()
    )
    expect(state.api.addUserToGroup).not.toHaveBeenCalled()
    expect(onHide).not.toHaveBeenCalled()
  })

  it('adds all selected users after "Add anyway"', async () => {
    await open()
    fireEvent.click(
      within(await popup()).getByRole('button', { name: 'Add anyway' })
    )

    await waitFor(() => expect(onHide).toHaveBeenCalled())
    expect(state.api.addUserToGroup.mock.calls.map((c) => c[1])).toEqual([
      'u1',
      'u2',
    ])
  })

  it('says when the check cannot run, and still adds', async () => {
    state.accessControls = []
    await open()

    await waitFor(() => expect(onHide).toHaveBeenCalled())
    expect(state.api.addUserToGroup).toHaveBeenCalledTimes(2)
    expect(state.showToast).toHaveBeenCalledWith(
      expect.stringMatching(/could not be checked/i),
      'Anna Berg, Ben Kurz',
      'warn'
    )
  })

  it('adds and says so when a user cannot be read', async () => {
    state.api.getUser.mockRejectedValue(new Error('no'))
    await open()

    await waitFor(() => expect(onHide).toHaveBeenCalled())
    expect(state.api.addUserToGroup).toHaveBeenCalledTimes(2)
    expect(state.showToast).toHaveBeenCalledWith(
      expect.stringMatching(/could not be checked/i),
      'Anna Berg, Ben Kurz',
      'warn'
    )
  })

  it('names a user it could not read in the popup', async () => {
    state.api.getUser.mockImplementation(async (id: string) => {
      if (id === 'u2') throw new Error('no')
      return { ...USERS[0], groupIds: GROUPS_OF.u1 }
    })
    await open()

    const dialog = await popup()
    expect(dialog.textContent).toMatch(/could not be checked.*Ben Kurz/i)
    expect(state.showToast).not.toHaveBeenCalled()
  })

  it.each(['resolve', 'reject'] as const)(
    'does nothing more when cancelled while users are read (%s)',
    async (answer) => {
      const release = holdReads()
      await open()

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      await release(answer)

      expect(screen.queryByRole('dialog', { name: /restriction/i })).toBeNull()
      expect(state.showToast).not.toHaveBeenCalled()
      expect(state.api.addUserToGroup).not.toHaveBeenCalled()
    }
  )

  it('adds nobody when unmounted while users are read', async () => {
    GROUPS_OF.u1 = []
    const release = holdReads()
    const page = await open()

    page.unmount()
    await release()

    expect(state.api.addUserToGroup).not.toHaveBeenCalled()
  })

  it('adds exactly the users it checked', async () => {
    const release = holdReads()
    await open('Select first')

    fireEvent.click(screen.getByRole('button', { name: 'Select all 2' }))
    await release()
    fireEvent.click(
      within(await popup()).getByRole('button', { name: 'Add anyway' })
    )

    await waitFor(() => expect(onHide).toHaveBeenCalled())
    expect(state.api.addUserToGroup.mock.calls.map((c) => c[1])).toEqual(['u1'])
  })

  it('does not ask about a conflict the user already has', async () => {
    GROUPS_OF.u1 = ['buyers', 'ce']
    await open('Select first', 'other')

    await waitFor(() => expect(onHide).toHaveBeenCalled())
    expect(state.api.addUserToGroup).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog', { name: /restriction/i })).toBeNull()
  })

  it('names a user whose groups have an unknown template', async () => {
    state.api.getAllGroups.mockResolvedValue({
      values: [
        group('buyers', 'Buyers', true),
        group('ce', 'CE User'),
        { ...group('gone', 'Unrelated'), templates: ['gone'] },
      ],
    })
    GROUPS_OF.u1 = ['gone']
    await open()

    await waitFor(() => expect(onHide).toHaveBeenCalled())
    expect(state.api.addUserToGroup).toHaveBeenCalledTimes(2)
    expect(state.showToast).toHaveBeenCalledWith(
      expect.stringMatching(/could not be checked/i),
      'Anna Berg',
      'warn'
    )
  })

  it('says when the groups cannot be loaded, and still adds', async () => {
    state.api.getAllGroups.mockRejectedValue(new Error('no'))
    await open()

    await waitFor(() => expect(onHide).toHaveBeenCalled())
    expect(state.api.addUserToGroup).toHaveBeenCalledTimes(2)
    expect(
      screen.getByTestId('addMembers-restrictionMessage').textContent
    ).toMatch(/could not check/i)
    expect(screen.getByTestId('addMembers-addButton')).toBeTruthy()
  })

  it('waits for the groups before adding', async () => {
    state.api.getAllGroups.mockReturnValue(new Promise(() => undefined))
    render(<Page groupId="buyers" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Select all 2' }))

    expect(addButton().disabled).toBe(true)
  })

  it('checks nothing for a customer group', async () => {
    state.groupType = 'CUSTOMER'
    await open()

    await waitFor(() => expect(onHide).toHaveBeenCalled())
    expect(state.api.getAllGroups).not.toHaveBeenCalled()
    expect(state.api.getUser).not.toHaveBeenCalled()
  })

  it('reads nothing without the feature toggle', async () => {
    state.toggles = []
    await open()

    await waitFor(() => expect(onHide).toHaveBeenCalled())
    expect(state.api.getAllGroups).not.toHaveBeenCalled()
    expect(state.api.getUser).not.toHaveBeenCalled()
  })
})
