import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api'
import AuthModal from '../components/auth/AuthModal'
import { getPostAuthDestination } from '../components/auth/authHelpers'
import BrandMark from '../components/BrandMark'

function getInitials(user) {
  const source = (user?.full_name || user?.email || 'U').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

const CAPABILITIES = [
  {
    title: 'Smart Statement Imports',
    desc: 'Parse CSV, Excel, and PDF statements with automatic duplicate & overlap checks.',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6M9 15l3-3 3 3M12 12v6" />
      </svg>
    ),
  },
  {
    title: 'AI-Powered Insights',
    desc: 'Ask natural-language questions backed directly by verified transaction ledger tools.',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      </svg>
    ),
  },
  {
    title: 'Intelligent Budgeting',
    desc: 'Track monthly allocations, threshold warnings, recurring commitments, and goals.',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 3v18h18" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 14l4-4 3 3 5-6" />
      </svg>
    ),
  },
  {
    title: 'Privacy-Conscious Design',
    desc: 'Scoped per-user JWT isolation, zero noisy trackers, and clean report exports.',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 2l7 4v6c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-4z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l1.8 1.8 3.7-3.8" />
      </svg>
    ),
  },
]

const FEATURE_SHOWCASES = [
  {
    eyebrow: 'LEDGER PRECISION',
    title: 'Every transaction cleaned, categorized, and reconciled.',
    description:
      'Review multi-account inflows, inter-account transfers, and statement uploads without overlapping duplicate counts distorting your true cash flow or net worth.',
    highlights: [
      'Custom categorization rules with one-click pattern matching',
      'Overlap detection flags repeated date ranges on re-upload',
      'Separate tracking of liquid accounts, credit debt, and investments',
    ],
    image: '/previews/transactions-preview.png',
    imageAlt: 'PaisaClarity normalized transactions table with category pills and search filters',
    urlLabel: 'app.paisaclarity.in/transactions',
  },
  {
    eyebrow: 'STRUCTURED AI COPILOT',
    title: 'Ask your finances direct questions — inspect the numbers behind every reply.',
    description:
      'Query monthly category spending, budget headroom, or savings targets in plain language. Every copilot card discloses its provider mode alongside inspectable tool calls.',
    highlights: [
      'Read-only ledger tool calls keep account state auditable',
      'Structured visual summaries instead of vague generic paragraphs',
      'Clear labeling between live provider responses and demo mode',
    ],
    image: '/previews/copilot-preview.png',
    imageAlt: 'PaisaClarity AI Copilot showing structured verified ledger summary and tool details',
    urlLabel: 'app.paisaclarity.in/copilot',
    reverse: true,
  },
  {
    eyebrow: 'BUDGETS & PLANNING',
    title: 'Spot category overruns before the month gets away from you.',
    description:
      'Set monthly spending caps per category, configure early warning thresholds, keep recurring subscriptions visible, and allocate contributions toward long-term goals.',
    highlights: [
      'Live monthly utilization bars and category overrun alerts',
      'Track recurring bills and upcoming due schedules automatically',
      'Export clean CSV, XLSX, JSON, or printable summaries anytime',
    ],
    image: '/previews/budgets-preview.png',
    imageAlt: 'PaisaClarity monthly budgets overview with utilization cards and category alerts',
    urlLabel: 'app.paisaclarity.in/budgets',
  },
]

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Create your workspace',
    detail: 'Sign up in seconds and organize bank, card, wallet, or brokerage accounts.',
  },
  {
    step: '02',
    title: 'Upload bank statements',
    detail: 'Import CSV, Excel, or PDF statements while automatic checks prevent duplicate counting.',
  },
  {
    step: '03',
    title: 'Track budgets & goals',
    detail: 'Monitor category allocations, recurring bills, alerts, and savings targets together.',
  },
  {
    step: '04',
    title: 'Query with AI clarity',
    detail: 'Inspect trends, net worth breakdowns, exports, and tool-verified copilot answers.',
  },
]

function BrowserFrame({ urlLabel, badgeText, children }) {
  return (
    <div className="bg-white border border-[#DBD5C9] rounded-2xl sm:rounded-3xl shadow-[0_24px_60px_-22px_rgba(16,59,43,0.16)] overflow-hidden">
      <div className="h-9 sm:h-10 px-4 bg-[#FAF9F5] border-b border-[#E8E3D8] flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="w-2.5 h-2.5 rounded-full bg-[#DED8CA]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#DED8CA]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#DED8CA]" />
        </div>
        <span className="px-3 py-0.5 rounded-full bg-white border border-[#E8E3D8] text-[11px] font-medium text-[#5F7A6D] truncate">
          {urlLabel}
        </span>
        {badgeText ? (
          <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EBF3EE] text-[10px] font-semibold uppercase tracking-wider text-[#103B2B]">
            {badgeText}
          </span>
        ) : (
          <span className="w-10" aria-hidden="true" />
        )}
      </div>
      {children}
    </div>
  )
}

function Landing() {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(null)
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login' })
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const userMenuRef = useRef(null)

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) return
    let active = true
    api('/auth/me')
      .then((profile) => {
        if (active) setUser(profile)
      })
      .catch(() => {
        localStorage.removeItem('token')
        if (active) setUser(null)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!userMenuOpen) return undefined
    const handleOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') setUserMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [userMenuOpen])

  function openAuth(mode) {
    setMobileNavOpen(false)
    setAuthModal({ open: true, mode })
  }

  function closeAuth() {
    setAuthModal((prev) => ({ ...prev, open: false }))
  }

  function handleAuthSuccess(authenticatedUser) {
    setUser(authenticatedUser)
    setAuthModal((prev) => ({ ...prev, open: false }))
    setUserMenuOpen(false)
    navigate(getPostAuthDestination(location.state), { replace: true })
  }

  function handleLogout() {
    localStorage.removeItem('token')
    setUser(null)
    setUserMenuOpen(false)
    setMobileNavOpen(false)
  }

  const displayName = user?.full_name || user?.email || 'Member'

  return (
    <div id="home" className="min-h-screen bg-[#F8F7F3] text-[#172B26] overflow-x-clip">
      <div className="max-w-[1380px] mx-auto flex min-h-screen">
        {/* Left Editorial Diagonal Margin Rail */}
        <div
          className="hidden lg:block w-11 xl:w-14 shrink-0 landing-hatch-rail border-r border-[#DBD5C9]/80"
          aria-hidden="true"
        />

        {/* Central Warm Canvas */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Minimal Navigation Bar */}
          <header className="sticky top-0 z-40 bg-[#F8F7F3]/92 backdrop-blur-md border-b border-[#DBD5C9]/70">
            <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
              <a href="#home" aria-label="PaisaClarity Home" className="shrink-0">
                <BrandMark />
              </a>

              <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8 text-sm">
                <a
                  href="#home"
                  className="font-medium text-[#103B2B] transition-colors"
                >
                  Home
                </a>
                <a
                  href="#features"
                  className="text-[#5F7A6D] hover:text-[#103B2B] transition-colors"
                >
                  Features
                </a>
                <a
                  href="#how-it-works"
                  className="text-[#5F7A6D] hover:text-[#103B2B] transition-colors"
                >
                  How It Works
                </a>
                <a
                  href="#about"
                  className="text-[#5F7A6D] hover:text-[#103B2B] transition-colors"
                >
                  About
                </a>
              </nav>

              {/* Right Auth / Authenticated Controls */}
              <div className="hidden md:flex items-center gap-2.5 shrink-0">
                {user ? (
                  <>
                    <Link
                      to="/dashboard"
                      className="px-5 py-2.5 bg-[#103B2B] hover:bg-[#0B2A1E] text-white text-sm font-medium rounded-full transition-colors shadow-xs"
                    >
                      Open Dashboard
                    </Link>
                    <div className="relative" ref={userMenuRef}>
                      <button
                        type="button"
                        onClick={() => setUserMenuOpen((prev) => !prev)}
                        aria-expanded={userMenuOpen}
                        aria-haspopup="menu"
                        className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-white border border-[#DBD5C9] hover:border-[#103B2B]/40 text-sm text-[#103B2B] transition-colors cursor-pointer"
                      >
                        <span className="w-7 h-7 rounded-full bg-[#E7F2EC] text-[#103B2B] text-xs font-semibold flex items-center justify-center">
                          {getInitials(user)}
                        </span>
                        <span className="max-w-[130px] truncate font-medium">{displayName}</span>
                        <svg
                          className={`w-3.5 h-3.5 text-[#5F7A6D] transition-transform ${userMenuOpen ? 'rotate-180' : ''}`}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                        </svg>
                      </button>

                      {userMenuOpen && (
                        <div
                          role="menu"
                          className="absolute right-0 mt-2 w-60 bg-white border border-[#DBD5C9] rounded-2xl shadow-xl p-2 z-50"
                        >
                          <div className="px-3 py-2 border-b border-[#F1EDE4]">
                            <p className="text-sm font-medium text-[#103B2B] truncate">
                              {user.full_name || 'Account Holder'}
                            </p>
                            <p className="text-xs text-[#5F7A6D] truncate">{user.email}</p>
                          </div>
                          <div className="pt-1.5 space-y-0.5">
                            <Link
                              to="/dashboard"
                              role="menuitem"
                              className="block w-full text-left px-3 py-2 rounded-xl text-sm text-[#172B26] hover:bg-[#F8F7F3] font-medium transition-colors"
                            >
                              Open Dashboard
                            </Link>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={handleLogout}
                              className="block w-full text-left px-3 py-2 rounded-xl text-sm text-[#B91C1C] hover:bg-[#FEF2F2] font-medium transition-colors cursor-pointer"
                            >
                              Log out
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuth('login')}
                      className="px-4 py-2 text-sm font-medium text-[#103B2B] hover:bg-white/80 rounded-full transition-colors cursor-pointer"
                    >
                      Log In
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuth('signup')}
                      className="px-5 py-2.5 bg-[#103B2B] hover:bg-[#0B2A1E] text-white text-sm font-medium rounded-full transition-colors shadow-xs cursor-pointer"
                    >
                      Sign Up
                    </button>
                  </>
                )}
              </div>

              {/* Mobile Hamburger Toggle */}
              <button
                type="button"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileNavOpen}
                className="md:hidden p-2 rounded-full border border-[#DBD5C9] bg-white text-[#103B2B]"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  {mobileNavOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
                  )}
                </svg>
              </button>
            </div>

            {/* Mobile Nav Panel */}
            {mobileNavOpen && (
              <div className="md:hidden border-t border-[#DBD5C9] bg-[#F8F7F3] px-5 py-4 space-y-3">
                <div className="flex flex-col gap-2 text-sm">
                  <a href="#home" onClick={() => setMobileNavOpen(false)} className="py-1.5 font-medium text-[#103B2B]">
                    Home
                  </a>
                  <a href="#features" onClick={() => setMobileNavOpen(false)} className="py-1.5 text-[#5F7A6D]">
                    Features
                  </a>
                  <a href="#how-it-works" onClick={() => setMobileNavOpen(false)} className="py-1.5 text-[#5F7A6D]">
                    How It Works
                  </a>
                  <a href="#about" onClick={() => setMobileNavOpen(false)} className="py-1.5 text-[#5F7A6D]">
                    About
                  </a>
                </div>
                <div className="pt-3 border-t border-[#DBD5C9] flex flex-col gap-2">
                  {user ? (
                    <>
                      <div className="px-1 py-1 text-xs text-[#5F7A6D]">
                        Signed in as <span className="font-medium text-[#103B2B]">{displayName}</span>
                      </div>
                      <Link
                        to="/dashboard"
                        className="w-full py-2.5 px-4 bg-[#103B2B] text-white text-center text-sm font-medium rounded-full"
                      >
                        Open Dashboard
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full py-2.5 px-4 border border-[#DBD5C9] bg-white text-[#B91C1C] text-sm font-medium rounded-full"
                      >
                        Log out
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => openAuth('login')}
                        className="flex-1 py-2.5 px-4 border border-[#DBD5C9] bg-white text-[#103B2B] text-sm font-medium rounded-full"
                      >
                        Log In
                      </button>
                      <button
                        type="button"
                        onClick={() => openAuth('signup')}
                        className="flex-1 py-2.5 px-4 bg-[#103B2B] text-white text-sm font-medium rounded-full"
                      >
                        Sign Up
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </header>

          <main className="flex-1">
            {/* Hero Section */}
            <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-12 sm:pt-18 lg:pt-20 pb-10 text-center">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-[#DBD5C9] text-[11px] font-medium tracking-[0.12em] uppercase text-[#4B6358] shadow-2xs">
                <svg
                  className="w-3.5 h-3.5 text-[#103B2B]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3z" />
                </svg>
                <span>Your AI-Powered Financial Companion</span>
              </div>

              <h1 className="font-serif text-[36px] sm:text-[52px] lg:text-[62px] font-normal leading-[1.08] tracking-[-0.025em] max-w-4xl mx-auto mt-6">
                <span className="block text-[#103B2B]">One place to understand</span>
                <span className="block text-[#698376]">
                  your entire financial life.
                </span>
              </h1>

              <p className="mt-5 max-w-2xl mx-auto text-[15px] sm:text-[17px] leading-relaxed text-[#52655D]">
                Import bank statements, reconcile overlapping transactions, plan monthly budgets, and query your ledger with structured clarity — built to keep accounts, debt, and savings transparently separated.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                {user ? (
                  <Link
                    to="/dashboard"
                    className="px-7 py-3.5 bg-[#103B2B] hover:bg-[#0B2A1E] text-white text-sm font-medium rounded-full transition-colors shadow-sm"
                  >
                    Open Dashboard
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => openAuth('signup')}
                    className="px-7 py-3.5 bg-[#103B2B] hover:bg-[#0B2A1E] text-white text-sm font-medium rounded-full transition-colors shadow-sm cursor-pointer"
                  >
                    Get Started
                  </button>
                )}
                <a
                  href="#how-it-works"
                  className="px-7 py-3.5 bg-white hover:bg-[#FAF9F5] border border-[#DBD5C9] text-[#103B2B] text-sm font-medium rounded-full transition-colors shadow-2xs"
                >
                  See How It Works
                </a>
              </div>

              {/* Large Real Product Preview Immediately Below Hero CTAs */}
              <div className="mt-12 sm:mt-14 relative">
                <BrowserFrame
                  urlLabel="app.paisaclarity.in/dashboard"
                  badgeText="Verified Ledger"
                >
                  <img
                    src="/previews/dashboard-preview.png"
                    alt="PaisaClarity dashboard preview displaying verified net worth, liabilities, investments, and monthly cash flow"
                    className="w-full h-auto block"
                  />
                </BrowserFrame>
              </div>
            </section>

            {/* Restrained Capability Strip (Original Architecture Pillars) */}
            <section className="border-y border-[#DBD5C9]/80 bg-white/60 py-10 px-5 sm:px-8">
              <div className="max-w-5xl mx-auto">
                <p className="text-center text-xs uppercase tracking-[0.14em] text-[#5F7A6D] font-medium mb-7">
                  Engineered for clarity across statements, budgets, and net worth
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {CAPABILITIES.map((cap) => (
                    <div
                      key={cap.title}
                      className="rounded-2xl bg-[#F8F7F3] border border-[#DBD5C9]/90 p-5"
                    >
                      <div className="w-8 h-8 rounded-full bg-white border border-[#DBD5C9] text-[#103B2B] flex items-center justify-center mb-3.5">
                        {cap.icon}
                      </div>
                      <h2 className="text-sm font-semibold text-[#103B2B]">{cap.title}</h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#52655D]">{cap.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Alternating Real-UI Feature Showcases */}
            <section id="features" className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-22 space-y-14 sm:space-y-20">
              <div className="text-center max-w-2xl mx-auto">
                <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white border border-[#DBD5C9] text-[11px] font-medium tracking-[0.12em] uppercase text-[#5F7A6D]">
                  Core Capabilities
                </span>
                <h2 className="font-serif text-3xl sm:text-[42px] font-normal tracking-tight text-[#103B2B] mt-4 leading-[1.15]">
                  Every layer of personal finance, working together.
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#52655D] leading-relaxed">
                  Real product views captured from a populated workspace — no decorative mock charts or guesswork metrics.
                </p>
              </div>

              <div className="space-y-12 sm:space-y-16">
                {FEATURE_SHOWCASES.map((item) => (
                  <div
                    key={item.title}
                    className="bg-white border border-[#DBD5C9] rounded-3xl p-6 sm:p-8 lg:p-10 shadow-xs"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                      <div
                        className={`lg:col-span-5 ${item.reverse ? 'lg:order-2' : ''}`}
                      >
                        <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#5F7A6D]">
                          {item.eyebrow}
                        </p>
                        <h3 className="font-serif text-2xl sm:text-[28px] font-normal text-[#103B2B] leading-[1.2] mt-2.5">
                          {item.title}
                        </h3>
                        <p className="mt-3 text-sm leading-relaxed text-[#52655D]">
                          {item.description}
                        </p>
                        <ul className="mt-5 space-y-2.5">
                          {item.highlights.map((bullet) => (
                            <li
                              key={bullet}
                              className="flex items-start gap-2.5 text-sm text-[#172B26]"
                            >
                              <span
                                className="mt-1 w-4 h-4 rounded-full bg-[#E7F2EC] text-[#103B2B] flex items-center justify-center shrink-0"
                                aria-hidden="true"
                              >
                                <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                              </span>
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div
                        className={`lg:col-span-7 ${item.reverse ? 'lg:order-1' : ''}`}
                      >
                        <BrowserFrame urlLabel={item.urlLabel}>
                          <img
                            src={item.image}
                            alt={item.imageAlt}
                            loading="lazy"
                            className="w-full h-auto block"
                          />
                        </BrowserFrame>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* How It Works Section */}
            <section
              id="how-it-works"
              className="border-t border-[#DBD5C9]/80 bg-white/65 py-16 sm:py-20 px-5 sm:px-8"
            >
              <div className="max-w-5xl mx-auto">
                <div className="max-w-xl mb-10 sm:mb-12">
                  <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#F8F7F3] border border-[#DBD5C9] text-[11px] font-medium tracking-[0.12em] uppercase text-[#5F7A6D]">
                    How It Works
                  </span>
                  <h2 className="font-serif text-3xl sm:text-[40px] font-normal tracking-tight text-[#103B2B] mt-3.5 leading-[1.15]">
                    From raw statements to daily clarity in four steps.
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {HOW_IT_WORKS_STEPS.map((step) => (
                    <div
                      key={step.step}
                      className="rounded-2xl bg-white border border-[#DBD5C9] p-6 flex flex-col justify-between"
                    >
                      <div>
                        <span className="font-serif text-2xl text-[#698376]">{step.step}</span>
                        <h3 className="mt-4 text-base font-semibold text-[#103B2B]">
                          {step.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#52655D]">
                          {step.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Privacy & Architecture Trust Section (#about) */}
            <section id="about" className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
              <div className="rounded-3xl bg-[#103B2B] text-[#F8F7F3] p-7 sm:p-11 lg:p-12 shadow-sm">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <div className="lg:col-span-6">
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium tracking-[0.12em] uppercase text-[#C7D6CE]">
                      About &amp; Security
                    </span>
                    <h2 className="font-serif text-3xl sm:text-[38px] font-normal tracking-tight text-white mt-4 leading-[1.15]">
                      Designed for auditability, not black-box guesses.
                    </h2>
                    <p className="mt-3.5 text-sm sm:text-base leading-relaxed text-[#C7D6CE]">
                      PaisaClarity is engineered around verifiable ledger math: imported statements preserve raw dates and amounts, overlapping statement rows are flagged without silently deleting history, and liabilities stay strictly separated from liquid balances.
                    </p>
                  </div>
                  <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-white/7 border border-white/12 p-5">
                      <h3 className="text-sm font-semibold text-white">Tenant-Scoped Auth</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#C7D6CE]">
                        Every account, statement, budget, and copilot session is guarded behind signed JWT access tokens.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/7 border border-white/12 p-5">
                      <h3 className="text-sm font-semibold text-white">Deduplicated Balances</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#C7D6CE]">
                        Confirmed overlap rows are excluded from spending charts, copilot sums, and net worth totals.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/7 border border-white/12 p-5">
                      <h3 className="text-sm font-semibold text-white">Read-Only AI Tools</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#C7D6CE]">
                        The copilot queries ledger read tools cleanly without silently mutating balances or records.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/7 border border-white/12 p-5">
                      <h3 className="text-sm font-semibold text-white">Full Data Portability</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#C7D6CE]">
                        Export monthly summaries and filtered ledgers cleanly to CSV, Excel, or structured JSON reports.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Final CTA Band */}
            <section className="max-w-4xl mx-auto px-5 sm:px-8 pb-16 sm:pb-20 text-center">
              <div className="rounded-3xl bg-white border border-[#DBD5C9] px-6 py-12 sm:px-10 sm:py-14 shadow-2xs">
                <h2 className="font-serif text-3xl sm:text-[40px] font-normal tracking-tight text-[#103B2B] leading-[1.15]">
                  Clarity starts with one statement.
                </h2>
                <p className="mt-3 max-w-xl mx-auto text-sm sm:text-base text-[#52655D]">
                  {user
                    ? 'Your workspace is ready whenever you want to inspect balances, upload a statement, or ask the AI Copilot.'
                    : 'Create your account to organize multi-account balances, track monthly budgets, and test statement imports cleanly.'}
                </p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  {user ? (
                    <Link
                      to="/dashboard"
                      className="px-7 py-3.5 bg-[#103B2B] hover:bg-[#0B2A1E] text-white text-sm font-medium rounded-full transition-colors shadow-sm"
                    >
                      Open Dashboard
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openAuth('signup')}
                        className="px-7 py-3.5 bg-[#103B2B] hover:bg-[#0B2A1E] text-white text-sm font-medium rounded-full transition-colors shadow-sm cursor-pointer"
                      >
                        Get Started
                      </button>
                      <button
                        type="button"
                        onClick={() => openAuth('login')}
                        className="px-7 py-3.5 bg-[#F8F7F3] hover:bg-white border border-[#DBD5C9] text-[#103B2B] text-sm font-medium rounded-full transition-colors cursor-pointer"
                      >
                        Log In
                      </button>
                    </>
                  )}
                </div>
              </div>
            </section>
          </main>

          {/* Minimal Footer */}
          <footer className="border-t border-[#DBD5C9] py-8 px-5 sm:px-8">
            <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <BrandMark />
                <span className="text-xs text-[#667085]">
                  Personal financial intelligence &amp; ledger clarity.
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#5F7A6D]">
                <a href="#features" className="hover:text-[#103B2B] transition-colors">
                  Features
                </a>
                <a href="#how-it-works" className="hover:text-[#103B2B] transition-colors">
                  How It Works
                </a>
                <a href="#about" className="hover:text-[#103B2B] transition-colors">
                  About
                </a>
                {user ? (
                  <Link to="/dashboard" className="text-[#103B2B] hover:underline underline-offset-4">
                    Open Dashboard
                  </Link>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuth('login')}
                      className="hover:text-[#103B2B] transition-colors cursor-pointer"
                    >
                      Log In
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuth('signup')}
                      className="text-[#103B2B] hover:underline underline-offset-4 cursor-pointer"
                    >
                      Sign Up
                    </button>
                  </>
                )}
              </div>
            </div>
          </footer>
        </div>

        {/* Right Editorial Diagonal Margin Rail */}
        <div
          className="hidden lg:block w-11 xl:w-14 shrink-0 landing-hatch-rail border-l border-[#DBD5C9]/80"
          aria-hidden="true"
        />
      </div>

      {/* Direct Login / Signup Modal */}
      <AuthModal
        open={authModal.open}
        mode={authModal.mode}
        onClose={closeAuth}
        onSwitchMode={(nextMode) => setAuthModal({ open: true, mode: nextMode })}
        onSuccess={handleAuthSuccess}
      />
    </div>
  )
}

export default Landing
