'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, LogOut, Package, Store, Truck } from 'lucide-react'
import { logout } from '@/lib/auth'
import RoleGuard from '../components/auth/RoleGuard'
import '../admindashboard/admin.css'

export default function StockManagerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <RoleGuard allowedRoles={['stock_manager']}>
    <div style={{ display: 'flex', minHeight: '100dvh', background: 'var(--bg-primary)' }}>
      <aside className="admin-sidebar" style={{ width: 250, position: 'relative', flexShrink: 0 }}>
        <div className="sidebar-logo-section">
          <div className="sidebar-logo-icon"><Store size={18} color="#fff" /></div>
          <div className="sidebar-logo-text">
            <div className="sidebar-name">SmartStore</div>
            <div className="sidebar-sub">Stock Manager</div>
          </div>
        </div>
        <nav className="sidebar-nav">
          <Link
            href="/stockmanagerdashboard/stock"
            className={`sidebar-item${pathname.startsWith('/stockmanagerdashboard/stock') ? ' active' : ''}`}
            style={{ padding: '9px 20px' }}
          >
            <Package size={17} />
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>Stock Management</span>
          </Link>
          <Link
            href="/stockmanagerdashboard/suppliers"
            className={`sidebar-item${pathname.startsWith('/stockmanagerdashboard/suppliers') ? ' active' : ''}`}
            style={{ padding: '9px 20px' }}
          >
            <Truck size={17} />
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>Suppliers</span>
          </Link>
          <Link
            href="/stockmanagerdashboard/reports"
            className={`sidebar-item${pathname.startsWith('/stockmanagerdashboard/reports') ? ' active' : ''}`}
            style={{ padding: '9px 20px' }}
          >
            <BarChart3 size={17} />
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>Inventory Reports</span>
          </Link>
          <button type="button" className="sidebar-item" style={{ padding: '9px 20px' }} onClick={() => {
            void logout().catch(() => window.alert('Unable to sign out. Please try again.'))
          }}>
            <LogOut size={17} />
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>Logout</span>
          </button>
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-avatar">S</div>
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>Stock Manager</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Inventory Access</div>
          </div>
        </div>
      </aside>
      <main className="admin-main" style={{ flex: 1, minWidth: 0, padding: 24 }}>
        {children}
      </main>
    </div>
    </RoleGuard>
  )
}
