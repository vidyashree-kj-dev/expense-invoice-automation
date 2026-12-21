
import { useEffect, useMemo, useState } from 'react'
import {
  Download,
  TrendingUp,
  TrendingDown,
  Wallet,
  FileText,
  RefreshCw,
} from 'lucide-react'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts'

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

import { getInvoices } from '../services/invoices'
import { getExpenses } from '../services/expenses'
import { getCustomers } from '../services/customers'

import type { Invoice } from '../types/invoice'
import type { Expense } from '../types/expense'
import type { Customer } from '../types/customer'

const categoryColors = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#64748b',
  '#ec4899',
  '#06b6d4',
]

const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat('en', {
    style: 'currency',
    currency: currency.toUpperCase(),
    maximumFractionDigits: 2,
  }).format(amount)

const getMonthKey = (date: string) => date.slice(0, 7)

const formatMonth = (month: string) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en', {
    month: 'short',
    year: 'numeric',
  })

function Reports() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCurrency, setSelectedCurrency] = useState('EUR')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReports = async () => {
    try {
      setLoading(true)
      setError('')

      const [invoiceData, expenseData, customerData] =
        await Promise.all([
          getInvoices(),
          getExpenses(),
          getCustomers(),
        ])

      setInvoices(invoiceData)
      setExpenses(expenseData)
      setCustomers(customerData)
    } catch (err) {
      console.error('Failed to load reports:', err)
      setError('Unable to load reports. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadReports()
  }, [])

  const currencies = useMemo(() => {
    const values = new Set([
      ...invoices.map((invoice) => invoice.currency.toUpperCase()),
      ...expenses.map((expense) => expense.currency.toUpperCase()),
    ])

    return Array.from(values).sort()
  }, [invoices, expenses])

  useEffect(() => {
    if (currencies.length > 0 && !currencies.includes(selectedCurrency)) {
      setSelectedCurrency(currencies[0])
    }
  }, [currencies, selectedCurrency])

  const filteredInvoices = useMemo(
    () =>
      invoices.filter(
        (invoice) =>
          invoice.currency.toUpperCase() === selectedCurrency
      ),
    [invoices, selectedCurrency]
  )

  const filteredExpenses = useMemo(
    () =>
      expenses.filter(
        (expense) =>
          expense.currency.toUpperCase() === selectedCurrency
      ),
    [expenses, selectedCurrency]
  )

  const paidInvoices = filteredInvoices.filter(
    (invoice) => invoice.status === 'paid'
  )

  const paidExpenses = filteredExpenses.filter(
    (expense) => expense.payment_status === 'paid'
  )

  const totalIncome = paidInvoices.reduce(
    (sum, invoice) => sum + Number(invoice.total_amount),
    0
  )

  const totalExpenses = filteredExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0
  )

  const paidExpenseTotal = paidExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0
  )

  const netCashFlow = totalIncome - paidExpenseTotal

  const outstandingInvoices = filteredInvoices.filter(
    (invoice) =>
      invoice.status === 'sent' || invoice.status === 'overdue'
  )

  const outstandingTotal = outstandingInvoices.reduce(
    (sum, invoice) => sum + Number(invoice.total_amount),
    0
  )

  const monthlyData = useMemo(() => {
    const months = new Map<
      string,
      { month: string; income: number; expenses: number }
    >()

    paidInvoices.forEach((invoice) => {
      const key = getMonthKey(invoice.issue_date)
      const current = months.get(key) ?? {
        month: key,
        income: 0,
        expenses: 0,
      }

      current.income += Number(invoice.total_amount)
      months.set(key, current)
    })

    paidExpenses.forEach((expense) => {
      const key = getMonthKey(expense.expense_date)
      const current = months.get(key) ?? {
        month: key,
        income: 0,
        expenses: 0,
      }

      current.expenses += Number(expense.amount)
      months.set(key, current)
    })

    return Array.from(months.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((item) => ({
        ...item,
        month: formatMonth(item.month),
      }))
  }, [paidInvoices, paidExpenses])

  const categoryData = useMemo(() => {
    const categories = new Map<string, number>()

    filteredExpenses.forEach((expense) => {
      const category = expense.category || 'Other'

      categories.set(
        category,
        (categories.get(category) ?? 0) + Number(expense.amount)
      )
    })

    return Array.from(categories.entries()).map(([name, value]) => ({
      name,
      value,
    }))
  }, [filteredExpenses])

  const customerMap = useMemo(
    () =>
      new Map(
        customers.map((customer) => [
          customer.id,
          customer.company_name,
        ])
      ),
    [customers]
  )

  // PDF Export
  const exportPDF = () => {
    const doc = new jsPDF()

    doc.setFontSize(22)
    doc.setTextColor(37, 99, 235)
    doc.text('ExpenseFlow', 14, 20)

    doc.setFontSize(15)
    doc.setTextColor(30, 41, 59)
    doc.text('Financial Report', 14, 32)

    doc.setFontSize(10)
    doc.setTextColor(100, 116, 139)
    doc.text(`Currency: ${selectedCurrency}`, 14, 41)
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 47)

    autoTable(doc, {
      startY: 55,
      head: [['Financial Summary', 'Amount']],
      body: [
        ['Paid Income', formatMoney(totalIncome, selectedCurrency)],
        ['Total Expenses', formatMoney(totalExpenses, selectedCurrency)],
        ['Paid Expenses', formatMoney(paidExpenseTotal, selectedCurrency)],
        ['Net Cash Flow', formatMoney(netCashFlow, selectedCurrency)],
        ['Outstanding Invoices', formatMoney(outstandingTotal, selectedCurrency)],
      ],
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235] },
    })

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Invoice', 'Customer', 'Due Date', 'Status', 'Amount']],
      body: outstandingInvoices.map((invoice) => [
        invoice.invoice_number,
        customerMap.get(invoice.customer_id) ?? 'Unknown Customer',
        invoice.due_date,
        invoice.status,
        formatMoney(Number(invoice.total_amount), selectedCurrency),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [37, 99, 235] },
    })

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Expense Category', 'Amount']],
      body: categoryData.map((item) => [
        item.name,
        formatMoney(item.value, selectedCurrency),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [37, 99, 235] },
    })

    doc.save(
      `ExpenseFlow-Report-${selectedCurrency}-${new Date().toISOString().slice(0, 10)}.pdf`
    )
  }

  // CSV Export
  const exportCSV = () => {
    try {
      const rows = [
        ['Financial Report'],
        ['Currency', selectedCurrency],
        ['Generated', new Date().toLocaleDateString()],
        [],
        ['Financial Summary', 'Amount'],
        ['Paid Income', totalIncome.toFixed(2)],
        ['Total Expenses', totalExpenses.toFixed(2)],
        ['Paid Expenses', paidExpenseTotal.toFixed(2)],
        ['Net Cash Flow', netCashFlow.toFixed(2)],
        ['Outstanding Invoices', outstandingTotal.toFixed(2)],
        [],
        ['Outstanding Invoices'],
        ['Invoice Number', 'Customer', 'Issue Date', 'Due Date', 'Status', 'Amount'],
        ...outstandingInvoices.map((invoice) => [
          invoice.invoice_number,
          customerMap.get(invoice.customer_id) ?? 'Unknown Customer',
          invoice.issue_date,
          invoice.due_date,
          invoice.status,
          Number(invoice.total_amount).toFixed(2),
        ]),
        [],
        ['Expenses by Category'],
        ['Category', 'Amount'],
        ...categoryData.map((item) => [
          item.name,
          Number(item.value).toFixed(2),
        ]),
      ]

      const csvContent = rows
        .map((row) =>
          row
            .map((value) =>
              `"${String(value ?? '').replace(/"/g, '""')}"`
            )
            .join(',')
        )
        .join('\r\n')

      // BOM helps Excel display UTF-8 correctly
      const blob = new Blob(['\uFEFF', csvContent], {
        type: 'text/csv;charset=utf-8;',
      })

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = `ExpenseFlow-Report-${selectedCurrency}-${new Date().toISOString().slice(0, 10)}.csv`

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      // Allow the browser to process the download before revoking the URL
      window.setTimeout(() => {
        URL.revokeObjectURL(url)
      }, 1000)
    } catch (err) {
      console.error('CSV export failed:', err)
      alert('Unable to export CSV. Please try again.')
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
        <RefreshCw className="animate-spin" size={20} />
        Loading financial reports...
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <p className="text-sm text-red-700">{error}</p>
        <button
          onClick={() => void loadReports()}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm text-white"
        >
          Try Again
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Financial Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Analyze your live business income, expenses and performance.
          </p>
          <p className="mt-1 text-xs text-green-600">
            Connected to live financial records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={selectedCurrency}
            onChange={(event) => setSelectedCurrency(event.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
          >
            {currencies.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={exportPDF}
            className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
          >
            <Download size={18} />
            Export PDF
          </button>

          <button
            type="button"
            onClick={exportCSV}
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Download size={18} />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Paid Income"
          value={formatMoney(totalIncome, selectedCurrency)}
          subtitle={`${paidInvoices.length} paid invoices`}
          icon={<TrendingUp size={20} className="text-green-600" />}
        />

        <SummaryCard
          title="Total Expenses"
          value={formatMoney(totalExpenses, selectedCurrency)}
          subtitle={`${filteredExpenses.length} recorded expenses`}
          icon={<TrendingDown size={20} className="text-red-600" />}
        />

        <SummaryCard
          title="Net Cash Flow"
          value={formatMoney(netCashFlow, selectedCurrency)}
          subtitle="Paid income minus paid expenses"
          icon={<Wallet size={20} className="text-blue-600" />}
        />

        <SummaryCard
          title="Outstanding"
          value={formatMoney(outstandingTotal, selectedCurrency)}
          subtitle={`${outstandingInvoices.length} unpaid invoices`}
          icon={<FileText size={20} className="text-amber-600" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-800">
          Income vs. Expenses
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Monthly paid income and paid expenses ({selectedCurrency}).
        </p>

        <div className="mt-5 h-80">
          {monthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip
                  formatter={(value) =>
                    formatMoney(Number(value), selectedCurrency)
                  }
                />
                <Legend />
                <Bar
                  dataKey="income"
                  name="Income"
                  fill="#3b82f6"
                  radius={[5, 5, 0, 0]}
                />
                <Bar
                  dataKey="expenses"
                  name="Expenses"
                  fill="#f97316"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState message="No paid income or paid expenses found for this currency." />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800">
            Expenses by Category
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Recorded expenses ({selectedCurrency}).
          </p>

          <div className="mt-4 h-64">
            {categoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={({ name }) => name}
                  >
                    {categoryData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={categoryColors[index % categoryColors.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) =>
                      formatMoney(Number(value), selectedCurrency)
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState message="No expense records found." />
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800">
            Outstanding Invoices
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Invoices awaiting customer payment.
          </p>

          <div className="mt-5 space-y-4">
            {outstandingInvoices.length > 0 ? (
              outstandingInvoices.map((invoice) => (
                <div
                  key={invoice.id}
                  className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 last:border-0 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      {customerMap.get(invoice.customer_id) ??
                        'Unknown Customer'}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {invoice.invoice_number}
                    </p>
                    <span
                      className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs ${
                        invoice.status === 'overdue'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {invoice.status}
                    </span>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-sm font-semibold text-slate-800">
                      {formatMoney(
                        Number(invoice.total_amount),
                        selectedCurrency
                      )}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Due: {invoice.due_date}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState message="No outstanding invoices." />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string
  value: string
  subtitle: string
  icon: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        {icon}
      </div>
      <h2 className="mt-4 break-words text-2xl font-bold text-slate-800">
        {value}
      </h2>
      <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
    </div>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-full items-center justify-center text-center text-sm text-slate-400">
      {message}
    </div>
  )
}

export default Reports
