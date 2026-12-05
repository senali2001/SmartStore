'use client'

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowDownToLine, Box, ChevronLeft, ChevronRight,
  ClipboardList, Eye, Package, Pencil, Plus,
  RefreshCw, Search, SlidersHorizontal, X
} from 'lucide-react'
import { API_BASE } from '@/lib/api'

interface Product {
  id: number
  productName: string
  category: string
  unitType: string
  stockQuantity: number
  minimumStockLevel: number
  buyingPrice: number
  sellingPrice: number
  discountPercentage?: number
  manufacturingDate?: string
  expiryDate?: string
  supplierId?: number
  supplierName?: string
  barcode?: string
  brand?: string
  batchNumber?: string
}

interface Supplier {
  id: number
  companyName: string
  status: string
}

interface ProductLot {
  id: number
  productId: number
  batchNumber: string
  expiryDate?: string
  location: string
  quantity: number
  supplierId?: number
}

interface StockMovement {
  id: number
  productId: number
  lotId?: number
  movementType: string
  quantityChange: number
  quantityBefore: number
  quantityAfter: number
  reason: string
  supplierId?: number
  performedBy: string
  occurredAt: string
}

interface ProductForm {
  productName: string
  category: string
  unitType: string
  barcode: string
  brand: string
  buyingPrice: string
  sellingPrice: string
  minimumStockLevel: string
  discountPercentage: string
  manufacturingDate: string
  expiryDate: string
  supplierId: string
}

interface StockInForm {
  quantity: string
  batchNumber: string
  expiryDate: string
  location: string
  supplierId: string
  reason: string
}

const PAGE_SIZE = 10
const EMPTY_PRODUCT: ProductForm = {
  productName: '', category: '', unitType: '', barcode: '', brand: '',
  buyingPrice: '', sellingPrice: '', minimumStockLevel: '0',
  discountPercentage: '0', manufacturingDate: '', expiryDate: '', supplierId: '',
}
const EMPTY_RECEIPT: StockInForm = {
  quantity: '', batchNumber: '', expiryDate: '', location: 'Main Store',
  supplierId: '', reason: 'Supplier delivery',
}

async function responseMessage(response: Response) {
  const body = await response.text()
  if (!body) return `Request failed (${response.status})`
  try {
    const parsed: { message?: string } = JSON.parse(body)
    return parsed.message || body
  } catch {
    return body
  }
}

function money(value: number) {
  return `Rs. ${Number(value || 0).toLocaleString()}`
}

export default function StockManagement() {
  const [products, setProducts] = useState<Product[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('ALL')
  const [status, setStatus] = useState('ALL')
  const [sortBy, setSortBy] = useState('productName')
  const [sortDirection, setSortDirection] = useState('asc')
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [totalProducts, setTotalProducts] = useState(0)
  const [modal, setModal] = useState<'product' | 'stock-in' | 'adjust' | 'history' | 'view' | null>(null)
  const [selected, setSelected] = useState<Product | null>(null)
  const [productForm, setProductForm] = useState<ProductForm>(EMPTY_PRODUCT)
  const [receiptForm, setReceiptForm] = useState<StockInForm>(EMPTY_RECEIPT)
  const [lots, setLots] = useState<ProductLot[]>([])
  const [movements, setMovements] = useState<StockMovement[]>([])
  const [adjustmentType, setAdjustmentType] = useState('ADJUSTMENT')
  const [adjustmentDirection, setAdjustmentDirection] = useState<'increase' | 'decrease'>('decrease')
  const [adjustmentQuantity, setAdjustmentQuantity] = useState('')
  const [adjustmentLotId, setAdjustmentLotId] = useState('')
  const [adjustmentReason, setAdjustmentReason] = useState('')

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError('')
    const params = new URLSearchParams({
      keyword: search,
      category,
      status,
      page: String(page),
      size: String(PAGE_SIZE),
      sortBy,
      direction: sortDirection,
    })
    try {
      const response = await fetch(`${API_BASE}/products/manage?${params}`)
      if (!response.ok) throw new Error(await responseMessage(response))
      const data = await response.json()
      setProducts(data.content || [])
      setTotalPages(data.totalPages || 0)
      setTotalProducts(data.totalElements || 0)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load products')
      setProducts([])
      setTotalPages(0)
      setTotalProducts(0)
    } finally {
      setLoading(false)
    }
  }, [category, page, search, sortBy, sortDirection, status])

  const loadReferences = useCallback(async () => {
    try {
      const [categoryResponse, supplierResponse] = await Promise.all([
        fetch(`${API_BASE}/products/categories`),
        fetch(`${API_BASE}/suppliers`),
      ])
      if (!categoryResponse.ok) throw new Error(await responseMessage(categoryResponse))
      if (!supplierResponse.ok) throw new Error(await responseMessage(supplierResponse))
      const [categoryData, supplierData] = await Promise.all([
        categoryResponse.json(),
        supplierResponse.json(),
      ])
      setCategories(categoryData)
      setSuppliers(supplierData.filter((supplier: Supplier) => supplier.status === 'ACTIVE'))
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load inventory reference data')
    }
  }, [])

  useEffect(() => { void loadProducts() }, [loadProducts])
  useEffect(() => { void loadReferences() }, [loadReferences])

  const lowStockCount = useMemo(
    () => products.filter(product =>
      product.stockQuantity > 0
      && product.minimumStockLevel > 0
      && product.stockQuantity <= product.minimumStockLevel,
    ).length,
    [products],
  )
  const outOfStockCount = useMemo(
    () => products.filter(product => product.stockQuantity <= 0).length,
    [products],
  )

  const notify = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3500)
  }

  const openNewProduct = () => {
    setSelected(null)
    setProductForm(EMPTY_PRODUCT)
    setModal('product')
  }

  const openEditProduct = (product: Product) => {
    setSelected(product)
    setProductForm({
      productName: product.productName || '',
      category: product.category || '',
      unitType: product.unitType || '',
      barcode: product.barcode || '',
      brand: product.brand || '',
      buyingPrice: String(product.buyingPrice ?? ''),
      sellingPrice: String(product.sellingPrice ?? ''),
      minimumStockLevel: String(product.minimumStockLevel ?? 0),
      discountPercentage: String(product.discountPercentage ?? 0),
      manufacturingDate: product.manufacturingDate || '',
      expiryDate: product.expiryDate || '',
      supplierId: product.supplierId ? String(product.supplierId) : '',
    })
    setModal('product')
  }

  const openStockIn = (product: Product) => {
    setSelected(product)
    setReceiptForm(EMPTY_RECEIPT)
    setModal('stock-in')
  }

  const loadLots = async (productId: number) => {
    const response = await fetch(`${API_BASE}/inventory/lots?productId=${productId}`)
    if (!response.ok) throw new Error(await responseMessage(response))
    setLots(await response.json())
  }

  const openAdjustment = async (product: Product) => {
    setSelected(product)
    setLots([])
    setAdjustmentType('ADJUSTMENT')
    setAdjustmentDirection('decrease')
    setAdjustmentQuantity('')
    setAdjustmentLotId('')
    setAdjustmentReason('')
    setModal('adjust')
    try {
      await loadLots(product.id)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load stock lots')
    }
  }

  const openHistory = async (product: Product) => {
    setSelected(product)
    setMovements([])
    setModal('history')
    try {
      const response = await fetch(`${API_BASE}/inventory/movements?productId=${product.id}&page=0&size=50`)
      if (!response.ok) throw new Error(await responseMessage(response))
      const data = await response.json()
      setMovements(data.content || [])
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load movement history')
    }
  }

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (productForm.manufacturingDate && productForm.expiryDate
      && productForm.expiryDate < productForm.manufacturingDate) {
      setError('Expiry date cannot be before manufacturing date')
      return
    }
    setSaving(true)
    setError('')
    const payload = {
      ...productForm,
      buyingPrice: Number(productForm.buyingPrice),
      sellingPrice: Number(productForm.sellingPrice),
      minimumStockLevel: Number(productForm.minimumStockLevel),
      discountPercentage: Number(productForm.discountPercentage),
      supplierId: productForm.supplierId ? Number(productForm.supplierId) : null,
      manufacturingDate: productForm.manufacturingDate || null,
      expiryDate: productForm.expiryDate || null,
      stockQuantity: 0,
    }
    try {
      const response = await fetch(
        selected ? `${API_BASE}/products/${selected.id}` : `${API_BASE}/products`,
        {
          method: selected ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      )
      if (!response.ok) throw new Error(await responseMessage(response))
      setModal(null)
      notify(selected ? 'Product updated' : 'Product created')
      await loadProducts()
      await loadReferences()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save product')
    } finally {
      setSaving(false)
    }
  }

  const receiveStock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected) return
    setSaving(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE}/inventory/stock-in`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: selected.id,
          quantity: Number(receiptForm.quantity),
          batchNumber: receiptForm.batchNumber,
          expiryDate: receiptForm.expiryDate || null,
          location: receiptForm.location,
          supplierId: receiptForm.supplierId ? Number(receiptForm.supplierId) : null,
          reason: receiptForm.reason,
        }),
      })
      if (!response.ok) throw new Error(await responseMessage(response))
      setModal(null)
      notify('Stock receipt recorded')
      await loadProducts()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not receive stock')
    } finally {
      setSaving(false)
    }
  }

  const saveAdjustment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected) return
    const absoluteQuantity = Number(adjustmentQuantity)
    if (adjustmentType !== 'ADJUSTMENT' && adjustmentDirection !== 'decrease') {
      setError('Damaged and expired stock must be recorded as a decrease')
      return
    }
    if ((adjustmentType === 'DAMAGED' || adjustmentType === 'EXPIRED') && !adjustmentLotId) {
      setError('Select the affected batch for damaged or expired stock')
      return
    }
    setSaving(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE}/inventory/adjustments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: selected.id,
          lotId: adjustmentLotId ? Number(adjustmentLotId) : null,
          quantityChange: adjustmentDirection === 'increase' ? absoluteQuantity : -absoluteQuantity,
          movementType: adjustmentType,
          reason: adjustmentReason,
          batchNumber: adjustmentDirection === 'increase' ? `ADJ-${Date.now()}` : null,
          location: 'Main Store',
        }),
      })
      if (!response.ok) throw new Error(await responseMessage(response))
      setModal(null)
      notify('Stock adjustment recorded')
      await loadProducts()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not record adjustment')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Stock Management</h1>
          <p className="page-subtitle">Manage products, receive stock, and review traceable inventory movements.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={() => void loadProducts()}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={openNewProduct}>
            <Plus size={14} /> Add Product
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 20 }}>
        {[
          { label: 'Matching Products', value: totalProducts, icon: <Package size={16} />, color: '#059669' },
          { label: 'Low Stock (this page)', value: lowStockCount, icon: <AlertTriangle size={16} />, color: '#d97706' },
          { label: 'Out of Stock (this page)', value: outOfStockCount, icon: <Box size={16} />, color: '#dc2626' },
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
        <div className="search-wrap" style={{ width: 260 }}>
          <Search className="search-icon" size={14} />
          <input
            className="admin-input"
            placeholder="Search product, barcode, brand..."
            value={search}
            onChange={event => { setSearch(event.target.value); setPage(0) }}
            style={{ paddingLeft: 34, height: 36 }}
          />
        </div>
        <select className="admin-select" value={category} onChange={event => { setCategory(event.target.value); setPage(0) }} style={{ height: 36 }}>
          <option value="ALL">All Categories</option>
          {categories.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
        <select className="admin-select" value={status} onChange={event => { setStatus(event.target.value); setPage(0) }} style={{ height: 36 }}>
          <option value="ALL">All Stock Statuses</option>
          <option value="IN_STOCK">In Stock</option>
          <option value="LOW_STOCK">Low Stock</option>
          <option value="OUT_OF_STOCK">Out of Stock</option>
        </select>
        <select className="admin-select" value={`${sortBy}:${sortDirection}`} onChange={event => {
          const [field, direction] = event.target.value.split(':')
          setSortBy(field)
          setSortDirection(direction)
          setPage(0)
        }} style={{ height: 36 }}>
          <option value="productName:asc">Name A–Z</option>
          <option value="productName:desc">Name Z–A</option>
          <option value="stockQuantity:asc">Quantity low–high</option>
          <option value="stockQuantity:desc">Quantity high–low</option>
          <option value="sellingPrice:asc">Selling price low–high</option>
          <option value="sellingPrice:desc">Selling price high–low</option>
        </select>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--text-muted)' }}>{totalProducts} products</span>
      </div>

      {error && <div role="alert" className="admin-card" style={{ padding: 12, color: 'var(--color-red)', marginBottom: 12 }}>{error}</div>}
      {notice && <div role="status" className="admin-card" style={{ padding: 12, color: 'var(--color-green)', marginBottom: 12 }}>{notice}</div>}

      <div className="admin-card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
            <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite' }} />
            <div style={{ marginTop: 10 }}>Loading products...</div>
          </div>
        ) : products.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No products match these filters.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="admin-table">
              <thead>
                <tr>{['Barcode', 'Product', 'Category', 'Supplier', 'Buying', 'Selling', 'Qty / Min', 'Expiry', 'Actions'].map(label => <th key={label}>{label}</th>)}</tr>
              </thead>
              <tbody>
                {products.map(product => {
                  const low = product.minimumStockLevel > 0 && product.stockQuantity <= product.minimumStockLevel
                  return (
                    <tr key={product.id}>
                      <td style={{ fontFamily: 'monospace', fontSize: 11.5 }}>{product.barcode || '—'}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{product.productName}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{product.brand || '—'} · {product.unitType}</div>
                      </td>
                      <td>{product.category}</td>
                      <td>{product.supplierName || '—'}</td>
                      <td>{money(product.buyingPrice)}</td>
                      <td>{money(product.sellingPrice)}</td>
                      <td style={{ color: low || product.stockQuantity <= 0 ? 'var(--color-red)' : 'var(--text-primary)', fontWeight: 700 }}>
                        {product.stockQuantity ?? 0} / {product.minimumStockLevel ?? 0}
                      </td>
                      <td>{product.expiryDate || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button type="button" className="btn btn-ghost btn-xs" title="View product" onClick={() => { setSelected(product); setModal('view') }}><Eye size={13} /></button>
                          <button type="button" className="btn btn-ghost btn-xs" title="Edit product" onClick={() => openEditProduct(product)}><Pencil size={13} /></button>
                          <button type="button" className="btn btn-ghost btn-xs" title="Receive stock" onClick={() => openStockIn(product)}><ArrowDownToLine size={13} /></button>
                          <button type="button" className="btn btn-ghost btn-xs" title="Adjust stock" onClick={() => void openAdjustment(product)}><SlidersHorizontal size={13} /></button>
                          <button type="button" className="btn btn-ghost btn-xs" title="Movement history" onClick={() => void openHistory(product)}><ClipboardList size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="pagination" style={{ borderTop: '1px solid var(--border)' }}>
            <button type="button" className="page-btn" onClick={() => setPage(current => Math.max(0, current - 1))} disabled={page === 0}><ChevronLeft size={13} /></button>
            <span style={{ padding: '0 12px', fontSize: 12 }}>Page {page + 1} of {totalPages}</span>
            <button type="button" className="page-btn" onClick={() => setPage(current => Math.min(totalPages - 1, current + 1))} disabled={page + 1 >= totalPages}><ChevronRight size={13} /></button>
          </div>
        )}
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => { if (!saving) setModal(null) }}>
          <div className="modal-box" style={{ maxWidth: modal === 'history' ? 760 : 620, maxHeight: '90vh', overflowY: 'auto' }} onClick={event => event.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <div className="modal-title">
                  {modal === 'product' ? (selected ? 'Edit Product' : 'Add Product')
                    : modal === 'stock-in' ? 'Receive Stock'
                    : modal === 'adjust' ? 'Adjust Stock'
                    : modal === 'history' ? 'Stock Movement History'
                    : selected?.productName}
                </div>
                {selected && modal !== 'product' && <div className="modal-subtitle">{selected.productName}</div>}
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModal(null)} disabled={saving}><X size={16} /></button>
            </div>

            {modal === 'product' && (
              <form onSubmit={saveProduct}>
                <div className="form-grid-2">
                  <label className="input-group"><span className="input-label">Product name *</span><input className="admin-input" required maxLength={120} value={productForm.productName} onChange={event => setProductForm({ ...productForm, productName: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Category *</span><input className="admin-input" required list="product-categories" maxLength={80} value={productForm.category} onChange={event => setProductForm({ ...productForm, category: event.target.value })} /><datalist id="product-categories">{categories.map(item => <option key={item} value={item} />)}</datalist></label>
                  <label className="input-group"><span className="input-label">Unit type *</span><input className="admin-input" required maxLength={40} value={productForm.unitType} onChange={event => setProductForm({ ...productForm, unitType: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Barcode</span><input className="admin-input" maxLength={80} value={productForm.barcode} onChange={event => setProductForm({ ...productForm, barcode: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Brand</span><input className="admin-input" maxLength={80} value={productForm.brand} onChange={event => setProductForm({ ...productForm, brand: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Supplier</span><select className="admin-select" value={productForm.supplierId} onChange={event => setProductForm({ ...productForm, supplierId: event.target.value })}><option value="">No supplier</option>{suppliers.map(supplier => <option key={supplier.id} value={supplier.id}>{supplier.companyName}</option>)}</select></label>
                  <label className="input-group"><span className="input-label">Buying price *</span><input className="admin-input" type="number" min="0" step="0.01" required value={productForm.buyingPrice} onChange={event => setProductForm({ ...productForm, buyingPrice: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Selling price *</span><input className="admin-input" type="number" min="0" step="0.01" required value={productForm.sellingPrice} onChange={event => setProductForm({ ...productForm, sellingPrice: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Minimum stock *</span><input className="admin-input" type="number" min="0" step="0.01" required value={productForm.minimumStockLevel} onChange={event => setProductForm({ ...productForm, minimumStockLevel: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Discount (%)</span><input className="admin-input" type="number" min="0" max="100" step="0.01" value={productForm.discountPercentage} onChange={event => setProductForm({ ...productForm, discountPercentage: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Manufacturing date</span><input className="admin-input" type="date" value={productForm.manufacturingDate} onChange={event => setProductForm({ ...productForm, manufacturingDate: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Expiry date</span><input className="admin-input" type="date" value={productForm.expiryDate} onChange={event => setProductForm({ ...productForm, expiryDate: event.target.value })} /></label>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Product'}</button>
                </div>
              </form>
            )}

            {modal === 'stock-in' && (
              <form onSubmit={receiveStock}>
                <div className="form-grid-2">
                  <label className="input-group"><span className="input-label">Quantity received *</span><input className="admin-input" type="number" min="0.01" step="0.01" required value={receiptForm.quantity} onChange={event => setReceiptForm({ ...receiptForm, quantity: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Batch number *</span><input className="admin-input" required maxLength={80} value={receiptForm.batchNumber} onChange={event => setReceiptForm({ ...receiptForm, batchNumber: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Expiry date</span><input className="admin-input" type="date" value={receiptForm.expiryDate} onChange={event => setReceiptForm({ ...receiptForm, expiryDate: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Location *</span><input className="admin-input" required maxLength={100} value={receiptForm.location} onChange={event => setReceiptForm({ ...receiptForm, location: event.target.value })} /></label>
                  <label className="input-group"><span className="input-label">Supplier</span><select className="admin-select" value={receiptForm.supplierId} onChange={event => setReceiptForm({ ...receiptForm, supplierId: event.target.value })}><option value="">Not specified</option>{suppliers.map(supplier => <option key={supplier.id} value={supplier.id}>{supplier.companyName}</option>)}</select></label>
                  <label className="input-group"><span className="input-label">Reason *</span><input className="admin-input" required maxLength={200} value={receiptForm.reason} onChange={event => setReceiptForm({ ...receiptForm, reason: event.target.value })} /></label>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Recording...' : 'Record Receipt'}</button>
                </div>
              </form>
            )}

            {modal === 'adjust' && (
              <form onSubmit={saveAdjustment}>
                <div className="form-grid-2">
                  <label className="input-group"><span className="input-label">Adjustment type *</span><select className="admin-select" value={adjustmentType} onChange={event => setAdjustmentType(event.target.value)}><option value="ADJUSTMENT">Count adjustment</option><option value="DAMAGED">Damaged</option><option value="EXPIRED">Expired</option></select></label>
                  <label className="input-group"><span className="input-label">Direction *</span><select className="admin-select" value={adjustmentDirection} disabled={adjustmentType !== 'ADJUSTMENT'} onChange={event => setAdjustmentDirection(event.target.value as 'increase' | 'decrease')}><option value="decrease">Decrease stock</option><option value="increase">Increase stock</option></select></label>
                  <label className="input-group"><span className="input-label">Quantity *</span><input className="admin-input" type="number" min="0.01" step="0.01" required value={adjustmentQuantity} onChange={event => setAdjustmentQuantity(event.target.value)} /></label>
                  <label className="input-group"><span className="input-label">Stock lot {adjustmentType !== 'ADJUSTMENT' ? '*' : ''}</span><select className="admin-select" required={adjustmentType !== 'ADJUSTMENT'} value={adjustmentLotId} onChange={event => setAdjustmentLotId(event.target.value)}><option value="">Choose lot (FEFO if blank)</option>{lots.map(lot => <option key={lot.id} value={lot.id}>{lot.batchNumber} · {lot.location} · {lot.quantity} units{lot.expiryDate ? ` · exp ${lot.expiryDate}` : ''}</option>)}</select></label>
                  <label className="input-group" style={{ gridColumn: '1 / -1' }}><span className="input-label">Reason *</span><input className="admin-input" required minLength={3} maxLength={200} value={adjustmentReason} onChange={event => setAdjustmentReason(event.target.value)} /></label>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Recording...' : 'Record Adjustment'}</button>
                </div>
              </form>
            )}

            {modal === 'history' && (
              <div style={{ overflowX: 'auto' }}>
                {movements.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>No stock movements recorded.</p> : (
                  <table className="admin-table">
                    <thead><tr>{['Date', 'Type', 'Quantity', 'Balance', 'Reason', 'Performed by'].map(label => <th key={label}>{label}</th>)}</tr></thead>
                    <tbody>{movements.map(movement => (
                      <tr key={movement.id}>
                        <td>{new Date(movement.occurredAt).toLocaleString()}</td>
                        <td>{movement.movementType}</td>
                        <td style={{ color: movement.quantityChange < 0 ? 'var(--color-red)' : 'var(--color-green)' }}>{movement.quantityChange > 0 ? '+' : ''}{movement.quantityChange}</td>
                        <td>{movement.quantityAfter}</td>
                        <td>{movement.reason}</td>
                        <td>{movement.performedBy}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                )}
              </div>
            )}

            {modal === 'view' && selected && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[
                  ['Barcode', selected.barcode || '—'],
                  ['Category', selected.category],
                  ['Brand', selected.brand || '—'],
                  ['Supplier', selected.supplierName || '—'],
                  ['Buying price', money(selected.buyingPrice)],
                  ['Selling price', money(selected.sellingPrice)],
                  ['Quantity', `${selected.stockQuantity} ${selected.unitType}`],
                  ['Minimum quantity', `${selected.minimumStockLevel} ${selected.unitType}`],
                  ['Batch (legacy)', selected.batchNumber || 'Use lot history'],
                  ['Expiry (legacy)', selected.expiryDate || 'Use lot history'],
                ].map(([label, value]) => (
                  <div key={label} style={{ background: 'var(--bg-hover)', borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>{label}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginTop: 3 }}>{value}</div>
                  </div>
                ))}
              </div>
            )}

            {error && <div role="alert" style={{ color: 'var(--color-red)', marginTop: 12 }}>{error}</div>}
            {modal === 'view' && (
              <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Close</button></div>
            )}
            {modal === 'history' && (
              <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Close</button></div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
