import { useCallback } from 'react'
import { generateTextCall } from '@emporix/api-calls/next'
import { AiTextRequest, AiTextResponse } from '../../models/Ai.model'
import { useDashboardContext } from '../../context/Dashboard.context'

export const useAiApi = () => {
  const { tenant } = useDashboardContext()

  const generateText = useCallback(
    (aiTextRequest: AiTextRequest): Promise<AiTextResponse> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      return generateTextCall(aiTextRequest, {
        tenant,
      }) as Promise<AiTextResponse>
    },
    [tenant]
  )

  return {
    generateText,
  }
}
