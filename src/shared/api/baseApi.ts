import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'

// One API slice for the whole app. Features add endpoints with injectEndpoints,
// so they share one cache and one middleware. Locally /api is proxied to
// json-server; on GitHub Pages it is /player-ops/api, answered by MSW.
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl: `${import.meta.env.BASE_URL}api` }),
  tagTypes: ['Player', 'Limits', 'Audit', 'Assignment', 'Bonus', 'Note'],
  endpoints: () => ({}),
})

/** True when a query failed because the record does not exist. */
export const isNotFound = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  error.status === 404
