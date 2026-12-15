import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams, useSearchParams } from 'react-router'
import { Controller, useForm } from 'react-hook-form'
import {
  Editor,
  InputText,
  PrimaryButton,
  SecondaryButton,
  SectionBox,
  Tabs,
  useToast,
  type TabItem,
} from '@emporix/component-library'

import HeaderSection from '../components/shared/HeaderSection'
import FormGrid from '../components/shared/FormGrid'
import AssetsViewer from '../components/shared/AssetsViewer'
import MediaAssetUpload from '../components/shared/MediaAssetUpload'
import useMixinsForm, {
  MIXINS_LOADING_TAB_ID,
} from '../components/mixins/useMixinsForm'
import type { MixinsFormMetadata } from '../components/mixins/helpers'
import { getApiErrorDetails, makeCall } from '../helpers/api'
import { useUIBlocker } from '../context/UIBlcoker'
import { usePermissions } from '../context/PermissionsProvider'
import { useRefresh } from '../context/RefreshValuesProvider'
import { useBrandsApi } from '../hooks/api/brands'
import { useMediaAssets } from '../hooks/api/mediaAssets'
import useCustomNavigate from '../hooks/useCustomNavigate'
import { useTabs } from '../hooks/useTabs'
import { MediaRefIdType, type Asset } from '../models/Assets.model'
import {
  createBrandForm,
  toBrandMixinPayload,
  toBrandPayload,
  type Brand,
  type BrandFormFields,
} from '../models/Brand.model'
import type { Mixins } from '../models/Mixins.model'
import { SchemaType } from '../models/Schema.model'
import { EmployeeDomains } from '../configs/accessControls'
import { brandDetailPath, listPath } from '../constants/paths'
import styles from './BrandPage.module.scss'

const TABS = ['details', 'media']

const BrandPage = () => {
  const { t } = useTranslation()
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const { navigate } = useCustomNavigate()
  const { showSuccess, showError } = useToast()
  const { blockPanel } = useUIBlocker()
  const { hasPermission } = usePermissions()
  const canManage = hasPermission(EmployeeDomains.BRANDS_MANAGER)
  const { refresh, setRefreshValue } = useRefresh()
  const { getAllAssetsForId } = useMediaAssets()
  const { getBrand, createBrand, updateBrand } = useBrandsApi()

  const [brand, setBrand] = useState<Brand>()
  const [assets, setAssets] = useState<Asset[]>([])
  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty, isValid },
  } = useForm<BrandFormFields>({
    mode: 'onChange',
    defaultValues: createBrandForm(),
  })

  useEffect(() => {
    if (!id) {
      return
    }

    void (async () => {
      try {
        const fetched = await makeCall(() => getBrand(id), blockPanel)
        setBrand(fetched)
        reset(createBrandForm(fetched))
      } catch (e: unknown) {
        showError(t('brands.toasts.errorFetch'), getApiErrorDetails(e))
        navigate(listPath(), { replace: true })
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    if (!id) {
      return
    }

    void (async () => {
      try {
        setAssets(await getAllAssetsForId(id))
      } catch {
        // Assets are supplementary — the details tab stays usable without them.
        setAssets([])
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, refresh])

  const submit = async (data: BrandFormFields) => {
    const payload = toBrandPayload(brand, data)

    try {
      if (id) {
        const updated = await makeCall(() => updateBrand(payload), blockPanel)
        setBrand(updated)
        reset(createBrandForm(updated))
        showSuccess(t('brands.toasts.successUpdate'))
        return
      }

      const created = await makeCall(() => createBrand(payload), blockPanel)
      showSuccess(t('brands.toasts.successCreate'))
      if (created.id) {
        navigate(brandDetailPath(created.id), { replace: true })
      }
    } catch (e: unknown) {
      showError(
        t(id ? 'brands.toasts.errorUpdate' : 'brands.toasts.errorCreate'),
        getApiErrorDetails(e)
      )
    }
  }

  // Latest closure, so `useMixinsForm` keeps a stable `onEdit`.
  const saveMixinRef = useRef<
    (data: Mixins, metadata: MixinsFormMetadata) => Promise<void>
  >(async () => undefined)
  saveMixinRef.current = async (data, { key, url }) => {
    if (!brand) return
    try {
      const updated = await makeCall(
        () => updateBrand(toBrandMixinPayload(brand, key, data, url)),
        blockPanel
      )
      setBrand(updated)
      // New version and mixins; unsaved edits in the details form stay.
      reset(createBrandForm(updated), {
        keepDirtyValues: true,
        keepDirty: true,
      })
      showSuccess(t('brands.toasts.successUpdate'))
    } catch (e: unknown) {
      showError(t('brands.toasts.errorUpdate'), getApiErrorDetails(e))
    }
  }

  const { loadMixins, mixinsTabs, isMixinsLoading } = useMixinsForm({
    type: SchemaType.BRAND,
    onEdit: (data, metadata) => saveMixinRef.current(data, metadata),
    managerPermissions: canManage,
  })

  // Reload mixin tabs only when their data changes, so saving the details
  // does not discard unsaved edits in a mixin tab.
  const mixinsKey = brand
    ? JSON.stringify([
        brand.id,
        brand.mixins ?? {},
        brand.metadata?.mixins ?? {},
      ])
    : undefined

  useEffect(() => {
    if (!brand) return
    void loadMixins(brand.metadata?.mixins ?? {}, brand.mixins ?? {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mixinsKey])

  // Mixins belong to a saved brand, as in MD.
  const shownMixinsTabs = useMemo(
    () => (id ? mixinsTabs : []),
    [id, mixinsTabs]
  )
  const tabIds = useMemo(
    () => [...TABS, ...shownMixinsTabs.map((tab) => tab.id)],
    [shownMixinsTabs]
  )
  const { activeTab, onTabChange } = useTabs(tabIds, true)

  // While mixins (re)load, a `?tab=<mixin>` URL has no matching tab yet:
  // keep the loading placeholder selected instead of jumping to the details.
  const urlTab = searchParams.get('tab')
  const activeTabId =
    isMixinsLoading && urlTab && !tabIds.includes(urlTab)
      ? MIXINS_LOADING_TAB_ID
      : (activeTab ?? TABS[0])

  const tabs = useMemo<TabItem[]>(
    () => [
      {
        id: 'details',
        label: t('brands.tabs.details'),
        content: (
          <SectionBox className={styles.section}>
            <FormGrid>
              <Controller
                name="name"
                control={control}
                rules={{ required: true }}
                render={({ field, fieldState }) => (
                  <InputText
                    label={t('brands.dialog.name')}
                    required
                    value={field.value}
                    onChange={(event) => field.onChange(event.target.value)}
                    disabled={!canManage}
                    error={
                      fieldState.error ? t('global.fieldRequired') : undefined
                    }
                    data-testid="brand-name"
                  />
                )}
              />
              <Controller
                name="description"
                control={control}
                rules={{ required: true }}
                render={({ field, fieldState }) => (
                  <Editor
                    label={t('brands.dialog.desc')}
                    required
                    value={field.value}
                    onTextChange={(event) =>
                      field.onChange(event.htmlValue ?? '')
                    }
                    readOnly={!canManage}
                    error={
                      fieldState.error ? t('global.fieldRequired') : undefined
                    }
                    data-testid="brand-description"
                  />
                )}
              />
            </FormGrid>
          </SectionBox>
        ),
      },
      {
        id: 'media',
        label: t('brands.tabs.media'),
        // Assets hang off a persisted brand id. Keep the tab visible but
        // disabled until the brand has been created (matches MD TabPanel).
        disabled: !id,
        content: id ? (
          <>
            <AssetsViewer
              assets={assets}
              refresh={setRefreshValue}
              managerPermissions={canManage}
              className={styles.section}
            />
            <MediaAssetUpload
              type={MediaRefIdType.BRAND}
              id={id}
              refresh={setRefreshValue}
              managerPermissions={canManage}
              multiple={false}
              currentAsset={assets.length === 0 ? undefined : assets[0]}
            />
          </>
        ) : null,
      },
      ...shownMixinsTabs,
    ],
    [assets, canManage, control, id, setRefreshValue, shownMixinsTabs, t]
  )

  return (
    <>
      <HeaderSection
        title={t('brands.singular')}
        subtitle={id ? brand?.name : undefined}
        backTo={() => navigate(listPath())}
        moduleActions={
          <div className={styles.actions}>
            <SecondaryButton
              disabled={!isDirty || !canManage}
              onClick={() => reset()}
            >
              {t('global.discard')}
            </SecondaryButton>
            <PrimaryButton
              disabled={!isDirty || !isValid || !canManage}
              onClick={handleSubmit(submit)}
            >
              {t('global.save')}
            </PrimaryButton>
          </div>
        }
      />
      <Tabs
        scrollable
        keepMounted
        tabs={tabs}
        activeTabId={activeTabId}
        onTabChange={onTabChange}
        data-testid="brand-tabs"
      />
    </>
  )
}

export default BrandPage
