export async function logout() {
  const response = await fetch('/api/logout', { method: 'POST' })
  if (!response.ok) {
    throw new Error('Unable to end the current session')
  }
  window.location.assign('/')
}
