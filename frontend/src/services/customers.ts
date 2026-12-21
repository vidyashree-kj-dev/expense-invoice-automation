
import api from './api'
import type { Customer } from '../types/customer'

export const getCustomers = async (): Promise<Customer[]> => {
  const response = await api.get<Customer[]>('/customers/')
  return response.data
}

export const createCustomer = async (
  customer: Omit<Customer, 'id' | 'user_id'>
): Promise<Customer> => {
  const response = await api.post<Customer>('/customers/', customer)
  return response.data
}

export const updateCustomer = async (
  customerId: number,
  customer: Omit<Customer, 'id' | 'user_id'>
): Promise<Customer> => {
  const response = await api.put<Customer>(
    `/customers/${customerId}`,
    customer
  )
  return response.data
}

export const deleteCustomer = async (
  customerId: number
): Promise<void> => {
  await api.delete(`/customers/${customerId}`)
}