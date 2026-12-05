'use client'

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, ChevronLeft, ChevronRight, Eye, History, Pencil, Plus, RefreshCw, Search, Truck, X } from 'lucide-react'
import { API_BASE } from '@/lib/api'

interface Supplier {
  id: number
  supplierCode: string
  companyName: string
  contactPerson: string
  phone: string
  email: string
  address: string
  paymentTerms: string
  category: string
  status: string
  totalPurchaseValue: number
  lastDeliveryDate?: string
}

interface SupplierMovement {
  id: number
  productId: number
  lotId?: number
  movementType: string
  quantityChange: number
  quantityAfter: number
  reason: string
  occurredAt: string
  performedBy: string
}

interface SupplierForm {
  supplierCode: string
  companyName: string
  contactPerson: string
  phone: string
  email: string
  address: string
  paymentTerms: string
  category: string
  status: string
}

const EMPTY_FORM: SupplierForm = {
  supplierCode: '', companyName: '', contactPerson: '', phone: '',
  email: '', address: '', paymentTerms: '', category: '', status: 'ACTIVE',
}
const PAGE_SIZE = 8

async function errorMessage(response: Response) {
  const body = await response.text()
  if (!body) return `Request failed (${response.status})`
  try {
    const parsed: { message?: string } = JSON.parse(body)
    return parsed.message || body
  } catch {
    return body
  }
}

export default function SupplierManagement() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [modal, setModal] = useState<'edit' | 'view' | 'history' | null>(null)
  const [selected, setSelected] = useState<Supplier | null>(null)
  const [form, setForm] = useState<SupplierForm>(EMPTY_FORM)
  const [movements, setMovements] = useState<SupplierMovement[]>([])

  const loadSuppliers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE}/suppliers`)
      if (!response.ok) throw new Error(await errorMessage(response))
      setSuppliers(await response.json())
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load suppliers')
      setSuppliers([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadSuppliers() }, [loadSuppliers])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return suppliers.filter(supplier => !query
      || supplier.companyName?.toLowerCase().includes(query)
      || supplier.contactPerson?.toLowerCase().includes(query)
      || supplier.supplierCode?.toLowerCase().includes(query))
  }, [search, suppliers])
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const visible = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const activeCount = suppliers.filter(supplier => supplier.status === 'ACTIVE').length
  const purchaseValue = suppliers.reduce((total, supplier) => total + (supplier.totalPurchaseValue || 0), 0)

  const notify = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3500)
  }

  const startAdd = () => {
    setSelected(null)
    setForm(EMPTY_FORM)
    setModal('edit')
  }

  const startEdit = (supplier: Supplier) => {
    setSelected(supplier)
    setForm({
      supplierCode: supplier.supplierCode || '',
      companyName: supplier.companyName || '',
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
      paymentTerms: supplier.paymentTerms || '',
      category: supplier.category || '',
      status: supplier.status || 'ACTIVE',
    })
    setModal('edit')
  }

  const saveSupplier = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const response = await fetch(
        selected ? `${API_BASE}/suppliers/${selected.id}` : `${API_BASE}/suppliers`,
        {
          method: selected ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        },
      )
      if (!response.ok) throw new Error(await errorMessage(response))
      setModal(null)
      notify(selected ? 'Supplier updated' : 'Supplier created')
      await loadSuppliers()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save supplier')
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = async (supplier: Supplier) => {
    const nextStatus = supplier.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    setError('')
    try {
      const response = await fetch(`${API_BASE}/suppliers/${supplier.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...supplier, status: nextStatus }),
      })
      if (!response.ok) throw new Error(await errorMessage(response))
      notify(`${supplier.companyName} ${nextStatus === 'ACTIVE' ? 'activated' : 'deactivated'}`)
      await loadSuppliers()
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Could not update supplier status')
    }
  }

  const showHistory = async (supplier: Supplier) => {
    setSelected(supplier)
    setMovements([])
    setModal('history')
    try {
      const response = await fetch(`${API_BASE}/inventory/movements?supplierId=${supplier.id}&page=0&size=50`)
      if (!response.ok) throw new Error(await errorMessage(response))
      const data = await response.json()
      setMovements(data.content || [])
    } catch (historyError) {
      setError(historyError instanceof Error ? historyError.message : 'Could not load supplier stock history')
    }
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Suppliers</h1>
          <p className="page-subtitle">Maintain supplier contacts and review deliveries recorded in the stock ledger.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={() => void loadSuppliers()}><RefreshCw size={14} /> Refresh</button>
          <button type="button" className="btn btn-primary" onClick={startAdd}><Plus size={14} /> Add Supplier</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 20 }}>
        {[
          { label: 'Total Suppliers', value: suppliers.length, icon: <Truck size={16} />, color: '#059669' },
          { label: 'Active Suppliers', value: activeCount, icon: <Building2 size={16} />, color: '#2563eb' },
          { label: 'Recorded Purchase Value', value: `Rs. ${purchaseValue.toLocaleString()}`, icon: <History size={16} />, color: '#7c3aed' },
        ].map(stat => (
          <div key={stat.label} className="admin-card stat-card" style={{ padding: '16px 18px', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>{stat.label}</span>
              <span style={{ color: stat.color }}>{stat.icon}</span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--text-primary)' }}>{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="toolbar">
        <div className="search-wrap" style={{ width: 280 }}>
          <Search className="search-icon" size={14} />
          <input className="admin-input" placeholder="Search supplier or contact..." value={search} onChange={event => { setSearch(event.target.value); setPage(0) }} style={{ paddingLeft: 34, height: 36 }} />
        </div>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--text-muted)' }}>{filtered.length} suppliers</span>
      </div>

      {error && <div role="alert" className="admin-card" style={{ padding: 12, color: 'var(--color-red)', marginBottom: 12 }}>{error}</div>}
      {notice && <div role="status" className="admin-card" style={{ padding: 12, color: 'var(--color-green)', marginBottom: 12 }}>{notice}</div>}

      <div className="admin-card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading suppliers...</div>
        ) : visible.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No suppliers match this search.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="admin-table">
              <thead><tr>{['Supplier ID', 'Company', 'Contact', 'Phone', 'Email', 'Category', 'Payment Terms', 'Status', 'Actions'].map(label => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>{visible.map(supplier => (
                <tr key={supplier.id}>
                  <td style={{ fontFamily: 'monospace' }}>{supplier.supplierCode}</td>
                  <td><div style={{ fontWeight: 600 }}>{supplier.companyName}</div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{supplier.address || '—'}</div></td>
                  <td>{supplier.contactPerson || '—'}</td>
                  <td>{supplier.phone || '—'}</td>
                  <td>{supplier.email || '—'}</td>
                  <td>{supplier.category || '—'}</td>
                  <td>{supplier.paymentTerms || '—'}</td>
                  <td><span className={`badge ${supplier.status === 'ACTIVE' ? 'badge-green' : 'badge-red'}`}>{supplier.status}</span></td>
                  <td><div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" className="btn btn-ghost btn-xs" title="View supplier" onClick={() => { setSelected(supplier); setModal('view') }}><Eye size={13} /></button>
                    <button type="button" className="btn btn-ghost btn-xs" title="Edit supplier" onClick={() => startEdit(supplier)}><Pencil size={13} /></button>
                    <button type="button" className="btn btn-ghost btn-xs" title="Stock history" onClick={() => void showHistory(supplier)}><History size={13} /></button>
                    <button type="button" className="btn btn-ghost btn-xs" title={supplier.status === 'ACTIVE' ? 'Deactivate supplier' : 'Activate supplier'} onClick={() => void toggleStatus(supplier)}>{supplier.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && <div className="pagination" style={{ borderTop: '1px solid var(--border)' }}>
          <button type="button" className="page-btn" onClick={() => setPage(current => Math.max(0, current - 1))} disabled={page === 0}><ChevronLeft size={13} /></button>
          <span style={{ padding: '0 12px', fontSize: 12 }}>Page {page + 1} of {totalPages}</span>
          <button type="button" className="page-btn" onClick={() => setPage(current => Math.min(totalPages - 1, current + 1))} disabled={page + 1 >= totalPages}><ChevronRight size={13} /></button>
        </div>}
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => { if (!saving) setModal(null) }}>
          <div className="modal-box" style={{ maxWidth: modal === 'history' ? 760 : 560, maxHeight: '90vh', overflowY: 'auto' }} onClick={event => event.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div><div className="modal-title">{modal === 'edit' ? (selected ? 'Edit Supplier' : 'Add Supplier') : modal === 'history' ? 'Supplier Stock History' : selected?.companyName}</div>{selected && <div className="modal-subtitle">{selected.supplierCode}</div>}</div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModal(null)} disabled={saving}><X size={16} /></button>
            </div>
            {modal === 'edit' && (
              <form onSubmit={saveSupplier}>
                <div className="form-grid-2">
                  <label className="input-group"><span className="input-label">Company name *</span><input className="admin-input" required maxLength={255} value={form.companyName} onChange={event => setForm({ ...form, companyName: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Supplier code</span><input className="admin-input" maxLength={80} value={form.supplierCode} disabled={Boolean(selected)} onChange={event => setForm({ ...form, supplierCode: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Contact person</span><input className="admin-input" maxLength={120} value={form.contactPerson} onChange={event => setForm({ ...form, contactPerson: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Phone</span><input className="admin-input" type="tel" maxLength={40} value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Email</span><input className="admin-input" type="email" maxLength={255} value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Category supplied</span><input className="admin-input" maxLength={120} value={form.category} onChange={event => setForm({ ...form, category: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Payment terms</span><input className="admin-input" maxLength={120} value={form.paymentTerms} onChange={event => setForm({ ...form, paymentTerms: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Status</span><select className="admin-select" value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
                  <label className="input-group" style={{ gridColumn: '1 / -1' }}><span className="input-label">Address</span><textarea className="admin-input" rows={3} maxLength={255} value={form.address} onChange={event => setForm({ ...form, address: event.target.value })} /></label>
                </div>
                <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Supplier'}</button></div>
              </form>
            )}
            {modal === 'view' && selected && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {[
                ['Company', selected.companyName], ['Contact', selected.contactPerson || '—'],
                ['Phone', selected.phone || '—'], ['Email', selected.email || '—'],
                ['Address', selected.address || '—'], ['Category', selected.category || '—'],
                ['Payment terms', selected.paymentTerms || '—'], ['Total purchases', `Rs. ${(selected.totalPurchaseValue || 0).toLocaleString()}`],
              ].map(([label, value]) => <div key={label} style={{ background: 'var(--bg-hover)', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>{label}</div><div style={{ fontSize: 13, fontWeight: 600, marginTop: 3 }}>{value}</div>
              </div>)}
            </div>}
            {modal === 'history' && (
              movements.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>No receipts or stock movements are linked to this supplier.</p> :
                <div style={{ overflowX: 'auto' }}><table className="admin-table"><thead><tr>{['Date', 'Product ID', 'Type', 'Quantity', 'Reason', 'Performed by'].map(label => <th key={label}>{label}</th>)}</tr></thead>
                  <tbody>{movements.map(movement => <tr key={movement.id}><td>{new Date(movement.occurredAt).toLocaleString()}</td><td>{movement.productId}</td><td>{movement.movementType}</td><td>{movement.quantityChange > 0 ? '+' : ''}{movement.quantityChange}</td><td>{movement.reason}</td><td>{movement.performedBy}</td></tr>)}</tbody>
                </table></div>
            )}
            {(modal === 'view' || modal === 'history') && <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Close</button></div>}
            {error && modal && <div role="alert" style={{ color: 'var(--color-red)', marginTop: 10 }}>{error}</div>}
          </div>
        </div>
      )}
    </div>
  )
}
