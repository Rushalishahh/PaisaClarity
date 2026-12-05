import { useRef, useState } from 'react'
import { api, ApiError } from '../api'
import { useToast } from '../components/ToastContext'
import { AlertIcon, LockIcon, UploadIcon } from '../components/Icons'
import { Badge, Button, Modal, SurfaceCard } from '../components/ds'

const ACCEPTED_EXT = ['.csv', '.xlsx', '.xls', '.pdf']
const MAX_BYTES = 10 * 1024 * 1024

const MAPPING_FIELDS = [
  ['date', 'Date *'],
  ['description', 'Description *'],
  ['debit', 'Debit / Withdrawal'],
  ['credit', 'Credit / Deposit'],
  ['amount', 'Amount (single column)'],
  ['dr_cr', 'Dr/Cr indicator'],
  ['balance', 'Balance'],
  ['reference', 'Ref / Cheque No.'],
]

function formatBytes(n) {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(n / 1024))} KB`
}

function formatINR(value) {
  return `₹${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function UploadStatement({ onImported, embedded = false }) {
  const toast = useToast()
  const inputRef = useRef(null)

  const [file, setFile] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [preview, setPreview] = useState(null)
  const [importSummary, setImportSummary] = useState(null)
  const [error, setError] = useState(null)

  const [password, setPassword] = useState('')
  const [passwordFor, setPasswordFor] = useState(null)
  const [mappingOpen, setMappingOpen] = useState(false)
  const [mappingMeta, setMappingMeta] = useState(null)
  const [mappingDraft, setMappingDraft] = useState({})

  function resetFileState() {
    setFile(null)
    setPreview(null)
    setError(null)
    setPassword('')
    setPasswordFor(null)
    setMappingOpen(false)
    setMappingMeta(null)
    setMappingDraft({})
    if (inputRef.current) inputRef.current.value = ''
  }

  function resetAll() {
    resetFileState()
    setImportSummary(null)
  }

  function buildForm() {
    const formData = new FormData()
    formData.append('file', file)
    if (password) formData.append('password', password)
    if (Object.keys(mappingDraft).length > 0) {
      formData.append('column_mapping', JSON.stringify(mappingDraft))
    }
    return formData
  }

  function pickFile(f) {
    if (!f) return
    const ext = `.${(f.name.split('.').pop() || '').toLowerCase()}`
    if (!ACCEPTED_EXT.includes(ext)) {
      setError({ code: 'unsupported_format', message: 'Unsupported file type. Accepted: CSV, XLSX, XLS or PDF.' })
      return
    }
    if (f.size > MAX_BYTES) {
      setError({ code: 'file_too_large', message: 'File is larger than the 10 MB limit.' })
      return
    }
    resetFileState()
    setFile(f)
  }

  async function runPreview() {
    if (!file) return
    setPreviewing(true)
    setError(null)
    try {
      const result = await api('/upload-statement/preview', { method: 'POST', body: buildForm() })
      // Keep verified PDF password in state so Confirm & analyze can send it to POST /upload-statement
      setPasswordFor(null)
      setPreview(result)
    } catch (err) {
      const code = err instanceof ApiError ? err.data?.detail?.code : null
      const detail = err instanceof ApiError ? err.data?.detail : null
      if (code === 'password_required' || code === 'wrong_password') {
        setPasswordFor(code)
        setPreview(null)
      } else if (code === 'mapping_required') {
        setMappingMeta({ headers: detail.headers || [], sample_rows: detail.sample_rows || [] })
        setMappingDraft({})
        setMappingOpen(true)
        setPreview(null)
      } else {
        setError({ code: code || 'error', message: err.message })
        setPreview(null)
      }
    } finally {
      setPreviewing(false)
    }
  }

  async function runImport() {
    setImporting(true)
    setError(null)
    try {
      const result = await api('/upload-statement', { method: 'POST', body: buildForm() })
      const report = result.ingest_report || {}
      setImportSummary({
        filename: file?.name,
        total_rows: report.rows_parsed ?? result.savings_summary?.transactions_analyzed,
        date_range: report.date_range,
        warnings: report.warnings || [],
        rows_skipped: report.rows_skipped ?? 0,
      })
      setPassword('')
      setPasswordFor(null)
      setPreview(null)
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      toast.success('Statement imported')
      onImported?.(result)
    } catch (err) {
      setError({ code: null, message: err.message })
    } finally {
      setImporting(false)
    }
  }

  const report = preview?.report || {}
  const warnings = report.warnings || []

  const content = (
    <div className="space-y-4">
      {/* Drop Zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a bank statement"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click() }}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          pickFile(e.dataTransfer.files?.[0])
        }}
        className={`cursor-pointer rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors ${
          dragOver
            ? 'border-[#047857] bg-[#E7F5EE]/60'
            : 'border-[#E4E7EC] bg-[#F6F8FA] hover:border-[#047857]/50 hover:bg-[#F9FAFB]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls,.pdf"
          className="hidden"
          onChange={(e) => pickFile(e.target.files?.[0])}
        />
        {file ? (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Badge variant="primary">{file.name}</Badge>
            <span className="text-[#667085] text-xs tabular-nums">{formatBytes(file.size)}</span>
            <button
              type="button"
              className="text-[#DC2626] text-xs font-medium hover:underline"
              onClick={(e) => { e.stopPropagation(); resetFileState() }}
            >
              Remove
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-xl bg-[#E7F5EE] text-[#047857] flex items-center justify-center mb-2.5">
              <UploadIcon className="w-5 h-5" />
            </div>
            <p className="text-[#172B26] text-sm font-semibold">Drag &amp; drop your bank statement here</p>
            <p className="text-[#667085] text-xs mt-1">or click to browse — CSV, XLSX, XLS or PDF, up to 10 MB</p>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={runPreview}
          disabled={!file || previewing || importing || mappingOpen}
        >
          {previewing ? 'Reading statement…' : 'Preview import'}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={resetAll}>
          Start over
        </Button>
      </div>

      {/* Privacy & Quick Sample Links */}
      <div className="rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] p-3 space-y-2">
        <p className="flex items-start gap-2 text-[#667085] text-xs leading-relaxed">
          <LockIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#047857]" />
          <span>
            Processed securely with automatic duplicate/overlap checks. Passwords are never saved or logged.
          </span>
        </p>
        <div className="text-xs text-[#667085] flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>Sample statements:</span>
          <a className="text-[#047857] font-medium hover:underline" href={`${import.meta.env.BASE_URL}samples/sample_statement.csv`} download>CSV</a>
          <span>·</span>
          <a className="text-[#047857] font-medium hover:underline" href={`${import.meta.env.BASE_URL}samples/sample_statement_alt_format.csv`} download>alt-format CSV</a>
          <span>·</span>
          <a className="text-[#047857] font-medium hover:underline" href={`${import.meta.env.BASE_URL}samples/sample_statement_alt_format_2.csv`} download>overlap CSV</a>
          <span>·</span>
          <a className="text-[#047857] font-medium hover:underline" href={`${import.meta.env.BASE_URL}samples/sample_statement.pdf`} download>PDF</a>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-start gap-2 text-[#DC2626] text-xs bg-[#FEF2F2] border border-[#DC2626]/25 rounded-lg px-3.5 py-2.5">
          <AlertIcon className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {error.code === 'scanned_pdf'
              ? 'This PDF looks like a scan or photo — it has no readable text, so it cannot be parsed. Try exporting a text PDF from your bank, or upload a CSV.'
              : error.message}
          </span>
        </div>
      )}

      {/* PDF Password Recovery */}
      {passwordFor && (
        <div className="bg-[#FFFBEB] border border-[#F59E0B]/30 rounded-xl p-4">
          <p className="text-[#172B26] text-xs font-medium">
            {passwordFor === 'wrong_password'
              ? 'That password did not unlock the PDF. Please try again:'
              : 'This PDF is password-protected. Enter the bank password to preview transactions:'}
          </p>
          <form
            className="flex flex-col sm:flex-row gap-2.5 mt-3"
            onSubmit={(e) => { e.preventDefault(); runPreview() }}
          >
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="PDF password"
              className="flex-1 bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-3 py-2 text-[#172B26] text-sm focus:border-[#047857] focus:outline-none"
            />
            <Button type="submit" disabled={!password || previewing}>
              {previewing ? 'Trying…' : 'Unlock & preview'}
            </Button>
          </form>
        </div>
      )}

      {/* Preview Table */}
      {preview && (
        <div className="border border-[#E4E7EC] rounded-xl p-4 bg-[#FFFFFF] space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#172B26]">
              {preview.total_rows} transaction{preview.total_rows === 1 ? '' : 's'} ready to import
            </span>
            {report.source_format && <Badge variant="neutral">{report.source_format.toUpperCase()}</Badge>}
            {report.date_range?.from && (
              <span className="text-xs text-[#667085] tabular-nums">
                {report.date_range.from} → {report.date_range.to}
              </span>
            )}
          </div>

          {(warnings.length > 0 || report.rows_skipped > 0) && (
            <ul className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#F59E0B]/30 rounded-lg px-3.5 py-2 space-y-1">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
              {report.rows_skipped > 0 && <li>{report.rows_skipped} row(s) skipped (unreadable or non-transaction lines).</li>}
            </ul>
          )}

          <div className="overflow-x-auto border border-[#E4E7EC] rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-[#F9FAFB] border-b border-[#E4E7EC]">
                <tr className="text-[#667085] text-left font-medium">
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Description</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                  <th className="py-2 px-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {preview.preview_rows.map((r, i) => (
                  <tr key={i} className="hover:bg-[#F6F8FA]">
                    <td className="py-2 px-3 text-[#667085] whitespace-nowrap tabular-nums">{r.date}</td>
                    <td className="py-2 px-3 text-[#172B26] max-w-[240px] truncate">{r.description}</td>
                    <td className={`py-2 px-3 text-right font-medium whitespace-nowrap tabular-nums ${r.type === 'credit' ? 'text-[#047857]' : 'text-[#172B26]'}`}>
                      {r.type === 'credit' ? '+' : '−'}{formatINR(r.amount)}
                    </td>
                    <td className="py-2 px-3 text-right text-[#667085] whitespace-nowrap tabular-nums">
                      {r.balance == null ? '—' : formatINR(r.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {report.mapping_used?.method && (
            <p className="text-[#667085] text-[11px]">
              Columns mapped via {report.mapping_used.method.replace(/_/g, ' ')}
              {report.mapping_used.columns && Object.keys(report.mapping_used.columns).length > 0 && (
                <> — {Object.entries(report.mapping_used.columns).map(([k, v]) => `${k} → ${v}`).join(', ')}</>
              )}
            </p>
          )}

          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button type="button" onClick={runImport} disabled={importing}>
              {importing ? 'Importing…' : 'Confirm & analyze'}
            </Button>
            <Button type="button" variant="secondary" onClick={resetAll}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Import Summary Status */}
      {importSummary && (
        <div className="bg-[#E7F5EE] border border-[#047857]/25 rounded-xl px-4 py-3" role="status">
          <p className="text-[#064E3B] text-sm font-semibold">
            Imported {importSummary.total_rows} transactions from {importSummary.filename}
            {importSummary.date_range?.from && (
              <> ({importSummary.date_range.from} → {importSummary.date_range.to})</>
            )}
            . Insights below are updated.
          </p>
          {(importSummary.warnings.length > 0 || importSummary.rows_skipped > 0) && (
            <ul className="text-[#064E3B]/90 text-xs mt-2 space-y-1">
              {importSummary.rows_skipped > 0 && (
                <li>{importSummary.rows_skipped} row(s) skipped (unreadable or not transactions).</li>
              )}
              {importSummary.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Column Mapping Modal */}
      <Modal
        open={Boolean(mappingOpen && mappingMeta)}
        onClose={() => setMappingOpen(false)}
        title="Map statement columns"
        subtitle="Tell us which column corresponds to each field — Date, Description, and one amount column are required."
        maxWidth="max-w-2xl"
      >
        {mappingMeta && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              {MAPPING_FIELDS.map(([field, label]) => (
                <label key={field} className="block">
                  <span className="text-xs font-medium text-[#172B26]">{label}</span>
                  <select
                    value={mappingDraft[field] || ''}
                    onChange={(e) => setMappingDraft((d) => ({ ...d, [field]: e.target.value }))}
                    className="mt-1 w-full bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-3 py-2 text-[#172B26] text-sm focus:border-[#047857] focus:outline-none"
                  >
                    <option value="">— not used —</option>
                    {mappingMeta.headers.map((h, i) => (
                      <option key={i} value={h}>{h}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            {mappingMeta.sample_rows.length > 0 && (
              <div className="border border-[#E4E7EC] rounded-lg overflow-x-auto">
                <p className="text-[#667085] text-xs px-3 py-2 bg-[#F9FAFB] border-b border-[#E4E7EC]">
                  Sample rows from uploaded file:
                </p>
                <table className="w-full text-xs text-[#172B26]">
                  <tbody className="divide-y divide-[#E4E7EC]">
                    {mappingMeta.sample_rows.map((row, r) => (
                      <tr key={r}>
                        {mappingMeta.headers.map((_, c) => (
                          <td key={c} className="px-3 py-1.5 whitespace-nowrap max-w-[160px] truncate">
                            {String(row[c] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4E7EC]">
              <Button variant="secondary" onClick={() => setMappingOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  setMappingOpen(false)
                  await runPreview()
                }}
              >
                Use these columns
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )

  if (embedded) return content

  return (
    <SurfaceCard title="Import Bank Statement" subtitle="Upload CSV, Excel, or PDF statements with duplicate protection">
      {content}
    </SurfaceCard>
  )
}
