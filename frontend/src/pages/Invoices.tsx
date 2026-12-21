
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Plus,
  Search,
  Download,
  Eye,
  FileText,
  X,
  Trash2,
  RefreshCw,
} from 'lucide-react'

import { getInvoices, createInvoice, updateInvoiceStatus, downloadInvoicePdf } from '../services/invoices'
import { getCustomers } from '../services/customers'

import type {
  Invoice,
  InvoiceCreate,
  InvoiceStatus,
  InvoiceItemCreate,
} from '../types/invoice'
import type { Customer } from '../types/customer'

const statuses: InvoiceStatus[] = [
  'draft',
  'sent',
  'paid',
  'overdue',
  'cancelled',
]

const today = () => {
  const date = new Date()
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10)
}

const emptyItem: InvoiceItemCreate = {
  description: '',
  quantity: 1,
  unit_price: 0,
}

function formatDate(value: string) {
  if (!value) return '-'

  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(
    'en-GB',
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }
  )
}

function formatAmount(amount: number, currency = 'EUR') {
  try {
    return new Intl.NumberFormat('en-IE', {
      style: 'currency',
      currency,
    }).format(amount)
  } catch {
    return `${currency} ${amount.toFixed(2)}`
  }
}

function getStatusStyle(status: string) {
  switch (status) {
    case 'paid':
      return 'bg-green-100 text-green-700'
    case 'sent':
      return 'bg-blue-100 text-blue-700'
    case 'draft':
      return 'bg-slate-100 text-slate-700'
    case 'overdue':
      return 'bg-red-100 text-red-700'
    case 'cancelled':
      return 'bg-gray-100 text-gray-600'
    default:
      return 'bg-slate-100 text-slate-700'
  }
}

function getErrorMessage(error: unknown) {
  const apiError = error as {
    response?: {
      data?: {
        detail?: string | { msg?: string }[]
      }
    }
    message?: string
  }

  const detail = apiError.response?.data?.detail

  if (typeof detail === 'string') return detail

  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg || 'Invalid input').join(', ')
  }

  return apiError.message || 'Something went wrong. Please try again.'
}

function Invoices() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null)

  const [saving, setSaving] = useState(false)
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  const [formError, setFormError] = useState('')

  const [form, setForm] = useState<InvoiceCreate>({
    customer_id: 0,
    invoice_number: '',
    issue_date: today(),
    due_date: today(),
    currency: 'EUR',
    vat_rate: 0,
    items: [{ ...emptyItem }],
  })

  const fetchData = async () => {
    try {
      setLoading(true)
      setError('')

      const [invoiceData, customerData] = await Promise.all([
        getInvoices(),
        getCustomers(),
      ])

      setInvoices(invoiceData)
      setCustomers(customerData)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const customerMap = useMemo(() => {
    return new Map(customers.map((customer) => [customer.id, customer]))
  }, [customers])

  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const customer = customerMap.get(invoice.customer_id)

      const matchesSearch =
        invoice.invoice_number.toLowerCase().includes(search.toLowerCase()) ||
        (customer?.company_name || '').toLowerCase().includes(search.toLowerCase())

      const matchesStatus =
        statusFilter === 'all' || invoice.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [invoices, customerMap, search, statusFilter])

  const paidCount = invoices.filter((invoice) => invoice.status === 'paid').length

  const outstandingCount = invoices.filter((invoice) =>
    ['draft', 'sent', 'overdue'].includes(invoice.status)
  ).length

  const subtotal = form.items.reduce(
    (total, item) => total + item.quantity * item.unit_price,
    0
  )

  const vatAmount = subtotal * (form.vat_rate / 100)
  const totalAmount = subtotal + vatAmount

  const updateFormItem = (
    index: number,
    field: keyof InvoiceItemCreate,
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: field === 'description' ? value : Number(value),
            }
          : item
      ),
    }))
  }

  const addItem = () => {
    setForm((current) => ({
      ...current,
      items: [...current.items, { ...emptyItem }],
    }))
  }

  const removeItem = (index: number) => {
    setForm((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  const resetForm = () => {
    setForm({
      customer_id: 0,
      invoice_number: '',
      issue_date: today(),
      due_date: today(),
      currency: 'EUR',
      vat_rate: 0,
      items: [{ ...emptyItem }],
    })
    setFormError('')
  }

  const handleCreateInvoice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')

    if (!form.customer_id) {
      setFormError('Please select a customer.')
      return
    }

    if (form.due_date < form.issue_date) {
      setFormError('Due date cannot be earlier than issue date.')
      return
    }

    if (
      form.items.some(
        (item) =>
          !item.description.trim() ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.unit_price) ||
          item.unit_price < 0
      )
    ) {
      setFormError('Enter a valid description, quantity and unit price for every item.')
      return
    }

    try {
      setSaving(true)

      const payload: InvoiceCreate = {
        ...form,
        items: form.items.map((item) => ({
          ...item,
          description: item.description.trim(),
        })),
      }

      const newInvoice = await createInvoice(payload)

      setInvoices((current) => [newInvoice, ...current])
      setShowCreateModal(false)
      resetForm()
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleStatusChange = async (
    invoiceId: number,
    status: InvoiceStatus
  ) => {
    const previousInvoices = invoices

    setInvoices((current) =>
      current.map((invoice) =>
        invoice.id === invoiceId ? { ...invoice, status } : invoice
      )
    )

    try {
      setUpdatingId(invoiceId)

      const updatedInvoice = await updateInvoiceStatus(invoiceId, { status })

      setInvoices((current) =>
        current.map((invoice) =>
          invoice.id === invoiceId ? updatedInvoice : invoice
        )
      )
    } catch (err) {
      setInvoices(previousInvoices)
      setError(getErrorMessage(err))
    } finally {
      setUpdatingId(null)
    }
  }

  const handleDownload = async (invoice: Invoice) => {
    try {
      setDownloadingId(invoice.id)

      const blob = await downloadInvoicePdf(invoice.id)
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = `${invoice.invoice_number}.pdf`

      document.body.appendChild(link)
      link.click()
      link.remove()

      window.URL.revokeObjectURL(url)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setDownloadingId(null)
    }
  }

  const openCreateModal = () => {
    resetForm()

    if (customers.length === 0) {
      setError('Add a customer before creating an invoice.')
      return
    }

    setForm((current) => ({
      ...current,
      customer_id: customers[0].id,
      invoice_number: `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, '0')}`,
    }))

    setShowCreateModal(true)
  }

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Invoices</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, manage and track your invoices.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus size={18} />
          Create Invoice
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError('')} title="Dismiss error">
            <X size={18} />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Invoices</p>
          <h2 className="mt-2 text-2xl font-bold text-slate-800">
            {invoices.length}
          </h2>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Paid Invoices</p>
          <h2 className="mt-2 text-2xl font-bold text-green-600">
            {paidCount}
          </h2>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Outstanding Invoices</p>
          <h2 className="mt-2 text-2xl font-bold text-amber-600">
            {outstandingCount}
          </h2>
        </div>
      </div>

      {/* Invoice Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-slate-800">All Invoices</h2>
            <p className="mt-1 text-xs text-slate-500">
              Manage your invoice records.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
              <Search size={17} className="text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search invoices..."
                className="w-full text-sm outline-none sm:w-48"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 outline-none"
            >
              <option value="all">All Statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>

            <button
              onClick={fetchData}
              disabled={loading}
              title="Refresh invoices"
              className="flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-4 font-medium">Invoice</th>
                <th className="px-5 py-4 font-medium">Customer</th>
                <th className="px-5 py-4 font-medium">Issue Date</th>
                <th className="px-5 py-4 font-medium">Due Date</th>
                <th className="px-5 py-4 font-medium">Amount</th>
                <th className="px-5 py-4 font-medium">Status</th>
                <th className="px-5 py-4 font-medium">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    Loading invoices...
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((invoice) => {
                  const customer = customerMap.get(invoice.customer_id)

                  return (
                    <tr key={invoice.id} className="transition hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <FileText size={18} className="text-blue-600" />
                          <span className="text-sm font-medium text-slate-800">
                            {invoice.invoice_number}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-slate-800">
                          {customer?.company_name || `Customer #${invoice.customer_id}`}
                        </p>
                        <p className="text-xs text-slate-400">
                          {customer?.email || ''}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {formatDate(invoice.issue_date)}
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {formatDate(invoice.due_date)}
                      </td>

                      <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                        {formatAmount(invoice.total_amount, invoice.currency)}
                      </td>

                      <td className="px-5 py-4">
                        <select
                          value={invoice.status}
                          disabled={updatingId === invoice.id}
                          onChange={(event) =>
                            handleStatusChange(
                              invoice.id,
                              event.target.value as InvoiceStatus
                            )
                          }
                          className={`rounded-full px-3 py-1 text-xs font-medium outline-none ${getStatusStyle(invoice.status)}`}
                        >
                          {statuses.map((status) => (
                            <option key={status} value={status}>
                              {status.charAt(0).toUpperCase() + status.slice(1)}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3 text-slate-500">
                          <button
                            title="View invoice"
                            onClick={() => setSelectedInvoice(invoice)}
                            className="hover:text-blue-600"
                          >
                            <Eye size={17} />
                          </button>

                          <button
                            title="Download invoice"
                            onClick={() => handleDownload(invoice)}
                            disabled={downloadingId === invoice.id}
                            className="hover:text-blue-600 disabled:opacity-50"
                          >
                            <Download size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Invoice Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  Create Invoice
                </h2>
                <p className="text-xs text-slate-500">
                  Enter invoice details and line items.
                </p>
              </div>

              <button
                onClick={() => {
                  setShowCreateModal(false)
                  resetForm()
                }}
                className="text-slate-500 hover:text-slate-800"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateInvoice} className="space-y-5 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Customer
                  </label>
                  <select
                    required
                    value={form.customer_id}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        customer_id: Number(event.target.value),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value={0}>Select customer</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.company_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Invoice Number
                  </label>
                  <input
                    required
                    value={form.invoice_number}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        invoice_number: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Issue Date
                  </label>
                  <input
                    required
                    type="date"
                    value={form.issue_date}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        issue_date: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Due Date
                  </label>
                  <input
                    required
                    type="date"
                    min={form.issue_date}
                    value={form.due_date}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        due_date: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Currency
                  </label>
                  <select
                    value={form.currency}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        currency: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="EUR">EUR (€)</option>
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    VAT Rate (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.vat_rate}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        vat_rate: Number(event.target.value),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Line Items */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-semibold text-slate-800">Invoice Items</h3>

                  <button
                    type="button"
                    onClick={addItem}
                    className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
                  >
                    <Plus size={16} />
                    Add Item
                  </button>
                </div>

                <div className="space-y-3">
                  {form.items.map((item, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-5">
                        <label className="mb-1 block text-xs text-slate-500">
                          Description
                        </label>
                        <input
                          required
                          value={item.description}
                          onChange={(event) =>
                            updateFormItem(index, 'description', event.target.value)
                          }
                          placeholder="Service or product"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs text-slate-500">
                          Quantity
                        </label>
                        <input
                          required
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(event) =>
                            updateFormItem(index, 'quantity', event.target.value)
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs text-slate-500">
                          Unit Price
                        </label>
                        <input
                          required
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unit_price}
                          onChange={(event) =>
                            updateFormItem(index, 'unit_price', event.target.value)
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                        />
                      </div>

                      <div className="flex items-end justify-between sm:col-span-2">
                        <p className="pb-2 text-sm font-semibold text-slate-700">
                          {formatAmount(
                            item.quantity * item.unit_price,
                            form.currency
                          )}
                        </p>

                        {form.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            title="Remove item"
                            className="pb-2 text-red-500 hover:text-red-700"
                          >
                            <Trash2 size={17} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Invoice Totals */}
              <div className="ml-auto max-w-sm space-y-2 rounded-lg bg-slate-50 p-4">
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatAmount(subtotal, form.currency)}</span>
                </div>

                <div className="flex justify-between text-sm text-slate-600">
                  <span>VAT ({form.vat_rate}%)</span>
                  <span>{formatAmount(vatAmount, form.currency)}</span>
                </div>

                <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-800">
                  <span>Total</span>
                  <span>{formatAmount(totalAmount, form.currency)}</span>
                </div>
              </div>

              {formError && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false)
                    resetForm()
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Creating...' : 'Create Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Invoice Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  {selectedInvoice.invoice_number}
                </h2>
                <p className="text-xs text-slate-500">Invoice details</p>
              </div>

              <button
                onClick={() => setSelectedInvoice(null)}
                className="text-slate-500 hover:text-slate-800"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Customer</p>
                  <p className="font-medium text-slate-800">
                    {customerMap.get(selectedInvoice.customer_id)?.company_name ||
                      `Customer #${selectedInvoice.customer_id}`}
                  </p>
                  <p className="text-sm text-slate-500">
                    {customerMap.get(selectedInvoice.customer_id)?.email || ''}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Status</p>
                  <span className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-medium ${getStatusStyle(selectedInvoice.status)}`}>
                    {selectedInvoice.status}
                  </span>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Issue Date</p>
                  <p className="text-sm font-medium text-slate-800">
                    {formatDate(selectedInvoice.issue_date)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Due Date</p>
                  <p className="text-sm font-medium text-slate-800">
                    {formatDate(selectedInvoice.due_date)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3">Qty</th>
                      <th className="px-4 py-3">Unit Price</th>
                      <th className="px-4 py-3">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedInvoice.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3 text-sm text-slate-800">
                          {item.description}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600">
                          {formatAmount(item.unit_price, selectedInvoice.currency)}
                        </td>
                        <td className="px-4 py-3 text-sm font-medium text-slate-800">
                          {formatAmount(item.line_total, selectedInvoice.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="ml-auto max-w-xs space-y-2">
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatAmount(selectedInvoice.subtotal, selectedInvoice.currency)}</span>
                </div>

                <div className="flex justify-between text-sm text-slate-600">
                  <span>VAT ({selectedInvoice.vat_rate}%)</span>
                  <span>{formatAmount(selectedInvoice.vat_amount, selectedInvoice.currency)}</span>
                </div>

                <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-800">
                  <span>Total</span>
                  <span>{formatAmount(selectedInvoice.total_amount, selectedInvoice.currency)}</span>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => handleDownload(selectedInvoice)}
                  disabled={downloadingId === selectedInvoice.id}
                  className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Download size={16} />
                  {downloadingId === selectedInvoice.id ? 'Downloading...' : 'Download PDF'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Invoices
