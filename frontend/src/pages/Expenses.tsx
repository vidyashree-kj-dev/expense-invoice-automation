
import { useEffect, useState, type FormEvent } from 'react'
import {
  Plus,
  Search,
  Receipt,
  ShoppingCart,
  Laptop,
  Car,
  Utensils,
  Paperclip,
  Download,
  Pencil,
  Trash2,
  X,
  Upload,
  Loader2,
} from 'lucide-react'

import {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
} from '../services/expenses'

import {
  getExpenseAttachments,
  uploadExpenseAttachment,
  downloadExpenseAttachment,
  deleteExpenseAttachment,
} from '../services/expenseAttachments'

import type {
  Expense,
  ExpenseCreate,
  PaymentStatus,
} from '../types/expense'

import type { ExpenseAttachment } from '../services/expenseAttachments'

const categories = ['Software', 'Office', 'Travel', 'Food', 'Other']

const categoryIcons: Record<string, typeof Receipt> = {
  Software: Laptop,
  Office: ShoppingCart,
  Travel: Car,
  Food: Utensils,
}

const emptyForm = {
  vendor: '',
  category: 'Software',
  description: '',
  expense_date: new Date().toISOString().split('T')[0],
  amount: '',
  currency: 'EUR',
  payment_status: 'paid' as PaymentStatus,
}

function Expenses() {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [receiptCount, setReceiptCount] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [form, setForm] = useState(emptyForm)

  const [showReceipts, setShowReceipts] = useState(false)
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null)
  const [attachments, setAttachments] = useState<ExpenseAttachment[]>([])
  const [receiptLoading, setReceiptLoading] = useState(false)
  const [uploading, setUploading] = useState(false)

  const loadExpenses = async () => {
    try {
      setError('')
      const data = await getExpenses()
      setExpenses(data)

      // Count actual uploaded attachments across all expenses.
      try {
        const attachmentLists = await Promise.all(
          data.map((expense) => getExpenseAttachments(expense.id))
        )
        setReceiptCount(
          attachmentLists.reduce((total, items) => total + items.length, 0)
        )
      } catch (attachmentError) {
        console.error('Failed to load receipt counts:', attachmentError)
        setReceiptCount(null)
      }
    } catch (err) {
      console.error('Failed to load expenses:', err)
      setError('Unable to load expenses. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadExpenses()
  }, [])

  const openCreateForm = () => {
    setEditingExpense(null)
    setForm(emptyForm)
    setError('')
    setShowForm(true)
  }

  const openEditForm = (expense: Expense) => {
    setEditingExpense(expense)
    setForm({
      vendor: expense.vendor,
      category: expense.category,
      description: expense.description || '',
      expense_date: expense.expense_date,
      amount: String(expense.amount),
      currency: expense.currency,
      payment_status: expense.payment_status,
    })
    setError('')
    setShowForm(true)
  }

  const handleSaveExpense = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    const amount = Number(form.amount)

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Please enter a valid expense amount.')
      return
    }

    const payload: ExpenseCreate = {
      vendor: form.vendor.trim(),
      category: form.category,
      description: form.description.trim() || null,
      expense_date: form.expense_date,
      amount,
      currency: form.currency.toUpperCase(),
      payment_status: form.payment_status,
    }

    try {
      setSaving(true)
      setError('')

      if (editingExpense) {
        await updateExpense(editingExpense.id, payload)
      } else {
        await createExpense(payload)
      }

      setShowForm(false)
      setEditingExpense(null)
      setForm(emptyForm)
      await loadExpenses()
    } catch (err: any) {
      console.error('Failed to save expense:', err)
      setError(
        err.response?.data?.detail || 'Unable to save expense. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteExpense = async (expense: Expense) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete the expense from ${expense.vendor}?`
    )

    if (!confirmed) return

    try {
      setError('')
      await deleteExpense(expense.id)
      await loadExpenses()
    } catch (err) {
      console.error('Failed to delete expense:', err)
      setError('Unable to delete expense. Please try again.')
    }
  }

  const openReceiptManager = async (expense: Expense) => {
    setSelectedExpense(expense)
    setShowReceipts(true)
    setReceiptLoading(true)
    setAttachments([])
    setError('')

    try {
      const data = await getExpenseAttachments(expense.id)
      setAttachments(data)
    } catch (err) {
      console.error('Failed to load receipts:', err)
      setError('Unable to load receipts.')
    } finally {
      setReceiptLoading(false)
    }
  }

  const handleUploadReceipt = async (file?: File) => {
    if (!file || !selectedExpense) return

    try {
      setUploading(true)
      setError('')

      const uploaded = await uploadExpenseAttachment(selectedExpense.id, file)

      setAttachments((previous) => [uploaded, ...previous])
      setReceiptCount((previous) =>
        previous === null ? null : previous + 1
      )
    } catch (err: any) {
      console.error('Receipt upload failed:', err)
      setError(
        err.response?.data?.detail || 'Unable to upload receipt.'
      )
    } finally {
      setUploading(false)
    }
  }

  const handleDownloadReceipt = async (attachment: ExpenseAttachment) => {
    if (!selectedExpense) return

    try {
      const blob = await downloadExpenseAttachment(
        selectedExpense.id,
        attachment.id
      )

      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = attachment.original_filename
      document.body.appendChild(link)
      link.click()
      link.remove()

      window.URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Receipt download failed:', err)
      setError('Unable to download receipt.')
    }
  }

  const handleDeleteReceipt = async (attachment: ExpenseAttachment) => {
    if (!selectedExpense) return

    if (!window.confirm(`Delete ${attachment.original_filename}?`)) return

    try {
      await deleteExpenseAttachment(selectedExpense.id, attachment.id)

      setAttachments((previous) =>
        previous.filter((item) => item.id !== attachment.id)
      )
      setReceiptCount((previous) =>
        previous === null ? null : Math.max(0, previous - 1)
      )
    } catch (err) {
      console.error('Receipt deletion failed:', err)
      setError('Unable to delete receipt.')
    }
  }

  const filteredExpenses = expenses.filter((expense) => {
    const matchesSearch =
      expense.vendor.toLowerCase().includes(search.toLowerCase()) ||
      (expense.description || '').toLowerCase().includes(search.toLowerCase())

    const matchesCategory =
      categoryFilter === 'All' || expense.category === categoryFilter

    return matchesSearch && matchesCategory
  })

  // Keep totals separate by currency; never add unlike currencies together.
  const expenseTotalsByCurrency = expenses.reduce<Record<string, number>>(
    (totals, expense) => {
      const currency = expense.currency.toUpperCase()
      totals[currency] = (totals[currency] || 0) + Number(expense.amount)
      return totals
    },
    {}
  )


  const formatAmount = (amount: number, currency: string) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount)

  const formatDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Expenses</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track and manage your business expenses.
          </p>
          <p className="mt-1 text-xs text-green-600">
            Connected to live expense records.
          </p>
        </div>

        <button
          onClick={openCreateForm}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus size={18} />
          Add Expense
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
          <span>{error}</span>
          <button onClick={() => setError('')}>
            <X size={17} />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Expenses</p>
          <div className="mt-2 space-y-1">
            {loading ? (
              <p className="text-2xl font-bold text-slate-800">...</p>
            ) : Object.keys(expenseTotalsByCurrency).length === 0 ? (
              <p className="text-2xl font-bold text-slate-800">
                {formatAmount(0, 'EUR')}
              </p>
            ) : (
              Object.entries(expenseTotalsByCurrency).map(([currency, total]) => (
                <p key={currency} className="text-2xl font-bold text-slate-800">
                  {formatAmount(total, currency)}
                </p>
              ))
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">All recorded expenses</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Transactions</p>
          <h2 className="mt-2 text-2xl font-bold text-slate-800">
            {loading ? '...' : expenses.length}
          </h2>
          <p className="mt-1 text-xs text-slate-400">Recorded expenses</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Receipts Attached</p>
          <h2 className="mt-2 text-2xl font-bold text-green-600">
            {loading
              ? '...'
              : receiptCount === null
                ? 'Unavailable'
                : `Manage ${receiptCount}`}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Uploaded files across all expenses
          </p>
        </div>
      </div>

      {/* Expense Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-slate-800">All Expenses</h2>
            <p className="mt-1 text-xs text-slate-500">
              Review your recorded expenses.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
              <Search size={17} className="text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search expenses..."
                className="w-full text-sm outline-none sm:w-48"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 outline-none"
            >
              <option value="All">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-4 font-medium">Expense</th>
                <th className="px-5 py-4 font-medium">Vendor</th>
                <th className="px-5 py-4 font-medium">Category</th>
                <th className="px-5 py-4 font-medium">Date</th>
                <th className="px-5 py-4 font-medium">Amount</th>
                <th className="px-5 py-4 font-medium">Payment</th>
                <th className="px-5 py-4 font-medium">Receipts</th>
                <th className="px-5 py-4 font-medium">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-500">
                    <Loader2 className="mx-auto mb-2 animate-spin" size={22} />
                    Loading expenses...
                  </td>
                </tr>
              ) : filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-sm text-slate-500">
                    {expenses.length === 0
                      ? 'No expenses recorded yet. Click Add Expense to get started.'
                      : 'No expenses found.'}
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((expense) => {
                  const Icon = categoryIcons[expense.category] || Receipt

                  return (
                    <tr key={expense.id} className="transition hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                            <Icon size={18} />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-800">
                              {expense.description || expense.vendor}
                            </p>
                            <p className="text-xs text-slate-400">
                              EXP-{String(expense.id).padStart(6, '0')}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {expense.vendor}
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                          {expense.category}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {formatDate(expense.expense_date)}
                      </td>

                      <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                        {formatAmount(Number(expense.amount), expense.currency)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            expense.payment_status === 'paid'
                              ? 'bg-green-50 text-green-600'
                              : expense.payment_status === 'pending'
                                ? 'bg-amber-50 text-amber-600'
                                : 'bg-red-50 text-red-600'
                          }`}
                        >
                          {expense.payment_status}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <button
                          onClick={() => openReceiptManager(expense)}
                          className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
                        >
                          <Paperclip size={15} />
                          Manage
                        </button>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <button
                            title="Edit expense"
                            onClick={() => openEditForm(expense)}
                            className="text-slate-500 hover:text-blue-600"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            title="Delete expense"
                            onClick={() => handleDeleteExpense(expense)}
                            className="text-slate-500 hover:text-red-600"
                          >
                            <Trash2 size={17} />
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

      {/* Add / Edit Expense Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-auto w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-800">
                {editingExpense ? 'Edit Expense' : 'Add Expense'}
              </h2>
              <button
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Vendor
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={200}
                  value={form.vendor}
                  onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                  placeholder="e.g. Amazon Web Services"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  maxLength={1000}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the expense (optional)"
                  rows={2}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Date
                  </label>
                  <input
                    required
                    type="date"
                    value={form.expense_date}
                    onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Amount
                  </label>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Currency
                  </label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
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
                    Payment Status
                  </label>
                  <select
                    value={form.payment_status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        payment_status: e.target.value as PaymentStatus,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="paid">Paid</option>
                    <option value="pending">Pending</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  {saving ? 'Saving...' : editingExpense ? 'Update Expense' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Manager Modal */}
      {showReceipts && selectedExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-auto w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  Expense Receipts
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedExpense.vendor}
                </p>
              </div>
              <button
                onClick={() => setShowReceipts(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={21} />
              </button>
            </div>

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 p-5 text-sm text-blue-600 hover:border-blue-400 hover:bg-blue-50">
              {uploading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Upload size={18} />
              )}
              {uploading ? 'Uploading receipt...' : 'Choose receipt to upload'}
              <input
                type="file"
                accept="image/*,.pdf"
                disabled={uploading}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  void handleUploadReceipt(file)
                  e.target.value = ''
                }}
              />
            </label>

            <div className="mt-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">
                Uploaded Receipts
              </h3>

              {receiptLoading ? (
                <div className="py-6 text-center text-sm text-slate-500">
                  <Loader2 size={20} className="mx-auto mb-2 animate-spin" />
                  Loading receipts...
                </div>
              ) : attachments.length === 0 ? (
                <p className="rounded-lg bg-slate-50 py-6 text-center text-sm text-slate-500">
                  No receipts attached yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {attachments.map((attachment) => (
                    <div
                      key={attachment.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Receipt size={19} className="shrink-0 text-blue-600" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-700">
                            {attachment.original_filename}
                          </p>
                          <p className="text-xs text-slate-400">
                            {(attachment.file_size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <button
                          title="Download receipt"
                          onClick={() => handleDownloadReceipt(attachment)}
                          className="text-slate-500 hover:text-blue-600"
                        >
                          <Download size={17} />
                        </button>

                        <button
                          title="Delete receipt"
                          onClick={() => handleDeleteReceipt(attachment)}
                          className="text-slate-500 hover:text-red-600"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
              <button
                onClick={() => setShowReceipts(false)}
                className="rounded-lg bg-slate-100 px-4 py-2 text-sm text-slate-700 hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Expenses
