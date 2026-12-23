import { api } from './api'

export function fetchAdminUsers() {
  return api.get('/api/v1/admin/users').then((response) => response.data || [])
}

export function patchAdminUser(userId, payload) {
  return api.patch(`/api/v1/admin/users/${userId}`, payload).then((response) => response.data)
}