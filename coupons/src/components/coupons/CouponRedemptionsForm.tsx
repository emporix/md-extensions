import { useTranslation } from 'react-i18next'
import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { InputNumber } from '@emporix/component-library'
import useCouponPermissions from '../../hooks/useCouponPermissions'
import { CouponFormFields } from '../../helpers/couponForm.helpers'
import { allowsAnonymousRedemption } from '../../helpers/couponRestrictions.helpers'
import { validateRedemptionLimit } from '../../helpers/couponValidation.helpers'
import { getCouponFieldErrorText } from '../../helpers/couponErrors.helpers'
import styles from './Coupons.module.scss'

const KEY = 'coupons.edit.tab.rules.redemptions'

/**
 * An empty input is unlimited (`-1` in the API). The per-customer limit is not
 * allowed on coupons anonymous users can redeem, so it is disabled and shown
 * empty for those audiences; the stored value comes back when the audience is
 * switched to registered or specific customers.
 */
const CouponRedemptionsForm = () => {
  const { t, i18n } = useTranslation()
  const { control } = useFormContext<CouponFormFields>()
  const appliesTo = useWatch({ control, name: 'appliesTo' })
  const { canManage } = useCouponPermissions()
  const isPerCustomerBlocked = allowsAnonymousRedemption(appliesTo)

  return (
    <div className={styles.innerGrid}>
      <Controller
        name="maxRedemptions"
        control={control}
        rules={{ validate: validateRedemptionLimit }}
        render={({ field, fieldState }) => (
          <div className={styles.redemptionField}>
            <InputNumber
              inputId="coupon-max-redemptions"
              label={t(`${KEY}.maxRedemptions`)}
              placeholder={t(`${KEY}.unlimited`)}
              error={getCouponFieldErrorText(fieldState.error, t)}
              readOnly={!canManage}
              data-testid="max-redemptions-input"
              locale={i18n.language}
              useGrouping={false}
              maxFractionDigits={0}
              min={0}
              value={field.value ?? null}
              onChange={(event) => field.onChange(event.value)}
              onBlur={field.onBlur}
            />
            <small className={styles.hint}>
              {t(`${KEY}.maxRedemptionsHint`)}
            </small>
          </div>
        )}
      />
      <Controller
        name="maxRedemptionsPerCustomer"
        control={control}
        rules={{
          validate: (value, form) =>
            allowsAnonymousRedemption(form.appliesTo)
              ? true
              : validateRedemptionLimit(value),
        }}
        render={({ field, fieldState }) => (
          <div className={styles.redemptionField}>
            <InputNumber
              inputId="coupon-max-redemptions-per-customer"
              label={t(`${KEY}.maxRedemptionsPerCustomer`)}
              placeholder={t(`${KEY}.unlimited`)}
              error={getCouponFieldErrorText(fieldState.error, t)}
              readOnly={!canManage}
              disabled={isPerCustomerBlocked}
              data-testid="max-redemptions-per-customer-input"
              locale={i18n.language}
              useGrouping={false}
              maxFractionDigits={0}
              min={0}
              value={isPerCustomerBlocked ? null : (field.value ?? null)}
              onChange={(event) => field.onChange(event.value)}
              onBlur={field.onBlur}
            />
            <small className={styles.hint}>
              {t(
                isPerCustomerBlocked
                  ? `${KEY}.perCustomerAnonymousHint`
                  : `${KEY}.maxRedemptionsPerCustomerHint`
              )}
            </small>
          </div>
        )}
      />
    </div>
  )
}

export default CouponRedemptionsForm
