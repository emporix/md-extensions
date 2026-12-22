import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '../contexts/ToastContext'
import { formatApiError } from '../utils/errorHelpers'
import {
  applyEnableToggle,
  type EnableToggleOutcome,
} from '../utils/enableToggle'

type UseDetailEnableToggleOptions = {
  /** The value the switch shows now. */
  readonly enabled: boolean
  /** Stores the value the switch shows; it does not reload the entity. */
  readonly onEnabledChange: (enabled: boolean) => void
  readonly patch: (enabled: boolean, force: boolean) => Promise<unknown>
  readonly allowForce?: boolean
}

/**
 * The enable switch of a detail page: the change is saved at once with
 * `PATCH /enabled`, the form around it keeps its unsaved edits, and a
 * rejected change puts the switch back.
 */
export const useDetailEnableToggle = ({
  enabled,
  onEnabledChange,
  patch,
  allowForce = false,
}: UseDetailEnableToggleOptions) => {
  const { t } = useTranslation()
  const { showSuccess, showError } = useToast()
  const [toggling, setToggling] = useState(false)
  const [forceConfirmVisible, setForceConfirmVisible] = useState(false)

  const settle = useCallback(
    (outcome: EnableToggleOutcome) => {
      onEnabledChange(outcome.enabled)
      if (outcome.status === 'saved') {
        showSuccess(
          t(
            outcome.enabled
              ? 'detail_status_activated'
              : 'detail_status_deactivated'
          )
        )
      } else if (outcome.status === 'needsForce') {
        setForceConfirmVisible(true)
      } else {
        showError(
          t('detail_status_change_failed', {
            message: formatApiError(outcome.error, String(outcome.error)),
          })
        )
      }
    },
    [onEnabledChange, showError, showSuccess, t]
  )

  const toggle = useCallback(
    async (next: boolean) => {
      const previous = enabled
      onEnabledChange(next)
      setToggling(true)
      try {
        settle(await applyEnableToggle(previous, next, patch, { allowForce }))
      } finally {
        setToggling(false)
      }
    },
    [allowForce, enabled, onEnabledChange, patch, settle]
  )

  const confirmForce = useCallback(async () => {
    setForceConfirmVisible(false)
    onEnabledChange(false)
    setToggling(true)
    try {
      settle(
        await applyEnableToggle(true, false, patch, {
          allowForce,
          force: true,
        })
      )
    } finally {
      setToggling(false)
    }
  }, [allowForce, onEnabledChange, patch, settle])

  const cancelForce = useCallback(() => {
    setForceConfirmVisible(false)
  }, [])

  return { toggling, toggle, forceConfirmVisible, confirmForce, cancelForce }
}
