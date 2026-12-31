import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../api'
import AppShell from '../components/AppShell'
import { CategoriesIcon, PencilIcon, PlusIcon, TrashIcon } from '../components/Icons'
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
  Modal,
  PageHeader,
  Select,
  SkeletonBlock,
  SurfaceCard,
} from '../components/ds'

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

  const [catModalOpen, setCatModalOpen] = useState(false)
  const [editingCat, setEditingCat] = useState(null)
  const [catName, setCatName] = useState('')
  const [catType, setCatType] = useState('expense')
  const [catIcon, setCatIcon] = useState('')
  const [catColor, setCatColor] = useState('#047857')
  const [catSaving, setCatSaving] = useState(false)
  const [catError, setCatError] = useState(null)
  const [deleteCatTarget, setDeleteCatTarget] = useState(null)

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
    setCatColor('#047857')
    setCatError(null)
    setCatModalOpen(true)
  }

  function openEditCategory(cat) {
    setEditingCat(cat)
    setCatName(cat.name)
    setCatType(cat.category_type || 'expense')
    setCatIcon(cat.icon || '')
    setCatColor(cat.color || '#047857')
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
    <AppShell surface="light">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <PageHeader
          title="Categories & Auto-Rules"
          description="Manage custom spending categories and persistent merchant categorization rules."
          actions={
            <>
              <Button variant="secondary" onClick={openCreateRule}>
                <PlusIcon className="w-4 h-4" />
                <span>Add Auto-Rule</span>
              </Button>
              <Button onClick={openCreateCategory}>
                <PlusIcon className="w-4 h-4" />
                <span>New Category</span>
              </Button>
            </>
          }
        />

        {error && (
          <ErrorPanel
            message={error}
            action={<Button size="sm" variant="secondary" onClick={loadData}>Retry</Button>}
          />
        )}

        {loading ? (
          <div className="space-y-4">
            <SkeletonBlock className="h-40" />
            <SkeletonBlock className="h-40" />
          </div>
        ) : (
          <div className="space-y-6">
            <SurfaceCard title={`Custom Categories (${customCategories.length})`}>
              {customCategories.length === 0 ? (
                <EmptyPanel
                  icon={<CategoriesIcon className="w-5 h-5" />}
                  title="No Custom Categories Yet"
                  description="Create your own categories tailored to personal hobbies, side businesses, or specific expenses."
                  action={<Button size="sm" onClick={openCreateCategory}>+ Create Custom Category</Button>}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {customCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="p-3.5 bg-[#F6F8FA] rounded-lg border border-[#E4E7EC] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color || '#047857' }}
                          />
                          <span className="text-sm font-semibold text-[#172B26] truncate">
                            {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                          </span>
                        </div>
                        <span className="text-[11px] uppercase tracking-wider text-[#667085] capitalize mt-0.5 block">
                          {cat.category_type}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <IconButton label={`Edit category ${cat.name}`} onClick={() => openEditCategory(cat)}>
                          <PencilIcon className="w-3.5 h-3.5" />
                        </IconButton>
                        <IconButton
                          label={`Delete category ${cat.name}`}
                          variant="danger-outline"
                          className="border-0"
                          onClick={() => setDeleteCatTarget(cat)}
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </IconButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>

            <SurfaceCard title={`Auto-Categorization Rules (${rules.length})`}>
              {rules.length === 0 ? (
                <EmptyPanel
                  icon={<CategoriesIcon className="w-5 h-5" />}
                  title="No Custom Rules Defined"
                  description="Rules automatically categorize matching descriptions on future statement uploads. Add a rule or check 'Apply to future imports' when editing a transaction."
                  action={<Button size="sm" onClick={openCreateRule}>+ Create Rule</Button>}
                />
              ) : (
                <div className="divide-y divide-[#E4E7EC] border border-[#E4E7EC] rounded-lg overflow-hidden">
                  {rules.map((rule) => (
                    <div
                      key={rule.id}
                      className="px-4 py-3 bg-[#FFFFFF] hover:bg-[#F6F8FA] flex flex-wrap items-center justify-between gap-3 transition-colors"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="text-xs font-mono bg-[#E7F5EE] text-[#064E3B] px-2 py-0.5 rounded border border-[#047857]/20">
                            {rule.pattern}
                          </code>
                          <span className="text-[#667085] text-xs">→</span>
                          <span className="text-sm font-semibold text-[#172B26]">{rule.category_name}</span>
                        </div>
                        <p className="text-[11px] text-[#667085] mt-1">
                          Match: {rule.match_type} · Priority: {rule.priority}
                        </p>
                      </div>
                      <Button
                        variant="danger-outline"
                        size="sm"
                        aria-label={`Delete rule ${rule.pattern}`}
                        onClick={() => setDeleteRuleTarget(rule)}
                      >
                        Delete
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>

            <SurfaceCard title={`Built-in System Categories (${systemCategories.length})`}>
              <div className="flex flex-wrap gap-2">
                {systemCategories.map((cat) => (
                  <Badge key={cat.id} variant="neutral" className="px-2.5 py-1 text-xs">
                    <span>{cat.name}</span>
                    <span className="text-[10px] text-[#98A2B3] capitalize">({cat.category_type})</span>
                  </Badge>
                ))}
              </div>
            </SurfaceCard>
          </div>
        )}
      </div>

      {/* Create / Edit Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Edit Custom Category' : 'New Custom Category'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          {catError && <ErrorPanel message={catError} />}
          <FieldGroup label="Category Name" htmlFor="cat-name" required>
            <Input
              id="cat-name"
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="e.g. Pet Care, Cloud Tools"
            />
          </FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Type" htmlFor="cat-type" required>
              <Select id="cat-type" value={catType} onChange={(e) => setCatType(e.target.value)}>
                {CATEGORY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </FieldGroup>
            <FieldGroup label="Icon (optional)" htmlFor="cat-icon">
              <Input
                id="cat-icon"
                type="text"
                value={catIcon}
                onChange={(e) => setCatIcon(e.target.value)}
                placeholder="e.g. 🐾"
              />
            </FieldGroup>
          </div>
          <FieldGroup label="Color Hex" htmlFor="cat-color">
            <Input
              id="cat-color"
              type="text"
              value={catColor}
              onChange={(e) => setCatColor(e.target.value)}
              placeholder="#047857"
            />
          </FieldGroup>
          <div className="pt-3 flex justify-end gap-2.5 border-t border-[#E4E7EC]">
            <Button variant="secondary" onClick={() => setCatModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={catSaving}>
              {catSaving ? 'Saving...' : 'Save Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Rule Modal */}
      <Modal
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        title="New Auto-Categorization Rule"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveRule} className="space-y-4">
          {ruleError && <ErrorPanel message={ruleError} />}
          <FieldGroup label="Merchant / Narration Pattern" htmlFor="rule-pattern" required>
            <Input
              id="rule-pattern"
              type="text"
              required
              minLength={2}
              value={rulePattern}
              onChange={(e) => setRulePattern(e.target.value)}
              placeholder="e.g. BLUE TOKAI"
            />
          </FieldGroup>
          <FieldGroup label="Assign Category" htmlFor="rule-category" required>
            <Select id="rule-category" value={ruleCategoryName} onChange={(e) => setRuleCategoryName(e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </Select>
          </FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Match Type" htmlFor="rule-match">
              <Select id="rule-match" value={ruleMatchType} onChange={(e) => setRuleMatchType(e.target.value)}>
                {MATCH_TYPES.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </Select>
            </FieldGroup>
            <FieldGroup label="Priority" htmlFor="rule-priority">
              <Input
                id="rule-priority"
                type="number"
                value={rulePriority}
                onChange={(e) => setRulePriority(e.target.value)}
              />
            </FieldGroup>
          </div>
          <div className="pt-3 flex justify-end gap-2.5 border-t border-[#E4E7EC]">
            <Button variant="secondary" onClick={() => setRuleModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={ruleSaving}>
              {ruleSaving ? 'Saving...' : 'Save Rule'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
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

      <ConfirmDialog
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
