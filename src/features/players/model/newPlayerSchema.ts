import { z } from 'zod'
import { COUNTRIES, VIP_TIERS, type Player } from '@/types'

/** A hand-added player starts unverified or already verified; nothing else. */
export const NEW_PLAYER_STATUSES = ['Pending KYC', 'Active'] as const

/** Today as YYYY-MM-DD in the browser's time zone. */
export const todayIso = () => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const newPlayerSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'At least 3 characters')
    .max(24, 'At most 24 characters')
    .regex(/^[a-z0-9_]+$/, 'Letters, digits and _ only'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Enter an email')
    .pipe(z.email('Not a valid email')),
  // A string first, so the select can start empty ('').
  country: z.string().pipe(z.enum(COUNTRIES, 'Pick a country')),
  vipTier: z.enum(VIP_TIERS),
  status: z.enum(NEW_PLAYER_STATUSES),
  registeredAt: z.iso
    .date('Pick a date')
    // ISO dates compare correctly as strings.
    .refine((d) => d <= todayIso(), 'Cannot be in the future'),
  riskScore: z
    .number('Enter a number from 0 to 100')
    .int('Whole numbers only')
    .min(0, 'From 0 to 100')
    .max(100, 'From 0 to 100'),
})

/** What the inputs hold. */
export type NewPlayerInput = z.input<typeof newPlayerSchema>
/** What a valid form produces. */
export type NewPlayerValues = z.output<typeof newPlayerSchema>

export const newPlayerDefaults = (): NewPlayerInput => ({
  username: '',
  email: '',
  country: '',
  vipTier: 'Bronze',
  status: 'Pending KYC',
  registeredAt: todayIso(),
  riskScore: 0,
})

/** Server-style ID, like PL-104382. */
const newPlayerId = () => `PL-${Math.floor(100_000 + Math.random() * 900_000)}`

/** The full record: money and activity start at zero. */
export const toPlayer = (v: NewPlayerValues): Player => ({
  id: newPlayerId(),
  ...v,
  balance: 0,
  depositsTotal: 0,
  netLoss: 0,
  lastLoginAt: new Date().toISOString(),
  currency: 'EUR',
})
