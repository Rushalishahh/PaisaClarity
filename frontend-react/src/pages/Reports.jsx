import { useEffect, useState } from 'react'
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
import { InfoIcon } from '../components/Icons'
import { useToast } from '../components/ToastContext'
import {
  Badge,
  Button,
  ChartCard,
  FilterBar,
  MetricCard,
  PageHeader,
  ProgressBar,
  SkeletonBlock,
  SurfaceCard,
} from '../components/ds'
import { API_BASE } from '../config'
import { getCategoryMeta } from '../utils/categories'
import { formatINR, formatINRCompact } from '../utils/format'

const PRESETS = [
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'last_30_days', label: 'Last 30 Days' },
  { id: 'last_90_days', label: 'Last 90 Days' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom' },
]

function toLocalISODate(d) {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function getPresetDates(presetId) {
  const today = new Date()
  const year = today.getFullYear()
  const month = today.getMonth()

  if (presetId === 'this_month') {
    return { start: toLocalISODate(new Date(year, month, 1)), end: toLocalISODate(today) }
  }
  if (presetId === 'last_month') {
    return { start: toLocalISODate(new Date(year, month - 1, 1)), end: toLocalISODate(new Date(year, month, 0)) }
  }
  if (presetId === 'last_30_days') {
    const start = new Date(today)
    start.setDate(today.getDate() - 30)
    return { start: toLocalISODate(start), end: toLocalISODate(today) }
  }
  if (presetId === 'last_90_days') {
    const start = new Date(today)
    start.setDate(today.getDate() - 90)
    return { start: toLocalISODate(start), end: toLocalISODate(today) }
  }
  if (presetId === 'this_year') {
    return { start: toLocalISODate(new Date(year, 0, 1)), end: toLocalISODate(today) }
  }
  return { start: toLocalISODate(new Date(year, month, 1)), end: toLocalISODate(today) }
}

export default function Reports() {
  const toast = useToast()
  const [activePreset, setActivePreset] = useState('this_month')
  const defaultDates = getPresetDates('this_month')
  const [startDate, setStartDate] = useState(defaultDates.start)
  const [endDate, setEndDate] = useState(defaultDates.end)

  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [downloadingCsv, setDownloadingCsv] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)

  useEffect(() => {
    let ignore = false
    api(`/reports/summary?start_date=${startDate}&end_date=${endDate}`)
      .then((res) => {
        if (!ignore) {
          setData(res)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ignore) {
          toast.error(err.message || 'Failed to generate financial report')
          setLoading(false)
        }
      })
    return () => {
      ignore = true
    }
  }, [startDate, endDate, toast])

  function handlePresetClick(presetId) {
    setActivePreset(presetId)
    if (presetId !== 'custom') {
      const dates = getPresetDates(presetId)
      setLoading(true)
      setStartDate(dates.start)
      setEndDate(dates.end)
    }
  }

  async function handleDownloadCsv() {
    setDownloadingCsv(true)
    try {
      const token = localStorage.getItem('token')
      const url = `${API_BASE}/reports/export/csv?start_date=${startDate}&end_date=${endDate}`
      const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      if (resp.status === 401) {
        localStorage.removeItem('token')
        window.location.assign('/login')
        return
      }
      if (!resp.ok) throw new Error('CSV export failed')
      const blob = await resp.blob()
      const downloadUrl = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = `paisaclarity_transactions_${startDate}_${endDate}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(downloadUrl)
      toast.success('Transaction CSV exported successfully')
    } catch (err) {
      toast.error(err.message || 'Failed to download CSV')
    } finally {
      setDownloadingCsv(false)
    }
  }

  async function handleDownloadPdf() {
    setDownloadingPdf(true)
    try {
      const token = localStorage.getItem('token')
      const url = `${API_BASE}/reports/export/pdf?start_date=${startDate}&end_date=${endDate}`
      const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      if (resp.status === 401) {
        localStorage.removeItem('token')
        window.location.assign('/login')
        return
      }
      if (!resp.ok) throw new Error('PDF export failed')
      const blob = await resp.blob()
      const downloadUrl = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = `paisaclarity_financial_report_${startDate}_${endDate}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(downloadUrl)
      toast.success('Executive Financial Report PDF downloaded')
    } catch (err) {
      toast.error(err.message || 'Failed to download PDF')
    } finally {
      setDownloadingPdf(false)
    }
  }

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <PageHeader
          title="Financial Reports"
          description="Consolidated, server-verified income, expense, cash flow, budget, and net worth statements."
          actions={
            <>
              <Button variant="secondary" onClick={handleDownloadCsv} disabled={downloadingCsv || loading}>
                <span>{downloadingCsv ? 'Exporting...' : 'Export CSV'}</span>
              </Button>
              <Button onClick={handleDownloadPdf} disabled={downloadingPdf || loading}>
                <span>{downloadingPdf ? 'Generating PDF...' : 'Download PDF Report'}</span>
              </Button>
            </>
          }
        />

        {/* Date Filter Presets */}
        <FilterBar className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-[#667085] mr-1">
              Period Preset:
            </span>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetClick(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  activePreset === p.id
                    ? 'bg-[#047857] text-white'
                    : 'bg-[#F6F8FA] text-[#667085] hover:text-[#172B26] border border-[#E4E7EC]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-[#E4E7EC]">
            <div className="flex items-center gap-2">
              <label htmlFor="report-start" className="text-xs font-medium text-[#667085]">From:</label>
              <input
                id="report-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setLoading(true)
                  setStartDate(e.target.value)
                  setActivePreset('custom')
                }}
                className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-2.5 py-1.5 text-xs text-[#172B26] focus:outline-none focus:border-[#047857]"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="report-end" className="text-xs font-medium text-[#667085]">To:</label>
              <input
                id="report-end"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setLoading(true)
                  setEndDate(e.target.value)
                  setActivePreset('custom')
                }}
                className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-2.5 py-1.5 text-xs text-[#172B26] focus:outline-none focus:border-[#047857]"
              />
            </div>

            {data?.period && (
              <span className="text-xs text-[#667085] ml-auto tabular-nums">
                Selected: <strong className="text-[#172B26]">{data.period.days_count} days</strong> ({data.period.start_date} to {data.period.end_date})
              </span>
            )}
          </div>
        </FilterBar>

        {loading && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-24" />)}
            </div>
            <SkeletonBlock className="h-72" />
          </div>
        )}

        {!loading && data && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Total Income"
                value={formatINR(data.summary.total_income)}
                tone="positive"
                subtext="Verified credits"
              />
              <MetricCard
                label="Total Expenses"
                value={formatINR(data.summary.total_expenses)}
                subtext={`Excludes transfers & overlaps (${data.summary.transaction_count} txns)`}
              />
              <MetricCard
                label="Net Cash Flow"
                value={formatINR(data.summary.net_cash_flow)}
                tone={data.summary.net_cash_flow >= 0 ? 'positive' : 'danger'}
                subtext={`Savings rate: ${data.summary.savings_rate_pct}%`}
              />
              <MetricCard
                label="Liquid Net Worth"
                value={formatINR(data.net_worth.verified_liquid_balance)}
                tone="positive"
                badge={<Badge variant="primary">Verified</Badge>}
                footer={
                  data.net_worth.total_liabilities > 0 ? (
                    <span className="text-[#DC2626] font-medium tabular-nums">
                      Liabilities: −{formatINR(data.net_worth.total_liabilities)}
                    </span>
                  ) : data.net_worth.unreconciled_placeholder_balance > 0 ? (
                    <span className="text-[#B45309] tabular-nums">
                      {formatINR(data.net_worth.unreconciled_placeholder_balance)} unverified excluded
                    </span>
                  ) : (
                    <span className="text-[#667085]">Assets net of card debt</span>
                  )
                }
              />
            </div>

            <div className="rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-4 text-xs text-[#667085] flex items-start gap-3">
              <InfoIcon className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#172B26]">Financial Data Transparency Note</p>
                <p className="mt-0.5 leading-relaxed">
                  All figures above are computed from server-verified transactions. Internal account transfers and duplicate statement entries are excluded to prevent double-counting, and unreconciled placeholder balances remain isolated from verified net worth.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 min-w-0">
                <ChartCard title="Category Spending" subtitle="Distribution of expenses across categories">
                  {data.category_breakdown.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart
                        data={data.category_breakdown.slice(0, 8)}
                        layout="vertical"
                        margin={{ top: 5, right: 24, left: 10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" horizontal={false} />
                        <XAxis type="number" tickFormatter={formatINRCompact} tick={{ fill: '#667085', fontSize: 11 }} axisLine={{ stroke: '#E4E7EC' }} tickLine={false} />
                        <YAxis type="category" dataKey="category" tick={{ fill: '#172B26', fontSize: 11 }} width={92} axisLine={false} tickLine={false} />
                        <Tooltip
                          allowEscapeViewBox={{ x: false, y: false }}
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const item = payload[0].payload
                              return (
                                <div className="bg-[#FFFFFF] border border-[#E4E7EC] p-2.5 rounded-lg text-xs shadow-lg">
                                  <p className="font-semibold text-[#172B26]">{item.category}</p>
                                  <p className="text-[#047857] font-medium tabular-nums">{formatINR(item.amount)} ({item.percentage}%)</p>
                                  <p className="text-[#667085]">{item.count} transactions</p>
                                </div>
                              )
                            }
                            return null
                          }}
                        />
                        <Bar dataKey="amount" radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false}>
                          {data.category_breakdown.slice(0, 8).map((entry, i) => (
                            <Cell key={`cell-${i}`} fill={getCategoryMeta(entry.category, i).chartColor} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[260px] flex items-center justify-center text-sm text-[#667085]">
                      No expense transactions recorded in this period.
                    </div>
                  )}
                </ChartCard>
              </div>

              <div className="lg:col-span-5 min-w-0">
                <SurfaceCard title="Breakdown Table" subtitle="Detailed category allocations" className="h-full">
                  <div className="max-h-[300px] overflow-y-auto divide-y divide-[#E4E7EC] border border-[#E4E7EC] rounded-lg">
                    {data.category_breakdown.length === 0 ? (
                      <p className="text-sm text-[#667085] text-center py-8">No categorized expenses.</p>
                    ) : (
                      data.category_breakdown.map((c, i) => (
                        <div key={c.category} className="px-3.5 py-2.5 flex items-center justify-between text-xs hover:bg-[#F6F8FA]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: getCategoryMeta(c.category, i).chartColor }}
                            />
                            <span className="font-medium text-[#172B26] truncate">{c.category}</span>
                            <span className="text-[#667085]">({c.count})</span>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <span className="font-semibold text-[#172B26] block">{formatINR(c.amount)}</span>
                            <span className="text-[11px] text-[#667085]">{c.percentage}%</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </SurfaceCard>
              </div>
            </div>

            {data.monthly_trends.length > 1 && (
              <ChartCard title="Monthly Cash Flow Trend" subtitle="Income vs Expenses over the selected period">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={data.monthly_trends} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: '#667085', fontSize: 11 }} axisLine={{ stroke: '#E4E7EC' }} tickLine={false} />
                    <YAxis tickFormatter={formatINRCompact} tick={{ fill: '#667085', fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip
                      allowEscapeViewBox={{ x: false, y: false }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const d = payload[0].payload
                          return (
                            <div className="bg-[#FFFFFF] border border-[#E4E7EC] p-2.5 rounded-lg text-xs shadow-lg tabular-nums">
                              <p className="font-semibold text-[#172B26] mb-1">{d.month}</p>
                              <p className="text-[#047857]">Income: {formatINR(d.income)}</p>
                              <p className="text-[#DC2626]">Expenses: {formatINR(d.expense)}</p>
                              <p className="text-[#172B26] font-semibold mt-1">Net: {formatINR(d.net)}</p>
                            </div>
                          )
                        }
                        return null
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, color: '#667085' }} />
                    <Bar dataKey="income" fill="#047857" name="Income" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                    <Bar dataKey="expense" fill="#E11D48" name="Expenses" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <SurfaceCard
                title="Budget Performance"
                action={<span className="text-xs text-[#667085]">{data.budgets.length} budget(s) in range</span>}
              >
                <div className="space-y-3">
                  {data.budgets.length === 0 ? (
                    <p className="text-xs text-[#667085] text-center py-6">No active monthly budgets in this date range.</p>
                  ) : (
                    data.budgets.map((b) => {
                      const utilPct = Number(b.overall_utilization_pct ?? b.total_utilization_pct ?? 0)
                      const isOver = Boolean(b.overall_is_exceeded ?? b.is_over_budget)
                      const spentVal = b.total_spent ?? b.total_actual_spent ?? 0
                      const capVal = b.total_budget_limit ?? b.total_allocated ?? 0
                      return (
                        <div key={b.id ?? `${b.year}-${b.month}`} className="p-3.5 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-[#172B26] tabular-nums">
                              Budget {b.year}-{String(b.month).padStart(2, '0')}
                            </span>
                            <Badge variant={isOver ? 'danger' : 'primary'}>{utilPct}% utilized</Badge>
                          </div>
                          <ProgressBar value={utilPct} tone={isOver ? 'danger' : 'primary'} />
                          <div className="flex justify-between text-xs text-[#667085] tabular-nums">
                            <span>Spent: {formatINR(spentVal)}</span>
                            <span>Limit: {formatINR(capVal)}</span>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </SurfaceCard>

              <SurfaceCard
                title="Savings Goals"
                action={<Badge variant="primary">{data.savings_goals.progress_pct}% overall</Badge>}
              >
                <div className="space-y-3">
                  {data.savings_goals.goals.length === 0 ? (
                    <p className="text-xs text-[#667085] text-center py-6">No active savings goals found.</p>
                  ) : (
                    data.savings_goals.goals.map((g) => {
                      const goalPct = Number(g.completion_pct ?? g.progress_percentage ?? 0)
                      return (
                        <div key={g.id} className="p-3.5 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-[#172B26]">{g.name}</span>
                            <span className="text-xs font-semibold text-[#047857] tabular-nums">{goalPct}%</span>
                          </div>
                          <ProgressBar value={goalPct} tone="primary" />
                          <div className="flex justify-between text-xs text-[#667085] tabular-nums">
                            <span>Saved: {formatINR(g.total_saved)}</span>
                            <span>Target: {formatINR(g.target_amount)}</span>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </SurfaceCard>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <SurfaceCard title="Recurring Commitments" subtitle="Confirmed subscriptions & detected bills">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 bg-[#F6F8FA] rounded-lg border border-[#E4E7EC]">
                    <span className="text-[11px] font-medium text-[#667085] block">Monthly Commitments</span>
                    <span className="text-lg font-semibold text-[#172B26] tabular-nums block mt-1">
                      {formatINR(data.recurring_payments.total_monthly_commitment)}
                    </span>
                  </div>
                  <div className="p-3.5 bg-[#F6F8FA] rounded-lg border border-[#E4E7EC]">
                    <span className="text-[11px] font-medium text-[#667085] block">Status Breakdown</span>
                    <span className="text-xs font-semibold text-[#047857] block mt-1.5">
                      {data.recurring_payments.confirmed_count} Confirmed
                    </span>
                    <span className="text-xs text-[#B45309] block">
                      {data.recurring_payments.detected_count} Pending Review
                    </span>
                  </div>
                </div>
              </SurfaceCard>

              <SurfaceCard title="Investment Portfolio" subtitle="Total invested across markets and policies">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 bg-[#F6F8FA] rounded-lg border border-[#E4E7EC]">
                    <span className="text-[11px] font-medium text-[#667085] block">Total Invested</span>
                    <span className="text-lg font-semibold text-[#172B26] tabular-nums block mt-1">
                      {formatINR(data.investments.total_invested)}
                    </span>
                  </div>
                  <div className="p-3.5 bg-[#F6F8FA] rounded-lg border border-[#E4E7EC]">
                    <span className="text-[11px] font-medium text-[#667085] block">Asset Allocation</span>
                    <span className="text-xs font-semibold text-[#047857] tabular-nums block mt-1.5">
                      Market: {formatINR(data.investments.market_total)}
                    </span>
                    <span className="text-xs text-[#475467] tabular-nums block">
                      Insurance: {formatINR(data.investments.policy_total)}
                    </span>
                  </div>
                </div>
              </SurfaceCard>
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}
