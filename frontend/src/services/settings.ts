
import api from './api'

export interface UserSettings {
  id: number
  user_id: number

  company_name: string | null
  business_email: string | null
  phone: string | null
  website: string | null
  billing_address: string | null
  tax_id: string | null
  logo_path: string | null

  currency: string
  date_format: string
  timezone: string

  invoice_prefix: string
  default_vat_rate: string | number
  payment_terms_days: number

  created_at: string
  updated_at: string
}

export type SettingsPayload = Omit<
  UserSettings,
  'id' | 'user_id' | 'logo_path' | 'created_at' | 'updated_at'
> & {
  website: string | null
}

export const getSettings = async (): Promise<UserSettings> => {
  const response = await api.get<UserSettings>('/settings/')
  return response.data
}

export const updateSettings = async (
  data: SettingsPayload
): Promise<UserSettings> => {
  const response = await api.put<UserSettings>('/settings/', data)
  return response.data
}

// Upload company logo
export const uploadCompanyLogo = async (
  file: File
): Promise<UserSettings> => {
  const formData = new FormData()
  formData.append('file', file)

  const response = await api.post<UserSettings>(
    '/settings/logo',
    formData
  )

  return response.data
}

// Get company logo for preview
export const getCompanyLogo = async (): Promise<Blob> => {
  const response = await api.get('/settings/logo', {
    responseType: 'blob',
  })

  return response.data
}

// Delete company logo
export const deleteCompanyLogo = async (): Promise<UserSettings> => {
  const response = await api.delete<UserSettings>('/settings/logo')
  return response.data
}
