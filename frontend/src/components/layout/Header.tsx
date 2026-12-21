
import { Bell, Search, UserCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

function Header() {
  const { user } = useAuth()

  return (
    <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-8">
      <div>
        <h2 className="text-xl font-semibold text-slate-800">
          Overview
        </h2>
        <p className="text-sm text-slate-500">
          Welcome back! Here's your financial overview.
        </p>
      </div>

      <div className="flex items-center gap-5">
        <div className="flex items-center rounded-lg border border-slate-200 px-3 py-2">
          <Search size={18} className="text-slate-400" />
          <input
            id="header-search"
            name="search"
            type="text"
            placeholder="Search..."
            className="ml-2 w-40 text-sm outline-none"
          />
        </div>

        <button
          type="button"
          aria-label="Notifications"
          className="relative text-slate-600 hover:text-blue-600"
        >
          <Bell size={21} />
          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
        </button>

        <div className="flex items-center gap-2">
          <UserCircle size={32} className="text-slate-500" />
          <div>
            <p className="text-sm font-medium text-slate-800">
              {user?.full_name || 'User'}
            </p>
            <p className="text-xs text-slate-500">
              {user?.email || ''}
            </p>
          </div>
        </div>
      </div>
    </header>
  )
}

export default Header
