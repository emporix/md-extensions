import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import { listBasicConfigurationsCall } from '@emporix/api-calls/next'
import {
  parseBasicConfiguration,
  upsertConfiguration,
} from '@emporix/api-calls/platform'
import {
  ColumnVisibility,
  Configuration,
  Currency,
  Language,
  TableConfig,
  TableConfiguration,
} from '../models/Configuration.model'
import type { DisplayMixin } from '../models/DisplayMixin'
import { useDashboardContext } from './Dashboard.context'

type ConfigurationContextType = {
  configuration: Configuration | undefined
  /** The first configuration request finished, also when it failed. */
  isConfigurationLoaded: boolean
  languages: Language[]
  currencies: Currency[]
  contentLanguage: string
  currentCurrency: Currency | undefined
  refreshConfiguration: () => Promise<void>
  tableConfigurations: TableConfiguration[]
  fetchTableConfiguration: (configurationKey: string) => ColumnVisibility[]
  fetchVisibleColumns: (configurationKey: string) => string[]
  getTableMixinColumns: (configurationKey: string) => DisplayMixin[]
  updateTableConfiguration: (
    configurationKey: string,
    tableConfig: TableConfig
  ) => Promise<void>
}

const ConfigurationContext = createContext<ConfigurationContextType>({
  configuration: undefined,
  isConfigurationLoaded: false,
  languages: [],
  currencies: [],
  contentLanguage: 'en',
  currentCurrency: undefined,
  refreshConfiguration: async () => {
    throw new Error('not implemented')
  },
  tableConfigurations: [],
  fetchTableConfiguration: () => [],
  fetchVisibleColumns: () => [],
  getTableMixinColumns: () => [],
  updateTableConfiguration: async () => {
    throw new Error('not implemented')
  },
})

export const useConfiguration = () => useContext(ConfigurationContext)

export const ConfigurationProvider = ({ children }: PropsWithChildren) => {
  const { tenant, contentLanguage, currency } = useDashboardContext()
  // The configuration and the tenant it belongs to, set when that tenant's
  // latest request finished, also when it failed. Another tenant sees no
  // configuration until its own request finishes.
  const [loaded, setLoaded] = useState<{
    tenant: string
    configuration?: Configuration
  }>()
  const requestIdRef = useRef(0)
  // The tenant the host shows now. A table-config save that ends after a
  // switch must not reload: its closure would load the old tenant as the
  // latest request and drop the new tenant's answer.
  const currentTenant = useRef(tenant)
  const isConfigurationLoaded = Boolean(tenant) && loaded?.tenant === tenant
  const configuration = isConfigurationLoaded
    ? loaded?.configuration
    : undefined

  const refreshConfiguration = async () => {
    if (!tenant) return
    const requestId = ++requestIdRef.current
    // An answer for an earlier tenant or language must not win.
    const isLatest = () => requestId === requestIdRef.current
    try {
      const c = parseBasicConfiguration(
        await listBasicConfigurationsCall({ tenant })
      )
      if (isLatest()) setLoaded({ tenant, configuration: c })
    } catch (error) {
      // A failed refresh keeps the tenant's last configuration, but a new
      // tenant must not inherit the previous tenant's.
      if (isLatest()) {
        setLoaded((previous) =>
          previous?.tenant === tenant ? previous : { tenant }
        )
      }
      throw error
    }
  }

  useEffect(() => {
    currentTenant.current = tenant
  }, [tenant])

  useEffect(() => {
    refreshConfiguration().catch((error: unknown) => console.error(error))
  }, [tenant, contentLanguage])

  const currencies = useMemo(
    () => configuration?.currencies ?? [],
    [configuration]
  )

  const languages = useMemo(
    () => configuration?.languages ?? [],
    [configuration]
  )

  const currentCurrency = useMemo(() => {
    if (currency) {
      return currency
    }
    return currencies.find((c) => c.default) ?? currencies[0]
  }, [currency, currencies])

  const tableConfigurations = useMemo(
    () => configuration?.tableConfigurations ?? [],
    [configuration]
  )

  const fetchTableConfiguration = useCallback(
    (configurationKey: string) =>
      tableConfigurations.find((el) => el.key === configurationKey)?.columns ??
      [],
    [tableConfigurations]
  )

  /**
   * Keys of the columns the user has chosen to show. An empty result means
   * "no saved preference" — callers should then show every column.
   */
  const fetchVisibleColumns = useCallback(
    (configurationKey: string) =>
      fetchTableConfiguration(configurationKey)
        .filter((col) => col.visible)
        .map((col) => col.key),
    [fetchTableConfiguration]
  )

  /** Mixins the user has chosen to surface as extra table columns. */
  const getTableMixinColumns = useCallback(
    (configurationKey: string) =>
      tableConfigurations.find((el) => el.key === configurationKey)?.mixins ??
      [],
    [tableConfigurations]
  )

  const updateTableConfiguration = useCallback(
    async (configurationKey: string, tableConfig: TableConfig) => {
      if (!tenant) return
      await upsertConfiguration(
        configurationKey,
        { value: tableConfig },
        { tenant }
      )
      if (currentTenant.current !== tenant) return
      await refreshConfiguration()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tenant]
  )

  return (
    <ConfigurationContext.Provider
      value={{
        configuration,
        isConfigurationLoaded,
        currencies,
        languages,
        contentLanguage,
        currentCurrency,
        refreshConfiguration,
        tableConfigurations,
        fetchTableConfiguration,
        fetchVisibleColumns,
        getTableMixinColumns,
        updateTableConfiguration,
      }}
    >
      {children}
    </ConfigurationContext.Provider>
  )
}
