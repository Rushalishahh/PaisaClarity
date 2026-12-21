import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api'
import AppShell from '../components/AppShell'
import {
  AccountsIcon,
  AlertsIcon,
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CategoryIcon,
  ChevronDownIcon,
  CreditCardIcon,
  InvestmentsIcon,
  UploadIcon,
} from '../components/Icons'
import { useToast } from '../components/ToastContext'
import UploadStatement from '../components/UploadStatement'
import {
  Badge,
  Button,
  ChartCard,
  Drawer,
  EmptyPanel,
  MetricCard,
  PageHeader,
  ProgressBar,
  SkeletonBlock,
  SurfaceCard,
} from '../components/ds'
import { getCategoryMeta } from '../utils/categories'
import { formatINR, formatINRCompact } from '../utils/format'

export default function Dashboard() {
  const toast = useToast()

  // Core analytics & scope state
  const [data, setData] = useState(null)
  const [loadingInsights, setLoadingInsights] = useState(true)
  const [scope, setScope] = useState('all')
  const [txCount, setTxCount] = useState(null)
  const [insightsMessage, setInsightsMessage] = useState('')
  const [switchingScope, setSwitchingScope] = useState(false)

  // Balances, planning, cashflow & operations state
  const [accounts, setAccounts] = useState([])
  const [investmentSummary, setInvestmentSummary] = useState(null)
  const [investmentsLoaded, setInvestmentsLoaded] = useState(false)
  const [currentBudget, setCurrentBudget] = useState(null)
  const [goalsSummary, setGoalsSummary] = useState(null)
  const [cashFlow, setCashFlow] = useState(null)
  const [topAlerts, setTopAlerts] = useState([])
  const [upcomingBills, setUpcomingBills] = useState([])
  const [recentTransactions, setRecentTransactions] = useState([])

  // Progressive disclosure & upload workflow state
  const [importDrawerOpen, setImportDrawerOpen] = useState(false)
  const [showOnboardingUpload, setShowOnboardingUpload] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)

  const loadInsights = useCallback(async (nextScope) => {
    setSwitchingScope(true)
    try {
      const res = await api(`/insights?scope=${nextScope}`)
      if (res.analysis) {
        setData(res.analysis)
        setTxCount(res.transactions_count)
        setInsightsMessage('')
      } else {
        setData(null)
        setTxCount(0)
        setInsightsMessage(res.message || 'No transactions available for this scope.')
      }
      setScope(nextScope)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSwitchingScope(false)
    }
  }, [toast])

  const fetchDashboardExtras = useCallback(async (isCancelled = () => false) => {
    const settle = (p, onValue) => p.then((val) => { if (!isCancelled()) onValue(val) }).catch(() => {})

    await Promise.all([
      settle(api('/accounts?include_archived=false&include_imported=true'), (accs) => setAccounts(accs || [])),
      api('/investments/summary')
        .then((sum) => { if (!isCancelled()) setInvestmentSummary(sum || null) })
        .catch(() => {})
        .finally(() => { if (!isCancelled()) setInvestmentsLoaded(true) }),
      settle(api('/budgets/current'), (b) => setCurrentBudget(b || null)),
      settle(api('/goals?include_archived=false'), (gList) => {
        if (gList && gList.length > 0) {
          const totalSaved = gList.reduce((acc, g) => acc + Number(g.total_saved || 0), 0)
          const totalTarget = gList.reduce((acc, g) => acc + Number(g.target_amount || 0), 0)
          const pct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0
          setGoalsSummary({ count: gList.length, totalSaved, totalTarget, pct })
        } else {
          setGoalsSummary(null)
        }
      }),
      settle(api('/analytics/cash-flow'), (cf) => setCashFlow(cf || null)),
      settle(api('/alerts?is_dismissed=false&is_read=false'), (al) => setTopAlerts((al?.items || []).slice(0, 3))),
      settle(api('/recurring?include_inactive=false'), (rec) => setUpcomingBills((rec?.upcoming_payments || []).slice(0, 3))),
      settle(api('/transactions?page=1&page_size=6&sort_by=date&sort_order=desc'), (txRes) => setRecentTransactions(txRes?.items || [])),
    ])
  }, [])

  const handleStatementImported = useCallback(async () => {
    await Promise.all([
      loadInsights('all'),
      fetchDashboardExtras(),
    ])
    window.dispatchEvent(new Event('alerts-updated'))
  }, [fetchDashboardExtras, loadInsights])

  useEffect(() => {
    let ignore = false
    api('/insights?scope=all')
      .then((res) => {
        if (ignore) return
        if (res.analysis) {
          setData(res.analysis)
          setTxCount(res.transactions_count)
          setInsightsMessage('')
          setShowOnboardingUpload(res.transactions_count === 0)
        } else {
          setData(null)
          setTxCount(0)
          setInsightsMessage(res.message || 'No transactions available for this scope.')
          setShowOnboardingUpload(true)
        }
        setScope('all')
      })
      .catch((err) => {
        if (!ignore) toast.error(err.message)
      })
      .finally(() => {
        if (!ignore) setLoadingInsights(false)
      })

    fetchDashboardExtras(() => ignore)

    return () => {
      ignore = true
    }
  }, [fetchDashboardExtras, toast])

  // Balance and liability calculations (matching Phase 14A verified rules; no investment double-count)
  const balanceMetrics = useMemo(() => {
    const verified = accounts.filter((a) => a.is_reconciled && a.account_type !== 'imported' && !a.is_archived)
    const unreconciled = accounts.filter((a) => !a.is_reconciled || a.account_type === 'imported')

    let netWorth = 0
    let positiveAssets = 0
    let liabilities = 0

    for (const acc of verified) {
      const bal = acc.calculated_balance !== null ? Number(acc.calculated_balance) : 0
      netWorth += bal
      const isLiabilityType = acc.account_type === 'credit_card' || acc.account_type === 'loan'
      if (isLiabilityType && bal < 0) {
        liabilities += Math.abs(bal)
      } else if (bal > 0) {
        positiveAssets += bal
      }
    }

    const unreconciledBalance = unreconciled.reduce(
      (sum, a) => sum + (a.calculated_balance !== null ? Number(a.calculated_balance) : 0),
      0,
    )
    const unreconciledTxCount = unreconciled.reduce(
      (sum, a) => sum + Number(a.transaction_count || 0),
      0,
    )

    return {
      verifiedCount: verified.length,
      unreconciledCount: unreconciled.length,
      unreconciledBalance,
      unreconciledTxCount,
      netWorth,
      positiveAssets,
      liabilities,
    }
  }, [accounts])

  const accountNameMap = useMemo(
    () => accounts.reduce((map, a) => ({ ...map, [a.id]: a.name }), {}),
    [accounts],
  )

  const categoryChartData = useMemo(() => {
    if (!data?.category_totals) return []
    return Object.entries(data.category_totals)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
  }, [data])

  const topCategories = categoryChartData.slice(0, 7)

  const hasVerifiedBalances = accounts.length > 0 || Boolean(investmentSummary)
  const isFreshEmptyUser = !loadingInsights && !data && balanceMetrics.verifiedCount === 0

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        {/* 1. Page Header with scope switch and Import Statement action */}
        <PageHeader
          title="Dashboard"
          description={
            scope === 'all'
              ? 'Consolidated view of verified balances, deduplicated cash flow, and budgets.'
              : 'Isolated view scoped to your latest uploaded bank statement.'
          }
          badge={
            txCount !== null ? (
              <Badge variant="neutral">
                {txCount} transaction{txCount === 1 ? '' : 's'}
              </Badge>
            ) : null
          }
          actions={
            <>
              <div
                className="inline-flex rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-0.5 text-xs"
                role="group"
                aria-label="Insights scope"
              >
                <button
                  type="button"
                  onClick={() => loadInsights('all')}
                  disabled={switchingScope}
                  aria-pressed={scope === 'all'}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors disabled:opacity-60 ${
                    scope === 'all'
                      ? 'bg-[#047857] text-white'
                      : 'text-[#667085] hover:text-[#172B26]'
                  }`}
                >
                  All statements
                </button>
                <button
                  type="button"
                  onClick={() => loadInsights('latest')}
                  disabled={switchingScope}
                  aria-pressed={scope === 'latest'}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors disabled:opacity-60 ${
                    scope === 'latest'
                      ? 'bg-[#047857] text-white'
                      : 'text-[#667085] hover:text-[#172B26]'
                  }`}
                >
                  Latest only
                </button>
              </div>
              <Button onClick={() => setImportDrawerOpen(true)}>
                <UploadIcon className="w-4 h-4" />
                <span>Import Statement</span>
              </Button>
            </>
          }
        />

        {/* Onboarding Upload Workspace (shown automatically only for brand-new empty accounts) */}
        {showOnboardingUpload && (
          <SurfaceCard
            title="Get Started: Import Your First Bank Statement"
            subtitle="Upload a CSV, Excel, or PDF statement to categorize transactions and unlock analytics."
            action={
              txCount > 0 ? (
                <Button variant="ghost" size="sm" onClick={() => setShowOnboardingUpload(false)}>
                  Hide import panel
                </Button>
              ) : null
            }
          >
            <UploadStatement embedded onImported={handleStatementImported} />
          </SurfaceCard>
        )}

        {/* 2. Verified Financial Balance Overview (separate cash, liabilities, net worth & investments) */}
        {hasVerifiedBalances && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <MetricCard
              label="Verified Account Net Worth"
              value={formatINR(balanceMetrics.netWorth)}
              subtext={`Across ${balanceMetrics.verifiedCount} verified account${balanceMetrics.verifiedCount === 1 ? '' : 's'} (net of liabilities)`}
              icon={<AccountsIcon className="w-4 h-4 text-[#047857]" />}
              footer={
                <Link to="/accounts" className="text-[#047857] font-medium hover:underline inline-flex items-center gap-1">
                  Review accounts →
                </Link>
              }
            />

            <MetricCard
              label="Account Cash & Ledger Balances"
              value={formatINR(balanceMetrics.positiveAssets)}
              subtext="Verified bank, wallet & brokerage cash accounts"
              icon={<ArrowUpRightIcon className="w-4 h-4 text-[#047857]" />}
              footer={
                balanceMetrics.unreconciledCount > 0 ? (
                  <Link to="/accounts" className="text-[#B45309] font-medium hover:underline">
                    {balanceMetrics.unreconciledBalance > 0
                      ? `${balanceMetrics.unreconciledCount} unreconciled (${formatINR(balanceMetrics.unreconciledBalance)} excluded)`
                      : `${balanceMetrics.unreconciledCount} unreconciled (${balanceMetrics.unreconciledTxCount} pending tx)`}{' '}
                    →
                  </Link>
                ) : (
                  <span className="text-[#047857] font-medium">All imported accounts reconciled</span>
                )
              }
            />

            <MetricCard
              label="Credit & Loan Liabilities"
              value={formatINR(balanceMetrics.liabilities)}
              tone={balanceMetrics.liabilities > 0 ? 'danger' : 'default'}
              subtext={
                balanceMetrics.liabilities > 0
                  ? 'Outstanding statement debt subtracted from net worth'
                  : 'No outstanding credit card or loan debt'
              }
              icon={<CreditCardIcon className={`w-4 h-4 ${balanceMetrics.liabilities > 0 ? 'text-[#DC2626]' : 'text-[#667085]'}`} />}
              footer={
                <Link to="/accounts" className="text-[#667085] hover:text-[#172B26] font-medium">
                  View credit accounts →
                </Link>
              }
            />

            <MetricCard
              label="Tracked Investment Portfolio"
              value={
                !investmentsLoaded && !investmentSummary ? (
                  <SkeletonBlock className="h-7 w-28" />
                ) : investmentSummary ? (
                  formatINR(investmentSummary.net_worth)
                ) : (
                  '—'
                )
              }
              subtext={
                investmentSummary
                  ? `Invested ${formatINR(investmentSummary.total_invested)} · Separate from bank cash`
                  : 'Track mutual funds, equities, and policies'
              }
              icon={<InvestmentsIcon className="w-4 h-4 text-[#047857]" />}
              footer={
                investmentSummary ? (
                  <div className="flex items-center justify-between">
                    <span className={`font-medium tabular-nums ${investmentSummary.total_gain_loss >= 0 ? 'text-[#047857]' : 'text-[#DC2626]'}`}>
                      {investmentSummary.total_gain_loss >= 0 ? '+' : ''}{formatINR(investmentSummary.total_gain_loss)} P&amp;L
                    </span>
                    <Link to="/investments" className="text-[#047857] font-medium hover:underline">
                      Portfolio →
                    </Link>
                  </div>
                ) : (
                  <Link to="/investments" className="text-[#047857] font-medium hover:underline">
                    Open investments →
                  </Link>
                )
              }
            />
          </div>
        )}

        {/* Loading skeleton on initial fetch */}
        {loadingInsights && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-24" />)}
            </div>
            <div className="grid lg:grid-cols-12 gap-4">
              <SkeletonBlock className="lg:col-span-7 h-72" />
              <SkeletonBlock className="lg:col-span-5 h-72" />
            </div>
          </div>
        )}

        {/* Empty state when user has neither statements nor accounts */}
        {isFreshEmptyUser && !showOnboardingUpload && (
          <SurfaceCard>
            <EmptyPanel
              icon={<UploadIcon className="w-5 h-5" />}
              title="No statement data analyzed yet"
              description="Import your bank statement (CSV, Excel, or PDF) to automatically categorize transactions, compute cash flow, and unlock budgets and forecasts."
              action={<Button onClick={() => setImportDrawerOpen(true)}>Import Statement</Button>}
            />
          </SurfaceCard>
        )}

        {!loadingInsights && !data && insightsMessage && !isFreshEmptyUser && (
          <SurfaceCard>
            <p className="text-sm text-[#667085]">{insightsMessage}</p>
          </SurfaceCard>
        )}

        {!loadingInsights && data && (
          <>
            {/* 3. Period Cash Flow Metrics Strip (Income, Expenses, Net Savings, Savings Rate) */}
            <SurfaceCard noPadding className="overflow-hidden">
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E7EC]">
                <div className="p-4 sm:px-5 sm:py-4">
                  <div className="flex items-center justify-between text-xs font-medium text-[#667085]">
                    <span>Period Income</span>
                    <ArrowDownLeftIcon className="w-3.5 h-3.5 text-[#047857]" />
                  </div>
                  <div className="mt-1.5 text-xl font-semibold text-[#047857] tabular-nums">
                    {formatINR(data.savings_summary.total_income)}
                  </div>
                </div>

                <div className="p-4 sm:px-5 sm:py-4">
                  <div className="flex items-center justify-between text-xs font-medium text-[#667085]">
                    <span>Period Expenses</span>
                    <ArrowUpRightIcon className="w-3.5 h-3.5 text-[#DC2626]" />
                  </div>
                  <div className="mt-1.5 text-xl font-semibold text-[#172B26] tabular-nums">
                    {formatINR(data.savings_summary.total_spend)}
                  </div>
                </div>

                <div className="p-4 sm:px-5 sm:py-4">
                  <div className="text-xs font-medium text-[#667085]">Net Savings</div>
                  <div
                    className={`mt-1.5 text-xl font-semibold tabular-nums ${
                      data.savings_summary.total_saved >= 0 ? 'text-[#047857]' : 'text-[#DC2626]'
                    }`}
                  >
                    {formatINR(data.savings_summary.total_saved)}
                  </div>
                </div>

                <div className="p-4 sm:px-5 sm:py-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#667085]">
                    <span>Savings Rate</span>
                    <Badge variant={data.savings_summary.savings_rate_pct >= 20 ? 'primary' : 'warning'}>
                      {data.savings_summary.savings_rate_pct >= 20 ? 'Healthy ≥20%' : 'Tight'}
                    </Badge>
                  </div>
                  <div className="mt-1.5 text-xl font-semibold text-[#172B26] tabular-nums">
                    {data.savings_summary.savings_rate_pct}%
                  </div>
                </div>
              </div>
            </SurfaceCard>

            {/* 4 & 5. Primary Charts: Income vs Expenses + Spending by Category */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 min-w-0">
                <ChartCard
                  title="Income vs. Expenses"
                  subtitle="Monthly deduplicated cash inflows and outflows"
                  action={
                    <Link to="/reports" className="text-xs font-medium text-[#047857] hover:underline">
                      Full reports →
                    </Link>
                  }
                >
                  {!cashFlow || (cashFlow.monthly_history || []).length === 0 ? (
                    <div className="h-[250px] flex items-center justify-center text-sm text-[#667085]">
                      Upload statements to visualize monthly cash flow trends.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={cashFlow.monthly_history} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                        <XAxis
                          dataKey="month"
                          tick={{ fill: '#667085', fontSize: 11 }}
                          axisLine={{ stroke: '#E4E7EC' }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: '#667085', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          width={48}
                          tickFormatter={formatINRCompact}
                        />
                        <Tooltip
                          allowEscapeViewBox={{ x: false, y: false }}
                          contentStyle={{
                            background: '#FFFFFF',
                            border: '1px solid #E4E7EC',
                            borderRadius: 8,
                            boxShadow: '0 4px 12px rgba(16, 24, 40, 0.08)',
                            fontSize: 12,
                          }}
                          labelStyle={{ color: '#172B26', fontWeight: 600 }}
                          formatter={(value, name) => [formatINR(value), name]}
                        />
                        <Legend wrapperStyle={{ fontSize: 12, color: '#667085' }} />
                        <Bar dataKey="income" name="Income" fill="#047857" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
                        <Bar dataKey="expenses" name="Expenses" fill="#E11D48" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </ChartCard>
              </div>

              <div className="lg:col-span-5 min-w-0">
                <ChartCard
                  title="Spending by Category"
                  subtitle={
                    categoryChartData.length > 7
                      ? `Top 7 of ${categoryChartData.length} active spending categories`
                      : 'Expenses excluding investments & internal transfers'
                  }
                  action={
                    <Link to="/categories" className="text-xs font-medium text-[#047857] hover:underline">
                      Categories →
                    </Link>
                  }
                >
                  {topCategories.length === 0 ? (
                    <div className="h-[250px] flex items-center justify-center text-sm text-[#667085]">
                      No categorized spending yet.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart
                        data={topCategories}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fill: '#667085', fontSize: 11 }}
                          axisLine={{ stroke: '#E4E7EC' }}
                          tickLine={false}
                          tickFormatter={formatINRCompact}
                        />
                        <YAxis
                          type="category"
                          dataKey="category"
                          width={92}
                          tick={{ fill: '#172B26', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          allowEscapeViewBox={{ x: false, y: false }}
                          contentStyle={{
                            background: '#FFFFFF',
                            border: '1px solid #E4E7EC',
                            borderRadius: 8,
                            boxShadow: '0 4px 12px rgba(16, 24, 40, 0.08)',
                            fontSize: 12,
                          }}
                          labelStyle={{ color: '#172B26', fontWeight: 600 }}
                          formatter={(value) => [formatINR(value), 'Spent']}
                        />
                        <Bar dataKey="amount" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
                          {topCategories.map((entry, idx) => (
                            <Cell key={entry.category} fill={getCategoryMeta(entry.category, idx).chartColor} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </ChartCard>
              </div>
            </div>

            {/* 6, 7 & 8. Budget Progress, Savings Goals Progress & Upcoming Recurring Payments */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Budget Progress */}
              <SurfaceCard
                title="Current Month Budget"
                action={<Link to="/budgets" className="text-xs font-medium text-[#047857] hover:underline">Manage →</Link>}
              >
                {currentBudget ? (
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-semibold text-[#172B26] tabular-nums">
                        {formatINR(currentBudget.total_spent)}
                      </span>
                      <span className="text-xs text-[#667085] tabular-nums">
                        of {formatINR(currentBudget.total_budget_limit || currentBudget.total_allocated)}
                      </span>
                    </div>
                    <ProgressBar
                      value={currentBudget.overall_utilization_pct}
                      tone={
                        currentBudget.overall_is_exceeded
                          ? 'danger'
                          : currentBudget.overall_utilization_pct >= Number(currentBudget.warning_threshold)
                            ? 'warning'
                            : 'primary'
                      }
                    />
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#667085] tabular-nums">{currentBudget.overall_utilization_pct}% utilized</span>
                      <span className={`font-semibold tabular-nums ${currentBudget.total_remaining < 0 ? 'text-[#DC2626]' : 'text-[#047857]'}`}>
                        {formatINR(currentBudget.total_remaining)} left
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#667085] leading-relaxed">
                      No monthly cap configured for the current period yet.
                    </p>
                    <Link to="/budgets" className="inline-block text-xs font-semibold text-[#047857] hover:underline">
                      + Set Monthly Budget →
                    </Link>
                  </div>
                )}
              </SurfaceCard>

              {/* Savings Goals */}
              <SurfaceCard
                title="Savings Goals"
                action={<Link to="/savings-goals" className="text-xs font-medium text-[#047857] hover:underline">View Goals →</Link>}
              >
                {goalsSummary ? (
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-semibold text-[#047857] tabular-nums">
                        {formatINR(goalsSummary.totalSaved)}
                      </span>
                      <span className="text-xs text-[#667085] tabular-nums">
                        of {formatINR(goalsSummary.totalTarget)}
                      </span>
                    </div>
                    <ProgressBar value={goalsSummary.pct} tone="primary" />
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#667085]">
                        {goalsSummary.count} active goal{goalsSummary.count > 1 ? 's' : ''}
                      </span>
                      <span className="font-semibold text-[#172B26] tabular-nums">{goalsSummary.pct}% completed</span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#667085] leading-relaxed">
                      Create savings targets to track deposits and timeline progress.
                    </p>
                    <Link to="/savings-goals" className="inline-block text-xs font-semibold text-[#047857] hover:underline">
                      + Add Savings Goal →
                    </Link>
                  </div>
                )}
              </SurfaceCard>

              {/* Upcoming Recurring Payments */}
              <SurfaceCard
                title="Upcoming Payments"
                subtitle="Due in the next 30 days"
                action={<Link to="/recurring" className="text-xs font-medium text-[#047857] hover:underline">Manage →</Link>}
              >
                {upcomingBills.length === 0 ? (
                  <p className="text-xs text-[#667085] py-3">No recurring payments due in the next 30 days.</p>
                ) : (
                  <div className="space-y-2">
                    {upcomingBills.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#172B26] truncate">{b.name}</div>
                          <div className="text-[11px] text-[#667085] tabular-nums">Due {b.next_expected_date}</div>
                        </div>
                        <div className="text-xs font-semibold text-[#064E3B] tabular-nums shrink-0">
                          {formatINR(b.average_amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            </div>

            {/* 9 & 10. Recent Transactions + Concise Financial Insights & Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Recent Transactions */}
              <div className="lg:col-span-7 min-w-0">
                <SurfaceCard
                  title="Recent Transactions"
                  subtitle="Latest verified ledger activity"
                  noPadding
                  action={
                    <Link to="/transactions" className="text-xs font-medium text-[#047857] hover:underline">
                      View all →
                    </Link>
                  }
                >
                  {recentTransactions.length === 0 ? (
                    <div className="p-6 text-sm text-[#667085]">No transactions recorded yet.</div>
                  ) : (
                    <div className="divide-y divide-[#E4E7EC]">
                      {recentTransactions.map((tx) => {
                        const isCredit = tx.type === 'credit'
                        const meta = getCategoryMeta(tx.category)
                        return (
                          <div key={tx.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F9FAFB] transition-colors">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${meta.badgeClass}`}>
                                <CategoryIcon category={tx.category} className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#172B26] truncate">
                                  {tx.merchant || tx.description}
                                </p>
                                <p className="text-xs text-[#667085] truncate tabular-nums">
                                  {tx.date} · {tx.category}
                                  {tx.account_id && accountNameMap[tx.account_id] ? ` · ${accountNameMap[tx.account_id]}` : ''}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`text-sm font-semibold tabular-nums shrink-0 ${
                                isCredit ? 'text-[#047857]' : 'text-[#172B26]'
                              }`}
                            >
                              {isCredit ? '+' : '−'}{formatINR(tx.amount)}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </SurfaceCard>
              </div>

              {/* Concise Financial Insights & Alerts */}
              <div className="lg:col-span-5 min-w-0">
                <SurfaceCard
                  title="Insights & Active Alerts"
                  action={
                    <Link to="/alerts" className="text-xs font-medium text-[#047857] hover:underline">
                      All alerts →
                    </Link>
                  }
                >
                  <div className="space-y-4">
                    {/* Unread Alerts */}
                    {topAlerts.length > 0 ? (
                      <div className="space-y-2">
                        {topAlerts.map((a) => (
                          <div
                            key={a.id}
                            className="rounded-lg border border-[#E4E7EC] bg-[#F6F8FA] p-2.5 flex items-start gap-2.5"
                          >
                            <AlertsIcon
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                a.severity === 'critical'
                                  ? 'text-[#DC2626]'
                                  : a.severity === 'warning'
                                    ? 'text-[#D97706]'
                                    : 'text-[#047857]'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Badge variant={a.severity === 'critical' ? 'danger' : a.severity === 'warning' ? 'warning' : 'primary'}>
                                  {a.severity.toUpperCase()}
                                </Badge>
                                <span className="text-xs font-semibold text-[#172B26] truncate">{a.title}</span>
                              </div>
                              <p className="text-xs text-[#667085] mt-1 line-clamp-2">{a.message}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-[#E4E7EC] bg-[#E7F5EE]/50 px-3 py-2 text-xs text-[#064E3B]">
                        No unread budget or spending alerts right now.
                      </div>
                    )}

                    {/* Forecast & Uncategorized quick stats */}
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="rounded-lg border border-[#E4E7EC] p-3 bg-[#FFFFFF]">
                        <div className="text-[11px] font-medium text-[#667085]">Next Month Forecast</div>
                        {data.forecast?.error ? (
                          <p className="text-xs text-[#667085] mt-1">{data.forecast.error}</p>
                        ) : (
                          <>
                            <div className="text-base font-semibold text-[#172B26] mt-1 tabular-nums">
                              {formatINR(data.forecast.predicted_next_month_spend)}
                            </div>
                            <p className="text-[11px] text-[#667085] mt-0.5">
                              {data.forecast.based_on_months} mo history
                            </p>
                          </>
                        )}
                      </div>

                      <div className="rounded-lg border border-[#E4E7EC] p-3 bg-[#FFFFFF]">
                        <div className="text-[11px] font-medium text-[#667085]">Uncategorized</div>
                        <div className="text-xs text-[#172B26] mt-1 leading-snug line-clamp-3">
                          {data.uncategorized.message}
                        </div>
                        <Link to="/transactions" className="text-[11px] font-medium text-[#047857] hover:underline mt-1 inline-block">
                          Review →
                        </Link>
                      </div>
                    </div>

                    {data.suggestions?.length > 0 && (
                      <div className="rounded-lg bg-[#E7F5EE] border border-[#047857]/15 px-3.5 py-2.5 text-xs text-[#064E3B]">
                        <span className="font-semibold">Tip: </span>
                        {data.suggestions[0]}
                      </div>
                    )}
                  </div>
                </SurfaceCard>
              </div>
            </div>

            {/* Secondary Details Disclosure (Anomalies, MoM Trends, Auto-Detected Recurring) */}
            {(data.anomalies?.length > 0 || data.month_over_month_trend?.length > 0 || data.subscriptions?.length > 0) && (
              <SurfaceCard noPadding>
                <button
                  type="button"
                  aria-expanded={detailsOpen}
                  onClick={() => setDetailsOpen((o) => !o)}
                  className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F9FAFB] transition-colors"
                >
                  <div>
                    <span className="text-sm font-semibold text-[#172B26]">
                      Detailed Statement Analytics
                    </span>
                    <span className="text-xs text-[#667085] ml-2">
                      Anomalies ({data.anomalies?.length || 0}) · MoM Trends ({data.month_over_month_trend?.length || 0}) · Subscriptions ({data.subscriptions?.length || 0})
                    </span>
                  </div>
                  <ChevronDownIcon className={`w-4 h-4 text-[#667085] transition-transform ${detailsOpen ? 'rotate-180' : ''}`} />
                </button>

                {detailsOpen && (
                  <div className="p-5 pt-2 border-t border-[#E4E7EC] grid grid-cols-1 lg:grid-cols-3 gap-5">
                    {/* Anomalies */}
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#667085] mb-2.5">
                        Spending Anomalies
                      </h3>
                      {data.anomalies.length === 0 ? (
                        <p className="text-xs text-[#667085]">No unusual monthly spikes detected.</p>
                      ) : (
                        <ul className="space-y-2">
                          {data.anomalies.map((a, i) => (
                            <li key={i} className="rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-[#172B26]">{a.category} · {a.month}</span>
                              <span className="font-semibold text-[#DC2626] tabular-nums">
                                {formatINR(a.amount)} (+{a.pct_increase}%)
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Month-over-month trend */}
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#667085] mb-2.5">
                        Month-over-Month Trend
                      </h3>
                      {data.month_over_month_trend.length === 0 ? (
                        <p className="text-xs text-[#667085]">Needs at least two months of data.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {data.month_over_month_trend.slice(0, 6).map((t, i) => (
                            <li key={i} className="flex items-center justify-between text-xs py-1 border-b border-[#E4E7EC] last:border-0">
                              <span className="text-[#172B26] font-medium">{t.category}</span>
                              <span className={`font-semibold tabular-nums ${t.pct_change > 0 ? 'text-[#DC2626]' : 'text-[#047857]'}`}>
                                {t.pct_change >= 0 ? '+' : ''}{t.pct_change}% ({formatINRCompact(t.previous_amount)} → {formatINRCompact(t.latest_amount)})
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Detected Subscriptions */}
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#667085] mb-2.5">
                        Recurring Merchants Detected
                      </h3>
                      {data.subscriptions.length === 0 ? (
                        <p className="text-xs text-[#667085]">No repeating patterns detected in this scope.</p>
                      ) : (
                        <ul className="space-y-2">
                          {data.subscriptions.slice(0, 5).map((s, i) => (
                            <li key={i} className="rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <div className="font-medium text-[#172B26] truncate">{s.merchant}</div>
                                <div className="text-[11px] text-[#667085]">{s.category}</div>
                              </div>
                              <div className="text-right tabular-nums shrink-0">
                                <div className="font-semibold text-[#172B26]">{formatINR(s.average_amount)}/mo</div>
                                <div className="text-[11px] text-[#667085]">{formatINR(s.estimated_annual_cost)}/yr</div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </SurfaceCard>
            )}
          </>
        )}
      </div>

      {/* Dedicated Import Statement Drawer */}
      <Drawer
        open={importDrawerOpen}
        onClose={() => setImportDrawerOpen(false)}
        title="Import Bank Statement"
        subtitle="Upload CSV, Excel, or PDF statements with automatic duplicate detection."
      >
        <UploadStatement embedded onImported={handleStatementImported} />
      </Drawer>
    </AppShell>
  )
}
