import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../api'
import AppShell from '../components/AppShell'
import {
  AlertIcon,
  AlertsIcon,
  CheckIcon,
  InfoIcon,
  SlidersIcon,
  XIcon,
} from '../components/Icons'
import { useToast } from '../components/ToastContext'
import {
  Badge,
  Button,
  EmptyPanel,
  ErrorPanel,
  FieldGroup,
  IconButton,
  Input,
  Modal,
  PageHeader,
  SkeletonBlock,
  SurfaceCard,
} from '../components/ds'

const SEVERITY_META = {
  critical: {
    container: 'bg-[#FEF2F2] border-[#DC2626]/25',
    badge: 'danger',
    Icon: AlertIcon,
    iconColor: 'text-[#DC2626]',
  },
  warning: {
    container: 'bg-[#FFFBEB] border-[#F59E0B]/30',
    badge: 'warning',
    Icon: AlertIcon,
    iconColor: 'text-[#D97706]',
  },
  info: {
    container: 'bg-[#FFFFFF] border-[#E4E7EC]',
    badge: 'info',
    Icon: InfoIcon,
    iconColor: 'text-[#047857]',
  },
}

export default function Alerts() {
  const toast = useToast()
  const [alerts, setAlerts] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [evaluating, setEvaluating] = useState(false)

  const [filterTab, setFilterTab] = useState('active')

  const [prefModalOpen, setPrefModalOpen] = useState(false)
  const [prefs, setPrefs] = useState({
    budget_alerts: true,
    recurring_alerts: true,
    unusual_spending_alerts: true,
    goal_alerts: true,
    large_expense_threshold: '5000.00',
  })
  const [prefLoading, setPrefLoading] = useState(false)
  const [prefMessage, setPrefMessage] = useState(null)

  const fetchAlerts = useCallback(async () => {
    try {
      setError(null)
      const isDismissed = filterTab === 'dismissed'
      const isRead = filterTab === 'unread' ? false : undefined
      const severity = filterTab === 'critical_warning' ? 'warning' : undefined

      let query = `?is_dismissed=${isDismissed}`
      if (isRead !== undefined) query += `&is_read=${isRead}`
      if (severity) query += `&severity=${severity}`

      const res = await api(`/alerts${query}`)
      setAlerts(res.items || [])
      setUnreadCount(res.unread_count || 0)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load alerts')
    } finally {
      setLoading(false)
    }
  }, [filterTab])

  useEffect(() => {
    let ignore = false
    const isDismissed = filterTab === 'dismissed'
    const isRead = filterTab === 'unread' ? false : undefined
    const severity = filterTab === 'critical_warning' ? 'warning' : undefined

    let query = `?is_dismissed=${isDismissed}`
    if (isRead !== undefined) query += `&is_read=${isRead}`
    if (severity) query += `&severity=${severity}`

    api(`/alerts${query}`)
      .then((res) => {
        if (!ignore) {
          setError(null)
          setAlerts(res.items || [])
          setUnreadCount(res.unread_count || 0)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof ApiError ? err.message : 'Failed to load alerts')
          setLoading(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [filterTab])

  async function handleOpenPreferences() {
    try {
      setPrefMessage(null)
      const res = await api('/alerts/preferences')
      setPrefs({
        budget_alerts: res.budget_alerts,
        recurring_alerts: res.recurring_alerts,
        unusual_spending_alerts: res.unusual_spending_alerts,
        goal_alerts: res.goal_alerts,
        large_expense_threshold: String(res.large_expense_threshold),
      })
      setPrefModalOpen(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load preferences')
    }
  }

  async function handleSavePreferences(e) {
    e.preventDefault()
    try {
      setPrefLoading(true)
      await api('/alerts/preferences', {
        method: 'PUT',
        body: {
          budget_alerts: prefs.budget_alerts,
          recurring_alerts: prefs.recurring_alerts,
          unusual_spending_alerts: prefs.unusual_spending_alerts,
          goal_alerts: prefs.goal_alerts,
          large_expense_threshold: Number(prefs.large_expense_threshold) || 5000,
        },
      })
      toast.success('Alert preferences saved')
      setPrefModalOpen(false)
      fetchAlerts()
      window.dispatchEvent(new Event('alerts-updated'))
    } catch (err) {
      setPrefMessage(err instanceof ApiError ? err.message : 'Failed to save preferences')
    } finally {
      setPrefLoading(false)
    }
  }

  async function handleEvaluate() {
    try {
      setEvaluating(true)
      await api('/alerts/evaluate', { method: 'POST' })
      toast.success('Alerts refreshed')
      fetchAlerts()
      window.dispatchEvent(new Event('alerts-updated'))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to evaluate alerts')
    } finally {
      setEvaluating(false)
    }
  }

  async function handleMarkRead(id) {
    try {
      await api(`/alerts/${id}/read`, { method: 'POST' })
      fetchAlerts()
      window.dispatchEvent(new Event('alerts-updated'))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to mark read')
    }
  }

  async function handleMarkAllRead() {
    try {
      await api('/alerts/read-all', { method: 'POST' })
      toast.success('All alerts marked as read')
      fetchAlerts()
      window.dispatchEvent(new Event('alerts-updated'))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to mark all read')
    }
  }

  async function handleDismiss(id) {
    try {
      await api(`/alerts/${id}/dismiss`, { method: 'POST' })
      fetchAlerts()
      window.dispatchEvent(new Event('alerts-updated'))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to dismiss alert')
    }
  }

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <PageHeader
          title="Financial Alerts"
          description="Deterministic warnings for budget caps, upcoming recurring bills, unusual spending, and goal pace."
          badge={
            unreadCount > 0 ? (
              <Badge variant="danger">{unreadCount} unread</Badge>
            ) : null
          }
          actions={
            <>
              <Button variant="secondary" onClick={handleEvaluate} disabled={evaluating}>
                <span>{evaluating ? 'Evaluating...' : '↻ Check Now'}</span>
              </Button>
              {unreadCount > 0 && (
                <Button variant="secondary" onClick={handleMarkAllRead}>
                  <CheckIcon className="w-4 h-4 text-[#047857]" />
                  <span>Mark All Read</span>
                </Button>
              )}
              <Button onClick={handleOpenPreferences}>
                <SlidersIcon className="w-4 h-4" />
                <span>Preferences</span>
              </Button>
            </>
          }
        />

        {error && <ErrorPanel message={error} />}

        {/* Filter Tabs */}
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
            Active Alerts
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('unread')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 ${
              filterTab === 'unread'
                ? 'bg-[#DC2626] text-white'
                : 'bg-[#FFFFFF] border border-[#E4E7EC] text-[#667085] hover:text-[#172B26]'
            }`}
          >
            <span>Unread</span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-[#FFFFFF]/25 px-1.5 py-0.2 text-[10px] font-semibold">
                {unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('dismissed')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              filterTab === 'dismissed'
                ? 'bg-[#172B26] text-white'
                : 'bg-[#FFFFFF] border border-[#E4E7EC] text-[#667085] hover:text-[#172B26]'
            }`}
          >
            Dismissed History
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            <SkeletonBlock className="h-20" />
            <SkeletonBlock className="h-20" />
            <SkeletonBlock className="h-20" />
          </div>
        ) : alerts.length === 0 ? (
          <SurfaceCard>
            <EmptyPanel
              icon={<AlertsIcon className="w-5 h-5" />}
              title={
                filterTab === 'unread'
                  ? 'All Caught Up!'
                  : filterTab === 'dismissed'
                    ? 'No Dismissed Alerts'
                    : 'No Active Alerts'
              }
              description={
                filterTab === 'dismissed'
                  ? 'Dismissed alerts will appear here for audit reference.'
                  : filterTab === 'unread'
                    ? 'You have read all active alerts.'
                    : 'Your finances look healthy! No active budget breaches, overdue subscriptions, or unusual spending anomalies detected.'
              }
            />
          </SurfaceCard>
        ) : (
          <div className="space-y-3">
            {alerts.map((a) => {
              const style = SEVERITY_META[a.severity] || SEVERITY_META.info
              const SevIcon = style.Icon
              const formattedDate = new Date(a.created_at).toLocaleString('en-IN', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })

              return (
                <div
                  key={a.id}
                  className={`rounded-xl p-4 border shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all ${style.container} ${
                    !a.is_read ? 'ring-1 ring-[#047857]/20' : 'opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className={`mt-0.5 shrink-0 ${style.iconColor}`}>
                        <SevIcon className="w-5 h-5" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-[#172B26] text-sm">{a.title}</h4>
                          <Badge variant={style.badge}>{a.severity.toUpperCase()}</Badge>
                          {!a.is_read && <span className="w-2 h-2 rounded-full bg-[#047857]" title="Unread" />}
                        </div>
                        <p className="text-xs text-[#475467] mt-1 leading-relaxed">{a.message}</p>
                        <span className="text-[11px] text-[#667085] mt-2 block tabular-nums">{formattedDate}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!a.is_read && (
                        <Button size="sm" variant="soft" onClick={() => handleMarkRead(a.id)}>
                          Mark Read
                        </Button>
                      )}
                      {!a.is_dismissed && (
                        <IconButton label="Dismiss alert" onClick={() => handleDismiss(a.id)}>
                          <XIcon className="w-4 h-4" />
                        </IconButton>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Preferences Modal */}
      <Modal
        open={prefModalOpen}
        onClose={() => setPrefModalOpen(false)}
        title="Alert Preferences"
        subtitle="Configure automated thresholds and trigger rules."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSavePreferences} className="space-y-4">
          {prefMessage && <ErrorPanel message={prefMessage} />}

          <div className="space-y-2.5">
            <label className="flex items-center justify-between p-3 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-[#172B26]">Budget Warnings &amp; Caps</div>
                <div className="text-xs text-[#667085]">Alert when spending nears or exceeds limits</div>
              </div>
              <input
                type="checkbox"
                checked={prefs.budget_alerts}
                onChange={(e) => setPrefs({ ...prefs, budget_alerts: e.target.checked })}
                className="rounded border-[#E4E7EC] text-[#047857] focus:ring-[#047857] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-[#172B26]">Upcoming Recurring Bills</div>
                <div className="text-xs text-[#667085]">Remind 3 days before a recurring bill is due</div>
              </div>
              <input
                type="checkbox"
                checked={prefs.recurring_alerts}
                onChange={(e) => setPrefs({ ...prefs, recurring_alerts: e.target.checked })}
                className="rounded border-[#E4E7EC] text-[#047857] focus:ring-[#047857] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-[#172B26]">Savings Goal Pace Alerts</div>
                <div className="text-xs text-[#667085]">Alert when a goal falls behind target pace</div>
              </div>
              <input
                type="checkbox"
                checked={prefs.goal_alerts}
                onChange={(e) => setPrefs({ ...prefs, goal_alerts: e.target.checked })}
                className="rounded border-[#E4E7EC] text-[#047857] focus:ring-[#047857] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-[#172B26]">Large Unusual Spending</div>
                <div className="text-xs text-[#667085]">Alert on single transactions above threshold</div>
              </div>
              <input
                type="checkbox"
                checked={prefs.unusual_spending_alerts}
                onChange={(e) => setPrefs({ ...prefs, unusual_spending_alerts: e.target.checked })}
                className="rounded border-[#E4E7EC] text-[#047857] focus:ring-[#047857] w-4 h-4"
              />
            </label>

            {prefs.unusual_spending_alerts && (
              <div className="pt-2">
                <FieldGroup label="Large Expense Alert Threshold (₹)" htmlFor="pref-threshold">
                  <Input
                    id="pref-threshold"
                    type="number"
                    step="100"
                    min="500"
                    value={prefs.large_expense_threshold}
                    onChange={(e) => setPrefs({ ...prefs, large_expense_threshold: e.target.value })}
                  />
                </FieldGroup>
              </div>
            )}
          </div>

          <div className="pt-3 flex justify-end gap-2.5 border-t border-[#E4E7EC]">
            <Button variant="secondary" onClick={() => setPrefModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={prefLoading}>
              {prefLoading ? 'Saving...' : 'Save Preferences'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  )
}
