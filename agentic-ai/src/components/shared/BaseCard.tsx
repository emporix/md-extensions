import React, { useState, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from 'primereact/card'
import { InputSwitch } from 'primereact/inputswitch'
import { Badge } from 'primereact/badge'

export interface CardAction {
  icon?: string
  label: string
  onClick: (e: React.MouseEvent) => void
  disabled?: boolean
  title?: string
  className?: string
  /** Disabled, with the read-only hint, when the user cannot manage AI entities. */
  requiresManage?: boolean
}

export interface BaseCardProps {
  id?: string
  className?: string
  icon: React.ReactNode
  badge?: string | string[]
  title: string
  description: string | React.ReactNode
  enabled?: boolean
  actions?: CardAction[]
  onToggleActive?: (id: string, enabled: boolean) => void | Promise<void>
  onClick?: () => void
  switchDisabled?: boolean
  switchDisabledTitle?: string
  children?: React.ReactNode
  headerContent?: React.ReactNode
  contentBadges?: React.ReactNode
  showStatusDot?: boolean
  /** False makes the switch and every `requiresManage` action read-only. */
  canManage?: boolean
}

export const ENABLED_CARD_CLASS = 'card-enabled'

const BaseCard: React.FC<BaseCardProps> = ({
  id,
  className = 'custom-agent-card',
  icon,
  badge,
  title,
  description,
  enabled = false,
  actions = [],
  onToggleActive,
  onClick,
  switchDisabled = false,
  switchDisabledTitle,
  children,
  headerContent,
  contentBadges,
  showStatusDot = false,
  canManage = true,
}) => {
  const { t } = useTranslation()
  const [isActive, setIsActive] = useState(enabled)
  const [isToggling, setIsToggling] = useState(false)

  useEffect(() => {
    setIsActive(enabled)
  }, [enabled])

  const handleToggleActive = useCallback(
    async (newEnabled: boolean) => {
      if (!onToggleActive || !id) return

      setIsToggling(true)
      try {
        setIsActive(newEnabled)
        await onToggleActive(id, newEnabled)
      } catch (error) {
        console.error(error)
        setIsActive(!newEnabled)
      } finally {
        setIsToggling(false)
      }
    },
    [id, onToggleActive]
  )

  const renderBadge = () => {
    if (!badge) return null

    if (Array.isArray(badge)) {
      return badge.map((b, idx) => (
        <Badge value={b} key={idx} className="agent-tag-badge" />
      ))
    }

    return <Badge value={badge} className="agent-tag-badge" />
  }

  const statusLabel = isActive ? t('active') : t('inactive')
  const readOnlyTitle = t('read_only_manage_scope_required')
  const switchHint = switchDisabled ? switchDisabledTitle : undefined
  const switchTitle = canManage ? switchHint : readOnlyTitle
  const highlightEnabled = isActive && !!onToggleActive && !showStatusDot

  const cardHeader = (
    <div className="custom-agent-card-header">
      <div className="card-header-left">
        <div className="agent-icon">{icon}</div>
        {headerContent && (
          <div className="header-content-wrapper">{headerContent}</div>
        )}
      </div>
      {(onToggleActive || showStatusDot) && (
        <div className="card-header-right" onClick={(e) => e.stopPropagation()}>
          {showStatusDot ? (
            <div className="status-dot-indicator">
              <span
                className={`status-dot ${isActive ? 'status-dot-active' : 'status-dot-inactive'}`}
              ></span>
              <span className="status-label">{statusLabel}</span>
            </div>
          ) : (
            <div className="switch-with-label" title={switchTitle}>
              <InputSwitch
                checked={isActive}
                onChange={(e) => handleToggleActive(e.value)}
                className="agent-switch"
                disabled={isToggling || switchDisabled || !canManage}
              />
              <span className="switch-label">{statusLabel}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )

  const cardFooter = (
    <div className="custom-agent-card-footer">
      {children && <div className="card-children-wrapper">{children}</div>}

      <div className="card-actions-row">
        {actions.map((action, index) => {
          const blocked = !!action.requiresManage && !canManage
          return (
            <button
              key={index}
              type="button"
              className={`text-button ${action.className || ''}`}
              onClick={(e) => {
                e.stopPropagation()
                action.onClick(e)
              }}
              disabled={action.disabled || blocked}
              title={blocked ? readOnlyTitle : action.title}
            >
              {action.icon && <i className={action.icon}></i>}
              {action.className !== 'remove-button' &&
                action.className !== 'export-button' &&
                action.label}
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <div title={id ? `ID: ${id}` : undefined}>
      <Card
        className={[
          className,
          onClick ? 'clickable-card' : '',
          highlightEnabled ? ENABLED_CARD_CLASS : '',
        ]
          .filter(Boolean)
          .join(' ')}
        header={cardHeader}
        footer={cardFooter}
        onClick={onClick}
      >
        <div className="agent-content">
          <h3 className="agent-name">{title}</h3>
          <p className="agent-description">{description}</p>
          <div className="agent-tags">{contentBadges || renderBadge()}</div>
        </div>
      </Card>
    </div>
  )
}

export default BaseCard
