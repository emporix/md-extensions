import React from 'react'
import { useTranslation } from 'react-i18next'
import { ProgressSpinner } from 'primereact/progressspinner'
import { Message } from 'primereact/message'
import { Button } from 'primereact/button'
import { ConfirmDialog } from './ConfirmDialog'

interface BasePageProps {
  loading: boolean
  error: string | null
  title: React.ReactNode

  addButtonLabel?: string
  onAdd?: () => void
  /** Shows Add disabled with this title, e.g. without `ai.agent_manage`. */
  addDisabledTitle?: string

  refreshButtonLabel?: string
  onRefresh?: () => void

  backButtonLabel?: string
  onBack?: () => void
  children: React.ReactNode

  importButtonIcon?: string
  onImport?: () => void
  importButtonTitle?: string

  deleteConfirmVisible?: boolean
  deleteConfirmTitle?: string
  deleteConfirmMessage?: string
  onDeleteConfirm?: () => void
  onDeleteCancel?: () => void

  className?: string
  maxWidth?: string
}

export const BasePage: React.FC<BasePageProps> = ({
  loading,
  error,
  title,
  addButtonLabel,
  onAdd,
  addDisabledTitle,
  refreshButtonLabel,
  onRefresh,
  backButtonLabel,
  onBack,
  children,
  importButtonIcon,
  onImport,
  importButtonTitle,
  deleteConfirmVisible = false,
  deleteConfirmTitle,
  deleteConfirmMessage,
  onDeleteConfirm,
  onDeleteCancel,
  className = '',
}) => {
  const { t } = useTranslation()

  if (loading) {
    return (
      <div className={`${className}-page p-6`}>
        <div className="flex justify-center items-center min-h-[200px]">
          <ProgressSpinner />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`${className}-page p-6`}>
        <Message severity="error" text={error} />
      </div>
    )
  }

  const titleWithBackButton = onBack ? (
    <div className="details-title-with-back">
      <button
        onClick={onBack}
        className="details-back-button"
        aria-label={backButtonLabel}
      >
        <i className="pi pi-arrow-left" />
      </button>
      <span className="details-title-text page-title">{title}</span>
    </div>
  ) : (
    title
  )

  return (
    <div className={`${className}-page base-page-container`}>
      <div className="base-page-header">
        <h1 className="page-title">{titleWithBackButton}</h1>
        <div className="base-page-actions">
          {onImport && importButtonIcon && (
            <button
              className="import-action-button"
              onClick={onImport}
              title={importButtonTitle}
              aria-label={importButtonTitle}
            >
              <i className={importButtonIcon}></i>
            </button>
          )}
          {onRefresh && refreshButtonLabel && (
            <Button
              label={refreshButtonLabel}
              icon="pi pi-refresh"
              onClick={onRefresh}
            />
          )}
          {onAdd && addButtonLabel && (
            <span title={addDisabledTitle}>
              <Button
                label={addButtonLabel}
                icon="pi pi-plus"
                onClick={onAdd}
                disabled={!!addDisabledTitle}
                data-testid={`${className || 'list'}-addButton`}
              />
            </span>
          )}
        </div>
      </div>

      {children}

      {deleteConfirmVisible && onDeleteConfirm && onDeleteCancel && (
        <ConfirmDialog
          visible={deleteConfirmVisible}
          title={deleteConfirmTitle || t('confirm_delete', 'Confirm Delete')}
          message={
            deleteConfirmMessage ||
            t(
              'are_you_sure_delete',
              'Are you sure you want to delete this item?'
            )
          }
          onConfirm={onDeleteConfirm}
          onHide={onDeleteCancel}
        />
      )}
    </div>
  )
}

export default BasePage
