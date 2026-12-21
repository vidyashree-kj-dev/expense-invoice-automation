
import { useEffect, useState } from 'react'

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

import { getInvoices } from '../../services/invoices'
import { getExpenses } from '../../services/expenses'

import type { Invoice } from '../../types/invoice'
import type { Expense } from '../../types/expense'

type DateRange = 'this-month' | 'last-month' | 'this-year' | 'all-time'

interface RevenueChartProps {
  dateRange: DateRange
}

const months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

function RevenueChart({ dateRange }: RevenueChartProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadChartData = async () => {
      try {
        const [invoiceData, expenseData] = await Promise.all([
          getInvoices(),
          getExpenses(),
        ])

        setInvoices(invoiceData)
        setExpenses(expenseData)
      } catch (err) {
        console.error('Chart loading failed:', err)
        setError('Unable to load chart data.')
      } finally {
        setLoading(false)
      }
    }

    loadChartData()
  }, [])

  const now = new Date()

  const getDateRange = () => {
    switch (dateRange) {
      case 'this-month':
        return {
          start: new Date(now.getFullYear(), now.getMonth(), 1),
          end: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999),
        }

      case 'last-month':
        return {
          start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
          end: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999),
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

  const currencies = Array.from(
    new Set([
      ...filteredInvoices.map((invoice) => invoice.currency),
      ...filteredExpenses.map((expense) => expense.currency),
    ])
  )

  const formatCurrency = (value: number, currency: string) =>
    new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(value)

  const getChartData = (currency: string) => {
    const relevantDates = [
      ...filteredInvoices
        .filter((invoice) => invoice.currency === currency)
        .map((invoice) => invoice.issue_date),
      ...filteredExpenses
        .filter((expense) => expense.currency === currency)
        .map((expense) => expense.expense_date),
    ]

    if (dateRange === 'all-time') {
      const years = Array.from(
        new Set(
          relevantDates.map((date) =>
            new Date(date).getFullYear()
          )
        )
      ).sort((a, b) => a - b)

      return years.flatMap((year) =>
        months.map((month, index) => ({
          month: `${month} ${year}`,
          revenue: filteredInvoices
            .filter((invoice) => {
              const date = new Date(invoice.issue_date)
              return (
                invoice.currency === currency &&
                invoice.status === 'paid' &&
                date.getFullYear() === year &&
                date.getMonth() === index
              )
            })
            .reduce((sum, invoice) => sum + invoice.total_amount, 0),
          expenses: filteredExpenses
            .filter((expense) => {
              const date = new Date(expense.expense_date)
              return (
                expense.currency === currency &&
                expense.payment_status === 'paid' &&
                date.getFullYear() === year &&
                date.getMonth() === index
              )
            })
            .reduce((sum, expense) => sum + expense.amount, 0),
        }))
      )
    }

    const startDate = range?.start ?? new Date(now.getFullYear(), 0, 1)
    const endDate = range?.end ?? new Date(now.getFullYear(), 11, 31)

    const periods: { month: string; year: number; index: number }[] = []

    const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1)
    const finalMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 1)

    while (cursor <= finalMonth) {
      periods.push({
        month: months[cursor.getMonth()],
        year: cursor.getFullYear(),
        index: cursor.getMonth(),
      })

      cursor.setMonth(cursor.getMonth() + 1)
    }

    return periods.map((period) => ({
      month:
        dateRange === 'this-year'
          ? period.month
          : `${period.month} ${period.year}`,
      revenue: filteredInvoices
        .filter((invoice) => {
          const date = new Date(invoice.issue_date)
          return (
            invoice.currency === currency &&
            invoice.status === 'paid' &&
            date.getFullYear() === period.year &&
            date.getMonth() === period.index
          )
        })
        .reduce((sum, invoice) => sum + invoice.total_amount, 0),
      expenses: filteredExpenses
        .filter((expense) => {
          const date = new Date(expense.expense_date)
          return (
            expense.currency === currency &&
            expense.payment_status === 'paid' &&
            date.getFullYear() === period.year &&
            date.getMonth() === period.index
          )
        })
        .reduce((sum, expense) => sum + expense.amount, 0),
    }))
  }

  if (loading) {
    return <p className="text-sm text-slate-500">Loading financial chart...</p>
  }

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>
  }

  if (currencies.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-800">
          Revenue vs Expenses
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          No financial records for the selected period.
        </p>
      </div>
    )
  }

  return (
    <>
      {currencies.map((currency) => {
        const data = getChartData(currency)

        return (
          <div
            key={currency}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-slate-800">
                Revenue vs Expenses ({currency})
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {dateRange === 'all-time'
                  ? 'Monthly financial performance across all years'
                  : `Monthly paid revenue and expenses — ${dateRange.replace('-', ' ')}`}
              </p>
            </div>

            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data}
                  margin={{ top: 10, right: 20, left: 10, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id={`revenueGradient-${currency}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>

                    <linearGradient
                      id={`expenseGradient-${currency}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e2e8f0"
                  />

                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#64748b', fontSize: 12 }}
                  />

                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={85}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    tickFormatter={(value) =>
                      formatCurrency(Number(value), currency)
                    }
                  />

                  <Tooltip
                    formatter={(value) =>
                      formatCurrency(Number(value), currency)
                    }
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                    }}
                  />

                  <Legend />

                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Paid Revenue"
                    stroke="#2563eb"
                    fill={`url(#revenueGradient-${currency})`}
                    strokeWidth={3}
                  />

                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Paid Expenses"
                    stroke="#f97316"
                    fill={`url(#expenseGradient-${currency})`}
                    strokeWidth={3}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )
      })}
    </>
  )
}

export default RevenueChart
