'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, Users, Package, Truck, Tag,
  ShoppingCart, FileText, UserCircle, BarChart3,
  Settings, LogOut, Store, ChevronLeft, ChevronRight
} from 'lucide-react'
import { logout } from '@/lib/auth'
import { API_BASE } from '@/lib/api'

const NAV_ITEMS = [
  { icon: LayoutDashboard, label: 'Dashboard',       href: '/admindashboard',            badge: null },
  { icon: Users,           label: 'Staff Members',   href: '/admindashboard/staff' },
  { icon: Package,         label: 'Stock Management',href: '/admindashboard/stock' },
  { icon: Truck,           label: 'Suppliers',       href: '/admindashboard/suppliers' },
  { icon: Tag,             label: 'Promotions',      href: '/admindashboard/promotions' },
  { icon: ShoppingCart,    label: 'Orders',          href: '/admindashboard/orders' },
  { icon: FileText,        label: 'Invoices',        href: '/admindashboard/invoices' },
  { icon: UserCircle,      label: 'Customers',       href: '/admindashboard/customers' },
  { icon: BarChart3,       label: 'Reports',         href: '/admindashboard/reports' },
  { icon: Package,         label: 'Inventory Reports',href: '/admindashboard/reports/inventory' },
  { icon: Settings,        label: 'Settings',        href: '/admindashboard/settings' },
]

interface Props {
  collapsed: boolean
  onToggle: () => void
  mobileOpen: boolean
  onNavigate: () => void
}

export default function Sidebar({ collapsed, onToggle, mobileOpen, onNavigate }: Props) {
  const pathname = usePathname()
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [staffCount, setStaffCount] = useState<number | null>(null)
  const [lowStockCount, setLowStockCount] = useState<number | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    fetch(`${API_BASE}/users`, { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) return
        const users: Array<{ role?: string; status?: string }> = await response.json()
        setStaffCount(users.filter(user =>
          user.status?.toUpperCase() === 'ACTIVE' && user.role?.toUpperCase() !== 'ADMIN'
        ).length)
      })
      .catch(() => undefined)

    fetch(`${API_BASE}/inventory/reports/summary`, { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) return
        const summary: { lowStockProductCount?: number } = await response.json()
        if (typeof summary.lowStockProductCount === 'number') setLowStockCount(summary.lowStockProductCount)
      })
      .catch(() => undefined)

    return () => controller.abort()
  }, [])

  const w = collapsed ? 72 : 260

  return (
    <>
      <aside
        className={`admin-sidebar${mobileOpen ? ' is-mobile-open' : ''}`}
        style={{ width: w }}
      >
        <div className="sidebar-logo-section" style={{ justifyContent: collapsed ? 'center' : 'flex-start' }}>
          <div className="sidebar-logo-icon">
            <Store size={18} color="#fff" />
          </div>
          {!collapsed && (
            <div className="sidebar-logo-text">
              <div className="sidebar-name">SmartStore</div>
              <div className="sidebar-sub">ERP Admin</div>
            </div>
          )}
        </div>

        <button
          className="sidebar-collapse-toggle"
          onClick={onToggle}
          style={{
            position: 'absolute',
            top: 16,
            right: -13,
            width: 26,
            height: 26,
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            zIndex: 10,
            boxShadow: 'var(--shadow-md)',
            color: 'var(--text-muted)',
            transition: 'var(--t-fast)',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.color = 'var(--accent)'
            ;(e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--accent)'
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'
            ;(e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border)'
          }}
        >
          {collapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
        </button>

        <nav className="sidebar-nav no-scroll">
          {!collapsed && (
            <div className="sidebar-section-label">NAVIGATION</div>
          )}

          {NAV_ITEMS.map(({ icon: Icon, label, href }) => {
            const badge = label === 'Staff Members' ? staffCount : label === 'Stock Management' ? lowStockCount : null
            const isActive = pathname === href || (href !== '/admindashboard' && pathname.startsWith(href))
            return (
              <Link
                key={href}
                href={href}
                className={`sidebar-item${isActive ? ' active' : ''}`}
                style={{ justifyContent: collapsed ? 'center' : 'flex-start', padding: collapsed ? '11px 0' : '9px 20px' }}
                data-tip={collapsed ? label : undefined}
                onClick={onNavigate}
              >
                <Icon size={17} style={{ flexShrink: 0 }} />
                {!collapsed && (
                  <>
                    <span style={{ flex: 1, fontSize: 13.5, fontWeight: isActive ? 600 : 500 }}>{label}</span>
                    {badge !== null && (
                      <span className="sidebar-item-badge"
                        style={{ background: isActive ? 'var(--accent)' : 'var(--bg-hover)', color: isActive ? '#fff' : 'var(--text-muted)' }}
                      >{badge}</span>
                    )}
                  </>
                )}
              </Link>
            )
          })}

          <div style={{ margin: '8px 0', borderTop: '1px solid var(--border)' }} />

          <button
            className="sidebar-item"
            onClick={() => {
              setLogoutOpen(true)
              onNavigate()
            }}
            style={{
              color: 'var(--color-red)',
              justifyContent: collapsed ? 'center' : 'flex-start',
              padding: collapsed ? '11px 0' : '9px 20px',
            }}
            data-tip={collapsed ? 'Logout' : undefined}
          >
            <LogOut size={17} style={{ flexShrink: 0 }} />
            {!collapsed && <span style={{ fontSize: 13.5, fontWeight: 500 }}>Logout</span>}
          </button>
        </nav>

        {!collapsed && (
          <div className="sidebar-footer">
            <div
              className="sidebar-avatar"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-dark))' }}
            >
              A
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Admin User
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Super Admin</div>
            </div>
            <Settings size={14} color="var(--text-muted)" style={{ cursor: 'pointer', flexShrink: 0 }} />
          </div>
        )}
        {collapsed && (
          <div className="sidebar-footer" style={{ justifyContent: 'center', padding: '12px 0' }}>
            <div
              className="sidebar-avatar"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-dark))' }}
            >
              A
            </div>
          </div>
        )}
      </aside>

      {logoutOpen && (
        <div className="modal-overlay" onClick={() => setLogoutOpen(false)}>
          <div className="modal-box" style={{ maxWidth: 380 }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{
                width: 44, height: 44,
                borderRadius: 12,
                background: 'var(--color-red-bg)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                <LogOut size={20} color="var(--color-red)" />
              </div>
              <div>
                <div className="modal-title">Confirm Logout</div>
                <div className="modal-subtitle">Are you sure you want to logout?</div>
              </div>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 20 }}>
              You&apos;ll be signed out of your SmartStore admin session. Any unsaved changes will be lost.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setLogoutOpen(false)}>
                Cancel
              </button>
              <Link href="/" className="btn btn-danger" style={{ flex: 1, justifyContent: 'center' }} onClick={event => {
                event.preventDefault()
                void logout().catch(() => window.alert('Unable to sign out. Please try again.'))
              }}>
                <LogOut size={14} /> Logout
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
