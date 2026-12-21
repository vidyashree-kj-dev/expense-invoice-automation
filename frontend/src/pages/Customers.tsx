
import { useEffect, useState } from 'react'
import {
  Search,
  Users,
  Mail,
  Phone,
  Plus,
  X,
  Pencil,
  Trash2,
} from 'lucide-react'

import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from '../services/customers'

import type { Customer } from '../types/customer'

type CustomerForm = Omit<Customer, 'id' | 'user_id'>

const emptyForm: CustomerForm = {
  company_name: '',
  contact_person: '',
  email: '',
  phone: '',
  billing_address: '',
  tax_id: '',
}

function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<CustomerForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [deletingCustomerId, setDeletingCustomerId] = useState<number | null>(null)

  const fetchCustomers = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getCustomers()
      setCustomers(data)
    } catch {
      setError('Unable to load customers. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchCustomers()
  }, [])

  const openAddForm = () => {
    setEditingCustomer(null)
    setForm(emptyForm)
    setError('')
    setShowForm(true)
  }

  const handleEdit = (customer: Customer) => {
    setEditingCustomer(customer)

    setForm({
      company_name: customer.company_name ?? '',
      contact_person: customer.contact_person ?? '',
      email: customer.email ?? '',
      phone: customer.phone ?? '',
      billing_address: customer.billing_address ?? '',
      tax_id: customer.tax_id ?? '',
    })

    setError('')
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingCustomer(null)
    setForm(emptyForm)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    try {
      setSaving(true)
      setError('')

      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, form)
      } else {
        await createCustomer(form)
      }

      closeForm()
      await fetchCustomers()
    } catch {
      setError(
        editingCustomer
          ? 'Unable to update customer. Please try again.'
          : 'Unable to create customer. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (customer: Customer) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${customer.company_name}?`
    )

    if (!confirmed) return

    try {
      setDeletingCustomerId(customer.id)
      setError('')

      await deleteCustomer(customer.id)
      await fetchCustomers()
    } catch {
      setError('Failed to delete customer. Please try again.')
    } finally {
      setDeletingCustomerId(null)
    }
  }

  const updateField = (field: keyof CustomerForm, value: string) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const filteredCustomers = customers.filter((customer) => {
    const query = search.toLowerCase()

    return (
      (customer.company_name ?? '').toLowerCase().includes(query) ||
      (customer.contact_person ?? '').toLowerCase().includes(query) ||
      (customer.email ?? '').toLowerCase().includes(query)
    )
  })

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Customers
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your customer information and relationships.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus size={17} />
          Add Customer
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Customers</p>
          <h2 className="mt-2 text-2xl font-bold text-slate-800">
            {loading ? '...' : customers.length}
          </h2>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">
            Customers with Contact Details
          </p>
          <h2 className="mt-2 text-2xl font-bold text-green-600">
            {loading
              ? '...'
              : customers.filter((customer) => customer.email || customer.phone).length}
          </h2>
        </div>
      </div>

      {/* Customers Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* Search */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-slate-800">All Customers</h2>
            <p className="mt-1 text-xs text-slate-500">
              View and search your customer records.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
            <Search size={17} className="text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customers..."
              className="w-full text-sm outline-none sm:w-56"
            />
          </div>
        </div>

        {loading ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            Loading customers...
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-medium">Customer</th>
                  <th className="px-5 py-4 font-medium">Contact</th>
                  <th className="px-5 py-4 font-medium">Billing Address</th>
                  <th className="px-5 py-4 font-medium">Tax ID</th>
                  <th className="px-5 py-4 font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                          <Users size={19} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-800">
                            {customer.company_name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {customer.contact_person}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="flex items-center gap-2 text-sm text-slate-600">
                        <Mail size={14} />
                        {customer.email}
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                        <Phone size={13} />
                        {customer.phone || 'Not provided'}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-600">
                      {customer.billing_address || 'Not provided'}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-600">
                      {customer.tax_id || 'Not provided'}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(customer)}
                          disabled={deletingCustomerId !== null}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                        >
                          <Pencil size={15} />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(customer)}
                          disabled={deletingCustomerId !== null}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 size={15} />
                          {deletingCustomerId === customer.id
                            ? 'Deleting...'
                            : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredCustomers.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-10 text-center text-sm text-slate-500"
                    >
                      {search
                        ? 'No matching customers found.'
                        : 'No customers found. Add your first customer.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Customer Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-slate-800">
                {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
              </h2>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Company Name *
                </label>
                <input
                  required
                  value={form.company_name}
                  onChange={(e) => updateField('company_name', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  placeholder="Example GmbH"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Contact Person *
                </label>
                <input
                  required
                  value={form.contact_person}
                  onChange={(e) => updateField('contact_person', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  placeholder="John Doe"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Email *
                </label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  placeholder="john@example.com"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Phone
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  placeholder="+49 123456789"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Billing Address
                </label>
                <textarea
                  value={form.billing_address}
                  onChange={(e) => updateField('billing_address', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  placeholder="Berlin, Germany"
                  rows={3}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Tax ID
                </label>
                <input
                  value={form.tax_id}
                  onChange={(e) => updateField('tax_id', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  placeholder="DE123456789"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : editingCustomer
                      ? 'Update Customer'
                      : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Customers
