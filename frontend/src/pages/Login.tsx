
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Wallet,
} from 'lucide-react'
import axios from 'axios'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormData = z.infer<typeof loginSchema>

type LoginResponse = {
  access_token: string
  token_type: string
}

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { refreshUser } = useAuth()

  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)

  const successMessage = location.state?.message as string | undefined

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginFormData) => {
    setLoading(true)
    setServerError('')

    try {
      const response = await api.post<LoginResponse>(
        '/auth/login',
        data
      )

      localStorage.setItem(
        'access_token',
        response.data.access_token
      )

      await refreshUser()

      navigate('/dashboard', { replace: true })
    } catch (error) {
      localStorage.removeItem('access_token')

      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail

        setServerError(
          typeof detail === 'string'
            ? detail
            : 'Invalid email or password.'
        )
      } else {
        setServerError('Unable to connect to the server.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white">
            <Wallet size={30} />
          </div>

          <h1 className="text-3xl font-bold text-blue-700">
            ExpenseFlow
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Expense & Invoice Automation
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-slate-800">
              Welcome back
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Sign in to access your financial dashboard.
            </p>
          </div>

          {successMessage && (
            <p className="mb-5 rounded-lg bg-green-50 p-3 text-sm text-green-700">
              {successMessage}
            </p>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Email address
              </label>

              <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-3 focus-within:border-blue-500">
                <Mail size={18} className="text-slate-400" />

                <input
                  {...register('email')}
                  type="email"
                  placeholder="you@example.com"
                  className="w-full text-sm outline-none"
                />
              </div>

              {errors.email && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Password
              </label>

              <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-3 focus-within:border-blue-500">
                <Lock size={18} className="text-slate-400" />

                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  className="w-full text-sm outline-none"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {errors.password && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.password.message}
                </p>
              )}
            </div>

            {serverError && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                {serverError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-500">
            Don't have an account?{' '}
            <Link
              to="/register"
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              Create account
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          ExpenseFlow · Demo application
        </p>
      </div>
    </div>
  )
}

export default Login
