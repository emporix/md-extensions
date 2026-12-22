import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Button } from 'primereact/button'
import { Message } from 'primereact/message'
import { ProgressSpinner } from 'primereact/progressspinner'
import { Token } from '../../types/Token'
import { useAppState } from '../../contexts/AppStateContext'
import { getToken } from '../../services/tokensService'
import { getEntityLoadErrorMessage } from '../../utils/errorHelpers'
import { createEmptyToken } from '../../utils/tokenHelpers'
import { useTokenConfig } from '../../hooks/useTokenConfig'
import { useListReturnSearch } from '../../hooks/useListQuery'
import { useCanManageAi } from '../../hooks/useCanManageAi'
import ReadOnlyForm from '../shared/ReadOnlyForm'
import { TokenGeneralSection } from './TokenGeneralSection'
import { TokenDetailSection } from './TokenDetailSection'

const TokenDetailPage: React.FC = () => {
  const appState = useAppState()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const listReturnSearch = useListReturnSearch()
  const canManage = useCanManageAi()
  const location = useLocation()
  const { tokenId } = useParams<{ tokenId: string }>()
  const isCreating = location.pathname.endsWith('/add')

  const [token, setToken] = useState<Token | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isCreating) {
      setToken(createEmptyToken())
      setError(null)
      setLoading(false)
      return
    }

    if (!tokenId) {
      setError(t('token_not_found'))
      setToken(null)
      setLoading(false)
      return
    }

    let cancelled = false

    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const fetchedToken = await getToken(appState, tokenId)
        if (cancelled) return

        setToken(fetchedToken)
      } catch (err) {
        if (!cancelled) {
          setError(
            getEntityLoadErrorMessage(
              err,
              {
                notFoundKey: 'token_not_found',
                errorKey: 'error_loading_token',
              },
              t
            )
          )
          setToken(null)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [appState, isCreating, t, tokenId])

  const handleNavigateBack = useCallback(() => {
    void navigate({ pathname: '/tokens', search: listReturnSearch })
  }, [listReturnSearch, navigate])

  const handleSaveSuccess = useCallback(
    async (savedId: string) => {
      const id = savedId.trim()
      if (!id) {
        return
      }

      if (isCreating) {
        void navigate(
          {
            pathname: `/tokens/${encodeURIComponent(id)}/edit`,
            search: listReturnSearch,
          },
          { replace: true }
        )
        return
      }

      try {
        const fetchedToken = await getToken(appState, id)
        setToken(fetchedToken)
      } catch (err) {
        console.error(err)
      }
    },
    [appState, isCreating, listReturnSearch, navigate]
  )

  const { state, saving, updateField, handleSave, isFormValid, isDirty } =
    useTokenConfig({
      token,
      isCreating,
      onSave: handleSaveSuccess,
    })

  const tokenDisplayName = useMemo(() => {
    if (state.tokenName.trim()) {
      return state.tokenName
    }
    return isCreating ? t('new_token') : state.tokenId || t('new_token')
  }, [isCreating, state.tokenId, state.tokenName, t])

  if (loading) {
    return (
      <div className="token-detail-page">
        <div className="token-detail-loading">
          <ProgressSpinner />
          <p>{t('loading_tokens')}</p>
        </div>
      </div>
    )
  }

  if (error || !token) {
    return (
      <div className="token-detail-page">
        <div className="token-detail-sticky-header">
          <div className="token-detail-header">
            <div className="token-detail-header-left">
              <button
                type="button"
                onClick={handleNavigateBack}
                className="details-back-button"
                aria-label={t('back_to_tokens')}
              >
                <i className="pi pi-arrow-left" />
              </button>
              <span className="token-detail-title-label page-title">
                {t('token')}
              </span>
            </div>
          </div>
        </div>
        <Message
          severity="error"
          text={error ?? t('token_not_found')}
          className="token-detail-error-message"
        />
      </div>
    )
  }

  return (
    <div className="token-detail-page">
      <div className="token-detail-sticky-header">
        <div className="token-detail-header">
          <div className="token-detail-header-main">
            <div className="token-detail-header-left">
              <button
                type="button"
                onClick={handleNavigateBack}
                className="details-back-button"
                aria-label={t('back_to_tokens')}
              >
                <i className="pi pi-arrow-left" />
              </button>
              <h1 className="token-detail-title page-title">
                <span className="token-detail-title-text">
                  <span className="token-detail-title-prefix">
                    {t('token')}{' '}
                  </span>
                  <span className="token-detail-title-name">
                    {tokenDisplayName}
                  </span>
                </span>
              </h1>
            </div>
            <p className="token-detail-subtitle">
              {t('token_detail_subtitle')}
            </p>
          </div>
          <div className="token-detail-header-right">
            <Button
              type="button"
              label={t('save')}
              className="token-detail-save-btn"
              tooltip={
                canManage ? undefined : t('read_only_manage_scope_required')
              }
              tooltipOptions={{ showOnDisabled: true, position: 'bottom' }}
              onClick={() => handleSave()}
              disabled={!canManage || saving || !isFormValid || !isDirty}
              loading={saving}
            />
          </div>
        </div>
      </div>

      <div className="token-detail-content">
        <ReadOnlyForm id="tokenDetail" readOnly={!canManage}>
          <TokenDetailSection titleKey="general">
            <TokenGeneralSection
              tokenId={state.tokenId}
              tokenName={state.tokenName}
              tokenValue={state.tokenValue}
              isEditing={!isCreating && !!token.id}
              onFieldChange={updateField}
            />
          </TokenDetailSection>
        </ReadOnlyForm>
      </div>
    </div>
  )
}

export default TokenDetailPage
