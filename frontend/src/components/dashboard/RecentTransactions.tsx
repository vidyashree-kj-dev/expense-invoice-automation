
import { useEffect, useState } from 'react'
import { ArrowUpRight, ArrowDownLeft } from 'lucide-react'

import { getInvoices } from '../../services/invoices'
import { getExpenses } from '../../services/expenses'
import { getCustomers } from '../../services/customers'

import type { Invoice } from '../../types/invoice'
import type { Expense } from '../../types/expense'
import type { Customer } from '../../types/customer'

type Transaction = {
  id: string
  description: string
  party: string
  date: string
  timestamp: number
  amount: number
  currency: string
  type: 'income' | 'expense'
  status: string
}

function RecentTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadTransactions = async () => {
      try {
        const [invoices, expenses, customers] = await Promise.all([
          getInvoices(),
          getExpenses(),
          getCustomers(),
        ])

        const customerMap = new Map<number, string>(
          customers.map((customer: Customer) => [
            customer.id,
            customer.company_name,
          ])
        )

        const invoiceTransactions: Transaction[] = invoices.map(
          (invoice: Invoice) => ({
            id: invoice.invoice_number,
            description: invoice.items?.[0]?.description || 'Invoice',
            party:
              customerMap.get(invoice.customer_id) ||
              `Customer #${invoice.customer_id}`,
            date: new Date(invoice.issue_date).toLocaleDateString('en-GB'),
            timestamp: new Date(invoice.issue_date).getTime(),
            amount: invoice.total_amount,
            currency: invoice.currency,
            type: 'income',
            status: invoice.status,
          })
        )

        const expenseTransactions: Transaction[] = expenses.map(
          (expense: Expense) => ({
            id: `EXP-${expense.id}`,
            description: expense.description || expense.category,
            party: expense.vendor,
            date: new Date(expense.expense_date).toLocaleDateString('en-GB'),
            timestamp: new Date(expense.expense_date).getTime(),
            amount: expense.amount,
            currency: expense.currency,
            type: 'expense',
            status: expense.payment_status,
          })
        )

        const combined = [
          ...invoiceTransactions,
          ...expenseTransactions,
        ]
          .sort((a, b) => b.timestamp - a.timestamp)
          .slice(0, 5)

        setTransactions(combined)
      } catch (err) {
        console.error('Recent transactions loading failed:', err)
        setError('Unable to load recent transactions.')
      } finally {
        setLoading(false)
      }
    }

    loadTransactions()
  }, [])

  const formatAmount = (amount: number, currency: string) =>
    new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount)

  const statusLabel = (status: string) =>
    status.charAt(0).toUpperCase() + status.slice(1)

  const statusStyle = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-green-100 text-green-700'
      case 'sent':
      case 'pending':
        return 'bg-amber-100 text-amber-700'
      case 'overdue':
        return 'bg-red-100 text-red-700'
      case 'draft':
        return 'bg-slate-100 text-slate-700'
      case 'cancelled':
        return 'bg-gray-100 text-gray-600'
      default:
        return 'bg-slate-100 text-slate-700'
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 p-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">
            Recent Transactions
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Latest invoices and expenses — live records
          </p>
        </div>
      </div>

      {loading ? (
        <p className="p-6 text-sm text-slate-500">
          Loading transactions...
        </p>
      ) : error ? (
        <p className="p-6 text-sm text-red-600">{error}</p>
      ) : transactions.length === 0 ? (
        <p className="p-6 text-sm text-slate-500">
          No transactions found. Add an invoice or expense to get started.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-4 font-medium">Transaction</th>
                <th className="px-6 py-4 font-medium">Customer / Vendor</th>
                <th className="px-6 py-4 font-medium">Date</th>
                <th className="px-6 py-4 font-medium">Amount</th>
                <th className="px-6 py-4 font-medium">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {transactions.map((transaction) => (
                <tr
                  key={`${transaction.type}-${transaction.id}`}
                  className="transition hover:bg-slate-50"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`rounded-lg p-2 ${
                          transaction.type === 'income'
                            ? 'bg-green-50 text-green-600'
                            : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {transaction.type === 'income' ? (
                          <ArrowDownLeft size={18} />
                        ) : (
                          <ArrowUpRight size={18} />
                        )}
                      </div>

                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {transaction.description}
                        </p>
                        <p className="text-xs text-slate-400">
                          {transaction.id}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4 text-sm text-slate-600">
                    {transaction.party}
                  </td>

                  <td className="px-6 py-4 text-sm text-slate-600">
                    {transaction.date}
                  </td>

                  <td
                    className={`px-6 py-4 text-sm font-semibold ${
                      transaction.type === 'income'
                        ? 'text-green-600'
                        : 'text-red-600'
                    }`}
                  >
                    {transaction.type === 'income' ? '+' : '-'}
                    {formatAmount(transaction.amount, transaction.currency)}
                  </td>

                  <td className="px-6 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle(transaction.status)}`}
                    >
                      {statusLabel(transaction.status)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default RecentTransactions
