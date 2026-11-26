import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useAppSelector } from '@/app/hooks'
import { ROLE_LABELS, selectRole } from '@/features/session/sessionSlice'
import { isNotFound } from '@/shared/api/baseApi'
import { useUnsavedChangesGuard } from '@/shared/hooks/useUnsavedChangesGuard'
import { formatDateTime } from '@/shared/lib/format'
import { Dialog } from '@/shared/ui/Dialog'
import { Field } from '@/shared/ui/form/Field'
import form from '@/shared/ui/form/Form.module.scss'
import { UnsavedChangesDialog } from '@/shared/ui/UnsavedChangesDialog'
import {
  LIMIT_KEYS,
  type LimitKey,
  type Limits,
  type LimitValues,
  type Player,
} from '@/types'
import {
  isConflict,
  useCancelRaiseMutation,
  useGetLimitsQuery,
  useSaveLimitsMutation,
} from '../api/profileApi'
import {
  canRaiseLimits,
  COOLDOWN_HOURS,
  formatLimit,
  isEmptyPlan,
  LIMIT_META,
  limitsDefaults,
  LOCKED_STATUSES,
  makeLimitsSchema,
  planLimitsSave,
  raisedKeys,
  REASON_MAX,
  resolveMatured,
  type LimitChange,
  type LimitsFormValues,
  type LimitsPlan,
} from '../model/limits'
import { LoadError, LoadingRows } from './TabStates'
import profile from './Profile.module.scss'
import styles from './LimitsTab.module.scss'

/**
 * Changing one limit can break the rule on another (weekly ≥ daily), so the
 * other one is checked again too.
 */
const DEPS: Record<LimitKey, LimitKey[]> = {
  depositDaily: ['depositWeekly'],
  depositWeekly: ['depositMonthly'],
  depositMonthly: ['depositWeekly', 'lossMonthly'],
  lossMonthly: [],
  sessionMinutes: [],
}

export function LimitsTab({ player }: { player: Player }) {
  const { data, isLoading, isError, error, refetch } = useGetLimitsQuery(
    player.id,
  )
  const [saved, setSaved] = useState<string | null>(null)

  if (isLoading)
    return (
      <Panel>
        <LoadingRows label="Loading limits" rows={5} />
      </Panel>
    )
  if (isError && !isNotFound(error))
    return (
      <Panel>
        <LoadError what="the limits" onRetry={refetch} />
      </Panel>
    )

  // 404 means no limits on file yet; the form then creates them.
  const current = isError ? null : (data ?? null)

  return (
    // A new server version starts a fresh form, so defaults are never stale.
    <LimitsForm
      key={current?.updatedAt ?? 'none'}
      player={player}
      current={current}
      saved={saved}
      onSaved={setSaved}
      onReload={refetch}
    />
  )
}

function Panel({ children }: { children: React.ReactNode }) {
  return <section className={profile.panel}>{children}</section>
}

interface LimitsFormProps {
  player: Player
  current: Limits | null
  /** Message about the last save, kept across the remount it causes */
  saved: string | null
  onSaved: (message: string | null) => void
  onReload: () => void
}

function LimitsForm({
  player,
  current,
  saved,
  onSaved,
  onReload,
}: LimitsFormProps) {
  const role = useAppSelector(selectRole)
  const locked = LOCKED_STATUSES.includes(player.status)
  const mayRaise = canRaiseLimits(role)

  // The rules depend on the role, which can change while the form is open.
  // useForm takes its options again on every render, so the new schema
  // applies at once and the user's edits stay.
  const schema = useMemo(
    () => makeLimitsSchema({ current, role }),
    [current, role],
  )

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    clearErrors,
    formState: { errors, isDirty, isSubmitted },
    trigger,
  } = useForm<LimitsFormValues>({
    resolver: zodResolver(schema),
    defaultValues: limitsDefaults(current),
    mode: 'onTouched',
  })

  const watched = useWatch({ control, name: LIMIT_KEYS })
  const next = Object.fromEntries(
    LIMIT_KEYS.map((k, i) => [k, watched[i]]),
  ) as LimitValues
  // An empty input reads as NaN, which is never a raise.
  const raised = raisedKeys(next, current)

  const [plan, setPlan] = useState<{
    plan: LimitsPlan
    values: LimitsFormValues
  } | null>(null)
  const [saveLimits, { isLoading: saving }] = useSaveLimitsMutation()
  const [cancelRaise, { isLoading: cancelling, originalArgs: cancelArgs }] =
    useCancelRaiseMutation()
  const { blocker } = useUnsavedChangesGuard(isDirty && !saving)

  const review = (values: LimitsFormValues) => {
    onSaved(null)
    const p = planLimitsSave({
      playerId: player.id,
      current,
      next: values,
      reason: values.reason,
      role,
    })
    if (isEmptyPlan(p) && current) {
      setError('root', { message: 'Nothing would change.' })
      return
    }
    setPlan({ plan: p, values })
  }

  const confirm = async () => {
    if (!plan) return
    const { values } = plan
    try {
      const result = await saveLimits({
        playerId: player.id,
        expectedUpdatedAt: current?.updatedAt ?? null,
        next: values,
        reason: values.reason,
        role,
      }).unwrap()
      onSaved(summary(plan.plan))
      setPlan(null)
      // Clean right away, so the guard lets go before the refetch remounts us.
      reset(limitsDefaults(resolveMatured(result)))
    } catch (err) {
      setPlan(null)
      setError('root', {
        type: isConflict(err) ? 'conflict' : 'server',
        message: isConflict(err)
          ? 'Someone changed these limits while you were editing. Reload to see their version; your edits will be lost.'
          : 'The limits were not saved. Check the API and try again.',
      })
    }
  }

  const onCancelRaise = async (key: LimitKey) => {
    if (!current) return
    onSaved(null)
    clearErrors('root')
    try {
      await cancelRaise({
        playerId: player.id,
        expectedUpdatedAt: current.updatedAt,
        key,
        role,
      }).unwrap()
      onSaved(
        `Scheduled raise of the ${LIMIT_META[key].label.toLowerCase()} limit cancelled.`,
      )
    } catch (err) {
      setError('root', {
        type: isConflict(err) ? 'conflict' : 'server',
        message: isConflict(err)
          ? 'These limits changed in the meantime. Reload and try again.'
          : 'The raise was not cancelled. Check the API and try again.',
      })
    }
  }

  return (
    <section className={profile.panel}>
      <form
        className={styles.form}
        onSubmit={handleSubmit(review)}
        noValidate
        aria-labelledby="limits-title"
      >
        <header className={styles.head}>
          <div>
            <h2 id="limits-title">Responsible-gaming limits</h2>
            <p>
              {current ? (
                <>Last changed {formatDateTime(current.updatedAt)}. </>
              ) : (
                'No limits on file yet: saving sets them at once. '
              )}
              Cuts apply at once; raises after a {COOLDOWN_HOURS} h cooling-off.
            </p>
          </div>
        </header>

        {locked ? (
          <p className={styles.notice} role="status">
            The account is {player.status.toLowerCase()}, so its limits cannot
            change.
          </p>
        ) : (
          !mayRaise && (
            <p className={styles.notice} role="status">
              As {ROLE_LABELS[role].toLowerCase()} you can lower limits. Raising
              one needs an admin.
            </p>
          )
        )}

        {saved && (
          <p className={styles.success} role="status">
            {saved}
          </p>
        )}

        <fieldset className={styles.grid} disabled={locked || saving}>
          <legend className={styles.legend}>Limits</legend>
          {LIMIT_KEYS.map((key) => {
            const meta = LIMIT_META[key]
            const pending = current?.pending?.[key]
            return (
              <div key={key} className={styles.cell}>
                <Field
                  label={`${meta.label} limit`}
                  error={errors[key]}
                  aside={
                    <ChangeBadge
                      keyName={key}
                      from={current?.[key]}
                      to={next[key]}
                    />
                  }
                  hint={
                    current && next[key] !== current[key]
                      ? `In force: ${formatLimit(key, current[key])}`
                      : `${formatLimit(key, meta.min)} – ${formatLimit(key, meta.max)}`
                  }
                >
                  {(props) => (
                    <div className={styles.unitInput}>
                      <input
                        {...props}
                        {...register(key, {
                          valueAsNumber: true,
                          deps: DEPS[key],
                        })}
                        type="number"
                        inputMode="numeric"
                        min={meta.min}
                        max={meta.max}
                        step={meta.step}
                      />
                      <span aria-hidden>
                        {meta.unit === 'eur' ? '€' : 'min'}
                      </span>
                    </div>
                  )}
                </Field>
                {pending && (
                  <p className={styles.pending}>
                    <span>
                      Goes up to <b>{formatLimit(key, pending.to)}</b> on{' '}
                      <time dateTime={pending.effectiveAt}>
                        {formatDateTime(pending.effectiveAt)}
                      </time>
                    </span>
                    <button
                      type="button"
                      className={form.ghost}
                      onClick={() => onCancelRaise(key)}
                      disabled={locked || isDirty || cancelling}
                      title={
                        isDirty ? 'Save or reset your edits first' : undefined
                      }
                    >
                      {cancelling && cancelArgs?.key === key
                        ? 'Cancelling…'
                        : 'Cancel raise'}
                    </button>
                  </p>
                )}
              </div>
            )
          })}
        </fieldset>

        {raised.length > 0 && !locked && (
          <fieldset className={styles.reason} disabled={saving}>
            <legend className={styles.legend}>Raise</legend>
            <Field
              label="Reason for the raise"
              error={errors.reason}
              hint={`Goes to the audit log. ${REASON_MAX} characters at most.`}
            >
              {(props) => (
                <textarea
                  {...props}
                  {...register('reason', {
                    // Once the reason is fixed, re-check right away.
                    onChange: () => isSubmitted && trigger('reason'),
                  })}
                  maxLength={REASON_MAX}
                  placeholder="e.g. Player passed the affordability check on 24 Nov"
                />
              )}
            </Field>
          </fieldset>
        )}

        {errors.root && (
          <div className={form.formError} role="alert">
            <p>{errors.root.message}</p>
            {errors.root.type === 'conflict' && (
              <button type="button" className={form.ghost} onClick={onReload}>
                Reload limits
              </button>
            )}
          </div>
        )}

        <footer className={styles.foot}>
          <button
            type="button"
            className={form.secondary}
            onClick={() => reset()}
            disabled={!isDirty || saving}
          >
            Reset
          </button>
          <button
            type="submit"
            className={form.primary}
            disabled={locked || (!isDirty && current !== null) || saving}
          >
            Review changes
          </button>
        </footer>
      </form>

      <Dialog
        open={plan !== null}
        title="Save these limits?"
        onClose={() => !saving && setPlan(null)}
        actions={
          <>
            <button
              type="button"
              className={form.primary}
              onClick={confirm}
              disabled={saving}
            >
              {saving ? 'Saving…' : 'Save limits'}
            </button>
            <button
              type="button"
              className={form.secondary}
              onClick={() => setPlan(null)}
              disabled={saving}
            >
              Back to the form
            </button>
          </>
        }
      >
        {plan && <PlanSummary plan={plan.plan} />}
      </Dialog>

      <UnsavedChangesDialog blocker={blocker} />
    </section>
  )
}

function ChangeBadge({
  keyName,
  from,
  to,
}: {
  keyName: LimitKey
  from: number | undefined
  to: number
}) {
  if (from === undefined || !Number.isFinite(to) || to === from) return null
  const diff = formatLimit(keyName, Math.abs(to - from))
  return to < from ? (
    <span className={styles.down}>−{diff} · now</span>
  ) : (
    <span className={styles.up}>
      +{diff} · in {COOLDOWN_HOURS} h
    </span>
  )
}

function PlanSummary({ plan }: { plan: LimitsPlan }) {
  const row = ({ key, from, to }: LimitChange, when?: string) => (
    <li key={key}>
      <span>
        {LIMIT_META[key].label}
        {when && (
          <small>
            from <time dateTime={when}>{formatDateTime(when)}</time>
          </small>
        )}
      </span>
      <span>
        {from !== null && <s>{formatLimit(key, from)}</s>}{' '}
        <b>{formatLimit(key, to)}</b>
      </span>
    </li>
  )

  return (
    <>
      {plan.applied.length > 0 && (
        <div>
          <h3 className={styles.planHead}>In force now</h3>
          <ul className={styles.planList}>{plan.applied.map((c) => row(c))}</ul>
        </div>
      )}
      {plan.scheduled.length > 0 && (
        <div>
          <h3 className={styles.planHead}>After the cooling-off</h3>
          <ul className={styles.planList}>
            {plan.scheduled.map((c) => row(c, c.effectiveAt))}
          </ul>
        </div>
      )}
      {plan.cancelled.length > 0 && (
        <p className={styles.muted}>
          Cancels the scheduled raise of the{' '}
          {plan.cancelled
            .map((k) => LIMIT_META[k].label.toLowerCase())
            .join(', ')}{' '}
          limit.
        </p>
      )}
      <p className={styles.muted}>The change is written to the audit log.</p>
    </>
  )
}

function summary(plan: LimitsPlan) {
  const parts = []
  if (plan.applied.length) parts.push(`${plan.applied.length} in force now`)
  if (plan.scheduled.length)
    parts.push(`${plan.scheduled.length} after the cooling-off`)
  if (plan.cancelled.length)
    parts.push(`${plan.cancelled.length} scheduled raise dropped`)
  return `Limits saved: ${parts.join(', ')}.`
}
