
import api from './api'
import type { Expense, ExpenseCreate, ExpenseUpdate } from '../types/expense'

export const getExpenses = async (): Promise<Expense[]> => {
  const response = await api.get<Expense[]>('/expenses/')
  return response.data
}

export const getExpenseById = async (expenseId: number): Promise<Expense> => {
  const response = await api.get<Expense>(`/expenses/${expenseId}`)
  return response.data
}

export const createExpense = async (
  expense: ExpenseCreate
): Promise<Expense> => {
  const response = await api.post<Expense>('/expenses/', expense)
  return response.data
}

export const updateExpense = async (
  expenseId: number,
  expense: ExpenseUpdate
): Promise<Expense> => {
  const response = await api.put<Expense>(`/expenses/${expenseId}`, expense)
  return response.data
}

export const deleteExpense = async (expenseId: number): Promise<void> => {
  await api.delete(`/expenses/${expenseId}`)
}
