import { ReactNode, useMemo } from 'react'
import { BackButton } from '@emporix/component-library'
import { useLocation, useSearchParams } from 'react-router'
import useCustomNavigate from '../../hooks/useCustomNavigate'
import { isHostBackTo, isRemoteBackTo } from '../../helpers/backTo'
import styles from './HeaderSection.module.scss'

type HeaderProps = {
  readonly title: string | ReactNode
  readonly subtitle?: string | ReactNode
  readonly backTo?: string | (() => void)
  readonly moduleActions?: ReactNode | boolean
  readonly children?: ReactNode | ReactNode[]
}

const HeaderSection = ({
  title,
  subtitle,
  backTo,
  moduleActions,
  children,
}: HeaderProps) => {
  const { navigate } = useCustomNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const handleBackClick = useMemo(() => {
    if (typeof backTo === 'function') {
      return backTo
    }
    const paramBackTo = searchParams.get('backTo')
    // A screen of another module (for example the returns wizard) is left for
    // with a full navigation; this remote's router cannot reach it.
    if (paramBackTo && isHostBackTo(paramBackTo)) {
      return () => window.location.assign(paramBackTo)
    }
    // Any other site in backTo is ignored: Back then goes where it always does.
    if (paramBackTo && isRemoteBackTo(paramBackTo)) {
      return () => navigate(paramBackTo)
    }
    if (typeof backTo === 'string') {
      return () => navigate(backTo)
    }
    return undefined
  }, [backTo, location.search, navigate, searchParams])

  return (
    <div className={styles.headerSection}>
      <div className={styles.headerRow}>
        {handleBackClick && <BackButton onClick={handleBackClick} />}
        <div className={styles.titleRow}>
          <h1 className={styles.moduleTitle}>{title}</h1>
          {subtitle && <h1 className={styles.highlightText}>{subtitle}</h1>}
        </div>
        {moduleActions && <div className={styles.actions}>{moduleActions}</div>}
      </div>
      {children && <div className={styles.content}>{children}</div>}
    </div>
  )
}

export default HeaderSection
