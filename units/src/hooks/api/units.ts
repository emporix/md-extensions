import { useMemo } from 'react'
import {
  createUnitCall,
  deleteUnitCall,
  getUnitCall,
  listUnitTypesCall,
  listUnitsCall,
  updateUnitCall,
  type PaginatedResponse,
  type UnitUpdate,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { PaginationProps } from '../usePagination'
import type { Unit } from '../../models/Unit.model'

/**
 * Unit calls bound to the host tenant. The calls encode the code in the
 * path, so a code such as `km/h` goes as is. Results are typed with the local
 * model: with Accept-Language `*` the name is always a map of translations.
 */
export const useUnitsApi = () => {
  const { tenant } = useDashboardContext()

  return useMemo(() => {
    const options = { tenant }
    return {
      /** One page; the column filters (code, name, symbol, type) go as query params. */
      getUnitsPage: (params: Partial<PaginationProps>) =>
        listUnitsCall(fromDataTableState(params), options) as Promise<
          PaginatedResponse<Unit>
        >,
      getUnit: (code: string) => getUnitCall(code, options) as Promise<Unit>,
      getUnitTypes: () => listUnitTypesCall(options),
      createUnit: async (unit: Unit): Promise<void> => {
        await createUnitCall(unit, options)
      },
      /** `unit` carries the loaded `metadata.version`. */
      updateUnit: (code: string, unit: Unit) =>
        updateUnitCall(code, unit as UnitUpdate, options),
      deleteUnit: (code: string) => deleteUnitCall(code, options),
    }
  }, [tenant])
}
