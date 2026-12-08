import { useCallback } from 'react'
import { getMixinsSchemaCall } from '@emporix/api-calls/next'
import type { MixinsSchema } from '../../models/Mixins.model'

export const useMixinsApi = () => {
  /** The JSON schema of a mixin, read from its `metadata.url`. */
  const getMixinsSchema = useCallback(
    (url: string) =>
      getMixinsSchemaCall(url) as unknown as Promise<MixinsSchema>,
    []
  )

  return {
    getMixinsSchema,
  }
}
