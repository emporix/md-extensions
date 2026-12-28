import { useFeatureToggles } from '../context/FeatureTogglesProvider'
import { CUSTOM_INSTANCE_RESTRICTIONS_FEATURE_TOGGLE } from '../configs/customInstanceRestrictions.config'

/** Off for a missing toggle, while loading, and when loading failed. */
export const useCustomInstanceRestrictionsToggle = (): boolean =>
  useFeatureToggles().isToggleValid(CUSTOM_INSTANCE_RESTRICTIONS_FEATURE_TOGGLE)
