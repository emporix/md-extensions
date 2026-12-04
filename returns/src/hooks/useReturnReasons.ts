import { useEffect, useState } from 'react'
import { AxiosError } from 'axios'

import { useConfigurationApi } from './api/configuration'
import {
  parseReturnReasons,
  RETURN_REASONS_CONFIG_KEY,
} from '../helpers/returnReasons.helpers'
import type { ReturnReason } from '../models/Returns.model'

const isNotFound = (error: unknown) =>
  error instanceof AxiosError && error.response?.status === 404

/**
 * The tenant's reason list, read once per screen. A missing key, a refused
 * read, or an unusable value leaves it empty, and the reason code fields fall
 * back to free text. The screens never write the key.
 */
export const useReturnReasons = (): ReturnReason[] => {
  const { getSingleConfiguration } = useConfigurationApi()
  const [reasons, setReasons] = useState<ReturnReason[]>([])

  useEffect(() => {
    let active = true
    getSingleConfiguration(RETURN_REASONS_CONFIG_KEY)
      .then((config) => {
        if (active) {
          setReasons(parseReturnReasons(config?.value))
        }
      })
      .catch((error: unknown) => {
        // No key means the tenant has not configured a list.
        if (!isNotFound(error)) {
          console.error(error)
        }
        if (active) {
          setReasons([])
        }
      })
    return () => {
      active = false
    }
  }, [getSingleConfiguration])

  return reasons
}
