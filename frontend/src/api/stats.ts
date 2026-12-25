import { api } from '@/api/client'
import type { Stats } from '@/types'

export async function getStats() {
  const { data } = await api.get<Stats>('/stats')
  return data
}
