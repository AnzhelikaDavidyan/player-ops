import { z } from 'zod'
import { formatDateTime, formatEurWhole } from '@/shared/lib/format'
import {
  LIMIT_KEYS,
  type LimitKey,
  type Limits,
  type LimitValues,
  type PendingRaise,
  type PlayerStatus,
  type Role,
} from '@/types'

// Responsible-gaming rules for the Limits tab. Pure functions only, so the
// form, the API layer and later the tests (T10) all use the same logic.

export const LIMIT_META = {
  depositDaily: {
    label: 'Daily deposit',
    unit: 'eur',
    min: 10,
    max: 50_000,
    step: 1,
  },
  depositWeekly: {
    label: 'Weekly deposit',
    unit: 'eur',
    min: 10,
    max: 100_000,
    step: 1,
  },
  depositMonthly: {
    label: 'Monthly deposit',
    unit: 'eur',
    min: 10,
    max: 250_000,
    step: 1,
  },
  lossMonthly: {
    label: 'Monthly loss',
    unit: 'eur',
    min: 10,
    max: 250_000,
    step: 1,
  },
  sessionMinutes: {
    label: 'Session length',
    unit: 'min',
    min: 15,
    max: 720,
    step: 15,
  },
} as const satisfies Record<
  LimitKey,
  { label: string; unit: 'eur' | 'min'; min: number; max: number; step: number }
>

/** A raise waits this long; a cut applies at once. */
export const COOLDOWN_HOURS = 24
export const REASON_MIN = 10
export const REASON_MAX = 300

/** No limit changes at all while the account is in one of these. */
export const LOCKED_STATUSES: readonly PlayerStatus[] = [
  'Self-excluded',
  'Closed',
]

/** Raising a limit lets the player spend more, so only an admin may ask for it. */
export const canRaiseLimits = (role: Role) => role === 'admin'

export const formatLimit = (key: LimitKey, value: number) =>
  LIMIT_META[key].unit === 'eur' ? formatEurWhole(value) : `${value} min`

export const valuesOf = (limits: Limits): LimitValues => ({
  depositDaily: limits.depositDaily,
  depositWeekly: limits.depositWeekly,
  depositMonthly: limits.depositMonthly,
  lossMonthly: limits.lossMonthly,
  sessionMinutes: limits.sessionMinutes,
})

/** What a player with no limits on file starts from in the form. */
export const SUGGESTED_LIMITS: LimitValues = {
  depositDaily: 100,
  depositWeekly: 500,
  depositMonthly: 1500,
  lossMonthly: 1000,
  sessionMinutes: 120,
}

/**
 * Applies the raises whose cooling-off has ended. The fake API has no jobs, so
 * this runs on every read; a real backend would do it on a schedule.
 */
export function resolveMatured(limits: Limits, now = new Date()): Limits {
  const { pending, ...rest } = limits
  if (!pending) return limits

  const next: Limits = { ...rest }
  const left: NonNullable<Limits['pending']> = {}
  for (const key of LIMIT_KEYS) {
    const raise = pending[key]
    if (!raise) continue
    if (new Date(raise.effectiveAt) <= now) next[key] = raise.to
    else left[key] = raise
  }
  if (Object.keys(left).length > 0) next.pending = left
  return next
}

/**
 * The limits once every scheduled raise has landed. A key the form leaves
 * as it is keeps its scheduled raise; a key the form changes replaces it.
 */
export function eventualValues(
  next: LimitValues,
  current: Limits | null,
): LimitValues {
  const out = { ...next }
  for (const key of LIMIT_KEYS) {
    const raise = current?.pending?.[key]
    if (raise && current && next[key] === current[key]) out[key] = raise.to
  }
  return out
}

export interface LimitChange {
  key: LimitKey
  /** null when the player had no limits on file */
  from: number | null
  to: number
}

export interface LimitsPlan {
  /** Cuts and first-time limits: in force now */
  applied: LimitChange[]
  /** Raises: in force after the cooling-off */
  scheduled: (LimitChange & { effectiveAt: string })[]
  /** Scheduled raises dropped because the limit was cut instead */
  cancelled: LimitKey[]
  /** The record to save */
  record: Limits
}

interface PlanInput {
  playerId: string
  current: Limits | null
  next: LimitValues
  reason: string
  role: Role
  now?: Date
}

export function planLimitsSave({
  playerId,
  current,
  next,
  reason,
  role,
  now = new Date(),
}: PlanInput): LimitsPlan {
  const at = now.toISOString()
  const cooldownEnds = new Date(
    now.getTime() + COOLDOWN_HOURS * 3_600_000,
  ).toISOString()

  const plan: LimitsPlan = {
    applied: [],
    scheduled: [],
    cancelled: [],
    record: {
      id: playerId,
      ...(current ? valuesOf(current) : next),
      updatedAt: at,
    },
  }
  const pending: NonNullable<Limits['pending']> = {}

  for (const key of LIMIT_KEYS) {
    const to = next[key]
    // No limits yet: setting any limit makes the account stricter.
    if (!current) {
      plan.record[key] = to
      plan.applied.push({ key, from: null, to })
      continue
    }

    const from = current[key]
    const old = current.pending?.[key]

    if (to < from) {
      plan.record[key] = to
      plan.applied.push({ key, from, to })
      if (old) plan.cancelled.push(key)
    } else if (to === from || to === old?.to) {
      // Untouched, or the same raise again: keep what is scheduled.
      if (old) pending[key] = old
    } else {
      // A smaller raise than the one waiting is stricter, so it keeps that
      // raise's clock. Anything else starts a new cooling-off.
      const effectiveAt = old && to < old.to ? old.effectiveAt : cooldownEnds
      const raise: PendingRaise = {
        to,
        effectiveAt,
        requestedAt: at,
        role,
        reason,
      }
      pending[key] = raise
      plan.scheduled.push({ key, from, to, effectiveAt })
    }
  }

  if (Object.keys(pending).length > 0) plan.record.pending = pending
  return plan
}

export const isEmptyPlan = (p: LimitsPlan) =>
  p.applied.length + p.scheduled.length + p.cancelled.length === 0

/** One line for the audit log. */
export function describePlan(plan: LimitsPlan, reason: string) {
  const change = ({ key, from, to }: LimitChange) =>
    `${LIMIT_META[key].label} ${from === null ? '' : `${formatLimit(key, from)} → `}${formatLimit(key, to)}`

  const parts: string[] = []
  if (plan.applied.length)
    parts.push(`Now: ${plan.applied.map(change).join(', ')}`)
  if (plan.scheduled.length)
    parts.push(
      `Scheduled: ${plan.scheduled
        .map((c) => `${change(c)} from ${formatDateTime(c.effectiveAt)}`)
        .join(', ')}`,
    )
  if (plan.cancelled.length)
    parts.push(
      `Scheduled raise dropped: ${plan.cancelled.map((k) => LIMIT_META[k].label).join(', ')}`,
    )
  if (reason) parts.push(`Reason: ${reason}`)
  return parts.join('. ')
}

/** Which limits the form raises above what is in force. */
export function raisedKeys(next: LimitValues, current: Limits | null) {
  if (!current) return []
  return LIMIT_KEYS.filter(
    (k) => next[k] > current[k] && next[k] !== current.pending?.[k]?.to,
  )
}

// ---------------------------------------------------------------- schema

const limitField = (key: LimitKey) => {
  const { unit, min, max, step } = LIMIT_META[key]
  const range = `From ${formatLimit(key, min)} to ${formatLimit(key, max)}`
  const field = z
    .number(unit === 'eur' ? 'Enter an amount in euros' : 'Enter minutes')
    .int(unit === 'eur' ? 'Whole euros only' : 'Whole minutes only')
    .min(min, range)
    .max(max, range)
  return step > 1 ? field.multipleOf(step, `In steps of ${step} min`) : field
}

/** Bigger limit must be at least the smaller one: [bigger, smaller]. */
const ORDER: [LimitKey, LimitKey][] = [
  ['depositWeekly', 'depositDaily'],
  ['depositMonthly', 'depositWeekly'],
]

export interface LimitsContext {
  /** In force now, with scheduled raises; null when none on file */
  current: Limits | null
  role: Role
}

/**
 * The rules depend on what is in force and who is editing, so the schema is
 * built per form instead of once per module.
 */
export function makeLimitsSchema({ current, role }: LimitsContext) {
  return z
    .object({
      depositDaily: limitField('depositDaily'),
      depositWeekly: limitField('depositWeekly'),
      depositMonthly: limitField('depositMonthly'),
      lossMonthly: limitField('lossMonthly'),
      sessionMinutes: limitField('sessionMinutes'),
      reason: z
        .string()
        .trim()
        .max(REASON_MAX, `At most ${REASON_MAX} characters`),
    })
    .superRefine((v, ctx) => {
      // Compare against where the limits end up, so a cut today cannot clash
      // with a raise that lands tomorrow.
      const after = eventualValues(v, current)
      const label = (k: LimitKey) =>
        `${after[k] === v[k] ? 'the' : 'the scheduled'} ${LIMIT_META[k].label.toLowerCase()} limit (${formatLimit(k, after[k])})`

      for (const [big, small] of ORDER) {
        if (after[big] < after[small])
          ctx.addIssue({
            code: 'custom',
            path: [big],
            message: `At least ${label(small)}`,
          })
      }
      if (after.lossMonthly > after.depositMonthly)
        ctx.addIssue({
          code: 'custom',
          path: ['lossMonthly'],
          message: `At most ${label('depositMonthly')}`,
        })

      const raised = raisedKeys(v, current)
      if (raised.length === 0) return
      if (!canRaiseLimits(role)) {
        for (const key of raised)
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: 'Only an admin can raise a limit',
          })
      }
      if (v.reason.length < REASON_MIN)
        ctx.addIssue({
          code: 'custom',
          path: ['reason'],
          message: `Say why the limit goes up (${REASON_MIN}+ characters)`,
        })
    })
}

export type LimitsSchema = ReturnType<typeof makeLimitsSchema>
export type LimitsFormValues = z.output<LimitsSchema>

export const limitsDefaults = (current: Limits | null): LimitsFormValues => ({
  ...(current ? valuesOf(current) : SUGGESTED_LIMITS),
  reason: '',
})
