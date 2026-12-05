import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../api'
import AppShell from '../components/AppShell'
import {
  CheckIcon,
  PencilIcon,
  PlusIcon,
  RecurringIcon,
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
  Select,
  SkeletonBlock,
  SurfaceCard,
} from '../components/ds'
import { formatINR } from '../utils/format'

const CATEGORIES = [
  'Bills', 'Entertainment', 'Utilities', 'Food', 'Shopping',
  'Health', 'Education', 'Transport', 'Insurance', 'Other',
]

const FREQUENCIES = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
]

export default function RecurringPayments() {
  const toast = useToast()
  const [data, setData] = useState({
    total_monthly_commitment: '0.00',
    active_count: 0,
    detected_count: 0,
    upcoming_payments: [],
    items: [],
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [scanning, setScanning] = useState(false)
  const [scanMessage, setScanMessage] = useState(null)

  const [filterTab, setFilterTab] = useState('active')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingPayment, setEditingPayment] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState(null)

  const [name, setName] = useState('')
  const [category, setCategory] = useState('Bills')
  const [amount, setAmount] = useState('')
  const [frequency, setFrequency] = useState('monthly')
  const [nextExpectedDate, setNextExpectedDate] = useState('')
  const [notes, setNotes] = useState('')

  const fetchRecurring = useCallback(async () => {
    try {
      setError(null)
      const res = await api('/recurring?include_inactive=true')
      setData(res || {
        total_monthly_commitment: '0.00',
        active_count: 0,
        detected_count: 0,
        upcoming_payments: [],
        items: [],
      })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load recurring payments')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let ignore = false
    api('/recurring?include_inactive=true')
      .then((res) => {
        if (!ignore) {
          setError(null)
          setData(res || {
            total_monthly_commitment: '0.00',
            active_count: 0,
            detected_count: 0,
            upcoming_payments: [],
            items: [],
          })
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof ApiError ? err.message : 'Failed to load recurring payments')
          setLoading(false)
        }
      })
    return () => {
      ignore = true
    }
  }, [])

  async function handleScan() {
    try {
      setScanning(true)
      setScanMessage(null)
      const res = await api('/recurring/scan', { method: 'POST' })
      setScanMessage(
        `Scan complete: ${res.new_detected} new subscriptions detected, ${res.updated} updated.`,
      )
      fetchRecurring()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Scan failed')
    } finally {
      setScanning(false)
    }
  }

  function handleOpenCreate() {
    setEditingPayment(null)
    setName('')
    setCategory('Bills')
    setAmount('')
    setFrequency('monthly')
    setNextExpectedDate('')
    setNotes('')
    setActionError(null)
    setModalOpen(true)
  }

  function handleOpenEdit(item) {
    setEditingPayment(item)
    setName(item.name)
    setCategory(item.category || 'Bills')
    setAmount(String(item.average_amount))
    setFrequency(item.frequency || 'monthly')
    setNextExpectedDate(item.next_expected_date || '')
    setNotes(item.notes || '')
    setActionError(null)
    setModalOpen(true)
  }

  async function handleSave(e) {
    e.preventDefault()
    try {
      setActionLoading(true)
      setActionError(null)

      const payload = {
        name: name.trim(),
        category,
        average_amount: Number(amount),
        frequency,
        next_expected_date: nextExpectedDate || null,
        notes: notes.trim() || null,
      }

      if (editingPayment) {
        await api(`/recurring/${editingPayment.id}`, { method: 'PUT', body: payload })
        toast.success('Recurring payment updated')
      } else {
        await api('/recurring', { method: 'POST', body: payload })
        toast.success('Recurring payment added')
      }

      setModalOpen(false)
      fetchRecurring()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to save recurring payment')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleConfirm(id) {
    try {
      await api(`/recurring/${id}/confirm`, { method: 'POST' })
      toast.success('Subscription confirmed')
      fetchRecurring()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to confirm subscription')
    }
  }

  async function handleReject(id) {
    try {
      await api(`/recurring/${id}/reject`, { method: 'POST' })
      toast.success('Candidate dismissed')
      fetchRecurring()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to reject subscription')
    }
  }

  async function handleTogglePause(item) {
    try {
      const endpoint = item.status === 'inactive' ? `/recurring/${item.id}/resume` : `/recurring/${item.id}/pause`
      await api(endpoint, { method: 'POST' })
      toast.success(item.status === 'inactive' ? 'Subscription resumed' : 'Subscription paused')
      fetchRecurring()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update status')
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    try {
      setActionLoading(true)
      await api(`/recurring/${deleteTarget.id}`, { method: 'DELETE' })
      toast.success('Recurring payment deleted')
      setDeleteTarget(null)
      fetchRecurring()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete payment')
    } finally {
      setActionLoading(false)
    }
  }

  const displayedItems = (data.items || []).filter((item) => {
    if (filterTab === 'active') return item.status === 'confirmed'
    if (filterTab === 'detected') return item.status === 'detected'
    return true
  })

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <PageHeader
          title="Recurring Payments & Subscriptions"
          description="Track active subscriptions, normalized monthly commitments, and upcoming due dates."
          actions={
            <>
              <Button variant="secondary" onClick={handleScan} disabled={scanning}>
                <RecurringIcon className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
                <span>{scanning ? 'Scanning...' : 'Scan History'}</span>
              </Button>
              <Button onClick={handleOpenCreate}>
                <PlusIcon className="w-4 h-4" />
                <span>Add Recurring</span>
              </Button>
            </>
          }
        />

        {scanMessage && (
          <div className="rounded-xl border border-[#047857]/25 bg-[#E7F5EE] px-4 py-2.5 text-xs text-[#064E3B] flex items-center justify-between gap-2">
            <span>{scanMessage}</span>
            <IconButton label="Dismiss scan message" onClick={() => setScanMessage(null)}>
              <XIcon className="w-3.5 h-3.5" />
            </IconButton>
          </div>
        )}

        {error && <ErrorPanel message={error} />}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Monthly Commitment"
            value={formatINR(data.total_monthly_commitment)}
            tone="positive"
            subtext="Normalized across confirmed subscriptions"
          />
          <MetricCard
            label="Active Subscriptions"
            value={data.active_count}
            subtext="Confirmed recurring payments"
          />
          <MetricCard
            label="Pending Review"
            value={data.detected_count}
            tone={data.detected_count > 0 ? 'warning' : 'default'}
            subtext="Auto-detected candidates to verify"
          />
          <MetricCard
            label="Due in Next 30 Days"
            value={(data.upcoming_payments || []).length}
            subtext="Scheduled charges ahead"
          />
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E4E7EC] pb-3">
          <button
            type="button"
            onClick={() => setFilterTab('active')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              filterTab === 'active'
                ? 'bg-[#047857] text-white'
                : 'bg-[#FFFFFF] border border-[#E4E7EC] text-[#667085] hover:text-[#172B26]'
            }`}
          >
            Active ({data.active_count})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('detected')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 ${
              filterTab === 'detected'
                ? 'bg-[#D97706] text-white'
                : 'bg-[#FFFFFF] border border-[#E4E7EC] text-[#667085] hover:text-[#172B26]'
            }`}
          >
            <span>Detected Candidates</span>
            {data.detected_count > 0 && (
              <span className="rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#F59E0B]/30 px-1.5 py-0.2 text-[10px] font-semibold">
                {data.detected_count}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              filterTab === 'all'
                ? 'bg-[#172B26] text-white'
                : 'bg-[#FFFFFF] border border-[#E4E7EC] text-[#667085] hover:text-[#172B26]'
            }`}
          >
            All ({(data.items || []).length})
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonBlock className="h-44" />
            <SkeletonBlock className="h-44" />
            <SkeletonBlock className="h-44" />
          </div>
        ) : displayedItems.length === 0 ? (
          <SurfaceCard>
            <EmptyPanel
              icon={<RecurringIcon className="w-5 h-5" />}
              title={filterTab === 'detected' ? 'No Detected Subscriptions' : 'No Recurring Payments Added'}
              description={
                filterTab === 'detected'
                  ? 'Click "Scan History" above to detect repeating merchant charges automatically.'
                  : 'Add recurring bills and subscriptions or scan statement history to track monthly commitments.'
              }
              action={<Button onClick={handleScan}>Scan Statement History</Button>}
            />
          </SurfaceCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedItems.map((item) => {
              const isDetected = item.status === 'detected'
              const isInactive = item.status === 'inactive'
              const statusVariant =
                item.status === 'confirmed' ? 'primary' : item.status === 'detected' ? 'warning' : 'neutral'

              return (
                <SurfaceCard
                  key={item.id}
                  className={`flex flex-col justify-between ${isInactive ? 'opacity-65' : ''}`}
                  bodyClassName="flex flex-col justify-between h-full"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-[#172B26] text-base truncate">{item.name}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="neutral">{item.category}</Badge>
                          <span className="text-xs text-[#667085] capitalize">· {item.frequency}</span>
                        </div>
                      </div>
                      <Badge variant={statusVariant}>{item.status.toUpperCase()}</Badge>
                    </div>

                    {item.notes && <p className="text-xs text-[#667085] mt-2 line-clamp-1">{item.notes}</p>}

                    <div className="mt-4 flex items-baseline justify-between">
                      <span className="text-xs text-[#667085]">Amount</span>
                      <span className="text-xl font-semibold text-[#172B26] tabular-nums">{formatINR(item.average_amount)}</span>
                    </div>

                    {item.next_expected_date && (
                      <div className="mt-1.5 text-xs text-[#667085] flex items-center justify-between tabular-nums">
                        <span>Next Due</span>
                        <span className="font-medium text-[#172B26]">{item.next_expected_date}</span>
                      </div>
                    )}

                    {item.occurrence_count > 1 && (
                      <p className="mt-1.5 text-[11px] text-[#667085]">
                        Observed {item.occurrence_count} times in transactions
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#E4E7EC] flex items-center justify-between gap-2">
                    {isDetected ? (
                      <div className="flex items-center gap-2 w-full">
                        <Button size="sm" className="flex-1" onClick={() => handleConfirm(item.id)}>
                          <CheckIcon className="w-3.5 h-3.5" />
                          <span>Confirm</span>
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => handleReject(item.id)}>
                          Dismiss
                        </Button>
                      </div>
                    ) : (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => handleTogglePause(item)}>
                          {isInactive ? 'Resume' : 'Pause'}
                        </Button>
                        <div className="flex items-center gap-1">
                          <IconButton label={`Edit ${item.name}`} onClick={() => handleOpenEdit(item)}>
                            <PencilIcon className="w-3.5 h-3.5" />
                          </IconButton>
                          <IconButton
                            label={`Delete ${item.name}`}
                            variant="danger-outline"
                            className="border-0"
                            onClick={() => setDeleteTarget(item)}
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </IconButton>
                        </div>
                      </>
                    )}
                  </div>
                </SurfaceCard>
              )
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPayment ? 'Edit Recurring Payment' : 'New Recurring Payment'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {actionError && <ErrorPanel message={actionError} />}
          <FieldGroup label="Name" htmlFor="rec-name" required>
            <Input
              id="rec-name"
              type="text"
              required
              placeholder="e.g. Netflix, Wifi Bill, Gym"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Amount (₹)" htmlFor="rec-amount" required>
              <Input
                id="rec-amount"
                type="number"
                step="0.01"
                min="1"
                required
                placeholder="e.g. 649"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </FieldGroup>
            <FieldGroup label="Frequency" htmlFor="rec-freq">
              <Select id="rec-freq" value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                {FREQUENCIES.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </Select>
            </FieldGroup>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Category" htmlFor="rec-cat">
              <Select id="rec-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </FieldGroup>
            <FieldGroup label="Next Due Date" htmlFor="rec-date">
              <Input id="rec-date" type="date" value={nextExpectedDate} onChange={(e) => setNextExpectedDate(e.target.value)} />
            </FieldGroup>
          </div>
          <FieldGroup label="Notes" htmlFor="rec-notes">
            <Input
              id="rec-notes"
              type="text"
              placeholder="Optional notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FieldGroup>
          <div className="pt-3 flex justify-end gap-2.5 border-t border-[#E4E7EC]">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={actionLoading}>
              {actionLoading ? 'Saving...' : 'Save Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Recurring Payment"
        message={deleteTarget ? `Are you sure you want to remove "${deleteTarget.name}"?` : ''}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  )
}
