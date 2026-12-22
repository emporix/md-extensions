/** @vitest-environment jsdom */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { useEffect } from 'react'
import { FormProvider, useForm, useFormState } from 'react-hook-form'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../translations/i18n'
import type { Group } from '../../models/Groups.model'
import { GroupUserTypes } from '../../models/Groups.model'
import {
  createGroupForm,
  GroupFormFields,
  mapGroupToGroupForm,
} from '../../helpers/groups/groupForm.helpers'
import GroupVisibilitySection from './GroupVisibilitySection'

const state = vi.hoisted(() => ({
  tenant: 'tenant-a',
  group: undefined as Group | undefined,
  customEntities: vi.fn(),
  restrictions: vi.fn(),
  accessControls: [] as Array<{ id: string; scopes: string[] }>,
}))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: state.tenant }),
}))

vi.mock('../../context/Group.provider', () => ({
  useGroupData: () => ({ group: state.group, isPredefinedGroup: false }),
}))

vi.mock('../../context/GroupRole.provider', () => ({
  useGroupRole: () => ({ accessControlsByRole: state.accessControls }),
}))

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

vi.mock('../../hooks/api/customEntities', () => ({
  useCustomEntitiesApi: () => ({ getAllCustomEntities: state.customEntities }),
}))

vi.mock('../../hooks/api/configuration', () => ({
  useConfigurationApi: () => ({
    getRestrictions: state.restrictions,
    getSyncBetweenRestrictionsAndSiteCodes: async () => ({ value: false }),
  }),
}))

const regionType = {
  id: 'Contract',
  name: { en: 'Contract' },
  visibility: {
    anyOf: [
      {
        allOf: [
          { field: 'mixins.region', from: 'restrictions.region' },
          { field: 'mixins.team', from: 'group.id' },
        ],
      },
    ],
  },
}

const companyType = {
  id: 'Invoice',
  name: { en: 'Invoice' },
  visibility: {
    anyOf: [
      {
        allOf: [
          { field: 'mixins.companyCode', from: 'restrictions.companyCode' },
        ],
      },
    ],
  },
}

const regionTicketType = {
  id: 'Ticket',
  name: { en: 'Ticket' },
  visibility: {
    anyOf: [
      { allOf: [{ field: 'mixins.region', from: 'restrictions.region' }] },
    ],
  },
}

const ownerType = {
  id: 'Task',
  name: { en: 'Task' },
  visibility: {
    anyOf: [{ allOf: [{ field: 'mixins.owner', from: 'user.id' }] }],
  },
}

const accessControl = (id: string, scopes: string[]) => ({ id, scopes })

const groupWith = (
  id: string,
  restrictions: string[] = [],
  accessControls: string[] = []
): Group =>
  ({
    id,
    code: id,
    name: { en: id },
    description: { en: '' },
    accessControls,
    templates: [],
    restrictions,
    metadata: { version: 1 },
    userType: GroupUserTypes.EMPLOYEE,
  }) as Group

const SaveState = () => {
  const { isDirty, isValid } = useFormState<GroupFormFields>()
  return (
    <>
      <span data-testid="dirty">{String(isDirty)}</span>
      <span data-testid="valid">{String(isValid)}</span>
    </>
  )
}

const Harness = ({ group }: { group?: Group }) => {
  const methods = useForm<GroupFormFields>({
    defaultValues: group ? mapGroupToGroupForm(group) : createGroupForm(),
    mode: 'onChange',
  })
  useEffect(() => {
    if (group) methods.reset(mapGroupToGroupForm(group))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group?.id])
  return (
    <FormProvider {...methods}>
      <input
        data-testid="form-id"
        value={methods.watch('id') ?? ''}
        onChange={(e) => methods.setValue('id', e.target.value)}
      />
      <SaveState />
      <GroupVisibilitySection />
      <span data-testid="restrictions">
        {JSON.stringify(methods.watch('restrictions'))}
      </span>
    </FormProvider>
  )
}

const restrictionsValue = () =>
  JSON.parse(screen.getByTestId('restrictions').textContent || '[]')

beforeEach(() => {
  state.tenant = 'tenant-a'
  state.group = groupWith('g1')
  state.customEntities.mockResolvedValue([regionType])
  state.restrictions.mockResolvedValue({ value: ['eu', 'us', 'site1'] })
  state.accessControls = []
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const renderSection = async (group = state.group) => {
  const view = render(<Harness group={group} />)
  await screen.findByTestId('visibility-add')
  return view
}

describe('GroupVisibilitySection', () => {
  it('adds a restriction value through the picker and marks the form dirty', async () => {
    await renderSection()
    expect(screen.getByTestId('dirty').textContent).toBe('false')

    fireEvent.click(screen.getByTestId('visibility-add'))
    fireEvent.click(screen.getByTestId('visibility-option-key-region'))
    fireEvent.click(
      await screen.findByTestId('visibility-key-region-suggestion-eu')
    )

    expect(restrictionsValue()).toEqual(['region:eu'])
    await waitFor(() =>
      expect(screen.getByTestId('dirty').textContent).toBe('true')
    )
  })

  it('removes a restriction key with all its values', async () => {
    state.group = groupWith('g1', ['site1', 'region:eu', 'region:us'])
    await renderSection()

    fireEvent.click(screen.getByTestId('visibility-key-region-remove'))

    expect(restrictionsValue()).toEqual(['site1'])
    await waitFor(() =>
      expect(screen.getByTestId('dirty').textContent).toBe('true')
    )
  })

  it("adds and removes the group's own id", async () => {
    await renderSection()

    fireEvent.click(screen.getByTestId('visibility-add'))
    fireEvent.click(screen.getByTestId('visibility-option-group-id'))
    expect(restrictionsValue()).toEqual(['group.id:self'])

    fireEvent.click(screen.getByTestId('visibility-group-id-remove'))
    expect(restrictionsValue()).toEqual([])
  })

  it('checks the explicit id typed for a new group', async () => {
    state.group = undefined
    await renderSection(undefined)
    fireEvent.change(screen.getByTestId('form-id'), {
      target: { value: 'not valid!' },
    })

    fireEvent.click(screen.getByTestId('visibility-add'))
    expect(
      (screen.getByTestId('visibility-option-group-id') as HTMLButtonElement)
        .disabled
    ).toBe(true)

    fireEvent.change(screen.getByTestId('form-id'), {
      target: { value: 'team-a' },
    })
    expect(
      (screen.getByTestId('visibility-option-group-id') as HTMLButtonElement)
        .disabled
    ).toBe(false)
  })

  it('shows an error for a stored key iam no longer accepts', async () => {
    state.group = groupWith('g1', ['1bad:eu'])
    await renderSection()

    expect(
      screen.getByText(/1bad is not a valid restriction key/i)
    ).toBeTruthy()
  })

  describe('scope length per type', () => {
    const invoiceType = (id: string, entries: Array<[string, string]>) => ({
      id,
      name: { en: id },
      visibility: {
        anyOf: entries.map(([field, from]) => ({
          allOf: [{ field: `mixins.${field}`, from }],
        })),
      },
    })

    it('counts only the keys each rule reads, so a company code, a vendor id, the user id and the group id fit together', async () => {
      // regionType reads a key the group lacks, so the add button renders
      state.customEntities.mockResolvedValue([
        regionType,
        invoiceType('NON_PO_INVOICE', [
          ['companyCode', 'restrictions.companyCode'],
          ['userAction', 'user.id'],
          ['businessUnit', 'group.id'],
        ]),
        invoiceType('PO_INVOICE', [
          ['companyCode', 'restrictions.companyCode'],
          ['vendor.id', 'restrictions.vendorId'],
        ]),
      ])
      state.group = groupWith('cop7708-ap-0101', [
        'companyCode:0101',
        'vendorId:V100005',
        'group.id:self',
        'user.id:self',
      ])
      await renderSection()

      await waitFor(() =>
        expect(screen.getByTestId('valid').textContent).toBe('true')
      )
      expect(
        screen.queryByText(/visibility rule reads, joined by #/i)
      ).toBeNull()
    })

    it('names the type whose scope does not fit and keeps Save disabled', async () => {
      // regionType reads a key the group lacks, so the add button renders
      state.customEntities.mockResolvedValue([
        regionType,
        invoiceType('T'.repeat(32), [
          ['a', `restrictions.${'a'.repeat(32)}`],
          ['companyCode', 'restrictions.companyCode'],
          ['userAction', 'user.id'],
        ]),
      ])
      // "a(32)=xx" 35 + 1 + "companyCode=" + 9 characters 21 + 1 + "user.id=self" 12 = 70 of 69
      state.group = groupWith('g1', [
        'a'.repeat(32) + ':xx',
        'companyCode:' + '2'.repeat(9),
        'user.id:self',
      ])
      await renderSection()

      expect(
        await screen.findByText(
          new RegExp(
            `For ${'T'.repeat(32)}, .* is 70 characters; at most 69`,
            'i'
          )
        )
      ).toBeTruthy()
      await waitFor(() =>
        expect(screen.getByTestId('valid').textContent).toBe('false')
      )
    })
  })

  it('shows an error when the custom entities cannot be loaded', async () => {
    state.customEntities.mockRejectedValue(new Error('boom'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(<Harness group={state.group} />)

    expect(await screen.findByTestId('visibility-load-error')).toBeTruthy()
  })

  it('forgets a pending key and the open picker when the group changes', async () => {
    const view = await renderSection()
    fireEvent.click(screen.getByTestId('visibility-add'))
    fireEvent.click(screen.getByTestId('visibility-option-key-region'))
    expect(screen.getByTestId('visibility-key-region')).toBeTruthy()
    fireEvent.click(screen.getByTestId('visibility-add'))
    expect(screen.getByTestId('visibility-picker')).toBeTruthy()

    state.group = groupWith('g2')
    view.rerender(<Harness group={state.group} />)

    await waitFor(() =>
      expect(screen.queryByTestId('visibility-key-region')).toBeNull()
    )
    expect(screen.queryByTestId('visibility-picker')).toBeNull()
  })

  it("drops the previous tenant's rules while the new tenant loads", async () => {
    const view = await renderSection()
    expect(screen.getByTestId('visibility-add')).toBeTruthy()

    let resolveNext: (value: unknown[]) => void = () => undefined
    state.customEntities.mockReturnValue(
      new Promise((resolve) => {
        resolveNext = resolve
      })
    )
    state.tenant = 'tenant-b'
    view.rerender(<Harness group={state.group} />)

    await waitFor(() =>
      expect(screen.queryByTestId('visibility-add')).toBeNull()
    )
    await act(async () => {
      resolveNext([])
    })
  })

  describe('access and restriction warnings', () => {
    beforeEach(() => {
      state.customEntities.mockResolvedValue([regionType, companyType])
      state.accessControls = [
        accessControl('contract-read', ['custom.contract_read']),
        accessControl('invoice-manage', ['custom.invoice_manage']),
        accessControl('generic-read', ['schema.custominstance_read']),
        accessControl('task-read', ['custom.task_read']),
      ]
    })

    it('warns per type when the rule reads none of the group entries', async () => {
      state.group = groupWith(
        'g1',
        ['region:eu'],
        ['contract-read', 'invoice-manage']
      )
      await renderSection()

      expect(screen.getByTestId('visibility-orphan-Invoice').textContent).toBe(
        "The visibility rule of Invoice doesn't use region, so this group doesn't restrict Invoice: its members see all Invoice custom instances unless another of their groups restricts Invoice."
      )
      expect(screen.queryByTestId('visibility-orphan-Contract')).toBeNull()
    })

    it('warns for a type the group reaches only through its plain manage scope', async () => {
      state.group = groupWith('g1', ['region:eu'], ['invoice-manage'])
      await renderSection()

      expect(screen.getByTestId('visibility-orphan-Invoice').textContent).toBe(
        "The visibility rule of Invoice doesn't use region, so this group doesn't restrict Invoice: its members see all Invoice custom instances unless another of their groups restricts Invoice."
      )
      expect(screen.queryByTestId('visibility-orphan-Contract')).toBeNull()
    })

    it('warns about the types without access when the group reads only some of them', async () => {
      state.customEntities.mockResolvedValue([regionType, regionTicketType])
      state.group = groupWith('g1', ['region:eu'], ['contract-read'])
      await renderSection()

      expect(
        screen.getByText(
          'This group has no read or manage access to the custom instances of Ticket, so the restriction does not apply there.'
        )
      ).toBeTruthy()
      expect(
        screen.queryByText(/This restriction has no effect yet/)
      ).toBeNull()
    })

    it("warns when the group's only entry is its own user id and the rule does not read user.id", async () => {
      state.customEntities.mockResolvedValue([ownerType, companyType])
      state.group = groupWith(
        'g1',
        ['user.id:self'],
        ['task-read', 'invoice-manage']
      )
      await renderSection()

      expect(screen.getByTestId('visibility-orphan-Invoice').textContent).toBe(
        "The visibility rule of Invoice doesn't use user.id, so this group doesn't restrict Invoice: its members see all Invoice custom instances unless another of their groups restricts Invoice."
      )
      expect(screen.queryByTestId('visibility-orphan-Task')).toBeNull()
    })

    it('does not warn when the group reads only types whose rule reads user.id', async () => {
      state.customEntities.mockResolvedValue([ownerType, companyType])
      state.group = groupWith('g1', ['user.id:self'], ['task-read'])
      await renderSection()

      expect(screen.getByTestId('visibility-user-id')).toBeTruthy()
      expect(screen.queryByTestId('visibility-orphan-Task')).toBeNull()
      expect(screen.queryByTestId('visibility-orphan-Invoice')).toBeNull()
    })

    it('does not warn for a type the group cannot read', async () => {
      state.group = groupWith('g1', ['region:eu'], ['contract-read'])
      await renderSection()

      expect(screen.queryByTestId('visibility-orphan-Invoice')).toBeNull()
    })

    it('does not warn when the group has no entry with a value', async () => {
      state.group = groupWith('g1', [], ['contract-read', 'invoice-manage'])
      await renderSection()

      expect(screen.queryByTestId('visibility-orphan-Invoice')).toBeNull()
      expect(screen.queryByTestId('visibility-orphan-Contract')).toBeNull()
    })

    it("counts the group's own id as an entry the rule reads", async () => {
      state.group = groupWith(
        'g1',
        ['group.id:self'],
        ['contract-read', 'invoice-manage']
      )
      await renderSection()

      expect(screen.queryByTestId('visibility-orphan-Contract')).toBeNull()
      expect(screen.getByTestId('visibility-orphan-Invoice').textContent).toBe(
        "The visibility rule of Invoice doesn't use group.id, so this group doesn't restrict Invoice: its members see all Invoice custom instances unless another of their groups restricts Invoice."
      )
    })

    it('ignores generic custom instance scopes when checking access', async () => {
      state.group = groupWith('g1', ['region:eu'], ['generic-read'])
      await renderSection()

      expect(
        screen.getByText(
          'This restriction has no effect yet: this group has no read or manage access to the custom instances of Contract. Assign an access control that gives that access in Access Controls Assignment.'
        )
      ).toBeTruthy()
      expect(screen.queryByTestId('visibility-orphan-Invoice')).toBeNull()
    })

    it('says a key without a value restricts nothing', async () => {
      state.group = groupWith('g1', [], ['contract-read'])
      await renderSection()
      fireEvent.click(screen.getByTestId('visibility-add'))
      fireEvent.click(screen.getByTestId('visibility-option-key-region'))

      expect(
        screen.getByTestId('visibility-key-region-no-value').textContent
      ).toBe(
        "region has no value, so it doesn't restrict anything. Add a value, or remove the restriction."
      )
      expect(screen.queryByText(/see no custom instances/i)).toBeNull()
    })
  })
})
