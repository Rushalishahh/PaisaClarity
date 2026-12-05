import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api'
import AppShell from '../components/AppShell'
import {
  AlertIcon,
  ChevronRightIcon,
  InfoIcon,
  InvestmentsIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../components/Icons'
import { useToast } from '../components/ToastContext'
import {
  Badge,
  Button,
  ChartCard,
  ConfirmDialog,
  EmptyPanel,
  ErrorPanel,
  FieldGroup,
  Input,
  MetricCard,
  Modal,
  PageHeader,
  Select,
  SkeletonBlock,
  SurfaceCard,
} from '../components/ds'
import { formatINR, formatINRCompact } from '../utils/format'

const REALITY_CHECK_DISCLAIMER =
  "This is an informational calculation based on the data you've entered — not financial advice, and not a recommendation to keep, switch, or surrender anything. It uses approximations (a reconstructed premium schedule and, for policies still running, an estimated current value) and is not a substitute for your policy's official benefit illustration."

function formatXIRR(pct) {
  return pct === null || pct === undefined ? '—' : `${pct.toFixed(2)}%`
}

function RealityCheckSection({ investment }) {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function toggle() {
    const nextOpen = !open
    setOpen(nextOpen)

    if (nextOpen && !data && !loading) {
      setLoading(true)
      setError('')
      try {
        setData(await api(`/investments/${investment.id}/reality-check`))
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
  }

  return (
    <div className="mt-3 w-full">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-[#047857] text-xs font-semibold hover:underline"
      >
        <ChevronRightIcon className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-90' : ''}`} />
        <span>Reality Check</span>
      </button>

      {open && (
        <div className="mt-3 bg-[#F6F8FA] border border-[#E4E7EC] rounded-xl p-4 space-y-3">
          {loading && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SkeletonBlock className="h-20" />
                <SkeletonBlock className="h-20" />
              </div>
              <SkeletonBlock className="h-12" />
            </div>
          )}

          {!loading && error && <ErrorPanel message={error} />}

          {!loading && !error && data && (
            <>
              {data.policy_xirr_pct === null && data.benchmark_xirr_pct === null && data.message ? (
                <p className="flex items-start gap-2 text-[#475467] text-xs">
                  <InfoIcon className="w-4 h-4 mt-0.5 shrink-0 text-[#047857]" />
                  <span>{data.message}</span>
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-4 py-3">
                      <p className="text-[#667085] text-xs mb-1">This policy&apos;s annualized return (XIRR)</p>
                      <p className="text-xl font-semibold text-[#172B26] tabular-nums">{formatXIRR(data.policy_xirr_pct)}</p>
                      <p className="text-[#667085] text-[11px] mt-1 tabular-nums">
                        {data.num_premiums_counted} premium{data.num_premiums_counted === 1 ? '' : 's'} ·{' '}
                        {formatINR(data.total_premiums_paid)} paid
                      </p>
                    </div>
                    <div className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-4 py-3">
                      <p className="text-[#667085] text-xs mb-1">
                        Same premiums in <span className="text-[#172B26] font-medium">{data.benchmark_fund_name}</span>
                      </p>
                      <p className="text-xl font-semibold text-[#047857] tabular-nums">{formatXIRR(data.benchmark_xirr_pct)}</p>
                      <p className="text-[#667085] text-[11px] mt-1">Annualized return (XIRR) on the same dates &amp; amounts</p>
                    </div>
                  </div>

                  {data.is_estimated_current_value && (
                    <div className="flex items-start gap-2 text-[#667085] text-xs">
                      <Badge variant="primary" className="shrink-0">
                        <InfoIcon className="w-3 h-3" />
                        <span>Estimated</span>
                      </Badge>
                      <span>
                        The policy hasn&apos;t matured, so current value is estimated from premiums paid — actual surrender value is set by your insurer.
                      </span>
                    </div>
                  )}

                  {((data.policy_xirr_pct !== null && data.benchmark_xirr_pct === null) ||
                    (data.policy_xirr_pct === null && data.benchmark_xirr_pct !== null)) &&
                    data.message && <p className="text-[#667085] text-xs">{data.message}</p>}
                </>
              )}

              <p className="text-[#667085] text-[11px] leading-relaxed pt-3 border-t border-[#E4E7EC]">
                {REALITY_CHECK_DISCLAIMER}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function AffordabilityCard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api('/investments/affordability')
      .then((res) => { if (!cancelled) setData(res) })
      .catch((err) => { if (!cancelled) setError(err.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  if (loading) return <SkeletonBlock className="h-64" />
  if (error) return <ErrorPanel message={error} />

  if (!data.has_statement) {
    return (
      <SurfaceCard title="Premium Affordability — Next 12 Months">
        <p className="text-[#667085] text-sm leading-relaxed">{data.message}</p>
        <Link to="/dashboard" className="inline-block mt-4">
          <Button size="sm">Go to Dashboard</Button>
        </Link>
      </SurfaceCard>
    )
  }

  const hasAnyPremiums = data.months.some((m) => m.premiums_due > 0)
  const thresholdAmount =
    data.average_monthly_savings !== null ? (data.average_monthly_savings * data.threshold_pct) / 100 : null

  return (
    <ChartCard
      title="Premium Affordability — Next 12 Months"
      subtitle={
        <>
          Premiums due each month vs average monthly savings of{' '}
          <strong className="text-[#172B26] tabular-nums">{formatINR(data.average_monthly_savings)}</strong> across your recorded statements (tight threshold {data.threshold_pct}%).
        </>
      }
    >
      {!hasAnyPremiums ? (
        <p className="text-[#667085] text-sm">
          No upcoming premiums found on your policies — nothing to stress-test yet.
        </p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={data.months} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
              <XAxis
                dataKey="month_label"
                tick={{ fill: '#667085', fontSize: 10 }}
                axisLine={{ stroke: '#E4E7EC' }}
                tickLine={false}
                interval={0}
                angle={-30}
                textAnchor="end"
                height={48}
              />
              <YAxis tick={{ fill: '#667085', fontSize: 11 }} axisLine={false} tickLine={false} width={48} tickFormatter={formatINRCompact} />
              <Tooltip
                allowEscapeViewBox={{ x: false, y: false }}
                contentStyle={{ background: '#FFFFFF', border: '1px solid #E4E7EC', borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: '#172B26', fontWeight: 600 }}
                formatter={(value) => [formatINR(value), 'Premiums due']}
              />
              {thresholdAmount !== null && thresholdAmount > 0 && (
                <ReferenceLine
                  y={thresholdAmount}
                  stroke="#047857"
                  strokeDasharray="4 4"
                  label={{ value: `${data.threshold_pct}% of savings`, fill: '#064E3B', fontSize: 10, position: 'insideTopRight' }}
                />
              )}
              <Bar dataKey="premiums_due" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false}>
                {data.months.map((m, i) => (
                  <Cell key={i} fill={m.is_tight ? '#DC2626' : '#047857'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          {data.tight_months_count > 0 && (
            <p className="text-[#667085] text-xs mt-3">
              <span className="text-[#DC2626] font-semibold">
                {data.tight_months_count} tight month{data.tight_months_count === 1 ? '' : 's'}
              </span>{' '}
              ahead — plan for those premiums in advance.
            </p>
          )}
          {data.policies_counted === 0 && (
            <p className="text-[#667085] text-xs mt-2">
              No policies had a complete premium schedule (amount + next due date), so nothing was counted.
            </p>
          )}
        </>
      )}
    </ChartCard>
  )
}

const emptyForm = {
  name: '',
  category: 'market',
  invested_amount: '',
  investment_type: 'mutual_fund',
  scheme_code: '',
  units: '',
  purchase_date: '',
  start_date: '',
  premium_amount: '',
  premium_frequency: 'yearly',
  next_due_date: '',
  maturity_date: '',
  maturity_value: '',
}

export default function Investments() {
  const toast = useToast()

  const [investments, setInvestments] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formData, setFormData] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  function refresh() {
    setRefreshKey((k) => k + 1)
  }

  useEffect(() => {
    let cancelled = false
    async function fetchAll() {
      try {
        const [investmentsData, summaryData] = await Promise.all([
          api('/investments'),
          api('/investments/summary'),
        ])
        if (cancelled) return
        setInvestments(investmentsData)
        setSummary(summaryData)
      } catch (err) {
        if (!cancelled) setError(err.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchAll()
    return () => { cancelled = true }
  }, [refreshKey])

  function handleFieldChange(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  function startAdd() {
    setFormData(emptyForm)
    setEditingId(null)
    setShowForm(true)
  }

  function startEdit(investment) {
    setFormData({
      name: investment.name || '',
      category: investment.category,
      invested_amount: investment.invested_amount ?? '',
      investment_type: investment.investment_type || 'mutual_fund',
      scheme_code: investment.scheme_code || '',
      units: investment.units ?? '',
      purchase_date: investment.purchase_date || '',
      start_date: investment.start_date || '',
      premium_amount: investment.premium_amount ?? '',
      premium_frequency: investment.premium_frequency || 'yearly',
      next_due_date: investment.next_due_date || '',
      maturity_date: investment.maturity_date || '',
      maturity_value: investment.maturity_value ?? '',
    })
    setEditingId(investment.id)
    setShowForm(true)
  }

  function buildPayload() {
    const isMarket = formData.category === 'market'
    return {
      name: formData.name,
      category: formData.category,
      invested_amount: Number(formData.invested_amount),
      investment_type: isMarket ? formData.investment_type : null,
      scheme_code: isMarket ? formData.scheme_code || null : null,
      units: isMarket && formData.units !== '' ? Number(formData.units) : null,
      purchase_date: isMarket && formData.purchase_date ? formData.purchase_date : null,
      start_date: !isMarket && formData.start_date ? formData.start_date : null,
      premium_amount: !isMarket && formData.premium_amount !== '' ? Number(formData.premium_amount) : null,
      premium_frequency: !isMarket ? formData.premium_frequency : null,
      next_due_date: !isMarket && formData.next_due_date ? formData.next_due_date : null,
      maturity_date: !isMarket && formData.maturity_date ? formData.maturity_date : null,
      maturity_value: !isMarket && formData.maturity_value !== '' ? Number(formData.maturity_value) : null,
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const isEditing = editingId !== null
      await api(isEditing ? `/investments/${editingId}` : '/investments', {
        method: isEditing ? 'PUT' : 'POST',
        body: buildPayload(),
      })
      setShowForm(false)
      toast.success(isEditing ? 'Investment updated' : 'Investment added')
      refresh()
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    setDeleting(true)
    try {
      await api(`/investments/${id}`, { method: 'DELETE' })
      toast.success('Investment deleted')
      setPendingDelete(null)
      refresh()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <PageHeader
          title="Investments"
          description="Track market holdings, live mutual fund NAVs, and policy XIRR reality checks in one portfolio."
          actions={
            <Button onClick={startAdd}>
              <PlusIcon className="w-4 h-4" />
              <span>Add Investment</span>
            </Button>
          }
        />

        {error && <ErrorPanel message={error} />}

        {loading && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-24" />)}
            </div>
            <SkeletonBlock className="h-64" />
          </div>
        )}

        {!loading && summary && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard label="Net Worth" value={formatINR(summary.net_worth)} icon={<InvestmentsIcon className="w-4 h-4 text-[#047857]" />} />
              <MetricCard label="Total Invested" value={formatINR(summary.total_invested)} />
              <MetricCard
                label="Gain / Loss"
                value={formatINR(summary.total_gain_loss)}
                tone={summary.total_gain_loss >= 0 ? 'positive' : 'danger'}
              />
              <MetricCard
                label="Market / Policy"
                value={`${formatINR(summary.breakdown_by_category.market)} / ${formatINR(summary.breakdown_by_category.policy)}`}
                subtext="Split by asset type"
              />
            </div>

            {summary.upcoming_dues.length > 0 && (
              <div className="rounded-xl border border-[#DC2626]/25 bg-[#FEF2F2] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#172B26]">
                  <AlertIcon className="w-4 h-4 text-[#DC2626]" />
                  <span>Upcoming Payments Due</span>
                </div>
                <div className="space-y-2">
                  {summary.upcoming_dues.map((d) => (
                    <div
                      key={d.id}
                      className="flex flex-wrap justify-between items-center gap-2 bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-3.5 py-2 text-xs"
                    >
                      <span className="font-medium text-[#172B26]">{d.name}</span>
                      <span className={`tabular-nums font-semibold ${d.is_overdue ? 'text-[#DC2626]' : 'text-[#172B26]'}`}>
                        {d.is_overdue ? `Overdue by ${Math.abs(d.days_until_due)} day(s)` : `Due in ${d.days_until_due} day(s)`} · {formatINR(d.premium_amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {!loading && <AffordabilityCard />}

        {!loading && investments.length === 0 && (
          <SurfaceCard>
            <EmptyPanel
              icon={<InvestmentsIcon className="w-5 h-5" />}
              title="No investments yet"
              description="Add mutual funds, equities, and insurance policies to monitor valuation, live NAVs, and XIRR benchmarks."
              action={<Button onClick={startAdd}>+ Add your first investment</Button>}
            />
          </SurfaceCard>
        )}

        {!loading && investments.length > 0 && (
          <SurfaceCard title="Your Investments" noPadding>
            <ul className="divide-y divide-[#E4E7EC]">
              {investments.map((inv) => (
                <li key={inv.id} className="p-5 hover:bg-[#F9FAFB] transition-colors">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-[#172B26] font-semibold text-base">{inv.name}</p>
                        <Badge variant="neutral">
                          {inv.category === 'market' ? inv.investment_type.replace('_', ' ') : 'Policy'}
                        </Badge>
                      </div>
                      {inv.category === 'policy' && inv.next_due_date && (
                        <p className={`text-xs mt-1 tabular-nums ${inv.is_overdue ? 'text-[#DC2626] font-medium' : 'text-[#667085]'}`}>
                          {inv.is_overdue
                            ? `Overdue by ${Math.abs(inv.days_until_due)} day(s)`
                            : `Due in ${inv.days_until_due} day(s)`} · Next due {inv.next_due_date}
                        </p>
                      )}
                    </div>

                    <div className="sm:text-right tabular-nums">
                      {inv.category === 'market' ? (
                        <>
                          <p className="text-[#172B26] font-semibold text-base">
                            {inv.current_value !== null ? formatINR(inv.current_value) : formatINR(inv.invested_amount)}
                          </p>
                          {inv.gain_loss !== null ? (
                            <p className={`text-xs font-medium ${inv.gain_loss >= 0 ? 'text-[#047857]' : 'text-[#DC2626]'}`}>
                              {inv.gain_loss >= 0 ? '+' : ''}{formatINR(inv.gain_loss)} ({inv.gain_loss_pct}%)
                            </p>
                          ) : (
                            <p className="text-xs text-[#667085]">— (—%)</p>
                          )}
                        </>
                      ) : (
                        <p className="text-[#172B26] font-semibold text-base">{formatINR(inv.invested_amount)} invested</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    <Button variant="ghost" size="sm" onClick={() => startEdit(inv)}>
                      <PencilIcon className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </Button>
                    <Button variant="danger-outline" size="sm" onClick={() => setPendingDelete(inv)}>
                      <TrashIcon className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </Button>
                  </div>

                  {inv.category === 'policy' && <RealityCheckSection investment={inv} />}
                </li>
              ))}
            </ul>
          </SurfaceCard>
        )}
      </div>

      {/* Add / Edit Investment Modal */}
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title={editingId ? 'Edit Investment' : 'Add Investment'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <FieldGroup label="Category" htmlFor="inv-cat">
              <Select
                id="inv-cat"
                value={formData.category}
                onChange={(e) => handleFieldChange('category', e.target.value)}
                disabled={editingId !== null}
              >
                <option value="market">Market Investment (stock / mutual fund)</option>
                <option value="policy">Policy (insurance / recurring SIP)</option>
              </Select>
            </FieldGroup>
            <FieldGroup label="Name" htmlFor="inv-name" required>
              <Input
                id="inv-name"
                type="text"
                value={formData.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                required
                placeholder={formData.category === 'market' ? 'HDFC Top 100 Fund' : 'LIC Jeevan Anand'}
              />
            </FieldGroup>
            <FieldGroup label="Invested Amount (₹)" htmlFor="inv-amt" required>
              <Input
                id="inv-amt"
                type="number"
                value={formData.invested_amount}
                onChange={(e) => handleFieldChange('invested_amount', e.target.value)}
                required
              />
            </FieldGroup>

            {formData.category === 'market' && (
              <>
                <FieldGroup label="Investment Type" htmlFor="inv-type">
                  <Select
                    id="inv-type"
                    value={formData.investment_type}
                    onChange={(e) => handleFieldChange('investment_type', e.target.value)}
                  >
                    <option value="mutual_fund">Mutual Fund</option>
                    <option value="stock">Stock</option>
                  </Select>
                </FieldGroup>
                {formData.investment_type === 'mutual_fund' && (
                  <FieldGroup label="AMFI Scheme Code" htmlFor="inv-code" hint="Needed for live NAV (mfapi.in)">
                    <Input
                      id="inv-code"
                      type="text"
                      value={formData.scheme_code}
                      onChange={(e) => handleFieldChange('scheme_code', e.target.value)}
                      placeholder="125497"
                    />
                  </FieldGroup>
                )}
                <FieldGroup label="Units" htmlFor="inv-units">
                  <Input id="inv-units" type="number" value={formData.units} onChange={(e) => handleFieldChange('units', e.target.value)} />
                </FieldGroup>
                <FieldGroup label="Purchase Date" htmlFor="inv-pdate">
                  <Input
                    id="inv-pdate"
                    type="date"
                    value={formData.purchase_date}
                    onChange={(e) => handleFieldChange('purchase_date', e.target.value)}
                  />
                </FieldGroup>
              </>
            )}

            {formData.category === 'policy' && (
              <>
                <FieldGroup label="Start Date" htmlFor="inv-sdate" hint="Reconstructs premium schedule for Reality Check">
                  <Input
                    id="inv-sdate"
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => handleFieldChange('start_date', e.target.value)}
                    required={editingId === null}
                  />
                </FieldGroup>
                <FieldGroup label="Premium Amount (₹)" htmlFor="inv-prem">
                  <Input
                    id="inv-prem"
                    type="number"
                    value={formData.premium_amount}
                    onChange={(e) => handleFieldChange('premium_amount', e.target.value)}
                  />
                </FieldGroup>
                <FieldGroup label="Premium Frequency" htmlFor="inv-freq">
                  <Select
                    id="inv-freq"
                    value={formData.premium_frequency}
                    onChange={(e) => handleFieldChange('premium_frequency', e.target.value)}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </Select>
                </FieldGroup>
                <FieldGroup label="Next Due Date" htmlFor="inv-ndate">
                  <Input
                    id="inv-ndate"
                    type="date"
                    value={formData.next_due_date}
                    onChange={(e) => handleFieldChange('next_due_date', e.target.value)}
                  />
                </FieldGroup>
                <FieldGroup label="Maturity Date" htmlFor="inv-mdate">
                  <Input
                    id="inv-mdate"
                    type="date"
                    value={formData.maturity_date}
                    onChange={(e) => handleFieldChange('maturity_date', e.target.value)}
                  />
                </FieldGroup>
                <FieldGroup label="Maturity Value (₹)" htmlFor="inv-mval">
                  <Input
                    id="inv-mval"
                    type="number"
                    value={formData.maturity_value}
                    onChange={(e) => handleFieldChange('maturity_value', e.target.value)}
                  />
                </FieldGroup>
              </>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E7EC]">
            <Button variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Investment'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete investment?"
        message={
          pendingDelete
            ? `"${pendingDelete.name}" will be permanently removed from your portfolio. This cannot be undone.`
            : ''
        }
        confirmLabel={deleting ? 'Deleting...' : 'Delete'}
        danger
        onConfirm={() => handleDelete(pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
      />
    </AppShell>
  )
}
