import React, { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from 'primereact/dialog'
import { AgentTemplate, LocalizedString } from '../../types/Agent'
import { useAppState } from '../../contexts/AppStateContext'
import { getLocalizedValue } from '../../utils/agentHelpers'
import { getBundleHelperTemplateIds } from '../../utils/agentTemplateBundles'
import { FormStep } from './add-agent/FormStep'
import { LoadingStep } from './add-agent/LoadingStep'
import { SuccessStep } from './add-agent/SuccessStep'
import { ErrorStep } from './add-agent/ErrorStep'
import { useAddAgentDialog } from '../../hooks/useAddAgentDialog'

interface AddAgentDialogProps {
  visible: boolean
  agentTemplate: AgentTemplate | null
  templates?: AgentTemplate[]
  onHide: () => void
  onSave: (
    name: LocalizedString,
    description: LocalizedString,
    templateId: string
  ) => void
}

const AddAgentDialog: React.FC<AddAgentDialogProps> = memo(
  ({ visible, agentTemplate, templates = [], onHide, onSave }) => {
    const { t } = useTranslation()
    const appState = useAppState()

    const {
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
      handleSave,
      handleOk,
      handleDiscard,
      resetForm,
    } = useAddAgentDialog({
      agentTemplate,
      onSave,
      onHide,
    })

    const bundleHelperNames = useMemo(() => {
      if (!agentTemplate) {
        return []
      }

      return getBundleHelperTemplateIds(agentTemplate.id).map(
        (helperTemplateId) => {
          const helperTemplate = templates.find(
            (template) => template.id === helperTemplateId
          )
          return (
            getLocalizedValue(
              helperTemplate?.name ?? {},
              appState.contentLanguage
            ) || helperTemplateId
          )
        }
      )
    }, [agentTemplate, templates, appState.contentLanguage])

    const renderStepContent = () => {
      switch (step) {
        case 'form':
          return (
            <FormStep
              agentId={agentId}
              agentIdLocked={agentIdLocked}
              setAgentId={setAgentId}
              agentName={agentName}
              setUserPrompt={setUserPrompt}
              setAgentName={setAgentName}
              description={description}
              userPrompt={userPrompt}
              templatePrompt={templatePrompt}
              setDescription={setDescription}
              bundleHelperNames={bundleHelperNames}
              onDiscard={handleDiscard}
              onSave={handleSave}
            />
          )
        case 'loading':
          return (
            <LoadingStep
              agentName={agentName}
              progress={progress}
              onDiscard={handleDiscard}
            />
          )
        case 'success':
          return <SuccessStep onOk={handleOk} />
        case 'error':
          return <ErrorStep onOk={handleOk} errorMessage={errorMessage} />
        default:
          return null
      }
    }

    const getDialogTitle = () => {
      return t('add_agent')
    }

    return (
      <Dialog
        visible={visible}
        onHide={onHide}
        header={getDialogTitle()}
        className="add-agent-dialog"
        style={{ width: '80vw', maxWidth: '900px' }}
        modal
        closable={step === 'form'}
        onShow={resetForm}
      >
        {renderStepContent()}
      </Dialog>
    )
  }
)

export default AddAgentDialog
