import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Checkbox, InputText } from '@emporix/component-library'

import styles from './OrderCustomerFilter.module.scss'

interface OrderCustomerFilterProps {
  /** The customer-name filter as the table holds it. */
  readonly name: string
  readonly anonymousOnly: boolean
  /** False while a customer or a picked order already narrows the list. */
  readonly canFilterAnonymous: boolean
  readonly onNameChange: (name: string | null) => void
  readonly onAnonymousChange: (anonymousOnly: boolean) => void
}

/**
 * The Customer column filter of the Orders step: a small panel with a
 * customer-name field and an "only anonymous orders" switch. A typed name goes
 * to the table at once; the table applies it after its own filter delay, as
 * for the other columns.
 */
const OrderCustomerFilter = ({
  name,
  anonymousOnly,
  canFilterAnonymous,
  onNameChange,
  onAnonymousChange,
}: OrderCustomerFilterProps) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(name)
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0 })
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const openPanel = () => {
    // Start from the name the table applies now.
    setDraft(name)
    setOpen(true)
  }

  // The panel is rendered in the body, so the table's scroll box cannot clip
  // it; it follows the field when the page scrolls or resizes.
  const placePanel = () => {
    const rect = triggerRef.current?.getBoundingClientRect()
    if (rect) {
      // As wide as the field; the stylesheet keeps a minimum for narrow columns.
      setPosition({ top: rect.bottom + 4, left: rect.left, width: rect.width })
    }
  }

  useLayoutEffect(() => {
    if (open) {
      placePanel()
    }
  }, [open])

  // Keyboard users land on the first control they can use.
  useEffect(() => {
    if (!open) {
      return
    }
    const frame = window.requestAnimationFrame(() => {
      const panel = panelRef.current
      const control = panel?.querySelector<HTMLElement>('input:not([disabled])')
      ;(control ?? panel)?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => {
    if (!open) {
      return
    }
    const closeOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        !panelRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        setOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    window.addEventListener('scroll', placePanel, true)
    window.addEventListener('resize', placePanel)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
      window.removeEventListener('scroll', placePanel, true)
      window.removeEventListener('resize', placePanel)
    }
  }, [open])

  // Tabbing out of the panel closes it.
  const closeOnFocusOut = (event: React.FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null
    if (
      next &&
      !panelRef.current?.contains(next) &&
      !triggerRef.current?.contains(next)
    ) {
      setOpen(false)
    }
  }

  const summary = anonymousOnly ? t('returns.create.orders.anonymous') : name

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`p-component ${styles.trigger}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('returns.create.orders.customerFilter')}
        onClick={() => (open ? setOpen(false) : openPanel())}
        data-testid="customer-filter-trigger"
      >
        <span className={styles.summary}>{summary}</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={t('returns.create.orders.customerFilter')}
            tabIndex={-1}
            onBlur={closeOnFocusOut}
            className={styles.panel}
            style={{
              top: position.top,
              left: position.left,
              width: position.width || undefined,
            }}
            data-testid="customer-filter-panel"
          >
            <InputText
              label={t('returns.create.orders.customerName')}
              value={anonymousOnly ? '' : draft}
              disabled={anonymousOnly}
              onChange={(event) => {
                const next = event.target.value
                setDraft(next)
                onNameChange(next.trim() === '' ? null : next)
              }}
              data-testid="customer-filter-name"
            />
            <div className={styles.option}>
              <Checkbox
                inputId="customer-filter-anonymous"
                checked={anonymousOnly}
                disabled={!canFilterAnonymous}
                onChange={(event) => onAnonymousChange(event.checked)}
                data-testid="customer-filter-anonymous"
              />
              <label htmlFor="customer-filter-anonymous">
                {t('returns.create.orders.anonymousOnly')}
              </label>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}

export default OrderCustomerFilter
