
export type PaymentStatus = 'paid' | 'pending' | 'overdue'

export interface Expense {
  id: number
  user_id: number
  vendor: string
  category: string
  description: string | null
  expense_date: string
  amount: number
  currency: string
  payment_status: PaymentStatus
  created_at: string
}

export interface ExpenseCreate {
  vendor: string
  category: string
  description?: string | null
  expense_date: string
  amount: number
  currency: string
  payment_status: PaymentStatus
}

export interface ExpenseUpdate {
  vendor?: string
  category?: string
  description?: string | null
  expense_date?: string
  amount?: number
  currency?: string
  payment_status?: PaymentStatus
}
