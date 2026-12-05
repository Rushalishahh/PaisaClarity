import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import AppShell from '../components/AppShell'
import { HistoryIcon } from '../components/Icons'
import { useToast } from '../components/ToastContext'
import {
  Button,
  EmptyPanel,
  ErrorPanel,
  MetricCard,
  PageHeader,
  SkeletonBlock,
  SurfaceCard,
} from '../components/ds'
import { formatINR } from '../utils/format'

function formatDate(isoString) {
  return new Date(isoString).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function History() {
  const toast = useToast()

  const [statements, setStatements] = useState([])
  const [selectedStatement, setSelectedStatement] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchStatements() {
      try {
        const result = await api('/statements')
        setStatements(result)
      } catch (err) {
        setError(err.message)
        toast.error(err.message)
      } finally {
        setLoading(false)
      }
    }
    fetchStatements()
  }, [toast])

  async function handleSelectStatement(id) {
    setError('')
    try {
      const result = await api(`/statements/${id}`)
      setSelectedStatement(result)
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
  }

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <PageHeader
          title="Import History"
          description="Revisit past statement uploads and inspect their standalone analysis breakdown."
          actions={
            <Link to="/dashboard">
              <Button variant="secondary">Go to Dashboard</Button>
            </Link>
          }
        />

        {error && <ErrorPanel message={error} />}

        {loading && (
          <div className="space-y-4">
            <SkeletonBlock className="h-44" />
            <SkeletonBlock className="h-32" />
          </div>
        )}

        {!loading && statements.length === 0 && (
          <SurfaceCard>
            <EmptyPanel
              icon={<HistoryIcon className="w-5 h-5" />}
              title="No uploads yet"
              description="Every statement you analyze is indexed here so you can revisit its breakdown anytime."
              action={
                <Link to="/dashboard">
                  <Button>Upload your first statement</Button>
                </Link>
              }
            />
          </SurfaceCard>
        )}

        {!loading && statements.length > 0 && (
          <SurfaceCard title={`Past Uploads (${statements.length})`} noPadding>
            <ul className="divide-y divide-[#E4E7EC]">
              {statements.map((s) => {
                const isSelected = selectedStatement?.id === s.id
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectStatement(s.id)}
                      className={`w-full flex flex-wrap justify-between items-center gap-x-4 gap-y-1 px-5 py-3.5 text-left transition-colors ${
                        isSelected ? 'bg-[#E7F5EE] text-[#064E3B]' : 'hover:bg-[#F6F8FA] text-[#172B26]'
                      }`}
                    >
                      <span className="font-medium text-sm break-all">{s.filename}</span>
                      <span className="text-xs text-[#667085] tabular-nums">{formatDate(s.uploaded_at)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </SurfaceCard>
        )}

        {selectedStatement && (
          <SurfaceCard title={`Details: ${selectedStatement.filename}`} subtitle="Per-statement isolated breakdown">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <MetricCard
                label="Income"
                value={formatINR(selectedStatement.result.savings_summary.total_income)}
                tone="positive"
              />
              <MetricCard
                label="Spend"
                value={formatINR(selectedStatement.result.savings_summary.total_spend)}
              />
              <MetricCard
                label="Saved"
                value={formatINR(selectedStatement.result.savings_summary.total_saved)}
                tone={selectedStatement.result.savings_summary.total_saved >= 0 ? 'positive' : 'danger'}
              />
              <MetricCard
                label="Savings Rate"
                value={`${selectedStatement.result.savings_summary.savings_rate_pct}%`}
              />
            </div>

            <h3 className="text-sm font-semibold text-[#172B26] mb-3">Category Breakdown</h3>
            <ul className="divide-y divide-[#E4E7EC] border border-[#E4E7EC] rounded-lg">
              {Object.entries(selectedStatement.result.category_totals).map(([category, amount]) => (
                <li key={category} className="flex justify-between px-4 py-2.5 text-sm">
                  <span className="text-[#475467]">{category}</span>
                  <span className="text-[#172B26] font-semibold tabular-nums">{formatINR(amount)}</span>
                </li>
              ))}
            </ul>
          </SurfaceCard>
        )}
      </div>
    </AppShell>
  )
}
