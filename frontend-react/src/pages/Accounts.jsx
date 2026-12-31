import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, ApiError } from '../api'
import AppShell from '../components/AppShell'
import {
  AccountsIcon,
  AlertIcon,
  CheckCircleIcon,
  PlusIcon,
} from '../components/Icons'
import { useToast } from '../components/ToastContext'
import {
  Badge,
  Button,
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
import { formatINR } from '../utils/format'

const ACCOUNT_TYPES = [
  { value: 'savings', label: 'Savings Account' },
  { value: 'checking', label: 'Checking Account' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'wallet', label: 'Digital Wallet / Cash' },
  { value: 'investment', label: 'Investment Account' },
  { value: 'other', label: 'Other Account' },
]

export default function Accounts() {
  const navigate = useNavigate()
  const toast = useToast()
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showArchived, setShowArchived] = useState(false)

  // Modal states
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [editAccount, setEditAccount] = useState(null)
  const [reconcileAccount, setReconcileAccount] = useState(null)
  const [deleteAccountTarget, setDeleteAccountTarget] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState(null)

  // Form states
  const [name, setName] = useState('')
  const [accountType, setAccountType] = useState('savings')
  const [openingBalance, setOpeningBalance] = useState('0.00')
  const [maskedIdentifier, setMaskedIdentifier] = useState('')

  // Reconcile Form states
  const [reconcileMode, setReconcileMode] = useState('inplace')
  const [reconName, setReconName] = useState('')
  const [reconType, setReconType] = useState('savings')
  const [reconMask, setReconMask] = useState('')
  const [mergeTargetId, setMergeTargetId] = useState('')

  const fetchAccounts = useCallback(async () => {
    try {
      const data = await api(`/accounts?include_archived=${showArchived}&include_imported=true`)
      setError(null)
      setAccounts(data || [])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load accounts')
    } finally {
      setLoading(false)
    }
  }, [showArchived])

  useEffect(() => {
    let ignore = false
    api(`/accounts?include_archived=${showArchived}&include_imported=true`)
      .then((data) => {
        if (!ignore) {
          setError(null)
          setAccounts(data || [])
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof ApiError ? err.message : 'Failed to load accounts')
          setLoading(false)
        }
      })
    return () => {
      ignore = true
    }
  }, [showArchived])

  const verifiedAccounts = accounts.filter((a) => a.is_reconciled && a.account_type !== 'imported' && !a.is_archived)
  const unreconciledAccounts = accounts.filter((a) => !a.is_reconciled || a.account_type === 'imported')
  const totalVerifiedNetWorth = verifiedAccounts.reduce((acc, a) => {
    const bal = a.calculated_balance !== null ? Number(a.calculated_balance) : 0
    return acc + bal
  }, 0)
  const totalVerifiedLiabilities = verifiedAccounts.reduce((acc, a) => {
    const isLiability = a.account_type === 'credit_card' || a.account_type === 'loan'
    const bal = a.calculated_balance !== null ? Number(a.calculated_balance) : 0
    return isLiability && bal < 0 ? acc + Math.abs(bal) : acc
  }, 0)

  function handleOpenCreate() {
    setName('')
    setAccountType('savings')
    setOpeningBalance('0.00')
    setMaskedIdentifier('')
    setActionError(null)
    setCreateModalOpen(true)
  }

  async function handleCreate(e) {
    e.preventDefault()
    try {
      setActionLoading(true)
      setActionError(null)
      await api('/accounts', {
        method: 'POST',
        body: {
          name: name.trim(),
          account_type: accountType,
          opening_balance: openingBalance || '0.00',
          masked_identifier: maskedIdentifier.trim() || null,
        },
      })
      toast.success('Account created')
      setCreateModalOpen(false)
      fetchAccounts()
    } catch (err) {
      setActionError(err.message || 'Failed to create account')
    } finally {
      setActionLoading(false)
    }
  }

  function handleOpenEdit(acc) {
    setEditAccount(acc)
    setName(acc.name)
    setAccountType(acc.account_type === 'imported' ? 'savings' : acc.account_type)
    setOpeningBalance(acc.opening_balance || '0.00')
    setMaskedIdentifier(acc.masked_identifier || '')
    setActionError(null)
  }

  async function handleEdit(e) {
    e.preventDefault()
    if (!editAccount) return
    try {
      setActionLoading(true)
      setActionError(null)
      await api(`/accounts/${editAccount.id}`, {
        method: 'PUT',
        body: {
          name: name.trim(),
          account_type: accountType,
          opening_balance: openingBalance,
          masked_identifier: maskedIdentifier.trim() || null,
        },
      })
      toast.success('Account updated')
      setEditAccount(null)
      fetchAccounts()
    } catch (err) {
      setActionError(err.message || 'Failed to update account')
    } finally {
      setActionLoading(false)
    }
  }

  function handleOpenReconcile(acc) {
    setReconcileAccount(acc)
    setReconcileMode('inplace')
    setReconName(acc.name === 'Imported Statements' ? 'My Primary Bank' : acc.name)
    setReconType('savings')
    setReconMask(acc.masked_identifier || '')
    const otherAcc = verifiedAccounts.find((a) => a.id !== acc.id)
    setMergeTargetId(otherAcc ? String(otherAcc.id) : '')
    setActionError(null)
  }

  async function handleReconcile(e) {
    e.preventDefault()
    if (!reconcileAccount) return
    try {
      setActionLoading(true)
      setActionError(null)
      const body =
        reconcileMode === 'merge'
          ? { merge_into_account_id: Number(mergeTargetId) }
          : {
              name: reconName.trim(),
              account_type: reconType,
              masked_identifier: reconMask.trim() || null,
            }

      await api(`/accounts/${reconcileAccount.id}/reconcile`, {
        method: 'POST',
        body,
      })
      toast.success('Account reconciled')
      setReconcileAccount(null)
      fetchAccounts()
    } catch (err) {
      setActionError(err.message || 'Failed to reconcile account')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleToggleArchive(acc) {
    try {
      const endpoint = acc.is_archived ? `/accounts/${acc.id}/unarchive` : `/accounts/${acc.id}/archive`
      await api(endpoint, { method: 'POST' })
      toast.success(acc.is_archived ? 'Account restored' : 'Account archived')
      fetchAccounts()
    } catch (err) {
      toast.error(err.message || 'Failed to change archive status')
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteAccountTarget) return
    try {
      setActionLoading(true)
      await api(`/accounts/${deleteAccountTarget.id}`, { method: 'DELETE' })
      toast.success('Account deleted')
      setDeleteAccountTarget(null)
      fetchAccounts()
    } catch (err) {
      toast.error(err.message || 'Failed to delete account')
      setDeleteAccountTarget(null)
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <PageHeader
          title="Financial Accounts"
          description="Manage bank accounts, credit cards, and wallets with verified reconciliation."
          actions={
            <>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#667085] bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-3 py-2 cursor-pointer hover:text-[#172B26]">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="rounded border-[#E4E7EC] text-[#047857] focus:ring-[#047857]"
                />
                <span>Show Archived</span>
              </label>
              <Button onClick={handleOpenCreate}>
                <PlusIcon className="w-4 h-4" />
                <span>Add Account</span>
              </Button>
            </>
          }
        />

        {unreconciledAccounts.length > 0 && (
          <div className="rounded-xl border border-[#F59E0B]/35 bg-[#FFFBEB] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertIcon className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm text-[#172B26]">
                  {unreconciledAccounts.length} Unreconciled Imported Account(s)
                </p>
                <p className="text-xs text-[#667085] mt-0.5">
                  Transactions imported from statements are stored safely, but excluded from verified net worth until reconciled.
                </p>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => handleOpenReconcile(unreconciledAccounts[0])}>
              Reconcile Now
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricCard
            label="Total Verified Net Worth"
            value={formatINR(totalVerifiedNetWorth)}
            tone={totalVerifiedNetWorth >= 0 ? 'positive' : 'danger'}
            subtext={
              totalVerifiedLiabilities > 0
                ? `Net of ${formatINR(totalVerifiedLiabilities)} card/loan liability`
                : 'Calculated from verified accounts'
            }
            icon={<AccountsIcon className="w-4 h-4 text-[#047857]" />}
          />
          <MetricCard
            label="Verified Accounts"
            value={verifiedAccounts.length}
            subtext="Active bank, wallet & card accounts"
            icon={<CheckCircleIcon className="w-4 h-4 text-[#047857]" />}
          />
          <MetricCard
            label="Pending Reconciliation"
            value={unreconciledAccounts.length}
            tone={unreconciledAccounts.length > 0 ? 'warning' : 'default'}
            subtext="Imported placeholder accounts awaiting review"
            icon={<AlertIcon className="w-4 h-4 text-[#D97706]" />}
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonBlock className="h-44" />
            <SkeletonBlock className="h-44" />
            <SkeletonBlock className="h-44" />
          </div>
        ) : error ? (
          <ErrorPanel
            message={error}
            action={<Button size="sm" variant="secondary" onClick={fetchAccounts}>Retry</Button>}
          />
        ) : accounts.length === 0 ? (
          <SurfaceCard>
            <EmptyPanel
              icon={<AccountsIcon className="w-5 h-5" />}
              title="No Accounts Found"
              description="Add your bank accounts, credit cards, or digital wallets to start tracking balances and movements."
              action={<Button onClick={handleOpenCreate}>Create Your First Account</Button>}
            />
          </SurfaceCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {accounts.map((acc) => {
              const isVerified = acc.is_reconciled && acc.account_type !== 'imported'
              const isNeg = Number(acc.calculated_balance) < 0
              return (
                <div
                  key={acc.id}
                  className={`bg-[#FFFFFF] border rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between transition-colors ${
                    acc.is_archived
                      ? 'border-[#E4E7EC] opacity-65'
                      : isVerified
                        ? 'border-[#E4E7EC] hover:border-[#047857]/40'
                        : 'border-[#F59E0B]/40 bg-[#FFFBEB]/30'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-[#172B26] font-semibold text-base truncate">{acc.name}</h3>
                          {acc.is_archived && <Badge variant="neutral">Archived</Badge>}
                        </div>
                        <p className="text-[#667085] text-xs capitalize mt-0.5 tabular-nums">
                          {acc.account_type.replace('_', ' ')}
                          {acc.masked_identifier ? ` •••• ${acc.masked_identifier}` : ''}
                        </p>
                      </div>
                      {isVerified ? (
                        <Badge variant="primary">Verified</Badge>
                      ) : (
                        <Badge variant="warning">Unreconciled</Badge>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#E4E7EC]">
                      <p className="text-xs text-[#667085]">
                        {acc.account_type === 'credit_card' || acc.account_type === 'loan'
                          ? 'Statement Balance (Negative = Owed)'
                          : 'Calculated Balance'}
                      </p>
                      {isVerified ? (
                        <p className={`text-xl font-semibold tabular-nums mt-0.5 ${isNeg ? 'text-[#DC2626]' : 'text-[#172B26]'}`}>
                          {formatINR(acc.calculated_balance)}
                        </p>
                      ) : (
                        <p className="text-sm font-semibold text-[#B45309] mt-1">Pending Reconciliation</p>
                      )}
                      <p className="text-[11px] text-[#667085] mt-1 tabular-nums">
                        {acc.transaction_count} transaction(s) tracked
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#E4E7EC] flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => navigate(`/transactions?account_id=${acc.id}`)}
                      className="text-[#047857] hover:underline font-semibold"
                    >
                      View Txns
                    </button>
                    <div className="flex items-center gap-2.5">
                      {!isVerified && (
                        <button
                          type="button"
                          onClick={() => handleOpenReconcile(acc)}
                          className="text-[#B45309] hover:underline font-semibold"
                        >
                          Reconcile
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(acc)}
                        className="text-[#667085] hover:text-[#172B26] font-medium"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleArchive(acc)}
                        className="text-[#667085] hover:text-[#172B26] font-medium"
                      >
                        {acc.is_archived ? 'Unarchive' : 'Archive'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteAccountTarget(acc)}
                        className="text-[#DC2626] hover:underline font-medium"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Create Account Modal */}
      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Add Financial Account"
        subtitle="Add a verified account to track balance movements and transactions."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {actionError && <ErrorPanel message={actionError} />}
          <FieldGroup label="Account Name" htmlFor="acc-create-name" required>
            <Input
              id="acc-create-name"
              type="text"
              required
              placeholder="e.g. HDFC Salary, SBI Savings"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FieldGroup>
          <FieldGroup label="Account Type" htmlFor="acc-create-type">
            <Select id="acc-create-type" value={accountType} onChange={(e) => setAccountType(e.target.value)}>
              {ACCOUNT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </Select>
          </FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Opening Balance (₹)" htmlFor="acc-create-bal">
              <Input
                id="acc-create-bal"
                type="number"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
              />
            </FieldGroup>
            <FieldGroup label="Mask (optional)" htmlFor="acc-create-mask">
              <Input
                id="acc-create-mask"
                type="text"
                maxLength={10}
                placeholder="e.g. 1234"
                value={maskedIdentifier}
                onChange={(e) => setMaskedIdentifier(e.target.value)}
              />
            </FieldGroup>
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E7EC]">
            <Button variant="secondary" onClick={() => setCreateModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={actionLoading}>
              {actionLoading ? 'Saving...' : 'Create Account'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Account Modal */}
      <Modal
        open={Boolean(editAccount)}
        onClose={() => setEditAccount(null)}
        title="Edit Account"
        subtitle="Update account name, type, or identifier."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleEdit} className="space-y-4">
          {actionError && <ErrorPanel message={actionError} />}
          <FieldGroup label="Account Name" htmlFor="acc-edit-name" required>
            <Input id="acc-edit-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} />
          </FieldGroup>
          <FieldGroup label="Account Type" htmlFor="acc-edit-type">
            <Select id="acc-edit-type" value={accountType} onChange={(e) => setAccountType(e.target.value)}>
              {ACCOUNT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </Select>
          </FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Opening Balance (₹)" htmlFor="acc-edit-bal">
              <Input
                id="acc-edit-bal"
                type="number"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
              />
            </FieldGroup>
            <FieldGroup label="Mask (optional)" htmlFor="acc-edit-mask">
              <Input
                id="acc-edit-mask"
                type="text"
                maxLength={10}
                value={maskedIdentifier}
                onChange={(e) => setMaskedIdentifier(e.target.value)}
              />
            </FieldGroup>
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E7EC]">
            <Button variant="secondary" onClick={() => setEditAccount(null)}>Cancel</Button>
            <Button type="submit" disabled={actionLoading}>
              {actionLoading ? 'Saving...' : 'Update Account'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reconcile Modal */}
      <Modal
        open={Boolean(reconcileAccount)}
        onClose={() => setReconcileAccount(null)}
        title="Reconcile Imported Account"
        subtitle={reconcileAccount ? `Choose how to reconcile transactions from "${reconcileAccount.name}".` : ''}
        maxWidth="max-w-md"
      >
        {reconcileAccount && (
          <div className="space-y-4">
            {actionError && <ErrorPanel message={actionError} />}

            <div className="flex rounded-lg bg-[#F6F8FA] p-1 border border-[#E4E7EC] text-xs font-medium">
              <button
                type="button"
                onClick={() => setReconcileMode('inplace')}
                className={`flex-1 py-1.5 rounded-md transition-colors ${
                  reconcileMode === 'inplace' ? 'bg-[#FFFFFF] text-[#172B26] shadow-xs font-semibold' : 'text-[#667085]'
                }`}
              >
                Verify In-Place
              </button>
              <button
                type="button"
                onClick={() => setReconcileMode('merge')}
                className={`flex-1 py-1.5 rounded-md transition-colors ${
                  reconcileMode === 'merge' ? 'bg-[#FFFFFF] text-[#172B26] shadow-xs font-semibold' : 'text-[#667085]'
                }`}
              >
                Merge Into Verified Account
              </button>
            </div>

            <form onSubmit={handleReconcile} className="space-y-4">
              {reconcileMode === 'inplace' ? (
                <>
                  <FieldGroup label="Real Bank Account Name" htmlFor="rec-name" required>
                    <Input id="rec-name" type="text" required value={reconName} onChange={(e) => setReconName(e.target.value)} />
                  </FieldGroup>
                  <FieldGroup label="Account Type" htmlFor="rec-type">
                    <Select id="rec-type" value={reconType} onChange={(e) => setReconType(e.target.value)}>
                      {ACCOUNT_TYPES.filter((t) => t.value !== 'imported').map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </Select>
                  </FieldGroup>
                  <FieldGroup label="Masked Identifier (e.g. 5678)" htmlFor="rec-mask">
                    <Input id="rec-mask" type="text" maxLength={10} value={reconMask} onChange={(e) => setReconMask(e.target.value)} />
                  </FieldGroup>
                </>
              ) : (
                <FieldGroup label="Select Target Verified Account" htmlFor="rec-merge" required>
                  {verifiedAccounts.length === 0 ? (
                    <p className="text-xs text-[#B45309]">
                      No verified accounts available to merge into. Please use &ldquo;Verify In-Place&rdquo; instead.
                    </p>
                  ) : (
                    <Select id="rec-merge" value={mergeTargetId} onChange={(e) => setMergeTargetId(e.target.value)}>
                      {verifiedAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.account_type})
                        </option>
                      ))}
                    </Select>
                  )}
                </FieldGroup>
              )}

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E7EC]">
                <Button variant="secondary" onClick={() => setReconcileAccount(null)}>Cancel</Button>
                <Button type="submit" disabled={actionLoading || (reconcileMode === 'merge' && !mergeTargetId)}>
                  {actionLoading ? 'Reconciling...' : 'Confirm Reconciliation'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteAccountTarget)}
        title="Delete Account"
        message={
          deleteAccountTarget
            ? `Are you sure you want to delete '${deleteAccountTarget.name}'? Only accounts with 0 transactions can be deleted. Accounts with financial history must be archived instead.`
            : ''
        }
        danger
        confirmLabel={actionLoading ? 'Deleting...' : 'Delete'}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteAccountTarget(null)}
      />
    </AppShell>
  )
}
