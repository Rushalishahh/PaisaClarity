import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, ApiError } from '../api'
import AppShell from '../components/AppShell'
import {
  CategoryIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TransactionsIcon,
  TrashIcon,
  XIcon,
} from '../components/Icons'
import { useToast } from '../components/ToastContext'
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Drawer,
  EmptyPanel,
  ErrorPanel,
  FieldGroup,
  FilterBar,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonBlock,
} from '../components/ds'
import { getCategoryMeta } from '../utils/categories'
import { formatINR } from '../utils/format'

function isValidIsoDate(val) {
  if (!val) return true
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false
  const year = Number(val.slice(0, 4))
  return year >= 1900 && year <= 2100
}

export default function Transactions() {
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const initialAccountId = searchParams.get('account_id') || ''

  // Data state
  const [transactions, setTransactions] = useState([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(1)
  const [pageSize] = useState(50)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Lookups
  const [accounts, setAccounts] = useState([])
  const [categories, setCategories] = useState([])

  // Filters
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedAccount, setSelectedAccount] = useState(initialAccountId)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedType, setSelectedType] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [sortBy, setSortBy] = useState('date')
  const [sortOrder, setSortOrder] = useState('desc')

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  // Drawers & Modals
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [addTab, setAddTab] = useState('manual')
  const [editTx, setEditTx] = useState(null)
  const [categoryCorrectionTx, setCategoryCorrectionTx] = useState(null)
  const [deleteTx, setDeleteTx] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState(null)

  // Manual Transaction Form
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10))
  const [txDesc, setTxDesc] = useState('')
  const [txMerchant, setTxMerchant] = useState('')
  const [txAmount, setTxAmount] = useState('')
  const [txType, setTxType] = useState('debit')
  const [txAccountId, setTxAccountId] = useState('')
  const [txCategoryId, setTxCategoryId] = useState('')

  // Internal Transfer Form
  const [transferFromId, setTransferFromId] = useState('')
  const [transferToId, setTransferToId] = useState('')
  const [transferAmount, setTransferAmount] = useState('')
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10))
  const [transferDesc, setTransferDesc] = useState('Account Transfer')

  // Quick Category Form
  const [newCategoryId, setNewCategoryId] = useState('')
  const [applyToFuture, setApplyToFuture] = useState(false)

  useEffect(() => {
    async function loadLookups() {
      try {
        const [accs, cats] = await Promise.all([
          api('/accounts?include_archived=false&include_imported=true'),
          api('/categories'),
        ])
        setAccounts(accs || [])
        setCategories(cats || [])
        if (accs && accs.length > 0 && !txAccountId) {
          setTxAccountId(String(accs[0].id))
        }
        if (accs && accs.length >= 2) {
          setTransferFromId(String(accs[0].id))
          setTransferToId(String(accs[1].id))
        }
      } catch {
        // Non-fatal lookup error
      }
    }
    loadLookups()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchTransactions = useCallback(async () => {
    try {
      setError(null)
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
        sort_by: sortBy,
        sort_order: sortOrder,
      })
      if (debouncedSearch.trim()) params.append('search', debouncedSearch.trim())
      if (selectedAccount) params.append('account_id', selectedAccount)
      if (selectedCategory) params.append('category', selectedCategory)
      if (selectedType) params.append('type', selectedType)
      if (startDate && isValidIsoDate(startDate)) params.append('start_date', startDate)
      if (endDate && isValidIsoDate(endDate)) params.append('end_date', endDate)

      const res = await api(`/transactions?${params.toString()}`)
      setTransactions(res.items || [])
      setTotal(res.total || 0)
      setPages(res.pages || 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load transactions')
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, sortBy, sortOrder, debouncedSearch, selectedAccount, selectedCategory, selectedType, startDate, endDate])

  useEffect(() => {
    if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return
    let ignore = false
    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
      sort_by: sortBy,
      sort_order: sortOrder,
    })
    if (debouncedSearch.trim()) params.append('search', debouncedSearch.trim())
    if (selectedAccount) params.append('account_id', selectedAccount)
    if (selectedCategory) params.append('category', selectedCategory)
    if (selectedType) params.append('type', selectedType)
    if (startDate) params.append('start_date', startDate)
    if (endDate) params.append('end_date', endDate)

    api(`/transactions?${params.toString()}`)
      .then((res) => {
        if (!ignore) {
          setError(null)
          setTransactions(res.items || [])
          setTotal(res.total || 0)
          setPages(res.pages || 1)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof ApiError ? err.message : 'Failed to load transactions')
          setLoading(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [page, pageSize, sortBy, sortOrder, debouncedSearch, selectedAccount, selectedCategory, selectedType, startDate, endDate])

  function handleClearFilters() {
    setSearch('')
    setDebouncedSearch('')
    setSelectedAccount('')
    setSelectedCategory('')
    setSelectedType('')
    setStartDate('')
    setEndDate('')
    setSortBy('date')
    setSortOrder('desc')
    setPage(1)
  }

  const hasActiveFilters = Boolean(
    search || selectedAccount || selectedCategory || selectedType || startDate || endDate,
  )

  function handleFilterChange(setter, val) {
    setter(val)
    setPage(1)
  }

  function handleOpenAdd(initialTab = 'manual') {
    const today = new Date().toISOString().slice(0, 10)
    setAddTab(initialTab)
    setTxDate(today)
    setTxDesc('')
    setTxMerchant('')
    setTxAmount('')
    setTxType('debit')
    if (accounts.length > 0 && !txAccountId) setTxAccountId(String(accounts[0].id))
    setTxCategoryId('')
    setTransferDate(today)
    setTransferAmount('')
    setTransferDesc('Account Transfer')
    setActionError(null)
    setAddModalOpen(true)
  }

  async function handleCreateTx(e) {
    e.preventDefault()
    try {
      setActionLoading(true)
      setActionError(null)
      await api('/transactions', {
        method: 'POST',
        body: {
          date: txDate,
          description: txDesc.trim(),
          merchant: txMerchant.trim() || null,
          amount: txAmount,
          type: txType,
          account_id: txAccountId ? Number(txAccountId) : null,
          category_id: txCategoryId ? Number(txCategoryId) : null,
        },
      })
      toast.success('Transaction added')
      setAddModalOpen(false)
      fetchTransactions()
    } catch (err) {
      setActionError(err.message || 'Failed to create transaction')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleCreateTransfer(e) {
    e.preventDefault()
    try {
      setActionLoading(true)
      setActionError(null)
      await api('/transactions/transfer', {
        method: 'POST',
        body: {
          from_account_id: Number(transferFromId),
          to_account_id: Number(transferToId),
          date: transferDate,
          amount: transferAmount,
          description: transferDesc.trim() || 'Account Transfer',
        },
      })
      toast.success('Internal transfer recorded')
      setAddModalOpen(false)
      fetchTransactions()
    } catch (err) {
      setActionError(err.message || 'Failed to execute transfer')
    } finally {
      setActionLoading(false)
    }
  }

  function handleOpenEdit(tx) {
    setEditTx(tx)
    setTxDate(tx.date)
    setTxDesc(tx.description)
    setTxMerchant(tx.merchant || '')
    setTxAmount(String(tx.amount))
    setTxType(tx.type)
    setTxAccountId(tx.account_id ? String(tx.account_id) : '')
    setTxCategoryId(tx.category_id ? String(tx.category_id) : '')
    setActionError(null)
  }

  async function handleEditTx(e) {
    e.preventDefault()
    if (!editTx) return
    try {
      setActionLoading(true)
      setActionError(null)
      await api(`/transactions/${editTx.id}`, {
        method: 'PUT',
        body: {
          date: txDate,
          description: txDesc.trim(),
          merchant: txMerchant.trim() || null,
          amount: txAmount,
          type: txType,
          account_id: txAccountId ? Number(txAccountId) : null,
          category_id: txCategoryId ? Number(txCategoryId) : null,
        },
      })
      toast.success('Transaction updated')
      setEditTx(null)
      fetchTransactions()
    } catch (err) {
      setActionError(err.message || 'Failed to update transaction')
    } finally {
      setActionLoading(false)
    }
  }

  function handleOpenCategoryCorrection(tx) {
    setCategoryCorrectionTx(tx)
    setNewCategoryId(tx.category_id ? String(tx.category_id) : '')
    setApplyToFuture(false)
    setActionError(null)
  }

  async function handleCategoryCorrectionSubmit(e) {
    e.preventDefault()
    if (!categoryCorrectionTx) return
    try {
      setActionLoading(true)
      await api(`/transactions/${categoryCorrectionTx.id}/category`, {
        method: 'PATCH',
        body: {
          category_id: newCategoryId ? Number(newCategoryId) : null,
          apply_to_future: applyToFuture,
        },
      })
      toast.success(applyToFuture ? 'Category updated and rule saved' : 'Category updated')
      setCategoryCorrectionTx(null)
      fetchTransactions()
    } catch (err) {
      setActionError(err.message || 'Failed to update category')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTx) return
    try {
      setActionLoading(true)
      await api(`/transactions/${deleteTx.id}?delete_paired_transfer=true`, {
        method: 'DELETE',
      })
      toast.success('Transaction deleted')
      setDeleteTx(null)
      fetchTransactions()
    } catch (err) {
      toast.error(err.message || 'Failed to delete transaction')
      setDeleteTx(null)
    } finally {
      setActionLoading(false)
    }
  }

  const accountMap = accounts.reduce((acc, a) => {
    acc[a.id] = a.name
    return acc
  }, {})

  return (
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-5">
        {/* Page Header */}
        <PageHeader
          title="Transactions"
          description="Search, filter, categorize, and reconcile your normalized transaction ledger."
          badge={<Badge variant="neutral">{total} recorded</Badge>}
          actions={
            <>
              <Button variant="secondary" onClick={() => handleOpenAdd('transfer')}>
                <TransactionsIcon className="w-4 h-4 text-[#047857]" />
                <span>Account Transfer</span>
              </Button>
              <Button onClick={() => handleOpenAdd('manual')}>
                <PlusIcon className="w-4 h-4" />
                <span>Add Transaction</span>
              </Button>
            </>
          }
        />

        {/* Filter Bar */}
        <FilterBar className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="tx-filter-search" className="block text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-1">
                Search
              </label>
              <div className="relative">
                <SearchIcon className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="tx-filter-search"
                  type="text"
                  placeholder="Description or merchant..."
                  value={search}
                  onChange={(e) => handleFilterChange(setSearch, e.target.value)}
                  className="pl-9 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tx-filter-account" className="block text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-1">
                Account
              </label>
              <Select
                id="tx-filter-account"
                value={selectedAccount}
                onChange={(e) => handleFilterChange(setSelectedAccount, e.target.value)}
                className="py-1.5 text-xs"
              >
                <option value="">All Accounts</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor="tx-filter-category" className="block text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-1">
                Category
              </label>
              <Select
                id="tx-filter-category"
                value={selectedCategory}
                onChange={(e) => handleFilterChange(setSelectedCategory, e.target.value)}
                className="py-1.5 text-xs"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor="tx-filter-type" className="block text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-1">
                Type
              </label>
              <Select
                id="tx-filter-type"
                value={selectedType}
                onChange={(e) => handleFilterChange(setSelectedType, e.target.value)}
                className="py-1.5 text-xs"
              >
                <option value="">All Types</option>
                <option value="debit">Debits (Spend)</option>
                <option value="credit">Credits (Income)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E4E7EC]">
            <div>
              <label htmlFor="tx-filter-from" className="block text-[11px] font-medium text-[#667085] mb-1">
                From Date
              </label>
              <Input
                id="tx-filter-from"
                type="date"
                value={startDate}
                onChange={(e) => handleFilterChange(setStartDate, e.target.value)}
                className="py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="tx-filter-to" className="block text-[11px] font-medium text-[#667085] mb-1">
                To Date
              </label>
              <Input
                id="tx-filter-to"
                type="date"
                value={endDate}
                onChange={(e) => handleFilterChange(setEndDate, e.target.value)}
                className="py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="tx-filter-sort" className="block text-[11px] font-medium text-[#667085] mb-1">
                Sort By
              </label>
              <Select
                id="tx-filter-sort"
                value={sortBy}
                onChange={(e) => handleFilterChange(setSortBy, e.target.value)}
                className="py-1.5 text-xs"
              >
                <option value="date">Date</option>
                <option value="amount">Amount</option>
              </Select>
            </div>
            <div>
              <label htmlFor="tx-filter-order" className="block text-[11px] font-medium text-[#667085] mb-1">
                Order
              </label>
              <Select
                id="tx-filter-order"
                value={sortOrder}
                onChange={(e) => handleFilterChange(setSortOrder, e.target.value)}
                className="py-1.5 text-xs"
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </Select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-2 border-t border-[#E4E7EC]">
              <span className="text-xs text-[#667085]">
                Showing filtered results ({total} match{total === 1 ? '' : 'es'})
              </span>
              <Button variant="ghost" size="sm" onClick={handleClearFilters}>
                <XIcon className="w-3.5 h-3.5" />
                <span>Clear Filters</span>
              </Button>
            </div>
          )}
        </FilterBar>

        {error && <ErrorPanel message={error} />}

        {/* Ledger Content */}
        {loading ? (
          <DataTable>
            <div className="p-5 space-y-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <SkeletonBlock key={i} className="h-11 w-full" />
              ))}
            </div>
          </DataTable>
        ) : transactions.length === 0 ? (
          <DataTable>
            <EmptyPanel
              icon={<TransactionsIcon className="w-5 h-5" />}
              title="No transactions match"
              description={
                hasActiveFilters
                  ? 'No ledger entries matched your current search or date filters. Try clearing active filters.'
                  : 'Add a manual transaction or import a bank statement to populate your ledger.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" onClick={handleClearFilters}>Clear Filters</Button>
                ) : (
                  <Button onClick={() => handleOpenAdd('manual')}>+ Add Transaction</Button>
                )
              }
            />
          </DataTable>
        ) : (
          <>
            {/* Mobile & Tablet Compact Cards (< lg) */}
            <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {transactions.map((tx) => {
                const isCredit = tx.type === 'credit'
                const isTransfer = Boolean(tx.transfer_group_id)
                const isOverlap = Boolean(tx.import_metadata?.is_overlap)
                const catMeta = getCategoryMeta(tx.category)

                return (
                  <div
                    key={tx.id}
                    className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-xl p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${catMeta.badgeClass}`}>
                          <CategoryIcon category={tx.category} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#172B26] truncate">{tx.description}</p>
                          <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
                            {tx.date} · {tx.account_id ? accountMap[tx.account_id] || 'Account' : 'Unassigned'}
                          </p>
                        </div>
                      </div>
                      <span className={`text-sm font-semibold tabular-nums shrink-0 ${isCredit ? 'text-[#047857]' : 'text-[#172B26]'}`}>
                        {isCredit ? '+' : '−'}{formatINR(tx.amount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E7EC]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenCategoryCorrection(tx)}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-medium ${catMeta.badgeClass}`}
                        >
                          <span>{tx.category}</span>
                          <PencilIcon className="w-2.5 h-2.5 opacity-70" />
                        </button>
                        {isTransfer && <Badge variant="info">Transfer</Badge>}
                        {isOverlap && <Badge variant="warning">Overlap Duplicate</Badge>}
                        {tx.import_metadata?.is_user_override && <Badge variant="primary">User</Badge>}
                        {tx.import_metadata?.categorization_method === 'user_rule' && <Badge variant="info">Rule</Badge>}
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(tx)}
                          className="text-[#667085] hover:text-[#172B26] font-medium px-2 py-1 rounded-md hover:bg-[#F6F8FA]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTx(tx)}
                          className="text-[#DC2626] hover:bg-[#FEF2F2] font-medium px-2 py-1 rounded-md"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Desktop Clean SaaS Table (>= lg) */}
            <DataTable className="hidden lg:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F9FAFB] border-b border-[#E4E7EC]">
                    <tr className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Transaction</th>
                      <th className="py-2.5 px-3">Account</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EC] text-sm">
                    {transactions.map((tx) => {
                      const isCredit = tx.type === 'credit'
                      const isTransfer = Boolean(tx.transfer_group_id)
                      const isOverlap = Boolean(tx.import_metadata?.is_overlap)
                      const catMeta = getCategoryMeta(tx.category)

                      return (
                        <tr key={tx.id} className="hover:bg-[#F6F8FA] transition-colors">
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs text-[#667085] tabular-nums">
                            {tx.date}
                          </td>

                          <td className="py-2.5 px-3 max-w-[210px] xl:max-w-sm">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-medium text-[#172B26] truncate max-w-[190px] xl:max-w-[290px]" title={tx.description}>
                                {tx.description}
                              </span>
                              {isTransfer && <Badge variant="info">Transfer</Badge>}
                              {isOverlap && <Badge variant="warning">Overlap Duplicate</Badge>}
                            </div>
                            {tx.merchant && (
                              <p className="text-xs text-[#667085] mt-0.5 capitalize truncate">{tx.merchant}</p>
                            )}
                          </td>

                          <td className="py-2.5 px-3 whitespace-nowrap text-xs text-[#475467] max-w-[140px] truncate">
                            {tx.account_id ? accountMap[tx.account_id] || 'Account' : '—'}
                          </td>

                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenCategoryCorrection(tx)}
                                title="Click to change category"
                                className={`inline-flex items-center gap-1.5 border px-2 py-0.5 rounded-md text-xs font-medium transition-opacity hover:opacity-85 ${catMeta.badgeClass}`}
                              >
                                <CategoryIcon category={tx.category} className="w-3 h-3" />
                                <span>{tx.category}</span>
                                <PencilIcon className="w-2.5 h-2.5 opacity-60" />
                              </button>
                              {tx.import_metadata?.is_user_override && (
                                <Badge variant="primary">User</Badge>
                              )}
                              {tx.import_metadata?.categorization_method === 'user_rule' && (
                                <Badge variant="info">Rule</Badge>
                              )}
                            </div>
                          </td>

                          <td
                            className={`py-2.5 px-3 whitespace-nowrap text-right font-semibold tabular-nums ${
                              isCredit ? 'text-[#047857]' : 'text-[#172B26]'
                            }`}
                          >
                            {isCredit ? '+' : '−'}{formatINR(tx.amount)}
                          </td>

                          <td className="py-2.5 px-3 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(tx)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#667085] hover:text-[#172B26] px-2 py-1 rounded-md hover:bg-[#E4E7EC]/50 transition-colors"
                              >
                                <PencilIcon className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTx(tx)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] px-2 py-1 rounded-md transition-colors"
                              >
                                <TrashIcon className="w-3 h-3" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </DataTable>

            {/* Pagination Footer */}
            <div className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#667085] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div>
                Showing <span className="font-semibold text-[#172B26] tabular-nums">{transactions.length}</span> of{' '}
                <span className="font-semibold text-[#172B26] tabular-nums">{total}</span> transactions
              </div>
              <div className="flex items-center gap-2.5 whitespace-nowrap">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="tabular-nums">
                  Page <span className="font-semibold text-[#172B26]">{page}</span> of{' '}
                  <span className="font-semibold text-[#172B26]">{pages}</span>
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add Transaction / Internal Transfer Slide-over Drawer */}
      <Drawer
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={addTab === 'transfer' ? 'Record Account Transfer' : 'Add Transaction'}
        subtitle={
          addTab === 'transfer'
            ? 'Move funds between two accounts cleanly without inflating income or expenses.'
            : 'Record a manual debit or credit transaction on an account ledger.'
        }
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex rounded-lg bg-[#F6F8FA] p-1 border border-[#E4E7EC] text-xs font-medium">
            <button
              type="button"
              onClick={() => { setAddTab('manual'); setActionError(null) }}
              className={`flex-1 py-1.5 rounded-md transition-colors ${
                addTab === 'manual' ? 'bg-[#FFFFFF] text-[#172B26] shadow-xs font-semibold' : 'text-[#667085] hover:text-[#172B26]'
              }`}
            >
              Manual Transaction
            </button>
            <button
              type="button"
              onClick={() => { setAddTab('transfer'); setActionError(null) }}
              className={`flex-1 py-1.5 rounded-md transition-colors ${
                addTab === 'transfer' ? 'bg-[#FFFFFF] text-[#172B26] shadow-xs font-semibold' : 'text-[#667085] hover:text-[#172B26]'
              }`}
            >
              Account Transfer
            </button>
          </div>

          {actionError && <ErrorPanel message={actionError} />}

          {addTab === 'manual' ? (
            <form onSubmit={handleCreateTx} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <FieldGroup label="Date" htmlFor="add-tx-date" required>
                  <Input id="add-tx-date" type="date" required value={txDate} onChange={(e) => setTxDate(e.target.value)} />
                </FieldGroup>
                <FieldGroup label="Type" htmlFor="add-tx-type" required>
                  <Select id="add-tx-type" value={txType} onChange={(e) => setTxType(e.target.value)}>
                    <option value="debit">Debit (Expense)</option>
                    <option value="credit">Credit (Income)</option>
                  </Select>
                </FieldGroup>
              </div>

              <FieldGroup label="Description" htmlFor="add-tx-desc" required>
                <Input
                  id="add-tx-desc"
                  type="text"
                  required
                  placeholder="e.g. Swiggy, Netflix, Salary"
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                />
              </FieldGroup>

              <div className="grid grid-cols-2 gap-3">
                <FieldGroup label="Amount (₹)" htmlFor="add-tx-amount" required>
                  <Input
                    id="add-tx-amount"
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                  />
                </FieldGroup>
                <FieldGroup label="Merchant" htmlFor="add-tx-merchant">
                  <Input
                    id="add-tx-merchant"
                    type="text"
                    placeholder="Optional"
                    value={txMerchant}
                    onChange={(e) => setTxMerchant(e.target.value)}
                  />
                </FieldGroup>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FieldGroup label="Account" htmlFor="add-tx-account">
                  <Select id="add-tx-account" value={txAccountId} onChange={(e) => setTxAccountId(e.target.value)}>
                    <option value="">Unassigned</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </Select>
                </FieldGroup>
                <FieldGroup label="Category" htmlFor="add-tx-category">
                  <Select id="add-tx-category" value={txCategoryId} onChange={(e) => setTxCategoryId(e.target.value)}>
                    <option value="">Auto-categorize</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </FieldGroup>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E4E7EC]">
                <Button variant="secondary" onClick={() => setAddModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={actionLoading}>
                  {actionLoading ? 'Saving...' : 'Add Transaction'}
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleCreateTransfer} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <FieldGroup label="From Account" htmlFor="tr-from" required>
                  <Select id="tr-from" required value={transferFromId} onChange={(e) => setTransferFromId(e.target.value)}>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </Select>
                </FieldGroup>
                <FieldGroup label="To Account" htmlFor="tr-to" required>
                  <Select id="tr-to" required value={transferToId} onChange={(e) => setTransferToId(e.target.value)}>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </Select>
                </FieldGroup>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FieldGroup label="Amount (₹)" htmlFor="tr-amount" required>
                  <Input
                    id="tr-amount"
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                  />
                </FieldGroup>
                <FieldGroup label="Date" htmlFor="tr-date" required>
                  <Input id="tr-date" type="date" required value={transferDate} onChange={(e) => setTransferDate(e.target.value)} />
                </FieldGroup>
              </div>

              <FieldGroup label="Note / Description" htmlFor="tr-desc">
                <Input
                  id="tr-desc"
                  type="text"
                  placeholder="e.g. Credit Card settlement"
                  value={transferDesc}
                  onChange={(e) => setTransferDesc(e.target.value)}
                />
              </FieldGroup>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E4E7EC]">
                <Button variant="secondary" onClick={() => setAddModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={actionLoading}>
                  {actionLoading ? 'Transferring...' : 'Execute Transfer'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </Drawer>

      {/* Edit Transaction Drawer */}
      <Drawer
        open={Boolean(editTx)}
        onClose={() => setEditTx(null)}
        title="Edit Transaction"
        subtitle={editTx ? editTx.description : ''}
        maxWidth="max-w-md"
      >
        {editTx && (
          <form onSubmit={handleEditTx} className="space-y-4">
            {actionError && <ErrorPanel message={actionError} />}

            <div className="grid grid-cols-2 gap-3">
              <FieldGroup label="Date" htmlFor="edit-tx-date" required>
                <Input id="edit-tx-date" type="date" required value={txDate} onChange={(e) => setTxDate(e.target.value)} />
              </FieldGroup>
              <FieldGroup label="Type" htmlFor="edit-tx-type" required>
                <Select id="edit-tx-type" value={txType} onChange={(e) => setTxType(e.target.value)}>
                  <option value="debit">Debit (Expense)</option>
                  <option value="credit">Credit (Income)</option>
                </Select>
              </FieldGroup>
            </div>

            <FieldGroup label="Description" htmlFor="edit-tx-desc" required>
              <Input id="edit-tx-desc" type="text" required value={txDesc} onChange={(e) => setTxDesc(e.target.value)} />
            </FieldGroup>

            <div className="grid grid-cols-2 gap-3">
              <FieldGroup label="Amount (₹)" htmlFor="edit-tx-amount" required>
                <Input
                  id="edit-tx-amount"
                  type="number"
                  step="0.01"
                  required
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                />
              </FieldGroup>
              <FieldGroup label="Merchant" htmlFor="edit-tx-merchant">
                <Input id="edit-tx-merchant" type="text" value={txMerchant} onChange={(e) => setTxMerchant(e.target.value)} />
              </FieldGroup>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldGroup label="Account" htmlFor="edit-tx-account">
                <Select id="edit-tx-account" value={txAccountId} onChange={(e) => setTxAccountId(e.target.value)}>
                  <option value="">Unassigned</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </Select>
              </FieldGroup>
              <FieldGroup label="Category" htmlFor="edit-tx-category">
                <Select id="edit-tx-category" value={txCategoryId} onChange={(e) => setTxCategoryId(e.target.value)}>
                  <option value="">Keep current</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
              </FieldGroup>
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E4E7EC]">
              <Button variant="secondary" onClick={() => setEditTx(null)}>Cancel</Button>
              <Button type="submit" disabled={actionLoading}>
                {actionLoading ? 'Updating...' : 'Update Transaction'}
              </Button>
            </div>
          </form>
        )}
      </Drawer>

      {/* Quick Category Correction Modal */}
      <Modal
        open={Boolean(categoryCorrectionTx)}
        onClose={() => setCategoryCorrectionTx(null)}
        title="Quick Category Correction"
        subtitle={categoryCorrectionTx ? categoryCorrectionTx.description : ''}
        maxWidth="max-w-sm"
      >
        {categoryCorrectionTx && (
          <form onSubmit={handleCategoryCorrectionSubmit} className="space-y-4">
            {actionError && <ErrorPanel message={actionError} />}

            <FieldGroup label="Select Category" htmlFor="quick-cat-select" required>
              <Select
                id="quick-cat-select"
                required
                value={newCategoryId}
                onChange={(e) => setNewCategoryId(e.target.value)}
              >
                <option value="">Choose Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.category_type})
                  </option>
                ))}
              </Select>
            </FieldGroup>

            <label className="flex items-start gap-2.5 cursor-pointer rounded-lg border border-[#E4E7EC] bg-[#F6F8FA] p-3 text-xs text-[#172B26]">
              <input
                type="checkbox"
                checked={applyToFuture}
                onChange={(e) => setApplyToFuture(e.target.checked)}
                className="mt-0.5 rounded border-[#E4E7EC] text-[#047857] focus:ring-[#047857]"
              />
              <span>
                <span className="font-semibold block">Apply to future imports</span>
                <span className="text-[11px] text-[#667085] block mt-0.5">
                  Create a persistent rule for &ldquo;{categoryCorrectionTx.merchant || categoryCorrectionTx.description.slice(0, 24)}&rdquo;
                </span>
              </span>
            </label>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E7EC]">
              <Button variant="secondary" size="sm" onClick={() => setCategoryCorrectionTx(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={actionLoading}>
                {actionLoading ? 'Saving...' : 'Apply Category'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTx)}
        title="Delete Transaction"
        message={
          deleteTx
            ? `Are you sure you want to delete '${deleteTx.description}' for ${formatINR(deleteTx.amount)}? ${
                deleteTx.transfer_group_id
                  ? 'This transaction is part of a paired transfer; both legs will be removed.'
                  : 'This action cannot be undone.'
              }`
            : ''
        }
        danger
        confirmLabel={actionLoading ? 'Deleting...' : 'Delete'}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTx(null)}
      />
    </AppShell>
  )
}
