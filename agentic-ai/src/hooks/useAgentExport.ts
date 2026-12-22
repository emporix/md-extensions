import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppState } from '../contexts/AppStateContext'
import { useToast } from '../contexts/ToastContext'
import { exportAgents } from '../services/agentService'

const downloadJson = (fileName: string, data: unknown) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/** Exports one agent as a JSON download, as the agent card always did. */
export const useAgentExport = () => {
  const appState = useAppState()
  const { t } = useTranslation()
  const { showSuccess, showError } = useToast()
  const [exportingIds, setExportingIds] = useState<ReadonlySet<string>>(
    () => new Set()
  )

  const setExporting = useCallback((agentId: string, exporting: boolean) => {
    setExportingIds((previous) => {
      const next = new Set(previous)
      if (exporting) {
        next.add(agentId)
      } else {
        next.delete(agentId)
      }
      return next
    })
  }, [])

  const exportAgent = useCallback(
    async (agentId: string) => {
      setExporting(agentId, true)
      try {
        const response = await exportAgents(appState, [agentId])
        downloadJson(
          `agent-${agentId}-export-${new Date().toISOString().split('T')[0]}.json`,
          {
            exportedAt: response.exportedAt,
            data: response.data,
            checksum: response.checksum,
          }
        )
        showSuccess(
          t('agent_exported_successfully', 'Agent exported successfully')
        )
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Failed to export agent'
        showError(
          `${t('error_exporting_agent', 'Error exporting agent')}: ${errorMessage}`
        )
      } finally {
        setExporting(agentId, false)
      }
    },
    [appState, setExporting, showError, showSuccess, t]
  )

  const isExporting = useCallback(
    (agentId: string) => exportingIds.has(agentId),
    [exportingIds]
  )

  return { exportAgent, isExporting }
}
