import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../api'
import AppShell from '../components/AppShell'
import {
  AlertIcon,
  BudgetsIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  TrashIcon,
  XIcon,
} from '../components/Icons'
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

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const DEFAULT_CATEGORIES = [
  'Food', 'Groceries', 'Rent', 'Bills', 'Shopping',
  'Transport', 'Travel', 'Entertainment', 'Health', 'Education', 'Other',
]

export default function Budgets() {
  const toast = useToast()
  const today = new Date()
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(today.getFullYear())

  const [budget, setBudget] = useState(null)
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [editModalOpen, setEditModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState(null)

  const [totalLimit, setTotalLimit] = useState('')
  const [warningThreshold, setWarningThreshold] = useState('80')
  const [allocations, setAllocations] = useState([])

  useEffect(() => {
    async function loadCategories() {
      try {
        const data = await api('/categories')
        if (data && data.length > 0) {
          const expenseCats = data.filter((c) => c.category_type === 'expense').map((c) => c.name)
          setCategories(expenseCats.length > 0 ? expenseCats : DEFAULT_CATEGORIES)
        } else {
          setCategories(DEFAULT_CATEGORIES)
        }
      } catch {
        setCategories(DEFAULT_CATEGORIES)
      }
    }
    loadCategories()
  }, [])

  const fetchBudget = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await api(`/budgets?month=${selectedMonth}&year=${selectedYear}`)
      setBudget(data && data.length > 0 ? data[0] : null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load budget')
    } finally {
      setLoading(false)
    }
  }, [selectedMonth, selectedYear])

  useEffect(() => {
    let ignore = false
    api(`/budgets?month=${selectedMonth}&year=${selectedYear}`)
      .then((data) => {
        if (!ignore) {
          setError(null)
          setBudget(data && data.length > 0 ? data[0] : null)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof ApiError ? err.message : 'Failed to load budget')
          setLoading(false)
        }
      })
    return () => {
      ignore = true
    }
  }, [selectedMonth, selectedYear])

  function handlePrevMonth() {
    if (selectedMonth === 1) {
      setSelectedMonth(12)
      setSelectedYear((y) => y - 1)
    } else {
      setSelectedMonth((m) => m - 1)
    }
  }

  function handleNextMonth() {
    if (selectedMonth === 12) {
      setSelectedMonth(1)
      setSelectedYear((y) => y + 1)
    } else {
      setSelectedMonth((m) => m + 1)
    }
  }

  function handleOpenModal() {
    setActionError(null)
    if (budget) {
      setTotalLimit(budget.total_budget_limit ? String(budget.total_budget_limit) : '')
      setWarningThreshold(budget.warning_threshold ? String(budget.warning_threshold) : '80')
      setAllocations(
        budget.allocations.map((a) => ({
          category_name: a.category_name,
          allocated_amount: String(a.allocated_amount),
          notes: a.notes || '',
        })),
      )
    } else {
      setTotalLimit('')
      setWarningThreshold('80')
      setAllocations([
        { category_name: 'Food', allocated_amount: '10000', notes: '' },
        { category_name: 'Rent', allocated_amount: '20000', notes: '' },
        { category_name: 'Bills', allocated_amount: '5000', notes: '' },
      ])
    }
    setEditModalOpen(true)
  }

  function handleAddAllocationRow() {
    const existing = new Set(allocations.map((a) => a.category_name.toLowerCase()))
    const nextCat = categories.find((c) => !existing.has(c.toLowerCase())) || 'Other'
    setAllocations([...allocations, { category_name: nextCat, allocated_amount: '0', notes: '' }])
  }

  function handleRemoveAllocationRow(index) {
    setAllocations(allocations.filter((_, i) => i !== index))
  }

  function handleAllocationChange(index, field, value) {
    const updated = [...allocations]
    updated[index][field] = value
    setAllocations(updated)
  }

  async function handleSaveBudget(e) {
    e.preventDefault()
    try {
      setActionLoading(true)
      setActionError(null)

      const payload = {
        total_budget_limit: totalLimit.trim() ? Number(totalLimit) : null,
        warning_threshold: Number(warningThreshold) || 80,
        allocations: allocations.map((a) => ({
          category_name: a.category_name.trim(),
          allocated_amount: Number(a.allocated_amount) || 0,
          notes: a.notes?.trim() || null,
        })),
      }

      if (budget) {
        await api(`/budgets/${budget.id}`, { method: 'PUT', body: payload })
        toast.success('Budget updated')
      } else {
        await api('/budgets', {
          method: 'POST',
          body: { month: selectedMonth, year: selectedYear, ...payload },
        })
        toast.success('Budget created')
      }

      setEditModalOpen(false)
      fetchBudget()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to save budget')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleDeleteBudget() {
    if (!budget) return
    try {
      setActionLoading(true)
      await api(`/budgets/${budget.id}`, { method: 'DELETE' })
      toast.success('Budget deleted')
      setDeleteModalOpen(false)
      fetchBudget()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete budget')
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <PageHeader
          title="Monthly Budgets"
          description="Plan category spending caps and monitor utilization in real time."
          actions={
            <>
              <div className="inline-flex items-center bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg p-0.5 shadow-xs">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  title="Previous Month"
                  aria-label="Previous Month"
                  className="p-1.5 rounded-md text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA] transition-colors"
                >
                  <ChevronLeftIcon className="w-4 h-4" />
                </button>
                <span className="px-3 text-xs font-semibold text-[#172B26] whitespace-nowrap">
                  {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  title="Next Month"
                  aria-label="Next Month"
                  className="p-1.5 rounded-md text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA] transition-colors"
                >
                  <ChevronRightIcon className="w-4 h-4" />
                </button>
              </div>

              {budget ? (
                <div className="flex items-center gap-2">
                  <Button onClick={handleOpenModal}>Edit Budget</Button>
                  <IconButton
                    label="Delete Budget"
                    variant="danger-outline"
                    size="md"
                    onClick={() => setDeleteModalOpen(true)}
                  >
                    <TrashIcon className="w-4 h-4" />
                  </IconButton>
                </div>
              ) : (
                <Button onClick={handleOpenModal}>
                  <PlusIcon className="w-4 h-4" />
                  <span>Create Budget</span>
                </Button>
              )}
            </>
          }
        />

        {error && <ErrorPanel message={error} />}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SkeletonBlock className="h-28" />
            <SkeletonBlock className="h-28" />
            <SkeletonBlock className="h-28" />
            <SkeletonBlock className="h-28" />
          </div>
        ) : budget ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label={budget.total_budget_limit ? 'Total Budget Cap' : 'Total Allocated'}
                value={formatINR(budget.total_budget_limit || budget.total_allocated)}
                subtext={`Allocations sum: ${formatINR(budget.total_allocated)}`}
              />
              <MetricCard
                label="Total Spent"
                value={formatINR(budget.total_spent)}
                subtext="All verified expenses this month"
              />
              <MetricCard
                label="Remaining Budget"
                value={formatINR(budget.total_remaining)}
                tone={budget.total_remaining < 0 ? 'danger' : 'positive'}
                subtext={budget.overall_is_exceeded ? 'Over limit' : 'Under limit'}
              />
              <MetricCard
                label="Overall Utilization"
                value={`${budget.overall_utilization_pct}%`}
                tone={
                  budget.overall_is_exceeded
                    ? 'danger'
                    : budget.overall_utilization_pct >= Number(budget.warning_threshold)
                      ? 'warning'
                      : 'positive'
                }
                badge={<Badge variant="neutral">Threshold {Number(budget.warning_threshold)}%</Badge>}
                footer={
                  <ProgressBar
                    value={budget.overall_utilization_pct}
                    tone={
                      budget.overall_is_exceeded
                        ? 'danger'
                        : budget.overall_utilization_pct >= Number(budget.warning_threshold)
                          ? 'warning'
                          : 'primary'
                    }
                  />
                }
              />
            </div>

            {budget.allocations.some((a) => a.is_exceeded || a.is_warning) && (
              <div className="rounded-xl border border-[#F59E0B]/35 bg-[#FFFBEB] p-4 flex items-start gap-3">
                <AlertIcon className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-[#172B26]">Budget Alerts</h4>
                  <div className="text-xs mt-1 space-y-1">
                    {budget.allocations
                      .filter((a) => a.is_exceeded)
                      .map((a) => (
                        <div key={a.id} className="text-[#DC2626] font-medium">
                          • {a.category_name} has exceeded its limit ({a.utilization_pct}% spent — {formatINR(a.actual_spent)} / {formatINR(a.allocated_amount)})
                        </div>
                      ))}
                    {budget.allocations
                      .filter((a) => a.is_warning && !a.is_exceeded)
                      .map((a) => (
                        <div key={a.id} className="text-[#B45309]">
                          • {a.category_name} is nearing its limit ({a.utilization_pct}% spent — {formatINR(a.actual_spent)} / {formatINR(a.allocated_amount)})
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <h2 className="text-base font-semibold text-[#172B26]">Category Spending Allocations</h2>
              {budget.allocations.length === 0 ? (
                <SurfaceCard>
                  <p className="text-sm text-[#667085] text-center py-6">
                    No category allocations set for this budget yet. Click &ldquo;Edit Budget&rdquo; to allocate spending.
                  </p>
                </SurfaceCard>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {budget.allocations.map((alloc) => {
                    const barTone = alloc.is_exceeded ? 'danger' : alloc.is_warning ? 'warning' : 'primary'
                    const badgeVariant = alloc.is_exceeded ? 'danger' : alloc.is_warning ? 'warning' : 'primary'
                    return (
                      <SurfaceCard key={alloc.id} className="flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#172B26] text-base truncate">{alloc.category_name}</span>
                            <Badge variant={badgeVariant}>
                              {alloc.is_exceeded ? 'Exceeded' : alloc.is_warning ? 'Warning' : 'Healthy'}
                            </Badge>
                          </div>
                          {alloc.notes && (
                            <p className="text-xs text-[#667085] mt-1 line-clamp-1">{alloc.notes}</p>
                          )}

                          <div className="mt-4 space-y-1.5 text-sm">
                            <div className="flex items-baseline justify-between">
                              <span className="text-[#667085] text-xs">Spent</span>
                              <span className="font-semibold text-[#172B26] tabular-nums">{formatINR(alloc.actual_spent)}</span>
                            </div>
                            <div className="flex items-baseline justify-between">
                              <span className="text-[#667085] text-xs">Allocated</span>
                              <span className="text-[#475467] font-medium tabular-nums">{formatINR(alloc.allocated_amount)}</span>
                            </div>
                            <div className="flex items-baseline justify-between">
                              <span className="text-[#667085] text-xs">Remaining</span>
                              <span className={`font-semibold tabular-nums ${alloc.remaining < 0 ? 'text-[#DC2626]' : 'text-[#047857]'}`}>
                                {formatINR(alloc.remaining)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-[#E4E7EC]">
                          <div className="flex justify-between text-xs text-[#667085] mb-1.5 font-medium">
                            <span>Utilization</span>
                            <span className={`tabular-nums ${alloc.is_exceeded ? 'text-[#DC2626] font-semibold' : ''}`}>
                              {alloc.utilization_pct}%
                            </span>
                          </div>
                          <ProgressBar value={alloc.utilization_pct} tone={barTone} />
                        </div>
                      </SurfaceCard>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          <SurfaceCard>
            <EmptyPanel
              icon={<BudgetsIcon className="w-5 h-5" />}
              title={`No Budget for ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
              description="Setting a monthly budget helps control spending, track category caps, and flag upcoming overruns early."
              action={
                <Button onClick={handleOpenModal}>
                  Create Budget for {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
                </Button>
              }
            />
          </SurfaceCard>
        )}
      </div>

      {/* Create / Edit Budget Modal */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={
          budget
            ? `Edit Budget (${MONTH_NAMES[selectedMonth - 1]} ${selectedYear})`
            : `New Budget (${MONTH_NAMES[selectedMonth - 1]} ${selectedYear})`
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveBudget} className="space-y-4">
          {actionError && <ErrorPanel message={actionError} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FieldGroup label="Total Monthly Cap (₹)" htmlFor="budget-total-cap">
              <Input
                id="budget-total-cap"
                type="number"
                step="0.01"
                min="0"
                placeholder="Optional total limit"
                value={totalLimit}
                onChange={(e) => setTotalLimit(e.target.value)}
              />
            </FieldGroup>
            <FieldGroup label="Alert Warning Threshold (%)" htmlFor="budget-threshold">
              <Input
                id="budget-threshold"
                type="number"
                step="1"
                min="1"
                max="100"
                value={warningThreshold}
                onChange={(e) => setWarningThreshold(e.target.value)}
              />
            </FieldGroup>
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#172B26] uppercase tracking-wider">Category Allocations</span>
              <button
                type="button"
                onClick={handleAddAllocationRow}
                className="text-xs text-[#047857] hover:underline font-semibold"
              >
                + Add Category
              </button>
            </div>

            {allocations.map((alloc, idx) => (
              <div key={idx} className="flex items-center gap-2 bg-[#F6F8FA] p-2.5 rounded-lg border border-[#E4E7EC]">
                <Select
                  value={alloc.category_name}
                  onChange={(e) => handleAllocationChange(idx, 'category_name', e.target.value)}
                  className="text-xs py-1.5 flex-1"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Amount"
                  value={alloc.allocated_amount}
                  onChange={(e) => handleAllocationChange(idx, 'allocated_amount', e.target.value)}
                  className="w-28 text-xs py-1.5 text-right tabular-nums"
                />
                <IconButton label="Remove category" onClick={() => handleRemoveAllocationRow(idx)}>
                  <XIcon className="w-3.5 h-3.5" />
                </IconButton>
              </div>
            ))}
          </div>

          <div className="pt-4 flex justify-end gap-2.5 border-t border-[#E4E7EC]">
            <Button variant="secondary" onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={actionLoading}>
              {actionLoading ? 'Saving...' : 'Save Budget'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteModalOpen}
        title="Delete Budget"
        message={`Are you sure you want to delete the budget for ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}? This will delete all category allocations for this month.`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteBudget}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </AppShell>
  )
}
