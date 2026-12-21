
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Building2,
  SlidersHorizontal,
  FileText,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Trash2,
  ImagePlus,
} from 'lucide-react'

import {
  getSettings,
  updateSettings,
  uploadCompanyLogo,
  getCompanyLogo,
  deleteCompanyLogo,
  type SettingsPayload,
} from '../services/settings'

const initialForm: SettingsPayload = {
  company_name: '',
  business_email: '',
  phone: '',
  website: null,
  billing_address: '',
  tax_id: '',
  currency: 'EUR',
  date_format: 'DD/MM/YYYY',
  timezone: 'Asia/Kolkata',
  invoice_prefix: 'INV',
  default_vat_rate: 19,
  payment_terms_days: 30,
}

function SettingsPage() {
  const [form, setForm] = useState<SettingsPayload>(initialForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  const [logoUrl, setLogoUrl] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState('')
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [deletingLogo, setDeletingLogo] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const logoUrlRef = useRef('')

  // Load selected image preview and clean up its object URL.
  useEffect(() => {
    if (!selectedFile) {
      setSelectedPreviewUrl('')
      return
    }

    const url = URL.createObjectURL(selectedFile)
    setSelectedPreviewUrl(url)

    return () => {
      URL.revokeObjectURL(url)
    }
  }, [selectedFile])

  // Load settings and saved company logo.
  useEffect(() => {
    let active = true

    const loadSettings = async () => {
      try {
        setLoading(true)
        setError('')

        const data = await getSettings()

        if (!active) return

        setForm({
          company_name: data.company_name ?? '',
          business_email: data.business_email ?? '',
          phone: data.phone ?? '',
          website: data.website ?? '',
          billing_address: data.billing_address ?? '',
          tax_id: data.tax_id ?? '',
          currency: data.currency,
          date_format: data.date_format,
          timezone: data.timezone,
          invoice_prefix: data.invoice_prefix,
          default_vat_rate: data.default_vat_rate,
          payment_terms_days: data.payment_terms_days,
        })

        if (data.logo_path) {
          try {
            const blob = await getCompanyLogo()

            if (!active) return

            const url = URL.createObjectURL(blob)
            logoUrlRef.current = url
            setLogoUrl(url)
          } catch {
            if (active) {
              setLogoUrl('')
            }
          }
        }
      } catch (err: any) {
        if (active) {
          setError(
            err.response?.data?.detail ||
            'Unable to load settings. Please try again.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadSettings()

    return () => {
      active = false

      if (logoUrlRef.current) {
        URL.revokeObjectURL(logoUrlRef.current)
        logoUrlRef.current = ''
      }
    }
  }, [])

  // Replace saved logo preview and release the previous object URL.
  const replaceLogoUrl = (url: string) => {
    if (logoUrlRef.current) {
      URL.revokeObjectURL(logoUrlRef.current)
    }

    logoUrlRef.current = url
    setLogoUrl(url)
  }

  const handleChange = (
    field: keyof SettingsPayload,
    value: string | number | null
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))

    setSuccess('')
    setError('')
  }

  // Save general settings.
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    try {
      setSaving(true)
      setSuccess('')
      setError('')

      const payload: SettingsPayload = {
        ...form,
        company_name: form.company_name?.trim() || null,
        business_email: form.business_email?.trim() || null,
        phone: form.phone?.trim() || null,
        website: form.website?.trim() || null,
        billing_address: form.billing_address?.trim() || null,
        tax_id: form.tax_id?.trim() || null,
        invoice_prefix: form.invoice_prefix.trim(),
        default_vat_rate: Number(form.default_vat_rate),
        payment_terms_days: Number(form.payment_terms_days),
      }

      const updated = await updateSettings(payload)

      setForm({
        company_name: updated.company_name ?? '',
        business_email: updated.business_email ?? '',
        phone: updated.phone ?? '',
        website: updated.website ?? '',
        billing_address: updated.billing_address ?? '',
        tax_id: updated.tax_id ?? '',
        currency: updated.currency,
        date_format: updated.date_format,
        timezone: updated.timezone,
        invoice_prefix: updated.invoice_prefix,
        default_vat_rate: updated.default_vat_rate,
        payment_terms_days: updated.payment_terms_days,
      })

      setSuccess('Settings saved successfully.')
    } catch (err: any) {
      const detail = err.response?.data?.detail

      setError(
        typeof detail === 'string'
          ? detail
          : 'Unable to save settings. Please check your inputs.'
      )
    } finally {
      setSaving(false)
    }
  }

  // Validate selected logo.
  const handleLogoSelection = (file?: File) => {
    if (!file) return

    setSuccess('')
    setError('')

    const allowedTypes = [
      'image/png',
      'image/jpeg',
      'image/webp',
    ]

    if (!allowedTypes.includes(file.type)) {
      setSelectedFile(null)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      setError('Only PNG, JPG and WebP images are allowed.')
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setSelectedFile(null)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      setError('Logo size must not exceed 2 MB.')
      return
    }

    setSelectedFile(file)
  }

  // Upload logo to backend.
  const handleLogoUpload = async () => {
    if (!selectedFile) return

    try {
      setUploadingLogo(true)
      setError('')
      setSuccess('')

      await uploadCompanyLogo(selectedFile)

      const blob = await getCompanyLogo()
      const url = URL.createObjectURL(blob)

      replaceLogoUrl(url)

      setSelectedFile(null)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      setSuccess('Company logo uploaded successfully.')
    } catch (err: any) {
      const detail = err.response?.data?.detail

      setError(
        typeof detail === 'string'
          ? detail
          : 'Unable to upload company logo. Please try again.'
      )
    } finally {
      setUploadingLogo(false)
    }
  }

  // Delete saved logo.
  const handleLogoDelete = async () => {
    try {
      setDeletingLogo(true)
      setError('')
      setSuccess('')

      await deleteCompanyLogo()

      replaceLogoUrl('')
      setSelectedFile(null)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      setSuccess('Company logo removed successfully.')
    } catch (err: any) {
      const detail = err.response?.data?.detail

      setError(
        typeof detail === 'string'
          ? detail
          : 'Unable to remove company logo.'
      )
    } finally {
      setDeletingLogo(false)
    }
  }

  const inputClass =
    'mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

  const labelClass = 'text-sm font-medium text-slate-700'

  const displayedLogo = selectedPreviewUrl || logoUrl

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
        <Loader2 className="animate-spin" size={22} />
        Loading settings...
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your company, preferences and invoice configuration.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Save size={18} />
          )}
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {/* Success Message */}
      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 size={19} />
          {success}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={19} />
          {error}
        </div>
      )}

      {/* Company Profile */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-lg bg-blue-50 p-3">
            <Building2 size={22} className="text-blue-600" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-800">
              Company Profile
            </h2>
            <p className="text-sm text-slate-500">
              Your business identity and contact information.
            </p>
          </div>
        </div>

        {/* Company Logo */}
        <div className="mb-7 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
              {displayedLogo ? (
                <img
                  src={displayedLogo}
                  alt="Company logo preview"
                  className="h-full w-full object-contain p-2"
                />
              ) : (
                <div className="text-center text-slate-400">
                  <ImagePlus size={30} className="mx-auto" />
                  <span className="mt-1 block text-xs">
                    No logo
                  </span>
                </div>
              )}
            </div>

            <div className="flex-1">
              <h3 className="font-semibold text-slate-800">
                Company Logo
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Upload your business logo. It can later appear on your invoice PDFs.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                PNG, JPG or WebP · Maximum 2 MB
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="mt-3 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-medium file:text-blue-700 hover:file:bg-blue-100"
                onChange={(e) =>
                  handleLogoSelection(e.target.files?.[0])
                }
              />

              {selectedFile && (
                <p className="mt-2 text-xs text-slate-600">
                  Selected: {selectedFile.name}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleLogoUpload}
                  disabled={
                    !selectedFile ||
                    uploadingLogo ||
                    deletingLogo
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {uploadingLogo ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Upload size={16} />
                  )}
                  {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                </button>

                {logoUrl && (
                  <button
                    type="button"
                    onClick={handleLogoDelete}
                    disabled={deletingLogo || uploadingLogo}
                    className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deletingLogo ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                    {deletingLogo ? 'Removing...' : 'Remove Logo'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className={labelClass}>Company Name</label>
            <input
              className={inputClass}
              value={form.company_name ?? ''}
              onChange={(e) =>
                handleChange('company_name', e.target.value)
              }
              placeholder="Enter company name"
            />
          </div>

          <div>
            <label className={labelClass}>Business Email</label>
            <input
              type="email"
              className={inputClass}
              value={form.business_email ?? ''}
              onChange={(e) =>
                handleChange('business_email', e.target.value)
              }
              placeholder="company@example.com"
            />
          </div>

          <div>
            <label className={labelClass}>Phone Number</label>
            <input
              type="tel"
              className={inputClass}
              value={form.phone ?? ''}
              onChange={(e) =>
                handleChange('phone', e.target.value)
              }
              placeholder="Enter phone number"
            />
          </div>

          <div>
            <label className={labelClass}>Website</label>
            <input
              type="url"
              className={inputClass}
              value={form.website ?? ''}
              onChange={(e) =>
                handleChange('website', e.target.value)
              }
              placeholder="https://example.com"
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>Billing Address</label>
            <textarea
              rows={3}
              className={inputClass}
              value={form.billing_address ?? ''}
              onChange={(e) =>
                handleChange('billing_address', e.target.value)
              }
              placeholder="Enter complete billing address"
            />
          </div>

          <div>
            <label className={labelClass}>GST / Tax ID</label>
            <input
              className={inputClass}
              value={form.tax_id ?? ''}
              onChange={(e) =>
                handleChange('tax_id', e.target.value)
              }
              placeholder="Enter tax identification number"
            />
          </div>
        </div>
      </section>

      {/* Preferences */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-lg bg-purple-50 p-3">
            <SlidersHorizontal size={22} className="text-purple-600" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-800">
              Preferences
            </h2>
            <p className="text-sm text-slate-500">
              Configure your default regional settings.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className={labelClass}>Default Currency</label>
            <select
              className={inputClass}
              value={form.currency}
              onChange={(e) =>
                handleChange('currency', e.target.value)
              }
            >
              <option value="EUR">EUR - Euro</option>
              <option value="USD">USD - US Dollar</option>
              <option value="INR">INR - Indian Rupee</option>
              <option value="GBP">GBP - British Pound</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Date Format</label>
            <select
              className={inputClass}
              value={form.date_format}
              onChange={(e) =>
                handleChange('date_format', e.target.value)
              }
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>Timezone</label>
            <select
              className={inputClass}
              value={form.timezone}
              onChange={(e) =>
                handleChange('timezone', e.target.value)
              }
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="Europe/Berlin">Europe/Berlin (CET/CEST)</option>
              <option value="Europe/London">Europe/London</option>
              <option value="America/New_York">America/New_York</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
        </div>
      </section>

      {/* Invoice Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-lg bg-green-50 p-3">
            <FileText size={22} className="text-green-600" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-800">
              Invoice Settings
            </h2>
            <p className="text-sm text-slate-500">
              Configure your default invoice details.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className={labelClass}>Invoice Prefix</label>
            <input
              className={inputClass}
              value={form.invoice_prefix}
              onChange={(e) =>
                handleChange('invoice_prefix', e.target.value)
              }
              placeholder="INV"
              required
            />
            <p className="mt-1 text-xs text-slate-500">
              Example: INV-2026-001
            </p>
          </div>

          <div>
            <label className={labelClass}>Default VAT Rate (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              className={inputClass}
              value={form.default_vat_rate}
              onChange={(e) =>
                handleChange('default_vat_rate', e.target.value)
              }
              required
            />
          </div>

          <div>
            <label className={labelClass}>Payment Terms (Days)</label>
            <input
              type="number"
              min="0"
              max="365"
              className={inputClass}
              value={form.payment_terms_days}
              onChange={(e) =>
                handleChange('payment_terms_days', e.target.value)
              }
              required
            />
            <p className="mt-1 text-xs text-slate-500">
              Number of days allowed for invoice payment.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Save Button */}
      <div className="flex justify-end pb-4">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Save size={18} />
          )}
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  )
}

export default SettingsPage