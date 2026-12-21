import api from './api'
import type { User } from '../types/user'

export interface AccountResponse extends User {
  created_at: string
}

export interface AccountProfilePayload {
  full_name: string
  email: string
}

export interface PasswordPayload {
  current_password: string
  new_password: string
}

export const getAccount = async (): Promise<AccountResponse> => {
  const response = await api.get<AccountResponse>('/account/')
  return response.data
}

export const updateAccountProfile = async (
  data: AccountProfilePayload
): Promise<AccountResponse> => {
  const response = await api.put<AccountResponse>('/account/profile', data)
  return response.data
}

export const changeAccountPassword = async (
  data: PasswordPayload
): Promise<{ message: string }> => {
  const response = await api.patch('/account/password', data)
  return response.data
}