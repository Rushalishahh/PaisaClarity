import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../api'
import AppShell from '../components/AppShell'
import { GoalsIcon, PencilIcon, PlusIcon, TrashIcon } from '../components/Icons'
import { useToast } from '../components/ToastContext'
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyPanel,
  ErrorPanel,
  FieldGroup,
  IconButton,
  Input,
  MetricCard,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  SkeletonBlock,
  SurfaceCard,
} from '../components/ds'
import { formatINR } from '../utils/format'

const GOAL_CATEGORIES = [
  'Emergency Fund', 'Travel', 'Vehicle', 'Gadget', 'Real Estate',
  'Wedding', 'Education', 'Retirement', 'Investment', 'Other',
]

export default function SavingsGoals() {
  const toast = useToast()
  const [goals, setGoals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [includeArchived, setIncludeArchived] = useState(false)

  const [goalModalOpen, setGoalModalOpen] = useState(false)
  const [editingGoal, setEditingGoal] = useState(null)
  const [contribModalOpen, setContribModalOpen] = useState(false)
  const [activeGoalForContrib, setActiveGoalForContrib] = useState(null)
  const [historyModalOpen, setHistoryModalOpen] = useState(false)
  const [activeGoalForHistory, setActiveGoalForHistory] = useState(null)
  const [deleteGoalTarget, setDeleteGoalTarget] = useState(null)

  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState(null)

  const [name, setName] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [category, setCategory] = useState('Emergency Fund')
  const [notes, setNotes] = useState('')

  const [contribAmount, setContribAmount] = useState('')
  const [contribDate, setContribDate] = useState(new Date().toISOString().split('T')[0])
  const [contribType, setContribType] = useState('deposit')
  const [contribNotes, setContribNotes] = useState('')

  const fetchGoals = useCallback(async () => {
    try {
      setError(null)
      const data = await api(`/goals?include_archived=${includeArchived}`)
      setGoals(data || [])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load savings goals')
    } finally {
      setLoading(false)
    }
  }, [includeArchived])

  useEffect(() => {
    let ignore = false
    api(`/goals?include_archived=${includeArchived}`)
      .then((data) => {
        if (!ignore) {
          setError(null)
          setGoals(data || [])
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof ApiError ? err.message : 'Failed to load savings goals')
          setLoading(false)
        }
      })
    return () => {
      ignore = true
    }
  }, [includeArchived])

  const activeGoals = goals.filter((g) => !g.is_archived)
  const totalSaved = activeGoals.reduce((sum, g) => sum + Number(g.total_saved || 0), 0)
  const totalTarget = activeGoals.reduce((sum, g) => sum + Number(g.target_amount || 0), 0)
  const overallProgress = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0

  function handleOpenCreateGoal() {
    setEditingGoal(null)
    setName('')
    setTargetAmount('')
    setTargetDate('')
    setCategory('Emergency Fund')
    setNotes('')
    setActionError(null)
    setGoalModalOpen(true)
  }

  function handleOpenEditGoal(g) {
    setEditingGoal(g)
    setName(g.name)
    setTargetAmount(String(g.target_amount))
    setTargetDate(g.target_date || '')
    setCategory(g.category || 'Other')
    setNotes(g.notes || '')
    setActionError(null)
    setGoalModalOpen(true)
  }

  async function handleSaveGoal(e) {
    e.preventDefault()
    try {
      setActionLoading(true)
      setActionError(null)

      const payload = {
        name: name.trim(),
        target_amount: Number(targetAmount),
        target_date: targetDate || null,
        category: category || null,
        notes: notes.trim() || null,
      }

      if (editingGoal) {
        await api(`/goals/${editingGoal.id}`, { method: 'PUT', body: payload })
        toast.success('Savings goal updated')
      } else {
        await api('/goals', { method: 'POST', body: payload })
        toast.success('Savings goal created')
      }

      setGoalModalOpen(false)
      fetchGoals()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to save goal')
    } finally {
      setActionLoading(false)
    }
  }

  function handleOpenContrib(g) {
    setActiveGoalForContrib(g)
    setContribAmount('')
    setContribDate(new Date().toISOString().split('T')[0])
    setContribType('deposit')
    setContribNotes('')
    setActionError(null)
    setContribModalOpen(true)
  }

  async function handleSaveContrib(e) {
    e.preventDefault()
    if (!activeGoalForContrib) return
    try {
      setActionLoading(true)
      setActionError(null)

      const amt = Number(contribAmount)
      if (contribType === 'withdrawal' && amt > Number(activeGoalForContrib.total_saved)) {
        setActionError(`Withdrawal (₹${amt}) cannot exceed current saved balance of ₹${activeGoalForContrib.total_saved}`)
        setActionLoading(false)
        return
      }

      await api(`/goals/${activeGoalForContrib.id}/contributions`, {
        method: 'POST',
        body: {
          amount: amt,
          contribution_date: contribDate,
          contribution_type: contribType,
          notes: contribNotes.trim() || null,
        },
      })

      toast.success(contribType === 'withdrawal' ? 'Withdrawal recorded' : 'Contribution added')
      setContribModalOpen(false)
      fetchGoals()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to record contribution')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleOpenHistory(g) {
    try {
      const full = await api(`/goals/${g.id}`)
      setActiveGoalForHistory(full)
      setHistoryModalOpen(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load contribution history')
    }
  }

  async function handleDeleteContrib(contribId) {
    if (!activeGoalForHistory) return
    try {
      await api(`/goals/${activeGoalForHistory.id}/contributions/${contribId}`, { method: 'DELETE' })
      const updated = await api(`/goals/${activeGoalForHistory.id}`)
      setActiveGoalForHistory(updated)
      toast.success('Contribution entry deleted')
      fetchGoals()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to delete contribution')
    }
  }

  async function handleToggleArchive(g) {
    try {
      const endpoint = g.is_archived ? `/goals/${g.id}/unarchive` : `/goals/${g.id}/archive`
      await api(endpoint, { method: 'POST' })
      toast.success(g.is_archived ? 'Goal restored' : 'Goal archived')
      fetchGoals()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to change archive status')
    }
  }

  async function handleDeleteGoal() {
    if (!deleteGoalTarget) return
    try {
      setActionLoading(true)
      await api(`/goals/${deleteGoalTarget.id}`, { method: 'DELETE' })
      toast.success('Savings goal deleted')
      setDeleteGoalTarget(null)
      fetchGoals()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete goal')
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <PageHeader
          title="Savings Goals"
          description="Set dedicated targets, log deposits and withdrawals, and stay on pace."
          actions={
            <>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#667085] bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-3 py-2 cursor-pointer hover:text-[#172B26]">
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(e) => setIncludeArchived(e.target.checked)}
                  className="rounded border-[#E4E7EC] text-[#047857] focus:ring-[#047857]"
                />
                <span>Show Archived</span>
              </label>
              <Button onClick={handleOpenCreateGoal}>
                <PlusIcon className="w-4 h-4" />
                <span>New Goal</span>
              </Button>
            </>
          }
        />

        {error && <ErrorPanel message={error} />}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Active Goals"
            value={activeGoals.length}
            subtext={`${goals.filter((g) => g.is_completed && !g.is_archived).length} reached 100%`}
            icon={<GoalsIcon className="w-4 h-4 text-[#047857]" />}
          />
          <MetricCard
            label="Total Saved"
            value={formatINR(totalSaved)}
            tone="positive"
            subtext="Net accumulated balance"
          />
          <MetricCard
            label="Total Target"
            value={formatINR(totalTarget)}
            subtext="Combined target across active goals"
          />
          <MetricCard
            label="Overall Progress"
            value={`${overallProgress}%`}
            footer={<ProgressBar value={overallProgress} tone="primary" />}
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            <SkeletonBlock className="h-56" />
            <SkeletonBlock className="h-56" />
            <SkeletonBlock className="h-56" />
          </div>
        ) : goals.length === 0 ? (
          <SurfaceCard>
            <EmptyPanel
              icon={<GoalsIcon className="w-5 h-5" />}
              title="No Savings Goals Set Yet"
              description="Create a savings goal for an emergency fund, travel milestone, or major purchase to track your deposits."
              action={<Button onClick={handleOpenCreateGoal}>Create Your First Goal</Button>}
            />
          </SurfaceCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {goals.map((g) => {
              const isDone = g.is_completed || g.completion_pct >= 100
              return (
                <SurfaceCard
                  key={g.id}
                  className={`flex flex-col justify-between ${g.is_archived ? 'opacity-65' : ''}`}
                  bodyClassName="flex flex-col justify-between h-full"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-[#172B26] text-base truncate">{g.name}</h3>
                          {g.is_archived && <Badge variant="neutral">Archived</Badge>}
                        </div>
                        {g.category && (
                          <div className="mt-1">
                            <Badge variant="primary">{g.category}</Badge>
                          </div>
                        )}
                      </div>
                      {isDone && <Badge variant="success">✓ Achieved</Badge>}
                    </div>

                    {g.notes && <p className="text-xs text-[#667085] mt-2 line-clamp-2">{g.notes}</p>}

                    <div className="mt-4 space-y-2">
                      <div className="flex justify-between items-baseline">
                        <span className="text-[#667085] text-xs">Saved</span>
                        <span className="font-semibold text-[#047857] text-lg tabular-nums">{formatINR(g.total_saved)}</span>
                      </div>
                      <ProgressBar value={g.completion_pct} tone="primary" />
                      <div className="flex justify-between text-xs text-[#667085] tabular-nums">
                        <span>Target: {formatINR(g.target_amount)}</span>
                        <span className="font-semibold text-[#172B26]">{g.completion_pct}%</span>
                      </div>
                    </div>

                    {g.monthly_savings_needed && !isDone && !g.is_archived && (
                      <div className="mt-3 px-3 py-2 bg-[#F6F8FA] rounded-lg border border-[#E4E7EC] text-xs flex items-center justify-between">
                        <span className="text-[#667085]">Estimated pace:</span>
                        <span className="font-semibold text-[#064E3B] tabular-nums">{formatINR(g.monthly_savings_needed)} / mo</span>
                      </div>
                    )}

                    {g.target_date && (
                      <div className="mt-2 text-[11px] text-[#667085] tabular-nums">
                        Deadline: <span className="font-medium text-[#172B26]">{g.target_date}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#E4E7EC] flex flex-wrap items-center justify-between gap-2">
                    <Button variant="soft" size="sm" onClick={() => handleOpenContrib(g)}>
                      + Contribute
                    </Button>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => handleOpenHistory(g)}>
                        History
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleToggleArchive(g)}>
                        {g.is_archived ? 'Unarchive' : 'Archive'}
                      </Button>
                      <IconButton label={`Edit ${g.name}`} onClick={() => handleOpenEditGoal(g)}>
                        <PencilIcon className="w-3.5 h-3.5" />
                      </IconButton>
                      <IconButton
                        label={`Delete ${g.name}`}
                        variant="danger-outline"
                        className="border-0"
                        onClick={() => setDeleteGoalTarget(g)}
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </IconButton>
                    </div>
                  </div>
                </SurfaceCard>
              )
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          {actionError && <ErrorPanel message={actionError} />}
          <FieldGroup label="Goal Name" htmlFor="goal-name" required>
            <Input
              id="goal-name"
              type="text"
              required
              placeholder="e.g. Emergency Fund, Japan Trip"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Target Amount (₹)" htmlFor="goal-target" required>
              <Input
                id="goal-target"
                type="number"
                step="0.01"
                min="1"
                required
                placeholder="e.g. 100000"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
              />
            </FieldGroup>
            <FieldGroup label="Target Date" htmlFor="goal-date">
              <Input
                id="goal-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </FieldGroup>
          </div>
          <FieldGroup label="Category" htmlFor="goal-cat">
            <Select id="goal-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
              {GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </FieldGroup>
          <FieldGroup label="Notes" htmlFor="goal-notes">
            <textarea
              id="goal-notes"
              rows={2}
              placeholder="Optional notes or details"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-3 py-2 text-sm text-[#172B26] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#047857]"
            />
          </FieldGroup>
          <div className="pt-3 flex justify-end gap-2.5 border-t border-[#E4E7EC]">
            <Button variant="secondary" onClick={() => setGoalModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={actionLoading}>
              {actionLoading ? 'Saving...' : 'Save Goal'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Contribution Modal */}
      <Modal
        open={Boolean(contribModalOpen && activeGoalForContrib)}
        onClose={() => setContribModalOpen(false)}
        title="Record Contribution"
        subtitle={activeGoalForContrib ? activeGoalForContrib.name : ''}
        maxWidth="max-w-sm"
      >
        {activeGoalForContrib && (
          <form onSubmit={handleSaveContrib} className="space-y-4">
            {actionError && <ErrorPanel message={actionError} />}

            <div className="flex rounded-lg bg-[#F6F8FA] p-1 border border-[#E4E7EC] text-xs font-medium">
              <button
                type="button"
                onClick={() => setContribType('deposit')}
                className={`flex-1 py-1.5 rounded-md transition-colors ${
                  contribType === 'deposit' ? 'bg-[#FFFFFF] text-[#047857] shadow-xs font-semibold' : 'text-[#667085]'
                }`}
              >
                + Deposit
              </button>
              <button
                type="button"
                onClick={() => setContribType('withdrawal')}
                className={`flex-1 py-1.5 rounded-md transition-colors ${
                  contribType === 'withdrawal' ? 'bg-[#FEF2F2] text-[#DC2626] shadow-xs font-semibold' : 'text-[#667085]'
                }`}
              >
                − Withdrawal
              </button>
            </div>

            {contribType === 'withdrawal' && (
              <div className="text-xs text-[#B45309] bg-[#FFFBEB] p-2.5 rounded-lg border border-[#F59E0B]/30">
                Current balance: {formatINR(activeGoalForContrib.total_saved)}. Withdrawals cannot exceed this amount.
              </div>
            )}

            <FieldGroup label="Amount (₹)" htmlFor="contrib-amount" required>
              <Input
                id="contrib-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="Amount in ₹"
                value={contribAmount}
                onChange={(e) => setContribAmount(e.target.value)}
              />
            </FieldGroup>

            <FieldGroup label="Date" htmlFor="contrib-date" required>
              <Input
                id="contrib-date"
                type="date"
                required
                value={contribDate}
                onChange={(e) => setContribDate(e.target.value)}
              />
            </FieldGroup>

            <FieldGroup label="Notes" htmlFor="contrib-notes">
              <Input
                id="contrib-notes"
                type="text"
                placeholder="e.g. Monthly salary savings"
                value={contribNotes}
                onChange={(e) => setContribNotes(e.target.value)}
              />
            </FieldGroup>

            <div className="pt-3 flex justify-end gap-2.5 border-t border-[#E4E7EC]">
              <Button variant="secondary" onClick={() => setContribModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={actionLoading}>
                {actionLoading ? 'Saving...' : 'Add Contribution'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Contribution History Modal */}
      <Modal
        open={Boolean(historyModalOpen && activeGoalForHistory)}
        onClose={() => setHistoryModalOpen(false)}
        title="Contribution Ledger"
        subtitle={activeGoalForHistory ? `${activeGoalForHistory.name} — Balance: ${formatINR(activeGoalForHistory.total_saved)}` : ''}
        maxWidth="max-w-lg"
      >
        {activeGoalForHistory && (
          <div className="space-y-4">
            {activeGoalForHistory.contributions.length === 0 ? (
              <p className="text-sm text-[#667085] text-center py-6">
                No contributions recorded for this goal yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-[55vh] overflow-y-auto">
                {activeGoalForHistory.contributions.map((c) => {
                  const isWd = c.contribution_type === 'withdrawal'
                  return (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC]"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold ${
                            isWd ? 'bg-[#FEF2F2] text-[#DC2626]' : 'bg-[#E7F5EE] text-[#047857]'
                          }`}
                        >
                          {isWd ? '−' : '+'}
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-[#172B26] tabular-nums">
                            {isWd ? '−' : '+'}{formatINR(c.amount)}
                          </div>
                          <div className="text-[11px] text-[#667085] tabular-nums">
                            {c.contribution_date} {c.notes ? `· ${c.notes}` : ''}
                          </div>
                        </div>
                      </div>
                      <IconButton
                        label="Delete entry"
                        variant="danger-outline"
                        className="border-0"
                        onClick={() => handleDeleteContrib(c.id)}
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </IconButton>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="pt-3 border-t border-[#E4E7EC] flex justify-end">
              <Button variant="secondary" onClick={() => setHistoryModalOpen(false)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteGoalTarget)}
        title="Delete Savings Goal"
        message={
          deleteGoalTarget
            ? `Are you sure you want to delete "${deleteGoalTarget.name}"? All recorded contributions and history for this goal will be permanently removed.`
            : ''
        }
        confirmLabel="Delete Goal"
        danger
        onConfirm={handleDeleteGoal}
        onCancel={() => setDeleteGoalTarget(null)}
      />
    </AppShell>
  )
}
