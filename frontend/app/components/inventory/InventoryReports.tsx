'use client'

import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, DollarSign, Package, RefreshCw, TrendingDown } from 'lucide-react'
import { API_BASE } from '@/lib/api'

interface Product {
  id: number
  productName: string
  category: string
  stockQuantity: number
  minimumStockLevel: number
}

interface ExpiryLot {
  lotId: number
  productName: string
  category: string
  batchNumber: string
  expiryDate: string
  daysUntilExpiry: number
  location: string
  quantity: number
  status: string
}

interface Movement {
  id: number
  productId: number
  movementType: string
  quantityChange: number
  quantityAfter: number
  reason: string
  occurredAt: string
  performedBy: string
}

interface ReportsData {
  summary: {
    totalProducts: number
    totalStockQuantity: number
    lowStockProductCount: number
    outOfStockProductCount: number
    inventoryValue: number
  }
  lowStock: Product[]
  outOfStock: Product[]
  expiry: ExpiryLot[]
  movements: Movement[]
  valuation: {
    totalInventoryValue: number
    items: Array<{
      productId: number
      productName: string
      category: string
      quantity: number
      unitCost: number
      inventoryValue: number
    }>
  }
}

async function fetchReport<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, { cache: 'no-store' })
  if (!response.ok) {
    const body = await response.text()
    let message = body || `Request failed (${response.status})`
    try {
      const parsed: { message?: string } = JSON.parse(body)
      message = parsed.message || message
    } catch {
      // Preserve the server's non-JSON error text.
    }
    throw new Error(message)
  }
  return response.json()
}

export default function InventoryReports() {
  const [data, setData] = useState<ReportsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const loadReports = useCallback(async () => {
    setRefreshing(true)
    setError('')
    try {
      const movementParams = new URLSearchParams({ page: '0', size: '10' })
      if (fromDate) movementParams.set('from', fromDate)
      if (toDate) movementParams.set('to', toDate)
      const [summary, lowStockPage, outOfStockPage, expiry, movementPage, valuation] = await Promise.all([
        fetchReport<ReportsData['summary']>('/inventory/reports/summary'),
        fetchReport<{ content: Product[] }>('/inventory/reports/low-stock?page=0&size=8'),
        fetchReport<{ content: Product[] }>('/inventory/reports/out-of-stock?page=0&size=8'),
        fetchReport<ExpiryLot[]>('/inventory/reports/expiry?daysAhead=30'),
        fetchReport<{ content: Movement[] }>(`/inventory/movements?${movementParams}`),
        fetchReport<ReportsData['valuation']>('/inventory/reports/valuation?page=0&size=8'),
      ])
      setData({
        summary,
        lowStock: lowStockPage.content,
        outOfStock: outOfStockPage.content,
        expiry,
        movements: movementPage.content,
        valuation,
      })
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load inventory reports')
      setData(null)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [fromDate, toDate])

  useEffect(() => { void loadReports() }, [loadReports])

  const formatMoney = (value: number) => `Rs. ${Number(value || 0).toLocaleString()}`

  return (
    <div className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory Reports</h1>
          <p className="page-subtitle">Current stock, valuation, expiry, and auditable movement reports.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void loadReports()} disabled={refreshing}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="toolbar">
        <label className="input-group"><span className="input-label">Movement from</span><input className="admin-input" type="date" value={fromDate} onChange={event => setFromDate(event.target.value)} /></label>
        <label className="input-group"><span className="input-label">Movement to</span><input className="admin-input" type="date" value={toDate} onChange={event => setToDate(event.target.value)} /></label>
      </div>

      {error && <div role="alert" className="admin-card" style={{ padding: 12, color: 'var(--color-red)', marginBottom: 12 }}>{error}</div>}
      {loading ? (
        <div className="admin-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading reports from the database...</div>
      ) : data ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
            {[
              { label: 'Total Products', value: data.summary.totalProducts.toLocaleString(), icon: <Package size={16} />, color: '#059669' },
              { label: 'Total Stock Units', value: data.summary.totalStockQuantity.toLocaleString(), icon: <Package size={16} />, color: '#2563eb' },
              { label: 'Low / Out of Stock', value: (data.summary.lowStockProductCount + data.summary.outOfStockProductCount).toLocaleString(), icon: <TrendingDown size={16} />, color: '#d97706' },
              { label: 'Inventory Value', value: formatMoney(data.summary.inventoryValue), icon: <DollarSign size={16} />, color: '#7c3aed' },
            ].map(card => (
              <div key={card.label} className="admin-card stat-card" style={{ padding: '16px 18px', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>{card.label}</span><span style={{ color: card.color }}>{card.icon}</span></div>
                <div style={{ fontSize: 21, fontWeight: 900, color: 'var(--text-primary)' }}>{card.value}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
            <section className="admin-card" style={{ padding: 18 }}>
              <h2 className="section-title">Low Stock</h2>
              <ReportProducts products={data.lowStock} emptyText="No low-stock products." />
            </section>
            <section className="admin-card" style={{ padding: 18 }}>
              <h2 className="section-title">Out of Stock</h2>
              <ReportProducts products={data.outOfStock} emptyText="No out-of-stock products." />
            </section>
          </div>

          <section className="admin-card" style={{ padding: 18, marginBottom: 16 }}>
            <h2 className="section-title"><AlertTriangle size={15} /> Expired and Near Expiry</h2>
            {data.expiry.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>No expired or near-expiry stock lots.</p> : (
              <div style={{ overflowX: 'auto' }}><table className="admin-table"><thead><tr>{['Product', 'Batch', 'Expiry', 'Days', 'Quantity', 'Location', 'Status'].map(label => <th key={label}>{label}</th>)}</tr></thead>
                <tbody>{data.expiry.map(lot => <tr key={lot.lotId}><td>{lot.productName}</td><td>{lot.batchNumber}</td><td>{lot.expiryDate}</td><td>{lot.daysUntilExpiry}</td><td>{lot.quantity}</td><td>{lot.location}</td><td>{lot.status}</td></tr>)}</tbody>
              </table></div>
            )}
          </section>

          <section className="admin-card" style={{ padding: 18, marginBottom: 16 }}>
            <h2 className="section-title">Inventory Valuation</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 12 }}>Current on-hand quantity multiplied by each product&apos;s current buying price.</p>
            <div style={{ overflowX: 'auto' }}><table className="admin-table"><thead><tr>{['Product', 'Category', 'Quantity', 'Unit Cost', 'Value'].map(label => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>{data.valuation.items.map(item => <tr key={item.productId}><td>{item.productName}</td><td>{item.category}</td><td>{item.quantity}</td><td>{formatMoney(item.unitCost)}</td><td>{formatMoney(item.inventoryValue)}</td></tr>)}</tbody>
            </table></div>
          </section>

          <section className="admin-card" style={{ padding: 18 }}>
            <h2 className="section-title">Stock Movements</h2>
            <div style={{ overflowX: 'auto' }}><table className="admin-table"><thead><tr>{['Date', 'Product ID', 'Type', 'Quantity Change', 'Balance', 'Reason', 'Performed By'].map(label => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>{data.movements.map(movement => <tr key={movement.id}><td>{new Date(movement.occurredAt).toLocaleString()}</td><td>{movement.productId}</td><td>{movement.movementType}</td><td>{movement.quantityChange > 0 ? '+' : ''}{movement.quantityChange}</td><td>{movement.quantityAfter}</td><td>{movement.reason}</td><td>{movement.performedBy}</td></tr>)}</tbody>
            </table></div>
          </section>
        </>
      ) : null}
    </div>
  )
}

function ReportProducts({ products, emptyText }: { products: Product[]; emptyText: string }) {
  if (products.length === 0) return <p style={{ color: 'var(--text-muted)' }}>{emptyText}</p>
  return (
    <div style={{ overflowX: 'auto' }}><table className="admin-table"><thead><tr>{['Product', 'Category', 'Quantity', 'Minimum'].map(label => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{products.map(product => <tr key={product.id}><td>{product.productName}</td><td>{product.category}</td><td>{product.stockQuantity}</td><td>{product.minimumStockLevel}</td></tr>)}</tbody>
    </table></div>
  )
}
