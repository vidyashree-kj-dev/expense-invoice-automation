
import api from './api'
import type {
  Invoice,
  InvoiceCreate,
  InvoiceStatusUpdate,
} from '../types/invoice'

export const getInvoices = async (): Promise<Invoice[]> => {
  const response = await api.get<Invoice[]>('/invoices/')
  return response.data
}

export const getInvoiceById = async (
  invoiceId: number
): Promise<Invoice> => {
  const response = await api.get<Invoice>(`/invoices/${invoiceId}`)
  return response.data
}

export const createInvoice = async (
  invoice: InvoiceCreate
): Promise<Invoice> => {
  const response = await api.post<Invoice>('/invoices/', invoice)
  return response.data
}

export const updateInvoiceStatus = async (
  invoiceId: number,
  status: InvoiceStatusUpdate
): Promise<Invoice> => {
  const response = await api.patch<Invoice>(
    `/invoices/${invoiceId}/status`,
    status
  )
  return response.data
}

export const downloadInvoicePdf = async (
  invoiceId: number
): Promise<Blob> => {
  const response = await api.get(`/invoices/${invoiceId}/pdf`, {
    responseType: 'blob',
  })

  return response.data
}
