import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentTemplate, LocalizedString } from '../types/Agent'
import {
  BundleHelperTemplateNotFoundError,
  copyTemplateWithBundle,
} from '../services/agentService'
import { useAppState } from '../contexts/AppStateContext'
import { useToast } from '../contexts/ToastContext'
import { formatApiError } from '../utils/errorHelpers'
import { fixedAgentIdForTemplate } from '../utils/agentTemplateBundles'

type Step = 'form' | 'loading' | 'success' | 'error'

interface UseAddAgentDialogProps {
  agentTemplate: AgentTemplate | null
  onSave: (
    name: LocalizedString,
    description: LocalizedString,
    templateId: string
  ) => void
  onHide: () => void
}

export const useAddAgentDialog = ({
  agentTemplate,
  onSave,
  onHide,
}: UseAddAgentDialogProps) => {
  const appState = useAppState()
  const { t } = useTranslation()
  const { showSuccess, showError } = useToast()
  const [step, setStep] = useState<Step>('form')
  const [typedAgentId, setAgentId] = useState('')
  const fixedAgentId = fixedAgentIdForTemplate(agentTemplate?.id)
  const agentId = fixedAgentId ?? typedAgentId
  const agentIdLocked = fixedAgentId !== null
  const [agentName, setAgentName] = useState<LocalizedString>({})
  const [description, setDescription] = useState<LocalizedString>({})
  const [progress, setProgress] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [userPrompt, setUserPrompt] = useState('')
  const [templatePrompt, setTemplatePrompt] = useState('')

  useEffect(() => {
    if (agentTemplate) {
      setAgentName(agentTemplate.name)
      setDescription(agentTemplate.description)
      setUserPrompt(agentTemplate.userPrompt || '')
      setTemplatePrompt(agentTemplate.templatePrompt)
    }
  }, [agentTemplate])

  const handleSave = useCallback(async () => {
    if (!agentTemplate) return

    setStep('loading')
    setProgress(0)

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval)
          return 90
        }
        return prev + 10
      })
    }, 200)

    try {
      await copyTemplateWithBundle(
        appState,
        agentTemplate,
        agentId,
        agentName,
        description,
        userPrompt
      )

      clearInterval(progressInterval)
      setProgress(100)

      setTimeout(() => {
        setStep('success')
      }, 500)
    } catch (error) {
      clearInterval(progressInterval)
      const message =
        error instanceof BundleHelperTemplateNotFoundError
          ? t('bundle_helper_template_not_found', {
              templateId: error.helperTemplateId,
            })
          : formatApiError(error, t('error_creating_agent'))
      setErrorMessage(message)
      showError(message)
      setStep('error')
    }
  }, [
    agentId,
    agentName,
    description,
    userPrompt,
    agentTemplate,
    appState,
    showError,
    t,
  ])

  const handleOk = useCallback(() => {
    if (step === 'success') {
      showSuccess(t('agent_created_successfully'))
      onSave(agentName, description, agentTemplate?.id || '')
    }
    onHide()
    setStep('form')
    setProgress(0)
  }, [
    step,
    agentName,
    description,
    agentTemplate,
    onSave,
    onHide,
    showSuccess,
    t,
  ])

  const handleDiscard = useCallback(() => {
    onHide()
    setStep('form')
    setProgress(0)
    setAgentId('')
    setAgentName({})
    setDescription({})
  }, [onHide])

  const resetForm = useCallback(() => {
    setStep('form')
    setProgress(0)
    setAgentId('')
    setErrorMessage('')
    if (agentTemplate) {
      setAgentName(agentTemplate.name)
      setDescription(agentTemplate.description)
      setUserPrompt(agentTemplate.userPrompt || '')
      setTemplatePrompt(agentTemplate.templatePrompt || '')
    }
  }, [agentTemplate])

  return {
    step,
    agentId,
    agentIdLocked,
    agentName,
    description,
    userPrompt,
    templatePrompt,
    progress,
    errorMessage,
    setAgentId,
    setAgentName,
    setDescription,
    setUserPrompt,
    setTemplatePrompt,
    handleSave,
    handleOk,
    handleDiscard,
    resetForm,
  }
}
