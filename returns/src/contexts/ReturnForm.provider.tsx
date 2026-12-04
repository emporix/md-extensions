import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { yupResolver } from '@hookform/resolvers/yup'
import { Control, FieldErrorsImpl, useForm } from 'react-hook-form'
import { array, object, string } from 'yup'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useToast } from '@emporix/component-library'

import { useCustomerApi } from '../hooks/api/customers'
import { useOrdersApi } from '../hooks/api/orders'
import { useReturnsApi } from '../hooks/api/returns'
import useCustomNavigate from '../hooks/useCustomNavigate'
import type { PaginationProps } from '../hooks/usePagination'
import { useReturnReasons } from '../hooks/useReturnReasons'
import { useUIBlocker } from '../context/UIBlocker'
import { useDashboardContext } from '../context/Dashboard.context'
import { getApiErrorDetails } from '../helpers/api'
import { isLatestRequest, nextRequestId } from '../helpers/latestRequest'
import {
  buildReturnOrders,
  keepEntriesOfOrders,
  keepOrdersOfOneReturn,
  resolveRequestor,
  toRequestorPayload,
  type ReturnRequestor,
} from '../helpers/returnWizard.helpers'
import type { Customer } from '../models/Customer.model'
import type { Order } from '../models/Order.model'
import type {
  ReturnEntry,
  ReturnForm,
  ReturnReason,
} from '../models/Returns.model'
import { returnDetailPath } from '../constants/paths'

interface ReturnFormContextType {
  isLoading: boolean
  customers: Customer[]
  selectedEntriesMap: Map<string, ReturnEntry[]>
  selectedCustomer: Customer | null
  /** Who the return is for, from the current customer and order selection. */
  requestor: ReturnRequestor
  /** The tenant's reason list; empty when none is configured. */
  reasons: ReturnReason[]
  totalCustomers: number
  totalOrdersCount: number
  totalPrice: number
  orders: Order[]
  selectedOrders: Order[]
  isValid: boolean
  control: Control<ReturnForm> | null
  errors: Partial<FieldErrorsImpl<ReturnForm>>
  form: ReturnForm | null
  fetchCustomers: (paginParams: Partial<PaginationProps>) => unknown
  selectCustomer: (customer: Customer | null) => unknown
  fetchCustomerOrders: (
    paginParams: Partial<PaginationProps>
  ) => Promise<unknown>
  /** Makes order lists still in flight unable to fill the table. */
  cancelOrderRequests: () => void
  toggleOrder: (orders: Order[]) => unknown
  selectProduct: (orderId: string, entries: ReturnEntry[]) => unknown
  onSubmit: () => Promise<unknown>
}

const notImplemented = () => {
  throw new Error('not implemented')
}

const ReturnFormContext = createContext<ReturnFormContextType>({
  isLoading: false,
  customers: [],
  selectedEntriesMap: new Map(),
  selectedCustomer: null,
  requestor: { kind: 'none' },
  reasons: [],
  totalCustomers: 0,
  totalOrdersCount: 0,
  totalPrice: 0,
  orders: [],
  selectedOrders: [],
  control: null,
  errors: {},
  form: null,
  isValid: false,
  fetchCustomers: notImplemented,
  selectCustomer: notImplemented,
  fetchCustomerOrders: async () => notImplemented(),
  cancelOrderRequests: notImplemented,
  toggleOrder: notImplemented,
  selectProduct: notImplemented,
  onSubmit: async () => notImplemented(),
})

export const useReturnForm = () => useContext(ReturnFormContext)

export const ReturnFormProvider = ({
  children,
}: {
  readonly children: ReactNode
}) => {
  const { user } = useDashboardContext()
  const { showSuccess, showError } = useToast()
  const { t } = useTranslation()
  const { navigate } = useCustomNavigate()
  const { blockPanel } = useUIBlocker()
  const [searchParams, setSearchParams] = useSearchParams()

  const { syncCustomers, syncCustomer } = useCustomerApi()
  const { syncOrdersNotSiteSpecific } = useOrdersApi()
  const { createReturn } = useReturnsApi()
  const reasons = useReturnReasons()

  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  )
  const [isLoading, setIsLoading] = useState(false)
  const [totalCustomers, setTotalCustomers] = useState(0)
  const [orders, setOrders] = useState<Order[]>([])
  const [totalOrdersCount, setTotalOrdersCount] = useState(0)
  const [selectedOrders, setSelectedOrders] = useState<Order[]>([])
  const [selectedEntriesMap, setSelectedEntriesMap] = useState<
    Map<string, ReturnEntry[]>
  >(new Map<string, ReturnEntry[]>())

  const requestor = useMemo(
    () => resolveRequestor(selectedCustomer, selectedOrders),
    [selectedCustomer, selectedOrders]
  )

  const schema = useMemo(
    () =>
      object({
        orders: array()
          .of(
            object({
              id: string().required(t('errors.shared.cantBeBlank')),
              items: array().min(1, t('returns.errors.minProducts')),
            })
          )
          .min(1, t('returns.errors.minOrders')),
        reason: object().shape(
          {
            code: string().when('details', {
              is: (val: string) => !val || val.length < 1,
              then: (schema) => schema.required(t('errors.shared.cantBeBlank')),
            }),
            details: string().when('code', {
              is: (val: string) => !val || val.length < 1,
              then: (schema) => schema.required(t('errors.shared.cantBeBlank')),
            }),
          },
          [['details', 'code']]
        ),
      }),
    [t]
  )

  const defaultValues = useMemo(
    () => ({
      submitter: {
        firstName: user?.firstName,
        lastName: user?.lastName,
        email: user?.email,
      },
      requestor: {
        customerId: '',
        email: '',
      },
      reason: {
        code: '',
        details: '',
      },
      orders: [],
    }),
    [user]
  )

  const {
    control,
    formState: { errors, isValid },
    handleSubmit,
    setValue,
    watch,
  } = useForm<ReturnForm>({
    mode: 'onChange',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: yupResolver(schema as any),
    defaultValues,
  })

  const onSubmit = handleSubmit(async (data: ReturnForm) => {
    try {
      blockPanel(true)
      // The requestor follows the selection at the moment of saving, so an
      // earlier anonymous pick cannot outlive a later customer choice.
      const res = await createReturn({
        ...data,
        requestor: toRequestorPayload(requestor),
      })
      showSuccess(t('returns.create.createSuccess'))
      navigate(returnDetailPath(res.id))
    } catch (e: unknown) {
      showError(t('returns.toasts.errorCreate'), getApiErrorDetails(e))
    } finally {
      blockPanel(false)
    }
  })

  useEffect(() => {
    void (async () => {
      const customerId = searchParams.get('customerId')
      if (!customerId) {
        return
      }
      try {
        const customer = await syncCustomer(customerId)
        if (customer) {
          setSelectedCustomer(customer)
        }
      } catch (error) {
        console.error(error)
      }
    })()
    // Runs once: seeds the wizard from a ?customerId deep link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchCustomers = async (paginParams: Partial<PaginationProps>) => {
    try {
      setIsLoading(true)
      const { values, totalRecords } = await syncCustomers(paginParams)
      setCustomers(values)
      setTotalCustomers(totalRecords)
    } catch (error) {
      console.error(error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (!selectedCustomer?.id) {
      return
    }
    searchParams.set('customerId', selectedCustomer.id)
    setSearchParams(searchParams)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCustomer?.id])

  const latestOrdersRequest = useRef(0)

  const cancelOrderRequests = useCallback(() => {
    latestOrdersRequest.current = nextRequestId(latestOrdersRequest.current)
  }, [])

  const selectCustomer = (customer: Customer | null) => {
    // A list requested for the previous customer must not land after this.
    cancelOrderRequests()
    setSelectedCustomer(customer)
    setSelectedEntriesMap(new Map<string, ReturnEntry[]>())
    setSelectedOrders([])
  }

  const fetchCustomerOrders = useCallback(
    async (paginParams: Partial<PaginationProps>) => {
      latestOrdersRequest.current = nextRequestId(latestOrdersRequest.current)
      const requestId = latestOrdersRequest.current
      const data = await syncOrdersNotSiteSpecific(paginParams)
      // A pick or a deselect changes the filters; a slower older response must
      // not replace the list of the newer request.
      if (!isLatestRequest(latestOrdersRequest.current, requestId)) {
        return
      }
      setOrders(data.values)
      setTotalOrdersCount(data.totalRecords)
    },
    [syncOrdersNotSiteSpecific]
  )

  const toggleOrder = useCallback(
    (next: Order[]) => {
      // Rows of the previous customer's list can still be on screen until the
      // new list loads; with a customer selected only their orders are kept.
      const ofCustomer = selectedCustomer
        ? next.filter((order) => order.customer?.id === selectedCustomer.id)
        : next
      const kept = keepOrdersOfOneReturn(ofCustomer, selectedOrders)
      setSelectedOrders(kept)
      // Lines of a deselected order leave the return; selecting it again starts empty.
      setSelectedEntriesMap((prev) => keepEntriesOfOrders(prev, kept))
    },
    [selectedOrders, selectedCustomer]
  )

  const totalPrice = useMemo(
    () =>
      Array.from(selectedEntriesMap.values()).reduce(
        (acc, entries) =>
          acc +
          entries.reduce((prev, curr) => {
            const price = curr.calculatedUnitPrice?.grossValue ?? curr.unitPrice
            return prev + curr.quantity * price
          }, 0),
        0
      ),
    [selectedEntriesMap]
  )

  const selectProduct = (orderId: string, entries: ReturnEntry[]) => {
    setSelectedEntriesMap((prev) => {
      const next = new Map<string, ReturnEntry[]>(prev)
      // Expansion mounts with [] and would leave `{ id, items: [] }` in the
      // form, which fails `items.min(1)` and keeps Save disabled forever.
      if (entries.length === 0) {
        next.delete(orderId)
      } else {
        next.set(orderId, entries)
      }
      return next
    })
  }

  // The payload holds only lines of orders that are still selected.
  useEffect(() => {
    setValue('orders', buildReturnOrders(selectedEntriesMap, selectedOrders), {
      shouldValidate: true,
    })
  }, [selectedEntriesMap, selectedOrders, setValue])

  const form = watch()

  return (
    <ReturnFormContext.Provider
      value={{
        errors,
        selectedCustomer,
        requestor,
        reasons,
        isLoading,
        customers,
        orders,
        totalCustomers,
        totalOrdersCount,
        selectedOrders,
        fetchCustomers,
        selectCustomer,
        fetchCustomerOrders,
        cancelOrderRequests,
        toggleOrder,
        selectProduct,
        selectedEntriesMap,
        totalPrice,
        control,
        form,
        isValid,
        onSubmit,
      }}
    >
      {children}
    </ReturnFormContext.Provider>
  )
}
