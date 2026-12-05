import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { APP_NAME } from '../config'
import {
  AccountsIcon,
  AlertsIcon,
  BudgetsIcon,
  CategoriesIcon,
  CopilotIcon,
  DashboardIcon,
  GoalsIcon,
  HistoryIcon,
  InvestmentsIcon,
  LogOutIcon,
  MenuIcon,
  PanelCollapseIcon,
  PanelExpandIcon,
  RecurringIcon,
  ReportsIcon,
  TransactionsIcon,
  XIcon,
} from './Icons'

const NAV_GROUPS = [
  {
    title: 'OVERVIEW',
    items: [
      { to: '/dashboard', label: 'Dashboard', Icon: DashboardIcon },
      { to: '/transactions', label: 'Transactions', Icon: TransactionsIcon },
      { to: '/accounts', label: 'Accounts', Icon: AccountsIcon },
    ],
  },
  {
    title: 'PLAN',
    items: [
      { to: '/budgets', label: 'Budgets', Icon: BudgetsIcon },
      { to: '/savings-goals', label: 'Savings Goals', Icon: GoalsIcon },
      { to: '/recurring', label: 'Recurring Payments', Icon: RecurringIcon },
    ],
  },
  {
    title: 'INTELLIGENCE',
    items: [
      { to: '/copilot', label: 'AI Copilot', Icon: CopilotIcon },
      { to: '/investments', label: 'Investments', Icon: InvestmentsIcon },
      { to: '/reports', label: 'Reports', Icon: ReportsIcon },
      { to: '/alerts', label: 'Alerts', Icon: AlertsIcon },
    ],
  },
  {
    title: 'MANAGE',
    items: [
      { to: '/categories', label: 'Categories', Icon: CategoriesIcon },
      { to: '/history', label: 'Import History', Icon: HistoryIcon },
    ],
  },
]

function navLinkClass(active, collapsed = false) {
  return `group relative flex items-center ${
    collapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'
  } rounded-lg py-2 text-[13px] transition-colors ${
    active
      ? 'bg-[#E7F5EE] text-[#064E3B] font-semibold'
      : 'text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA] font-medium'
  }`
}

/* Brand wordmark - supports both legacy dark pages (Landing) and the light workspace shell. */
export function Wordmark({ compact = false, tone = 'dark' }) {
  const isLight = tone === 'light'
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="7"
          fill={isLight ? '#047857' : '#1a2133'}
          stroke={isLight ? '#064E3B' : '#7de3d1'}
          strokeWidth="1.25"
        />
        <path
          d="M8.5 19.5V8.5h5.2a3.3 3.3 0 0 1 0 6.6H11v4.4"
          stroke={isLight ? '#FFFFFF' : '#7de3d1'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="19" cy="18.5" r="1.75" fill={isLight ? '#A7F3D0' : '#f5a3c7'} />
      </svg>
      {!compact && (
        <span
          className={`font-semibold text-[16px] tracking-tight ${
            isLight ? 'text-[#172B26]' : 'text-white'
          }`}
        >
          {APP_NAME}
        </span>
      )}
    </span>
  )
}

export default function AppShell({ children, surface = 'legacy', fullHeight = false }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [unreadAlerts, setUnreadAlerts] = useState(0)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('paisaclarity_sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })

  useEffect(() => {
    let cancelled = false
    async function fetchUser() {
      try {
        const data = await api('/auth/me')
        if (!cancelled) setUser(data)
      } catch {
        // Non-fatal
      }
    }
    async function fetchAlertsCount() {
      try {
        const res = await api('/alerts?is_dismissed=false&is_read=false')
        if (!cancelled && res?.unread_count !== undefined) {
          setUnreadAlerts(res.unread_count)
        }
      } catch {
        // Non-fatal
      }
    }
    fetchUser()
    fetchAlertsCount()
    const onAlertsUpdated = () => {
      fetchAlertsCount()
    }
    window.addEventListener('alerts-updated', onAlertsUpdated)
    return () => {
      cancelled = true
      window.removeEventListener('alerts-updated', onAlertsUpdated)
    }
  }, [location.pathname])

  useEffect(() => {
    if (!menuOpen) return undefined
    function onKey(e) {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('paisaclarity_sidebar_collapsed', String(next))
      } catch {
        // Ignore storage error
      }
      return next
    })
  }

  function handleLogout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  const displayName = user?.full_name?.trim() || user?.email || ''
  const initial = displayName ? displayName[0].toUpperCase() : null
  const isLightSurface = surface === 'light'

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#172B26] flex flex-col md:flex-row">
      {/* ---- Desktop Collapsible Sidebar ---- */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-[#FFFFFF] border-r border-[#E4E7EC] sticky top-0 h-screen transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {/* Top brand bar */}
        <div
          className={`h-14 shrink-0 border-b border-[#E4E7EC] flex items-center ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!collapsed && <Wordmark tone="light" />}
          {collapsed && <Wordmark compact tone="light" />}
          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA] transition-colors"
            >
              <PanelCollapseIcon className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center py-2 border-b border-[#E4E7EC] shrink-0">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="p-1.5 rounded-lg text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA] transition-colors"
            >
              <PanelExpandIcon className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Independently scrollable grouped navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              {!collapsed ? (
                <div className="px-2.5 mb-1.5 text-[10px] font-semibold tracking-wider text-[#98A2B3] uppercase">
                  {group.title}
                </div>
              ) : (
                <div className="mx-2 my-1.5 border-t border-[#E4E7EC]" />
              )}
              <div className="space-y-0.5">
                {group.items.map(({ to, label, Icon }) => {
                  const active = location.pathname === to
                  return (
                    <NavLink
                      key={to}
                      to={to}
                      title={collapsed ? label : undefined}
                      aria-label={collapsed ? label : undefined}
                      className={navLinkClass(active, collapsed)}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#047857]' : 'text-[#667085] group-hover:text-[#172B26]'
                        }`}
                      />
                      {!collapsed && <span className="flex-1 truncate">{label}</span>}
                      {to === '/alerts' && unreadAlerts > 0 && !collapsed && (
                        <span className="bg-[#DC2626] text-white text-[10px] px-1.5 py-0.5 rounded-full font-semibold leading-none tabular-nums">
                          {unreadAlerts}
                        </span>
                      )}
                      {to === '/alerts' && unreadAlerts > 0 && collapsed && (
                        <span
                          className="absolute top-1.5 right-2.5 w-2 h-2 rounded-full bg-[#DC2626]"
                          aria-label={`${unreadAlerts} unread alerts`}
                        />
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Pinned Footer: User + Logout (always accessible at 650px height) */}
        <div className="shrink-0 border-t border-[#E4E7EC] p-3 bg-[#FFFFFF]">
          {user ? (
            <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5 px-1.5 py-1'}`}>
              <span className="w-8 h-8 shrink-0 rounded-full bg-[#E7F5EE] border border-[#047857]/20 text-[#064E3B] flex items-center justify-center text-xs font-semibold">
                {initial || '·'}
              </span>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#172B26] truncate">{displayName}</p>
                  <p className="text-[11px] text-[#667085] truncate">{user.email}</p>
                </div>
              )}
            </div>
          ) : (
            <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5 px-1.5 py-1'}`}>
              <span className="w-8 h-8 shrink-0 rounded-full bg-[#F6F8FA] border border-[#E4E7EC]" />
              {!collapsed && (
                <div className="space-y-1.5">
                  <div className="h-3 w-24 bg-[#E4E7EC] rounded animate-pulse" />
                  <div className="h-2.5 w-32 bg-[#F6F8FA] rounded animate-pulse" />
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Log out' : undefined}
            aria-label="Log out"
            className={`mt-2 w-full flex items-center ${
              collapsed ? 'justify-center px-2' : 'gap-2 px-2.5'
            } py-2 rounded-lg text-xs font-medium text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors`}
          >
            <LogOutIcon className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* ---- Mobile Top Bar ---- */}
      <header className="md:hidden sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur border-b border-[#E4E7EC] shrink-0">
        <div className="flex items-center justify-between px-4 h-14">
          <Wordmark tone="light" />
          <div className="flex items-center gap-2">
            {unreadAlerts > 0 && (
              <NavLink
                to="/alerts"
                className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] border border-[#DC2626]/20 px-2 py-0.5 text-[11px] font-semibold text-[#DC2626]"
              >
                <AlertsIcon className="w-3.5 h-3.5" />
                <span>{unreadAlerts}</span>
              </NavLink>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="p-2 -mr-1 rounded-lg text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA] transition-colors"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <MenuIcon className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* ---- Mobile Slide-over Drawer ---- */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex bg-[#172B26]/40 backdrop-blur-[1px]"
          onClick={() => setMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="w-72 max-w-[85vw] h-full bg-[#FFFFFF] border-r border-[#E4E7EC] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-4 border-b border-[#E4E7EC] flex items-center justify-between shrink-0">
              <Wordmark tone="light" />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="p-1.5 rounded-lg text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA]"
                aria-label="Close menu"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Mobile navigation">
              {NAV_GROUPS.map((group) => (
                <div key={group.title}>
                  <div className="px-2.5 mb-1.5 text-[10px] font-semibold tracking-wider text-[#98A2B3] uppercase">
                    {group.title}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map(({ to, label, Icon }) => {
                      const active = location.pathname === to
                      return (
                        <NavLink
                          key={to}
                          to={to}
                          onClick={() => setMenuOpen(false)}
                          className={navLinkClass(active, false)}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#047857]' : 'text-[#667085]'}`} />
                          <span className="flex-1">{label}</span>
                          {to === '/alerts' && unreadAlerts > 0 && (
                            <span className="bg-[#DC2626] text-white text-[10px] px-1.5 py-0.5 rounded-full font-semibold leading-none tabular-nums">
                              {unreadAlerts}
                            </span>
                          )}
                        </NavLink>
                      )
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="shrink-0 border-t border-[#E4E7EC] p-4 bg-[#FFFFFF]">
              {user && (
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="w-8 h-8 shrink-0 rounded-full bg-[#E7F5EE] border border-[#047857]/20 text-[#064E3B] flex items-center justify-center text-xs font-semibold">
                    {initial || '·'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#172B26] truncate">{displayName}</p>
                    <p className="text-[11px] text-[#667085] truncate">{user.email}</p>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
              >
                <LogOutIcon className="w-4 h-4 shrink-0" />
                <span>Log out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---- Workspace Content ---- */}
      <main
        className={`flex-1 min-w-0 ${
          fullHeight
            ? 'p-3 sm:p-5 lg:p-6 md:h-screen md:overflow-hidden flex flex-col'
            : 'p-4 sm:p-6 lg:p-8'
        }`}
      >
        {isLightSurface ? (
          children
        ) : (
          <div className="bg-[#0F1420] text-slate-100 rounded-2xl border border-[#1E293B] p-4 sm:p-6 shadow-sm">
            {children}
          </div>
        )}
      </main>
    </div>
  )
}
