import { useCallback, useEffect, useState } from 'react'
import AppShell from '../components/AppShell'
import { Card, ConfirmModal, EmptyState, Skeleton } from '../components/UI'
import { useToast } from '../components/ToastContext'
import { api, ApiError } from '../api'

const CATEGORY_TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'investment', label: 'Investment' },
]

const MATCH_TYPES = [
  { value: 'contains', label: 'Contains text' },
  { value: 'exact', label: 'Exact normalized match' },
  { value: 'regex', label: 'Regular expression (regex)' },
]

export default function Categories() {
  const toast = useToast()

  const [categories, setCategories] = useState([])
  const [rules, setRules] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false)
  const [editingCat, setEditingCat] = useState(null)
  const [catName, setCatName] = useState('')
  const [catType, setCatType] = useState('expense')
  const [catIcon, setCatIcon] = useState('')
  const [catColor, setCatColor] = useState('#7de3d1')
  const [catSaving, setCatSaving] = useState(false)
  const [catError, setCatError] = useState(null)
  const [deleteCatTarget, setDeleteCatTarget] = useState(null)

  // Rule modal state
  const [ruleModalOpen, setRuleModalOpen] = useState(false)
  const [rulePattern, setRulePattern] = useState('')
  const [ruleCategoryName, setRuleCategoryName] = useState('Food')
  const [ruleMatchType, setRuleMatchType] = useState('contains')
  const [rulePriority, setRulePriority] = useState('10')
  const [ruleSaving, setRuleSaving] = useState(false)
  const [ruleError, setRuleError] = useState(null)
  const [deleteRuleTarget, setDeleteRuleTarget] = useState(null)

  const loadData = useCallback(async () => {
    try {
      setError(null)
      const [catsRes, rulesRes] = await Promise.all([
        api('/categories'),
        api('/categories/rules'),
      ])
      setCategories(catsRes || [])
      setRules(rulesRes || [])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load categories and rules')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let ignore = false
    Promise.all([api('/categories'), api('/categories/rules')])
      .then(([catsRes, rulesRes]) => {
        if (!ignore) {
          setError(null)
          setCategories(catsRes || [])
          setRules(rulesRes || [])
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof ApiError ? err.message : 'Failed to load categories and rules')
          setLoading(false)
        }
      })
    return () => {
      ignore = true
    }
  }, [])

  const customCategories = categories.filter((c) => !c.is_system)
  const systemCategories = categories.filter((c) => c.is_system)

  function openCreateCategory() {
    setEditingCat(null)
    setCatName('')
    setCatType('expense')
    setCatIcon('')
    setCatColor('#7de3d1')
    setCatError(null)
    setCatModalOpen(true)
  }

  function openEditCategory(cat) {
    setEditingCat(cat)
    setCatName(cat.name)
    setCatType(cat.category_type || 'expense')
    setCatIcon(cat.icon || '')
    setCatColor(cat.color || '#7de3d1')
    setCatError(null)
    setCatModalOpen(true)
  }

  async function handleSaveCategory(e) {
    e.preventDefault()
    try {
      setCatSaving(true)
      setCatError(null)
      const payload = {
        name: catName.trim(),
        category_type: catType,
        icon: catIcon.trim() || null,
        color: catColor.trim() || null,
      }
      if (editingCat) {
        await api(`/categories/${editingCat.id}`, { method: 'PUT', body: payload })
        toast.success('Category updated')
      } else {
        await api('/categories', { method: 'POST', body: payload })
        toast.success('Custom category created')
      }
      setCatModalOpen(false)
      loadData()
    } catch (err) {
      setCatError(err instanceof ApiError ? err.message : 'Failed to save category')
    } finally {
      setCatSaving(false)
    }
  }

  async function handleDeleteCategory() {
    if (!deleteCatTarget) return
    try {
      await api(`/categories/${deleteCatTarget.id}`, { method: 'DELETE' })
      toast.success('Category deleted')
      setDeleteCatTarget(null)
      loadData()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to delete category')
      setDeleteCatTarget(null)
    }
  }

  function openCreateRule() {
    setRulePattern('')
    setRuleCategoryName(categories[0]?.name || 'Food')
    setRuleMatchType('contains')
    setRulePriority('10')
    setRuleError(null)
    setRuleModalOpen(true)
  }

  async function handleSaveRule(e) {
    e.preventDefault()
    try {
      setRuleSaving(true)
      setRuleError(null)
      await api('/categories/rules', {
        method: 'POST',
        body: {
          pattern: rulePattern.trim(),
          category_name: ruleCategoryName,
          match_type: ruleMatchType,
          priority: Number(rulePriority) || 10,
        },
      })
      toast.success('Categorization rule saved')
      setRuleModalOpen(false)
      loadData()
    } catch (err) {
      setRuleError(err instanceof ApiError ? err.message : 'Failed to create rule')
    } finally {
      setRuleSaving(false)
    }
  }

  async function handleDeleteRule() {
    if (!deleteRuleTarget) return
    try {
      await api(`/categories/rules/${deleteRuleTarget.id}`, { method: 'DELETE' })
      toast.success('Categorization rule deleted')
      setDeleteRuleTarget(null)
      loadData()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to delete rule')
      setDeleteRuleTarget(null)
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Categories &amp; Auto-Rules</h1>
            <p className="text-sm text-gray-400 mt-1">
              Manage custom spending categories and persistent merchant categorization rules.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={openCreateRule}
              className="px-3.5 py-2 bg-navy-light text-mint border border-mint/30 font-semibold text-xs rounded-xl hover:bg-mint/10 transition-colors"
            >
              + Add Auto-Rule
            </button>
            <button
              onClick={openCreateCategory}
              className="px-4 py-2 bg-mint hover:bg-mint-dark text-navy font-semibold text-sm rounded-xl transition-colors shadow-sm"
            >
              + New Category
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-coral/10 border border-coral/30 rounded-xl text-coral text-sm flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadData} className="underline font-semibold text-xs ml-3">Retry</button>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Custom Categories */}
            <Card title={`Custom Categories (${customCategories.length})`}>
              {customCategories.length === 0 ? (
                <EmptyState
                  title="No Custom Categories Yet"
                  description="Create your own categories tailored to personal hobbies, side businesses, or specific expenses."
                  action={
                    <button
                      onClick={openCreateCategory}
                      className="px-4 py-2 bg-mint text-navy font-semibold text-xs rounded-xl"
                    >
                      + Create Custom Category
                    </button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {customCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="p-3.5 bg-navy rounded-xl border border-gray-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color || '#7de3d1' }}
                          />
                          <span className="text-sm font-semibold text-white truncate">
                            {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                          </span>
                        </div>
                        <span className="text-[11px] uppercase tracking-wider text-gray-400 capitalize mt-0.5 block">
                          {cat.category_type}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        <button
                          onClick={() => openEditCategory(cat)}
                          className="text-gray-300 hover:text-white"
                          aria-label={`Edit category ${cat.name}`}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setDeleteCatTarget(cat)}
                          className="text-coral hover:text-coral-dark font-medium"
                          aria-label={`Delete category ${cat.name}`}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Categorization Rules */}
            <Card title={`Auto-Categorization Rules (${rules.length})`}>
              {rules.length === 0 ? (
                <EmptyState
                  title="No Custom Rules Defined"
                  description="Rules automatically categorize matching descriptions on future statement uploads. Add a rule or check 'Apply to future imports' when editing a transaction."
                  action={
                    <button
                      onClick={openCreateRule}
                      className="px-4 py-2 bg-mint text-navy font-semibold text-xs rounded-xl"
                    >
                      + Create Rule
                    </button>
                  }
                />
              ) : (
                <div className="space-y-2">
                  {rules.map((rule) => (
                    <div
                      key={rule.id}
                      className="p-3.5 bg-navy rounded-xl border border-gray-800 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="text-xs font-mono bg-navy-light text-mint px-2 py-0.5 rounded border border-gray-700">
                            {rule.pattern}
                          </code>
                          <span className="text-gray-400 text-xs">→</span>
                          <span className="text-sm font-semibold text-white">{rule.category_name}</span>
                        </div>
                        <p className="text-[11px] text-gray-400 mt-1">
                          Match: {rule.match_type} · Priority: {rule.priority}
                        </p>
                      </div>
                      <button
                        onClick={() => setDeleteRuleTarget(rule)}
                        className="text-coral hover:text-coral-dark text-xs font-medium"
                        aria-label={`Delete rule ${rule.pattern}`}
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* System Categories Reference */}
            <Card title={`Built-in System Categories (${systemCategories.length})`}>
              <div className="flex flex-wrap gap-2">
                {systemCategories.map((cat) => (
                  <span
                    key={cat.id}
                    className="px-3 py-1 rounded-full bg-navy border border-gray-800 text-xs text-gray-300"
                  >
                    {cat.name}{' '}
                    <span className="text-[10px] text-gray-500 capitalize">({cat.category_type})</span>
                  </span>
                ))}
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Create / Edit Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-navy-light border border-gray-700 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-gray-800">
              <h3 className="text-lg font-bold text-white">
                {editingCat ? 'Edit Custom Category' : 'New Custom Category'}
              </h3>
              <button
                onClick={() => setCatModalOpen(false)}
                aria-label="Close category modal"
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="pt-4 space-y-4">
              {catError && (
                <div className="p-3 bg-coral/10 border border-coral/30 rounded-xl text-coral text-xs">
                  {catError}
                </div>
              )}
              <div>
                <label htmlFor="cat-name" className="block text-xs font-semibold text-gray-300 uppercase mb-1">
                  Category Name *
                </label>
                <input
                  id="cat-name"
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Pet Care, Cloud Tools"
                  className="w-full bg-navy border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-mint"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cat-type" className="block text-xs font-semibold text-gray-300 uppercase mb-1">
                    Type *
                  </label>
                  <select
                    id="cat-type"
                    value={catType}
                    onChange={(e) => setCatType(e.target.value)}
                    className="w-full bg-navy border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-mint"
                  >
                    {CATEGORY_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="cat-icon" className="block text-xs font-semibold text-gray-300 uppercase mb-1">
                    Icon (optional)
                  </label>
                  <input
                    id="cat-icon"
                    type="text"
                    value={catIcon}
                    onChange={(e) => setCatIcon(e.target.value)}
                    placeholder="e.g. 🐾"
                    className="w-full bg-navy border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-mint"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="cat-color" className="block text-xs font-semibold text-gray-300 uppercase mb-1">
                  Color Hex
                </label>
                <input
                  id="cat-color"
                  type="text"
                  value={catColor}
                  onChange={(e) => setCatColor(e.target.value)}
                  placeholder="#7de3d1"
                  className="w-full bg-navy border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-mint"
                />
              </div>
              <div className="pt-3 flex justify-end gap-3 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={catSaving}
                  className="px-5 py-2 bg-mint text-navy font-semibold text-sm rounded-xl hover:bg-mint-dark disabled:opacity-50"
                >
                  {catSaving ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Rule Modal */}
      {ruleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-navy-light border border-gray-700 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-gray-800">
              <h3 className="text-lg font-bold text-white">New Auto-Categorization Rule</h3>
              <button
                onClick={() => setRuleModalOpen(false)}
                aria-label="Close rule modal"
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveRule} className="pt-4 space-y-4">
              {ruleError && (
                <div className="p-3 bg-coral/10 border border-coral/30 rounded-xl text-coral text-xs">
                  {ruleError}
                </div>
              )}
              <div>
                <label htmlFor="rule-pattern" className="block text-xs font-semibold text-gray-300 uppercase mb-1">
                  Merchant / Narration Pattern *
                </label>
                <input
                  id="rule-pattern"
                  type="text"
                  required
                  minLength={2}
                  value={rulePattern}
                  onChange={(e) => setRulePattern(e.target.value)}
                  placeholder="e.g. BLUE TOKAI"
                  className="w-full bg-navy border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-mint"
                />
              </div>
              <div>
                <label htmlFor="rule-category" className="block text-xs font-semibold text-gray-300 uppercase mb-1">
                  Assign Category *
                </label>
                <select
                  id="rule-category"
                  value={ruleCategoryName}
                  onChange={(e) => setRuleCategoryName(e.target.value)}
                  className="w-full bg-navy border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-mint"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rule-match" className="block text-xs font-semibold text-gray-300 uppercase mb-1">
                    Match Type
                  </label>
                  <select
                    id="rule-match"
                    value={ruleMatchType}
                    onChange={(e) => setRuleMatchType(e.target.value)}
                    className="w-full bg-navy border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-mint"
                  >
                    {MATCH_TYPES.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rule-priority" className="block text-xs font-semibold text-gray-300 uppercase mb-1">
                    Priority
                  </label>
                  <input
                    id="rule-priority"
                    type="number"
                    value={rulePriority}
                    onChange={(e) => setRulePriority(e.target.value)}
                    className="w-full bg-navy border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-mint"
                  />
                </div>
              </div>
              <div className="pt-3 flex justify-end gap-3 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setRuleModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={ruleSaving}
                  className="px-5 py-2 bg-mint text-navy font-semibold text-sm rounded-xl hover:bg-mint-dark disabled:opacity-50"
                >
                  {ruleSaving ? 'Saving...' : 'Save Rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={deleteCatTarget !== null}
        title="Delete custom category?"
        message={
          deleteCatTarget
            ? `Delete "${deleteCatTarget.name}"? Existing transactions keep their historical category label.`
            : ''
        }
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteCategory}
        onCancel={() => setDeleteCatTarget(null)}
      />

      <ConfirmModal
        open={deleteRuleTarget !== null}
        title="Delete auto-categorization rule?"
        message={
          deleteRuleTarget
            ? `Stop automatically categorizing "${deleteRuleTarget.pattern}" as "${deleteRuleTarget.category_name}"?`
            : ''
        }
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteRule}
        onCancel={() => setDeleteRuleTarget(null)}
      />
    </AppShell>
  )
}
