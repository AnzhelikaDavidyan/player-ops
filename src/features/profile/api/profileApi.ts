import { baseApi, isNotFound } from '@/shared/api/baseApi'
import type {
  Assignment,
  AuditAction,
  AuditEntry,
  Bonus,
  LimitKey,
  Limits,
  LimitValues,
  Note,
  Role,
  Transaction,
  TransactionType,
} from '@/types'
import type {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query'
import {
  describePlan,
  formatLimit,
  isEmptyPlan,
  LIMIT_META,
  planLimitsSave,
  resolveMatured,
} from '../model/limits'

/** The `baseQuery` a queryFn receives: fetchBaseQuery with the api bound. */
type BaseQuery = (
  arg: string | FetchArgs,
) => ReturnType<BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError>>

/** The limits changed on the server after the form loaded them. */
const CONFLICT: FetchBaseQueryError = { status: 409, data: 'conflict' }

export const isConflict = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  error.status === 409

/**
 * Reads the limits again right before a write and refuses when someone else
 * saved in between (optimistic concurrency on `updatedAt`). json-server has no
 * If-Match, so the check runs here.
 */
async function freshLimits(
  baseQuery: BaseQuery,
  playerId: string,
  expectedUpdatedAt: string | null,
): Promise<{ data: Limits | null } | { error: FetchBaseQueryError }> {
  const res = await baseQuery(`/limits/${playerId}`)
  if (res.error && !isNotFound(res.error)) return { error: res.error }
  const found = res.error ? null : (res.data as Limits)
  if ((found?.updatedAt ?? null) !== expectedUpdatedAt)
    return { error: CONFLICT }
  return { data: found && resolveMatured(found) }
}

async function writeAudit(
  baseQuery: BaseQuery,
  role: Role,
  action: AuditAction,
  target: string,
  detail: string,
) {
  const entry: AuditEntry = {
    id: `au-${crypto.randomUUID()}`,
    at: new Date().toISOString(),
    role,
    action,
    target,
    detail,
  }
  // The change is saved either way; a missing audit row should not undo it.
  await baseQuery({ url: '/auditLog', method: 'POST', body: entry })
}

export interface SaveLimitsArgs {
  playerId: string
  /** `updatedAt` the form started from; null when there were no limits */
  expectedUpdatedAt: string | null
  next: LimitValues
  reason: string
  role: Role
}

export interface CancelRaiseArgs {
  playerId: string
  expectedUpdatedAt: string
  key: LimitKey
  role: Role
}

export interface TransactionsQuery {
  playerId: string
  /** Empty string means every type. */
  type: TransactionType | ''
}

export const profileApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    // Each { playerId, type } pair is its own cache entry, so going back to a
    // filter already seen shows it at once, with no request.
    getTransactions: b.query<Transaction[], TransactionsQuery>({
      query: ({ playerId, type }) => ({
        url: '/transactions',
        params: {
          playerId,
          type: type || undefined,
          _sort: 'createdAt',
          _order: 'desc',
        },
      }),
    }),

    getLimits: b.query<Limits, string>({
      query: (playerId) => `/limits/${playerId}`,
      transformResponse: (limits: Limits) => resolveMatured(limits),
      providesTags: (_result, _error, id) => [{ type: 'Limits', id }],
    }),

    /** Cuts apply now, raises are scheduled; see planLimitsSave. */
    saveLimits: b.mutation<Limits, SaveLimitsArgs>({
      async queryFn(args, _api, _extra, baseQuery) {
        const { playerId, expectedUpdatedAt, next, reason, role } = args
        const fresh = await freshLimits(baseQuery, playerId, expectedUpdatedAt)
        if ('error' in fresh) return fresh

        const plan = planLimitsSave({
          playerId,
          current: fresh.data,
          next,
          reason,
          role,
        })
        if (isEmptyPlan(plan) && fresh.data) return { data: fresh.data }

        const saved = await baseQuery(
          fresh.data
            ? { url: `/limits/${playerId}`, method: 'PUT', body: plan.record }
            : { url: '/limits', method: 'POST', body: plan.record },
        )
        if (saved.error) return { error: saved.error }

        await writeAudit(
          baseQuery,
          role,
          'limits.update',
          playerId,
          describePlan(plan, reason),
        )
        return { data: saved.data as Limits }
      },
      invalidatesTags: (_result, error, { playerId }) => [
        { type: 'Limits', id: playerId },
        // A conflict leaves the history as it was.
        ...(error ? [] : [{ type: 'Audit' as const, id: playerId }]),
      ],
    }),

    /** Drops a scheduled raise. That only makes the account stricter. */
    cancelRaise: b.mutation<Limits, CancelRaiseArgs>({
      async queryFn(args, _api, _extra, baseQuery) {
        const { playerId, expectedUpdatedAt, key, role } = args
        const fresh = await freshLimits(baseQuery, playerId, expectedUpdatedAt)
        if ('error' in fresh) return fresh
        const raise = fresh.data?.pending?.[key]
        if (!fresh.data || !raise) return { error: CONFLICT }

        const { [key]: _dropped, ...rest } = fresh.data.pending ?? {}
        const { pending: _old, ...record } = fresh.data
        const body: Limits = {
          ...record,
          updatedAt: new Date().toISOString(),
          ...(Object.keys(rest).length > 0 && { pending: rest }),
        }
        const saved = await baseQuery({
          url: `/limits/${playerId}`,
          method: 'PUT',
          body,
        })
        if (saved.error) return { error: saved.error }

        await writeAudit(
          baseQuery,
          role,
          'limits.update',
          playerId,
          `Scheduled raise cancelled: ${LIMIT_META[key].label} stays ${formatLimit(key, record[key])} (was going to ${formatLimit(key, raise.to)})`,
        )
        return { data: saved.data as Limits }
      },
      invalidatesTags: (_result, error, { playerId }) => [
        { type: 'Limits', id: playerId },
        ...(error ? [] : [{ type: 'Audit' as const, id: playerId }]),
      ],
    }),

    getPlayerHistory: b.query<AuditEntry[], string>({
      query: (playerId) => ({
        url: '/auditLog',
        params: { target: playerId, _sort: 'at', _order: 'desc' },
      }),
      providesTags: (_result, _error, id) => [{ type: 'Audit', id }],
    }),

    getPlayerAssignments: b.query<Assignment[], string>({
      query: (playerId) => ({
        url: '/assignments',
        params: { playerId, _sort: 'createdAt', _order: 'desc' },
      }),
      providesTags: (_result, _error, id) => [{ type: 'Assignment', id }],
    }),

    getBonuses: b.query<Bonus[], void>({
      query: () => '/bonuses',
      providesTags: [{ type: 'Bonus', id: 'LIST' }],
    }),

    getPlayerNotes: b.query<Note[], string>({
      query: (playerId) => ({
        url: '/notes',
        params: { playerId, _sort: 'createdAt', _order: 'desc' },
      }),
      providesTags: (_result, _error, id) => [{ type: 'Note', id }],
    }),
    addPlayerNote: b.mutation<Note, Note>({
      query: (note) => ({
        url: '/notes',
        method: 'POST',
        body: note,
      }),
      invalidatesTags: (_result, _error, note) =>
        _error ? [] : [{ type: 'Note', id: note.playerId }],
    }),
    deletePlayerNote: b.mutation<void, Pick<Note, 'id' | 'playerId'>>({
      query: ({ id }) => ({
        url: `/notes/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { playerId }) =>
        _error ? [] : [{ type: 'Note', id: playerId }],
    }),
    updatePlayerNote: b.mutation<Note, Pick<Note, 'id' | 'playerId' | 'text'>>({
      query: ({ id, text }) => ({
        url: `/notes/${id}`,
        method: 'PATCH',
        body: { text },
      }),
      invalidatesTags: (_result, _error, { playerId }) =>
        _error ? [] : [{ type: 'Note', id: playerId }],
    }),
  }),
})

export const {
  useGetTransactionsQuery,
  useGetLimitsQuery,
  useSaveLimitsMutation,
  useCancelRaiseMutation,
  useGetPlayerHistoryQuery,
  useGetPlayerAssignmentsQuery,
  useGetBonusesQuery,
  useGetPlayerNotesQuery,
  useAddPlayerNoteMutation,
  useDeletePlayerNoteMutation,
  useUpdatePlayerNoteMutation,
} = profileApi
