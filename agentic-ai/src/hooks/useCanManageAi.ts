import { useIamScopesState } from '../contexts/IamScopesContext'
import { canManageAi } from '../utils/manageAccess'

export const useCanManageAi = (): boolean => canManageAi(useIamScopesState())
