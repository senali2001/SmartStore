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
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/session', { cache: 'no-store' })
      .then(async response => {
        if (response.status === 401) {
          window.location.replace('/')
          return
        }
        if (!response.ok) {
          throw new Error('Could not verify the signed-in user')
        }
        const session: { role: string } = await response.json()
        const role = session.role.toLowerCase().replace(/^stockmanager$/, 'stock_manager')
        if (!allowedRoles.includes(role)) {
          window.location.replace(ROLE_HOME[role] || '/')
          return
        }
        if (active) setAuthorized(true)
      })
      .catch(loadError => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Session verification failed')
      })
    return () => { active = false }
  }, [allowedRoles])

  if (error) return <div role="alert" style={{ padding: 24 }}>{error}</div>
  if (!authorized) return <div role="status" style={{ padding: 24 }}>Verifying access...</div>
  return children
}
