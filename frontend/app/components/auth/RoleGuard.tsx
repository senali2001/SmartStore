'use client'

import { useEffect, useState } from 'react'

const ROLE_HOME: Record<string, string> = {
  admin: '/admindashboard',
  manager: '/managerdashboard',
  cashier: '/cashierdashboard',
  stock_manager: '/stockmanagerdashboard/stock',
}

interface Props {
  allowedRoles: string[]
  children: React.ReactNode
}

export default function RoleGuard({ allowedRoles, children }: Props) {
  const [authorized, setAuthorized] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/session', { cache: 'no-store' })
      .then(async response => {
        if (response.status === 401) {
          sessionStorage.setItem('smartstore-login-notice', 'Your session expired. Please sign in again.')
          window.location.replace('/')
          return
        }
        if (!response.ok) {
          sessionStorage.setItem('smartstore-login-notice', 'We could not verify your session. Please sign in again.')
          window.location.replace('/')
          return
        }
        const session: { role: string } = await response.json()
        const role = session.role.toLowerCase().replace(/^stockmanager$/, 'stock_manager')
        if (!allowedRoles.includes(role)) {
          window.location.replace(ROLE_HOME[role] || '/')
          return
        }
        if (active) setAuthorized(true)
      })
      .catch(() => {
        if (!active) return
        sessionStorage.setItem('smartstore-login-notice', 'We could not verify your session. Please sign in again.')
        window.location.replace('/')
      })
    return () => { active = false }
  }, [allowedRoles])

  if (!authorized) return <div role="status" style={{ padding: 24 }}>Verifying access...</div>
  return children
}
