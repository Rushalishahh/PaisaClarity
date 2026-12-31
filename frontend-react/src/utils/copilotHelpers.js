/**
 * Pure helpers for AI Copilot: human-readable tool labels, message splitting,
 * and safe Markdown AST parsing (no raw HTML injection).
 */

export const TOOL_LABELS = {
  get_spending_summary: 'Analyzed Income & Spending Ledger',
  get_category_breakdown: 'Computed Spending by Category',
  compare_spending_periods: 'Compared Spending Periods',
  get_monthly_cashflow: 'Retrieved Monthly Cash Flow History',
  get_account_summary: 'Checked Verified Account Balances',
  get_budget_status: 'Reviewed Monthly Budget Utilization',
  get_savings_goals: 'Checked Savings Goals Progress',
  get_recurring_payments: 'Analyzed Recurring Bills & Subscriptions',
  get_financial_alerts: 'Checked Active Financial Alerts',
  get_investment_summary: 'Reviewed Investment & Policy Holdings',
  get_spending_forecast: 'Computed Hybrid Spending Forecast',
  calculate_savings_projection: 'Calculated Savings Goal Timeline',
}

export function getHumanToolLabel(toolName) {
  return TOOL_LABELS[toolName] || 'Queried Verified Financial Data'
}

export function splitCopilotDisclaimer(content) {
  if (!content) return { body: '', disclaimer: '' }
  const parts = content.split(/\n+---\n+/)
  if (parts.length > 1) {
    const disclaimerRaw = parts.slice(1).join('\n').trim()
    const cleanDisclaimer = disclaimerRaw.replace(/^\*+|\*+$/g, '').trim()
    return { body: parts[0].trim(), disclaimer: cleanDisclaimer }
  }
  return { body: content, disclaimer: '' }
}

/**
 * Parse safe subset of Markdown into structured blocks:
 * heading | table | ul | ol | paragraph
 */
export function parseMarkdownBlocks(text) {
  if (!text) return []
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // Markdown Table detection: header | col | + separator | --- |
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?\s*[:\-| ]+\|\s*[:\-| ]*$/.test(lines[i + 1])
    ) {
      const splitCells = (rowStr) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim())

      const headers = splitCells(trimmed)
      i += 2
      const rows = []
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitCells(lines[i]))
        i += 1
      }
      blocks.push({ type: 'table', headers, rows })
      continue
    }

    // Heading (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/)
    if (headingMatch) {
      blocks.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2] })
      i += 1
      continue
    }

    // Unordered list (- or * or •)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''))
        i += 1
      }
      blocks.push({ type: 'ul', items })
      continue
    }

    // Ordered list (1. )
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
        i += 1
      }
      blocks.push({ type: 'ol', items })
      continue
    }

    // Paragraph (collect consecutive plain lines)
    const paraLines = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^#{1,3}\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !(
        lines[i].trim().includes('|') &&
        i + 1 < lines.length &&
        /^\s*\|?\s*[:\-| ]+\|\s*[:\-| ]*$/.test(lines[i + 1])
      )
    ) {
      paraLines.push(lines[i].trim())
      i += 1
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') })
  }

  return blocks
}

