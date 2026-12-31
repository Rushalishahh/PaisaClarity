import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge, ProgressBar } from '../ds'
import { parseMarkdownBlocks } from '../../utils/copilotHelpers'
import { formatINR, formatINRCompact } from '../../utils/format'

/* Safe inline text renderer supporting **bold** and `code` spans (no innerHTML). */
function InlineMarkdown({ text }) {
  if (!text) return null
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return tokens.map((tok, idx) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#172B26]">
          {tok.slice(2, -2)}
        </strong>
      )
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code key={idx} className="rounded bg-[#F6F8FA] border border-[#E4E7EC] px-1 py-0.5 text-[12px] font-mono text-[#064E3B]">
          {tok.slice(1, -1)}
        </code>
      )
    }
    return <span key={idx}>{tok}</span>
  })
}

export function SafeMarkdown({ content }) {
  const blocks = parseMarkdownBlocks(content)
  if (blocks.length === 0) return null

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[#172B26]">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h4 key={idx} className="text-sm font-semibold text-[#172B26] pt-1">
              <InlineMarkdown text={block.text} />
            </h4>
          )
        }
        if (block.type === 'ul') {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1 text-[#172B26]">
              {block.items.map((item, k) => (
                <li key={k}><InlineMarkdown text={item} /></li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={idx} className="list-decimal pl-5 space-y-1 text-[#172B26]">
              {block.items.map((item, k) => (
                <li key={k}><InlineMarkdown text={item} /></li>
              ))}
            </ol>
          )
        }
        if (block.type === 'table') {
          return (
            <div key={idx} className="overflow-x-auto rounded-lg border border-[#E4E7EC] bg-[#FFFFFF]">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#F9FAFB] border-b border-[#E4E7EC]">
                  <tr>
                    {block.headers.map((h, hIdx) => (
                      <th key={hIdx} className="py-2 px-3 font-semibold text-[#667085] whitespace-nowrap">
                        <InlineMarkdown text={h} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[#F6F8FA]">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="py-2 px-3 text-[#172B26] tabular-nums">
                          <InlineMarkdown text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        return (
          <p key={idx}>
            <InlineMarkdown text={block.text} />
          </p>
        )
      })}
    </div>
  )
}

/* Structured visualizations rendered strictly from validated backend tool output */
export function ToolResultCard({ toolCall }) {
  const name = toolCall?.tool_name
  const res = toolCall?.result
  if (!name || !res || res.error) return null

  if (name === 'get_spending_summary') {
    if (res.total_income === undefined || res.total_expenses === undefined) {
      return null
    }
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F6F8FA] p-3.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-2.5">
          Verified Ledger Summary ({res.transaction_count ?? 0} transactions)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg p-2.5">
            <div className="text-[11px] text-[#667085]">Income</div>
            <div className="text-sm font-semibold text-[#047857] tabular-nums mt-0.5">{formatINR(res.total_income)}</div>
          </div>
          <div className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg p-2.5">
            <div className="text-[11px] text-[#667085]">Expenses</div>
            <div className="text-sm font-semibold text-[#172B26] tabular-nums mt-0.5">{formatINR(res.total_expenses)}</div>
          </div>
          <div className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg p-2.5">
            <div className="text-[11px] text-[#667085]">Net Cash Flow</div>
            <div className={`text-sm font-semibold tabular-nums mt-0.5 ${res.net_cash_flow >= 0 ? 'text-[#047857]' : 'text-[#DC2626]'}`}>
              {formatINR(res.net_cash_flow)}
            </div>
          </div>
          <div className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg p-2.5">
            <div className="text-[11px] text-[#667085]">Savings Rate</div>
            <div className="text-sm font-semibold text-[#172B26] tabular-nums mt-0.5">{res.savings_rate_pct}%</div>
          </div>
        </div>
      </div>
    )
  }

  if (name === 'get_category_breakdown' && Array.isArray(res.breakdown) && res.breakdown.length > 0) {
    const items = res.breakdown.slice(0, 6)
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F6F8FA] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
          <span>Top Expense Categories</span>
          <span className="tabular-nums text-[#172B26]">Total {formatINR(res.total_expense)}</span>
        </div>
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.category} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#172B26]">{item.category}</span>
                <span className="text-[#667085] tabular-nums">
                  {formatINR(item.amount)} ({item.percentage}%)
                </span>
              </div>
              <ProgressBar value={item.percentage} tone="primary" className="h-1.5" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (name === 'get_monthly_cashflow' && Array.isArray(res.history) && res.history.length > 0) {
    const data = res.history.slice(-6)
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-3.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-2">
          Monthly Cash Flow (Last {data.length} Months)
        </div>
        <ResponsiveContainer width="100%" height={150}>
          <BarChart data={data} margin={{ top: 4, right: 6, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
            <XAxis dataKey="month" tick={{ fill: '#667085', fontSize: 10 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fill: '#667085', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={formatINRCompact} />
            <Tooltip
              contentStyle={{ background: '#FFFFFF', border: '1px solid #E4E7EC', borderRadius: 8, fontSize: 11 }}
              formatter={(value, label) => [formatINR(value), label === 'income' ? 'Income' : 'Expenses']}
            />
            <Bar dataKey="income" fill="#047857" radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
            <Bar dataKey="expenses" fill="#E11D48" radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    )
  }

  if (name === 'get_account_summary' && Array.isArray(res.accounts)) {
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F6F8FA] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">Verified Account Balances</span>
          <span className="text-xs font-semibold text-[#047857] tabular-nums">
            Total {formatINR(res.total_liquid_verified_balance)}
          </span>
        </div>
        <div className="grid sm:grid-cols-2 gap-2">
          {res.accounts.slice(0, 6).map((acc) => (
            <div key={acc.id} className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-medium text-[#172B26] truncate">{acc.name}</div>
                <div className="text-[11px] text-[#667085] capitalize">{acc.type.replace('_', ' ')}</div>
              </div>
              <span className={`font-semibold tabular-nums shrink-0 ${(acc.verified_balance || 0) < 0 ? 'text-[#DC2626]' : 'text-[#172B26]'}`}>
                {acc.verified_balance === null ? 'Pending' : formatINR(acc.verified_balance)}
              </span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (name === 'get_budget_status' && res.has_budget) {
    const limit = res.total_budget_limit || res.total_allocated
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F6F8FA] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#172B26]">
            Budget {res.year}-{String(res.month).padStart(2, '0')}
          </span>
          <Badge variant={res.is_over_budget ? 'danger' : 'primary'}>
            {res.total_utilization_pct}% used
          </Badge>
        </div>
        <ProgressBar value={res.total_utilization_pct} tone={res.is_over_budget ? 'danger' : 'primary'} />
        <div className="flex justify-between text-xs text-[#667085] tabular-nums">
          <span>Spent: <strong className="text-[#172B26]">{formatINR(res.total_actual_spent)}</strong></span>
          <span>Limit: <strong className="text-[#172B26]">{formatINR(limit)}</strong></span>
        </div>
      </div>
    )
  }

  if (name === 'get_savings_goals' && Array.isArray(res.goals) && res.goals.length > 0) {
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F6F8FA] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
          <span>Savings Goals</span>
          <span className="text-[#047857] tabular-nums">{res.overall_progress_pct}% overall</span>
        </div>
        <div className="space-y-2">
          {res.goals.slice(0, 4).map((g) => (
            <div key={g.id} className="bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg p-2.5 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[#172B26]">{g.name}</span>
                <span className="text-[#667085] tabular-nums">
                  {formatINR(g.current_saved)} / {formatINR(g.target_amount)}
                </span>
              </div>
              <ProgressBar value={g.progress_percentage} tone="primary" className="h-1.5" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (name === 'get_recurring_payments' && Array.isArray(res.recurring_payments)) {
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F6F8FA] p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#172B26]">Recurring Commitments ({res.active_count})</span>
          <span className="font-semibold text-[#047857] tabular-nums">
            {formatINR(res.total_monthly_commitment)}/mo
          </span>
        </div>
        <div className="divide-y divide-[#E4E7EC] bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg">
          {res.recurring_payments.slice(0, 5).map((r) => (
            <div key={r.id} className="px-3 py-1.5 flex items-center justify-between text-xs">
              <span className="text-[#172B26] font-medium truncate">{r.name}</span>
              <span className="text-[#667085] tabular-nums shrink-0">{formatINR(r.amount)} ({r.frequency})</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (name === 'get_spending_forecast') {
    const unc = res.uncertainty_range
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F6F8FA] p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">Spending Forecast</span>
          <Badge variant="neutral">Hybrid Run-Rate</Badge>
        </div>
        {res.projected_month_end_total !== undefined && (
          <div className="text-lg font-semibold text-[#172B26] tabular-nums">
            {formatINR(res.projected_month_end_total)} projected month-end
          </div>
        )}
        {unc && (
          <div className="text-xs text-[#667085] tabular-nums">
            Expected range: <strong className="text-[#064E3B]">{formatINR(unc.lower_bound)} – {formatINR(unc.upper_bound)}</strong>
          </div>
        )}
        <p className="text-[11px] text-[#667085] pt-1.5 border-t border-[#E4E7EC] leading-relaxed">
          <b>Methodology:</b> Historical pace uses IQR outlier filtering to exclude one-off spikes; confirmed recurring bills are added as fixed dues.
        </p>
      </div>
    )
  }

  if (name === 'calculate_savings_projection' && res.months_to_goal !== undefined) {
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-[#E7F5EE] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <div className="font-semibold text-[#064E3B]">Savings Goal Projection</div>
          <div className="text-[#064E3B]/80 mt-0.5 tabular-nums">Target: {formatINR(res.goal_amount)} at {formatINR(res.monthly_contribution)}/mo</div>
        </div>
        <div className="text-right tabular-nums">
          <div className="text-sm font-semibold text-[#047857]">{res.months_to_goal} months</div>
          {res.projected_completion_date && <div className="text-[11px] text-[#064E3B]">Est. {res.projected_completion_date}</div>}
        </div>
      </div>
    )
  }

  return null
}

