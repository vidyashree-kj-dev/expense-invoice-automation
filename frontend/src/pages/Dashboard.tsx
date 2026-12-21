
import { useEffect, useState } from 'react'
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Clock,
  CalendarDays,
} from 'lucide-react'

import RevenueChart from '../components/dashboard/RevenueChart'
import RecentTransactions from '../components/dashboard/RecentTransactions'

import { getInvoices } from '../services/invoices'
import { getExpenses } from '../services/expenses'

import type { Invoice } from '../types/invoice'
import type { Expense } from '../types/expense'

type DateRange = 'this-month' | 'last-month' | 'this-year' | 'all-time'

function Dashboard() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dateRange, setDateRange] = useState<DateRange>('this-year')

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true)
        setError('')

        const [invoiceData, expenseData] = await Promise.all([
          getInvoices(),
          getExpenses(),
        ])

        setInvoices(invoiceData)
        setExpenses(expenseData)
      } catch (err) {
        console.error('Dashboard loading failed:', err)
        setError('Unable to load dashboard data. Please refresh the page.')
      } finally {
        setLoading(false)
      }
    }

    loadDashboard()
  }, [])

  const now = new Date()

  const getDateRange = () => {
    switch (dateRange) {
      case 'this-month':
        return {
          start: new Date(now.getFullYear(), now.getMonth(), 1),
          end: new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            0,
            23,
            59,
            59,
            999
          ),
        }

      case 'last-month':
        return {
          start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
          end: new Date(
            now.getFullYear(),
            now.getMonth(),
            0,
            23,
            59,
            59,
            999
          ),
        }

      case 'this-year':
        return {
          start: new Date(now.getFullYear(), 0, 1),
          end: new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999),
        }

      case 'all-time':
        return null
    }
  }

  const range = getDateRange()

  const isInSelectedRange = (dateValue: string) => {
    if (!range) return true

    const date = new Date(`${dateValue.slice(0, 10)}T12:00:00`)

    return date >= range.start && date <= range.end
  }

  const filteredInvoices = invoices.filter((invoice) =>
    isInSelectedRange(invoice.issue_date)
  )

  const filteredExpenses = expenses.filter((expense) =>
    isInSelectedRange(expense.expense_date)
  )

  // Include currencies from the selected period and all outstanding invoices.
  const outstandingInvoicesAllTime = invoices.filter(
    (invoice) =>
      invoice.status === 'sent' || invoice.status === 'overdue'
  )

  const currencies = Array.from(
    new Set([
      ...filteredInvoices.map((invoice) => invoice.currency),
      ...filteredExpenses.map((expense) => expense.currency),
      ...outstandingInvoicesAllTime.map((invoice) => invoice.currency),
    ])
  )

  const formatAmount = (amount: number, currency: string) =>
    new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount)

  const stats = currencies.map((currency) => {
    const currencyInvoices = filteredInvoices.filter(
      (invoice) => invoice.currency === currency
    )

    const currencyExpenses = filteredExpenses.filter(
      (expense) => expense.currency === currency
    )

    const paidRevenue = currencyInvoices
      .filter((invoice) => invoice.status === 'paid')
      .reduce((sum, invoice) => sum + invoice.total_amount, 0)

    const expenseTotal = currencyExpenses.reduce(
      (sum, expense) => sum + expense.amount,
      0
    )

    const paidExpenseTotal = currencyExpenses
      .filter((expense) => expense.payment_status === 'paid')
      .reduce((sum, expense) => sum + expense.amount, 0)

    // Outstanding invoices are calculated across all dates.
    const currencyOutstandingInvoices = outstandingInvoicesAllTime.filter(
      (invoice) => invoice.currency === currency
    )

    const outstanding = currencyOutstandingInvoices.reduce(
      (sum, invoice) => sum + invoice.total_amount,
      0
    )

    const netCashFlow = paidRevenue - paidExpenseTotal

    return {
      currency,
      paidRevenue,
      expenseTotal,
      outstanding,
      outstandingCount: currencyOutstandingInvoices.length,
      netCashFlow,
    }
  })

  const dateRangeOptions: { label: string; value: DateRange }[] = [
    { label: 'This Month', value: 'this-month' },
    { label: 'Last Month', value: 'last-month' },
    { label: 'This Year', value: 'this-year' },
    { label: 'All Time', value: 'all-time' },
  ]

  const selectedRangeLabel =
    dateRangeOptions.find((option) => option.value === dateRange)?.label

  const icons = [
    {
      title: 'Paid Revenue',
      icon: TrendingUp,
      iconStyle: 'bg-green-100 text-green-600',
    },
    {
      title: 'Total Expenses',
      icon: TrendingDown,
      iconStyle: 'bg-red-100 text-red-600',
    },
    {
      title: 'Outstanding Invoices',
      icon: Clock,
      iconStyle: 'bg-amber-100 text-amber-600',
    },
    {
      title: 'Net Cash Flow',
      icon: Wallet,
      iconStyle: 'bg-blue-100 text-blue-600',
    },
  ]

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your business finances in one place.
          </p>
          <p className="mt-2 text-xs text-green-600">
            Connected to live financial records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <CalendarDays size={18} className="text-slate-500" />
          <select
            value={dateRange}
            onChange={(event) =>
              setDateRange(event.target.value as DateRange)
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            {dateRangeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading dashboard data...</p>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : currencies.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
          No financial records for {selectedRangeLabel?.toLowerCase()}.
        </p>
      ) : (
        currencies.map((currency) => {
          const summary = stats.find((item) => item.currency === currency)!

          const values = [
            summary.paidRevenue,
            summary.expenseTotal,
            summary.outstanding,
            summary.netCashFlow,
          ]

          return (
            <section key={currency} className="space-y-4">
              <h2 className="text-sm font-semibold text-slate-600">
                Financial Summary ({currency}) — {selectedRangeLabel}
              </h2>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {values.map((value, index) => {
                  const Icon = icons[index].icon

                  return (
                    <div
                      key={icons[index].title}
                      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-500">
                          {icons[index].title}
                        </p>

                        <div
                          className={`rounded-lg p-2 ${icons[index].iconStyle}`}
                        >
                          <Icon size={20} />
                        </div>
                      </div>

                      <h3 className="mt-4 text-2xl font-bold text-slate-800">
                        {formatAmount(value, currency)}
                      </h3>

                      <p className="mt-2 text-xs text-slate-500">
                        {index === 2
                          ? `${summary.outstandingCount} invoices awaiting payment (all dates)`
                          : index === 3
                            ? 'Paid revenue minus paid expenses'
                            : 'Based on live records'}
                      </p>
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })
      )}

      {!loading && !error && (
        <>
          <RevenueChart dateRange={dateRange} />
          <RecentTransactions />
        </>
      )}
    </div>
  )
}

export default Dashboard
