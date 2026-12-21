
import api from './api'

export interface ExpenseAttachment {
  id: number
  expense_id: number
  original_filename: string
  content_type: string
  file_size: number
  uploaded_at: string
}

export const getExpenseAttachments = async (
  expenseId: number
): Promise<ExpenseAttachment[]> => {
  const response = await api.get<ExpenseAttachment[]>(
    `/expenses/${expenseId}/attachments`
  )
  return response.data
}

export const uploadExpenseAttachment = async (
  expenseId: number,
  file: File
): Promise<ExpenseAttachment> => {
  const formData = new FormData()
  formData.append('file', file)

  const response = await api.post<ExpenseAttachment>(
    `/expenses/${expenseId}/attachments`,
    formData
  )

  return response.data
}

export const downloadExpenseAttachment = async (
  expenseId: number,
  attachmentId: number
): Promise<Blob> => {
  const response = await api.get(
    `/expenses/${expenseId}/attachments/${attachmentId}/download`,
    { responseType: 'blob' }
  )

  return response.data
}

export const deleteExpenseAttachment = async (
  expenseId: number,
  attachmentId: number
): Promise<void> => {
  await api.delete(
    `/expenses/${expenseId}/attachments/${attachmentId}`
  )
}
