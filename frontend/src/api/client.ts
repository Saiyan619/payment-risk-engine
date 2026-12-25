import axios, { isAxiosError } from 'axios'
import type { ApiErrorBody } from '@/types'

// The only place that talks to the backend. In development, Vite's proxy
// (vite.config.ts) forwards /api to http://localhost:3000.
export const api = axios.create({
  baseURL: '/api',
  timeout: 10_000,
})

// Turns any failed request into one sentence to show the user
export function getErrorMessage(error: unknown): string {
  if (isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data
    // validation errors list each bad field; the first one says what to fix
    if (body?.details?.length) return `${body.error}: ${body.details[0].message}`
    if (body?.error) return body.error
    if (error.response) return `Request failed (${error.response.status})`
    return "Can't reach the server. Is the backend running?"
  }
  return 'Something went wrong'
}

// 409 means the payment changed before this request arrived, e.g. another reviewer got there first
export function isConflictError(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 409
}

// 404, or a 400 about the ID (not a valid UUID): either way, there's no such payment
export function isNotFoundError(error: unknown): boolean {
  if (!isAxiosError<ApiErrorBody>(error)) return false
  const { status, data } = error.response ?? {}
  return status === 404 || (status === 400 && Boolean(data?.details?.some((d) => d.field === 'id')))
}
