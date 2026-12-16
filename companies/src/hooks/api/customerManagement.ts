import { useCallback } from 'react'
import {
  createContactAssignmentCall,
  createLegalEntityCall,
  deleteContactAssignmentCall,
  deleteLegalEntityCall,
  deleteLocationCall,
  fetchAll,
  getContactAssignmentCall,
  getLocationCall,
  listContactAssignmentsCall,
  listLegalEntitiesCall,
  upsertContactAssignmentCall,
  upsertLegalEntityCall,
  upsertLocationCall,
  type ContactAssignmentCreate,
  type ContactAssignmentUpsert,
  type LegalEntityCreate,
  type LegalEntityUpsert,
  type LocationCreate,
  type LocationUpsert,
  type PaginatedResponse,
} from '@emporix/api-calls/next'
import {
  createLegalEntityLocation,
  getLegalEntityWithContacts,
  listLegalEntitiesWithContacts,
} from '@emporix/api-calls/platform'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import {
  ApprovalGroup,
  ContactAssignment,
  LegalEntity,
  Location,
} from '../../models/LegalEntity.model'
import { useDashboardContext } from '../../context/Dashboard.context'

type LegalEntityPage = PaginatedResponse<LegalEntity>

/**
 * Customer Management calls bound to the host tenant, with the requests MD's
 * calls sent. The calls encode ids in the path.
 */
export const useCustomerManagementApi = () => {
  const { tenant } = useDashboardContext()

  /** The child legal entities (one page of 100), with their contacts when asked. */
  const getSubsidiaries = useCallback(
    (parentId: string, withContacts: boolean): Promise<LegalEntityPage> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const params = { pageSize: 100, parentId }
      return (withContacts
        ? listLegalEntitiesWithContacts(params, { tenant })
        : listLegalEntitiesCall(params, {
            tenant,
          })) as unknown as Promise<LegalEntityPage>
    },
    [tenant]
  )

  /**
   * One page of legal entities. `withContacts` adds each entity's contact
   * assignments, in one more request per entity.
   */
  const getLegalEntities = useCallback(
    (
      pagination: Partial<PaginationProps>,
      withContacts = true
    ): Promise<LegalEntityPage> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const params = fromDataTableState(pagination)
      return (withContacts
        ? listLegalEntitiesWithContacts(params, { tenant })
        : listLegalEntitiesCall(params, {
            tenant,
          })) as unknown as Promise<LegalEntityPage>
    },
    [tenant]
  )

  /** Every matching legal entity, without contacts, in pages of `pagination.rows` (100). */
  const getAllLegalEntities = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<LegalEntity[]> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return fetchAll(
        listLegalEntitiesCall,
        fromDataTableState({ currentPage: 1, rows: 100, ...pagination }),
        { tenant, retries: 2 }
      ) as unknown as Promise<LegalEntity[]>
    },
    [tenant]
  )

  /** A legal entity with its contact assignments, in one more request. */
  const getLegalEntity = useCallback(
    (legalEntityId: string): Promise<LegalEntity> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return getLegalEntityWithContacts(legalEntityId, {
        tenant,
      }) as unknown as Promise<LegalEntity>
    },
    [tenant]
  )

  /** Resolves to the new legal entity's id. */
  const createLegalEntity = useCallback(
    async (legalEntity: Partial<LegalEntity>): Promise<string> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const { id } = await createLegalEntityCall(
        { ...legalEntity } as unknown as LegalEntityCreate,
        { tenant }
      )
      return id
    },
    [tenant]
  )

  /** PUTs the legal entity as given; the service replaces what it leaves out. */
  const updateLegalEntity = useCallback(
    async (legalEntity: Partial<LegalEntity>): Promise<void> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      await upsertLegalEntityCall(
        legalEntity.id as string,
        { ...legalEntity } as unknown as LegalEntityUpsert,
        { tenant }
      )
    },
    [tenant]
  )

  const deleteLegalEntity = useCallback(
    (legalEntityId: string) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return deleteLegalEntityCall(legalEntityId, { tenant })
    },
    [tenant]
  )

  /** The legal entity's contact assignments: one page of 100, as MD read them. */
  const getContactsForEntity = useCallback(
    async (legalEntityId: string): Promise<ContactAssignment[]> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const { values } = await listContactAssignmentsCall(
        { legalEntityId, pageSize: 100 },
        { tenant }
      )
      return values as unknown as ContactAssignment[]
    },
    [tenant]
  )

  const getContactAssignment = useCallback(
    (contactAssignmentId: string): Promise<ContactAssignment> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return getContactAssignmentCall(contactAssignmentId, undefined, {
        tenant,
      }) as unknown as Promise<ContactAssignment>
    },
    [tenant]
  )

  /** Resolves to the new contact assignment's id. */
  const createContactWithAssignment = useCallback(
    async (contactAssignment: Partial<ContactAssignment>): Promise<string> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const body = {
        id: contactAssignment?.id,
        legalEntity: { id: contactAssignment?.legalEntity?.id },
        customer: { id: contactAssignment?.customer?.id },
        type: contactAssignment.type,
        primary: contactAssignment.primary,
      }
      const { id } = await createContactAssignmentCall(
        body as unknown as ContactAssignmentCreate,
        { tenant }
      )
      return id
    },
    [tenant]
  )

  /**
   * PUTs the assignment's references, type, primary flag and version. Sends
   * nothing when one of them (or the id) is missing, as MD did.
   */
  const updateContactWithAssignment = useCallback(
    async (contactAssignment: Partial<ContactAssignment>): Promise<void> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const { id, legalEntity, customer, type, primary, metadata } =
        contactAssignment
      if (
        !id ||
        !legalEntity?.id ||
        !customer?.id ||
        !type ||
        !metadata?.version
      ) {
        return
      }
      await upsertContactAssignmentCall(
        id,
        {
          legalEntity: { id: legalEntity.id },
          customer: { id: customer.id },
          type,
          primary,
          metadata: { version: metadata.version },
        } as unknown as ContactAssignmentUpsert,
        { tenant }
      )
    },
    [tenant]
  )

  const deleteContactAssignment = useCallback(
    (contactAssignmentId: string) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return deleteContactAssignmentCall(contactAssignmentId, { tenant })
    },
    [tenant]
  )

  const getLocation = useCallback(
    (locationId: string): Promise<Location> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return getLocationCall(locationId, undefined, {
        tenant,
      }) as unknown as Promise<Location>
    },
    [tenant]
  )

  /**
   * Creates the location and adds it first to the legal entity's addresses.
   * Resolves to the new location's id.
   */
  const createLocation = useCallback(
    async (
      legalEntityId: string,
      location: Partial<Location>
    ): Promise<string> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const { id } = await createLegalEntityLocation(
        legalEntityId,
        { ...location } as unknown as LocationCreate,
        { tenant }
      )
      return id
    },
    [tenant]
  )

  /** PUTs the location as given. */
  const updateLocation = useCallback(
    async (location: Partial<Location>): Promise<void> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      await upsertLocationCall(
        location.id as string,
        { ...location } as unknown as LocationUpsert,
        { tenant }
      )
    },
    [tenant]
  )

  const deleteLocation = useCallback(
    (locationId: string) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return deleteLocationCall(locationId, { tenant })
    },
    [tenant]
  )

  const addApprovalGroupContact = useCallback(
    async (
      legalEntity: Partial<LegalEntity>,
      contactsToBeAdded: ContactAssignment[] | ApprovalGroup[]
    ) => {
      const approvalContacts: { id: string }[] = [
        ...contactsToBeAdded,
        ...(legalEntity.approvalGroup ?? []),
      ]
      const newApprovalGroup = approvalContacts.map((approvalContact) => ({
        id: approvalContact.id,
      }))

      await updateLegalEntity({
        ...legalEntity,
        approvalGroup: newApprovalGroup,
      })
    },
    [updateLegalEntity]
  )

  const removeApprovalGroupContact = useCallback(
    async (
      legalEntity: Partial<LegalEntity>,
      contactsIdsToBeRemoved: string[]
    ) => {
      if (legalEntity.approvalGroup && legalEntity.approvalGroup.length > 0) {
        let approvalGroup = [...legalEntity.approvalGroup]
        approvalGroup = approvalGroup.filter(
          (contactAssignment) =>
            !contactsIdsToBeRemoved.includes(contactAssignment.id)
        )
        await updateLegalEntity({
          ...legalEntity,
          approvalGroup,
        })
      }
    },
    [updateLegalEntity]
  )

  return {
    addApprovalGroupContact,
    removeApprovalGroupContact,
    createLegalEntity,
    updateLegalEntity,
    deleteLegalEntity,
    updateContactWithAssignment,
    getContactAssignment,
    createContactWithAssignment,
    deleteContactAssignment,
    deleteLocation,
    createLocation,
    updateLocation,
    getLocation,
    getContactsForEntity,
    getSubsidiaries,
    getLegalEntities,
    getAllLegalEntities,
    getLegalEntity,
  }
}
