/**
 * Category presentation metadata shared across Dashboard charts, Transactions
 * rows/cards, and AI Copilot tool visualizations.
 */

export const CATEGORY_META = {
  Food: { iconKey: 'utensils', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80', chartColor: '#D97706' },
  Groceries: { iconKey: 'shoppingBag', badgeClass: 'bg-[#E7F5EE] text-[#064E3B] border-[#047857]/20', chartColor: '#047857' },
  Rent: { iconKey: 'home', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200', chartColor: '#475569' },
  Bills: { iconKey: 'receipt', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200/80', chartColor: '#0284C7' },
  Transport: { iconKey: 'car', badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200/80', chartColor: '#4F46E5' },
  Shopping: { iconKey: 'tag', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200/80', chartColor: '#E11D48' },
  Entertainment: { iconKey: 'film', badgeClass: 'bg-violet-50 text-violet-800 border-violet-200/80', chartColor: '#7C3AED' },
  Health: { iconKey: 'heartPulse', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200/80', chartColor: '#059669' },
  Travel: { iconKey: 'plane', badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200/80', chartColor: '#0891B2' },
  Education: { iconKey: 'graduationCap', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200/80', chartColor: '#2563EB' },
  Investments: { iconKey: 'trendingUp', badgeClass: 'bg-[#E7F5EE] text-[#064E3B] border-[#047857]/25', chartColor: '#065F46' },
  Insurance: { iconKey: 'shieldCheck', badgeClass: 'bg-teal-50 text-teal-800 border-teal-200/80', chartColor: '#0D9488' },
  Transfers: { iconKey: 'arrowLeftRight', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200', chartColor: '#64748B' },
  Income: { iconKey: 'arrowDownLeft', badgeClass: 'bg-[#E7F5EE] text-[#047857] border-[#047857]/25', chartColor: '#047857' },
  'EMI & Loans': { iconKey: 'landmark', badgeClass: 'bg-red-50 text-red-800 border-red-200/80', chartColor: '#DC2626' },
  'Cash Withdrawal': { iconKey: 'banknote', badgeClass: 'bg-stone-100 text-stone-700 border-stone-200', chartColor: '#78716C' },
  Other: { iconKey: 'circleDot', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200', chartColor: '#94A3B8' },
}

const FALLBACK_COLORS = [
  '#047857', '#0284C7', '#D97706', '#4F46E5', '#E11D48', '#0D9488', '#7C3AED', '#475569',
]

export function getCategoryMeta(categoryName, index = 0) {
  if (categoryName && CATEGORY_META[categoryName]) {
    return CATEGORY_META[categoryName]
  }
  return {
    iconKey: 'tag',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    chartColor: FALLBACK_COLORS[index % FALLBACK_COLORS.length],
  }
}

