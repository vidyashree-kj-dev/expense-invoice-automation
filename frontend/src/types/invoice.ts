
export type InvoiceStatus =
  | 'draft'
  | 'sent'
  | 'paid'
  | 'overdue'
  | 'cancelled'

export interface InvoiceItem {
  id: number
  description: string
  quantity: number
  unit_price: number
  line_total: number
}

export interface Invoice {
  id: number
  user_id: number
  customer_id: number
  invoice_number: string
  issue_date: string
  due_date: string
  currency: string
  subtotal: number
  vat_rate: number
  vat_amount: number
  total_amount: number
  status: InvoiceStatus
  created_at: string
  items: InvoiceItem[]
}

export interface InvoiceItemCreate {
  description: string
  quantity: number
  unit_price: number
}

export interface InvoiceCreate {
  customer_id: number
  invoice_number: string
  issue_date: string
  due_date: string
  currency: string
  vat_rate: number
  items: InvoiceItemCreate[]
}

export interface InvoiceStatusUpdate {
  status: InvoiceStatus
}
