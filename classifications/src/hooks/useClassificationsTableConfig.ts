import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@emporix/component-library'
import { getConfigurationCall } from '@emporix/api-calls/next'
import { upsertConfiguration } from '@emporix/api-calls/platform'
import { useDashboardContext } from '../context/Dashboard.context'
import { useRefresh } from '../context/RefreshValuesProvider'
import { getApiErrorDetails, getApiErrorStatus, makeCall } from '../helpers/api'
import { CLASSIFICATIONS_TABLE_KEY } from '../helpers/classificationsTable.helpers'
import type {
  ColumnVisibility,
  TableConfig,
} from '../models/Configuration.model'
import type { DisplayMixin } from '../models/DisplayMixin'

type StoredTable = {
  readonly columns: ColumnVisibility[]
  readonly mixins: DisplayMixin[]
}

const NO_PREFERENCE: StoredTable = { columns: [], mixins: [] }

const toStoredTable = (value: unknown): StoredTable => {
  const table = (value as Partial<TableConfig> | undefined)?.table
  return {
    columns: Array.isArray(table?.columns) ? table.columns : [],
    mixins: Array.isArray(table?.mixins) ? table.mixins : [],
  }
}

/**
 * Column visibility of the classifications table, persisted under
 * `ext_classifications` with MD's shape (`{ table: { columns, mixins } }`;
 * `upsertConfiguration` creates the key after a 404, as MD's call did).
 *
 * The preference is read with its own request: the basic configuration
 * returns table configurations for a fixed list of keys only, and
 * `ext_classifications` is not one of them, so the shared
 * `ConfigurationProvider` never sees it.
 *
 * The table shows no mixin columns and the settings offer none, but MD's
 * settings could store some under the same key: they are written back
 * untouched instead of being dropped.
 */
export const useClassificationsTableConfig = () => {
  const { t } = useTranslation()
  const { showError } = useToast()
  const { setRefreshValue } = useRefresh()
  const { tenant } = useDashboardContext()
  const [stored, setStored] = useState<StoredTable>(NO_PREFERENCE)
  const [isSaving, setIsSaving] = useState(false)
  // Bumped by every load, so a response for an earlier tenant is dropped.
  const loadIdRef = useRef(0)
  // The tenant the host shows now. A save that ends after a switch must not
  // reload: its loader would read the old tenant as the latest load and
  // install those columns under the new tenant.
  const currentTenant = useRef(tenant)

  const loadTableConfig = useCallback(async () => {
    const loadId = ++loadIdRef.current
    if (!tenant) return
    try {
      const configuration = await getConfigurationCall(
        CLASSIFICATIONS_TABLE_KEY,
        { tenant }
      )
      if (loadId !== loadIdRef.current) return
      setStored(toStoredTable(configuration?.value))
    } catch (e: unknown) {
      if (loadId !== loadIdRef.current) return
      // 404: nothing saved yet. Anything else: show every column as well.
      if (getApiErrorStatus(e) !== 404) {
        console.error(e)
      }
      setStored(NO_PREFERENCE)
    }
  }, [tenant])

  useEffect(() => {
    currentTenant.current = tenant
    // The preference of another tenant must not apply while this one loads.
    setStored(NO_PREFERENCE)
    void loadTableConfig()
  }, [loadTableConfig])

  /**
   * Stores the preference and reads it back. Rejects after the MD error
   * toast, so the settings panel stays open.
   */
  const saveTableConfig = useCallback(
    async (columns: ColumnVisibility[]) => {
      if (!tenant) return
      const value: TableConfig = {
        table: { columns: [...columns], mixins: stored.mixins },
      }
      try {
        await makeCall(
          () =>
            upsertConfiguration(
              CLASSIFICATIONS_TABLE_KEY,
              { value },
              { tenant }
            ),
          setIsSaving
        )
      } catch (e: unknown) {
        showError(t('global.tableExtensions.saveError'), getApiErrorDetails(e))
        throw e
      }
      if (currentTenant.current !== tenant) return
      await loadTableConfig()
      setRefreshValue()
    },
    [tenant, stored.mixins, loadTableConfig, setRefreshValue, showError, t]
  )

  return { visibleColumns: stored.columns, saveTableConfig, isSaving }
}
