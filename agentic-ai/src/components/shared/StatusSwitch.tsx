import { useTranslation } from 'react-i18next'
import { InputSwitch } from 'primereact/inputswitch'

type StatusSwitchProps = {
  readonly testId: string
  readonly enabled: boolean
  readonly canManage: boolean
  readonly onToggle?: (enabled: boolean) => void
  readonly disabled?: boolean
  readonly disabledTitle?: string
  readonly className?: string
  /** Show Active / Inactive next to the switch; off where a status column already says it. */
  readonly showLabel?: boolean
}

const StatusSwitch = ({
  testId,
  enabled,
  canManage,
  onToggle,
  disabled = false,
  disabledTitle,
  className = '',
  showLabel = true,
}: StatusSwitchProps) => {
  const { t } = useTranslation()
  const label = enabled ? t('active') : t('inactive')
  const readOnly = !canManage || !onToggle
  const title = (): string | undefined => {
    if (!canManage) {
      return t('read_only_manage_scope_required')
    }
    if (disabled) {
      return disabledTitle
    }
    // Without the label next to it, the switch names its state on hover.
    return showLabel ? undefined : label
  }

  return (
    <span
      role="presentation"
      className={[className, 'switch-with-label'].filter(Boolean).join(' ')}
      title={title()}
      onClick={(event) => event.stopPropagation()}
    >
      <InputSwitch
        checked={enabled}
        className="agent-switch"
        disabled={readOnly || disabled}
        data-testid={testId}
        aria-label={label}
        onChange={(event) => onToggle?.(!!event.value)}
      />
      {showLabel && <span className="switch-label">{label}</span>}
    </span>
  )
}

export default StatusSwitch
