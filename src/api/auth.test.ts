import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import { login } from './auth'
import { ApiError, API_URL, clearSession, storedRefreshToken } from './client'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  clearSession()
})
afterAll(() => server.close())

const session = (role: string) => ({ id: 'u1', email: 'a@b.c', fullName: 'Ann', role, token: 't', refreshToken: 'r1' })

test('an organizer signs in and the session is kept', async () => {
  server.use(http.post(`${API_URL}/auth/login`, () => HttpResponse.json(session('Organizer'))))

  await login('a@b.c', 'pw')

  expect(storedRefreshToken()).toBe('r1')
})

test('an attendee is refused with a message, gets no session, and the issued token is revoked', async () => {
  let revoked: unknown
  server.use(
    http.post(`${API_URL}/auth/login`, () => HttpResponse.json(session('Attendee'))),
    http.post(`${API_URL}/auth/logout`, async ({ request }) => {
      revoked = await request.json()
      return new HttpResponse(null, { status: 204 })
    }),
  )

  const error = await login('a@b.c', 'pw').catch((e: unknown) => e)

  expect(error).toBeInstanceOf(ApiError)
  expect((error as ApiError).message).toMatch(/Attendee accounts can't sign in/)
  expect(storedRefreshToken()).toBeNull()
  expect(revoked).toEqual({ refreshToken: 'r1' })
})
