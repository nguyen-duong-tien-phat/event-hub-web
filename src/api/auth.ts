import { api, ApiError, clearSession, setSession, storedRefreshToken } from './client'
import type { AuthResponse, UserDto } from './types'

export async function login(email: string, password: string) {
  const session = await api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password }, auth: false })
  // This dashboard is for organizers and admins. An attendee never gets a session here: the tokens the API just
  // issued are revoked (best effort) and the login form shows why.
  if (session.role === 'Attendee') {
    await api('/auth/logout', { method: 'POST', body: { refreshToken: session.refreshToken }, auth: false }).catch(() => {})
    throw new ApiError(403, "Attendee accounts can't sign in to the dashboard. Use the EventHub mobile app instead.")
  }
  setSession(session)
}

export async function logout() {
  const refreshToken = storedRefreshToken()
  clearSession() // sign out in the UI first; revoking on the server is best effort
  if (refreshToken) await api('/auth/logout', { method: 'POST', body: { refreshToken }, auth: false }).catch(() => {})
}

// The signed-in user's own record; unlike GET /users/{id} it is open to every role.
export const getMe = () => api<UserDto>('/auth/me')
