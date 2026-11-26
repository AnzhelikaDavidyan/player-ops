import type { Role } from './audit'

/** The five limits, in the order the UI shows them. */
export const LIMIT_KEYS = [
  'depositDaily',
  'depositWeekly',
  'depositMonthly',
  'lossMonthly',
  'sessionMinutes',
] as const
export type LimitKey = (typeof LIMIT_KEYS)[number]

/** Euros for the money limits, minutes for the session. */
export type LimitValues = Record<LimitKey, number>

/**
 * A raise waiting out its cooling-off period. Lowering a limit applies at once;
 * raising one only from `effectiveAt` on.
 */
export interface PendingRaise {
  to: number
  /** ISO date-time; from then on `to` is the limit */
  effectiveAt: string
  requestedAt: string
  role: Role
  reason: string
}

/** Responsible-gaming limits. `id` is the player ID, so GET /limits/PL-104382 works. */
export interface Limits extends LimitValues {
  id: string
  updatedAt: string
  /** Raises not in force yet, one per limit at most */
  pending?: Partial<Record<LimitKey, PendingRaise>>
}
