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
}

const StatusSwitch = ({
  testId,
  enabled,
  canManage,
  onToggle,
  disabled = false,
  disabledTitle,
  className = 'ai-list-status',
}: StatusSwitchProps) => {
  const { t } = useTranslation()
  const label = enabled ? t('active') : t('inactive')
  const readOnly = !canManage || !onToggle
  const title = !canManage
    ? t('read_only_manage_scope_required')
    : disabled
      ? disabledTitle
      : undefined

  return (
    <span
      role="presentation"
      className={`${className} switch-with-label`}
      title={title}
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
      <span className="switch-label">{label}</span>
    </span>
  )
}

export default StatusSwitch
